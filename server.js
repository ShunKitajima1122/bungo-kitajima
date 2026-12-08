import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { createProjectStore } from "./project-store.js";
import { normalizeProject } from "./public/project-state.js";
import { duplicateCharacterNameRows, makeGenerationRequest } from "./public/workflow.js";

const host = "127.0.0.1";
const port = Number(process.env.PORT || 8787);
const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL || "gpt-6-luna";
const root = new URL("./public/", import.meta.url);
const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/workflow.js", ["workflow.js", "text/javascript"]],
  ["/project-state.js", ["project-state.js", "text/javascript"]],
]);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT には 1〜65535 の整数を指定してください。");
  process.exit(1);
}

const originsByHost = new Map([host, "localhost"].map(name => {
  const authority = name + ":" + port;
  return [authority, "http://" + authority];
}));

let proxySecret;
let projects;
if (process.env.PUBLIC_ORIGIN) {
  try {
    const configured = process.env.PUBLIC_ORIGIN;
    const url = new URL(configured);
    if (url.protocol !== "https:" || configured.replace(/\/$/, "") !== url.origin || originsByHost.has(url.host)) {
      throw new TypeError("Invalid public origin");
    }
    originsByHost.set(url.host, url.origin);
  } catch {
    console.error("PUBLIC_ORIGIN には公開先の HTTPS オリジンを指定してください（例 https://novel.example.com）。");
    process.exit(1);
  }

  const { BUNGO_PROXY_TOKEN, STATE_DIRECTORY } = process.env;
  if (!/^[0-9a-f]{64}$/i.test(BUNGO_PROXY_TOKEN || "") || !STATE_DIRECTORY || !isAbsolute(STATE_DIRECTORY)) {
    console.error("公開モードには BUNGO_PROXY_TOKEN と STATE_DIRECTORY が必要です。README の設置手順を確認してください。");
    process.exit(1);
  }
  proxySecret = Buffer.from(BUNGO_PROXY_TOKEN);
  await mkdir(STATE_DIRECTORY, { recursive: true, mode: 0o700 });
  projects = createProjectStore(STATE_DIRECTORY);
}

function googleAccount(request) {
  const subject = request.headers["x-bungo-google-sub"];
  const email = request.headers["x-bungo-email"];
  const token = request.headers["x-bungo-proxy-token"];
  if (typeof subject !== "string" || !/^[A-Za-z0-9_-]{1,255}$/.test(subject)
      || typeof email !== "string" || !/^[^\s,@]+@[^\s,@]+$/.test(email)
      || typeof token !== "string" || Buffer.byteLength(token) !== proxySecret.length
      || !timingSafeEqual(Buffer.from(token), proxySecret)) return null;
  return { id: "google:" + subject, email };
}

function json(response, status, body, headers = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  response.end(JSON.stringify(body));
}

async function readBody(request, limit = 1024 * 1024) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > limit) {
      request.resume();
      throw new TypeError("送信する原稿が長すぎます。");
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isSameOriginJson(request, expectedOrigin) {
  return request.headers.origin === expectedOrigin
    && request.headers["sec-fetch-site"] !== "cross-site"
    && request.headers["content-type"]?.split(";")[0] === "application/json";
}

async function project(request, response, expectedOrigin, account) {
  const send = (status, body, headers) => json(response, status, body, {
    "Cache-Control": "no-store, no-transform", ...headers,
  });

  if (request.method === "GET") {
    try {
      const current = await projects.read(account.id);
      return send(200, { email: account.email, work: current.work }, { ETag: current.etag });
    } catch (error) {
      console.error("Project read failed:", error.code || error.name);
      return send(500, { error: "サーバーから原稿を読み込めませんでした。" });
    }
  }

  if (!isSameOriginJson(request, expectedOrigin)) return send(403, { error: "公開URLからアクセスしてください。" });
  const expected = request.headers["if-match"];
  if (!expected) return send(428, { error: "保存先の版を確認してください。" });

  let work;
  try {
    work = normalizeProject(await readBody(request, 32 * 1024 * 1024));
    if (duplicateCharacterNameRows(work.fields.characterRows || []).size) {
      throw new TypeError("登場人物の名前が重複しています。");
    }
  } catch (error) {
    return send(400, { error: error instanceof TypeError ? error.message : "原稿を読み込めませんでした。" });
  }

  try {
    const revision = await projects.write(account.id, expected, work);
    return revision
      ? send(200, { saved: true }, { ETag: revision })
      : send(412, { error: "端末間で保存内容が競合しました。" });
  } catch (error) {
    console.error("Project write failed:", error.code || error.name);
    return send(500, { error: "サーバーに原稿を保存できませんでした。" });
  }
}

async function generate(request, response, expectedOrigin) {
  if (!isSameOriginJson(request, expectedOrigin)) {
    return json(response, 403, { error: "設定されたアドレスからアクセスしてください。" });
  }
  if (!apiKey) return json(response, 503, { error: "OPENAI_API_KEY を設定してサーバーを再起動してください。" });

  let prompt;
  try {
    prompt = makeGenerationRequest(await readBody(request));
  } catch (error) {
    return json(response, 400, {
      error: error instanceof TypeError ? error.message : "生成リクエストを読み込めませんでした。",
    });
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ ...prompt, model, store: false, max_output_tokens: 4000 }),
      signal: AbortSignal.timeout(90_000),
    });

    if (!upstream.ok) {
      const messages = {
        401: "APIキーを確認してください。",
        403: "APIキーの権限とモデルへのアクセスを確認してください。",
        404: "OPENAI_MODEL に指定したモデルを確認してください。",
        429: "APIの利用上限・残高を確認するか、少し待って再試行してください。",
      };
      return json(response, 502, { error: messages[upstream.status] || "OpenAI API エラー (" + upstream.status + ")。" });
    }

    const result = await upstream.json();
    const content = (result.output || []).filter(item => item.type === "message")
      .flatMap(item => item.content || []);
    const text = content.filter(item => item.type === "output_text").map(item => item.text).join("\n").trim();
    if (!text || result.status === "failed" || result.status === "cancelled") {
      return json(response, 502, { error: "文章を取得できませんでした。生成内容を見直して再試行してください。" });
    }
    return json(response, 200, { text, incomplete: result.status === "incomplete" });
  } catch (error) {
    return json(response, 502, {
      error: error.name === "TimeoutError"
        ? "生成がタイムアウトしました。もう一度試してください。"
        : "OpenAI API に接続できませんでした。",
    });
  }
}

createServer(async (request, response) => {
  const expectedOrigin = originsByHost.get(request.headers.host?.toLowerCase());
  if (!expectedOrigin) {
    return json(response, 403, { error: "設定されたアドレスからアクセスしてください。" });
  }
  const online = expectedOrigin.startsWith("https:");
  const account = online ? googleAccount(request) : null;
  if (online && !account) return json(response, 403, { error: "Google ログインの構成を確認してください。" });

  if (account && request.url === "/api/project" && ["GET", "PUT"].includes(request.method)) {
    return project(request, response, expectedOrigin, account);
  }

  response.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (request.method === "POST" && request.url === "/api/generate") return generate(request, response, expectedOrigin);
  if (request.method === "GET" && request.url === "/api/status") return json(response, 200, { configured: Boolean(apiKey) });

  const asset = assets.get(request.url);
  if (request.method !== "GET" || !asset) return json(response, 404, { error: "ページが見つかりません。" });
  const [filename, type] = asset;
  try {
    const body = await readFile(new URL(filename, root));
    response.writeHead(200, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store" });
    response.end(body);
  } catch {
    json(response, 500, { error: "画面ファイルを読み込めませんでした。" });
  }
}).listen(port, host, () => {
  console.log("bungo-kitajima（文豪北島）を起動しました。 http://" + host + ":" + port);
});

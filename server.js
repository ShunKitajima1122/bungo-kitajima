import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { makeGenerationRequest } from "./public/workflow.js";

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
]);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT には 1〜65535 の整数を指定してください。");
  process.exit(1);
}

const originsByHost = new Map([host, "localhost"].map(name => {
  const authority = name + ":" + port;
  return [authority, "http://" + authority];
}));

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
}

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 1024 * 1024) {
      request.resume();
      throw new TypeError("送信する原稿が長すぎます。");
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function generate(request, response, expectedOrigin) {
  if (request.headers.origin !== expectedOrigin
      || request.headers["sec-fetch-site"] === "cross-site"
      || request.headers["content-type"]?.split(";")[0] !== "application/json") {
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

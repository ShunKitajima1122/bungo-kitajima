import { guidanceFields, stages, manuscriptOrder } from "./workflow.js";

const $ = id => document.getElementById(id);
const storageKey = "literary-kitajimaster-v1";
const defaults = { title: "", stage: 0, selections: {}, fields: {}, guidance: {}, history: {} };
let work = defaults;
let storageError = false;
let pendingTarget = null;
const notices = new Map();

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) work = { ...defaults, ...JSON.parse(saved) };
} catch {
  storageError = true;
  $("save-status").textContent = "保存済みの原稿を読み込めません";
}

function save() {
  if (storageError) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(work));
    $("save-status").textContent = "このブラウザーに保存済み";
  } catch {
    $("save-status").textContent = "自動保存できません。通し読み画面から本文を保存できます。";
  }
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action) {
  const node = element("button", text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

function noteField(field, value, update, prefix = "note-") {
  const group = element("div", "", "note-field");
  const label = element("label", field.label, "field-label");
  label.htmlFor = prefix + field.id;
  const editor = element("textarea");
  editor.id = label.htmlFor;
  editor.rows = 2;
  editor.placeholder = field.placeholder || "";
  editor.value = value || "";
  editor.addEventListener("input", () => update(editor.value));
  group.append(label, editor);
  return group;
}

function characterTable(note) {
  const rows = work.fields[note.id] ||= [{}];
  const scrollArea = element("div", "", "character-table-scroll");
  scrollArea.setAttribute("role", "region");
  scrollArea.setAttribute("aria-label", "登場人物の表");
  scrollArea.tabIndex = 0;
  const table = element("table", "", "character-table");
  table.setAttribute("aria-label", "登場人物");
  const heading = table.createTHead().insertRow();
  for (const label of [...note.columns.map(column => column.label), "操作"]) {
    const cell = element("th", label);
    cell.scope = "col";
    heading.append(cell);
  }
  const body = table.createTBody();

  function renderRows(focusIndex) {
    body.replaceChildren();
    for (const [index, character] of rows.entries()) {
      const row = body.insertRow();
      for (const column of note.columns) {
        const editor = element("textarea");
        editor.rows = 2;
        editor.placeholder = column.placeholder;
        editor.value = character[column.id] || "";
        editor.setAttribute("aria-label", (index + 1) + "人目の" + column.label);
        editor.addEventListener("input", () => {
          character[column.id] = editor.value;
          save();
        });
        row.insertCell().append(editor);
      }
      const remove = button("削除", () => {
        if (Object.values(character).some(value => value.trim())
            && !window.confirm("この登場人物を削除しますか？")) return;
        rows.splice(index, 1);
        if (!rows.length) rows.push({});
        save();
        renderRows(Math.min(index, rows.length - 1));
      });
      remove.setAttribute("aria-label", (index + 1) + "人目を削除");
      row.insertCell().append(remove);
    }
    body.rows[focusIndex]?.querySelector("textarea")?.focus();
  }

  const add = button("人物を追加", () => {
    rows.push({});
    save();
    renderRows(rows.length - 1);
  });
  renderRows();
  scrollArea.append(table);
  const layout = element("div", "", "character-table-layout");
  layout.append(scrollArea, add);
  return layout;
}

function noteGroup(note) {
  const legacyText = note.legacy && work.fields[note.legacy];
  if (!note.columns && !note.fields && !legacyText?.trim()) return [];
  const group = element("section", "", "note-group");
  group.append(element("h2", note.label));
  if (note.columns) group.append(characterTable(note));
  if (note.fields) {
    const fields = element("div", "", "note-fields");
    fields.append(...note.fields.map(field => noteField(field, work.fields[field.id], value => {
      work.fields[field.id] = value;
      save();
    })));
    group.append(fields);
  }
  if (legacyText?.trim()) {
    const field = { id: note.legacy, label: "以前のメモ" };
    group.append(noteField(field, legacyText, value => {
      work.fields[field.id] = value;
      save();
    }));
  }
  return [group];
}

function currentStage() {
  return stages[work.stage] || stages[0];
}

function currentPassage() {
  const { passages } = currentStage();
  return passages.find(item => item.id === work.selections[work.stage]) || passages[0];
}

function showStage(index) {
  work.stage = index;
  save();
  renderStage();
  $("stage-title").focus();
}

function renderStage() {
  const stage = currentStage();
  $("stages").replaceChildren(...stages.map((item, index) => {
    const tab = button("", () => showStage(index));
    tab.append(element("span", String(index + 1), "step-number"), element("span", item.title));
    if (index === work.stage) tab.setAttribute("aria-current", "step");
    return tab;
  }));
  $("stage-title").textContent = stage.title;
  $("stage-goal").textContent = stage.goal;
  $("notes").replaceChildren(...stage.notes.flatMap(noteGroup));

  const previous = $("previous-stage");
  previous.hidden = work.stage === 0;
  if (!previous.hidden) previous.textContent = "← " + stages[work.stage - 1].title;
  $("next-stage").textContent = work.stage === stages.length - 1
    ? "通し読みを開く"
    : stages[work.stage + 1].title + " →";
  renderTarget();
}

function renderTarget(focusTab = false) {
  const stage = currentStage();
  const passage = currentPassage();
  const tabs = stage.passages.length > 1 ? stage.passages.map(item => {
    const tab = button(item.label, () => {
      work.selections[work.stage] = item.id;
      save();
      renderTarget(true);
    });
    if (item.id === passage.id) tab.setAttribute("aria-current", "true");
    return tab;
  }) : [];
  $("targets").replaceChildren(...tabs);
  if (focusTab) $("targets").querySelector("[aria-current]")?.focus();
  $("draft-label").textContent = passage.label;
  $("draft").placeholder = passage.placeholder;
  $("draft").value = work.fields[passage.id] || "";
  const saved = work.guidance[passage.id];
  const guidance = typeof saved === "string" ? { priority: saved } : (saved || {});
  $("guidance").replaceChildren(...guidanceFields.map(field => noteField(field, guidance[field.id], value => {
    guidance[field.id] = value;
    work.guidance[passage.id] = guidance;
    save();
  }, "guidance-")));
  updateCount();
  renderProposal();
}

function updateCount() {
  $("character-count").textContent = Array.from($("draft").value).length + " 字";
}

function proposalDetails(entry, heading, target) {
  const details = element("details", "", "proposal");
  details.append(element("summary", heading), element("div", entry.text, "proposal-text"));
  if (entry.incomplete) details.append(element("p", "生成が途中で終了した案です。", "muted"));
  const insert = button("この案を原稿欄に入れる", () => {
    if (work.fields[target]?.trim() && !window.confirm("この案で原稿欄を置き換えますか？")) return;
    work.fields[target] = entry.text;
    $("draft").value = entry.text;
    updateCount();
    save();
    $("draft").focus();
  });
  details.append(insert);
  return details;
}

function renderProposal() {
  const { id } = currentPassage();
  const entries = work.history[id] || [];
  const generate = $("generate");
  generate.disabled = pendingTarget !== null;
  generate.textContent = pendingTarget === id ? "生成中…" : "AI案を生成";
  $("generation-status").textContent = pendingTarget && pendingTarget !== id
    ? "別の箇所のAI案を生成中です。"
    : (notices.get(id) || "");

  const container = $("proposal");
  container.replaceChildren();
  if (entries.length === 0) {
    container.append(element("p", "生成した案がここに表示されます。", "empty-proposal"));
    return;
  }
  const [latest, ...older] = entries;
  const current = proposalDetails(latest, "最新の案 · 第 " + latest.round + " 稿", id);
  current.open = true;
  container.append(current);
  if (older.length) {
    const history = element("details", "", "history");
    history.append(
      element("summary", "過去のAI案（" + older.length + " 件）"),
      ...older.map(entry => proposalDetails(entry, "第 " + entry.round + " 稿", id)),
    );
    container.append(history);
  }
}

async function generate() {
  if (pendingTarget !== null) return;
  const { id } = currentPassage();
  const previous = work.history[id] || [];
  const request = {
    target: id,
    fields: work.fields,
    guidance: work.guidance[id] || {},
    prior: previous[0]?.text || "",
  };
  pendingTarget = id;
  notices.delete(id);
  renderProposal();

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(95_000),
    });
    const result = await response.json();
    if (!response.ok) {
      notices.set(id, result.error || "AI案を生成できませんでした。");
      return;
    }

    work.history[id] = [{
      text: result.text,
      round: (previous[0]?.round || 0) + 1,
      incomplete: result.incomplete,
    }, ...previous].slice(0, 20);
    save();
    notices.set(id, "新しい案が届きました。");
  } catch {
    notices.set(id, "サーバーとの通信が途切れました。接続を確認して再試行してください。");
  } finally {
    pendingTarget = null;
    renderProposal();
  }
}

function manuscriptSections() {
  return manuscriptOrder.map(id => work.fields[id]?.trim() || "").filter(Boolean);
}

function openPreview() {
  const sections = manuscriptSections();
  $("preview-title").textContent = work.title.trim() || "タイトル未定";
  $("preview-status").textContent = sections.length
    ? "原稿欄に書いた本文のみ表示しています。"
    : "本文はまだありません。";
  $("preview-text").textContent = sections.join("\n\n");
  $("export").disabled = sections.length === 0;
  $("preview").showModal();
}

function exportManuscript() {
  const title = work.title.trim() || "タイトル未定";
  const markdown = "# " + title + "\n\n" + manuscriptSections().join("\n\n") + "\n";
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const link = element("a");
  link.href = url;
  link.download = (title.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 80) || "原稿") + ".md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("work-title").value = work.title;
$("work-title").addEventListener("input", event => {
  work.title = event.target.value;
  save();
});
$("draft").addEventListener("input", event => {
  work.fields[currentPassage().id] = event.target.value;
  updateCount();
  save();
});
$("generate").addEventListener("click", generate);
$("previous-stage").addEventListener("click", () => showStage(work.stage - 1));
$("next-stage").addEventListener("click", () => {
  if (work.stage === stages.length - 1) openPreview();
  else showStage(work.stage + 1);
});
$("preview-button").addEventListener("click", openPreview);
$("close-preview").addEventListener("click", () => $("preview").close());
$("export").addEventListener("click", exportManuscript);
renderStage();
fetch("/api/status")
  .then(response => response.json())
  .then(({ configured }) => {
    $("api-status").textContent = configured ? "OpenAI API" : "APIキー未設定";
  })
  .catch(() => { $("api-status").textContent = "接続状態を確認できません"; });

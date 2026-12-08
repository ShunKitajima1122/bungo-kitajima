import { characterGender, characterName, duplicateCharacterNameRows, genderOptions, makeStages, manuscriptOrder, settingsMarkdown } from "./workflow.js";
import { emptyProject, normalizeProject } from "./project-state.js";

const $ = id => document.getElementById(id);
// Keep the original key so saved manuscripts survive the rename.
const storageKey = "literary-kitajimaster-v1";
const serverSave = location.protocol === "https:";
let work = emptyProject();
let stages = makeStages(work.midpoints);
let storageError = false;
let unsavedDuplicateNames = false;
let pendingTarget = null;
const notices = new Map();
let accountEmail = "";
let revision = null;
let editVersion = 0;
let savedVersion = 0;
let saveTimer;
let saving = false;
let conflict = false;

function readBrowserProject() {
  const saved = localStorage.getItem(storageKey);
  return saved ? normalizeProject(JSON.parse(saved)) : null;
}

function setSaveStatus(message) {
  $("save-status").textContent = accountEmail ? accountEmail + " · " + message : message;
}

function showStorageAction(label, action) {
  const control = $("storage-action");
  control.hidden = !action;
  control.textContent = label;
  control.onclick = action;
}

async function initializeStorage() {
  setSaveStatus("原稿を読み込んでいます…");
  showStorageAction("", null);
  if (serverSave) {
    try {
      const response = await fetch("/api/project", { signal: AbortSignal.timeout(15_000) });
      if (response.status === 401) {
        location.assign("/oauth2/start");
        return;
      }
      if (!response.ok || !response.headers.has("etag")) throw new Error("Load failed");
      const data = await response.json();
      work = data.work === null ? emptyProject() : normalizeProject(data.work);
      accountEmail = data.email;
      revision = response.headers.get("etag");
      $("switch-account").hidden = false;
      setSaveStatus(data.work === null ? "サーバーに自動保存" : "サーバーに保存済み");
    } catch {
      setSaveStatus("サーバーの原稿を読み込めません");
      showStorageAction("読み込みを再試行", initializeStorage);
      return;
    }
  } else {
    try {
      work = readBrowserProject() || emptyProject();
      setSaveStatus("このブラウザーに保存");
    } catch {
      storageError = true;
      setSaveStatus("保存済みの原稿を読み込めません");
    }
  }

  stages = makeStages(work.midpoints);
  $("work-title").value = work.title;
  renderStage();
  document.querySelector("main").inert = false;
  $("preview-button").disabled = false;
}

function queueRemoteSave() {
  clearTimeout(saveTimer);
  if (!saving && !conflict) saveTimer = setTimeout(saveRemoteProject, 400);
}

async function saveRemoteProject() {
  if (saving || conflict || editVersion === savedVersion || !renderCharacterNameValidation()) return;
  saving = true;
  const version = editVersion;
  setSaveStatus("サーバーに保存中…");
  showStorageAction("", null);
  try {
    const response = await fetch("/api/project", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": revision },
      body: JSON.stringify(work),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 401) {
      setSaveStatus("Google ログインの有効期限が切れました");
      $("backup-work").hidden = false;
      $("reauthenticate").hidden = false;
      showStorageAction("保存を再試行", saveRemoteProject);
      return;
    }
    if (response.status === 412) {
      conflict = true;
      setSaveStatus("他の端末の変更と競合しました");
      $("backup-work").hidden = false;
      showStorageAction("サーバー版を開く", () => {
        if (!window.confirm("この画面の未保存の編集を破棄し、サーバー版を開きますか？")) return;
        savedVersion = editVersion;
        unsavedDuplicateNames = false;
        location.reload();
      });
      return;
    }
    if (!response.ok || !response.headers.has("etag")) throw new Error("Save failed");
    revision = response.headers.get("etag");
    savedVersion = version;
    $("backup-work").hidden = true;
    $("reauthenticate").hidden = true;
    setSaveStatus(unsavedDuplicateNames ? "名前の重複を解消すると保存されます" : "サーバーに保存済み");
  } catch {
    setSaveStatus("サーバーに保存できませんでした");
    $("backup-work").hidden = false;
    showStorageAction("保存を再試行", saveRemoteProject);
    return;
  } finally {
    saving = false;
  }
  if (editVersion !== savedVersion && !unsavedDuplicateNames) queueRemoteSave();
}

function renderCharacterNameValidation() {
  const duplicates = duplicateCharacterNameRows(work.fields.characterRows || []);
  const warning = $("character-name-error");
  warning.textContent = duplicates.size
    ? "登場人物の名前が重複しています。「登場人物・世界設定」で該当する行の名前を変更してください。"
    : "";
  warning.hidden = !duplicates.size;
  for (const [index, editor] of document.querySelectorAll("[data-character-name]").entries()) {
    editor.setAttribute("aria-invalid", String(duplicates.has(index)));
  }
  $("generate").disabled = pendingTarget !== null || duplicates.size > 0;
  $("export-settings").disabled = duplicates.size > 0;
  return duplicates.size === 0;
}

function save() {
  if (!renderCharacterNameValidation()) {
    unsavedDuplicateNames = true;
    setSaveStatus("名前の重複を解消すると保存されます");
    return;
  }
  unsavedDuplicateNames = false;
  if (serverSave) {
    editVersion++;
    if (conflict) {
      setSaveStatus("他の端末の変更と競合しました");
    } else {
      setSaveStatus("サーバーに保存待ち…");
      queueRemoteSave();
    }
    return;
  }
  if (storageError) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(work));
    setSaveStatus("このブラウザーに保存済み");
  } catch {
    setSaveStatus("自動保存できません。設定・構想と本文はMarkdownで保存できます。");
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

function noteField(field, value, update) {
  const group = element("div", "", "note-field");
  const label = element("label", field.label, "field-label");
  label.htmlFor = "note-" + field.id;
  const editor = element("textarea");
  editor.id = label.htmlFor;
  editor.rows = 2;
  editor.placeholder = field.placeholder || "";
  editor.value = value || "";
  editor.addEventListener("input", () => update(editor.value));
  group.append(label, editor);
  return group;
}

function genderEditor(character, id, label) {
  const { choice, other } = characterGender(character);
  const select = element("select");
  select.id = id;
  for (const value of genderOptions) {
    const option = element("option", value || "未設定");
    option.value = value;
    select.append(option);
  }
  select.value = choice;
  const custom = element("input");
  custom.type = "text";
  custom.placeholder = "性別を記入";
  custom.setAttribute("aria-label", label + "の自由記述");
  custom.value = other;
  custom.hidden = choice !== "その他";
  select.addEventListener("change", () => {
    character.gender = select.value;
    character.genderOther = custom.value;
    custom.hidden = select.value !== "その他";
    save();
  });
  custom.addEventListener("input", () => {
    character.gender = "その他";
    character.genderOther = custom.value;
    save();
  });
  const editor = element("div", "", "gender-field");
  editor.append(select, custom);
  return editor;
}

function characterList(note) {
  const rows = work.fields[note.id] ||= [{}];
  const list = element("div", "", "character-list");
  const firstRow = ["name", "gender", "age", "personality"];
  const firstRowColumns = firstRow.map(id => note.columns.find(column => column.id === id));
  const secondRowColumns = note.columns.filter(column => !firstRow.includes(column.id));

  function renderField(character, index, column) {
    const field = element("div");
    const label = element("label", column.label, "field-label");
    label.htmlFor = "character-" + index + "-" + column.id;
    field.append(label);
    if (column.id === "gender") {
      field.append(genderEditor(character, label.htmlFor, label.textContent));
    } else {
      const isName = column.id === "name";
      const editor = element(isName ? "input" : "textarea");
      editor.id = label.htmlFor;
      if (isName) {
        editor.type = "text";
        editor.dataset.characterName = "";
        editor.setAttribute("aria-describedby", "character-name-error");
        editor.value = characterName(character, index);
        editor.addEventListener("blur", () => { editor.value = characterName(character, index); });
      } else {
        editor.rows = 2;
        editor.value = character[column.id] || "";
      }
      editor.placeholder = column.placeholder;
      editor.addEventListener("input", () => {
        character[column.id] = editor.value;
        save();
      });
      field.append(editor);
    }
    return field;
  }

  function renderRows(focusIndex) {
    list.replaceChildren();
    for (const [index, character] of rows.entries()) {
      const person = element("fieldset", "", "character");
      person.setAttribute("aria-label", (index + 1) + "人目の登場人物");
      const primary = element("div", "", "character-primary");
      const details = element("div", "", "character-details");
      primary.append(...firstRowColumns.map(column => renderField(character, index, column)));
      details.append(...secondRowColumns.map(column => renderField(character, index, column)));
      const remove = button("削除", () => {
        if (Object.values(character).some(value => value.trim())
            && !window.confirm("この登場人物を削除しますか？")) return;
        rows.splice(index, 1);
        if (!rows.length) rows.push({});
        renderRows(Math.min(index, rows.length - 1));
        save();
      });
      remove.setAttribute("aria-label", (index + 1) + "人目を削除");
      details.append(remove);
      person.append(primary, details);
      list.append(person);
    }
    list.children[focusIndex]?.querySelector("[data-character-name]")?.focus();
  }

  const add = button("人物を追加", () => {
    rows.push({ name: "" });
    renderRows(rows.length - 1);
    save();
  });
  renderRows();
  const layout = element("div", "", "character-editor");
  layout.append(list, add);
  return layout;
}

function noteGroup(note) {
  const legacyText = note.legacy && work.fields[note.legacy];
  if (!note.columns && !note.fields && !legacyText?.trim()) return [];
  const group = element("section", "", "note-group card");
  group.append(element("h2", note.label));
  if (note.columns) group.append(characterList(note));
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

function currentStageIndex() {
  return Math.max(0, stages.findIndex(stage => stage.id === work.stage));
}

function currentStage() {
  return stages[currentStageIndex()];
}

function currentPassage() {
  const { passages } = currentStage();
  return passages.find(item => item.id === work.selections[work.stage]) || passages[0];
}

function showStage(index) {
  work.stage = stages[index].id;
  save();
  renderStage();
  $("stage-title").focus();
}

function renderStage() {
  const stageIndex = currentStageIndex();
  const stage = stages[stageIndex];
  $("stages").replaceChildren(...stages.map((item, index) => {
    const tab = button("", () => showStage(index));
    tab.append(element("span", String(index + 1), "step-number"), element("span", item.title));
    if (index === stageIndex) tab.setAttribute("aria-current", "step");
    return tab;
  }));
  $("stage-title").textContent = stage.title;
  $("stage-goal").textContent = stage.goal;

  const previous = $("previous-stage");
  previous.hidden = stageIndex === 0;
  if (!previous.hidden) previous.textContent = "← " + stages[stageIndex - 1].title;
  $("next-stage").textContent = stageIndex === stages.length - 1
    ? "通し読みを開く"
    : stages[stageIndex + 1].title + " →";
  renderTarget();
}

function renderTarget(focusTab = false) {
  const stage = currentStage();
  const passage = currentPassage();
  const tabs = stage.passages.length > 1 || stage.id === "midpoints" ? stage.passages.map(item => {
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
  const notes = passage.note ? [...stage.notes, passage.note] : stage.notes;
  $("notes").replaceChildren(...notes.flatMap(noteGroup));
  $("draft-label").textContent = passage.label;
  $("draft").placeholder = passage.placeholder;
  $("draft").value = work.fields[passage.id] || "";
  updateCount();
  renderProposal();
}

function renderMidpointControls() {
  const controls = $("midpoint-controls");
  controls.hidden = currentStage().id !== "midpoints";
  $("remove-midpoint").disabled = work.midpoints.length <= 1 || pendingTarget !== null;
}

function addMidpoint() {
  const id = "midpoint-" + crypto.randomUUID();
  work.midpoints.push(id);
  work.selections.midpoints = id;
  stages = makeStages(work.midpoints);
  save();
  renderTarget(true);
}

function removeMidpoint() {
  if (work.midpoints.length <= 1 || pendingTarget !== null) return;
  const passage = currentPassage();
  const index = work.midpoints.indexOf(passage.id);
  const precedingBridge = stages.find(stage => stage.id === "whole").passages[index];
  if (!window.confirm(passage.label + "と、その直前の区間の構想・本文・AI案を削除しますか？")) return;
  for (const removed of [passage, precedingBridge]) {
    for (const field of removed.note.fields) delete work.fields[field.id];
    if (removed.note.legacy) delete work.fields[removed.note.legacy];
    delete work.fields[removed.id];
    delete work.history[removed.id];
    notices.delete(removed.id);
  }
  work.midpoints.splice(index, 1);
  work.selections.midpoints = work.midpoints[Math.min(index, work.midpoints.length - 1)];
  if (work.selections.whole === precedingBridge.id) delete work.selections.whole;
  stages = makeStages(work.midpoints);
  save();
  renderTarget(true);
}

function updateCount() {
  $("character-count").textContent = Array.from($("draft").value).length + " 字";
}

function proposalDetails(entry, heading) {
  const details = element("details", "", "proposal");
  details.append(element("summary", heading), element("div", entry.text, "proposal-text"));
  if (entry.incomplete) details.append(element("p", "生成が途中で終了した案です。", "muted"));
  return details;
}

function renderAdoption(target, entries) {
  const container = $("adoption");
  container.replaceChildren();
  if (!entries.length) return;

  const versions = element("select");
  versions.setAttribute("aria-label", "原稿に取り込むAI案");
  for (const [index, entry] of entries.entries()) {
    const option = element("option", "第 " + entry.round + " 稿" + (index === 0 ? "（最新）" : ""));
    option.value = String(index);
    versions.append(option);
  }
  if (entries.length > 1) container.append(versions);
  container.append(button("AI案を原稿欄に入れる", () => {
    if (work.fields[target]?.trim() && !window.confirm("この案で原稿欄を置き換えますか？")) return;
    const entry = entries[Number(versions.value)];
    work.fields[target] = entry.text;
    $("draft").value = entry.text;
    updateCount();
    save();
    $("draft").focus();
  }));
}

function renderProposal() {
  const { id } = currentPassage();
  const entries = work.history[id] || [];
  renderAdoption(id, entries);
  renderMidpointControls();
  const generate = $("generate");
  renderCharacterNameValidation();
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
  const current = proposalDetails(latest, "最新の案 · 第 " + latest.round + " 稿");
  current.open = true;
  container.append(current);
  if (older.length) {
    const history = element("details", "", "history");
    history.append(
      element("summary", "過去のAI案（" + older.length + " 件）"),
      ...older.map(entry => proposalDetails(entry, "第 " + entry.round + " 稿")),
    );
    container.append(history);
  }
}

async function generate() {
  if (!renderCharacterNameValidation() || pendingTarget !== null) return;
  const { id } = currentPassage();
  const previous = work.history[id] || [];
  const request = {
    target: id,
    title: work.title,
    fields: work.fields,
    midpoints: work.midpoints,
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
    if (response.status === 401 && serverSave) {
      $("reauthenticate").hidden = false;
      notices.set(id, "Google でログインし直してから再試行してください。");
      return;
    }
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
  return manuscriptOrder(stages).map(id => work.fields[id]?.trim() || "").filter(Boolean);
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

function downloadFile(filename, content, extension, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = element("a");
  link.href = url;
  link.download = (filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 80) || "原稿") + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadMarkdown(filename, markdown) {
  downloadFile(filename, markdown, ".md", "text/markdown;charset=utf-8");
}

function exportManuscript() {
  const title = work.title.trim() || "タイトル未定";
  downloadMarkdown(title, "# " + title + "\n\n" + manuscriptSections().join("\n\n") + "\n");
}

function exportSettings() {
  if (!renderCharacterNameValidation()) return;
  const title = work.title.trim() || "タイトル未定";
  downloadMarkdown(title + " - 設定", settingsMarkdown(title, stages, work.fields));
}

$("switch-account").addEventListener("click", () => {
  if (unsavedDuplicateNames || editVersion !== savedVersion) {
    if (!window.confirm("未保存の編集を破棄してアカウントを切り替えますか？")) return;
    unsavedDuplicateNames = false;
    savedVersion = editVersion;
  }
  location.assign("/oauth2/sign_out?rd=/");
});
$("reauthenticate").addEventListener("click", () => {
  window.open("/oauth2/start", "_blank", "noopener");
});
$("backup-work").addEventListener("click", () => {
  downloadFile((work.title.trim() || "原稿") + " - バックアップ", JSON.stringify(work, null, 2),
    ".json", "application/json;charset=utf-8");
});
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
$("add-midpoint").addEventListener("click", addMidpoint);
$("remove-midpoint").addEventListener("click", removeMidpoint);
$("export-settings").addEventListener("click", exportSettings);
$("previous-stage").addEventListener("click", () => showStage(currentStageIndex() - 1));
$("next-stage").addEventListener("click", () => {
  const stageIndex = currentStageIndex();
  if (stageIndex === stages.length - 1) openPreview();
  else showStage(stageIndex + 1);
});
$("preview-button").addEventListener("click", openPreview);
$("close-preview").addEventListener("click", () => $("preview").close());
$("export").addEventListener("click", exportManuscript);
window.addEventListener("beforeunload", event => {
  if (unsavedDuplicateNames || (serverSave && editVersion !== savedVersion)) {
    event.preventDefault();
    event.returnValue = true;
  }
});
initializeStorage();

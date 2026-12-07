import { validMidpoints } from "./workflow.js";

export function emptyProject() {
  return { title: "", stage: "settings", selections: {}, fields: {}, midpoints: ["midpoint"], history: {} };
}

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isString = value => typeof value === "string";
const isStringRecord = value => isRecord(value) && Object.values(value).every(isString);
const stageIds = ["settings", "opening", "midpoints", "ending", "whole"];

export function normalizeProject(data) {
  if (!isRecord(data)) throw new TypeError("保存する作品の形式が無効です。");
  const { title, fields, midpoints, history } = { ...emptyProject(), ...data };
  let { stage, selections } = { ...emptyProject(), ...data };
  if (!isRecord(selections)) throw new TypeError("選択箇所の形式が無効です。");
  if (typeof stage === "number") {
    const active = selections[1] === "ending" ? "ending" : "opening";
    stage = ["settings", active, "midpoints", "whole"][stage] || "settings";
    selections = Object.fromEntries([["midpoints", selections[2]], ["whole", selections[3]]]
      .filter(([, value]) => value !== undefined));
  }

  if (!isString(title) || !stageIds.includes(stage) || !isStringRecord(selections) || !validMidpoints(midpoints)
      || !isRecord(fields) || !Object.entries(fields).every(([id, value]) => id === "characterRows"
        ? Array.isArray(value) && value.every(isStringRecord) : isString(value))
      || !isRecord(history) || !Object.values(history).every(entries => Array.isArray(entries)
        && entries.every(entry => isRecord(entry) && isString(entry.text) && Number.isSafeInteger(entry.round)
          && entry.round > 0 && (entry.incomplete === undefined || typeof entry.incomplete === "boolean")))) {
    throw new TypeError("保存する作品の形式が無効です。");
  }
  return { title, stage, selections, fields, midpoints, history };
}

const characterColumns = [
  { id: "name", label: "名前", placeholder: "本名・通称" },
  { id: "gender", label: "性別" },
  { id: "age", label: "年齢", placeholder: "例　17歳、30代、不詳" },
  { id: "appearance", label: "外見", placeholder: "服装、仕草、第一印象" },
  { id: "personality", label: "性格", placeholder: "長所、弱点、口癖" },
  { id: "family", label: "家族構成", placeholder: "例　母、妹、離れて暮らす父" },
  { id: "other", label: "その他", placeholder: "役割、望み、人間関係" },
];

export const genderOptions = ["", "女性", "男性", "ノンバイナリー", "ジェンダーフルイド", "無性別", "その他"];

export function characterName(character, index) {
  return character.name?.trim() || "人物" + (index + 1);
}

export function duplicateCharacterNameRows(rows) {
  const firstByName = new Map();
  const duplicates = new Set();
  for (const [index, row] of rows.entries()) {
    if (!isRecord(row)) throw new TypeError("登場人物の形式が無効です。");
    const name = characterName({ name: textValue(row, "name") }, index).normalize("NFC");
    if (firstByName.has(name)) {
      duplicates.add(firstByName.get(name));
      duplicates.add(index);
    } else {
      firstByName.set(name, index);
    }
  }
  return duplicates;
}

export function characterGender(character) {
  const value = character.gender || "";
  return genderOptions.includes(value)
    ? { choice: value, other: character.genderOther || "" }
    : { choice: "その他", other: value };
}

const openingStages = [
  {
    id: "settings",
    title: "登場人物・世界設定",
    goal: "人物と世界の設定を書き、あらすじ案を読んで設定を掘り下げます。",
    notes: [
      { id: "characterRows", label: "登場人物", columns: characterColumns, legacy: "characters" },
      {
        label: "世界設定", legacy: "world",
        fields: [
          { id: "worldSetting", label: "舞台・時代", placeholder: "いつ、どこで起こる物語か" },
          { id: "worldLife", label: "暮らし・文化", placeholder: "住民は何を大切にしているか" },
          { id: "worldRules", label: "世界のルール", placeholder: "何ができて、何が禁じられているか" },
          { id: "worldConflict", label: "社会の対立", placeholder: "誰と誰の利害がぶつかっているか" },
        ],
      },
    ],
    passages: [
      {
        id: "synopsis", label: "あらすじ",
        placeholder: "採用するあらすじを書いたり、AI案を取り込んで直したりできます。",
        task: "人物と世界の設定を基に、発端、葛藤、展開、結末までを数段落のあらすじにする。空白の設定は、全体につながる仮案で補う。",
      },
    ],
  },
  {
    id: "opening",
    title: "始まり",
    goal: "始まりの構想を書き、読者が物語に入っていける冒頭のシーンを仕上げます。",
    notes: [
      {
        label: "始まりの構想", legacy: "openingPlan",
        fields: [
          { id: "openingSituation", label: "最初の場面", placeholder: "どこで、誰が、何をしているか" },
          { id: "openingTrigger", label: "きっかけ", placeholder: "何が日常を変えるか" },
          { id: "openingGoal", label: "主人公の目的", placeholder: "何を手に入れようとするか" },
        ],
      },
    ],
    passages: [
      {
        id: "opening", label: "冒頭の本文", placeholder: "冒頭のシーンを推敲します。",
        task: "冒頭の構想を基に、読者が舞台と主人公に入っていける冒頭のシーンを書く。結末の構想に照らし、必要な種を自然に置く。",
      },
    ],
  },
];

const endingStage = {
  id: "ending",
  title: "結末",
  goal: "中間地点までの流れを受け、最後の選択とその結果を描くシーンを仕上げます。",
  notes: [
    {
      label: "結末の構想", legacy: "endingPlan",
      fields: [
        { id: "endingClimax", label: "最後の出来事", placeholder: "どんな選択や決着が待っているか" },
        { id: "endingChange", label: "人物・世界の変化", placeholder: "誰が何を得て、何を失うか" },
        { id: "endingImage", label: "最後の情景・余韻", placeholder: "読者にどんな光景や気持ちを残すか" },
      ],
    },
  ],
  passages: [
    {
      id: "ending", label: "結末の本文", placeholder: "結末のシーンを推敲します。",
      task: "結末の構想を基に、人物の選択とその結果が伝わる最後のシーンを書く。冒頭と中間地点で積み重ねた葛藤を受けた結末にする。",
    },
  ],
};

const opening = { id: "opening", label: "冒頭" };
const ending = { id: "ending", label: "結末" };

function midpointPassage(id, index) {
  const label = "中間地点 " + (index + 1);
  return {
    id, label,
    placeholder: label + "のシーンを推敲します。",
    task: label + "の構想を基に、物語のこの地点で起きる転機と人物の決断を小説のシーンとして書く。",
    note: {
      label: label + "の構想",
      legacy: id === "midpoint" ? "midpointPlan" : undefined,
      fields: [
        { id: id + "Turn", label: "転機", placeholder: "何が明らかになり、流れが変わるか" },
        { id: id + "Choice", label: "人物の決断", placeholder: "誰が何を選び、何を引き受けるか" },
        { id: id + "Aftermath", label: "決断後の変化", placeholder: "目的や関係がどう変わるか" },
      ],
    },
  };
}

function bridgePassage(from, to) {
  const id = to.id === "ending" ? "secondBridge" : to.id === "midpoint" ? "firstBridge" : "bridge-to-" + to.id;
  const label = from.label + " → " + to.label;
  const last = to.id === "ending";
  return {
    id, label,
    placeholder: from.label + "の直後から" + to.label + "の直前までの本文を書きます。",
    task: from.label + "の直後から" + to.label + "の直前までの本文を書く。両端の場面を再掲せず、必要なら場面を分け、人物の変化や伏線を自然につなぐ。",
    note: {
      label: label + "の構想",
      fields: [
        { id: id + "Scenes", label: "出来事・場面の順番", placeholder: "どの出来事が、どの順番で起こるか" },
        { id: id + "Conflict", label: last ? "最後の選択への道筋" : "障害・関係の変化", placeholder: "何が主人公の目的を妨げるか" },
        { id: id + (last ? "Payoffs" : "Setups"), label: last ? "回収したい伏線" : "置いておきたい伏線", placeholder: "どの手がかりが、いつ意味を持つか" },
      ],
    },
  };
}

export function makeStages(midpoints) {
  const middle = midpoints.map(midpointPassage);
  const anchors = [opening, ...middle, ending];
  const bridges = anchors.slice(1).map((to, index) => bridgePassage(anchors[index], to));
  return [
    ...openingStages,
    {
      id: "midpoints",
      title: "物語の中間地点",
      goal: "物語の順番に中間地点を追加し、それぞれの転機や人物の決断を描きます。",
      notes: [],
      passages: middle,
    },
    endingStage,
    {
      id: "whole",
      title: "物語全体",
      goal: "冒頭・各中間地点・結末の間に必要な場面を書き足し、通して読みます。",
      notes: [{ label: "書き足す場面の構想", legacy: "bridgePlan" }],
      passages: bridges,
    },
  ];
}

export function manuscriptOrder(stages) {
  const middle = stages.find(stage => stage.id === "midpoints").passages;
  const bridges = stages.find(stage => stage.id === "whole").passages;
  return [opening.id, ...middle.flatMap((passage, index) => [bridges[index].id, passage.id]),
    bridges.at(-1).id, ending.id];
}

function textValue(values, id) {
  const value = Object.hasOwn(values, id) ? values[id] : "";
  if (typeof value !== "string") throw new TypeError("原稿の形式が無効です。");
  return value;
}

function textEntries(values, definitions) {
  return definitions.flatMap(({ id, label }) => {
    const value = textValue(values, id);
    return value.trim() ? [[label, value]] : [];
  });
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stageNotes(stage) {
  return [...stage.notes, ...stage.passages.flatMap(passage => passage.note ? [passage.note] : [])];
}

function noteEntries(note, fields) {
  const entries = textEntries(fields, note.fields || []);
  if (note.legacy) {
    entries.push(...textEntries(fields, [{ id: note.legacy, label: "以前のメモ" }]));
  }
  if (note.columns) {
    const rows = Object.hasOwn(fields, note.id) ? fields[note.id] : [];
    if (!Array.isArray(rows)) throw new TypeError("登場人物の形式が無効です。");
    if (duplicateCharacterNameRows(rows).size) throw new TypeError("登場人物の名前が重複しています。");
    const people = rows.flatMap((row, index) => {
      const gender = characterGender({
        gender: textValue(row, "gender"),
        genderOther: textValue(row, "genderOther"),
      });
      const cells = textEntries({
        ...row,
        gender: gender.choice === "その他" ? gender.other.trim() || gender.choice : gender.choice,
      }, note.columns);
      if (!cells.length && !Object.hasOwn(row, "name")) return [];
      return [{ 名前: characterName(row, index), ...Object.fromEntries(cells.filter(([label]) => label !== "名前")) }];
    });
    if (people.length) entries.unshift(["人物一覧", people]);
  }
  return entries.length ? [[note.label, Object.fromEntries(entries)]] : [];
}

function escapeTableCell(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll("\\", "\\\\").replaceAll("|", "\\|").replace(/\r?\n/g, "<br>");
}

export function settingsMarkdown(title, stages, fields) {
  const blocks = ["# " + title + " — 設定・構想"];
  for (const stage of stages) {
    const notes = stageNotes(stage).flatMap(note => noteEntries(note, fields));
    const synopsis = stage.passages.some(passage => passage.id === "synopsis") && fields.synopsis?.trim();
    if (!notes.length && !synopsis) continue;
    blocks.push("## " + stage.title);
    for (const [label, entries] of notes) {
      blocks.push("### " + label);
      for (const [field, value] of Object.entries(entries)) {
        if (Array.isArray(value)) {
          const columns = characterColumns.map(column => column.label);
          const row = cells => "| " + cells.map(escapeTableCell).join(" | ") + " |";
          blocks.push([row(columns), row(columns.map(() => "---")),
            ...value.map(character => row(columns.map(column => character[column] || "")))].join("\n"));
        } else {
          blocks.push("#### " + field + "\n\n" + value);
        }
      }
    }
    if (synopsis) blocks.push("### あらすじ\n\n" + fields.synopsis);
  }
  return blocks.join("\n\n") + "\n";
}

export function validMidpoints(midpoints) {
  return Array.isArray(midpoints) && midpoints.length > 0 && new Set(midpoints).size === midpoints.length
    && midpoints.every(id => typeof id === "string" && /^midpoint(?:-[0-9a-f-]{36})?$/.test(id));
}

export function makeGenerationRequest({ target, title = "", fields, midpoints = ["midpoint"] }) {
  if (!isRecord(fields) || typeof title !== "string" || !validMidpoints(midpoints)) {
    throw new TypeError("生成に必要な情報が無効です。");
  }
  const stages = makeStages(midpoints);
  const passage = stages.flatMap(stage => stage.passages).find(item => item.id === target);
  if (!passage) throw new TypeError("執筆する箇所が見つかりません。");

  const context = Object.fromEntries(stages.flatMap(stage => {
    const entries = [
      ...stageNotes(stage).flatMap(note => noteEntries(note, fields)),
      ...textEntries(fields, stage.passages),
    ];
    return entries.length ? [[stage.title, Object.fromEntries(entries)]] : [];
  }));
  const input = JSON.stringify({
    作品名: title,
    執筆する箇所: passage.label,
    作者の原稿と設定: context,
  });

  if (input.length > 100_000) {
    throw new TypeError("生成に送る文章が長すぎます。原稿の長さを見直してください。");
  }

  return {
    input,
    instructions: [
      "あなたは日本語で書く小説の共同執筆者です。作者が選択して推敲できる文章案を返してください。",
      "作者が書いた設定、構想、本文と場面の順序を尊重し、指定箇所の前後が自然につながる文章を作ってください。",
      "対象の文章だけを、前置きや解説を付けずに出力してください。すでに対象の下書きがあれば、作者の意図を残しながら推敲した全文を出力してください。",
      passage.task,
    ].join("\n"),
  };
}

const characterColumns = [
  { id: "name", label: "名前", placeholder: "本名・通称" },
  { id: "gender", label: "性別", placeholder: "自由記述" },
  { id: "appearance", label: "外見", placeholder: "服装、仕草、第一印象" },
  { id: "personality", label: "性格", placeholder: "長所、弱点、口癖" },
  { id: "other", label: "その他", placeholder: "役割、望み、人間関係" },
];

export const guidanceFields = [
  { id: "priority", label: "優先したいこと", placeholder: "例　主人公の迷いを会話から伝える" },
  { id: "keep", label: "残したいこと", placeholder: "例　最後の台詞はそのまま" },
  { id: "style", label: "文体・分量", placeholder: "例　一人称で800字程度" },
];

export const stages = [
  {
    title: "登場人物・世界観",
    goal: "人物と世界の設定を書き、あらすじ案を読んで設定を掘り下げます。",
    notes: [
      { id: "characterRows", label: "登場人物", columns: characterColumns, legacy: "characters" },
      {
        label: "世界観", legacy: "world",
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
    title: "始まりと結末",
    goal: "冒頭と結末の構想を書き、両方を小説のシーンに仕上げます。",
    notes: [
      {
        label: "始まりの構想", legacy: "openingPlan",
        fields: [
          { id: "openingSituation", label: "最初の場面", placeholder: "どこで、誰が、何をしているか" },
          { id: "openingTrigger", label: "きっかけ", placeholder: "何が日常を変えるか" },
          { id: "openingGoal", label: "主人公の目的", placeholder: "何を手に入れようとするか" },
        ],
      },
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
        id: "opening", label: "冒頭の本文", placeholder: "冒頭のシーンを推敲します。",
        task: "冒頭の構想を基に、読者が舞台と主人公に入っていける冒頭のシーンを書く。結末の構想に照らし、必要な種を自然に置く。",
      },
      {
        id: "ending", label: "結末の本文", placeholder: "結末のシーンを推敲します。",
        task: "結末の構想を基に、人物の選択とその結果が伝わる最後のシーンを書く。冒頭とのつながりを意識する。",
      },
    ],
  },
  {
    title: "物語の中間地点",
    goal: "人物の決断や物語の転機を決め、冒頭と結末をつなぐ中盤のシーンを作ります。",
    notes: [
      {
        label: "中盤の構想", legacy: "midpointPlan",
        fields: [
          { id: "midpointTurn", label: "転機", placeholder: "何が明らかになり、流れが変わるか" },
          { id: "midpointChoice", label: "人物の決断", placeholder: "誰が何を選び、何を引き受けるか" },
          { id: "midpointAftermath", label: "決断後の変化", placeholder: "目的や関係がどう変わるか" },
        ],
      },
    ],
    passages: [
      {
        id: "midpoint", label: "中盤の本文", placeholder: "物語の転機になるシーンを推敲します。",
        task: "中盤の構想を基に、冒頭から生じた葛藤を動かし、結末への流れを決める中盤のシーンを書く。",
      },
    ],
  },
  {
    title: "物語全体",
    goal: "冒頭・中盤・結末の間に必要な場面を書き足し、通して読みます。",
    notes: [
      {
        label: "冒頭から中盤までの構想",
        fields: [
          { id: "firstBridgeScenes", label: "出来事・場面の順番", placeholder: "転機までに何がどの順に起こるか" },
          { id: "firstBridgeConflict", label: "障害・関係の変化", placeholder: "主人公の目的を誰が、何が妨げるか" },
          { id: "firstBridgeSetups", label: "置いておきたい伏線", placeholder: "後の場面で意味を持つ手がかりは何か" },
        ],
      },
      {
        label: "中盤から結末までの構想",
        fields: [
          { id: "secondBridgeScenes", label: "出来事・場面の順番", placeholder: "決着までに何がどの順に起こるか" },
          { id: "secondBridgeConflict", label: "最後の選択への道筋", placeholder: "何が最後の選択を難しくするか" },
          { id: "secondBridgePayoffs", label: "回収したい伏線", placeholder: "どの手がかりが、いつ意味を持つか" },
        ],
      },
      { label: "書き足す場面の構想", legacy: "bridgePlan" },
    ],
    passages: [
      {
        id: "firstBridge", label: "冒頭から中盤まで", placeholder: "冒頭の直後から、中盤のシーンの直前までの本文を書きます。",
        task: "既存の冒頭の直後から中盤のシーンの直前までの本文を書く。両端の場面を再掲せず、必要なら場面を分け、人物の変化が自然につながるようにする。",
      },
      {
        id: "secondBridge", label: "中盤から結末まで", placeholder: "中盤の直後から、結末のシーンの直前までの本文を書きます。",
        task: "既存の中盤の直後から結末のシーンの直前までの本文を書く。両端の場面を再掲せず、必要なら場面を分け、最後の選択に向けて葛藤や伏線を進める。",
      },
    ],
  },
];

export const manuscriptOrder = ["opening", "firstBridge", "midpoint", "secondBridge", "ending"];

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

function noteEntries(note, fields) {
  const entries = textEntries(fields, note.fields || []);
  if (note.legacy) {
    entries.push(...textEntries(fields, [{ id: note.legacy, label: "以前のメモ" }]));
  }
  if (note.columns) {
    const rows = Object.hasOwn(fields, note.id) ? fields[note.id] : [];
    if (!Array.isArray(rows)) throw new TypeError("登場人物の形式が無効です。");
    const people = rows.flatMap(row => {
      if (!isRecord(row)) throw new TypeError("登場人物の形式が無効です。");
      const cells = textEntries(row, note.columns);
      return cells.length ? [Object.fromEntries(cells)] : [];
    });
    if (people.length) entries.unshift(["人物一覧", people]);
  }
  return entries.length ? [[note.label, Object.fromEntries(entries)]] : [];
}

export function makeGenerationRequest({ target, fields, guidance, prior }) {
  const stageIndex = stages.findIndex(stage => stage.passages.some(passage => passage.id === target));
  if (stageIndex < 0 || !isRecord(fields)
      || !(typeof guidance === "string" || isRecord(guidance)) || typeof prior !== "string") {
    throw new TypeError("生成に必要な情報が無効です。");
  }

  const stage = stages[stageIndex];
  const passage = stage.passages.find(item => item.id === target);
  const context = Object.fromEntries(stages.slice(0, stageIndex + 1).map(item => [
    item.title,
    Object.fromEntries([
      ...item.notes.flatMap(note => noteEntries(note, fields)),
      ...textEntries(fields, item.passages),
    ]),
  ]));
  const input = JSON.stringify({
    作者の原稿と設定: context,
    今回の要望: typeof guidance === "string" ? guidance : Object.fromEntries(textEntries(guidance, guidanceFields)),
    前回のAI案: prior,
  });

  if (input.length > 100_000) {
    throw new TypeError("生成に送る文章が長すぎます。今回の要望や原稿の長さを見直してください。");
  }

  return {
    input,
    instructions: [
      "あなたは日本語で書く小説の共同執筆者です。作者が選択して推敲できる文章案を返してください。",
      "作者が書いた設定・本文と今回の要望を尊重してください。前回のAI案は比較用の参考です。",
      "対象の文章だけを、前置きや解説を付けずに出力してください。すでに対象の下書きがあれば、作者の意図を残しながら推敲した全文を出力してください。",
      passage.task,
    ].join("\n"),
  };
}

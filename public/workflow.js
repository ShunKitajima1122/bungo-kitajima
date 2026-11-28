export const stages = [
  {
    title: "登場人物・世界観",
    goal: "人物と世界の設定を書き、あらすじ案を読んで設定を掘り下げます。",
    notes: [
      { id: "characters", label: "登場人物", placeholder: "主人公の望み、弱点、ほかの人物との関係など" },
      { id: "world", label: "世界観", placeholder: "舞台、時代、この世界のルールなど" },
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
      { id: "openingPlan", label: "始まりの構想", placeholder: "どこから始まり、最初に何が起きるか" },
      { id: "endingPlan", label: "結末の構想", placeholder: "最後に何が起こり、人物や世界がどう変わるか" },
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
      { id: "midpointPlan", label: "中盤の構想", placeholder: "何が転機になり、誰の目的や関係がどう変わるか" },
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
      { id: "bridgePlan", label: "書き足す場面の構想", placeholder: "必要な出来事、伏線、場面の順番など" },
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

export function makeGenerationRequest({ target, fields, guidance, prior }) {
  const stageIndex = stages.findIndex(stage => stage.passages.some(passage => passage.id === target));
  if (stageIndex < 0 || !fields || typeof fields !== "object" || Array.isArray(fields)
      || typeof guidance !== "string" || typeof prior !== "string") {
    throw new TypeError("生成に必要な情報が無効です。");
  }

  const stage = stages[stageIndex];
  const passage = stage.passages.find(item => item.id === target);
  const context = Object.fromEntries(stages.slice(0, stageIndex + 1).map(item => [
    item.title,
    Object.fromEntries([...item.notes, ...item.passages].flatMap(field => {
      const value = Object.hasOwn(fields, field.id) ? fields[field.id] : "";
      if (typeof value !== "string") throw new TypeError("原稿の形式が無効です。");
      return value.trim() ? [[field.label, value]] : [];
    })),
  ]));
  const input = JSON.stringify({
    作者の原稿と設定: context,
    今回の要望: guidance,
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

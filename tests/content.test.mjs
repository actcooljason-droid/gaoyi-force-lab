import test from "node:test";
import assert from "node:assert/strict";
import { lessons, groups, sections } from "../course.mjs";
import { existsSync } from "node:fs";
import { prompts, figures, tables } from "../question-text.mjs";
import { exercises } from "../exercises.mjs";
import { slideState, drawSlide } from "../lab.mjs";
import { resultantAt, solveResultant } from "../models/resultant-model.mjs";

const expectedGroups = [
  ["force", "diagram"],
  ["gravity", "center"],
  ["contact", "deform", "elastic", "hooke"],
  ["slide", "static", "drag"],
  ["pair", "third", "balancepair", "freebody"],
  ["concurrent", "equivalent", "parallelogram", "split", "multiple", "vector"],
  ["state", "zero", "solve"],
];
const expectedIds = expectedGroups.flat();

// Each answer is the student's actual choice text, or a quantity with its unit.
// The source key records the intended paper and question, or textbook page.
const answerKey = {
  force: [
    ["鱼钩", "章1"],
    ["地球持续向下吸引球", "原创"],
  ],
  diagram: [
    ["甲力", "章2"],
    [3.5, "原创", "cm"],
  ],
  gravity: [
    ["从重心起，竖直向下", "原创"],
    [2.45, "原创", "N"],
  ],
  center: [
    ["在圆环中心的空处", "章3"],
    [5, "章19", "cm"],
  ],
  contact: [
    ["弹簧", "原创"],
    ["大小为零", "章8"],
  ],
  deform: [
    ["相同的反射方向变化产生更大的光点位移", "书59"],
    ["这次拉伸留下了永久形变", "原创"],
  ],
  elastic: [
    ["坛子", "章6"],
    ["竖直向下", "章7"],
  ],
  hooke: [
    [1000, "章10", "N/m"],
    [6, "原创", "N"],
  ],
  slide: [
    ["向右", "原创"],
    [9, "原创", "N"],
    [20, "章15", "N"],
  ],
  static: [
    [50, "章29", "N"],
    ["向右", "原创"],
  ],
  drag: [
    ["向东", "原创"],
    [0.8, "书66", "mN"],
  ],
  pair: [
    ["水向前推桨", "书69"],
    ["书", "原创"],
  ],
  third: [
    [7, "章1", "N"],
    ["+3.2 N", "原创"],
  ],
  balancepair: [
    ["地球对灯的重力", "书71"],
    ["书对桌的压力", "原创"],
  ],
  freebody: [
    ["重力、支持力、沿斜面向下的摩擦力", "章26（2）"],
    [0, "合9", "N"],
  ],
  concurrent: [
    ["共点", "原创"],
    ["三个交点构成非退化三角形", "原创"],
  ],
  equivalent: [
    ["结点都静止在事先标定的同一点", "书73"],
    [2, "合1", "N"],
  ],
  parallelogram: [
    [50, "合13", "N"],
    ["10 N", "合11"],
  ],
  split: [
    [8, "原创", "N"],
    [40, "合17", "N"],
  ],
  multiple: [
    [5, "原创", "N"],
    [0, "合5", "N"],
  ],
  vector: [
    ["位移为零，路程大于零", "章14"],
    [10, "原创", "m"],
  ],
  state: [
    ["沿直轨以恒定速度行驶的小车", "原创"],
    [600, "原创", "N"],
  ],
  zero: [
    ["3 N、4 N、6 N", "合3"],
    ["向北 9 N", "原创"],
  ],
  solve: [
    [10, "书77", "N"],
    [30, "书78", "N"],
  ],
};

function sourceKey(source) {
  if (source === "课程原创") return "原创";
  const formats = [
    ["章", /《第三章 相互作用——力》.*最热同步卷第 (\d+(?:（\d+）)?) 题$/],
    ["合", /《4\. 力的合成和分解》.*高频易错题集第 (\d+) 题$/],
    ["书", /《物理 必修第一册》印刷第 (\d+) 页.+/],
  ];
  for (const [prefix, pattern] of formats) {
    const match = source.match(pattern);
    if (match) return prefix + match[1];
  }
  assert.fail("无法识别习题来源 " + source);
}

test("24 个知识点的稳定入口、分组、教材章节及内容", () => {
  assert.equal(groups.length, 7);
  assert.equal(sections.length, 5);
  assert.deepEqual(
    lessons.map((lesson) => lesson.id),
    expectedIds,
  );
  expectedGroups.forEach((ids, g) => {
    assert.deepEqual(
      lessons.filter((lesson) => lesson.g === g).map((l) => l.id),
      ids,
    );
  });
  const chapterForGroup = [0, 0, 0, 1, 2, 3, 4];
  for (const lesson of lessons) {
    assert.equal(lesson.s, chapterForGroup[lesson.g], lesson.title);
    assert.ok(
      Number.isInteger(lesson.page) && lesson.page >= 56 && lesson.page <= 81,
    );
    for (const field of ["title", "task", "law"])
      assert.ok(lesson[field]?.trim(), lesson.id + " " + field);
  }
});

test("逐题核对 49 道验证题的答案、选项、数值单位、解析与实际出处", () => {
  const seen = new Set();
  for (const { id, questions } of lessons) {
    assert.equal(questions.length, answerKey[id].length, id);
    questions.forEach(([prompt, options, answer, explanation, source], i) => {
      const label = id + " 第 " + (i + 1) + " 题";
      const [expected, expectedSource, unit] = answerKey[id][i];
      assert.ok(prompt.trim() && !seen.has(prompt), label);
      seen.add(prompt);
      if (typeof expected === "number") {
        assert.equal(options, unit, label);
        assert.equal(answer, expected, label);
      } else {
        assert.ok(Array.isArray(options) && options.length >= 2, label);
        assert.equal(new Set(options).size, options.length, label);
        assert.ok(
          Number.isInteger(answer) && answer >= 0 && answer < options.length,
          label,
        );
        assert.equal(options[answer], expected, label);
      }
      assert.ok(explanation.trim().length >= 12, label);
      assert.equal(sourceKey(source), expectedSource, label);
    });
  }
  assert.equal(seen.size, 49);
});

test("40 道教材练习原编号、分节与章末栏目、答案、评分要点与 51 个分页选区", () => {
  assert.equal(exercises.length, 40);
  const pageSets = [[61, 62], [67], [71], [75], [79], [80], [80, 81]];
  const allRegions = new Set();
  for (const [group, count] of [7, 4, 4, 7, 5, 6, 7].entries()) {
    const groupExercises = exercises.filter((e) => e.group === group);
    assert.deepEqual(
      groupExercises.map((e) => e.num),
      Array.from({ length: count }, (_, i) => i + 1),
    );
    for (const e of groupExercises) {
      const label = e.title;
      const code = (group + 1) + "-" + e.num;
      assert.ok(prompts[code]?.length > 15, label);
      const referencedFigure = prompts[code].match(/图\s*([0-9.]+-\d+)/)?.[1];
      assert.equal(figures[code]?.number, referencedFigure, label);
      if (referencedFigure) {
        assert.ok(figures[code].alt.length > 8, label);
        assert.ok(existsSync(new URL("../figures/" + referencedFigure + ".webp", import.meta.url)), label);
      }
      assert.ok(label.trim() && e.answer.trim() && e.rubric.length > 0, label);
      assert.ok(
        e.rubric.every((t) => typeof t === "string" && t.trim()),
        label,
      );
      assert.ok(e.regions.length > 0, label);
      assert.equal(e.page, e.regions[0].page, label);
      for (const { page, x, y, w, h } of e.regions) {
        assert.ok(pageSets[group].includes(page), label);
        assert.ok([x, y, w, h].every(Number.isFinite), label);
        assert.ok(
          x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1,
          label,
        );
        const key = [page, x, y, w, h].join(",");
        assert.ok(!allRegions.has(key), label + " 选区重复");
        allRegions.add(key);
      }
    }
  }
  assert.equal(allRegions.size, 51);
  assert.equal(Object.keys(figures).length, 24);
  assert.deepEqual(tables["1-6"].rows.map(row => row.slice(1)), [
    ["0","30","60","90","120","150"], ["6.0","7.2","8.3","9.5","10.6","11.8"]
  ]);
});

function close(actual, expected, tolerance = 1e-8) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) < tolerance,
    "预期 " + expected + "，实际 " + actual,
  );
}

const block = { mode: 0, mass: 2, mu: 0.2, frame: 0, target: 0 };

test("固定木板上减速到零，带面追平后共同前进，方向依据相对速度", () => {
  for (const [mode, stop, boardSpeed, friction] of [
    [0, 1, 0, -4],
    [1, 0.5, 2, 4],
  ]) {
    const values = { ...block, mode };
    const before = slideState(values, stop - 0.001);
    const at = slideState(values, stop);
    const after = slideState(values, stop + 0.3);
    close(before.f, friction);
    assert.ok(before.f * (before.speed - before.b) < 0);
    for (const state of [at, after]) {
      close(state.b, boardSpeed);
      close(state.speed, boardSpeed);
      close(state.f, 0);
    }
    close(after.pos - at.pos, boardSpeed * 0.3);
  }
});

test("对木板与木块显示相反的摩擦力，换参考系不改变同一物体的受力", () => {
  const draw = (frame, target) => {
    const arrows = {};
    const pen = {
      ctx: {
        beginPath() {},
        moveTo() {},
        lineTo() {},
        closePath() {},
        fill() {},
      },
      box() {},
      line() {},
      label() {},
      arrow(x, y, dx, dy, color, tag) {
        arrows[tag] = dx;
      },
    };
    drawSlide(pen, { ...block, mode: 1, frame, target }, 0.1, true);
    return arrows;
  };
  const ground = draw(0, 0);
  const board = draw(1, 0);
  assert.ok(ground.v > 0 && board.v < 0);
  assert.ok(ground["摩擦力"] > 0);
  close(board["摩擦力"], ground["摩擦力"]);
  close(draw(1, 1)["摩擦力"], -board["摩擦力"]);
});

test("比较匀速与加速牵引，分别改变接触材料和载荷，核对读数及斜率", () => {
  const measure = (mode, mass, mu, t = 0.4) =>
    slideState({ ...block, mode, mass, mu }, t);
  for (const mu of [0.1, 0.3, 0.6]) {
    const light = measure(2, 1, mu);
    const heavy = measure(2, 4, mu);
    for (const [m, steady] of [
      [1, light],
      [4, heavy],
    ]) {
      close(steady.normal, m * 10);
      close(steady.f, -mu * steady.normal);
      close(steady.pull, -steady.f);
      close(steady.speed, measure(2, m, mu, 0).speed);
      const accelerating = measure(3, m, mu);
      const dv = accelerating.speed - measure(3, m, mu, 0).speed;
      close(accelerating.f, steady.f);
      close(accelerating.pull + accelerating.f, (m * dv) / 0.4);
      assert.ok(accelerating.pull > steady.pull);
    }
    close((heavy.pull - light.pull) / (heavy.normal - light.normal), mu);
  }
  assert.ok(measure(2, 2, 0.6).pull > measure(2, 2, 0.1).pull);
});

test("正交双绳 3 N 与 4 N 的合力为 5 N，求解器自主找到平衡结点", () => {
  // At (0,0), the rubber is stretched by 0.25 m: tension 5 N southwest.
  // Meter extensions of 0.03 and 0.04 m give 3 N east and 4 N north.
  const setup = {
    anchor: { x: -0.24, y: -0.32 },
    natural: 0.15,
    rubberK: 20,
    meterNatural: 0.1,
    meterK: 100,
    attached: ["A", "B"],
    hands: { A: { x: 0.13, y: 0 }, B: { x: 0, y: 0.14 } },
    initial: { x: 0.02, y: -0.01 },
  };
  const starting = resultantAt(setup, setup.initial);
  assert.ok(starting.residual > 0.1);
  const solved = solveResultant(setup);
  close(solved.point.x, 0);
  close(solved.point.y, 0);
  close(solved.meters.A.force, 3);
  close(solved.meters.B.force, 4);
  const x = solved.meters.A.vector.x + solved.meters.B.vector.x;
  const y = solved.meters.A.vector.y + solved.meters.B.vector.y;
  close(Math.hypot(x, y), 5);
  close(x + solved.rubber.vector.x, 0);
  close(y + solved.rubber.vector.y, 0);
  close(solved.rubber.force, 5);
  close(solved.residual, 0);
});

test("独立重算正交分解、平衡绳力与教材例题中的数值", () => {
  const sin = (degree) => Math.sin((degree * Math.PI) / 180);
  const quiz = (id, index) =>
    lessons.find((l) => l.id === id).questions[index][2];
  close(quiz("parallelogram", 0), Math.hypot(30, 40));
  close(quiz("split", 0), 16 * sin(30));
  close(quiz("split", 1), 80 * sin(30));
  close(quiz("multiple", 0), Math.hypot(9 - 5, 3));
  close(quiz("solve", 0), 20 * sin(30));
  close(quiz("solve", 1), 24 / 0.8);
  const solution = (group, num) =>
    exercises.find((e) => e.group === group && e.num === num).answer;
  assert.ok(solution(3, 4).includes(Math.hypot(180, 240) + " N"));
  assert.ok(solution(4, 3).includes(Math.sqrt(50 ** 2 - 40 ** 2) + " N"));
  assert.ok(solution(4, 5).includes(((4 * 9.8) / sin(45)).toFixed(1) + " N"));
});

test("24 个正文入口均有段落和教材配图，正文所引图号均可读取", async () => {
  const { articles, bookFigures } = await import("../textbook.mjs");
  assert.deepEqual(Object.keys(articles).sort(), lessons.map(l => l.id).sort());
  const referenced = new Set();
  for (const { id } of lessons) {
    const { blocks, pages } = articles[id];
    assert.match(pages, /^\d+(?:–\d+)?$/);
    const text = blocks.filter(b => typeof b === "string").join("");
    assert.ok(text.length >= 30, id);
    const ids = blocks.filter(b => b.figure).map(b => b.figure);
    assert.ok(ids.length, id);
    for (const match of text.matchAll(/图\s*(3\.\d-\d+)/g))
      assert.ok(ids.includes(match[1]), id + " 缺少配图 " + match[1]);
    for (const figure of ids) {
      const meta = bookFigures[figure];
      assert.ok(meta.caption && meta.page >= 56 && meta.page <= 78, figure);
      assert.ok(existsSync(new URL("../book-figures/" + figure + ".webp", import.meta.url)), figure);
      referenced.add(figure);
    }
  }
  assert.equal(referenced.size, 40);
});

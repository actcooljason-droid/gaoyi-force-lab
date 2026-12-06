import assert from "node:assert/strict";
import { test } from "node:test";
import { vectorTopics } from "../studio/topics-vectors.mjs";
import { gestures } from "./gestures-vectors.mjs";

function move(stage, state, id, x, y) {
  const h = stage.handles(state).find((item) => item.id === id);
  assert.ok(h, "找不到手柄 " + id);
  h.move(state, x, y);
}
function click(stage, state, id) {
  const action = stage.actions(state).find((item) => item.id === id);
  assert.ok(action, "找不到操作 " + id);
  action.run(state);
}
const readings = (stage, s) => stage.metrics(s).map(([, value]) => value);
const radians = (angle) => angle * Math.PI / 180;
const nearby = (actual, expected, tolerance = 0.011) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + " 与 " + expected + " 的差应不超过 " + tolerance);
};
function replay(stage, state, moves) {
  for (const g of moves) {
    if (g.handle) move(stage, state, g.handle, g.x, g.y);
    else click(stage, state, g.action);
  }
}
function visual(stage, state) {
  const drawing = stage.draw(state);
  assert.ok(drawing.includes("<"));
  assert.doesNotMatch(drawing, /NaN|Infinity|undefined|<svg/);
  const m = stage.metrics(state);
  assert.ok(m.length >= 1 && m.length <= 3);
  for (const [name, value, unit] of m) {
    assert.ok(name.length > 0);
    assert.ok(typeof value === "number" ? Number.isFinite(value) : String(value).length > 0);
    assert.equal(typeof unit, "string");
  }
  const items = stage.handles(state);
  assert.ok(items.length >= 1);
  assert.equal(items.length, new Set(items.map((h) => h.id)).size);
  for (const h of items) {
    assert.ok(h.x >= 24 && h.x <= 476, h.id + " 横向越界 " + h.x);
    assert.ok(h.y >= 24 && h.y <= 226, h.id + " 纵向越界 " + h.y);
    assert.ok(h.label.length > 1);
  }
}

test("八课挑战都能从初始错误状态用公开的拖动与按键操作到达正确状态", () => {
  assert.deepEqual(Object.keys(vectorTopics).sort(), Object.keys(gestures).sort());
  for (const [id, topic] of Object.entries(vectorTopics)) {
    const q = topic.challenge, untouched = JSON.stringify(q.initial);
    for (let repeat = 0; repeat < 2; repeat++) {
      const state = structuredClone(q.initial);
      assert.equal(q.check(state).ok, false, id);
      assert.ok(q.check(state).feedback.length >= 10, id);
      visual(q, state);
      replay(q, state, gestures[id]);
      visual(q, state);
      const result = q.check(state);
      assert.equal(result.ok, true, id + " " + result.feedback);
      assert.ok(result.feedback.length >= 10, id);
      const h = q.handles(state)[0];
      h.move(state, -1000, -1000);
      assert.equal(q.check(state).ok, false, id + " 已通过后改错必须能重新判错");
      replay(q, state, gestures[id]);
      assert.equal(q.check(state).ok, true, id + " 改错后可再次通过");
    }
    assert.equal(JSON.stringify(q.initial), untouched);
  }
});

test("不同装置、方向、动作与越界拖动均保持图元、读数和触点有效", () => {
  for (const topic of Object.values(vectorTopics)) {
    for (const stage of [topic.bench, topic.model, topic.challenge]) {
      const initial = stage === topic.challenge ? stage.initial : topic.initial;
      const actionIds = (stage.actions?.(structuredClone(initial)) ?? []).map((a) => a.id);
      for (const id of [null, ...actionIds]) {
        const s = structuredClone(initial);
        if (id !== null) click(stage, s, id);
        visual(stage, s);
        for (const { id: gripId } of stage.handles(s)) {
          for (const [x, y] of [[-1000, -1000], [1000, -1000], [-1000, 1000], [1000, 1000]]) {
            const trial = structuredClone(s);
            move(stage, trial, gripId, x, y);
            visual(stage, trial);
          }
        }
      }
    }
  }
});

test("三个不同作用点的力可以在板外共点，靠近与偏离交点有不同反馈", () => {
  const { initial, bench, model, challenge } = vectorTopics.concurrent;
  const s = structuredClone(initial);
  assert.equal(bench.actions(s)[0].pressed, false);
  click(bench, s, "extensions");
  assert.equal(bench.actions(s)[0].pressed, true);
  move(bench, s, "third-rope", 424, 126);
  assert.equal(readings(model, s)[0], 0);
  assert.match(model.note(s), /板外/);
  const q = structuredClone(challenge.initial);
  for (const [y, expected] of [[132, false], [134, true], [138, true], [142, true], [144, false]]) {
    move(challenge, q, "third-rope", 415, y);
    assert.equal(challenge.check(q).ok, expected, "C 端位于 " + y);
  }
});

test("定长双力从同向到反向可连续扫过合力的上下限及直角特例", () => {
  const { initial, bench, model, challenge } = vectorTopics.parallelogram;
  const s = structuredClone(initial);
  for (const [theta, expected] of [[0, 7], [60, Math.sqrt(37)], [90, 5], [120, Math.sqrt(13)], [180, 1]]) {
    move(bench, s, "angle", 246 + 94 * Math.cos(radians(theta)), 160 - 94 * Math.sin(radians(theta)));
    assert.equal(readings(model, s)[0], theta);
    nearby(readings(model, s)[2], expected, 0.051);
  }
  const q = structuredClone(challenge.initial);
  move(challenge, q, "resultant", 285 + 0.25 * 26, 80);
  assert.equal(challenge.check(q).ok, true);
  move(challenge, q, "resultant", 285 + 0.5 * 26, 80);
  assert.equal(challenge.check(q).ok, false);
});

test("上、下两绳倾角独立变化仍给出向右 4 N，分解测试须同时满足两方向", () => {
  const { initial, bench, model, challenge } = vectorTopics.split;
  const s = structuredClone(initial);
  for (const a of [18, 45, 65]) for (const b of [18, 45, 65]) {
    move(bench, s, "upper-direction", 197 + 100 * Math.cos(radians(a)), 125 - 100 * Math.sin(radians(a)));
    move(model, s, "lower-direction", 197 + 100 * Math.cos(radians(b)), 125 + 100 * Math.sin(radians(b)));
    const [f, g] = readings(model, s);
    nearby(f * Math.cos(radians(a)) + g * Math.cos(radians(b)), 4);
    nearby(f * Math.sin(radians(a)) - g * Math.sin(radians(b)), 0);
  }
  const q = structuredClone(challenge.initial);
  move(challenge, q, "upper-force", 205, 92);
  move(challenge, q, "lower-force", 205, 164);
  assert.equal(q.a, q.b);
  assert.equal(challenge.check(q).ok, false);
  assert.match(challenge.check(q).feedback, /水平/);
  replay(challenge, q, gestures.split);
  assert.deepEqual([q.a, q.b], [4, 4]);
});

test("多力合成允许西向拉力压过东向拉力，三种次序给出相同端点", () => {
  const { initial, bench, model, challenge } = vectorTopics.multiple;
  const s = structuredClone(initial);
  move(bench, s, "west", 106, 142);
  assert.equal(readings(bench, s)[2], 6);
  const read = readings(model, s);
  assert.deepEqual(read, [-2, 3, 3.6]);
  const images = new Set();
  for (const order of [0, 1, 2]) {
    click(model, s, "order-" + order);
    images.add(model.draw(s));
    assert.deepEqual(readings(model, s), read);
    const h = model.handles(s)[0];
    move(model, s, h.id, h.x + 21, h.y);
    assert.equal(s.west, 5);
    move(model, s, h.id, h.x, h.y);
    assert.equal(s.west, 6);
  }
  assert.equal(images.size, 3);
  const q = structuredClone(challenge.initial);
  replay(challenge, q, [gestures.multiple[0]]);
  assert.deepEqual(readings(challenge, q), ["相接", "分开"]);
  assert.match(challenge.check(q).feedback, /C/);
  replay(challenge, q, [gestures.multiple[1]]);
  assert.deepEqual(readings(challenge, q), ["相接", "相接"]);
});

test("笔尖可转弯、原路折返或停在折点，路程与位移独立读取", () => {
  const { initial, bench, model, challenge } = vectorTopics.vector;
  const s = structuredClone(initial);
  assert.deepEqual(readings(model, s), [3, 7, 5]);
  click(bench, s, "return");
  assert.deepEqual(readings(model, s), [4, 8, 0]);
  move(model, s, "endpoint", 232, 156);
  assert.deepEqual(readings(bench, s), [0, 4, 4]);
  move(bench, s, "pen", 310, 156);
  assert.deepEqual(readings(model, s), [3, 7, 7]);
  const q = structuredClone(challenge.initial);
  replay(challenge, q, [gestures.vector[0]]);
  assert.equal(challenge.check(q).ok, false);
  assert.match(challenge.check(q).feedback, /路程/);
});

test("静止、匀速直行、恒定加速与转盘的记录分别满足对应运动学", () => {
  const { initial, bench, model, challenge } = vectorTopics.state;
  const s = structuredClone(initial);
  for (const [mode, speed0, speed4] of [["rest", 0, 0], ["uniform", 1, 1], ["accelerate", 0, 2], ["circle", 0.79, 0.79]]) {
    click(bench, s, mode);
    move(bench, s, "frame", 82, 213);
    assert.deepEqual(readings(model, s), [0, speed0, 0.5]);
    const beginning = model.handles(s).find((h) => h.id === "observed");
    move(bench, s, "frame", 418, 213);
    assert.deepEqual(readings(model, s), [4, speed4, 0.5]);
    if (mode === "rest") assert.equal(beginning, undefined);
    else {
      const end = model.handles(s).find((h) => h.id === "observed");
      assert.notEqual(beginning.x, end.x);
      move(bench, s, "observed", beginning.x, beginning.y);
      assert.equal(readings(bench, s)[0], 0);
    }
  }
  const q = structuredClone(challenge.initial);
  replay(challenge, q, [gestures.state[0]]);
  click(challenge, q, "balanced");
  assert.equal(challenge.check(q).ok, false);
  click(challenge, q, "unbalanced");
  assert.equal(challenge.check(q).ok, true);
  move(challenge, q, "velocity", 225, 139);
  assert.equal(challenge.check(q).ok, false);
});

test("三绳平衡后松开任一根，瞬时合力与原来撤去的力等大反向", () => {
  const { initial, bench, model } = vectorTopics.zero;
  const s = structuredClone(initial);
  for (const h of [1, 3, 5]) {
    move(bench, s, "east", 238 + 77 + 9 * h, 131);
    assert.deepEqual(readings(model, s), [0, 0, 0]);
    for (const [removed, x, y] of [["east", -h, 0], ["north", 0, -4], ["diagonal", h, 4]]) {
      click(bench, s, removed);
      const [fx, fy, f] = readings(model, s);
      assert.equal(fx, x); assert.equal(fy, y);
      nearby(f, Math.hypot(x, y), 0.051);
    }
  }
});

test("两种平衡装置都能变角和换轴，实物与模型的两条平衡方程同时成立", () => {
  const { initial, bench, model, challenge } = vectorTopics.solve;
  const s = structuredClone(initial);
  for (const rig of ["ramp", "cables"]) {
    click(bench, s, rig);
    const angles = rig === "ramp" ? [15, 30, 52] : [30, 45, 65];
    for (const theta of angles) {
      const a = radians(theta);
      if (rig === "ramp") move(bench, s, "inclination", 108 + 195 * Math.cos(a), 204 - 195 * Math.sin(a));
      else move(bench, s, "inclination", 224 + 93 / Math.tan(a), 51);
      const [angle, first, second] = readings(bench, s);
      assert.equal(angle, theta);
      for (const axes of ["horizontal", "aligned"]) {
        click(model, s, axes);
        assert.deepEqual(readings(model, s), readings(bench, s));
      }
      if (rig === "ramp") {
        nearby(first * Math.cos(a) - second * Math.sin(a), 0);
        nearby(first * Math.sin(a) + second * Math.cos(a), 10);
      } else {
        nearby(second * Math.cos(a) - first, 0);
        nearby(second * Math.sin(a), 10);
      }
    }
  }
  const q = structuredClone(challenge.initial);
  replay(challenge, q, [gestures.solve[0]]);
  assert.equal(challenge.check(q).ok, false);
  assert.match(challenge.check(q).feedback, /法向/);
  replay(challenge, q, [gestures.solve[1]]);
  nearby(q.tension, 5);
  nearby(q.normal, 10 * Math.cos(Math.PI / 6), 0.1);
});

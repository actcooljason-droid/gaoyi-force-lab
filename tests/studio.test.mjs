import { test } from "node:test";
import assert from "node:assert/strict";
import {
  magnitude,
  minus,
  nextRound,
  plus,
  readBench,
  readChallenge,
  rounds,
  setGrip,
  start,
  swapRopes,
  viewport,
} from "../studio/model.mjs";

test("双绳在可拖范围的端点记录 O 后，单绳仍能复现同一点和同一个力", () => {
  for (const x of [0.25, 0.5])
    for (const y of [-0.155, 0.155]) {
      for (const bx of [0.25, 0.5])
        for (const by of [-0.155, 0.155]) {
          const state = start("bench");
          setGrip("bench", state, "A", { x, y });
          setGrip("bench", state, "B", { x: bx, y: by });
          const before = readBench(state);
          assert.ok(magnitude(plus(before.total, before.rubber.vector)) < 1e-8);
          swapRopes(state);
          assert.equal(readBench(state).matched, false);
          const f = magnitude(before.total);
          const length = 0.12 + f / 32;
          setGrip("bench", state, "S", {
            x: state.mark.x + (length * before.total.x) / f,
            y: state.mark.y + (length * before.total.y) / f,
          });
          const single = readBench(state);
          assert.ok(single.matched && single.distance < 1e-8);
          assert.ok(magnitude(minus(single.total, before.total)) < 1e-8);
          swapRopes(state);
          assert.deepEqual(readBench(state).point, before.point);
        }
    }
});
test("绘图板的 3、4、5 N、反向抵消，以及三关预测的容差", () => {
  const { grips } = start("plot");
  assert.equal(magnitude(grips.A), 3);
  assert.equal(magnitude(grips.B), 4);
  assert.equal(magnitude(plus(grips.A, grips.B)), 5);
  const state = start("challenge");
  for (const { a, b } of rounds) {
    const sum = plus(a, b);
    for (const [dx, pass] of [
      [0, true],
      [0.31, true],
      [0.33, false],
    ]) {
      setGrip("challenge", state, "P", { x: sum.x + dx, y: sum.y });
      assert.equal(readChallenge(state).matched, pass);
    }
    if (state.round === rounds.length - 1) assert.deepEqual(sum, { x: 0, y: 0 });
    nextRound(state);
  }
  assert.equal(state.round, 0);
});
test("手机和平板上所有可拖范围均留有手指触控空间", () => {
  for (const [w, h] of [
    [276, 255],
    [335, 255],
    [515, 280],
    [820, 440],
    [680, 225],
  ]) {
    for (const [mode, extents] of [
      [
        "bench",
        [
          { x: 0.64, y: 0.235 },
          { x: 0.15, y: -0.235 },
        ],
      ],
      [
        "challenge",
        [
          { x: 5, y: 0 },
          { x: 0, y: 5 },
          { x: 0, y: -5 },
        ],
      ],
    ]) {
      const v = viewport(mode, w, h);
      for (const point of extents) {
        const p = v.pixel(point);
        assert.ok(p.x >= 25 && p.x <= w - 25 && p.y >= 25 && p.y <= h - 25);
      }
    }
    for (const x of [-3.5, 3.5])
      for (const y of [-2.7, 2.7]) {
        for (const bx of [-3.5, 3.5])
          for (const by of [-2.7, 2.7]) {
            const A = { x, y },
              B = { x: bx, y: by };
            const v = viewport("plot", w, h, { A, B });
            for (const point of [A, B, plus(A, B), { x: 0, y: 0 }]) {
              const p = v.pixel(point);
              assert.ok(p.x >= 25 && p.x <= w - 25 && p.y >= 25 && p.y <= h - 25);
            }
          }
      }
  }
});

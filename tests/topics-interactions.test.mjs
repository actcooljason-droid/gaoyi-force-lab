import { test } from "node:test";
import assert from "node:assert/strict";
import { interactionTopics as topics } from "../studio/topics-interactions.mjs";
import { gestures } from "./gestures-interactions.mjs";

function topic(id) {
  assert.ok(topics[id], "课程应提供可操作的三段式实验：" + id);
  return topics[id];
}
function drag(stage, state, id, x, y) {
  const grip = stage.handles(state).find(handle => handle.id === id);
  assert.ok(grip, "应出现可拖手柄 " + id);
  grip.move(state, x, y);
}
function select(stage, state, id) {
  const action = stage.actions(state).find(item => item.id === id);
  assert.ok(action, "应能选择 " + id);
  action.run(state);
}
function values(stage, state) {
  return Object.fromEntries(stage.metrics(state).map(([name, value]) => [name, value]));
}

for (const [id, moves] of Object.entries(gestures)) {
  test(id + " 能用画板实际操作修正预测，复位后可重做", () => {
    const { challenge } = topic(id);
    const state = structuredClone(challenge.initial);
    assert.equal(challenge.check(state).ok, false);
    for (const [index, { handle, x, y }] of moves.entries()) {
      drag(challenge, state, handle, x, y);
      assert.equal(challenge.check(state).ok, index === moves.length - 1);
      assert.ok(challenge.check(state).feedback.length > 3);
    }
    assert.equal(challenge.check(structuredClone(challenge.initial)).ok, false);
  });
}

test("木块向右时，板快、板慢及同速分别得到正、负、零滑动摩擦", () => {
  const { bench, model, initial } = topic("slide");
  const state = structuredClone(initial);
  drag(bench, state, "block", 248, 125);
  drag(bench, state, "board", 423, 162);
  assert.equal(values(model, state)["木块所受滑动摩擦力"], 6);
  drag(bench, state, "board", 383, 162);
  assert.equal(values(model, state)["木块所受滑动摩擦力"], 0);
  drag(bench, state, "board", 363, 162);
  select(model, state, "threeKg");
  assert.equal(values(model, state)["木块所受滑动摩擦力"], -9);
});

test("从静止分别施力：零推力、静摩擦临界值和越过临界值", () => {
  const { bench, model, initial } = topic("static");
  const state = structuredClone(initial);
  for (const [force, friction, kind] of [[0, 0, "静止"], [8, -8, "静止"], [12, -12, "临界静止"], [13, -9, "向右滑动"]]) {
    drag(bench, state, "plunger", 70 + force * 5, 134);
    assert.equal(values(model, state)["木块所受摩擦力"], friction);
    assert.equal(values(bench, state)["木块状态"], kind);
  }
});

test("空气追上定形伞时无阻力，超越后方向翻转，加大伞口时阻力正比于面积", () => {
  const { bench, model, initial } = topic("drag");
  const state = structuredClone(initial);
  drag(bench, state, "canopy", 265, 106);
  assert.equal(values(model, state)["空气阻力"], -9.6);
  drag(bench, state, "wind", 394, 145);
  assert.equal(values(model, state)["空气阻力"], 0);
  drag(bench, state, "wind", 394, 165);
  assert.equal(values(model, state)["空气阻力"], 2.4);
  drag(bench, state, "canopy", 280, 106);
  assert.equal(values(model, state)["空气阻力"], 3.6);
});

test("两车分离时无接触力，挤压后左右两车所受接触力互为相反数", () => {
  const { bench, model, initial } = topic("pair");
  const state = structuredClone(initial);
  for (const [position, left, right] of [[160, 0, 0], [212, 0, 0], [232, -4, 4], [800, -8, 8]]) {
    drag(bench, state, "cart", position, 132);
    const result = values(model, state);
    assert.equal(result["乙对甲"], left);
    assert.equal(result["甲对乙"], right);
  }
  const c = topic("pair").challenge;
  const prediction = structuredClone(c.initial);
  drag(c, prediction, "guess", 298, 115);
  assert.equal(c.check(prediction).ok, false, "方向正确、受力物体错误也应重试");
});

test("互钩的轻测力计从零载荷到满量程示数始终相等，模型用同一坐标轴", () => {
  const { bench, model, initial } = topic("third");
  const state = structuredClone(initial);
  for (const force of [0, 4, 8]) {
    drag(bench, state, "ring", 370 + force * 9, 125);
    const readings = values(bench, state);
    assert.equal(readings["甲表示数"], force);
    assert.equal(readings["乙表示数"], force);
    assert.equal(values(model, state)["甲对乙"], force === 0 ? 0 : -force);
  }
});

test("整摞书加重后，支持力、重力和书对桌的压力同步变大，但各自的受力物体仍可区分", () => {
  const { bench, model, initial } = topic("balancepair");
  const state = structuredClone(initial);
  drag(bench, state, "book", 365, 106);
  assert.equal(values(model, state)["桌对书摞的支持力"], 10);
  drag(bench, state, "book", 169, 109);
  assert.equal(values(model, state)["桌对书摞的支持力"], 20);
  drag(model, state, "otherForce", 355, 183);
  assert.equal(values(model, state)["两个力的关系"], "相互作用力");
  drag(model, state, "otherForce", 145, 183);
  assert.equal(values(model, state)["两个力的关系"], "平衡力");
});

test("给上块加重时，下块的重力保持 20 N，所受压力与地面支持力同时增加", () => {
  const { bench, model, initial, challenge } = topic("freebody");
  const state = structuredClone(initial);
  select(bench, state, "lower");
  drag(bench, state, "plate1", 202, 106);
  drag(bench, state, "plate2", 249, 97);
  const result = values(model, state);
  assert.equal(result["B 所受重力"], 20);
  assert.equal(result["A 对 B 的压力"], 30);
  assert.equal(result["地面对 B 的支持力"], 50);
  select(model, state, "whole");
  assert.equal(values(model, state)["整体所受重力"], 50);
  assert.equal(values(model, state)["地面对整体的支持力"], 50);
  const prediction = structuredClone(challenge.initial);
  drag(challenge, prediction, "pressure", 289, 160);
  drag(challenge, prediction, "normal", 253, 50);
  assert.equal(challenge.check(prediction).ok, false, "合力为零也要逐支核对实际力");
  drag(challenge, prediction, "pressure", 302, 134);
  drag(challenge, prediction, "normal", 253, 76);
  assert.equal(challenge.check(prediction).ok, false, "倾斜的压力不能代替法向压力");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { basicsTopics } from "../studio/topics-basics.mjs";
import { gestures } from "./gestures-basics.mjs";

function drag(stage, s, id, x, y) {
  const handle = stage.handles(s).find((candidate) => candidate.id === id);
  assert.ok(handle, "图上应有手柄 " + id);
  handle.move(s, x, y);
}
function choose(stage, s, id) {
  const action = stage.actions(s).find((candidate) => candidate.id === id);
  assert.ok(action, "应有操作 " + id);
  action.run(s);
}
function read(stage, state) {
  return Object.fromEntries(stage.metrics(state).map(([name, value]) => [name, value]));
}
function applyGesture(stage, state, gesture) {
  if (gesture.action) choose(stage, state, gesture.action);
  else drag(stage, state, gesture.handle, gesture.x, gesture.y);
}
const fresh = (topic) => structuredClone(topic.initial);

for (const [name, sequence] of Object.entries(gestures)) {
  test(name + " 的预测需实际操作才能达成，复位可以重做", () => {
    const { challenge } = basicsTopics[name], state = fresh(challenge);
    assert.equal(challenge.check(state).ok, false);
    sequence.forEach((step, i) => {
      applyGesture(challenge, state, step);
      const { ok, feedback } = challenge.check(state);
      assert.equal(ok, i === sequence.length - 1, feedback);
      assert.ok(feedback);
    });
    assert.equal(challenge.check(fresh(challenge)).ok, false);
  });
}

test("一根弹簧在两接触处分别施力，回到原长推力归零", () => {
  const t = basicsTopics.force, s = fresh(t);
  drag(t.bench, s, "cart", 299, 131);
  assert.deepEqual(read(t.bench, s), { 研究对象: "B 车", 压缩量: 4, 弹力: 2 });
  assert.equal(t.model.handles(s)[0].x, 294);
  choose(t.model, s, "A");
  assert.equal(t.model.handles(s)[0].x, 190);
  assert.deepEqual(read(t.model, s), { 施力物体: "弹簧", 受力物体: "A 车", 车所受弹力: 2 });
  drag(t.model, s, "push", 242, 134);
  assert.equal(read(t.bench, s).弹力, 0);
  drag(t.bench, s, "cart", 0, 131);
  assert.equal(read(t.bench, s).压缩量, 5);
  drag(t.bench, s, "cart", 499, 131);
  assert.equal(read(t.bench, s).压缩量, 0);
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "prediction", 330, 134);
  assert.equal(t.challenge.check(guess).ok, false, "力值和方向正确仍须辨认直接施力物体");
});

test("同一拉力换标度箭长减半，示意图保留大小与方向", () => {
  const t = basicsTopics.diagram, s = fresh(t);
  drag(t.bench, s, "meter", 196 + 126, 150);
  assert.equal(read(t.model, s).拉力, 4);
  assert.equal(read(t.model, s).箭长, 4);
  assert.equal(t.model.handles(s)[0].x, 292);
  choose(t.model, s, "2");
  assert.equal(t.model.handles(s)[0].x, 244);
  assert.equal(read(t.model, s).拉力, 4);
  choose(t.model, s, "sketch");
  const lever = t.model.handles(s)[0];
  drag(t.model, s, lever.id, 210, 42);
  assert.deepEqual(read(t.model, s), { 拉力: 4, 方向角: 55, 箭长: "自定" });
  choose(t.model, s, "scaled");
  assert.equal(read(t.model, s).箭长, 2);
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "tip", guess.tailX, guess.tailY - 72);
  assert.equal(t.challenge.check(guess).ok, false, "准确力值和方向不能代替正确作用点");
});

test("重力由质量决定，倾角改变时箭头仍竖直向下", () => {
  const t = basicsTopics.gravity, s = fresh(t);
  choose(t.bench, s, "0.25");
  assert.equal(read(t.model, s)["重力 G"], 2.45);
  for (const [x, y, expected] of [[350, 190, 0], [293, 45, 32]]) {
    drag(t.bench, s, "ramp", x, y);
    assert.equal(s.angle, expected);
    assert.equal(read(t.model, s)["重力 G"], 2.45);
    const forceShaft = t.model.draw(s).match(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" stroke="var\(--lab-a\)" stroke-width="3.2"/);
    assert.ok(forceShaft);
    assert.equal(Number(forceShaft[1]), Number(forceShaft[3]));
    assert.ok(Number(forceShaft[4]) > Number(forceShaft[2]));
  }
  choose(t.model, s, "1");
  assert.equal(read(t.model, s)["重力 G"], 9.8);
  choose(t.model, s, "location");
  assert.deepEqual(read(t.model, s), { 质量: 1, "当地 g": 1.6, "重力 G": 1.6 });
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "gravity", 263, 190);
  assert.ok(Math.abs(read(t.challenge, guess).预测大小 - 5) < 0.1);
  assert.equal(t.challenge.check(guess).ok, false, "误用斜面向内法线不能通过");
});

test("悬挂换孔改变姿态，固定的重心随等质量配重移动一半距离", () => {
  const t = basicsTopics.center, s = fresh(t);
  const onA = t.bench.draw(s);
  choose(t.bench, s, "B");
  assert.notEqual(t.bench.draw(s), onA);
  assert.equal(read(t.model, s).重心横坐标, 12);
  drag(t.bench, s, "ballast", 348 - 30 * 1.32, 156);
  assert.equal(read(t.model, s).重心横坐标, -15);
  drag(t.model, s, "ballast", 499, 145);
  assert.equal(read(t.model, s).重心横坐标, 19);
  drag(t.model, s, "ballast", 250, 145);
  assert.equal(read(t.model, s).重心横坐标, 0);
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "mark", 250, 119);
  assert.equal(t.challenge.check(guess).ok, false, "给有配重的纸片标几何中心不应通过");
});

test("夹具区分有缝、恰好相触、相互挤压，等刚度垫各变形一半", () => {
  const t = basicsTopics.contact, s = fresh(t);
  for (const [x, clearance, compression, normal] of [
    [357, 5, 0, 0], [327, 0, 0, 0], [303, 0, 4, 2], [0, 0, 8, 4], [500, 10, 0, 0],
  ]) {
    drag(t.bench, s, "jaw", x, 130);
    assert.deepEqual(read(t.bench, s), { 界面间隙: clearance, 总压缩量: compression, 压力: normal });
    assert.equal(read(t.model, s).每块压缩, compression / 2);
  }
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "jaw", 330, 130);
  assert.equal(read(t.challenge, guess).压力, 0);
  assert.equal(t.challenge.check(guess).ok, false, "单独压力为零还可能有间隙");
  drag(t.challenge, guess, "jaw", 324, 130);
  assert.equal(t.challenge.check(guess).ok, false, "微小压缩也不属于无挤压接触");
});

test("加载、卸载和再加载保留油泥的峰值历史，海绵在范围内完全恢复", () => {
  const t = basicsTopics.deform, s = fresh(t);
  for (const material of ["sponge", "clay"]) {
    choose(t.bench, s, material);
    drag(t.bench, s, "press", 223, 120);
    assert.equal(read(t.model, s).当前缩短, 3);
    choose(t.model, s, "unload");
    assert.equal(read(t.model, s).卸载后缩短, material === "clay" ? 1.8 : 0);
    drag(t.model, s, "press", 223, 80);
    assert.equal(read(t.bench, s).当前缩短, material === "clay" ? 1.8 : 1);
    assert.equal(read(t.bench, s).最大压下量, 3);
  }
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "press", 223, 120);
  drag(t.challenge, guess, "marker", 351, 120);
  assert.equal(t.challenge.check(guess).ok, false, "还在加压时不能提交残余形变");
  choose(t.challenge, guess, "unload");
  assert.equal(t.challenge.check(guess).ok, true);
});

test("弹簧原长处力为零，同一形变下球与支座所受方向相反", () => {
  const t = basicsTopics.elastic, s = fresh(t);
  for (const [x, extension, force, ballSense, wallSense] of [
    [232, -4, 2, "向右", "向左"], [296, 0, 0, "为零", "为零"], [360, 4, 2, "向左", "向右"],
  ]) {
    drag(t.bench, s, "ball", x, 119);
    assert.equal(s.extension, extension);
    choose(t.model, s, "ball");
    assert.equal(read(t.model, s).弹力大小, force);
    assert.equal(read(t.model, s).弹力方向, ballSense);
    choose(t.model, s, "wall");
    assert.equal(read(t.model, s).弹力方向, wallSense);
  }
  const guess = fresh(t.challenge);
  drag(t.challenge, guess, "prediction", 322, 172);
  assert.equal(t.challenge.check(guess).ok, false, "正确力矢量必须匹配实际压缩装置");
});

test("逐枚挂卸钩码，两根弹簧在相同载荷下的伸长比为二", () => {
  const t = basicsTopics.hooke, s = fresh(t);
  for (let i = 1; i < 5; i++) {
    const yOfHook = 95 + 12 * i + 10 + 8 * i;
    drag(t.bench, s, "weight-" + i, 151, yOfHook);
    assert.equal(read(t.bench, s).钩码总质量, (i + 1) * 50);
  }
  assert.deepEqual(read(t.model, s), { "伸长量 x": 10, "弹力 F": 2.5, "图线斜率 k": 25 });
  choose(t.model, s, "B");
  assert.deepEqual(read(t.bench, s), { 钩码总质量: 250, 弹簧总长: 13, 比原长伸长: 5 });
  for (let i = 4; i >= 0; i--) {
    drag(t.bench, s, "weight-" + i, i % 2 === 0 ? 330 : 389, 92 + Math.floor(i / 2) * 45);
    assert.equal(read(t.bench, s).钩码总质量, i * 50);
  }
  assert.equal(read(t.bench, s).弹簧总长, 8);
  drag(t.model, s, "measure", 194, 116);
  assert.equal(read(t.model, s)["弹力 F"], 1.5);
  assert.equal(read(t.bench, s).比原长伸长, 3);
});

test("钩码在空处放手会归架，在秤钩处放手会保留载荷", () => {
  const t = basicsTopics.hooke, s = fresh(t);
  const next = () => t.bench.handles(s).find((h) => h.id === "weight-1");
  const initialRack = { x: next().x, y: next().y };
  drag(t.bench, s, "weight-1", 275, 101);
  assert.deepEqual({ x: next().x, y: next().y }, { x: 275, y: 101 });
  drag(t.bench, s, "weight-0", 314, 110);
  assert.equal(s.count, 1, "两指同时拿砝码时只移动已拿起的那一枚");
  next().end(s);
  assert.deepEqual({ x: next().x, y: next().y }, initialRack);
  assert.equal(s.floating, null);
  for (const [x, y] of [[336, 106], [246, 120], [184, 122], [151, 125]]) {
    drag(t.bench, s, "weight-1", x, y);
  }
  next().end(s);
  assert.equal(s.count, 2);
  assert.equal(s.floating, null);
  assert.equal(next().x, 151);
  assert.equal(read(t.bench, s).弹簧总长, 12);
});

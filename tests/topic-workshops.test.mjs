import { test } from "node:test";
import assert from "node:assert/strict";
import { lessons } from "../course.mjs";
import { loadTopic } from "../studio/topics.mjs";
import { gestures as basics } from "./gestures-basics.mjs";
import { gestures as interactions } from "./gestures-interactions.mjs";
import { gestures as vectors } from "./gestures-vectors.mjs";

const gestures = { ...basics, ...interactions, ...vectors };
const added = lessons.filter(l => l.id !== "equivalent");
test("23 个扩展实验逐一有可重放的动手挑战", () => {
  assert.equal(added.length, 23);
  assert.deepEqual(Object.keys(gestures).sort(), added.map(l => l.id).sort());
});
for (const lesson of added) {
  test(lesson.title + "的场景、模型与挑战都有器材、读数和有效手柄", async () => {
    const topic = await loadTopic(lesson);
    assert.ok(topic, lesson.id);
    for (const part of ["bench","model","challenge"]) {
      const config=topic[part], state=structuredClone(part==="challenge"?config.initial:topic.initial);
      assert.ok(config.title && config.instruction);
      const drawing = config.draw(state);
      assert.match(drawing, /<(path|rect|line|circle|polygon|ellipse|g)\b/);
      assert.doesNotMatch(drawing, /(?:NaN|undefined|Infinity)/);
      const handles=config.handles(state), metrics=config.metrics(state);
      assert.ok(handles.length>0 && new Set(handles.map(h=>h.id)).size===handles.length);
      assert.ok(metrics.length>0 && metrics.length<=3);
      for(const h of handles) assert.ok(h.label && Number.isFinite(h.x) && Number.isFinite(h.y) && typeof h.move==="function");
      for(const [name,value] of metrics) assert.ok(name && value!==undefined && !String(value).includes("NaN"));
    }
    const config=topic.challenge, state=structuredClone(config.initial);
    const first=config.check(state);
    assert.equal(first.ok,false,"initial prediction should invite an operation");
    assert.ok(first.feedback);
    const path=gestures[lesson.id];
    assert.ok(path.some(step=>step.handle),"challenge needs a drag");
    for (const step of path) {
      if (step.handle) config.handles(state).find(h=>h.id===step.handle).move(state,step.x,step.y);
      else config.actions(state).find(a=>a.id===step.action).run(state);
    }
    const corrected=config.check(state);
    assert.ok(corrected.ok,corrected.feedback);
    assert.ok(corrected.feedback);
  });
}

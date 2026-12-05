import test from "node:test";
import assert from "node:assert/strict";
import { lessons } from "../course.mjs";
import { sceneFor } from "../scenes.mjs";
import { slideControls, drawSlide } from "../lab.mjs";

function drawingRecorder() {
  const trace = [];
  const record = (op, args) => {
    for (const arg of args)
      if (typeof arg === "number")
        assert.ok(Number.isFinite(arg), "invalid coordinate in " + op);
    trace.push([op, ...args]);
  };
  const ctx = new Proxy(
    {},
    {
      get: (obj, k) => obj[k] ?? ((...args) => record(k, args)),
      set: (o, k, v) => {
        o[k] = v;
        return true;
      },
    },
  );
  const pen = new Proxy(
    { ctx },
    { get: (obj, k) => obj[k] ?? ((...args) => record(k, args)) },
  );
  return { pen, trace };
}
for (const lesson of lessons) {
  test("可操作场景 · " + lesson.title, () => {
    const scene =
      lesson.id === "slide"
        ? { controls: slideControls, draw: drawSlide }
        : sceneFor(lesson.id);
    assert.ok(scene.controls.length > 0);
    const defaults = Object.fromEntries(
      scene.controls.map((c) => [c.key, c.value]),
    );
    function run(values, t, reveal) {
      const { pen, trace } = drawingRecorder();
      const output = scene.draw(pen, values, t, reveal);
      assert.ok(typeof output === "string" && output.trim());
      assert.ok(trace.length > 1);
      assert.doesNotMatch(output, /NaN|Infinity|undefined/);
      return JSON.stringify([trace, output]);
    }
    const base = run(defaults, 0, false);
    const states = scene.controls.flatMap((c) =>
      (c.options ? c.options.map((_, i) => i) : [c.min, c.max]).map((v) => ({
        ...defaults,
        [c.key]: v,
      })),
    );
    assert.ok(
      states.some((v) => run(v, 0, false) !== base),
      "controls must change model or diagram",
    );
    for (const v of states) {
      run(v, 0, true);
      run(v, 5, true);
    }
  });
}

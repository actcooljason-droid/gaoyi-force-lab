import { solveResultant } from "../models/resultant-model.mjs";

export const modes = ["bench", "plot", "challenge"];
export const magnitude = ({ x, y }) => Math.hypot(x, y);
export const plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export const rounds = [
  { name: "斜向合成", a: { x: -0.8, y: 2.4 }, b: { x: 3.2, y: 0.8 } },
  { name: "部分抵消", a: { x: 2, y: 1 }, b: { x: -3, y: 1 } },
  { name: "等大反向", a: { x: 2.5, y: 1.5 }, b: { x: -2.5, y: -1.5 } },
];
export const tolerance = { bench: 0.006, challenge: 0.32 };
const apparatus = {
  anchor: { x: 0, y: 0 },
  natural: 0.095,
  rubberK: 18,
  meterNatural: 0.12,
  meterK: 32,
};

export function start(mode) {
  if (mode === "bench")
    return {
      grips: { A: { x: 0.46, y: 0.13 }, B: { x: 0.42, y: -0.12 }, S: { x: 0.32, y: -0.11 } },
      mark: null,
      originalForce: null,
    };
  if (mode === "plot")
    return {
      grips: { A: { x: 1.8, y: 2.4 }, B: { x: 3.2, y: -2.4 } },
      construction: "parallelogram",
    };
  return { round: 0, grips: { P: { x: 1.2, y: -1.4 } }, hint: false, checked: false };
}

export function readBench(state) {
  const single = Boolean(state.mark);
  const observation = solveResultant({
    ...apparatus,
    attached: single ? ["A"] : ["A", "B"],
    hands: { A: single ? state.grips.S : state.grips.A, B: state.grips.B },
    initial: { x: 0.2, y: 0 },
  });
  const total = plus(observation.meters.A.vector, observation.meters.B.vector);
  const distance = single ? magnitude(minus(observation.point, state.mark)) : null;
  return { ...observation, total, distance, matched: single && distance <= tolerance.bench };
}

export function swapRopes(state) {
  if (state.mark) {
    state.mark = null;
    state.originalForce = null;
    return;
  }
  const measured = readBench(state);
  state.mark = measured.point;
  state.originalForce = measured.total;
  // Start the single grip away from O even when the student recorded an unusual pose.
  state.grips.S = { x: 0.32, y: measured.point.y >= 0 ? -0.13 : 0.13 };
}

export function setGrip(mode, state, id, value) {
  if (mode === "bench") {
    const single = id === "S";
    state.grips[id] = {
      x: clamp(value.x, single ? 0.15 : 0.25, single ? 0.64 : 0.5),
      y: clamp(value.y, single ? -0.235 : -0.155, single ? 0.235 : 0.155),
    };
  } else if (mode === "plot") {
    state.grips[id] = { x: clamp(value.x, -3.5, 3.5), y: clamp(value.y, -2.7, 2.7) };
  } else {
    const factor = Math.min(1, 5 / (magnitude(value) || 1));
    state.grips.P = { x: value.x * factor, y: value.y * factor };
    state.checked = false;
  }
}

export function readChallenge(state) {
  const { a, b } = rounds[state.round];
  const answer = plus(a, b);
  const difference = minus(answer, state.grips.P);
  const error = magnitude(difference);
  return { a, b, answer, difference, error, matched: error <= tolerance.challenge };
}

export function nextRound(state) {
  const round = (state.round + 1) % rounds.length;
  Object.assign(state, start("challenge"), { round });
}

// All drawings and hit targets use CSS pixels. World coordinates have an upward y axis.
export function viewport(mode, width, height, grips) {
  let scale, origin;
  if (mode === "bench") {
    scale = Math.min((width - 62) / 0.64, (height - 76) / 0.48);
    origin = { x: (width - 0.64 * scale) / 2, y: height / 2 };
  } else if (mode === "plot") {
    scale = Math.min((width - 70) / 8.2, (height - 66) / 6.6);
    const { A, B } = grips || start("plot").grips;
    const points = [{ x: 0, y: 0 }, A, B, plus(A, B)];
    const xs = points.map((p) => p.x * scale),
      ys = points.map((p) => p.y * scale);
    origin = {
      x: clamp(width * 0.36, 32 - Math.min(...xs), width - 32 - Math.max(...xs)),
      y: clamp(height * 0.5, 32 + Math.max(...ys), height - 32 + Math.min(...ys)),
    };
  } else {
    scale = Math.min((width - 58) / 10, (height - 62) / 10);
    origin = { x: width / 2, y: height / 2 };
  }
  const pixel = (p) => ({ x: origin.x + p.x * scale, y: origin.y - p.y * scale });
  return { width, height, origin, scale, pixel };
}

import { magnitude, plus } from "./model.mjs";

const ink = { A: "#087c81", B: "#ae4a26", R: "#4148ab" };
const darkInk = { A: "#76e4ce", B: "#aeb7ff", P: "#ffcd72" };
const sans = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';

function stroke(c, a, b, color, width = 1, dash = []) {
  c.beginPath();
  c.setLineDash(dash);
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
  c.setLineDash([]);
}
function circle(c, x, y, radius, fill, outline, width = 1) {
  if (radius <= 0) return;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = width;
    c.stroke();
  }
}
function rect(c, x, y, w, h, r, fill, outline) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = 1;
    c.stroke();
  }
}
function text(c, value, x, y, color, size = 13, align = "left", weight = 600) {
  c.font = weight + " " + size + "px " + sans;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(value, x, y);
}
function arrow(c, a, b, color, width = 3, head = 11) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  if (len < 2) {
    circle(c, b.x, b.y, 3, color);
    return;
  }
  const ux = dx / len,
    uy = dy / len,
    h = Math.min(head, len * 0.6);
  const base = { x: b.x - ux * h, y: b.y - uy * h };
  stroke(c, a, { x: base.x + ux, y: base.y + uy }, color, width);
  c.beginPath();
  c.moveTo(b.x, b.y);
  c.lineTo(base.x - uy * h * 0.52, base.y + ux * h * 0.52);
  c.lineTo(base.x + uy * h * 0.52, base.y - ux * h * 0.52);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function polygon(c, points, color) {
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) c.lineTo(p.x, p.y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function label(c, value, point, origin, view, color, bg, gap = 25) {
  const dx = point.x - origin.x,
    dy = point.y - origin.y;
  const w = c.measureText(value).width / 2 + 10;
  const x = Math.max(w + 5, Math.min(view.width - w - 5, point.x + (dx < -2 ? -1 : 1) * gap));
  const y = Math.max(16, Math.min(view.height - 16, point.y + (dy > 2 ? 1 : -1) * 16));
  rect(c, x - w, y - 11, w * 2, 22, 7, bg);
  text(c, value, x, y, color, 13, "center", 700);
}
function metal(c, y, h, stops) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  stops.forEach(([n, v]) => g.addColorStop(n, v));
  return g;
}
const steel = [
  [0, "#64787f"],
  [0.16, "#eaf0ee"],
  [0.43, "#a6b2ae"],
  [0.57, "#f5f9f5"],
  [1, "#63746e"],
];
function screw(c, x, y, r = 3) {
  circle(c, x, y, r, "#c3c8b9", "#82877a");
  stroke(c, { x: x - r * 0.53, y: y + r * 0.36 }, { x: x + r * 0.53, y: y - r * 0.36 }, "#647066", 1);
}

// A cord, the measuring instrument in series, and the eye of its handle.
function dynamometer(c, ring, grip, id, force, scale) {
  const dx = grip.x - ring.x,
    dy = grip.y - ring.y,
    span = Math.hypot(dx, dy);
  const tone = id === "B" ? "#a94724" : id === "S" ? "#5155a3" : "#15797a";
  c.save();
  c.translate(ring.x, ring.y);
  c.rotate(Math.atan2(dy, dx));
  if (force < 0.001) {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(span * 0.42, 10, span, 0);
    c.strokeStyle = "#6d7772";
    c.lineWidth = 2;
    c.stroke();
  } else {
    stroke(c, { x: 0, y: 2 }, { x: span, y: 2 }, "#594c362c", 3);
    stroke(c, { x: 0, y: 0 }, { x: span, y: 0 }, "#425953", 2.5);
    stroke(c, { x: 0, y: -0.6 }, { x: span, y: -0.6 }, "#f5f5df", 0.9);
  }
  const caseW = Math.min(124, 0.122 * scale, span * 0.64),
    h = Math.min(27, caseW * 0.31);
  if (caseW > 13) {
    c.translate(span * 0.55, 0);
    const x = -caseW / 2,
      y = -h / 2;
    c.shadowColor = "#403c3055";
    c.shadowBlur = 3;
    c.shadowOffsetY = 2;
    rect(c, x, y, caseW, h, h * 0.26, metal(c, y, h, steel), "#61716b");
    c.shadowColor = "transparent";
    c.shadowOffsetY = 0;
    rect(c, x + caseW * 0.09, y + 2, caseW * 0.78, h - 4, h * 0.14, "#f7f4df", "#91a294");
    rect(c, x + caseW * 0.05, y + 1, Math.max(3, caseW * 0.055), h - 2, 2, tone);
    for (let i = 0; i <= 10; i++) {
      const tickX = x + caseW * (0.19 + i * 0.056);
      stroke(c, { x: tickX, y: y + 4 }, { x: tickX, y: y + h * (i % 5 ? 0.38 : 0.52) }, "#52615c", 0.8);
    }
    const cursor = x + caseW * (0.19 + Math.min(force / 8, 1) * 0.56);
    stroke(c, { x: cursor, y: y + 3 }, { x: cursor, y: y + h * 0.84 }, tone, 2.4);
    stroke(c, { x: x + 1, y: y + h * 0.77 }, { x: x + caseW - 1, y: y + h * 0.77 }, "#ffffff99", 0.8);
  }
  c.restore();
}
function rubber(c, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l = Math.hypot(dx, dy);
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(dy, dx));
  c.shadowColor = "#69552e55";
  c.shadowOffsetY = 2;
  c.shadowBlur = 3;
  // Two strands of a single rubber loop meet at the metal ring.
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, sign * 4.4);
    c.bezierCurveTo(l * 0.35, sign * 4.0, l * 0.75, sign * 2.7, l, sign * 1.2);
    c.lineWidth = 3.3;
    c.strokeStyle = sign < 0 ? "#cd9144" : "#9c632f";
    c.stroke();
  }
  c.restore();
}
export function drawBench(c, v, state, obs) {
  const { width: w, height: h, pixel, scale } = v;
  const anchor = pixel({ x: 0, y: 0 }),
    q = pixel(obs.point);
  // Small registration holes and an actual 10 cm scale establish the tabletop plane.
  for (const x of [13, w - 13]) for (const y of [13, h - 13]) screw(c, x, y, 2.6);
  const rx = 24,
    ry = h - 22,
    cm = 0.01 * scale;
  stroke(c, { x: rx, y: ry }, { x: rx + cm * 10, y: ry }, "#817663", 1);
  for (let i = 0; i <= 10; i++)
    stroke(c, { x: rx + i * cm, y: ry }, { x: rx + i * cm, y: ry - (i % 5 ? 4 : 8) }, "#817663", 1);
  text(c, "10 cm", rx + 10 * cm + 8, ry - 2, "#695e4d", 12);
  const tagPoint = state.mark ? pixel(state.mark) : null;
  if (tagPoint) {
    const t = tagPoint;
    stroke(c, { x: t.x - 19, y: t.y }, { x: t.x + 19, y: t.y }, "#514a90", 1.4, [3, 3]);
    stroke(c, { x: t.x, y: t.y - 19 }, { x: t.x, y: t.y + 19 }, "#514a90", 1.4, [3, 3]);
    circle(c, t.x, t.y, 13, null, "#7066ab", 1.8);
    text(c, "O", t.x, t.y - 25, "#544987", 15, "center", 750);
  }
  rubber(c, anchor, q);
  for (const id of state.mark ? ["S"] : ["B", "A"]) {
    dynamometer(c, q, pixel(state.grips[id]), id, obs.meters[id === "S" ? "A" : id].force, scale);
  }
  const seen = [];
  for (const id of state.mark ? ["S"] : ["A", "B"]) {
    const grip = pixel(state.grips[id]),
      value = obs.meters[id === "S" ? "A" : id].force;
    const tone = id === "B" ? "#96431d" : id === "S" ? "#51478f" : "#16666a";
    const side = grip.x + 88 < w ? 1 : -1;
    const cx = Math.max(38, Math.min(w - 38, grip.x + side * 59));
    let cy = grip.y - 4;
    if (seen.some((p) => Math.abs(cx - p.x) < 68 && Math.abs(cy - p.y) < 32)) cy += 37;
    cy = Math.max(20, Math.min(h - 22, cy));
    seen.push({ x: cx, y: cy });
    stroke(c, { x: grip.x + side * 16, y: grip.y }, { x: cx - side * 27, y: cy }, tone, 1.3);
    rect(c, cx - 31, cy - 13, 62, 26, 7, "#fff9eefa", "#ae9f82");
    text(c, value.toFixed(2) + " N", cx, cy, tone, 13, "center", 720);
  }
  const cy = anchor.y;
  c.save();
  c.shadowColor = "#4d462e58";
  c.shadowBlur = 5;
  c.shadowOffsetY = 3;
  rect(c, anchor.x - 15, cy - 29, 24, 58, 5, metal(c, cy - 29, 58, steel), "#6b766c");
  c.restore();
  screw(c, anchor.x - 4, cy - 20);
  screw(c, anchor.x - 4, cy + 20);
  rect(c, anchor.x - 4, cy - 9, 17, 18, 3, metal(c, cy - 9, 18, steel), "#62706a");
  text(c, "固定端", Math.max(24, anchor.x), cy + 45, "#6d6455", 12, "center");
  circle(c, q.x, q.y, 7.2, "#f5f0d9", "#404f4c", 2.4);
  circle(c, q.x, q.y, 4.6, null, "#afb5a2", 1.8);
  if (!state.mark) {
    stroke(c, { x: q.x - 3, y: q.y + 11 }, { x: q.x - 10, y: q.y + 27 }, "#8f8875", 1);
    text(c, "结点", q.x - 12, q.y + 36, "#625d51", 13, "center");
  }
}
function graphGrid(c, v) {
  const { width: w, height: h, origin: o, scale: s } = v;
  const cyan = "#285862";
  for (let x = o.x % (s / 2); x < w; x += s / 2) stroke(c, { x, y: 0 }, { x, y: h }, "#dfe9e7", 0.7);
  for (let y = o.y % (s / 2); y < h; y += s / 2) stroke(c, { x: 0, y }, { x: w, y }, "#dfe9e7", 0.7);
  for (let x = o.x % s; x < w; x += s) stroke(c, { x, y: 0 }, { x, y: h }, "#c5d9d5", 0.85);
  for (let y = o.y % s; y < h; y += s) stroke(c, { x: 0, y }, { x: w, y }, "#c5d9d5", 0.85);
  arrow(c, { x: 12, y: o.y }, { x: w - 12, y: o.y }, "#8da7a6", 1.3, 7);
  arrow(c, { x: o.x, y: h - 13 }, { x: o.x, y: 12 }, "#8da7a6", 1.3, 7);
  text(c, "Fₓ / N", w - 15, o.y + 18, cyan, 12, "right");
  text(c, "Fᵧ / N", o.x + 10, 15, cyan, 12);
  for (const n of [-4, -2, 2, 4]) {
    if (o.x + n * s > 20 && o.x + n * s < w - 35)
      text(c, String(n), o.x + n * s, o.y + 13, "#537176", 11, "center", 500);
    if (o.y - n * s > 34 && o.y - n * s < h - 12)
      text(c, String(n), o.x - 9, o.y - n * s, "#537176", 11, "right", 500);
  }
}
export function drawPlot(c, v, state) {
  graphGrid(c, v);
  const { A, B } = state.grips,
    o = v.origin,
    a = v.pixel(A),
    b = v.pixel(B),
    r = v.pixel(plus(A, B));
  if (state.construction === "parallelogram") {
    polygon(c, [o, a, r, b], "#6c8a9d20");
    stroke(c, a, r, ink.B, 1.8, [6, 5]);
    stroke(c, b, r, ink.A, 1.8, [6, 5]);
  } else {
    stroke(c, o, b, ink.B, 1.4, [3, 5]);
    arrow(c, a, r, ink.B, 3, 12);
  }
  arrow(c, o, r, ink.R, 4, 13);
  if (state.construction === "parallelogram") arrow(c, o, b, ink.B, 3.6, 12);
  arrow(c, o, a, ink.A, 3.6, 12);
  circle(c, o.x, o.y, 4, "#f8faf6", "#465e61", 1.8);
  c.font = "700 13px " + sans;
  label(c, "F₁", a, o, v, ink.A, "#f2faf4e8", 20);
  if (state.construction === "tip") {
    const middle = { x: (r.x + a.x) / 2, y: (r.y + a.y) / 2 };
    label(c, "F₂", middle, a, v, ink.B, "#fff5e9e8", 12);
  } else label(c, "F₂", b, o, v, ink.B, "#fff5e9e8", 20);
  if (magnitude(plus(A, B)) > 0.12) label(c, "R", r, o, v, ink.R, "#efeffbdd", 12);
}
export function drawChallenge(c, v, state, obs) {
  const { width: w, height: h, origin: o, scale: s } = v;
  const glow = c.createRadialGradient(o.x, o.y, 0, o.x, o.y, s * 6);
  glow.addColorStop(0, "#1a3945");
  glow.addColorStop(0.72, "#132e3b");
  glow.addColorStop(1, "#102432");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  for (let i = 1; i <= 5; i++) circle(c, o.x, o.y, s * i, null, i % 2 ? "#36515b" : "#47636b", 1);
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    stroke(
      c,
      { x: o.x + dx * s * 0.22, y: o.y + dy * s * 0.22 },
      { x: o.x + dx * s * 5, y: o.y + dy * s * 5 },
      "#63808649",
      1,
      [2, 5],
    );
  }
  for (let i = 0; i < 72; i++) {
    const t = (i * Math.PI) / 36,
      R = s * 5;
    stroke(
      c,
      { x: o.x + (R + 3) * Math.cos(t), y: o.y + (R + 3) * Math.sin(t) },
      { x: o.x + (R + (i % 6 ? 5 : 9)) * Math.cos(t), y: o.y + (R + (i % 6 ? 5 : 9)) * Math.sin(t) },
      "#799099",
      i % 6 ? 0.8 : 1.4,
    );
  }
  text(c, "90°", o.x, o.y - 5 * s - 17, "#b0c2c7", 12, "center");
  text(c, "0°", o.x + 5 * s + 12, o.y, "#b0c2c7", 12);
  for (const i of [2, 4]) text(c, i + " N", o.x - i * s - 2, o.y + 10, "#a8bec6", 11, "center", 500);
  const a = v.pixel(obs.a),
    b = v.pixel(obs.b),
    target = v.pixel(obs.answer),
    p = v.pixel(state.grips.P);
  if (state.hint || (state.checked && obs.matched)) {
    stroke(c, a, target, darkInk.B, 1.8, [5, 5]);
    stroke(c, b, target, darkInk.A, 1.8, [5, 5]);
  }
  arrow(c, o, a, darkInk.A, 3.2, 11);
  arrow(c, o, b, darkInk.B, 3.2, 11);
  circle(c, p.x, p.y, 21, "#ffcc7010");
  arrow(c, o, p, darkInk.P, 3.7, 12);
  circle(c, o.x, o.y, 3.2, "#dfebe4");
  c.font = "700 13px " + sans;
  label(c, "F₁", a, o, v, darkInk.A, "#18333fe8", 12);
  label(c, "F₂", b, o, v, darkInk.B, "#18333fe8", 12);
}

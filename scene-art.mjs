// Common drawing vocabulary. All lesson geometry uses a 500 × 232.5 coordinate system.
export const c = {
  ink: "#253d5c",
  muted: "#4e627e",
  line: "#a0b3cd",
  blue: "#2b6683",
  sky: "#afd4df",
  force: "#a44823",
  gold: "#dfad61",
  wood: "#c29b65",
  darkWood: "#8d6a45",
  green: "#32755e",
  light: "#d4e2f5",
  cream: "#fff8e7",
  red: "#a54c4a",
};
export const rad = (deg) => (deg * Math.PI) / 180;
export const n = (value) => String(Number(value.toFixed(2)));
export const point = (x, y) => ({ x, y });
export function title(p, heading, foot) {
  p.label(17, 23, heading, c.ink, 14);
  if (foot) p.label(17, 222, foot, c.muted, 11);
}
export function text(p, x, y, value, color = c.ink, size = 12) {
  p.label(x, y, value, color, size);
}
export function polygon(p, coords, fill, stroke = c.ink) {
  const ctx = p.ctx;
  ctx.beginPath();
  ctx.moveTo(...coords[0]);
  for (const q of coords.slice(1)) ctx.lineTo(...q);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}
export function dash(p, x, y, X, Y, color = c.line) {
  p.ctx.save();
  p.ctx.setLineDash([4, 4]);
  p.line(x, y, X, Y, color, 1.3);
  p.ctx.restore();
}
export function board(p, x, y, w) {
  p.box(x, y, w, 7, c.darkWood);
  p.box(x, y + 1, w, 3, c.wood);
  for (let dx = 9; dx < w - 3; dx += 19)
    p.line(x + dx, y + 8, x + dx - 5, y + 14, c.line, 1.2);
}
export function block(p, x, y, w = 56, h = 34, tag = "", fill = c.wood) {
  polygon(
    p,
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    fill,
  );
  p.line(x + 2, y + 3, x + w - 2, y + 3, c.cream, 1.5);
  if (tag) text(p, x + 7, y + h * 0.65 + 2, tag, c.ink, 12);
}
export function spring(p, x, y, X, Y, amp = 6, color = c.green) {
  const dx = X - x,
    dy = Y - y,
    len = Math.hypot(dx, dy);
  if (!len) return;
  const nx = -dy / len,
    ny = dx / len;
  let previous = [x, y];
  for (let i = 0; i <= 14; i++) {
    const u = 0.1 + (0.8 * i) / 14,
      a = i === 0 || i === 14 ? 0 : i % 2 ? amp : -amp;
    const current = [x + u * dx + a * nx, y + u * dy + a * ny];
    p.line(...previous, ...current, color, 2);
    previous = current;
  }
  p.line(...previous, X, Y, color, 2);
}
export function circle(p, x, y, r, fill, edge = c.ink) {
  p.dot(x, y, r, edge);
  p.dot(x, y, r - 1.6, fill);
}
export function groundAxis(p, x, y, X, unit, label) {
  p.line(x, y, X, y, c.line, 1);
  for (let u = x; u <= X; u += unit) p.line(u, y - 3, u, y + 3, c.muted, 1);
  if (label) text(p, x, y + 16, label, c.muted, 10);
}
export function ramp(p, angle) {
  const x = 55,
    y = 188,
    span = 210,
    dx = span * Math.cos(rad(angle)),
    dy = span * Math.sin(rad(angle));
  polygon(
    p,
    [
      [x, y],
      [x + dx, y - dy],
      [x + dx, y],
    ],
    "#c9b38a",
    c.darkWood,
  );
  text(p, x + 45, y - 5, angle + "°", c.ink, 10);
  return { x: x + dx * 0.61, y: y - dy * 0.61 };
}
export function tiltBlock(p, x, y, angle, w = 42, h = 24) {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-rad(angle));
  block(p, -w / 2, -h, w, h);
  ctx.restore();
  return point(
    x - (h / 2) * Math.sin(rad(angle)),
    y - (h / 2) * Math.cos(rad(angle)),
  );
}
export const lesson = (controls, draw) => ({ controls, draw });

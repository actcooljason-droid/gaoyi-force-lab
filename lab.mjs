import {slideRig, drawInstruments} from "./traction.mjs";
export const range = (key, name, min, max, step, value, unit = "") => ({
  key,
  name,
  min,
  max,
  step,
  value,
  unit,
});
export const select = (key, name, options, value = 0) => ({
  key,
  name,
  options,
  value,
});
export const slideControls = [
  select("mode", "实验情境", [
    "木板固定",
    "木板向右更快",
    "匀速牵引测量",
    "加速牵引比较",
  ]),
  select("frame", "观察视角", ["地面", "木板"]),
  select("target", "受力对象", ["木块", "木板"]),
  range("mass", "木块总质量", 1, 4, 1, 2, "kg"),
  range("mu", "动摩擦因数", 0.1, 0.6, 0.05, 0.3),
];
export function slideState(v, t) {
  const m = v.mass,
    mu = v.mu,
    n = m * 10,
    b = v.mode === 1 ? 2 : 0,
    initial = v.mode === 1 ? 1 : 2,
    a = v.mode === 1 ? mu * 10 : -mu * 10,
    tc = Math.abs((b - initial) / a),
    dt = Math.min(t, tc);
  let speed = initial + a * dt,
    pos = initial * dt + (a * dt * dt) / 2 + b * (t - dt),
    f = t < tc ? -Math.sign(initial - b) * mu * n : 0,
    pull = 0;
  if (v.mode >= 2) {
    const acc = v.mode === 3 ? 1 : 0;
    speed = 1 + acc * t;
    pos = t + (acc * t * t) / 2;
    f = -mu * n;
    pull = mu * n + m * acc;
  }
  return { speed, pos, b, normal: n, f, pull };
}
export function pen(canvas, bench = false) {
  const W = 500,
    H = 232.5;
  const pixels = Math.max(1, Math.round((canvas.clientWidth || W) * (globalThis.devicePixelRatio || 1)));
  canvas.width = pixels;
  canvas.height = Math.max(1, Math.round(pixels * H / W));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (bench) {
    const wood = ctx.createLinearGradient(0,0,W,H);
    wood.addColorStop(0,"#e8dfcd"); wood.addColorStop(.6,"#d8cbb4"); wood.addColorStop(1,"#d0c3ac");
    ctx.fillStyle = wood; ctx.fillRect(0,0,W,H);
    ctx.lineWidth = .55;
    for (let y = 3; y < H; y += 5.7) {
      ctx.strokeStyle = "rgba(108,85,51,.09)";
      ctx.beginPath(); ctx.moveTo(0,y); ctx.bezierCurveTo(140,y-3,360,y+5,500,y+2); ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#f1f6f5"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#b9cdca";
    for (let x = 12; x < W; x += 15)
      for (let y = 12; y < H; y += 15) ctx.fillRect(x, y, 1, 1);
  }
  function line(x, y, X, Y, color = "#355271", width = 2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function label(x, y, str, color = "#263e5c", size = 13) {
    ctx.font = "600 " + size + "px system-ui";
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function arrow(x, y, dx, dy, color = "#c96227", tag = "") {
    if (Math.hypot(dx, dy) < 0.2) return;
    line(x, y, x + dx, y + dy, color, 3);
    const a = Math.atan2(dy, dx);
    for (const k of [-0.5, 0.5])
      line(
        x + dx,
        y + dy,
        x + dx - 9 * Math.cos(a + k),
        y + dy - 9 * Math.sin(a + k),
        color,
        3,
      );
    if (tag)
      label(
        Math.max(5, Math.min(433, x + dx + (dx < -1 ? -12 * tag.length - 4 : 4))),
        Math.max(16, Math.min(225, y + dy - 4)),
        tag,
        color,
        12,
      );
  }
  function dot(x, y, r = 5, c = "#315e4c") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  }
  return { ctx, line, box, label, arrow, dot };
}
export function drawSlide(p, v, time, reveal, held) {
  const state = slideState(v, time);
  const viewSpeed = v.frame ? state.b : 0;
  const scale = v.mode >= 2 ? 12 : 25;
  const x = v.mode >= 2 ? slideRig(v,time).blockX : 160 + (state.pos - viewSpeed * time) * scale;
  const boardShift = (state.b - viewSpeed) * time * scale;
  p.label(18, 25, v.frame ? "随木板观察" : "相对地面观察");
  p.label(386, 25, time.toFixed(2) + " s", "#485e7a", 12);
  p.box(23, 162, 454, 18, "#a7794f");
  p.box(23, 162, 454, 4, "#604a36");
  for (let tick = 0; tick < 24; tick++) {
    const pos = 25 + ((((tick * 22 + boardShift) % 446) + 446) % 446);
    p.line(pos, 177, pos + 7, 170, "#d3af84", 1);
  }
  const ctx = p.ctx;
  ctx.beginPath();
  ctx.moveTo(x - 34, 115);
  ctx.lineTo(x - 24, 105);
  ctx.lineTo(x + 40, 105);
  ctx.lineTo(x + 31, 115);
  ctx.closePath();
  ctx.fillStyle = "#e2b77c";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 31, 115);
  ctx.lineTo(x + 40, 105);
  ctx.lineTo(x + 40, 152);
  ctx.lineTo(x + 31, 162);
  ctx.closePath();
  ctx.fillStyle = "#966238";
  ctx.fill();
  p.box(x - 34, 115, 65, 47, "#c99b65");
  for (let grain = 0; grain < 4; grain++)
    p.line(x - 29, 121 + grain * 10, x - 15, 120 + grain * 10, "#bc8a54", 1);
  p.label(x - 19, 143, "木块", "#443321");
  p.label(26, 207, "水平木板", "#425c78");
  p.arrow(x, v.mode >= 2 ? 58 : 90, (state.speed - viewSpeed) * 19, 0, "#1762aa", "v");
  if (state.b && !v.frame) p.arrow(135, 201, 42, 0, "#1762aa", "板速");
  if (v.mode >= 2) drawInstruments(p,v,time,state,held);
  const force = (v.target ? -1 : 1) * state.f;
  if (reveal) {
    p.arrow(
      x,
      v.target ? 175 : 156,
      Math.sign(force) * Math.min(85, Math.abs(force) * 6),
      0,
      "#bd552e",
      "摩擦力",
    );
    if (!v.target) p.arrow(x - 9, 114, 0, -42, "#4775a2", "支持力");
    if (v.mode >= 2 && !v.target)
      p.arrow(x, 132, Math.min(98, state.pull * 5), 0, "#4775a2", "拉力");
  }
  return (
    "相对滑速 " +
    (state.speed - state.b).toFixed(2) +
    " m/s　支持力 " +
    state.normal +
    " N" +
    (reveal
      ? "　摩擦力 " +
        Math.abs(force).toFixed(1) +
        " N" +
        (force > 0 ? " 向右" : force < 0 ? " 向左" : "")
      : "") +
    (v.mode >= 2 ? "　测力计 " + state.pull.toFixed(1) + " N" : "")
  );
}

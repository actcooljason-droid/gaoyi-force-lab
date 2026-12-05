import { range, select } from "./lab.mjs";
import {
  c,
  n,
  rad,
  title,
  text,
  dash,
  block,
  circle,
  ramp,
  tiltBlock,
  lesson,
} from "./scene-art.mjs";

const state = lesson(
  [
    select("mode", "记录哪种运动", [
      "静止",
      "匀速直线",
      "加速直线",
      "匀速圆周",
    ]),
    range("spacing", "相邻两帧间隔", 0.25, 1, 0.25, 0.5, "s"),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "在相等的时间间隔记录速度",
      "浅色点为前一段时间的记录。比较各帧的速度大小与方向。",
    );
    const tau = Math.min(4, t),
      dt = v.spacing;
    function position(s) {
      if (v.mode === 0) return [133, 126, 0, 0];
      if (v.mode === 1) return [79 + 45 * s, 136, 45, 0];
      if (v.mode === 2) return [79 + 10 * s * s, 136, 20 * s, 0];
      return [
        195 + 65 * Math.cos(s),
        126 - 65 * Math.sin(s),
        -65 * Math.sin(s),
        -65 * Math.cos(s),
      ];
    }
    if (v.mode === 3) {
      const ctx = p.ctx;
      ctx.beginPath();
      ctx.arc(195, 126, 65, 0, 2 * Math.PI);
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else dash(p, 54, 136, 298, 136);
    const frames = Math.floor(tau / dt);
    for (let i = Math.max(0, frames - 4); i <= frames; i++) {
      const [x, y, dx, dy] = position(i * dt);
      p.dot(x, y, 3, c.muted);
      p.arrow(x, y, dx * 0.42, dy * 0.42, c.line);
    }
    const [x, y, dx, dy] = position(tau);
    p.arrow(x, y, dx * 0.42, dy * 0.42, c.blue);
    circle(p, x, y, 5, c.gold);
    text(p, 329, 79, "记录时长  " + n(tau) + " s", c.blue);
    text(p, 329, 104, "帧间隔  " + n(dt) + " s", c.muted);
    if (reveal)
      text(
        p,
        329,
        144,
        v.mode < 2 ? "处于平衡状态" : "处于非平衡状态",
        v.mode < 2 ? c.green : c.force,
      );
    return reveal
      ? [
          "速度始终为零，物体处于平衡状态。",
          "速度大小和方向均保持不变，物体处于平衡状态。",
          "速度大小随时间增大，物体不处于平衡状态。",
          "速率不变，但速度方向不断改变，物体不处于平衡状态。",
        ][v.mode]
      : "播放并观察相隔 " + n(dt) + " s 的速度箭头，判断是否保持同一速度。";
  },
);

const zero = lesson(
  [
    select("omit", "保留哪些外力", [
      "全部保留",
      "撤去向右的绳力",
      "撤去向上的绳力",
      "撤去斜向绳力",
    ]),
    range("horizontal", "向右绳原拉力", 1, 5, 1, 3, "N"),
  ],
  (p, v, t, reveal) => {
    const x = 238,
      y = 120,
      up = 4,
      h = v.horizontal,
      s = 14,
      forces = [
        [h, 0, c.force],
        [0, up, c.blue],
        [-h, -up, c.darkWood],
      ];
    title(
      p,
      "三力作用在同一个轻环上",
      "水平向右、竖直向上为正。撤力后的图表示刚撤去一根绳的瞬间。",
    );
    let fx = 0,
      fy = 0;
    forces.forEach(([a, b, color], i) => {
      if (v.omit === i + 1) {
        dash(p, x, y, x + a * s, y - b * s);
        return;
      }
      p.arrow(x, y, a * s, -b * s, color);
      fx += a;
      fy += b;
    });
    circle(p, x, y, 6, c.cream);
    text(p, 40, 71, "水平绳  " + h + " N", c.force);
    text(p, 40, 95, "竖直绳  4 N", c.blue);
    text(p, 40, 119, "斜绳  " + n(Math.hypot(h, up)) + " N", c.darkWood);
    if (reveal) {
      p.arrow(x, y, fx * s, -fy * s, c.green);
      text(p, 345, 93, "ΣFₓ = " + fx + " N", c.green);
      text(p, 345, 120, "ΣFᵧ = " + fy + " N", c.green);
    }
    return reveal
      ? "合力大小 " +
          n(Math.hypot(fx, fy)) +
          " N。" +
          (v.omit
            ? "剩余各力的合力与刚撤去的力等大、反向。"
            : "水平和竖直分量之和都为零，处于平衡状态。")
      : "先看三力如何平衡，再撤一力，预测剩余力的合力。";
  },
);

const solve = lesson(
  [
    select("model", "受力模型", ["光滑斜面与沿面轻绳", "两绳共同悬挂重物"]),
    range("angle", "斜面或左绳与水平夹角", 15, 55, 5, 30, "°"),
    select("axes", "选取坐标轴", ["水平与竖直", "顺着斜面或左绳"]),
  ],
  (p, v, t, reveal) => {
    const a = rad(v.angle),
      G = 10,
      b = rad(45);
    title(
      p,
      "同一个平衡条件，两种坐标轴",
      "红色表示重力，蓝色和绿色表示约束力。虚线为所选坐标轴。",
    );
    let q, forces, T, N;
    if (v.model === 0) {
      const contact = ramp(p, v.angle);
      q = tiltBlock(p, contact.x, contact.y, v.angle);
      const ex = Math.cos(a),
        ey = Math.sin(a);
      T = G * ey;
      N = G * ex;
      p.line(q.x, q.y, q.x + 90 * ex, q.y - 90 * ey, c.line, 2);
      forces = [
        [T * ex, T * ey, c.blue],
        [-N * ey, N * ex, c.green],
        [0, -G, c.force],
      ];
    } else {
      q = { x: 165, y: 115 };
      const left = (G * Math.cos(b)) / Math.sin(a + b),
        right = (G * Math.cos(a)) / Math.sin(a + b);
      T = left;
      N = right;
      p.line(
        q.x,
        q.y,
        q.x - 82 * Math.cos(a),
        q.y - 82 * Math.sin(a),
        c.line,
        2,
      );
      p.line(
        q.x,
        q.y,
        q.x + 82 * Math.cos(b),
        q.y - 82 * Math.sin(b),
        c.line,
        2,
      );
      block(p, q.x - 14, q.y + 3, 28, 13, "", c.gold);
      forces = [
        [-left * Math.cos(a), left * Math.sin(a), c.blue],
        [right * Math.cos(b), right * Math.sin(b), c.green],
        [0, -G, c.force],
      ];
    }
    const angle = v.axes ? (v.model ? Math.PI - a : a) : 0;
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      L = 67;
    dash(p, q.x - ca * L, q.y + sa * L, q.x + ca * L, q.y - sa * L);
    dash(p, q.x + sa * L, q.y + ca * L, q.x - sa * L, q.y - ca * L);
    text(p, q.x + ca * L + 3, q.y - sa * L, "x", c.muted, 10);
    text(p, q.x - sa * L + 3, q.y - ca * L, "y", c.muted, 10);
    forces.forEach(([x, y, col]) => p.arrow(q.x, q.y, 4.1 * x, -4.1 * y, col));
    circle(p, q.x, q.y, 4, c.cream);
    text(
      p,
      304,
      56,
      v.model ? "结点与重物取整体" : "研究对象为斜面上的物块",
      c.muted,
      11,
    );
    text(
      p,
      304,
      79,
      (v.model ? "左绳 θ = " : "斜面 θ = ") + v.angle + "°",
      c.blue,
    );
    text(p, 304, 100, v.model ? "右绳 45°，重物 10 N" : "重力 10 N", c.force);
    if (reveal) {
      text(
        p,
        304,
        125,
        (v.model ? "左绳张力 " : "沿面张力 ") + n(T) + " N",
        c.blue,
      );
      text(
        p,
        304,
        148,
        (v.model ? "右绳张力 " : "斜面支持力 ") + n(N) + " N",
        c.green,
      );
    }
    const projections = forces.map(([x, y]) => [
      x * ca + y * sa,
      -x * sa + y * ca,
    ]);
    const eq = (i) =>
      projections
        .map(([x, y]) => (i ? y : x))
        .map((f, k) =>
          k === 0
            ? n(f)
            : Math.abs(f) < 1e-8
              ? " + 0"
              : f < 0
                ? " − " + n(-f)
                : " + " + n(f),
        )
        .join("");
    return reveal
      ? "按蓝、绿、红三力顺序（单位 N），x 轴：" +
          eq(0) +
          " ≈ 0；y 轴：" +
          eq(1) +
          " ≈ 0。"
      : "先把三个力沿虚线坐标轴投影，令每个轴上的分量代数和为零。";
  },
);
export const equilibrium = { state, zero, solve };

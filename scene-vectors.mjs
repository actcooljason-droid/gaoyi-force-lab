import { range, select } from "./lab.mjs";
import {
  c,
  n,
  rad,
  title,
  text,
  polygon,
  dash,
  spring,
  circle,
  groundAxis,
  lesson,
} from "./scene-art.mjs";
import { solveResultant } from "./models/resultant-model.mjs";

const concurrent = lesson(
  [
    range("offset", "平移第三条作用线", -25, 25, 5, 0, "mm"),
    select("lines", "作图", ["只看力箭头", "延长三条作用线"]),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "研究平板上三条力的作用线",
      "箭尾为各力作用点。位置不同的作用点也可能对应相交于同一点的作用线。",
    );
    polygon(
      p,
      [
        [89, 90],
        [244, 62],
        [368, 95],
        [345, 176],
        [122, 175],
      ],
      "#d4c39d",
      c.darkWood,
    );
    const ox = 226,
      oy = 118,
      rows = [
        [1, 0, 0, c.force],
        [0.72, -0.69, 0, c.blue],
        [0.8, 0.6, v.offset, c.green],
      ];
    rows.forEach(([dx, dy, shift, color], i) => {
      const sign = i === 1 ? -1 : 1,
        ax = ox + sign * 48 * dx,
        ay = oy + shift + sign * 48 * dy;
      if (v.lines || reveal)
        dash(
          p,
          ox - 112 * dx,
          oy + shift - 112 * dy,
          ox + 112 * dx,
          oy + shift + 112 * dy,
          color,
        );
      p.arrow(ax, ay, 42 * dx, 42 * dy, color, "F" + (i + 1));
      circle(p, ax, ay, 3, c.cream, color);
    });
    if (v.lines || reveal) circle(p, ox, oy, 4, c.cream, c.ink);
    return reveal
      ? v.offset
        ? "前两条线的交点没有落在第三条线上，三力不共点。"
        : "三条作用线交于同一点，这三个力共点。"
      : "第三条作用线已竖直平移 " +
          v.offset +
          " mm。延长三条线，再判断是否共点。";
  },
);

const rubberK = 40,
  meterK = 40,
  rubberNatural = 0.08,
  meterNatural = 0.11;
function ringReading(v) {
  const alpha = rad(v.angle / 2),
    double = v.mode === 0;
  const F = double ? 4 : v.single,
    ringX = rubberNatural + F / rubberK;
  const T = double ? F / (2 * Math.cos(alpha)) : F,
    L = meterNatural + T / meterK;
  const dx = double ? L * Math.cos(alpha) : L,
    dy = double ? L * Math.sin(alpha) : 0;
  return solveResultant({
    natural: rubberNatural,
    rubberK,
    meterK,
    meterNatural,
    anchor: { x: 0, y: 0 },
    attached: double ? ["A", "B"] : ["A"],
    initial: { x: ringX, y: 0 },
    hands: { A: { x: ringX + dx, y: dy }, B: { x: ringX + dx, y: -dy } },
  });
}
const equivalent = lesson(
  [
    select("mode", "实验步骤", ["两绳拉到 O 点", "单绳复现 O 点"]),
    range("angle", "双绳夹角", 20, 100, 10, 60, "°"),
    range("single", "单绳拉力", 1, 7, 0.5, 3, "N"),
  ],
  (p, v, t, reveal) => {
    const obs = ringReading(v),
      x = 68 + obs.point.x * 520,
      y = 120,
      mark = 68 + 0.18 * 520;
    title(
      p,
      "同一个橡皮条，同一个结点位置",
      "虚线标记双绳拉出的目标 O。换为单绳，调节拉力使结点回到 O。",
    );
    p.box(57, 86, 11, 68, c.muted);
    spring(p, 68, y, x, y, 4, c.green);
    dash(p, mark, 58, mark, 187);
    text(p, mark - 5, 198, "O", c.muted);
    const double = v.mode === 0;
    for (const [id, side] of double
      ? [
          ["A", -1],
          ["B", 1],
        ]
      : [["A", 0]]) {
      const F = obs.meters[id].force,
        a = side * rad(v.angle / 2),
        L = double ? 95 : 110;
      p.line(x, y, x + L * Math.cos(a), y + L * Math.sin(a), c.line, 3);
      p.arrow(
        x,
        y,
        11 * F * Math.cos(a),
        11 * F * Math.sin(a),
        id === "A" ? c.force : c.blue,
      );
      text(
        p,
        x + L * Math.cos(a) + 5,
        y + L * Math.sin(a) + 4,
        id + "  " + n(F) + " N",
        c.ink,
        11,
      );
    }
    circle(p, x, y, 5, c.cream);
    const delta = (obs.point.x - 0.18) * 100;
    return double
      ? "结点位于 O。每绳拉力为 " +
          n(obs.meters.A.force) +
          " N。改变夹角后，比较单绳怎样复现 O。"
      : Math.abs(delta) < 1e-8
        ? "结点与 O 重合。单绳的 " +
          n(v.single) +
          " N 拉力与原两力的作用效果相同。"
        : "结点在 O 的" +
          (delta > 0 ? "右" : "左") +
          "侧 " +
          n(Math.abs(delta)) +
          " cm。" +
          (reveal ? "应将单绳调至 4 N。" : "继续调节单绳拉力。");
  },
);

const parallelogram = lesson(
  [
    range("a", "第一分力 F₁", 1, 6, 1, 3, "N"),
    range("b", "第二分力 F₂", 1, 6, 1, 4, "N"),
    range("angle", "两力夹角", 0, 180, 15, 90, "°"),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "补全平行四边形",
      "橙、蓝两箭头为邻边。切换受力图可显示从公共起点出发的对角线。",
    );
    const ox = 222,
      oy = 168,
      scale = 14,
      dx1 = scale * v.a,
      dx2 = scale * v.b * Math.cos(rad(v.angle)),
      dy2 = -scale * v.b * Math.sin(rad(v.angle));
    dash(p, ox + dx1, oy, ox + dx1 + dx2, oy + dy2);
    dash(p, ox + dx2, oy + dy2, ox + dx1 + dx2, oy + dy2);
    p.arrow(ox, oy, dx1, 0, c.force);
    p.arrow(ox, oy, dx2, dy2, c.blue);
    if (reveal) p.arrow(ox, oy, dx1 + dx2, dy2, c.green);
    circle(p, ox, oy, 4, c.cream);
    text(p, ox - 14, oy + 18, "O", c.muted);
    text(p, 35, 60, "F₁   " + v.a + " N", c.force);
    text(p, 35, 80, "F₂   " + v.b + " N", c.blue);
    text(p, 35, 100, "θ    " + v.angle + "°", c.muted);
    const F = Math.hypot(dx1 + dx2, dy2) / scale;
    return reveal
      ? "合力大小为 " +
          n(F) +
          " N。" +
          (F < 1e-8
            ? "两力等大反向，合力为零。"
            : v.angle === 90
              ? "夹角为直角时，可用勾股定理核对。"
              : "合力沿从公共起点到对角顶点的方向。")
      : "固定两分力，把夹角从 0° 调至 180°，预测合力大小的变化。";
  },
);

const split = lesson(
  [
    range("force", "水平向右的待分解力", 2, 6, 1, 4, "N"),
    range("upper", "第一方向与水平线的夹角", 15, 75, 15, 45, "°"),
    range("lower", "第二方向与水平线的夹角（下方）", 15, 75, 15, 30, "°"),
  ],
  (p, v, t, reveal) => {
    const a = rad(v.upper),
      b = rad(v.lower),
      A = (v.force * Math.sin(b)) / Math.sin(a + b),
      B = (v.force * Math.sin(a)) / Math.sin(a + b);
    const x = 171,
      y = 121,
      s = 18,
      ax = s * A * Math.cos(a),
      ay = -s * A * Math.sin(a),
      bx = s * B * Math.cos(b),
      by = s * B * Math.sin(b);
    title(
      p,
      "由给定对角线反求两条邻边",
      "两条虚线指定分力方向。保持合力不变，改变一条虚线方向再作比较。",
    );
    dash(p, x, y, x + 109 * Math.cos(a), y - 109 * Math.sin(a), c.force);
    dash(p, x, y, x + 100 * Math.cos(b), y + 100 * Math.sin(b), c.blue);
    p.arrow(x, y, v.force * s, 0, c.green);
    if (reveal) {
      dash(p, x + ax, y + ay, x + v.force * s, y, c.blue);
      dash(p, x + bx, y + by, x + v.force * s, y, c.force);
      p.arrow(x, y, ax, ay, c.force);
      p.arrow(x, y, bx, by, c.blue);
    }
    circle(p, x, y, 4, c.cream);
    text(p, 320, 84, "合力   " + v.force + " N", c.green);
    text(p, 320, 112, "上方   " + v.upper + "°", c.force);
    text(p, 320, 139, "下方   " + v.lower + "°", c.blue);
    return reveal
      ? "沿上方虚线的分力为 " +
          n(A) +
          " N，沿下方虚线的分力为 " +
          n(B) +
          " N。竖直分量相互抵消。"
      : "两条分解方向固定后，能作出几组以该水平力为对角线的平行四边形？";
  },
);

const multiple = lesson(
  [
    range("west", "向左的力 C", 1, 5, 1, 2, "N"),
    select("order", "相加次序", ["A → B → C", "C → A → B", "B → C → A"]),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "把三支力箭头首尾相接",
      "平移箭头时保持方向和长度。每格代表 1 N，绿色为从起点到终点的合力。",
    );
    const vectors = [
        [4, 0, "A", c.force],
        [0, -3, "B", c.blue],
        [-v.west, 0, "C", c.darkWood],
      ],
      s = 18;
    const orders = [
        [0, 1, 2],
        [2, 0, 1],
        [1, 2, 0],
      ],
      x = 244,
      y = 158;
    let px = x,
      py = y;
    for (let i = -5; i <= 5; i++) dash(p, x + i * s, 64, x + i * s, 184);
    for (let i = -5; i <= 1; i++) dash(p, 140, y + i * s, 351, y + i * s);
    orders[v.order].forEach((index) => {
      const [a, b, tag, color] = vectors[index];
      p.arrow(px, py, a * s, b * s, color);
      text(p, px + (a * s) / 2 + 3, py + (b * s) / 2 - 5, tag, color, 10);
      px += a * s;
      py += b * s;
    });
    if (reveal) p.arrow(x, y, px - x, py - y, c.green);
    circle(p, x, y, 4, c.cream);
    circle(p, px, py, 4, c.cream, c.green);
    text(p, 39, 74, "A  向右 4 N", c.force);
    text(p, 39, 100, "B  向上 3 N", c.blue);
    text(p, 39, 126, "C  向左 " + v.west + " N", c.darkWood);
    return reveal
      ? "水平分量（向右为正）为 " +
          (4 - v.west) +
          " N，竖直分量向上 3 N。合力大小 " +
          n(Math.hypot(4 - v.west, 3)) +
          " N。"
      : "改变相加次序，比较起点、终点的位置和折线形状。";
  },
);

const vector = lesson(
  [
    range("distance", "每一段的长度", 1, 5, 1, 3, "m"),
    select("turn", "第二段的行走方向", ["向西折返", "向北转弯", "继续向东"]),
  ],
  (p, v, t, reveal) => {
    const L = v.distance,
      dir = [
        [-1, 0],
        [0, -1],
        [1, 0],
      ][v.turn],
      s = 17,
      x = 111,
      y = 157;
    // The walker covers 2 m/s in each segment, then stays at the endpoint.
    const d = Math.min(2 * L, 2 * t),
      a = Math.min(d, L),
      b = Math.max(0, d - L);
    const xx = x + s * (a + b * dir[0]),
      yy = y + s * b * dir[1];
    title(
      p,
      "同一条行走记录，两个测量量",
      "从 O 点向东，以 2 m/s 行走两段。虚线为路线，蓝点为当前位置。",
    );
    dash(p, x, y, x + L * s, y, c.muted);
    dash(
      p,
      x + L * s,
      y,
      x + L * s * (1 + dir[0]),
      y + L * s * dir[1],
      c.muted,
    );
    p.line(x, y, x + a * s, y, c.force, 3);
    if (b > 0)
      p.line(
        x + L * s,
        y,
        x + L * s + b * s * dir[0],
        y + b * s * dir[1],
        c.blue,
        3,
      );
    if (reveal) p.arrow(x, y, xx - x, yy - y, c.green);
    circle(p, x, y, 4, c.cream);
    circle(p, xx, yy, 6, c.blue);
    text(p, x - 10, y + 21, "O");
    text(p, 340, 86, "累计路程", c.muted);
    text(p, 340, 111, n(d) + " m", c.force, 19);
    text(
      p,
      340,
      146,
      reveal
        ? "位移大小  " + n(Math.hypot(xx - x, yy - y) / s) + " m"
        : "终点在哪里？",
      c.green,
    );
    return (
      "已走 " +
      n(d) +
      " m，" +
      (reveal
        ? "位移大小为 " +
          n(Math.hypot(xx - x, yy - y) / s) +
          " m。" +
          (d >= 2 * L && v.turn === 0
            ? "回到起点时，路程仍为两段长度之和。"
            : "位移由初、末位置确定。")
        : "观察位置后，预测位移随第二段行走的变化。")
    );
  },
);
export const vectors = {
  concurrent,
  equivalent,
  parallelogram,
  split,
  multiple,
  vector,
};

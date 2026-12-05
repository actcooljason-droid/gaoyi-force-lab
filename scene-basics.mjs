import { range, select } from "./lab.mjs";
import {
  c,
  n,
  rad,
  title,
  text,
  polygon,
  dash,
  board,
  block,
  spring,
  circle,
  groundAxis,
  ramp,
  tiltBlock,
  lesson,
} from "./scene-art.mjs";

const force = lesson(
  [
    select("target", "观察哪辆小车", ["左车 A", "右车 B"]),
    range("push", "弹簧弹开瞬间的推力", 1, 5, 1, 3, "N"),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "弹簧释放的瞬间",
      "俯看水平光滑轨道。箭头表示指定车辆所受的弹力。",
    );
    board(p, 44, 172, 410);
    for (const [i, x] of [115, 299].entries()) {
      const selected = i === v.target;
      block(
        p,
        x,
        105,
        84,
        43,
        selected ? "研究对象" : "",
        selected ? c.gold : c.sky,
      );
      for (const dx of [16, 68]) circle(p, x + dx, 158, 12, c.muted);
      text(p, x + 26, 93, i ? "B 车" : "A 车");
    }
    spring(p, 199, 128, 299, 128, 4 + v.push);
    text(p, 217, 156, "轻弹簧", c.muted, 11);
    const x = v.target ? 299 : 199,
      sgn = v.target ? 1 : -1;
    if (reveal) p.arrow(x, 128, sgn * v.push * 15, 0, c.force);
    text(p, 324, 55, "瞬时弹力  " + v.push + " N", c.force);
    return reveal
      ? "弹簧是施力物体。" +
          (v.target ? "右车 B 受向右" : "左车 A 受向左") +
          "的弹力，大小为 " +
          v.push +
          " N。"
      : "切换研究对象，判断弹簧分别把哪辆车推向哪一侧。";
  },
);

const diagram = lesson(
  [
    select("method", "作图方式", ["力的图示", "力的示意图"]),
    select("point", "放置作用点", ["物块中心", "右侧系绳点"]),
    range("mag", "力的大小", 1, 6, 1, 4, "N"),
    range("angle", "与水平向右的夹角", 0, 90, 15, 30, "°"),
    select("scale", "图示标度", ["每格 1 N", "每格 2 N"]),
  ],
  (p, v, t, reveal) => {
    const unit = v.scale + 1,
      size = 16,
      len = v.method ? 68 : (v.mag / unit) * size;
    title(
      p,
      v.method ? "标出受力的物块与方向" : "从作用点按标度画出力",
      "角度从水平向右起算；力的大小、方向和作用点共同确定一个力。",
    );
    board(p, 58, 172, 357);
    block(p, 136, 112, 96, 60);
    const x = v.point ? 232 : 184,
      y = 142,
      a = rad(v.angle);
    dash(p, x, y, x + 124, y);
    p.arrow(x, y, len * Math.cos(a), -len * Math.sin(a), c.force);
    circle(p, x, y, 4, c.cream, c.force);
    text(p, 48, 61, v.method ? "箭头旁注明力值" : "标度", c.muted, 11);
    if (!v.method) {
      p.line(49, 74, 49 + size, 74, c.blue, 3);
      text(p, 75, 78, unit + " N", c.blue);
    }
    text(p, 302, 64, "F = " + v.mag + " N", c.force);
    text(p, 302, 85, "方向角  " + v.angle + "°", c.ink);
    if (reveal && !v.method)
      text(p, 302, 108, "箭长  " + n(v.mag / unit) + " 格", c.blue);
    return v.method
      ? "示意图给出指定作用点和方向，旁注力值 " +
          v.mag +
          " N；箭长无需按标度换算。"
      : "所选作用点为" +
          (v.point ? "右侧系绳点" : "物块中心") +
          "。" +
          (reveal
            ? v.mag + " N ÷ " + unit + " N/格 = " + n(v.mag / unit) + " 格。"
            : "改变标度，比较同一个力在图上的长度。");
  },
);

const gravity = lesson(
  [
    range("mass", "物体质量", 1, 5, 1, 2, "kg"),
    range("angle", "斜面倾角", 0, 35, 5, 20, "°"),
    select("planet", "所在天体", ["地球 g ≈ 9.8 N/kg", "月球 g ≈ 1.6 N/kg"]),
  ],
  (p, v, t, reveal) => {
    const g = v.planet ? 1.6 : 9.8,
      G = v.mass * g;
    title(
      p,
      "转动斜面，观察当地竖直方向",
      "同一物体移到另一处，质量保持不变。虚线为铅垂方向。",
    );
    const q = ramp(p, v.angle),
      b = tiltBlock(p, q.x, q.y, v.angle);
    dash(p, b.x, 42, b.x, 193);
    circle(p, b.x, b.y, 3.5, c.cream);
    if (reveal) p.arrow(b.x, b.y, 0, G * 0.65, c.force, "G");
    p.line(339, 56, 339, 139, c.muted, 2);
    polygon(
      p,
      [
        [333, 139],
        [345, 139],
        [339, 152],
      ],
      c.gold,
    );
    text(p, 361, 92, "铅垂线");
    text(p, 316, 185, "m = " + v.mass + " kg", c.blue);
    return (
      "当地 g ≈ " +
      g +
      " N/kg。" +
      (reveal
        ? "重力约 " + n(G) + " N，始终竖直向下。"
        : "比较铅垂线与斜面法线，预测重力的方向和大小。")
    );
  },
);

function plate(p, x, y, a, ballast) {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  polygon(
    p,
    [
      [-53, -31],
      [53, -31],
      [53, 31],
      [-53, 31],
    ],
    "#d3b57e",
    c.darkWood,
  );
  circle(p, ballast, 0, 7, c.blue);
  ctx.restore();
}
const pins = [
  [-43, -23],
  [42, -24],
];
const center = lesson(
  [
    select("phase", "悬挂步骤", [
      "用 A 孔悬挂",
      "改用 B 孔悬挂",
      "在薄板上叠合两次记录",
    ]),
    range("weight", "配重在板上的横向位置", -40, 40, 10, 20, "mm"),
  ],
  (p, v, t, reveal) => {
    const cx = v.weight / 2,
      active = v.phase === 0 ? 0 : 1,
      [ax, ay] = pins[active];
    const a = Math.PI / 2 - Math.atan2(-ay, cx - ax),
      co = Math.cos(a),
      si = Math.sin(a);
    const x = 132 - ax * co + ay * si,
      y = 74 - ax * si - ay * co;
    title(
      p,
      "两次悬挂同一块薄板",
      "蓝点为配重，质量与均匀薄板相等。右图按薄板原坐标记录铅垂线。",
    );
    board(p, 99, 42, 66);
    p.line(132, 48, 132, 74, c.ink);
    plate(p, x, y, a, v.weight);
    circle(p, 132, 74, 4, c.cream);
    dash(p, 132, 74, 132, 182, c.force);
    polygon(
      p,
      [
        [128, 180],
        [136, 180],
        [132, 190],
      ],
      c.force,
    );
    text(p, 44, 106, (active ? "B" : "A") + " 孔");
    text(p, 308, 63, "板上留痕", c.muted);
    const X = 348,
      Y = 126;
    plate(p, X, Y, 0, v.weight);
    pins.forEach(([px, py], i) => {
      circle(p, X + px, Y + py, 3, c.cream);
      text(p, X + px - 4, Y + py - 12, i ? "B" : "A", c.muted, 10);
      if ((v.phase === active && i === active) || v.phase === 2) {
        const dx = cx - px,
          dy = -py;
        const u = Math.min(
          (31 - py) / dy,
          dx > 0 ? (53 - px) / dx : (-53 - px) / dx,
        );
        p.line(
          X + px,
          Y + py,
          X + px + u * dx,
          Y + py + u * dy,
          i ? c.blue : c.force,
          2,
        );
      }
    });
    if (reveal && v.phase === 2) {
      circle(p, X + cx, Y, 4, c.cream, c.red);
      text(p, 299, 183, "交点 G", c.red);
    }
    return v.phase === 2
      ? reveal
        ? "两条记录线交于组合体重心 G，位于板中心" +
          (cx === 0
            ? "处"
            : (cx > 0 ? "右侧 " : "左侧 ") + n(Math.abs(cx)) + " mm") +
          "。"
        : "移动配重，观察两次记录的交点向哪一侧偏移。"
      : "薄板静止后，重心落在经过 " +
          (active ? "B" : "A") +
          " 孔的铅垂线上。换另一孔悬挂，再叠合两次记录。";
  },
);

const contact = lesson(
  [
    select("status", "两块材料的状态", [
      "隔开",
      "刚好接触，无挤压",
      "互相挤压",
    ]),
    range("squeeze", "挤压时的压缩量", 1, 5, 1, 3, "mm"),
  ],
  (p, v, t, reveal) => {
    const d = v.status === 2 ? v.squeeze : 0,
      gap = v.status === 0 ? 25 : 0;
    title(
      p,
      "从留有空隙到相互挤压",
      "水平面光滑，缓慢移动右侧挡板，各帧均为静态。",
    );
    board(p, 49, 161, 393);
    p.box(74, 70, 8, 92, c.darkWood);
    const x = 82,
      w = 147 - d * 3;
    block(p, x, 101, w, 59, "弹性块 A", c.sky);
    block(p, x + w + gap, 101, 111 - d * 2, 59, "弹性块 B", c.gold);
    p.box(x + w + gap + 111 - d * 2, 93, 8, 68, c.darkWood);
    dash(p, 229, 60, 229, 165);
    text(p, 189, 52, "A 原右端", c.muted, 11);
    if (reveal && d) {
      p.arrow(x + w, 117, -d * 10, 0, c.force);
      p.arrow(x + w, 139, d * 10, 0, c.blue);
    }
    return [
      "两块材料之间有空隙，两块之间的接触力为零。",
      "两块材料的表面刚相遇，水平法向形变为零，压力为零。",
      "两块材料相互挤压，A 的压缩量为 " +
        d +
        " mm。" +
        (reveal
          ? "B 对 A 的压力向左，A 对 B 的压力向右。"
          : "判断界面两侧压力的方向。"),
    ][v.status];
  },
);

const deform = lesson(
  [
    select("material", "材料", ["弹性海绵", "可塑油泥"]),
    range("depth", "压下量", 0, 5, 1, 3, "cm"),
    select("stage", "观察阶段", ["下压时", "撤去压板后"]),
  ],
  (p, v, t, reveal) => {
    const residual = v.material ? v.depth * 0.7 : 0,
      compressed = v.stage ? residual : v.depth;
    const h = 83 - 8 * compressed,
      w = 90 + 5 * compressed,
      left = 250 - w / 2,
      top = 169 - h;
    title(
      p,
      "撤力后能恢复多少",
      "虚线标记原始轮廓。油泥的残余形变量采用示意值。",
    );
    board(p, 76, 170, 343);
    dash(p, 205, 86, 295, 86);
    dash(p, 205, 86, 205, 170);
    dash(p, 295, 86, 295, 170);
    block(
      p,
      left,
      top,
      w,
      h,
      v.material ? "油泥" : "海绵",
      v.material ? "#c59472" : c.gold,
    );
    if (!v.material) {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 5; i++)
          p.dot(
            left + 9 + (i * (w - 18)) / 4,
            top + 7 + (j * (h - 14)) / 2,
            1.6,
            c.darkWood,
          );
    }
    const plateY = v.stage ? 56 : top - 7;
    p.box(left - 10, plateY, w + 20, 6, c.blue);
    if (!v.stage && v.depth) p.arrow(250, plateY - 35, 0, 28, c.force);
    text(p, 46, 104, "原高", c.muted);
    text(p, 355, 132, "形变量", c.muted);
    text(p, 355, 154, n(compressed) + " cm", c.blue, 16);
    return (
      (v.stage ? "撤力后" : "下压时") +
      "，相对原状缩短 " +
      n(compressed) +
      " cm。" +
      (reveal
        ? v.stage
          ? residual
            ? "仍有残余形变。"
            : "已恢复原状。"
          : "需撤去压板，观察材料是否恢复。"
        : "比较两种材料卸载后的形状。")
    );
  },
);

const elastic = lesson(
  [
    range("extension", "相对原长的变化", -4, 4, 1, 2, "cm"),
    select("target", "观察对象", ["弹簧右端的小球", "左侧固定支座"]),
  ],
  (p, v, t, reveal) => {
    const end = 267 + v.extension * 15,
      dir = v.target ? 1 : -1,
      org = v.target ? 87 : end;
    title(
      p,
      "拉长与压短同一轻弹簧",
      "约定向右为正。小球由手保持在选定位置，仅观察弹簧施加的力。",
    );
    p.box(75, 67, 12, 86, c.darkWood);
    spring(p, 87, 111, end, 111, 9);
    circle(p, end + 13, 111, 13, c.gold);
    dash(p, 267, 70, 267, 175);
    groundAxis(p, 147, 175, 387, 15, "每格 1 cm");
    text(p, 242, 196, "原长右端", c.muted, 10);
    if (reveal) p.arrow(org, 105, dir * v.extension * 13, 0, c.force);
    text(p, 45, 55, v.target ? "观察支座" : "观察小球", c.blue);
    const dirName = dir * v.extension > 0 ? "向右" : "向左";
    return v.extension === 0
      ? "弹簧处于自然长度，对两端物体的弹力为零。"
      : (v.extension > 0 ? "弹簧拉长 " : "弹簧压短 ") +
          Math.abs(v.extension) +
          " cm。" +
          (reveal
            ? "弹簧对" +
              (v.target ? "支座" : "小球") +
              "的弹力" +
              dirName +
              "。"
            : "弹簧恢复原长时，其右端将向哪一侧运动？");
  },
);

const hooke = lesson(
  [
    range("weights", "50 g 钩码数", 0, 5, 1, 3, "个"),
    select("spring", "选用弹簧", ["弹簧 A", "弹簧 B"]),
  ],
  (p, v, t, reveal) => {
    const k = v.spring ? 50 : 25,
      F = v.weights * 0.5,
      cm = (F / k) * 100,
      top = 54,
      bottom = top + (8 + cm) * 5.2;
    title(
      p,
      "逐次加挂，读出静止后的长度",
      "轻弹簧保持在弹性限度内，g 取 10 N/kg。橙点是当前载荷。",
    );
    board(p, 64, 45, 108);
    spring(p, 116, top, 116, bottom, 6);
    for (let i = 0; i < v.weights; i++)
      block(p, 107, bottom + i * 6, 18, 5, "", c.gold);
    p.line(165, top, 165, 158, c.muted);
    for (let i = 0; i <= 10; i++) {
      const y = top + (8 + i) * 5.2;
      p.line(158, y, 165, y, c.muted, 1);
      if (i % 5 === 0) text(p, 170, y + 3, String(i), c.muted, 10);
    }
    text(p, 149, 176, "伸长 / cm", c.muted, 10);
    dash(p, 73, top + 8 * 5.2, 156, top + 8 * 5.2);
    dash(p, 121, bottom, 158, bottom, c.force);
    const gx = 264,
      gy = 173,
      sx = 16,
      sy = 39;
    p.arrow(gx, gy, 176, 0, c.muted);
    p.arrow(gx, gy, 0, -118, c.muted);
    text(p, gx - 13, gy + 12, "0", c.muted, 10);
    text(p, 400, 193, "x / cm", c.muted, 10);
    text(p, 235, 48, "F / N", c.muted, 10);
    for (const i of [1, 2]) {
      p.line(gx - 3, gy - i * sy, gx + 3, gy - i * sy, c.muted, 1);
      text(p, gx - 14, gy - i * sy + 4, String(i), c.muted, 10);
    }
    for (const i of [5, 10]) {
      p.line(gx + i * sx, gy - 3, gx + i * sx, gy + 3, c.muted, 1);
      text(p, gx + i * sx - 4, gy + 13, String(i), c.muted, 10);
    }
    if (reveal)
      p.line(gx, gy, gx + (2.5 / k) * 100 * sx, gy - 2.5 * sy, c.green, 2);
    for (let i = 0; i <= v.weights; i++)
      circle(
        p,
        gx + ((i * 0.5) / k) * 100 * sx,
        gy - i * 0.5 * sy,
        3.8,
        i === v.weights ? c.force : c.cream,
      );
    return (
      "原长 8 cm，总长 " +
      n(8 + cm) +
      " cm，伸长 " +
      n(cm) +
      " cm。静止时弹力 " +
      n(F) +
      " N。" +
      (reveal
        ? "F–x 图线斜率为 " + k + " N/m。"
        : "换用另一根弹簧，比较相同载荷对应的伸长。")
    );
  },
);

export const basics = {
  force,
  diagram,
  gravity,
  center,
  contact,
  deform,
  elastic,
  hooke,
};

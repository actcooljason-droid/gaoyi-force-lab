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
  lesson,
} from "./scene-art.mjs";

const staticFriction = lesson(
  [
    select("load", "推动物体", ["木块（3 kg）", "沙发（10 kg）"]),
    range("push", "从静止开始施加恒推力", 0, 55, 1, 8, "N"),
  ],
  (p, v, t, reveal) => {
    const mass = v.load ? 10 : 3,
      limit = 0.4 * mass * 10,
      slips = v.push > limit,
      f = slips ? 0.3 * mass * 10 : v.push;
    const travel = ((0.5 * (v.push - f)) / mass) * t * t,
      offset = slips ? Math.min(95, travel * 10) : 0,
      x = 98 + offset;
    title(
      p,
      "从静止开始的推力试验",
      "保持同一地面，最大静摩擦力为正压力的 0.40 倍，滑动摩擦力为 0.30 倍。",
    );
    board(p, 49, 163, 403);
    dash(p, 98, 82, 98, 163);
    if (v.load) {
      block(p, x, 117, 90, 42, "沙发", c.gold);
      block(p, x - 5, 98, 15, 60, "", c.wood);
      block(p, x + 81, 98, 15, 60, "", c.wood);
      for (const dx of [5, 74]) p.box(x + dx, 159, 6, 4, c.darkWood);
    } else block(p, x, 119, 73, 44, "木块");
    p.arrow(x, 112, v.push * 1.6, 0, c.blue);
    if (reveal) p.arrow(x + 35, 158, -f * 1.6, 0, c.force);
    text(p, 309, 76, "最大静摩擦力", c.muted);
    text(p, 309, 98, n(limit) + " N", c.green, 19);
    text(p, 309, 130, slips ? "已起滑" : "保持静止", slips ? c.force : c.blue);
    return (
      "推力 " +
      v.push +
      " N，" +
      (slips ? "超过" : "未超过") +
      "静摩擦上限 " +
      n(limit) +
      " N。" +
      (reveal
        ? (slips ? "滑动" : "静") + "摩擦力大小为 " + n(f) + " N。"
        : "逐格调大推力，检查哪一步开始滑动。")
    );
  },
);

const drag = lesson(
  [
    range("speed", "物体对地向下速度", 0, 12, 1, 6, "m/s"),
    range("air", "空气对地向下速度", -8, 12, 1, 0, "m/s"),
    select("canopy", "伞面状态", ["收起", "半张开", "全张开"]),
  ],
  (p, v, t, reveal) => {
    const rel = v.speed - v.air,
      area = [0.15, 0.8, 1.6][v.canopy],
      width = [16, 48, 80][v.canopy];
    const drag = 0.5 * 1.2 * 0.9 * area * rel * Math.abs(rel);
    title(
      p,
      "下落中的伞与相对气流",
      "空气向下速度为负值表示向上吹。比较方向时，先求物体相对空气的速度。",
    );
    const y = 88;
    p.ctx.beginPath();
    p.ctx.moveTo(207 - width, y + 13);
    p.ctx.quadraticCurveTo(207, y - 38, 207 + width, y + 13);
    p.ctx.lineTo(207 - width, y + 13);
    p.ctx.fillStyle = c.blue;
    p.ctx.fill();
    p.ctx.strokeStyle = c.ink;
    p.ctx.stroke();
    for (const dx of [-width, 0, width])
      p.line(207 + dx, y + 13, 207, y + 61, c.muted, 1);
    circle(p, 207, y + 68, 7, c.gold);
    p.line(207, y + 73, 207, y + 91, c.ink, 3);
    p.line(207, y + 91, 200, y + 102, c.ink, 2);
    p.line(207, y + 91, 214, y + 102, c.ink, 2);
    for (let i = 0; i < 5; i++) {
      const yy = 60 + ((i * 31 + ((v.air * t * 6) % 31) + 31) % 145);
      if (v.air)
        p.arrow(71, yy, 0, Math.sign(v.air) * (6 + Math.abs(v.air)), c.muted);
      else p.line(65, yy, 77, yy, c.line, 1);
    }
    text(p, 50, 201, "空气", c.muted);
    if (reveal && rel)
      p.arrow(
        231,
        146,
        0,
        -Math.sign(rel) * (10 + Math.min(70, Math.sqrt(Math.abs(drag)) * 4)),
        c.force,
        "阻力",
      );
    text(p, 314, 80, "向下为正", c.muted);
    text(p, 314, 109, "相对速度  " + n(rel) + " m/s", c.blue);
    text(p, 314, 135, "迎风面积  " + n(area) + " m²", c.blue);
    return reveal
      ? rel === 0
        ? "相对气流速度为零，模型中的空气阻力为零。"
        : "阻力竖直向" +
          (rel > 0 ? "上" : "下") +
          "。在本模型中，保持外形系数时，阻力大小与迎风面积及相对速率的平方成正比。"
      : "改变风速直到空气追上物体，观察相对速度的符号；再比较不同伞面。";
  },
);

const pair = lesson(
  [
    select("target", "选择受力对象", ["左手 A", "右手 B"]),
    range("push", "两手互推的力", 1, 8, 1, 4, "N"),
  ],
  (p, v, t, reveal) => {
    title(
      p,
      "隔着接触面辨认一对相互作用力",
      "两手在接触处缓慢相互推压；粗箭头画在选定的受力物体上。",
    );
    const joint = 245;
    polygon(
      p,
      [
        [56, 106],
        [166, 106],
        [194, 91],
        [223, 91],
        [joint, 115],
        [joint, 143],
        [179, 149],
        [56, 140],
      ],
      v.target ? c.light : c.gold,
    );
    polygon(
      p,
      [
        [joint, 115],
        [273, 90],
        [300, 90],
        [332, 104],
        [440, 101],
        [440, 141],
        [312, 147],
        [joint, 143],
      ],
      v.target ? c.gold : c.light,
    );
    text(p, 91, 131, "左手 A");
    text(p, 355, 131, "右手 B");
    dash(p, joint, 70, joint, 175, c.muted);
    text(p, 221, 188, "接触处", c.muted, 11);
    if (reveal)
      p.arrow(joint, 116, (v.target ? 1 : -1) * v.push * 12, 0, c.force);
    text(
      p,
      53,
      59,
      v.target ? "施力者 A → 受力者 B" : "施力者 B → 受力者 A",
      c.blue,
    );
    return (
      (v.target ? "左手 A 推右手 B" : "右手 B 推左手 A") +
      "，大小为 " +
      v.push +
      " N。" +
      (reveal
        ? "所选手受力向" + (v.target ? "右" : "左") + "；交换对象后箭头反向。"
        : "交换对象，比较力的大小与方向。")
    );
  },
);

const third = lesson(
  [
    range("pull", "基础拉力", 2, 6, 1, 4, "N"),
    select("pattern", "牵引方式", ["恒定拉力", "缓慢周期变化"]),
  ],
  (p, v, t, reveal) => {
    const reading = (s) => v.pull + (v.pattern ? 1.3 * Math.sin(s * 1.5) : 0),
      F = reading(t);
    title(
      p,
      "两只相扣的理想轻测力计",
      "同一时刻记录。下图用正值表示读数大小，两列曲线错开显示以便比较。",
    );
    const left = 57,
      right = 203;
    for (const [i, x] of [left, right].entries()) {
      block(p, x, 84, 107, 40, "", i ? c.light : c.sky);
      p.box(x + 10, 100, 70, 8, c.cream);
      for (let k = 0; k <= 7; k++)
        p.line(x + 10 + k * 10, 100, x + 10 + k * 10, 104, c.muted, 1);
      const needle = x + 10 + F * 9;
      p.line(needle, 96, needle, 111, c.force, 2);
      text(p, x + 43, 143, i ? "乙" : "甲");
    }
    p.line(164, 104, 203, 104, c.ink, 2);
    circle(p, 184, 104, 4, c.cream);
    p.arrow(55, 105, -F * 3, 0, c.blue);
    p.arrow(311, 105, F * 3, 0, c.blue);
    text(p, 60, 180, "甲  " + n(F) + " N", c.blue, 15);
    text(p, 201, 180, reveal ? "乙  " + n(F) + " N" : "乙  ？ N", c.green, 15);
    for (const [i, y] of [106, 161].entries()) {
      const color = i ? c.green : c.blue;
      p.line(347, y, 468, y, c.line, 1);
      text(p, 342, y + 17, i ? "乙 · t" : "甲 · t", color, 10);
      if (i && !reveal) continue;
      const elapsed = Math.min(4, t),
        start = t - elapsed;
      for (let j = 1; j <= 40; j++) {
        const ta = start + (elapsed * (j - 1)) / 40,
          tb = start + (elapsed * j) / 40;
        p.line(
          347 + (ta - start) * 29,
          y - reading(ta) * 4,
          347 + (tb - start) * 29,
          y - reading(tb) * 4,
          color,
          2,
        );
      }
      p.dot(347 + elapsed * 29, y - F * 4, 3, color);
    }
    return (
      "甲表 " +
      n(F) +
      " N。" +
      (reveal
        ? "乙表同时读 " + n(F) + " N；相互作用力等大、反向，分属两只表。"
        : "先预测乙表读数，再核对两条随时间变化的记录。")
    );
  },
);

const balancepair = lesson(
  [
    select("compare", "选择两支箭头", ["书受到的两个力", "书与桌之间的两个力"]),
    range("mass", "书的质量", 1, 4, 1, 2, "kg"),
  ],
  (p, v, t, reveal) => {
    const F = v.mass * 10,
      L = F * 1.1;
    title(
      p,
      "静止的书和支撑它的桌面",
      "相同色块代表同一物体；接触处相反方向的两支箭可属于不同物体。",
    );
    board(p, 90, 142, 313);
    p.box(119, 151, 10, 43, c.darkWood);
    p.box(365, 151, 10, 43, c.darkWood);
    block(p, 191, 113, 92, 29, "书", c.gold);
    p.arrow(252, 142, 0, -L, c.blue);
    if (reveal)
      p.arrow(v.compare ? 252 : 226, v.compare ? 142 : 126, 0, L, c.force);
    text(p, 43, 77, "桌对书的支持力", c.blue);
    text(p, 307, 80, v.compare ? "书对桌的压力" : "地球对书的重力", c.force);
    return (
      "每个力的大小都是 " +
      F +
      " N（g 取 10 N/kg）。" +
      (reveal
        ? v.compare
          ? "压力作用在桌上，支持力作用在书上，两者是一对相互作用力。"
          : "重力和支持力都作用在书上，合力为零，是一对平衡力。"
        : "先找受力物体，再给这两个力分类。")
    );
  },
);

const freebody = lesson(
  [
    select("target", "圈定研究对象", [
      "上层物块 A",
      "下层物块 B",
      "两个物块整体",
    ]),
    range("mass", "上层 A 的质量", 1, 3, 1, 2, "kg"),
  ],
  (p, v, t, reveal) => {
    const GA = v.mass * 10,
      GB = 20,
      s = v.target;
    title(
      p,
      "叠放在水平地面上的两个物块",
      "两块都静止。取 g = 10 N/kg，下层 B 的质量固定为 2 kg。",
    );
    board(p, 48, 165, 183);
    block(p, 82, 127, 121, 38, "B", s === 1 || s === 2 ? c.gold : c.sky);
    block(p, 104, 94, 74, 33, "A", s === 0 || s === 2 ? c.gold : c.sky);
    const top = s === 1 ? 123 : 90,
      bottom = s === 0 ? 130 : 168;
    for (const [x1, y1, x2, y2] of [
      [75, top, 210, top],
      [210, top, 210, bottom],
      [210, bottom, 75, bottom],
      [75, bottom, 75, top],
    ])
      dash(p, x1, y1, x2, y2, c.force);
    text(p, 302, 53, "隔离受力图", c.muted);
    const down = s === 0 ? GA : s === 1 ? GB : GA + GB;
    const up = s === 0 ? GA : GA + GB,
      scale = 1.15;
    circle(p, 345, 127, 10, c.cream);
    text(p, 340, 131, s === 2 ? "整" : s === 1 ? "B" : "A", c.ink, 10);
    if (reveal) {
      p.arrow(345, 118, 0, -up * scale, c.blue, "N");
      p.arrow(s === 1 ? 335 : 345, 137, 0, down * scale, c.force, "G");
      if (s === 1) p.arrow(358, 137, 0, GA * scale, c.green, "压力");
    }
    if (!reveal)
      return (
        "已圈定" +
        [" A", " B", "整体"][s] +
        "。先逐一找出与该对象相互作用的外部物体。"
      );
    return [
      "A 受地球的重力和 B 的支持力，各 " + GA + " N。",
      "B 受重力 " +
        GB +
        " N、A 的压力 " +
        GA +
        " N 和地面支持力 " +
        up +
        " N。",
      "整体受总重力和地面支持力，各 " + up + " N。A、B 间的压力为整体内力。",
    ][s];
  },
);

export const interactions = {
  static: staticFriction,
  drag,
  pair,
  third,
  balancepair,
  freebody,
};

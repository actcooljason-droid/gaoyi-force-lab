import {
  P, arrow, block, board, cart, circle, clamp, grid, group, label, line,
  path, rect, ring, round, spring,
} from "./apparatus.mjs";

const steel = "url(#lab-steel)";
const brass = "url(#lab-brass)";
const cap = (value, low, high) => clamp(Math.round(value), low, high) || 0;
const text = (x, y, value, size = 15, fill = P.ink, anchor = "middle") =>
  label(x, y, value, { size, fill, anchor });
const signed = value => value > 0 ? "+" + value : String(value);
const feedback = (ok, message) => ({ ok, feedback: message });
function option(id, caption, key, value, state) {
  return { id, label: caption, pressed: state[key] === value, run(s) { s[key] = value; } };
}
function hScale(cx, y, spacing, ticks, unit) {
  let marks = line(cx + ticks[0] * spacing, y, cx + ticks.at(-1) * spacing, y, P.muted, 1);
  for (const n of ticks) {
    const x = cx + n * spacing;
    marks += line(x, y - 4, x, y + 4, P.muted, 1) + text(x, y + 19, signed(n), 14, P.muted);
  }
  return marks + text(cx + ticks.at(-1) * spacing + 11, y, unit, 14, P.muted, "start");
}
function hForceChallenge({ title, instruction, note, hint, origin, y, px, limit, ticks,
  given, answer, start, directionFeedback, sizeFeedback, success }) {
  return {
    title, instruction, note, hint, initial: { guess: start },
    draw(s) {
      return text(250, 44, given, 18)
        + line(origin - limit * px, y, origin + limit * px, y, P.edge, 1.4, "4 6")
        + circle(origin, y, 5, P.ink)
        + arrow(origin, y, origin + px * s.guess, y, P.P)
        + hScale(origin, y + 35, px, ticks, "N");
    },
    handles(s) {
      return [{ id: "guess", label: "预测的摩擦力箭头", x: origin + s.guess * px, y, tone: "P", step: px,
        move(next, x) { next.guess = cap((x - origin) / px, -limit, limit); } }];
    },
    metrics: s => [["预测的摩擦力", s.guess, "N"], ["正方向", "向右", ""]],
    check(s) {
      if (s.guess === answer) return feedback(true, success);
      return feedback(false, Math.sign(s.guess) === Math.sign(answer) ? sizeFeedback : directionFeedback);
    },
  };
}

// Each velocity specifies the displacement between two snapshots 0.5 s apart.
const slideBlockX = s => 228 + 20 * s.blockV;
const slideBoardX = s => 80 + 20 * s.boardV;
const slideForce = s => -Math.sign(s.blockV - s.boardV) * 3 * s.mass || 0;
const massOptions = s => [
  option("twoKg", "木块 2 kg", "mass", 2, s),
  option("threeKg", "木块 3 kg", "mass", 3, s),
];
function slideVelocityHandle(id, name, key, s, x0, y, scale, tone) {
  return { id, label: name, tone, x: x0 + scale * s[key], y, step: scale,
    move(next, x) { next[key] = cap((x - x0) / scale, -3, 3); } };
}
const slide = {
  initial: { blockV: 1, boardV: 0, mass: 2 },
  bench: {
    title: "把两次位置叠在一起",
    instruction: "虚线标出起点。左右拖木块和木板，摆出同一段 0.5 s 内各自的位移，比较接触面滑向哪边。",
    draw(s) {
      const x = slideBlockX(s), left = slideBoardX(s);
      let marks = "";
      for (let k = 0; k <= 14; k++) marks += line(left + 12 + 21 * k, 154, left + 12 + 21 * k, 160, "#755d43", 1.5);
      return text(45, 42, "对地观察", 16, P.muted, "start")
        + text(454, 42, "0.50 s", 16, P.muted, "end")
        + line(39, 186, 461, 186, P.edge, 2)
        + board(left, 152, 340, 24) + marks
        + rect(190, 101, 76, 51, "none", 3, P.muted, 1.2).replace('fill="none"', 'fill="none" stroke-dasharray="5 5"')
        + line(80, 147, 80, 181, P.muted, 1.5, "4 4")
        + block(x - 38, 101, 76, 51)
        + (s.mass === 3 ? rect(x - 20, 90, 40, 11, brass, 3, "#907e57") : "")
        + text(x - 19, 139, "木块", 12, "#534330")
        + circle(x, 125, 4, brass, "#847058") + ring(left + 283, 163, 5)
        + arrow(228, 74, x, 74, P.A)
        + arrow(363, 204, left + 283, 204, P.B)
        + text(52, 211, "水平木板", 15, P.muted, "start");
    },
    handles(s) {
      return [slideVelocityHandle("block", "木块的位置", "blockV", s, 228, 125, 20, "A"),
        slideVelocityHandle("board", "水平木板的位置", "boardV", s, 363, 163, 20, "B")];
    },
    metrics: s => [["木块对地速度", s.blockV, "m/s"], ["木板对地速度", s.boardV, "m/s"], ["木块相对木板", s.blockV - s.boardV, "m/s"]],
    actions: massOptions,
    note: s => s.blockV === s.boardV ? "两者位移相同，接触面没有相对滑动。向右为正。"
      : "木块相对木板向" + (s.blockV > s.boardV ? "右" : "左") + "滑。速度按这段位移匀速换算，向右为正。",
  },
  model: {
    title: "先求相对速度，再判断摩擦方向",
    instruction: "左右拖两支速度箭头。让木块继续向右，同时让木板从慢到快，观察木块所受滑动摩擦力。",
    draw(s) {
      const cx = 264;
      let shape = line(cx, 40, cx, 200, P.edge, 1, "4 4");
      for (const [y, caption, value, px, color] of [[63, "木块速度", s.blockV, 26, P.A],
        [118, "木板速度", s.boardV, 26, P.B], [176, "木块所受摩擦力", slideForce(s), 10, P.R]]) {
        shape += text(40, y, caption, 16, color, "start") + line(160, y, 385, y, P.edge, 1)
          + circle(cx, y, 3, color) + arrow(cx, y, cx + px * value, y, color)
          + text(459, y, signed(value) + (y === 176 ? " N" : " m/s"), 15, color, "end");
      }
      return shape + text(263, 219, "向右为正", 14, P.muted);
    },
    handles(s) {
      return [slideVelocityHandle("blockV", "木块速度箭头", "blockV", s, 264, 63, 26, "A"),
        slideVelocityHandle("boardV", "木板速度箭头", "boardV", s, 264, 118, 26, "B")];
    },
    metrics: s => [["木板支持力", s.mass * 10, "N"], ["动摩擦因数", 0.30, ""], ["木块所受滑动摩擦力", slideForce(s), "N"]],
    actions: massOptions,
    note: s => s.blockV === s.boardV ? "相对速度为零，此时没有滑动摩擦力。判断有无静摩擦力，还要看接触面是否有相对运动趋势。"
      : "发生相对滑动，f = μN = 0.30 × " + s.mass * 10 + " = " + 3 * s.mass + " N。方向与木块相对木板的速度相反。",
  },
  challenge: hForceChallenge({
    title: "木板从后面赶上木块", instruction: "木块质量 3 kg，动摩擦因数 0.30，g 取 10 N/kg。拖箭头预测木板给木块的滑动摩擦力。",
    given: "木块向右 1 m/s　木板向右 3 m/s", origin: 245, y: 132, px: 12, limit: 14,
    ticks: [-12, -9, -6, -3, 0, 3, 6, 9, 12], answer: 9, start: -4,
    note: "箭尾固定在木块上。向右记正，向左记负。", hint: "先在木板上观察木块，再用 μN 求大小。",
    directionFeedback: "站在木板上看，木块正向左滑。木板给木块的摩擦力应指向哪边？",
    sizeFeedback: "方向已经对了。水平面上支持力为 30 N，请再核对 μN。",
    success: "木块相对木板向左滑，木板给木块向右的摩擦力，大小为 0.30 × 30 = 9 N。",
  }),
};

const staticForce = s => s.push > 12 ? -9 : -s.push || 0;
const motionState = s => s.push > 12 ? "向右滑动" : s.push === 12 ? "临界静止" : "静止";
const staticFriction = {
  initial: { push: 6 },
  bench: {
    title: "试推同一木块",
    instruction: "拖动左侧推杆，分别从静止施加不同恒力。虚线标出木块起点，实物显示每次施力 1 s 后的位置。",
    draw(s) {
      const grip = 70 + 5 * s.push;
      const x = 222 + (s.push > 12 ? (s.push - 9) * 11 / 3 : 0);
      return text(40, 45, "水平推力试验", 17, P.muted, "start")
        + text(454, 45, "3 kg", 18, P.muted, "end")
        + board(40, 164, 420, 16)
        + line(222, 90, 222, 168, P.muted, 1.4, "4 4")
        + line(39, 134, grip + 14, 134, "#718184", 7)
        + rect(40, 119, 26, 33, steel, 3, "#6b797c")
        + rect(grip - 7, 116, 14, 36, brass, 4, "#8a7349")
        + spring(grip + 8, 134, x - 18, 134, 7, 9)
        + rect(x - 18, 124, 18, 20, steel, 3, "#758480")
        + block(x, 111, 83, 53, "3 kg")
        + arrow(x + 11, 83, x + 11 + s.push * 3.4, 83, P.A)
        + text(41, 206, "推杆", 15, P.muted, "start")
        + text(453, 206, "粗糙木板", 15, P.muted, "end");
    },
    handles: s => [{ id: "plunger", label: "控制恒推力的推杆", x: 70 + 5 * s.push, y: 134, tone: "A", step: 5,
      move(next, x) { next.push = cap((x - 70) / 5, 0, 20); } }],
    metrics: s => [["水平推力", s.push, "N"], ["静摩擦上限", 12, "N"], ["木块状态", motionState(s), ""]],
    note: "最大静摩擦力为 12 N，滑动时摩擦力大小为 9 N。每次试推都从静止开始。",
  },
  model: {
    title: "比较推力与实际摩擦力",
    instruction: "拖动向右的推力箭头，从 0 N 越过 12 N。比较两支箭的长度和木块的水平合力。",
    draw(s) {
      const x = 245, y = 122, f = staticForce(s);
      return text(250, 42, "研究对象 · 木块", 17, P.muted)
        + line(113, y, 377, y, P.edge, 1.3)
        + line(x + 72, 79, x + 72, 148, P.muted, 1, "4 4") + text(x + 72, 69, "12 N", 13, P.muted)
        + arrow(x, y, x + 6 * f, y, P.B) + arrow(x, y, x + 6 * s.push, y, P.A)
        + circle(x, y, 4, P.ink) + text(134, 165, "摩擦力", 16, P.B) + text(366, 165, "推力", 16, P.A)
        + hScale(x, 192, 6, [-12, -6, 0, 6, 12, 18], "N");
    },
    handles: s => [{ id: "push", label: "木块受到的推力", x: 245 + 6 * s.push, y: 122, tone: "A", step: 6,
      move(next, x) { next.push = cap((x - 245) / 6, 0, 20); } }],
    metrics: s => [["推力", s.push, "N"], ["木块所受摩擦力", staticForce(s), "N"], ["水平合力", s.push + staticForce(s), "N"]],
    note: s => s.push > 12 ? "木块已经起滑，滑动摩擦力向左 9 N，水平合力向右。"
      : s.push === 12 ? "木块恰好达到静摩擦上限，仍可平衡。再增大推力就起滑。"
      : "木块静止时，静摩擦力按平衡所需来取值。向右为正。",
  },
  challenge: hForceChallenge({
    title: "还没有推动时，摩擦力多大", instruction: "木块受到向右 8 N 的推力，仍在粗糙水平桌面上静止。拖箭头画出桌面对木块的摩擦力。",
    given: "推力向右 8 N　最大静摩擦力 12 N", origin: 245, y: 136, px: 10, limit: 16,
    ticks: [-16, -12, -8, -4, 0, 4, 8, 12, 16], answer: -8, start: -12,
    note: "刻度以向右为正。检验后可以继续拖动。", hint: "画出推力后，检查两支水平箭头能否恰好抵消。",
    directionFeedback: "若没有摩擦，木块会相对桌面向右运动。静摩擦力应指向哪边？",
    sizeFeedback: "木块还静止，水平方向合力应为零。请比较摩擦力和 8 N 推力的长度。",
    success: "静摩擦力向左 8 N，恰好平衡向右的推力。12 N 是这两接触面能提供的上限。",
  }),
};

// Down is positive. The rigid canopy keeps its projected area in reversed airflow.
const dragForce = s => {
  const relative = s.speed - s.air;
  return round(-0.6 * s.area * relative * Math.abs(relative), 2) || 0;
};
function parachute(w) {
  let ropes = "";
  for (const fraction of [-1, -.5, 0, .5, 1]) {
    const x = w * fraction;
    ropes += line(x, 0, fraction * 6, 55, "#6d7670", 1.4);
  }
  const cloth = path("M" + -w + " 0 Q0 " + -w * 1.12 + " " + w + " 0 Q" + (w * .75) + " -9 " + (w * .5)
    + " 0 Q" + (w * .25) + " -9 0 0 Q" + (-w * .25) + " -9 " + (-w * .5) + " 0 Q" + (-w * .75) + " -9 " + -w + " 0Z",
  "#e8a66c", "#8c603f", 1.8);
  const panels = path("M" + (-w * .5) + " 0 Q" + (-w * .37) + " " + (-w * .55) + " 0 " + (-w * .56)
    + " Q" + (w * .37) + " " + (-w * .55) + " " + (w * .5) + " 0 Q" + (w * .25) + " -9 0 0 Q" + (-w * .25) + " -9 " + (-w * .5) + " 0Z",
  "#f5d5a3", "#a6754e", 1);
  return group(ropes + cloth + panels + path("M0 " + (-w * .56) + " Q-4 -20 0 0", "none", "#b88256", 1)
    + line(-w, 0, w, 0, "#8a714f", 1.6) + ring(w, 0, 3.5)
    + ring(0, 56, 4) + rect(-12, 60, 24, 22, steel, 4, "#727d79")
    + line(-8, 76, 8, 76, "#7c8885", 1.5), "translate(205 106)");
}
function airHandle(s, x, zero, scale) {
  return { id: "wind", label: "空气对地速度", x, y: zero + scale * s.air, tone: "B", step: scale,
    move(next, _x, y) { next.air = cap((y - zero) / scale, -4, 10); } };
}
const drag = {
  initial: { speed: 4, air: 0, area: 1 },
  bench: {
    title: "让气流追上落伞",
    instruction: "左右拖伞缘改变迎风面积，上下拖气流箭头改变风速。伞形模型保持外形，向下记为正。",
    draw(s) {
      const w = 30 + 30 * s.area;
      let wind = "";
      for (const x of [82, 325]) {
        for (const y of [94, 152]) {
          wind += s.air ? arrow(x, y, x, y + Math.sign(s.air) * (8 + Math.abs(s.air) * 1.5), P.B)
            : line(x - 5, y, x + 5, y, P.edge, 1);
        }
      }
      return wind + parachute(w)
        + line(394, 64, 394, 207, P.edge, 1.3, "4 5")
        + line(380, 105, 408, 105, P.muted, 1)
        + arrow(394, 105, 394, 105 + 10 * s.air, P.B)
        + text(431, 105, "零风速", 13, P.muted)
        + text(394, 42, "气流", 16, P.B)
        + text(204, 214, "落伞 " + s.speed + " m/s ↓", 16, P.A);
    },
    handles: s => [{ id: "canopy", label: "改变迎风面积的伞缘", x: 235 + 30 * s.area, y: 106, tone: "A", step: 3,
      move(next, x) { next.area = cap((x - 235) / 3, 5, 15) / 10; } }, airHandle(s, 394, 105, 10)],
    metrics: s => [["迎风面积", s.area, "m²"], ["空气对地速度", s.air, "m/s"], ["伞相对空气", s.speed - s.air, "m/s"]],
    note: "伞缘由支撑圈定形。速度箭头描述当前瞬间；当风和伞同向时，还要比较两者的速率。",
  },
  model: {
    title: "从相对速度判断阻力",
    instruction: "上下拖动伞和空气的速度箭头，让两个箭头一样长，再把空气的箭头继续向下拖。",
    draw(s) {
      const zero = 104, drag = dragForce(s), rel = s.speed - s.air;
      let shape = line(72, zero, 455, zero, P.edge, 1.2, "4 5");
      for (const [x, name, color, value] of [[132, "伞速", P.A, s.speed], [268, "空气速度", P.B, s.air]]) {
        shape += text(x, 38, name, 17, color) + line(x, 62, x, 201, P.edge, 1)
          + circle(x, zero, 3, color) + arrow(x, zero, x, zero + value * 9, color)
          + text(x, 219, signed(value) + " m/s", 15, color);
      }
      shape += text(405, 38, "阻力方向", 17, P.R)
        + circle(405, zero, 4, P.R) + arrow(405, zero, 405, zero + 48 * Math.sign(drag), P.R)
        + text(405, 219, rel === 0 ? "零" : drag > 0 ? "向下" : "向上", 15, P.R)
        + text(51, 104, "0", 14, P.muted);
      return shape;
    },
    handles: s => [{ id: "speed", label: "伞对地速度", x: 132, y: 104 + 9 * s.speed, tone: "A", step: 9,
      move(next, _x, y) { next.speed = cap((y - 104) / 9, 0, 8); } }, airHandle(s, 268, 104, 9)],
    metrics: s => [["伞相对空气", s.speed - s.air, "m/s"], ["迎风面积", s.area, "m²"], ["空气阻力", dragForce(s), "N"]],
    note: "向下为正。取空气密度 1.2 kg/m³、阻力系数 1.0，阻力大小为 0.6A|v相对|²。图中右侧箭头只标方向。",
  },
  challenge: {
    title: "向下的气流超过落伞",
    instruction: "伞向下 4 m/s，空气向下 6 m/s，迎风面积为 1 m²。已知阻力大小为 0.6A|v相对|²，拖出伞所受的阻力。",
    initial: { guess: -2.4 },
    draw(s) {
      const cx = 305, zero = 124;
      let shape = text(115, 65, "伞速", 15, P.A) + text(197, 65, "风速", 15, P.B)
        + arrow(115, 99, 115, 139, P.A) + arrow(197, 99, 197, 159, P.B)
        + text(115, 184, "4 m/s", 15, P.A) + text(197, 184, "6 m/s", 15, P.B)
        + text(335, 31, "预测阻力 / N", 16, P.P)
        + line(359, 52, 359, 196, P.muted, 1.3);
      for (let i = -3; i <= 3; i++) {
        const yy = zero + i * 24;
        shape += line(355, yy, 365, yy, P.muted, 1) + text(373, yy, signed(round(i * 1.2)), 13, P.muted, "start");
      }
      return shape + line(cx, 52, cx, 196, P.edge, 1, "4 5") + circle(cx, zero, 4, P.ink)
        + arrow(cx, zero, cx, zero + 20 * s.guess, P.P);
    },
    handles: s => [{ id: "guess", label: "伞所受的阻力箭头", x: 305, y: 124 + 20 * s.guess, tone: "P", step: 12,
      move(next, _x, y) { next.guess = round(cap((y - 124) / 12, -6, 6) * .6); } }],
    metrics: s => [["预测空气阻力", s.guess, "N"], ["正方向", "向下", ""]],
    note: "把箭头拉回零点可以表示阻力为零。", hint: "用伞的对地速度减去空气的对地速度。符号给出相对运动的方向。",
    check(s) {
      if (s.guess === 2.4) return feedback(true, "伞相对空气向上 2 m/s，空气阻力向下，大小为 0.6 × 1 × 2² = 2.4 N。");
      return feedback(false, s.guess <= 0 ? "空气比伞下落得快。从空气看伞正向上运动，请重新判断阻力方向。"
        : "方向对了。把两者的速度差平方，再乘以 0.6 和迎风面积。");
    },
  },
};

const compression = s => clamp((s.cartX - 212) / 5, 0, 8);
const receiverOptions = s => [option("leftCart", "观察甲车", "receiver", "A", s), option("rightCart", "观察乙车", "receiver", "B", s)];
const pair = {
  initial: { cartX: 232, receiver: "A" },
  bench: {
    title: "让两辆车接触，再分开",
    instruction: "拖动甲车车顶的把手，使车头压缩乙车的缓冲弹簧，再向左退出。乙车尾部抵住固定挡块。",
    draw(s) {
      const x = s.cartX, nose = Math.max(275, x + 63);
      return text(43, 48, "水平导轨", 16, P.muted, "start")
        + line(39, 174, 463, 174, "#687a7a", 5) + line(41, 172, 461, 172, "#d9e0db", 2)
        + rect(64, 178, 25, 8, steel, 2) + rect(408, 178, 27, 8, steel, 2)
        + cart(x - 40, 132, 80, "甲") + cart(327, 132, 79, "乙")
        + rect(x + 39, 143, 23, 8, steel, 2, "#73817d")
        + rect(x + 59, 138, 4, 19, "#5b6769", 2)
        + spring(nose + 3, 147, 327, 147, 7, 6) + rect(nose, 135, 5, 24, "#6c7473", 2)
        + path("M" + (x - 12) + " 132v-7q0-4 4-4h16q4 0 4 4v7", "none", "#62777a", 3)
        + rect(405, 143, 16, 8, steel, 2) + rect(421, 127, 8, 45, steel, 2, "#798887")
        + text(246, 210, "缓冲弹簧", 14, P.muted);
    },
    handles: s => [{ id: "cart", label: "甲车车顶把手", x: s.cartX, y: 125, tone: "A", step: 5,
      move(next, x) { next.cartX = clamp(x, 131, 252); } }],
    metrics: s => [["两车接触", s.cartX < 212 ? "分离" : s.cartX === 212 ? "刚好碰到" : "挤压", ""],
      ["接触力大小", round(compression(s)), "N"]],
    note: s => s.cartX <= 212 ? "两车还没有压缩缓冲弹簧，接触力为零。" : "甲车推乙车向右，乙车也在同一接触处推甲车向左。",
  },
  model: {
    title: "把力画在受力车上",
    instruction: "选择一辆车，再拖它所受的力箭头。观察另一辆车上的箭头怎样随接触力一起变化。",
    draw(s) {
      const f = compression(s);
      let shape = "";
      for (const [receiver, x, sign, title, source, color] of [["A", 147, -1, "甲车", "乙推甲", P.A], ["B", 351, 1, "乙车", "甲推乙", P.B]]) {
        shape += text(x, 54, title, 18, color)
          + rect(x - 67, 100, 134, 54, "none", 5, receiver === s.receiver ? color : P.edge, receiver === s.receiver ? 2.4 : 1)
          + line(x - 69, 127, x + 69, 127, P.edge, 1, "3 4")
          + arrow(x, 127, x + sign * 9 * f, 127, color) + circle(x, 127, 3.5, color)
          + text(x, 189, source + " " + round(f) + " N", 16, color);
      }
      return shape;
    },
    handles(s) {
      const left = s.receiver === "A", x = left ? 147 : 351, sign = left ? -1 : 1;
      return [{ id: "contact", label: left ? "乙推甲的力" : "甲推乙的力", x: x + sign * 9 * compression(s), y: 127,
        tone: left ? "A" : "B", step: 4.5,
        move(next, xx) { next.cartX = 212 + 5 * clamp(round(sign * (xx - x) / 9), 0, 8); } }];
    },
    actions: receiverOptions,
    metrics: s => [["乙对甲", -round(compression(s)) || 0, "N"], ["甲对乙", round(compression(s)), "N"]],
    note: "两图分别隔离一辆车，统一以向右为正。交换施力车和受力车，就得到同一次接触的另一支力。",
  },
  challenge: {
    title: "“乙推甲”该画在哪里",
    instruction: "甲在左、乙在右，两车相互挤压，接触力大小为 4 N。先拖下方的受力标记选车，再拖箭头表示乙对甲的力。",
    initial: { receiver: "B", guess: 4 },
    draw(s) {
      const x = s.receiver === "A" ? 154 : 346;
      return text(250, 40, "要画的力 · 乙车对甲车的力", 17)
        + rect(85, 91, 138, 53, "none", 4, s.receiver === "A" ? P.P : P.edge, 2)
        + rect(277, 91, 138, 53, "none", 4, s.receiver === "B" ? P.P : P.edge, 2)
        + text(154, 70, "甲车", 16, P.A) + text(346, 70, "乙车", 16, P.B)
        + circle(x, 115, 4, P.ink) + arrow(x, 115, x + 12 * s.guess, 115, P.P)
        + line(154, 194, 346, 194, P.edge, 1.4, "4 5")
        + circle(154, 194, 6, "none", P.edge) + circle(346, 194, 6, "none", P.edge)
        + path("M" + (x - 8) + " 188l8 -14 8 14Z", P.P, "none")
        + text(250, 217, "拖标记选受力车", 14, P.muted);
    },
    handles(s) {
      const x = s.receiver === "A" ? 154 : 346;
      return [{ id: "receiver", label: "选择受力车的标记", x, y: 194, tone: "A",
        move(next, xx) { next.receiver = xx < 250 ? "A" : "B"; } },
      { id: "guess", label: "接触力方向和大小", x: x + 12 * s.guess, y: 115, tone: "P", step: 12,
        move(next, xx) { next.guess = cap((xx - (next.receiver === "A" ? 154 : 346)) / 12, -7, 7); } }];
    },
    metrics: s => [["受力物体", s.receiver === "A" ? "甲车" : "乙车", ""], ["预测力（右为正）", s.guess, "N"]],
    note: "受力标记选的是哪辆车，箭尾就落在哪辆车上。", hint: "把“乙推甲”读成“乙给甲一个推力”，先找接受这个推力的车。",
    check(s) {
      if (s.receiver !== "A") return feedback(false, "乙车是施力者。请先把下方标记移到接受这次推力的车上。");
      if (s.guess >= 0) return feedback(false, "受力车选对了。乙在甲的右边，挤压会把甲推向哪边？");
      if (s.guess !== -4) return feedback(false, "箭头方向正确，再把长度调到题给的接触力大小。");
      return feedback(true, "乙推甲的力作用在甲上，向左 4 N。与它成对的力是甲向右推乙 4 N。");
    },
  },
};

function dynamometer(x, y, force, reversed) {
  const color = reversed ? "#a87c5c" : "#598d8d";
  let shape = rect(x, y - 22, 101, 44, steel, 8, "#64777a", 1.5)
    + rect(x + 4, y - 18, 93, 35, color, 5)
    + rect(x + 10, y - 12, 81, 22, "#f5efd9", 2, "#657879", 1);
  for (let i = 0; i <= 8; i++) {
    const tx = x + 16 + i * 8.6;
    shape += line(tx, y - 9, tx, y - (i % 2 ? 5 : 2), "#526969", 1);
  }
  const needle = x + 16 + (reversed ? 8 - force : force) * 8.6;
  return shape + path("M" + needle + " " + (y - 2) + "l-4 8h8Z", "#bf5d3f", "#a75238", .5)
    + circle(x + 6, y, 1.6, "#e0e9dc") + circle(x + 95, y, 1.6, "#e0e9dc");
}
const sampleTimes = [139, 252, 365];
const forceSamples = [2, 5, 3];
const plotY = force => 126 - 14 * force;
function curve(samples, color, dashed) {
  let shape = "";
  for (let i = 1; i < samples.length; i++) {
    shape += line(sampleTimes[i - 1], plotY(samples[i - 1]), sampleTimes[i], plotY(samples[i]), color, 2.8, dashed ? "7 5" : "");
  }
  for (let i = 0; i < samples.length; i++) {
    shape += circle(sampleTimes[i], plotY(samples[i]), 4.8, dashed ? P.paper : color, color, 2);
  }
  return shape;
}
const third = {
  initial: { pull: 4 },
  bench: {
    title: "同时读两只测力计",
    instruction: "甲表左端固定，甲、乙两钩相扣。缓慢左右拖乙表右端的拉环，同时读两只轻测力计的示数。",
    draw(s) {
      const joint = 210 + 4.5 * s.pull, bodyB = 232 + 9 * s.pull, grip = 370 + 9 * s.pull;
      return rect(41, 87, 13, 80, steel, 3, "#708386")
        + line(48, 90, 48, 164, "#aab9b3", 1) + rect(32, 164, 33, 8, steel, 2)
        + ring(61, 125, 5) + line(65, 125, 77, 125, "#697b79", 3)
        + dynamometer(76, 125, s.pull, false) + dynamometer(bodyB, 125, s.pull, true)
        + line(177, 125, joint - 9, 125, "#687b7a", 3)
        + path("M" + (joint - 9) + " 125q14 -14 17 0q2 10 -7 10", "none", "#647977", 3.2)
        + line(joint + 9, 129, bodyB, 125, "#687b7a", 3)
        + path("M" + (joint + 10) + " 129q-14 11 -17 -1q-2 -10 7 -10", "none", "#909e97", 3)
        + line(bodyB + 101, 125, grip - 8, 125, "#758581", 3) + ring(grip, 125, 9)
        + text(125, 78, "甲表", 17, P.A) + text(bodyB + 50, 78, "乙表", 17, P.B)
        + text(joint, 183, "挂钩接触处", 14, P.muted);
    },
    handles: s => [{ id: "ring", label: "乙表右端的拉环", x: 370 + 9 * s.pull, y: 125, tone: "B", step: 4.5,
      move(next, x) { next.pull = cap((x - 370) / 4.5, 0, 16) / 2; } }],
    metrics: s => [["甲表示数", s.pull, "N"], ["乙表示数", s.pull, "N"]],
    note: "表盘都用正数显示拉力大小。中央挂钩处，乙向右拉甲，甲向左拉乙。",
  },
  model: {
    title: "把两个力放进同一坐标轴",
    instruction: "依次拖动任一行的力箭头改变牵引程度。两行统一向右为正，比较同一时刻两力的符号。",
    draw(s) {
      let shape = line(248, 57, 248, 175, P.edge, 1, "4 5");
      for (const [y, sign, caption, color] of [[84, 1, "乙对甲", P.A], [151, -1, "甲对乙", P.B]]) {
        shape += text(45, y, caption, 17, color, "start") + line(110, y, 389, y, P.edge, 1.2)
          + arrow(248, y, 248 + sign * 15 * s.pull, y, color) + circle(248, y, 3.5, color)
          + text(453, y, signed(sign * s.pull) + " N", 16, color, "end");
      }
      return shape + hScale(248, 196, 15, [-8, -4, 0, 4, 8], "N");
    },
    handles(s) {
      return [[1, 84, "onA", "乙表拉甲表", "A"], [-1, 151, "onB", "甲表拉乙表", "B"]].map(([sign, y, id, caption, tone]) => ({
        id, label: caption, x: 248 + sign * 15 * s.pull, y, tone, step: 7.5,
        move(next, x) { next.pull = cap(sign * (x - 248) / 7.5, 0, 16) / 2; },
      }));
    },
    metrics: s => [["乙对甲", s.pull, "N"], ["甲对乙", -s.pull || 0, "N"]],
    note: "两力分别作用在甲表和乙表上，方向相反、大小相等，并且同时变化。",
  },
  challenge: {
    title: "补齐另一只传感器的记录",
    instruction: "实线给出乙对甲的力，向右为正。上下拖动三个空心采样点，补出甲对乙在同样三个时刻的读数。",
    initial: { samples: [1, 2, 1] },
    draw(s) {
      let axes = line(77, 44, 77, 211, P.muted, 1.5) + line(77, 126, 435, 126, P.muted, 1.3)
        + text(49, 40, "F / N", 14, P.muted) + text(438, 139, "t / s", 13, P.muted);
      for (let f = -6; f <= 6; f++) {
        const y = plotY(f);
        axes += line(75, y, 420, y, P.edge, .6, f === 0 ? "" : "3 5");
        if (f % 2 === 0) axes += text(65, y, signed(f), 13, P.muted, "end");
      }
      for (const [i, x] of sampleTimes.entries()) {
        axes += line(x, 43, x, 211, P.edge, .8) + text(x, 224, (i + 1) + " s", 14, P.muted);
      }
      return axes + line(106, 24, 129, 24, P.A, 2.6) + text(137, 24, "乙对甲", 14, P.A, "start")
        + line(278, 24, 301, 24, P.P, 2.6, "5 4") + text(309, 24, "甲对乙", 14, P.P, "start")
        + curve(forceSamples, P.A, false) + curve(s.samples, P.P, true);
    },
    handles(s) {
      return sampleTimes.map((x, i) => ({ id: "t" + (i + 1), label: (i + 1) + " 秒时甲对乙的力", x, y: plotY(s.samples[i]),
        tone: "P", step: 14, move(next, _x, y) { next.samples[i] = cap((126 - y) / 14, -6, 6); } }));
    },
    metrics: s => s.samples.map((value, i) => [(i + 1) + " s 时的预测", value, "N"]),
    note: "已知乙对甲在 1、2、3 s 时分别为 +2、+5、+3 N。", hint: "逐个时刻核对。相互作用的另一个力应在同一条时间竖线上。",
    check(s) {
      const index = forceSamples.findIndex((value, i) => s.samples[i] !== -value);
      if (index === -1) return feedback(true, "三个时刻依次为 −2、−5、−3 N。每次峰谷都与另一条记录同时出现，纵坐标互为相反数。");
      return feedback(false, "再看 " + (index + 1) + " s。此时乙对甲为 +" + forceSamples[index] + " N，比较两力的方向和大小。");
    },
  },
};

const stackX = 169, shelfX = 365;
const bookLoad = s => s.bookX === stackX ? 20 : 10;
function upperBookY(x) {
  const fraction = (x - stackX) / (shelfX - stackX);
  return 113 + 6 * fraction - 47 * Math.sin(Math.PI * fraction);
}
function bookVolume(x, y, w, h, cover) {
  let shape = rect(x - w / 2, y, w, h, cover, 3, "#465653", 1.1)
    + rect(x - w / 2 + 6, y + 3, w - 9, h - 6, "#eae0c9", 2, "#b8ad93", .8)
    + rect(x - w / 2, y + 1, 7, h - 2, cover, 2)
    + path("M" + (x + w * .22) + " " + (y + h - 4) + "v9l4 -3 4 3v-9Z", "#b97952", "none");
  for (const fraction of [.4, .64]) {
    shape += line(x - w / 2 + 10, y + h * fraction, x + w / 2 - 8, y + h * fraction, "#c7bba0", .8);
  }
  return shape;
}
const relationText = owner => owner === "book" ? "平衡力" : "相互作用力";
const sortingX = { tray: 148, balance: 274, interaction: 414 };
const sortingRows = [
  { id: "gravity", label: "书摞的重力", symbol: "G", y: 97 },
  { id: "pressure", label: "书摞对桌的压力", symbol: "压", y: 172 },
];
const balancepair = {
  initial: { bookX: shelfX, owner: "book" },
  bench: {
    title: "书摞压在桌面上",
    instruction: "把右边的书拖到左边摞好，再拖回书架。研究对象是左侧整摞书，每本书质量 1 kg。",
    draw(s) {
      const y = upperBookY(s.bookX);
      return board(51, 162, 229, 13) + rect(67, 175, 13, 30, "#967859", 2)
        + rect(254, 175, 13, 30, "#967859", 2)
        + board(306, 143, 128, 11) + rect(314, 154, 8, 44, steel, 1) + rect(418, 154, 8, 44, steel, 1)
        + bookVolume(stackX, 137, 107, 25, "#557e7b")
        + bookVolume(s.bookX, y, 90, 24, "#94705b")
        + text(stackX, 63, "左侧书摞", 16, P.A) + text(369, 213, "书架", 15, P.muted)
        + line(stackX - 29, 177, stackX + 29, 177, P.R, 2.2);
    },
    handles: s => [{ id: "book", label: "可搬动的一本书", x: s.bookX, y: upperBookY(s.bookX) + 11, tone: "A", step: 14,
      move(next, x) { next.bookX = x < 186 ? stackX : x > 348 ? shelfX : clamp(x, 186, 348); } }],
    metrics: s => [["左侧书摞质量", bookLoad(s) / 10, "kg"], ["桌对书摞的支持力", bookLoad(s), "N"],
      ["活动书的位置", s.bookX === stackX ? "左侧书摞" : s.bookX === shelfX ? "右侧书架" : "手中", ""]],
    note: "g 取 10 N/kg。把第二本书摞好后，将两本书合起来看，比较书摞受力和桌面受力。",
  },
  model: {
    title: "同一支持力可以和谁比较",
    instruction: "向上的箭头是桌对书摞的支持力。把向下箭头的端点拖到书摞或桌子上，比较它代表的两个不同的力。",
    draw(s) {
      const force = bookLoad(s), length = force * 2.5, onBook = s.owner === "book", at = onBook ? 150 : 350;
      return text(150, 40, "书摞", 18, P.A) + text(350, 40, "桌子", 18, P.B)
        + rect(91, 111, 118, 25, "none", 3, P.A, 2) + line(101, 128, 201, 128, P.edge, 1)
        + rect(293, 123, 114, 12, "none", 2, P.B, 2) + line(305, 137, 305, 161, P.B, 2) + line(395, 137, 395, 161, P.B, 2)
        + line(150, 57, 150, 183, P.edge, .9, "3 5")
        + arrow(150, 128, 150, 128 - length, P.A) + circle(150, 128, 3.5, P.A)
        + arrow(at, 128, at, 128 + length, P.P) + circle(at, 128, 3.5, P.P)
        + text(150, 207, onBook ? "书摞受重力" : "书摞受支持力", 15, onBook ? P.P : P.A)
        + text(350, 207, onBook ? "桌面" : "桌面受压力", 15, onBook ? P.muted : P.P);
    },
    handles: s => [{ id: "otherForce", label: "选择向下力的受力物体", x: s.owner === "book" ? 150 : 350, y: 128 + 2.5 * bookLoad(s),
      tone: "P", step: 14, move(next, x) { next.owner = x < 250 ? "book" : "desk"; } }],
    metrics: s => [["桌对书摞的支持力", bookLoad(s), "N"], ["向下的力作用在", s.owner === "book" ? "书摞" : "桌子", ""],
      ["两个力的关系", relationText(s.owner), ""]],
    note: s => s.owner === "book" ? "地球对书摞的重力和桌对书摞的支持力都作用在书摞上，书摞处于二力平衡。"
      : "向下的是书摞对桌的压力，向上的是桌对书摞的支持力。交换书和桌，正好得到同一次接触的另一方。",
  },
  challenge: {
    title: "给两枚力签找到位置",
    instruction: "书摞在水平桌上静止。以桌对书摞的支持力为参照，把两枚力签拖到它们各自对应的关系栏。",
    initial: { gravity: "tray", pressure: "tray" },
    draw(s) {
      let shape = text(sortingX.balance, 44, "平衡力", 17, P.A) + text(sortingX.interaction, 44, "相互作用力", 17, P.B);
      for (const row of sortingRows) {
        const x = sortingX[s[row.id]];
        shape += text(38, row.y - 22, row.label, 15, P.muted, "start")
          + line(sortingX.tray, row.y, sortingX.interaction, row.y, P.edge, 1, "5 5")
          + rect(sortingX.balance - 45, row.y - 18, 90, 36, "none", 5, P.edge, 1)
          + rect(sortingX.interaction - 45, row.y - 18, 90, 36, "none", 5, P.edge, 1)
          + rect(x - 17, row.y - 13, 34, 26, P.paper, 7, P.P, 1.7)
          + text(x, row.y, row.symbol, 13, P.P);
      }
      return shape;
    },
    handles(s) {
      return sortingRows.map(row => ({ id: row.id, label: row.label + "的关系栏", x: sortingX[s[row.id]], y: row.y,
        tone: "P", step: 16, move(next, x) { next[row.id] = x < 211 ? "tray" : x < 344 ? "balance" : "interaction"; } }));
    },
    metrics: s => sortingRows.map(row => [row.label, s[row.id] === "tray" ? "待归位" : s[row.id] === "balance" ? "平衡力" : "相互作用力", ""]),
    note: "先读清每枚力签的受力物体，再与“桌对书摞的支持力”比较。",
    hint: "平衡力都作用在书摞上。找反作用力时，交换“桌”和“书摞”这两个物体。",
    check(s) {
      if (s.gravity === "tray" || s.pressure === "tray") return feedback(false, "还有力签在起点。请把两枚力签都放入关系栏。");
      if (s.gravity !== "balance") return feedback(false, "重力和支持力都作用在静止的书摞上。再看第一枚力签。");
      if (s.pressure !== "interaction") return feedback(false, "压力作用在桌上，支持力作用在书摞上。再看第二枚力签。");
      return feedback(true, "书摞所受的重力与支持力是一对平衡力。书摞对桌的压力与桌对书摞的支持力是一对相互作用力。");
    },
  },
};

// A includes its fitted masses. B is always the lower 2 kg block.
const topWeight = s => 10 * (1 + Number(s.plates[0]) + Number(s.plates[1]));
const bodyNames = { upper: "上块 A", lower: "下块 B", whole: "A、B 整体" };
const bodyOptions = s => Object.entries(bodyNames).map(([id, name]) => option(id, name, "target", id, s));
function platePosition(s, i) {
  const mounted = s.plates[i], cx = mounted ? 228 : 82;
  const y = mounted ? 100 - (i === 1 && s.plates[0] ? 11 : 0) : i === 0 ? 85 : 137;
  return { cx, y, gripX: cx + (i === 0 ? -35 : 35) };
}
function carrierPlate(s, i) {
  const { cx, y, gripX } = platePosition(s, i);
  return rect(cx - 31, y, 62, 11, brass, 2, "#8d754c", 1)
    + rect(gripX - 5, y + 2, 10, 7, brass, 2, "#8d754c", 1)
    + line(cx - 26, y + 2, cx + 26, y + 2, "#e9d99c", 1)
    + text(cx, y + 6, "1 kg", 10, "#4b4435");
}
function interactionReadings(s) {
  const a = topWeight(s), total = a + 20;
  if (s.target === "upper") return [["A 所受重力", a, "N"], ["B 对 A 的支持力", a, "N"]];
  if (s.target === "whole") return [["整体所受重力", total, "N"], ["地面对整体的支持力", total, "N"]];
  return [["B 所受重力", 20, "N"], ["A 对 B 的压力", a, "N"], ["地面对 B 的支持力", total, "N"]];
}
function mobileGravityHandle(s) {
  const isLower = s.target === "lower";
  const x = isLower ? 289 : 245, base = isLower ? 108 : 131;
  const fixedWeight = s.target === "whole" ? 20 : 0;
  return {
    id: "loadForce", label: isLower ? "A 对 B 的压力箭头" : "研究对象的重力箭头",
    x, y: base + 1.6 * (topWeight(s) + fixedWeight), tone: isLower ? "A" : "R", step: 16,
    move(next, _x, y) {
      const mass = cap(((y - base) / 1.6 - fixedWeight) / 10, 1, 3);
      if (10 * mass !== topWeight(next)) next.plates = [mass >= 2, mass === 3];
    },
  };
}
const forceOrigins = { pressure: [289, 108], normal: [253, 154] };
function forceTip(id, state) {
  const [x, y] = forceOrigins[id], force = state[id];
  return [x + 2.6 * force.x, y + 2.6 * force.y];
}
function forceReading(v) {
  if (!v.x && !v.y) return "0";
  const angle = Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4));
  const arrow = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][(angle + 8) % 8];
  return arrow + " " + round(Math.hypot(v.x, v.y));
}
const freebody = {
  initial: { target: "lower", plates: [false, false] },
  bench: {
    title: "先圈定研究对象",
    instruction: "选择上块、下块或整体。把架上的 1 kg 砝码拖到上块，或拖回架上，观察哪些物体在给研究对象施力。",
    draw(s) {
      const aTop = 111 - (topWeight(s) / 10 - 1) * 11;
      const limits = s.target === "upper" ? [175, aTop - 8, 109, 134 - aTop + 14]
        : s.target === "lower" ? [146, 129, 170, 56] : [143, aTop - 8, 176, 185 - aTop + 8];
      const [left, top, width, height] = limits;
      return board(129, 180, 215, 13)
        + rect(42, 78, 6, 86, steel, 2, "#718583")
        + rect(41, 96, 78, 6, steel, 2, "#718583") + rect(41, 148, 78, 6, steel, 2, "#718583")
        + text(81, 54, "砝码架", 15, P.muted)
        + block(153, 134, 156, 46, "B · 2 kg")
        + block(185, 111, 87, 23, "A · 1 kg")
        + carrierPlate(s, 0) + carrierPlate(s, 1)
        + '<rect x="' + left + '" y="' + top + '" width="' + width + '" height="' + height
        + '" rx="4" fill="none" stroke="' + P.R + '" stroke-width="2" stroke-dasharray="6 4"/>'
        + text(363, 91, "研究对象", 14, P.muted, "start") + text(363, 117, bodyNames[s.target], 18, P.R, "start")
        + text(236, 209, "水平地面", 15, P.muted);
    },
    handles(s) {
      return s.plates.map((_, i) => {
        const { gripX, y } = platePosition(s, i);
        return { id: "plate" + (i + 1), label: "第" + (i + 1) + " 个一千克砝码", x: gripX, y: y + 5, tone: "A", step: 14,
          move(next, x) { next.plates[i] = x >= 151; } };
      });
    },
    actions: bodyOptions,
    metrics: s => [["研究对象", bodyNames[s.target], ""], ["上块含砝码", topWeight(s) / 10, "kg"], ["下块质量", 2, "kg"]],
    note: s => s.target === "upper" ? "上块连同装上的砝码一起算作 A。地球吸引 A，下面的 B 托住 A。"
      : s.target === "lower" ? "研究框只圈住 B。地球、上块 A 和地面都在框外，它们各给 B 一个力。"
      : "把 A、B 及装上的砝码一起圈住。A 和 B 之间的接触发生在研究框内，两块整体只受总重力和地面支持力。",
  },
  model: {
    title: "逐一找出外界施加的力",
    instruction: "选择研究对象，沿竖直方向拖动标有圆环的力箭头，相当于改变上块质量。检查每支箭头的施力物体。",
    draw(s) {
      const ga = topWeight(s), total = ga + 20;
      let shape = text(39, 38, "研究对象 · " + bodyNames[s.target], 16, P.muted, "start");
      if (s.target === "lower") {
        const supportX = (20 * 235 + ga * 289) / total;
        shape += rect(150, 108, 170, 46, P.paper, 4, P.edge, 1.8)
          + text(177, 132, "B", 19, P.ink) + arrow(235, 131, 235, 163, P.R)
          + arrow(289, 108, 289, 108 + 1.6 * ga, P.A)
          + arrow(supportX, 154, supportX, 154 - 1.6 * total, P.B)
          + circle(235, 131, 3, P.R) + circle(289, 108, 3, P.A) + circle(supportX, 154, 3, P.B)
          + text(102, 204, "地球给重力", 15, P.R) + text(248, 204, "地面给支持力", 15, P.B)
          + text(395, 204, "A 给压力", 15, P.A);
      } else {
        const whole = s.target === "whole", weight = whole ? total : ga;
        shape += rect(180, 112, 130, 38, P.paper, 4, P.edge, 1.8)
          + text(200, 132, whole ? "整体" : "A", 15)
          + arrow(245, 131, 245, 131 - 1.6 * weight, P.B) + arrow(245, 131, 245, 131 + 1.6 * weight, P.R)
          + circle(245, 131, 4, P.ink) + text(327, 81, whole ? "地面给支持力" : "B 给支持力", 15, P.B, "start")
          + text(327, 178, "地球给重力", 15, P.R, "start");
      }
      return shape;
    },
    handles: s => [mobileGravityHandle(s)],
    actions: bodyOptions, metrics: interactionReadings,
    note: s => s.target === "lower" ? "下块自身仍重 20 N。上块越重，A 对 B 的压力越大，地面给 B 的支持力也随之增大。"
      : s.target === "upper" ? "A 静止，B 的支持力与 A 的重力等大反向。装上的砝码已计入 A 的质量。"
      : "整体静止。地面支持力等于整体重力，A、B 之间的压力和支持力属于内力。",
  },
  challenge: {
    title: "把下块 B 的受力图补完整",
    instruction: "上块 A 为 1 kg，下块 B 为 2 kg，两块叠放静止。B 的重力已画好。拖动两支箭，补出 A 对 B 的压力和地面对 B 的支持力。",
    initial: { pressure: { x: 15, y: 0 }, normal: { x: -18, y: 0 } },
    draw(s) {
      let shape = grid(45, 55, 410, 155, 26)
        + text(98, 31, "重力（已给）", 15, P.R) + text(249, 31, "A 给压力", 15, P.A)
        + text(399, 31, "地面给支持力", 15, P.B)
        + rect(150, 108, 170, 46, P.paper, 4, P.edge, 1.7)
        + text(164, 130, "B", 18, P.ink, "start")
        + arrow(235, 131, 235, 183, P.R) + circle(235, 131, 3, P.R);
      for (const id of ["pressure", "normal"]) {
        const [x, y] = forceOrigins[id], [tx, ty] = forceTip(id, s), color = id === "pressure" ? P.A : P.B;
        shape += arrow(x, y, tx, ty, color) + circle(x, y, 3, color);
      }
      return shape + text(246, 224, "每格 10 N　·　g = 10 N/kg", 15, P.muted);
    },
    handles(s) {
      return ["pressure", "normal"].map(id => {
        const [x, y] = forceTip(id, s), [cx, cy] = forceOrigins[id];
        return { id, label: id === "pressure" ? "A 对 B 的压力" : "地面对 B 的支持力", x, y,
          tone: id === "pressure" ? "A" : "B", step: 5.2,
          move(next, xx, yy) {
            next[id] = { x: cap((xx - cx) / 2.6, -32, 32),
              y: cap((yy - cy) / 2.6, Math.ceil((37 - cy) / 2.6), Math.floor((211 - cy) / 2.6)) };
          } };
      });
    },
    metrics: s => [["B 所受重力", "↓ 20", "N"], ["预测压力", forceReading(s.pressure), "N"], ["预测支持力", forceReading(s.normal), "N"]],
    note: "两支可拖箭头的箭尾都在 B 上。A 与 B 的接触面和水平地面都没有倾斜。",
    hint: "先只看静止的 A，求它向下压 B 的力。再看 B，地面须托住它自身和上面传下来的全部重力。",
    check(s) {
      if (Math.hypot(s.pressure.x, s.pressure.y - 10) > 2) {
        return feedback(false, "先核对上方接触。1 kg 的 A 向下压 B，压力垂直于水平接触面，每格表示 10 N。");
      }
      if (Math.hypot(s.normal.x, s.normal.y + 30) > 2) {
        return feedback(false, "压力已经画对。B 除了自身重力，还受到 A 的压力，请用地面支持力平衡这两个向下的力。");
      }
      return feedback(true, "B 受到向下 20 N 的重力、A 给它向下 10 N 的压力，以及地面给它向上 30 N 的支持力。三个力的合力为零。");
    },
  },
};

export const interactionTopics = { slide, static: staticFriction, drag, pair, third, balancepair, freebody };

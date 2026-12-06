import {
  P, arrow, block, board, cart, circle, clamp, grid, group, label, line,
  path, rect, ring, round, spring, stand,
} from "./apparatus.mjs";

const steel = "url(#lab-steel)";
const brass = "url(#lab-brass)";
const wood = "url(#lab-wood)";
const rad = (degrees) => degrees * Math.PI / 180;
const degrees = (radians) => radians * 180 / Math.PI;
const small = (x, y, value, fill = P.muted, anchor = "middle") =>
  label(x, y, value, { size: 13, fill, anchor });
const outcome = (ok, feedback) => ({ ok, feedback });
const bounded = (value, min, max, digits = 1) => round(clamp(value, min, max), digits);

function tickBar(x, y, spacing, unit) {
  return line(x, y, x + spacing, y, P.muted, 2)
    + line(x, y - 4, x, y + 4, P.muted, 2)
    + line(x + spacing, y - 4, x + spacing, y + 4, P.muted, 2)
    + small(x + spacing + 9, y + 4, unit, P.muted, "start");
}

function choices(s, field, list) {
  return list.map(([value, name]) => ({
    id: String(value), label: name, pressed: s[field] === value,
    run(state) { state[field] = value; },
  }));
}

function screw(x, y) {
  return circle(x, y, 3.4, steel, "#66746c", 0.9)
    + line(x - 1.7, y + 1, x + 1.7, y - 1, "#52605b", 0.9);
}

// Two separate spring contacts. The right cart is held in place as compression is set.
const cartY = 118;
const leftFace = 184;
const rightFace = (s) => 325 - 16 * s.compression;
const push = (s) => round(0.5 * s.compression, 2);
const cartSign = (s) => s.car === "B" ? 1 : -1;
const chooseCar = (s) => choices(s, "car", [["A", "看左车 A"], ["B", "看右车 B"]]);

function twoCarts(s) {
  const right = rightFace(s);
  const selected = (s.car === "B" ? right : leftFace - 76) + 38;
  return board(47, 159, 403, 13)
    + cart(leftFace - 76, cartY, 76, "A") + cart(right, cartY, 76, "B")
    + spring(leftFace, 134, right, 134, 8, 11)
    + rect(leftFace - 2, 123, 4, 22, steel, 1) + rect(right - 2, 123, 4, 22, steel, 1)
    + line(325, 90, 325, 157, P.muted, 1, "3 5") + small(325, 77, "弹簧原长时的右端")
    + small(selected, 100, "研究对象", P.A) + line(selected, 107, selected, 117, P.A, 1.4)
    + small((leftFace + right) / 2, 200, "轻弹簧");
}

const force = {
  initial: { compression: 2, car: "B" },
  bench: {
    title: "在两辆小车之间压一根弹簧",
    instruction: "稳住左车，把右车往左推。换一辆车观察，找出直接推这辆车的物体。",
    draw: twoCarts,
    handles: (s) => [{
      id: "cart", label: "移动右车", x: rightFace(s) + 38, y: cartY + 13, step: 8,
      move(state, x) { state.compression = bounded((363 - x) / 16, 0, 5); },
    }],
    metrics: (s) => [["研究对象", s.car + " 车", ""], ["压缩量", s.compression, "cm"], ["弹力", push(s), "N"]],
    actions: chooseCar,
    note: "两车暂时固定在轨道上。松开时，受压弹簧的两端会分别推向两侧。",
  },
  model: {
    title: "从车和弹簧的接触处画力",
    instruction: "选一辆车，沿水平方向拖动箭头，观察所需的弹簧压缩量。",
    draw(s) {
      const sign = cartSign(s), carX = sign > 0 ? 242 : 166;
      return grid(60, 56, 364, 130, 26)
        + board(85, 159, 330, 9) + cart(carX, cartY, 76, s.car)
        + spring(242, 134, 242 - sign * (89 - 8 * s.compression), 134, 7, 9)
        + arrow(242, 134, 242 + sign * push(s) * 26, 134, P.A)
        + circle(242, 134, 3, P.ink) + tickBar(86, 200, 26, "1 N");
    },
    handles: (s) => [{
      id: "push", label: "调节弹簧对车的推力", x: 242 + cartSign(s) * push(s) * 26, y: 134,
      move(state, x) { state.compression = bounded((x - 242) * cartSign(state) / 13, 0, 5); },
    }],
    metrics: (s) => [["施力物体", "弹簧", ""], ["受力物体", s.car + " 车", ""], ["车所受弹力", push(s), "N"]],
    actions: chooseCar,
    note: (s) => !s.compression ? "弹簧回到原长，两个接触处的弹力同时降为零。"
      : "弹簧把" + s.car + " 车向" + (cartSign(s) > 0 ? "右" : "左") + "推。箭尾落在这辆车与弹簧接触的位置。",
  },
  challenge: {
    initial: { source: "cart", prediction: -1 },
    title: "认出右车受到的力",
    instruction: "弹簧被压住，对两车的推力都是 2 N。选出直接推右车 B 的物体，再拖出 B 所受的弹力。",
    draw(s) {
      return grid(87, 53, 351, 108, 27) + board(73, 159, 349, 10)
        + cart(115, cartY, 76, "A") + cart(276, cartY, 76, "B")
        + spring(191, 134, 276, 134, 7, 10)
        + arrow(276, 134, 276 + s.prediction * 27, 134, P.P)
        + circle(276, 134, 3, P.ink) + tickBar(90, 201, 27, "1 N");
    },
    handles: (s) => [{
      id: "prediction", tone: "P", label: "右车所受弹力", x: 276 + s.prediction * 27, y: 134,
      move(state, x) { state.prediction = bounded((x - 276) / 27, -3.5, 3.5); },
    }],
    actions: (s) => choices(s, "source", [["cart", "左车 A 施力"], ["spring", "弹簧施力"]]),
    metrics: (s) => [["预测方向", s.prediction === 0 ? "无方向" : s.prediction > 0 ? "向右" : "向左", ""], ["预测大小", Math.abs(s.prediction), "N"]],
    hint: "从 B 车左侧的接触面往回找。被压短的弹簧有向两端伸开的趋势。",
    check(s) {
      if (s.source !== "spring") return outcome(false, "左车和右车之间隔着弹簧。谁正顶在 B 的左侧？");
      if (s.prediction <= 0) return outcome(false, "B 在弹簧右端。松手后，弹簧朝哪一侧推 B？");
      return Math.abs(s.prediction - 2) <= 0.15
        ? outcome(true, "弹簧直接在接触处对 B 车施加向右的 2 N 推力。")
        : outcome(false, "方向已对。每格表示 1 N，按题给的推力调整箭长。");
    },
  },
};

const tie = { x: 196, y: 150 };
function fromTie(length, angle) {
  return { x: tie.x + length * Math.cos(rad(angle)), y: tie.y - length * Math.sin(rad(angle)) };
}
function measurePull(s, x, y, natural, perN) {
  const dx = x - tie.x, dy = tie.y - y;
  s.angle = bounded(degrees(Math.atan2(dy, dx)), 0, 55, 0);
  s.load = bounded((Math.hypot(dx, dy) - natural) / perN, 1, 6);
}
function tetheredBlock() {
  return board(60, 178, 214, 12) + block(87, 119, 101, 58)
    + path("M76 178v-57q0-6 6-6h23v7H84v56Z", steel, "#61736a", 1.1)
    + screw(80, 169) + line(98, 116, 98, 124, "#697a70", 2)
    + line(186, 150, 197, 150, P.metal, 3) + ring(tie.x, tie.y, 5);
}
function handMeter(s) {
  const length = 90 + 9 * s.load;
  let body = line(0, 0, length - 12, 0, "#81735d", 2.7)
    + rect(29, -14, 55, 28, steel, 7, "#657671", 1.3)
    + rect(34, -9, 44, 18, "#faf5dd", 3, "#91a498", 0.8);
  for (let i = 0; i <= 6; i++) body += line(37 + i * 6, -7, 37 + i * 6, i % 2 ? -3 : 0, "#576b61", 1);
  const mark = 37 + s.load * 6;
  body += line(mark, -5, mark, 6, "#ac4829", 2)
    + line(84, 0, length - 9, 0, "#6d817b", 4) + ring(length, 0, 9);
  return group(body, "translate(" + tie.x + " " + tie.y + ") rotate(" + -s.angle + ")");
}
const graphLength = (s) => s.style === "scaled" ? 24 * s.load / s.scale : 79;
const diagram = {
  initial: { load: 3, angle: 32, scale: 1, style: "scaled" },
  bench: {
    title: "从挂环斜拉木块",
    instruction: "拖动测力计或尾环。向外拉紧或抬高拉绳，分别观察示数和绳的方向。",
    draw: (s) => tetheredBlock() + handMeter(s) + small(141, 209, "绳的作用点在挂环"),
    handles(s) {
      return [{ id: "meter", label: "测力计尾环", ...fromTie(90 + 9 * s.load, s.angle),
        body: { ...fromTie(56.5, s.angle), length: 55, angle: -rad(s.angle) },
        move(state, x, y) { measurePull(state, x, y, 90, 9); } }];
    },
    metrics: (s) => [["测力计", s.load, "N"], ["绳与水平夹角", s.angle, "°"], ["作用点", "挂环", ""]],
    note: "木块固定。缓慢拉动测力计，等它静止后读取示数。",
  },
  model: {
    title: "把绳的拉力画成箭头",
    instruction: "拖动箭头，切换标度，比较同一拉力的图示与示意图。",
    draw(s) {
      const tip = fromTie(graphLength(s), s.angle);
      return grid(76, 30, 336, 168, 24) + tetheredBlock()
        + line(tie.x, tie.y, 391, tie.y, P.muted, 1, "4 5")
        + arrow(tie.x, tie.y, tip.x, tip.y, P.A) + circle(tie.x, tie.y, 3, P.ink)
        + (s.style === "scaled" ? tickBar(279, 203, 24, s.scale + " N") : small(337, 203, "示意图的箭长自定"));
    },
    handles(s) {
      return [{ id: "tip", label: "木块所受拉力的箭头", ...fromTie(graphLength(s), s.angle),
        move(state, x, y) {
          if (state.style === "scaled") measurePull(state, x, y, 0, 24 / state.scale);
          else state.angle = bounded(degrees(Math.atan2(tie.y - y, x - tie.x)), 0, 55, 0);
        } }];
    },
    actions: (s) => choices(s, "style", [["scaled", "图示"], ["sketch", "示意图"]]).concat(
      s.style === "scaled" ? choices(s, "scale", [[1, "每格 1 N"], [2, "每格 2 N"]]) : []),
    metrics: (s) => [["拉力", s.load, "N"], ["方向角", s.angle, "°"],
      ["箭长", s.style === "scaled" ? round(s.load / s.scale, 2) : "自定", s.style === "scaled" ? "格" : ""]],
    note: "图示的箭长等于力的大小除以每格表示的力值。示意图着重标出作用点和方向。",
  },
  challenge: {
    initial: { tailX: 131, tailY: 150, dx: 43, dy: -33 },
    title: "在挂环处画出 6 N 拉力",
    instruction: "绳从木块的右侧挂环竖直向上拉 6 N。每格 2 N，先移动箭尾，再拖箭头。",
    draw(s) {
      return grid(76, 30, 336, 168, 24) + tetheredBlock()
        + arrow(s.tailX, s.tailY, s.tailX + s.dx, s.tailY + s.dy, P.P)
        + circle(s.tailX, s.tailY, 3.5, P.ink)
        + tickBar(278, 202, 24, "2 N");
    },
    handles: (s) => [{
      id: "tail", label: "力的作用点", x: s.tailX, y: s.tailY,
      move(state, x, y) {
        state.tailX = bounded(x, 91, 202, 0); state.tailY = bounded(y, 122, 173, 0);
      },
    }, {
      id: "tip", label: "预测拉力的箭头", tone: "P", x: s.tailX + s.dx, y: s.tailY + s.dy,
      move(state, x, y) {
        state.dx = bounded(x, 45, 430, 0) - state.tailX;
        state.dy = bounded(y, 29, 216, 0) - state.tailY;
      },
    }],
    metrics: (s) => [["图示力值", round(Math.hypot(s.dx, s.dy) / 12), "N"], ["每格", 2, "N"]],
    hint: "右侧金属环是绳对木块的作用点。6 N 的箭头在这个标度下长三格。",
    check(s) {
      if (Math.hypot(s.tailX - tie.x, s.tailY - tie.y) > 8) return outcome(false, "把箭尾放在细绳与木块相连的金属环上。");
      if (s.dy >= 0 || Math.abs(s.dx) > 7) return outcome(false, "作用点已对。绳竖直上拉，箭头要落在箭尾正上方。");
      return Math.hypot(s.dx, s.dy + 72) <= 8
        ? outcome(true, "箭尾在挂环上，箭头竖直向上，三格正好表示 6 N。")
        : outcome(false, "按每格 2 N 换算，再调整箭长。");
    },
  },
};

const slopePivot = { x: 81, y: 177 };
const localG = (s) => s.location === "moon" ? 1.6 : 9.8;
function onRamp(angle, along, above = 0) {
  const a = rad(angle);
  return { x: slopePivot.x + along * Math.cos(a) - above * Math.sin(a),
    y: slopePivot.y - along * Math.sin(a) - above * Math.cos(a) };
}
function rock() {
  return path("M-23 10 -27 -4 -17 -16 2 -21 18 -15 26 -1 21 12 -12 16Z",
    "#97a5a0", "#546760", 1.6)
    + path("M-24 -3 -13 -8 -5 -15 2 -19 M-13 -8 -4 3 8 4 18 -10", "none", "#cfdbcf", 1.4)
    + path("M-16 12 -4 3 7 12 19 8", "none", "#788c82", 1.6);
}
function plumb(x) {
  return rect(x - 24, 39, 48, 6, steel, 2) + screw(x - 15, 42) + screw(x + 15, 42)
    + line(x, 45, x, 148, "#687a6a", 1.6) + ring(x, 151, 3.2)
    + path("M" + (x - 7) + " 160 Q" + x + " 142 " + (x + 7) + " 160 L" + x + " 180Z", brass, "#76633b", 1)
    + small(x, 202, "铅垂线");
}
function rampSetup(s, showForces) {
  const end = onRamp(s.angle, 249), center = onRamp(s.angle, 139, 19);
  let art = board(48, 192, 306, 10)
    + path("M69 192 L81 174 L94 192Z", steel, "#657970", 1.1)
    + rect(end.x - 5, end.y + 5, 10, 190 - end.y, steel, 3, "#7c8677")
    + group(board(0, 0, 249, 8) + ring(249, 1, 6)
      + rect(126, -4, 22, 4, "#65756b", 1) + group(rock(), "translate(139 -19)")
      + rect(107, -10, 7, 10, brass, 1),
      "translate(" + slopePivot.x + " " + slopePivot.y + ") rotate(" + -s.angle + ")")
    + circle(slopePivot.x, slopePivot.y + 3, 6, brass, "#776744", 1.2);
  if (showForces) {
    const normal = onRamp(s.angle, 139, 73);
    art += line(center.x, center.y, normal.x, normal.y, P.muted, 1.6, "5 4")
      + arrow(center.x, center.y, center.x, center.y + s.mass * localG(s) * 7, P.A, "G")
      + circle(center.x, center.y, 3.2, P.ink) + plumb(410);
  } else art += plumb(410);
  return art;
}
const massChoices = (s) => choices(s, "mass", [[0.25, "250 g"], [0.5, "500 g"], [1, "1 kg"]]);
function rampGrip(s) {
  return [{ id: "ramp", label: "抬高或放低斜板", ...onRamp(s.angle, 249), step: 8,
    move(state, x, y) { state.angle = bounded(degrees(Math.atan2(slopePivot.y - y, x - slopePivot.x)), 0, 32, 0); } }];
}
const gravity = {
  initial: { angle: 17, mass: 0.5, location: "earth" },
  bench: {
    title: "给一块斜板配一根铅垂线",
    instruction: "上下拖动斜板右端。用旁边的铅锤作参照，比较石块下方的板面与当地竖直方向。",
    draw: (s) => rampSetup(s, false), handles: rampGrip, actions: massChoices,
    metrics: (s) => [["斜板倾角", s.angle, "°"], ["样品质量", s.mass, "kg"]],
    note: "挡块防止岩样滑下。铅锤静止时，细线给出当地的竖直方向。",
  },
  model: {
    title: "比较重力与斜面的法线",
    instruction: "拖斜板，对照虚线法线和重力箭头。改变质量或当地的 g，观察箭长。",
    draw: (s) => rampSetup(s, true), handles: rampGrip,
    actions: (s) => massChoices(s).concat({
      id: "location", label: s.location === "moon" ? "返回地面" : "模拟月面",
      run(state) { state.location = state.location === "moon" ? "earth" : "moon"; },
    }),
    metrics: (s) => [["质量", s.mass, "kg"], ["当地 g", localG(s), "N/kg"], ["重力 G", round(localG(s) * s.mass, 2), "N"]],
    note: "虚线垂直于板面，随板面转动。重力 G = mg，方向始终与竖直铅垂线平行、向下。",
  },
  challenge: {
    initial: { px: 277, py: 156 },
    title: "给倾斜板上的岩样标重力",
    instruction: "岩样质量 0.50 kg，本题取 g = 10 N/kg。每格 1 N，从重心拖出重力箭头。",
    draw(s) {
      return grid(82, 36, 324, 180, 18)
        + group(board(-109, 18, 234, 8) + rock(), "translate(226 108) rotate(-24)")
        + arrow(226, 108, s.px, s.py, P.P) + circle(226, 108, 3.5, P.ink)
        + tickBar(315, 203, 18, "1 N");
    },
    handles: (s) => [{ id: "gravity", label: "预测重力箭头", tone: "P", x: s.px, y: s.py,
      move(state, x, y) { state.px = bounded(x, 104, 376, 0); state.py = bounded(y, 34, 222, 0); } }],
    metrics: (s) => [["预测大小", round(Math.hypot(s.px - 226, s.py - 108) / 18), "N"], ["每格", 1, "N"]],
    hint: "先用 G = mg 求大小，再想想铅垂线会不会跟着板面倾斜。",
    check(s) {
      if (s.py <= 108 || Math.abs(s.px - 226) > 7) return outcome(false, "观察竖直线。重力从重心指向正下方。");
      return Math.hypot(s.px - 226, s.py - 198) <= 8
        ? outcome(true, "0.50 × 10 = 5 N。箭头从重心竖直向下，长五格。")
        : outcome(false, "方向已对。用质量乘以 g，再按每格 1 N 调整箭长。");
    },
  },
};

// Coordinates on the cardboard remain fixed when it rotates about a suspension hole.
const holes = { A: { x: -48, y: -28 }, B: { x: 48, y: -28 } };
const ballastY = 14;
function card(s) {
  let art = rect(-59, -39, 118, 78, "#d9b983", 4, "#806740", 1.5)
    + line(-55, -35, 54, -35, "#efdab2", 1.4)
    + line(-39, ballastY, 39, ballastY, "#947952", 3);
  for (const [name, pin] of Object.entries(holes)) {
    art += circle(pin.x, pin.y, 4.3, "#665c46", "#f4dba9", 1.2)
      + label(pin.x + (name === "A" ? 8 : -8), pin.y + 10, name,
        { size: 9, weight: 700, fill: "#5c4834" });
  }
  return art + circle(s.ballast, ballastY, 8, brass, "#846c3d", 1.1)
    + screw(s.ballast, ballastY);
}
function cardLine(s, pin, color) {
  const dx = s.ballast / 2 - pin.x, dy = ballastY / 2 - pin.y;
  const factor = Math.min((39 - pin.y) / dy, dx > 0 ? (59 - pin.x) / dx : (-59 - pin.x) / dx);
  return line(pin.x, pin.y, pin.x + factor * dx, pin.y + factor * dy, color, 1.7);
}
function hangingCard(s) {
  const pin = holes[s.hole];
  const theta = 90 - degrees(Math.atan2(ballastY / 2 - pin.y, s.ballast / 2 - pin.x));
  return stand(55, 216, 164, 66) + line(121, 52, 121, 74, "#685d48", 2.2)
    + group(card(s), "translate(121 74) rotate(" + theta + ") translate(" + -pin.x + " " + -pin.y + ")")
    + line(121, 74, 121, 197, "#675c4f", 1.3)
    + path("M116 197 Q121 184 126 197 L121 208Z", brass, "#78633c", 1)
    + circle(121, 74, 3.8, steel, "#54605a")
    + group(card(s), "translate(348 137) scale(1.32)")
    + small(348, 67, "纸片正视图") + small(348, 211, "可移动的配重");
}
const cardCenter = { x: 250, y: 119 }, cardZoom = 1.85;
function recordedCard(s, showCenter) {
  let art = card(s) + cardLine(s, holes.A, "#1b6b66") + cardLine(s, holes.B, "#9b492e");
  if (showCenter) {
    art += circle(s.ballast / 2, ballastY / 2, 3.6, "#f8f1d7", "#383e68", 1.5)
      + label(s.ballast / 2 - 5, ballastY / 2 - 7, "G", { size: 9, fill: "#373b60" });
  }
  return group(art, "translate(" + cardCenter.x + " " + cardCenter.y + ") scale(" + cardZoom + ")")
    + small(144, 217, "A 孔铅垂线", P.A) + small(350, 217, "B 孔铅垂线", P.B);
}
function ballastGrip(s, x, y, scale) {
  return [{ id: "ballast", label: "沿槽移动配重", x: x + s.ballast * scale, y: y + ballastY * scale,
    move(state, next) { state.ballast = bounded((next - x) / scale, -38, 38, 0); } }];
}
const center = {
  initial: { ballast: 24, hole: "A" },
  bench: {
    title: "让带配重的纸片自由悬挂",
    instruction: "在正视图里拖动配重并固定，再换一个悬孔。等纸片静止，观察铅垂线经过哪里。",
    draw: hangingCard, handles: (s) => ballastGrip(s, 348, 137, 1.32),
    actions: (s) => choices(s, "hole", [["A", "挂 A 孔"], ["B", "挂 B 孔"]]),
    metrics: (s) => [["当前悬孔", s.hole, ""], ["配重距板中线", Math.abs(s.ballast), "mm"]],
    note: "纸片均匀，配重与纸片等质量。换孔只改变悬挂姿态，重心在纸片上的位置保持相同。",
  },
  model: {
    title: "把两次铅垂线叠在同一纸片上",
    instruction: "拖动黄铜配重。比较配重移动的距离与两条悬线交点的移动距离。",
    draw: (s) => recordedCard(s, true), handles: (s) => ballastGrip(s, cardCenter.x, cardCenter.y, cardZoom),
    metrics: (s) => [["配重横坐标", s.ballast, "mm"], ["重心横坐标", s.ballast / 2, "mm"]],
    note: "横坐标从板中心向右取正。配重和纸片等质量，重心横坐标是两者横坐标的平均值。",
  },
  challenge: {
    initial: { ballast: 32, px: 215, py: 161 },
    title: "用两条悬挂记录找重心",
    instruction: "图中保留了 A、B 两孔悬挂时的铅垂线。把十字标记移到组合体的重心。",
    draw(s) {
      return recordedCard(s, false) + circle(s.px, s.py, 9, "none", P.P, 2)
        + line(s.px - 14, s.py, s.px + 14, s.py, P.P, 2)
        + line(s.px, s.py - 14, s.px, s.py + 14, P.P, 2);
    },
    handles: (s) => [{ id: "mark", label: "移动重心标记", tone: "P", x: s.px, y: s.py, step: 5,
      move(state, x, y) { state.px = bounded(x, 139, 361, 0); state.py = bounded(y, 46, 192, 0); } }],
    metrics: (s) => [["标记横坐标", round((s.px - cardCenter.x) / cardZoom), "mm"],
      ["标记纵坐标", round((cardCenter.y - s.py) / cardZoom), "mm"]],
    hint: "每次静止时，悬点与重心都在那一次的铅垂线上。重心须同时落在两条线上。",
    check(s) {
      const px = cardCenter.x + cardZoom * s.ballast / 2, py = cardCenter.y + cardZoom * ballastY / 2;
      return Math.hypot(s.px - px, s.py - py) <= 8
        ? outcome(true, "两次铅垂线的交点就是组合体的重心。配重使它偏向纸片右侧。")
        : outcome(false, "沿两个悬孔各自的记录线向下找，让十字中心同时落在两条线上。");
    },
  },
};

// The pads are bonded to their jaws. Equal stiffness halves the total compression.
const jaw = (s) => 297 - 6 * s.travel;
const padForce = (s) => 0.5 * Math.max(0, s.travel);
const gap = (s) => Math.max(0, -s.travel);
const padMode = (s) => s.travel > 0 ? "相互挤压" : s.travel < 0 ? "分离" : "恰好接触";
function pad(x, w, tint, name) {
  let art = rect(x, 106, w, 48, tint, 4, "#65726c", 1.1)
    + line(x + 3, 109, x + w - 3, 109, "#d4e3d9", 1.2);
  for (let i = 0; i < 4; i++) {
    const nx = x + 7 + i * (w - 14) / 3;
    art += line(nx, 145, nx + 1.5, 151, "#52665c", 0.9);
  }
  return art + label(x + w / 2, 130, name, { fill: "#283e36", size: 14 });
}
function dial(x, y, value) {
  let art = circle(x, y, 27, steel, "#71847a", 1.2) + circle(x, y, 22, "#f5f3dc", "#8d9c8d", 1);
  for (let i = 0; i <= 8; i++) {
    const a = rad(-150 + i * 15);
    art += line(x + Math.cos(a) * 15, y + Math.sin(a) * 15,
      x + Math.cos(a) * 19.5, y + Math.sin(a) * 19.5, "#65776a", i % 2 ? 0.8 : 1.3);
  }
  const a = rad(-150 + value * 30);
  return art + line(x, y, x + Math.cos(a) * 16, y + Math.sin(a) * 16, "#ac4d32", 1.9)
    + circle(x, y, 2.6, "#71654b") + label(x, y + 11, "N", { size: 9, fill: "#53665a" });
}
function padFixture(s, vectors = false) {
  const halfLoss = 3 * Math.max(0, s.travel);
  const contactX = 191 - halfLoss, width = 106 - halfLoss, edge = jaw(s);
  let art = board(50, 162, 399, 12)
    + rect(68, 96, 17, 66, steel, 3, "#62716b", 1.3) + screw(77, 103) + screw(77, 154)
    + pad(85, width, "#9bb8a4", "A") + pad(contactX + 6 * gap(s), width, "#d4b590", "B")
    + rect(edge, 99, 10, 61, steel, 2, "#64756d", 1.3)
    + line(edge + 10, 130, 412, 130, "#7b8980", 5) + line(edge + 11, 129, 412, 129, "#cdd6cc", 1.5)
    + rect(edge + 21, 118, 18, 24, brass, 5, "#89764f", 1.1)
    + rect(406, 113, 14, 48, steel, 2, "#64756d", 1.2);
  if (vectors) {
    art += line(191, 74, 191, 160, P.muted, 1.1, "3 5");
    if (s.travel > 0) {
      const len = padForce(s) * 16;
      art += arrow(contactX, 115, contactX - len, 115, P.A)
        + arrow(contactX, 143, contactX + len, 143, P.B);
    }
    art += small(112, 194, "B 对 A 的压力", P.A) + small(308, 194, "A 对 B 的压力", P.B);
  } else {
    art += line(76, 99, 76, 82, "#637569", 3) + dial(76, 62, padForce(s))
      + small(253, 194, "水平导轨");
  }
  return art;
}
function jawGrip(s) {
  return [{ id: "jaw", label: "水平移动右夹头", x: jaw(s) + 30, y: 130, step: 3,
    move(state, x) { state.travel = clamp(Math.round((327 - x) / 3) / 2, -10, 8); } }];
}
const padReadings = (s) => [["界面间隙", gap(s), "mm"], ["总压缩量", Math.max(0, s.travel), "mm"], ["压力", padForce(s), "N"]];
const contact = {
  initial: { travel: -4 },
  bench: {
    title: "慢慢合拢两块橡胶垫",
    instruction: "把右夹头往左拖。留一条缝、刚好相碰、继续压紧时，测力表分别怎样读？",
    draw: (s) => padFixture(s), handles: jawGrip, metrics: padReadings,
    note: "橡胶垫分别粘在左右夹头上。左端测力表记录界面上的水平压力。",
  },
  model: {
    title: "在接触界面上找法向力",
    instruction: "拖夹头跨过刚好接触的位置，观察两侧的受力箭头。",
    draw: (s) => padFixture(s, true), handles: jawGrip,
    metrics: (s) => [["界面", padMode(s), ""], ["每块压缩", Math.max(0, s.travel) / 2, "mm"], ["每侧压力", padForce(s), "N"]],
    note: (s) => s.travel > 0 ? "两块垫等刚度，各承担一半压缩量。B 向左推 A，A 向右推 B。"
      : s.travel === 0 ? "两表面刚好相遇，法向压缩量和压力都为零。" : "两表面仍有间隙，压力为零。",
  },
  challenge: {
    initial: { travel: 3 },
    title: "找到刚好接触的界面",
    instruction: "调节右夹头，让 A、B 两垫恰好贴上，同时使压力降为零。",
    draw: (s) => padFixture(s), handles: jawGrip, metrics: padReadings,
    hint: "压力为零时，还要检查间隙；两表面之间留有空隙也会读到零。",
    check(s) {
      if (gap(s) > 0) return outcome(false, "现在压力为零，但两垫之间还有间隙。将右夹头稍向左推。");
      return s.travel === 0 ? outcome(true, "两垫的间隙和法向压缩量同时为零，处在恰好接触的边界。")
        : outcome(false, "两垫已经相碰并受到挤压。将右夹头向右退到压力刚好为零。");
    },
  },
};

const sampleTop = 84, sampleBase = 184, cmOnPress = 20;
const materialName = (s) => s.material === "clay" ? "油泥" : "海绵";
const residual = (s) => s.material === "clay" ? round(0.6 * s.peak, 2) : 0;
const shortening = (s) => Math.max(0, s.depth, residual(s));
const surface = (s) => sampleTop + cmOnPress * shortening(s);
const pressY = (s) => sampleTop + s.depth * cmOnPress;
function specimen(s, cx) {
  const top = surface(s), height = sampleBase - top, width = 88 + shortening(s) * 8;
  let art;
  if (s.material === "clay") {
    art = path("M" + (cx - width * 0.36) + " " + top
      + " Q" + (cx - width * 0.5) + " " + top + " " + (cx - width * 0.48) + " " + (top + height * 0.32)
      + " L" + (cx - width * 0.51) + " " + (sampleBase - 8) + " Q" + (cx - width * 0.51) + " " + sampleBase + " " + (cx - width * 0.4) + " " + sampleBase
      + " L" + (cx + width * 0.43) + " " + sampleBase + " Q" + (cx + width * 0.53) + " " + sampleBase + " " + (cx + width * 0.49) + " " + (sampleBase - 9)
      + " L" + (cx + width * 0.47) + " " + (top + height * 0.25) + " Q" + (cx + width * 0.47) + " " + top + " " + (cx + width * 0.34) + " " + top + "Z",
      "#c19277", "#926a56", 1.4);
    for (let i = 1; i < 4; i++) {
      const y = top + i * height / 4;
      art += path("M" + (cx - 27) + " " + y + "q12 -4 24 -1t19 0", "none", "#a97861", 1.4);
    }
  } else {
    art = rect(cx - width / 2, top, width, height, "#d9bd83", 7, "#9a8057", 1.4);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      art += circle(cx - width * 0.36 + i * width * 0.142 + (j % 2 ? 2 : 0),
        top + height * (0.18 + 0.30 * j), 1.4 + ((i + j) % 3) * 0.48, "#ad925e");
    }
  }
  return art;
}
function readingScale(x) {
  let art = line(x, sampleTop, x, sampleBase, P.muted, 1.4);
  for (let i = 0; i <= 10; i++) {
    const y = sampleTop + i * cmOnPress / 2;
    art += line(x, y, x + (i % 2 ? 5 : 9), y, P.muted, 1);
    if (i % 2 === 0) art += small(x + 20, y, String(i / 2));
  }
  return art + small(x + 10, 63, "缩短 / cm");
}
function pressScene(s, mode) {
  const cx = 223, py = pressY(s);
  let art = board(98, sampleBase, 231, 13)
    + rect(132, 48, 7, 136, steel, 2, "#79877c") + rect(307, 48, 7, 136, steel, 2, "#79877c")
    + line(131, 49, 315, 49, "#8b9789", 4) + line(131, 48, 315, 48, "#cad3ca", 1.3)
    + specimen(s, cx) + rect(cx - 47, py - 8, 94, 8, steel, 2, "#65776b", 1.1)
    + rect(cx - 4, py - 24, 8, 16, steel, 2, "#67796f")
    + rect(cx - 14, py - 29, 28, 9, brass, 4, "#866f46")
    + line(152, sampleTop, 294, sampleTop, P.muted, 1.1, "4 4") + readingScale(359);
  if (mode === "model") {
    art += line(284, surface(s), 359, surface(s), P.A, 1.7, "4 3")
      + small(220, 215, "虚线为加载前的顶面");
  } else if (mode === "challenge") {
    art += line(283, s.marker, 359, s.marker, P.P, 1.6, "4 4")
      + path("M359 " + s.marker + "l-15 -6v12Z", P.P, P.P, 1);
  } else art += small(cx, 213, materialName(s));
  return art;
}
function pressGrip(s) {
  return { id: "press", label: "上下移动压板", x: 223, y: pressY(s) - 24, step: 4,
    move(state, _x, y) {
      state.depth = bounded((y + 24 - sampleTop) / cmOnPress, -0.7, 4);
      state.peak = Math.max(state.peak, state.depth);
    } };
}
const unload = { id: "unload", label: "撤去压板", run(s) { s.depth = -0.7; } };
function sampleActions(s) {
  return ["sponge", "clay"].map((material) => ({
    id: material, label: material === "clay" ? "换新油泥" : "换新海绵", pressed: s.material === material,
    run(state) { Object.assign(state, { material, depth: -0.7, peak: 0 }); },
  })).concat(unload);
}
const deform = {
  initial: { material: "sponge", depth: -0.7, peak: 0 },
  bench: {
    title: "压一压，再把压板提起",
    instruction: "向下拖压板，再抬到样品上方。换一块新油泥，用同样方法比较卸载后的高度。",
    draw: (s) => pressScene(s, "bench"), handles: (s) => [pressGrip(s)], actions: sampleActions,
    metrics: (s) => [["试样", materialName(s), ""], ["最大压下量", s.peak, "cm"], ["当前缩短", round(shortening(s), 2), "cm"]],
    note: "虚线标出样品原来的顶面。换新试样会重新记录加载前的高度。",
  },
  model: {
    title: "分清加载形变和卸载后的残余形变",
    instruction: "把压板压到同一深度再撤去，对照刻度上的样品顶面。",
    draw: (s) => pressScene(s, "model"), handles: (s) => [pressGrip(s)], actions: sampleActions,
    metrics: (s) => [["最大压下量", s.peak, "cm"], ["当前缩短", round(shortening(s), 2), "cm"],
      ["卸载后缩短", s.depth <= 0 ? residual(s) : "待卸载", s.depth <= 0 ? "cm" : ""]],
    note: "本组样品中海绵可完全恢复。油泥卸载后的读数采用示意模型，约为曾经最大压下量的 60%。",
  },
  challenge: {
    initial: { material: "clay", depth: -0.7, peak: 0, marker: 159 },
    title: "量出油泥留下的形变",
    instruction: "先把新油泥压短至少 2 cm，再抬起压板，最后把刻度旁的指针移到卸载后的顶面。",
    draw: (s) => pressScene(s, "challenge"),
    handles: (s) => [pressGrip(s), { id: "marker", tone: "P", label: "卸载后顶面读数", x: 351, y: s.marker, step: 3,
      move(state, _x, y) { state.marker = bounded(y, sampleTop, sampleBase, 0); } }],
    actions: () => [unload],
    metrics: (s) => [["最大压下量", s.peak, "cm"], ["指针读数", round((s.marker - sampleTop) / cmOnPress, 2), "cm"]],
    hint: "撤去外力后再读数。把指针对齐油泥的新顶面，与原顶面之间的高度差就是残余缩短量。",
    check(s) {
      if (s.peak < 2) return outcome(false, "先把压板向下推，让最大压下量至少达到 2 cm。");
      if (s.depth >= residual(s)) return outcome(false, "压板还贴着试样，继续上抬，留出可见的间隙。");
      return Math.abs(s.marker - surface(s)) <= 5
        ? outcome(true, "卸载后油泥仍缩短 " + residual(s) + " cm，说明这次形变没有完全恢复。")
        : outcome(false, "压板已离开。沿油泥的现顶面水平读尺，把指针移到这个高度。");
    },
  },
};

const springOrigin = 98, naturalEnd = 280, springScale = 16;
const springEnd = (s) => naturalEnd + springScale * s.extension;
const ballX = (s) => springEnd(s) + 16;
const springForce = (s) => round((s.target === "wall" ? 1 : -1) * 0.5 * s.extension, 2);
const sense = (value) => value === 0 ? "为零" : value > 0 ? "向右" : "向左";
function ballSpring(s, y) {
  const end = springEnd(s);
  return board(69, y + 18, 349, 10)
    + rect(springOrigin - 13, y - 24, 13, 42, steel, 2, "#64766d", 1.3)
    + screw(springOrigin - 7, y - 17) + screw(springOrigin - 7, y + 11)
    + line(naturalEnd, y - 34, naturalEnd, y + 17, P.muted, 1.1, "4 4")
    + spring(springOrigin, y, end, y, 8, 13) + circle(end + 16, y, 16, brass, "#817049", 1.3)
    + path("M" + (end + 6) + " " + (y - 5) + "q2 -6 9 -7", "none", "#f8e6ab", 2.2)
    + circle(end, y, 2.8, "#667269");
}
function springRuler(y) {
  let art = line(naturalEnd - 66, y, naturalEnd + 66, y, P.muted, 1.2);
  for (let i = -4; i <= 4; i++) {
    const x = naturalEnd + springScale * i;
    art += line(x, y - 4, x, y + 4, P.muted, 1);
    if (i % 2 === 0) art += small(x, y + 17, String(i));
  }
  return art + small(naturalEnd, y + 38, "相对原长 / cm");
}
function ballGrip(s, y) {
  return { id: "ball", label: "左右拖动弹簧上的铜球", x: ballX(s), y, step: 4,
    move(state, x) { state.extension = bounded((x - naturalEnd - 16) / springScale, -4, 4); } };
}
const bodyButtons = (s) => choices(s, "target", [["ball", "看小球"], ["wall", "看支座"]]);
const elastic = {
  initial: { extension: 2, target: "ball" },
  bench: {
    title: "在水平槽里拉长或压短弹簧",
    instruction: "捏住铜球向左、向右拖，让弹簧端点经过原长标线。想象松手的瞬间球会往哪里动。",
    draw: (s) => ballSpring(s, 119) + springRuler(163) + small(116, 76, "固定支座"),
    handles: (s) => [ballGrip(s, 119)],
    metrics: (s) => [["弹簧状态", !s.extension ? "原长" : s.extension > 0 ? "伸长" : "压缩", ""],
      ["形变量", Math.abs(s.extension), "cm"]],
    note: "铜球由手暂时固定。虚线是弹簧处在自然长度时右端的位置。",
  },
  model: {
    title: "从恢复原长的趋势判断方向",
    instruction: "拖动铜球，分别选小球和支座作为研究对象，比较同一根弹簧在两端施加的力。",
    draw(s) {
      const x = s.target === "wall" ? springOrigin : springEnd(s);
      return ballSpring(s, 119) + arrow(x, 119, x + springForce(s) * 24, 119, P.A)
        + circle(x, 119, 3, P.ink) + springRuler(163);
    },
    handles: (s) => [ballGrip(s, 119)], actions: bodyButtons,
    metrics: (s) => [["研究对象", s.target === "wall" ? "支座" : "小球", ""],
      ["弹力方向", sense(springForce(s)), ""], ["弹力大小", Math.abs(springForce(s)), "N"]],
    note: "本弹簧 k = 50 N/m。拉长时两端向内拉，压短时两端向外推，处于原长时两端的弹力为零。",
  },
  challenge: {
    initial: { extension: 1, prediction: -1 },
    title: "压短弹簧，预测小球受力",
    instruction: "先把弹簧压短 3 cm。已知 k = 50 N/m，每格 0.5 N，在下方画出弹簧对小球的力。",
    draw(s) {
      return ballSpring(s, 88) + small(naturalEnd, 40, "原长右端")
        + grid(106, 148, 288, 48, 24) + arrow(250, 172, 250 + s.prediction * 48, 172, P.P)
        + circle(250, 172, 3, P.ink) + tickBar(116, 214, 24, "0.5 N");
    },
    handles: (s) => [ballGrip(s, 88), { id: "prediction", label: "预测小球所受弹力", tone: "P",
      x: 250 + s.prediction * 48, y: 172, step: 6,
      move(state, x) { state.prediction = bounded((x - 250) / 48, -2.5, 2.5, 2); } }],
    metrics: (s) => [["相对原长", s.extension, "cm"], ["预测方向", sense(s.prediction), ""], ["预测大小", Math.abs(s.prediction), "N"]],
    hint: "相对原长为负表示压缩。先把厘米换成米求弹力，再想右端的球会被推出还是被拉回。",
    check(s) {
      if (Math.abs(s.extension + 3) > 0.11) return outcome(false, "先调整铜球，使弹簧右端位于原长位置左侧 3 cm。");
      if (s.prediction <= 0) return outcome(false, "弹簧已压短。它恢复原长时，右端要把小球推向哪边？");
      return Math.abs(s.prediction - 1.5) <= 0.15
        ? outcome(true, "弹簧向右推小球。弹力大小是 50 × 0.03 = 1.5 N，图上为三格。")
        : outcome(false, "方向已对。用 50 N/m 乘以压缩量（米），再换算为格数。");
    },
  },
};

// One brass slotted mass is 50 g. Spring extension is measured from its unloaded end.
const hookX = 151, hookTop = 47, hookNaturalCm = 8, hookPxPerCm = 6;
const springK = (s) => s.springId === "B" ? 50 : 25;
const hangerForce = (s) => s.count * 0.5;
const hangerExtension = (s) => 100 * hangerForce(s) / springK(s);
const unloadedEnd = hookTop + hookNaturalCm * hookPxPerCm;
const hangerEnd = (s) => unloadedEnd + hangerExtension(s) * hookPxPerCm;
const weightRack = [
  { x: 330, y: 92 }, { x: 389, y: 92 }, { x: 330, y: 137 },
  { x: 389, y: 137 }, { x: 330, y: 182 },
];
function hookDrop(s) {
  return { x: hookX, y: hangerEnd(s) + 10 + s.count * 8 };
}
function weightPosition(s, i) {
  if (s.floating?.i === i) return s.floating;
  if (i < s.count) return { x: hookX, y: hangerEnd(s) + 10 + i * 8 };
  return weightRack[i];
}
function brassWeight(x, y) {
  const puck = path("M-16 -2 Q-16 -6 0 -6 Q16 -6 16 -2V2 Q15 6 0 6 Q-16 6 -16 2Z",
    brass, "#827042", 1.1)
    + path("M-15 -2Q-11 1 0 1T15 -2", "none", "#ebd69e", 1)
    + path("M1 -3L16 -2L16 0L1 -1Z", "#7b7049", "none")
    + circle(0, -2, 2, "#746748");
  return group(puck, "translate(" + x + " " + y + ")");
}
function hangerScene(s) {
  const end = hangerEnd(s), rack = rect(294, 63, 134, 140, wood, 5, "#937552", 1.1);
  let art = stand(73, 214, 172, 78) + spring(hookX, hookTop, hookX, end, 6.5, 11)
    + path("M" + hookX + " " + end + "v7q-1 6 5 4", "none", "#586f6b", 2.2)
    + line(hookX, end + 4, hookX, end + 12 + s.count * 8, "#62756d", 2)
    + line(123, unloadedEnd, 218, unloadedEnd, P.muted, 1, "4 5")
    + line(161, end, 218, end, P.A, 1.3) + line(218, hookTop, 218, 165, P.muted, 1.3)
    + rack + screw(302, 71) + screw(420, 71) + screw(302, 195) + screw(420, 195)
    + small(360, 45, "每枚 50 g") + small(216, 202, "总长 / cm");
  for (let i = 0; i <= 19; i++) {
    const y = hookTop + i * hookPxPerCm;
    art += line(218, y, i % 2 ? 223 : 228, y, P.muted, 1);
    if (i % 4 === 0) art += small(241, y, String(i));
  }
  for (const [i, pos] of weightRack.entries()) {
    art += rect(pos.x - 18, pos.y - 6, 36, 13, "#927a51", 4, "#e1c394", 0.9);
    if (s.floating?.i === i) continue;
    const p = weightPosition(s, i);
    art += brassWeight(p.x, p.y);
  }
  if (s.floating) art += brassWeight(s.floating.x, s.floating.y);
  return art;
}
function moveWeight(s, i, x, y) {
  // Only the lowest mounted mass and the next available rack mass can be moved.
  if (i < s.count - 1 || i > s.count || (s.floating && s.floating.i !== i)) return;
  const point = { i, x: clamp(x, 54, 446), y: clamp(y, 51, 214) };
  if (i === s.count - 1) {
    if (Math.hypot(x - hookX, y - weightPosition(s, i).y) < 25) return;
    s.count -= 1;
  }
  const next = hookDrop(s);
  if (Math.abs(x - next.x) <= 25 && Math.abs(y - next.y) <= 28) {
    s.count += 1; s.floating = null;
  } else if (Math.hypot(x - weightRack[i].x, y - weightRack[i].y) < 18) {
    s.floating = null;
  } else {
    s.floating = point;
  }
}
function weightGrips(s) {
  const ids = [];
  if (s.count) ids.push(s.count - 1);
  if (s.count < weightRack.length) ids.push(s.count);
  return ids.map((i) => {
    const p = weightPosition(s, i);
    return { id: "weight-" + i, label: i === s.count ? "将钩码挂到左侧弹簧" : "把末枚钩码移回木架",
      x: p.x, y: p.y, tone: i === s.count ? "A" : "B", step: 12, releaseLabel: "放下钩码",
      move(state, x, y) { moveWeight(state, i, x, y); },
      end(state) { if (state.floating?.i === i) state.floating = null; } };
  });
}
function chooseSpring(s) {
  return choices(s, "springId", [["A", "弹簧 A"], ["B", "弹簧 B"]]);
}
const graphX = 107, graphY = 188, pxPerCm = 29, pxPerN = 48;
function plotPoint(xCm, fN) {
  return { x: graphX + xCm * pxPerCm, y: graphY - fN * pxPerN };
}
function hookeAxes() {
  let art = "";
  for (let cm = 0; cm <= 10; cm++) {
    const x = graphX + cm * pxPerCm;
    art += line(x, graphY, x, graphY - 3 * pxPerN, P.edge, 0.8);
    if (cm % 2 === 0) art += small(x, graphY + 14, String(cm));
  }
  for (let i = 0; i <= 6; i++) {
    const f = i / 2, y = graphY - f * pxPerN;
    art += line(graphX, y, graphX + 10 * pxPerCm, y, P.edge, 0.8);
    if (i) art += small(graphX - 11, y, String(f), P.muted, "end");
  }
  return art + arrow(graphX, graphY, graphX + pxPerCm * 10 + 18, graphY, P.muted)
    + arrow(graphX, graphY, graphX, 27, P.muted) + small(graphX - 17, 26, "F / N", P.muted, "end")
    + small(380, 223, "伸长量 x / cm");
}
function graphTraces(s) {
  let art = hookeAxes();
  for (const [name, k, tone] of [["A", 25, P.A], ["B", 50, P.B]]) {
    const end = plotPoint(250 / k, 2.5);
    art += line(graphX, graphY, end.x, end.y, tone, s.springId === name ? 2.8 : 1.3)
      + small(end.x + 7, end.y - 12, name, tone);
  }
  for (let i = 0; i <= 5; i++) {
    const p = plotPoint(i * 50 / springK(s), i * 0.5);
    art += circle(p.x, p.y, i === s.count ? 6 : 3, i === s.count ? P.R : P.paper, P.R, 1.4);
  }
  return art;
}
const hooke = {
  initial: { count: 1, springId: "A", floating: null },
  bench: {
    title: "把 50 g 钩码挂上弹簧",
    instruction: "从右侧木架把带圈钩码拖到左侧秤钩。把挂着的末枚钩码拖回木架可卸下。",
    draw: hangerScene, handles: weightGrips, actions: chooseSpring,
    metrics: (s) => [["钩码总质量", s.count * 50, "g"], ["弹簧总长", hookNaturalCm + hangerExtension(s), "cm"],
      ["比原长伸长", hangerExtension(s), "cm"]],
    note: "两根轻弹簧原长均为 8 cm，钩码静止后读下端刻度。取 g = 10 N/kg，忽略挂钩质量。",
  },
  model: {
    title: "用力与伸长量作图",
    instruction: "沿横轴拖动测量点，逐枚改变钩码。换一根弹簧，比较同一载荷下的伸长量。",
    draw: graphTraces,
    handles: (s) => [{ id: "measure", label: "沿图线选择载荷", ...plotPoint(hangerExtension(s), hangerForce(s)), step: 42,
      move(state, x) {
        state.count = clamp(Math.round((x - graphX) / pxPerCm * springK(state) / 50), 0, 5);
        state.floating = null;
      } }],
    actions: chooseSpring,
    metrics: (s) => [["伸长量 x", hangerExtension(s), "cm"], ["弹力 F", hangerForce(s), "N"], ["图线斜率 k", springK(s), "N/m"]],
    note: "纵轴表示弹力，横轴表示相对原长的伸长量。用米代入 F = kx，斜率给出劲度系数。",
  },
  challenge: {
    initial: { xCm: 3, fN: 2.2 },
    title: "把实验记录标在 F–x 图上",
    instruction: "原长 8 cm 的弹簧挂 150 g 钩码，静止时总长 14 cm。取 g = 10 N/kg，拖动测量点记录这一组数据。",
    draw(s) {
      const p = plotPoint(s.xCm, s.fN);
      return hookeAxes() + line(p.x, graphY, p.x, p.y, P.P, 1.3, "4 4")
        + line(graphX, p.y, p.x, p.y, P.P, 1.3, "4 4") + circle(p.x, p.y, 5, P.P, P.P);
    },
    handles: (s) => [{ id: "point", label: "预测实验记录点", tone: "P", ...plotPoint(s.xCm, s.fN), step: 4,
      move(state, x, y) {
        state.xCm = bounded((x - graphX) / pxPerCm, 0, 10);
        state.fN = bounded((graphY - y) / pxPerN, 0, 3, 2);
      } }],
    metrics: (s) => [["记录伸长量", s.xCm, "cm"], ["记录弹力", s.fN, "N"]],
    hint: "横坐标用总长减原长。纵坐标是静止时弹簧的拉力，大小等于钩码重力。",
    check(s) {
      if (Math.abs(s.xCm - 6) > 0.26) return outcome(false, "横坐标取本次伸长量。先把 8 cm 的原长从 14 cm 中扣除。");
      return Math.abs(s.fN - 1.5) <= 0.12 ? outcome(true, "坐标为 (6 cm, 1.5 N)。换成米计算，k = 1.5 ÷ 0.06 = 25 N/m。")
        : outcome(false, "伸长量正确。150 g 是 0.150 kg，静止时弹力大小等于 mg。");
    },
  },
};

export const basicsTopics = { force, diagram, gravity, center, contact, deform, elastic, hooke };

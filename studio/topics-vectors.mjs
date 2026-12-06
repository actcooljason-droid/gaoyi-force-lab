import {
  P, arrow, block, board, cart, circle, clamp, grid, group, label, line, path,
  rect, ring, round,
} from "./apparatus.mjs";

const rad = (degrees) => degrees * Math.PI / 180;
const deg = (radians) => radians * 180 / Math.PI;
const snap = (value, step) => Math.round(value / step) * step;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const magnitude = (v) => Math.hypot(v.x, v.y);
const point = (x, y) => ({ x, y });
const textAt = (x, y, value, fill = P.ink, size = 16, anchor = "middle") =>
  label(x, y, value, { fill, size, anchor });
const segment = (a, b, color, width = 2, dash = "") =>
  line(a.x, a.y, b.x, b.y, color, width, dash);
const tip = (o, v, scale) => point(o.x + scale * v.x, o.y - scale * v.y);
const along = (o, length, angle) =>
  tip(o, point(Math.cos(rad(angle)), Math.sin(rad(angle))), length);
const unitAt = (angle) => point(Math.cos(rad(angle)), Math.sin(rad(angle)));
const angleTo = (o, x, y) => deg(Math.atan2(o.y - y, x - o.x));
const guide = (a, b, ink = P.muted) => segment(a, b, ink, 1.25, "5 5");
const drawArrow = (o, end, color) =>
  distance(o, end) < 1 ? circle(o.x, o.y, 3, color) : arrow(o.x, o.y, end.x, end.y, color);
const force = (o, v, scale, ink) => drawArrow(o, tip(o, v, scale), ink);
const dot = (p, ink = P.ink) => circle(p.x, p.y, 3.4, ink);
const handle = (id, description, p, tone, move, step = 4) =>
  ({ id, label: description, x: p.x, y: p.y, tone, move, step });
const choice = (s, key, id, value, title) => ({
  id, label: title, pressed: s[key] === value, run(next) { next[key] = value; },
});
const pass = (feedback) => ({ ok: true, feedback });
const retry = (feedback) => ({ ok: false, feedback });

function vectorHandle(s, id, description, key, o, scale, tone) {
  return handle(id, description, tip(o, s[key], scale), tone, (next, x, y) => {
    next[key] = point(
      snap((clamp(x, 52, 448) - o.x) / scale, 0.125),
      snap((o.y - clamp(y, 27, 222)) / scale, 0.125),
    );
  }, scale / 4);
}

function lengthHandle(s, id, description, key, o, angle, scale, bounds, tone) {
  const u = unitAt(angle);
  return handle(id, description, tip(o, u, s[key] * scale), tone, (next, x, y) => {
    const projection = ((x - o.x) * u.x + (o.y - y) * u.y) / scale;
    next[key] = round(clamp(snap(projection, 0.1), ...bounds), 1);
  }, 4);
}

// A spring balance is mounted along its cord, with a calibrated pointer in the barrel.
function springBalance(from, to, reading, color, tag, maximum = 8) {
  const length = distance(from, to);
  const rotation = deg(Math.atan2(to.y - from.y, to.x - from.x));
  const barrelLength = Math.min(52, length * 0.45);
  const barrelStart = length - barrelLength - 16;
  const pointer = barrelStart + 5 + (barrelLength - 10) * Math.min(1, reading / maximum);
  let ticks = "";
  for (let i = 0; i < 6; i++) {
    const x = barrelStart + 5 + (barrelLength - 10) * i / 5;
    ticks += line(x, -6, x, i % 2 ? -3 : -1, P.edge, 1);
  }
  return group(
    line(0, 0, barrelStart, 0, P.edge, 3) +
    line(barrelStart + barrelLength, 0, length - 5, 0, "#697a78", 3) +
    rect(barrelStart, -8, barrelLength, 16, "url(#lab-steel)", 5, P.edge) +
    rect(barrelStart + 3, -6, barrelLength - 6, 12, P.paper, 2) + ticks +
    line(pointer, -5, pointer, 5, color, 2.3) +
    circle(length, 0, 5, "none", P.metal, 3),
    "translate(" + from.x + " " + from.y + ") rotate(" + rotation + ")",
  ) + (tag ? textAt((from.x + to.x) / 2, (from.y + to.y) / 2 - 12, tag, color, 16) : "");
}

function withBarrel(grip, anchor) {
  const span=distance(grip,anchor), length=Math.min(52,span*.45);
  const dx=(anchor.x-grip.x)/span, dy=(anchor.y-grip.y)/span;
  const inset=16+length/2;
  return {...grip,body:{x:grip.x+dx*inset,y:grip.y+dy*inset,length,angle:Math.atan2(dy,dx)}};
}

function graph(o, scale) {
  const left = o.x - Math.floor((o.x - 34) / scale) * scale;
  const top = o.y - Math.floor((o.y - 24) / scale) * scale;
  return grid(left, top, Math.floor((470 - left) / scale) * scale,
    Math.floor((226 - top) / scale) * scale, scale);
}

// Three cords pull at distinct eyelets of a clamped plate. Their infinite lines may meet outside it.
const plateSetup = {
  demo: { p: point(133, 126), a: point(223, 90), b: point(224, 152), c: point(287, 126), endX: 424 },
  test: { p: point(151, 106), a: point(237, 81), b: point(221, 146), c: point(283, 122), endX: 415 },
};
function through(p, eye, x) {
  return point(x, p.y + (x - p.x) * (eye.y - p.y) / (eye.x - p.x));
}
function plateGeometry(setup, ropeY) {
  const { p, a, b, c, endX } = setup;
  const end = point(endX, ropeY);
  const correct = through(p, c, endX).y;
  const miss = Math.abs((end.y - c.y) * (p.x - c.x) - (end.x - c.x) * (p.y - c.y))
    / distance(c, end);
  return { correct, miss, rows: [
    { eye: a, end: through(p, a, 357), color: P.A, name: "A" },
    { eye: b, end: through(p, b, 351), color: P.B, name: "B" },
    { eye: c, end, color: P.P, name: "C" },
  ] };
}
function eyePlate(setup, s, physical, extended) {
  const { rows } = plateGeometry(setup, s.ropeY);
  let svg = physical
    ? path("M191 83 L267 59 L326 92 L315 159 L239 181 L192 152 Z", "url(#lab-wood)", P.edge, 2) +
      rect(186, 104, 24, 33, "url(#lab-steel)", 4, P.metal) +
      circle(197, 121, 5, P.metal, P.edge)
    : "";
  for (const { eye, end, color, name } of rows) {
    if (extended) {
      const back = through(eye, end, 98);
      svg += guide(back, eye, color);
    }
    if (physical) {
      svg += segment(eye, end, P.edge, 4) + segment(eye, end, color, 1.5) +
        ring(eye.x, eye.y, 5) + ring(end.x, end.y, 6);
    } else {
      svg += drawArrow(eye, end, color) + dot(eye, color);
    }
    svg += textAt(end.x + (name === "C" ? 16 : 12), end.y + 4, name, color);
  }
  if (extended) svg += dot(setup.p) + textAt(setup.p.x - 11, setup.p.y - 10, "P");
  return svg;
}
const plateHandles = (setup, s) => [
  handle("third-rope", "上下移动 C 绳端", point(setup.endX, s.ropeY), "P", (next, x, y) => {
    next.ropeY = Math.round(clamp(y, 67, 185));
  }, 2),
];
const plateMetrics = (setup, s) => [
  ["C 绳与水平线夹角", round(Math.abs(angleTo(setup.c, setup.endX, s.ropeY))), "°"],
  ["三处作用点", "分开", ""],
];
const concurrent = {
  initial: { ropeY: 165, extensions: false },
  bench: {
    title: "改变木板上第三根绳的方向",
    viewBox: "66 9 402 232",
    instruction: "三根绳分别系在木板的三个孔眼。上下拖 C 绳端，再沿绳反向观察。",
    draw: (s) => eyePlate(plateSetup.demo, s, true, s.extensions),
    handles: (s) => plateHandles(plateSetup.demo, s),
    metrics: (s) => plateMetrics(plateSetup.demo, s),
    actions: (s) => [{ id: "extensions", label: s.extensions ? "隐藏延长线" : "延长三条绳线", pressed: s.extensions,
      run(next) { next.extensions = !next.extensions; } }],
    note: "木板由夹具固定。这里单独考察三根绳对同一块板的拉力。",
  },
  model: {
    title: "延长作用线，找共同交点",
    instruction: "A、B 的作用线交于 P。拖动 C，观察第三条虚线何时也经过 P。",
    draw: (s) => eyePlate(plateSetup.demo, s, false, true),
    handles: (s) => plateHandles(plateSetup.demo, s),
    metrics: (s) => plateMetrics(plateSetup.demo, s),
    note: (s) => Math.abs(s.ropeY - 126) <= 1
      ? "三条作用线经过 P。即使作用点分开、交点在板外，这三个力仍是共点力。"
      : "沿 C 的虚线向左看。只有它也通过 P，三条作用线才有同一个交点。",
  },
  challenge: {
    initial: { ropeY: 85 },
    title: "把三根绳调成共点力",
    instruction: "换一组孔眼。保持 A、B 不动，只拖 C 绳端，使三条作用线共点。",
    draw: (s) => eyePlate(plateSetup.test, s, false, true),
    handles: (s) => plateHandles(plateSetup.test, s),
    metrics: (s) => plateMetrics(plateSetup.test, s),
    hint: "先找到 A、B 的交点，再从 P 朝 C 的孔眼看过去，绳端应在这条直线上。",
    check(s) {
      const { miss, correct } = plateGeometry(plateSetup.test, s.ropeY);
      if (miss <= 5) return pass("三条作用线在作图精度内交于 P，三根绳的拉力共点。");
      return retry("C 的作用线偏离 P。把右端再向" + (s.ropeY < correct ? "下" : "上") + "移，让虚线穿过交点。");
    },
  },
};

const protractorO = point(246, 160);
const parallelogramO = point(223, 170);
const rightAngleO = point(181, 158);
function angleGrip(s, o, radius) {
  return handle("angle", "转动 B，改变两力夹角", along(o, radius, s.angle), "B", (next, x, y) => {
    next.angle = Math.round(clamp(angleTo(o, x, Math.min(o.y, y)), 0, 180));
  }, 5);
}
function protractor(o, radius) {
  let svg = path("M" + (o.x - radius) + " " + o.y + " A" + radius + " " + radius +
    " 0 0 1 " + (o.x + radius) + " " + o.y + " Z", "url(#lab-wood)", P.edge, 2);
  for (let angle = 0; angle <= 180; angle += 10) {
    svg += segment(along(o, radius - (angle % 30 ? 5 : 10), angle), along(o, radius, angle), "#776d5f", 1.3);
  }
  return svg;
}
const paraRead = (s) => {
  const b = unitAt(s.angle);
  return { b: point(3 * b.x, 3 * b.y), total: point(4 + 3 * b.x, 3 * b.y) };
};
function parallelogramPlot(s) {
  const o = parallelogramO, scale = 23;
  const { b, total } = paraRead(s);
  const aEnd = along(o, 4 * scale, 0), bEnd = tip(o, b, scale), joint = tip(o, total, scale);
  return graph(o, scale) + guide(aEnd, joint, P.B) + guide(bEnd, joint, P.A) +
    drawArrow(o, joint, P.R) + drawArrow(o, aEnd, P.A) + drawArrow(o, bEnd, P.B) +
    dot(o) + textAt(o.x - 12, o.y + 20, "O") +
    textAt(aEnd.x, aEnd.y + 22, "A", P.A) +
    textAt(bEnd.x - 9, bEnd.y - 12, "B", P.B) +
    textAt(joint.x + 14, joint.y - 9, "R", P.R);
}
const paraMetrics = (s) => [
  ["两绳夹角", s.angle, "°"], ["A 与 B", "4 / 3", "N"], ["两力合力", round(magnitude(paraRead(s).total)), "N"],
];
const parallelogram = {
  initial: { angle: 68 },
  bench: {
    title: "转动一支测力计",
    instruction: "把 A 保持在 4 N、B 保持在 3 N。沿量角盘转动 B 的拉环，试试同向和反向。",
    draw(s) {
      const o = protractorO;
      return protractor(o, 125) + springBalance(o, along(o, 154, 0), 4, P.A, "A") +
        springBalance(o, along(o, 94, s.angle), 3, P.B, "B") + ring(o.x, o.y) +
        circle(o.x, o.y, 3, P.metal) + textAt(o.x + 151, o.y + 25, "0°", P.muted) +
        textAt(o.x - 119, o.y + 25, "180°", P.muted);
    },
    handles: (s) => [withBarrel(angleGrip(s, protractorO, 94),protractorO)],
    metrics: (s) => [["A 示数", 4, "N"], ["B 示数", 3, "N"], ["两绳夹角", s.angle, "°"]],
    note: "从上往下看，定位销把圆环固定在盘心。保持测力计的伸长量，就可以只改变拉力的方向。",
  },
  model: {
    title: "用邻边和对角线表示力",
    instruction: "转动 B 的箭头，观察虚线补成的四边形。R 从公共起点 O 指向对顶点。",
    draw: parallelogramPlot,
    handles: (s) => [angleGrip(s, parallelogramO, 69)],
    metrics: paraMetrics,
    note: "每格 1 N。A、B 大小固定时，夹角由 0° 增到 180°，合力由 7 N 减到 1 N。",
  },
  challenge: {
    initial: { predicted: { x: -2, y: 1 } },
    title: "给两支垂直的力画合力",
    instruction: "A 向右 4 N，B 向上 3 N，每格 1 N。从 O 拖动预测箭头，找出合力的终点。",
    draw(s) {
      const o = rightAngleO, k = 26;
      return graph(o, k) + force(o, point(4, 0), k, P.A) + force(o, point(0, 3), k, P.B) +
        force(o, s.predicted, k, P.P) + dot(o) + textAt(o.x - 13, o.y + 20, "O") +
        textAt(o.x + k * 4 + 15, o.y + 6, "A", P.A) + textAt(o.x, o.y - k * 3 - 13, "B", P.B);
    },
    handles: (s) => [vectorHandle(s, "resultant", "预测合力箭头", "predicted", rightAngleO, 26, "P")],
    metrics: (s) => [["预测水平分量", round(s.predicted.x, 2), "N"], ["预测竖直分量", round(s.predicted.y, 2), "N"]],
    hint: "过 A 的终点向上画平行线，过 B 的终点向右画平行线。",
    check(s) {
      const v = s.predicted;
      if (Math.hypot(v.x - 4, v.y - 3) <= 0.35) return pass("合力向右 4 格、向上 3 格，沿矩形的对角线，大小为 5 N。");
      return retry(Math.abs(v.x - 4) > 0.3 ? "水平方向要保留 A 的 4 N，把预测箭头调到 O 右方 4 格。" :
        "竖直方向还要保留 B 的 3 N，把箭头调到 O 上方 3 格。");
    },
  },
};

// A rubber strip holds the ring at a marked position. The two tensile directions determine both readings.
const splitO = point(197, 125);
const splitTestO = point(184, 128);
function twoTensions(s) {
  const a = rad(s.upper), b = rad(s.lower);
  return {
    upper: 4 * Math.sin(b) / Math.sin(a + b),
    lower: 4 * Math.sin(a) / Math.sin(a + b),
  };
}
function splitGrip(s, name, model) {
  const upper = name === "upper", sign = upper ? 1 : -1;
  const length = model ? 104 : 78 + twoTensions(s)[name] * 5;
  return handle(name + "-direction", upper ? "转动上绳" : "转动下绳",
    along(splitO, length, sign * s[name]), upper ? "A" : "B", (next, x, y) => {
      next[name] = Math.round(clamp(sign * angleTo(splitO, Math.max(x, splitO.x + 1), y), 18, 65));
    }, 4);
}
function splitBench(s) {
  const a = splitGrip(s, "upper", false), b = splitGrip(s, "lower", false);
  const t = twoTensions(s);
  return rect(62, 99, 16, 52, "url(#lab-steel)", 4, P.metal) +
    circle(70, 110, 3, P.metal) + circle(70, 140, 3, P.metal) +
    line(78, 125, splitO.x, splitO.y, "#9c7851", 6) + line(78, 123, splitO.x, splitO.y - 2, "#d3b28c", 1) +
    springBalance(splitO, a, t.upper, P.A, "") + springBalance(splitO, b, t.lower, P.B, "") +
    ring(splitO.x, splitO.y) +
    textAt(126, 152, "橡皮条", P.muted) + textAt(splitO.x - 5, splitO.y - 13, "O") +
    textAt(a.x + 16, a.y + 3, "A", P.A) + textAt(b.x + 16, b.y + 3, "B", P.B);
}
function splitModel(s) {
  const t = twoTensions(s), o = splitO, scale = 23;
  const a = along(o, t.upper * scale, s.upper), b = along(o, t.lower * scale, -s.lower);
  const joint = along(o, 4 * scale, 0);
  const upper = splitGrip(s, "upper", true), lower = splitGrip(s, "lower", true);
  return graph(o, scale) + guide(o, upper, P.A) + guide(o, lower, P.B) +
    guide(a, joint, P.B) + guide(b, joint, P.A) + drawArrow(o, a, P.A) + drawArrow(o, b, P.B) +
    drawArrow(o, joint, P.R) + dot(o) + textAt(joint.x + 14, joint.y + 4, "R", P.R) +
    textAt(upper.x + 15, upper.y, "A", P.A) + textAt(lower.x + 15, lower.y, "B", P.B);
}
const splitMetrics = (s) => {
  const t = twoTensions(s);
  return [["上绳 A", round(t.upper, 2), "N"], ["下绳 B", round(t.lower, 2), "N"], ["两绳合力", 4, "N"]];
};
const split = {
  initial: { upper: 48, lower: 31 },
  bench: {
    title: "沿两条不同方向拉住小环",
    viewBox: "34 16 295 218",
    instruction: "拖上、下两支测力计改变方向，同时保持环在 O 点。读一读两表各需多大拉力。",
    draw: splitBench,
    handles: (s) => ["upper","lower"].map(name=>withBarrel(splitGrip(s,name,false),splitO)),
    metrics: splitMetrics,
    note: "俯视实验板。橡皮条在 O 处向左拉 4 N，调节两表的伸长量，使两绳合起来仍向右拉 4 N。",
  },
  model: {
    title: "给定对角线，反求两条邻边",
    instruction: "拖动两条虚线的方向，比较同一支水平合力可以对应哪些分力。",
    draw: splitModel,
    handles: (s) => [splitGrip(s, "upper", true), splitGrip(s, "lower", true)],
    metrics: splitMetrics,
    note: "A、B 的竖直分量相互抵消，水平分量之和为 4 N。给定这两条不平行的方向后，分力的大小随之确定。",
  },
  challenge: {
    initial: { a: 2, b: 3.3 },
    title: "沿指定方向分解 4 N",
    viewBox: "111 12 254 226",
    instruction: "两条绳各与水平线成 60°。拖两支分力箭头，使它们合成向右的 4 N。",
    draw(s) {
      const o = splitTestO, k = 21;
      const a = along(o, k * s.a, 60), b = along(o, k * s.b, -60), desired = along(o, 4 * k, 0);
      const actual = point(a.x + b.x - o.x, a.y + b.y - o.y);
      return guide(o, along(o, 116, 60), P.A) + guide(o, along(o, 116, -60), P.B) +
        guide(a, actual, P.B) + guide(b, actual, P.A) + drawArrow(o, desired, P.R) +
        drawArrow(o, a, P.A) + drawArrow(o, b, P.B) + dot(o) +
        textAt(desired.x + 25, desired.y + 5, "4 N", P.R) +
        textAt(257, 47, "A", P.A) + textAt(257, 215, "B", P.B);
    },
    handles: (s) => [
      lengthHandle(s, "upper-force", "沿上方绳调 A 的大小", "a", splitTestO, 60, 21, [1.6, 5.3], "A"),
      lengthHandle(s, "lower-force", "沿下方绳调 B 的大小", "b", splitTestO, -60, 21, [1.6, 5.3], "B"),
    ],
    metrics: (s) => [["上方分力", s.a, "N"], ["下方分力", s.b, "N"]],
    hint: "先让两个竖直分量等大反向，再利用每根绳的水平分量是其拉力的一半。",
    check(s) {
      const fx = (s.a + s.b) / 2, fy = (s.a - s.b) * Math.sin(rad(60));
      if (Math.hypot(fx - 4, fy) <= 0.22) return pass("两分力各约 4 N。竖直分量抵消，每个水平分量约 2 N，合起来向右 4 N。");
      return retry(Math.abs(fy) > 0.2 ? "合力还偏" + (fy > 0 ? "上" : "下") + "。两绳角度对称，先把两支分力调到等长。" :
        "竖直分量已大致抵消，水平分量合起来是 " + round(fx) + " N。把两支箭一起" + (fx < 4 ? "加长" : "缩短") + "。");
    },
  },
};

const multiO = point(237, 163);
const sumOrigin = point(131, 179);
const orders = [["A", "B", "C"], ["C", "A", "B"], ["B", "C", "A"]];
function chain(s) {
  const vs = { A: point(4, 0), B: point(0, 3), C: point(-s.west, 0) };
  let start = multiO;
  return orders[s.order].map((name) => {
    const end = tip(start, vs[name], 21);
    const entry = { start, end, name };
    start = end;
    return entry;
  });
}
const forceColors = { A: P.A, B: P.B, C: P.P };
const multiBenchO = point(239, 142);
function westMeter(s) { return point(multiBenchO.x - 73 - s.west * 10, multiBenchO.y); }
function chainGaps(s) {
  return [distance(s.b, tip(sumOrigin, point(5, 0), 24)), distance(s.c, tip(s.b, point(0, 3), 24))];
}
function tailGrip(s, key) {
  const isB = key === "b";
  return handle("tail-" + key, "平移 " + key.toUpperCase() + " 的箭尾", s[key], isB ? "B" : "P", (next, x, y) => {
    const target = isB ? tip(sumOrigin, point(5, 0), 24) : tip(next.b, point(0, 3), 24);
    const candidate = point(clamp(x, isB ? 58 : 106, 437), clamp(y, isB ? 103 : 33, 213));
    next[key] = distance(candidate, target) <= 10 ? target : candidate;
  });
}
const multiple = {
  initial: { west: 2, order: 0 },
  bench: {
    title: "三根绳同时拉环",
    instruction: "在水平实验板上向左拖 C 的拉环，改变西向拉力。A 始终向东 4 N，B 向北 3 N。",
    draw(s) {
      const o = multiBenchO;
      return rect(66, 32, 365, 175, "url(#lab-wood)", 14, P.edge, 2) +
        springBalance(o, point(382, o.y), 4, P.A, "A") + springBalance(o, point(o.x, 50), 3, P.B, "") +
        springBalance(o, westMeter(s), s.west, P.P, "C") + ring(o.x, o.y) + circle(o.x, o.y, 3, P.metal) +
        textAt(o.x + 20, 66, "B", P.B);
    },
    handles: (s) => [withBarrel(handle("west", "水平拖动 C 测力计", westMeter(s), "P", (next, x) => {
      next.west = round(clamp((multiBenchO.x - 73 - x) / 10, 1, 6), 1);
    }, 2),multiBenchO)],
    metrics: (s) => [["东向 A", 4, "N"], ["北向 B", 3, "N"], ["西向 C", s.west, "N"]],
    note: "定位销固定小环。以下只合成三根绳的拉力，向东和向西的两个拉力会部分抵消。",
  },
  model: {
    title: "平移力箭头，逐个相加",
    instruction: "从 O 出发首尾相接。拖 C 的箭头改变其长度，也可更换相加次序。",
    draw(s) {
      const entries = chain(s), final = entries.at(-1).end;
      let svg = graph(multiO, 21);
      for (const { start, end, name } of entries) {
        svg += drawArrow(start, end, forceColors[name]);
        const dy = name === "C" ? 18 : -10;
        svg += textAt((start.x + end.x) / 2 + (name === "B" ? 15 : 0),
          (start.y + end.y) / 2 + dy, name, forceColors[name]);
      }
      return svg + drawArrow(multiO, final, P.R) + dot(multiO) + textAt(multiO.x - 12, multiO.y + 22, "O") +
        textAt(final.x + 12, final.y - 12, "R", P.R);
    },
    handles(s) {
      const c = chain(s).find((entry) => entry.name === "C");
      return [handle("west", "沿水平方向调 C 的长度", c.end, "P", (next, x) => {
        next.west = round(clamp((c.start.x - x) / 21, 1, 6), 1);
      }, 3)];
    },
    metrics: (s) => [["向东为正", round(4 - s.west), "N"], ["向北分量", 3, "N"], ["合力大小", round(Math.hypot(4 - s.west, 3)), "N"]],
    actions: (s) => orders.map((order, i) => choice(s, "order", "order-" + i, i, order.join(" → "))),
    note: "每格 1 N。平移保持每支箭头的长度和方向。调换先后次序，折线会变，合力的起点和终点相同。",
  },
  challenge: {
    initial: { b: { x: 332, y: 151 }, c: { x: 193, y: 83 } },
    title: "拼成完整的力多边形",
    instruction: "A、B、C 分别向右 5 N、向上 3 N、向左 2 N。拖 B、C 的箭尾，按 A → B → C 首尾相接。",
    draw(s) {
      const aEnd = tip(sumOrigin, point(5, 0), 24), bEnd = tip(s.b, point(0, 3), 24), cEnd = tip(s.c, point(-2, 0), 24);
      return graph(sumOrigin, 24) + drawArrow(sumOrigin, aEnd, P.A) + drawArrow(s.b, bEnd, P.B) +
        drawArrow(s.c, cEnd, P.P) + dot(sumOrigin) + textAt(132, 201, "O") +
        textAt(189, 201, "A", P.A) + textAt(s.b.x + 15, s.b.y - 32, "B", P.B) +
        textAt(s.c.x - 24, s.c.y - 12, "C", P.P);
    },
    handles: (s) => [tailGrip(s, "b"), tailGrip(s, "c")],
    metrics(s) {
      const [ab, bc] = chainGaps(s);
      return [["A 头与 B 尾", ab <= 8 ? "相接" : "分开", ""], ["B 头与 C 尾", bc <= 8 ? "相接" : "分开", ""]];
    },
    hint: "拖的是箭尾。先把 B 的尾放在 A 的箭头尖上，再把 C 的尾放在 B 的箭头尖上。",
    check(s) {
      const [ab, bc] = chainGaps(s);
      if (ab > 8) return retry("A 的箭头尖与 B 的箭尾还没接上。把 B 整支平移到 A 的终点。");
      if (bc > 8) return retry("前两支已连好。把 C 的尾端移到 B 的箭头尖，保持 C 向左。");
      return pass("三支箭已首尾相接。从 O 到末端，向右 3 格、向上 3 格，合力约为 4.24 N。");
    },
  },
};

const routeStart = point(128, 156), turn = point(232, 156), cm = 26;
function routeRead(s) {
  const second = distance(turn, s.end) / cm;
  return { second, total: 4 + second, displacement: distance(routeStart, s.end) / cm };
}
const routeMetrics = (s) => {
  const r = routeRead(s);
  return [["第二段长度", round(r.second, 2), "cm"], ["总路程", round(r.total, 2), "cm"], ["位移大小", round(r.displacement, 2), "cm"]];
};
function routeGrip(s, physical) {
  return handle(physical ? "pen" : "endpoint", physical ? "拖动绘图笔的笔尖" : "拖动第二段位移的终点", s.end, "B", (next, x, y) => {
    next.end = point(routeStart.x + cm * clamp(snap((x - routeStart.x) / cm, 0.25), -2, 11),
      routeStart.y - cm * clamp(snap((routeStart.y - y) / cm, 0.25), -1.75, 4));
  }, cm / 4);
}
function routePresets(s) {
  return [
    { id: "return", label: "沿原路折返", pressed: distance(s.end, routeStart) === 0, run(next) { next.end = { ...routeStart }; } },
    { id: "north", label: "转向北 3 cm", pressed: s.end.x === turn.x && s.end.y === turn.y - 3 * cm,
      run(next) { next.end = point(turn.x, turn.y - 3 * cm); } },
  ];
}
function routeLabels(s) {
  let svg = textAt(routeStart.x - 12, routeStart.y + 21, "O") + textAt(turn.x + 6, turn.y + 22, "B", P.A);
  if (distance(s.end, routeStart) > 22 && distance(s.end, turn) > 22) svg += textAt(s.end.x + 15, s.end.y + 13, "C", P.B);
  return svg;
}
function pen(p) {
  return group(path("M0 0 L4 -13 L38 -47 L46 -39 L12 -5 Z", "url(#lab-brass)", P.edge, 1.5) +
    path("M0 0 L4 -13 L12 -5 Z", P.wood, P.edge, 1) +
    path("M0 0 L1.6 -5 L4.4 -1.9 Z", P.ink, P.ink, 1) + line(9, -12, 39, -42, P.paper, 2),
    "translate(" + p.x + " " + p.y + ")" + (p.y < 75 ? " rotate(80)" : ""));
}
function ticks(o, y, step, min, max, labels) {
  let svg = line(o + min * step, y, o + max * step, y, P.edge, 2);
  for (let i = min; i <= max; i++) {
    svg += line(o + i * step, y - 5, o + i * step, y + 6, P.edge, 1.2);
    if (labels.includes(i)) svg += textAt(o + i * step, y + 23, i < 0 ? "−" + -i : i, P.muted, 14);
  }
  return svg;
}
const vector = {
  initial: { end: { x: 232, y: 78 } },
  bench: {
    title: "让笔尖在方格纸上走两段",
    instruction: "笔尖从 O 到 B，再由 B 直线到 C。拖笔尖改第二段路线，也可以退回 O。",
    draw(s) {
      return rect(56, 30, 391, 189, "url(#lab-wood)", 7, P.edge) +
        rect(64, 36, 374, 174, P.paper, 4, P.metal) + grid(76, 52, 338, 156, cm) +
        segment(routeStart, turn, P.A, 4) + segment(turn, s.end, P.B, 3, "7 3") +
        dot(routeStart) + dot(turn, P.A) + routeLabels(s) + pen(s.end);
    },
    handles: (s) => [routeGrip(s, true)], metrics: routeMetrics, actions: routePresets,
    note: "每格 1 cm。量路程时，两次经过同一段也要分别计入。量位移时，只需比较起点和终点。",
  },
  model: {
    title: "从起点直接连到终点",
    instruction: "拖 C 改变第二段位移。沿两段箭头读路程，再看 O 直指 C 的合位移。",
    draw(s) {
      return graph(routeStart, cm) + drawArrow(routeStart, turn, P.A) + drawArrow(turn, s.end, P.B) +
        (distance(routeStart, s.end) > 2
          ? drawArrow(routeStart, s.end, P.R) : circle(routeStart.x, routeStart.y, 7, "none", P.R, 2)) +
        dot(routeStart) + routeLabels(s);
    },
    handles: (s) => [routeGrip(s, false)], metrics: routeMetrics, actions: routePresets,
    note: (s) => distance(routeStart, s.end) === 0
      ? "笔尖回到 O。两段各长 4 cm，路程为 8 cm，合位移为零。"
      : "第一段位移加上第二段位移，得到从 O 到 C 的合位移。路程等于两段的实际长度之和。",
  },
  challenge: {
    initial: { finish: 4, distance: 4 },
    title: "折返以后，读出两个结果",
    instruction: "从 O 向东走 4 m，再向西走 3 m。把上方的终点标记放对，再拖下方卷尺标出总路程。",
    draw(s) {
      const end = 146 + s.finish * 35, measured = 80 + s.distance * 40;
      return textAt(76, 43, "位置  /  m", P.ink, 16, "start") +
        textAt(429, 43, "向东 →", P.muted, 15, "end") + ticks(146, 83, 35, -2, 8, [-2, 0, 2, 4, 6, 8]) +
        line(146, 72, 286, 72, P.A, 3) + circle(146, 72, 3, P.A) + textAt(146, 57, "O", P.A) +
        textAt(286, 58, "折返点", P.A, 15) + path("M" + (end - 5) + " 79 L" + (end + 5) + " 79 L" + end + " 86 Z", P.B, P.B, 1) +
        textAt(76, 143, "路程  /  m", P.ink, 16, "start") +
        rect(79, 162, 361, 15, P.paper, 3, P.edge) + rect(80, 164, measured - 80, 10, P.P, 2) +
        ticks(80, 176, 40, 0, 9, [0, 2, 4, 6, 8, 9]) + line(measured, 161, measured, 178, P.edge, 3);
    },
    handles: (s) => [
      handle("finish", "在上尺标出终点", point(146 + 35 * s.finish, 83), "B", (next, x) => {
        next.finish = clamp(Math.round((x - 146) / 35), -2, 8);
      }, 35),
      handle("distance", "在下尺标出总路程", point(80 + 40 * s.distance, 176), "P", (next, x) => {
        next.distance = clamp(Math.round((x - 80) / 40), 0, 9);
      }, 40),
    ],
    metrics: (s) => [["末位置（东为正）", s.finish, "m"], ["总路程", s.distance, "m"]],
    hint: "上方按方向处理两段位置变化，下方把两段走过的长度都计入。",
    check(s) {
      if (s.finish !== 1) return retry("第一段到 O 以东 4 m，再往西退回 3 m。重新标出末位置。");
      if (s.distance !== 7) return retry("终点已放对。折返的 3 m 也实际走过，把它和去程的 4 m 一起量进路程。");
      return pass("终点在 O 以东 1 m，合位移为向东 1 m。去、回两段合计走了 7 m。");
    },
  },
};

const disc = point(242, 131), orbit = 53;
const timeX = 82, timeY = 213, frameStep = 42;
const motions = [
  ["rest", "停放"], ["uniform", "匀速直行"], ["accelerate", "恒力牵引"], ["circle", "匀速转盘"],
];
const motionChoices = (s) => motions.map(([id, title]) => choice(s, "motion", id, id, title));
function observation(mode, frame) {
  const t = frame * 0.5;
  if (mode === "circle") {
    const theta = Math.PI * t / 4, omega = Math.PI / 4;
    return { p: along(disc, orbit, deg(theta)), v: point(-omega * Math.sin(theta), omega * Math.cos(theta)) };
  }
  const x = mode === "rest" ? 0 : mode === "uniform" ? t : t * t / 4;
  const vx = mode === "rest" ? 0 : mode === "uniform" ? 1 : t / 2;
  return { p: point(105 + 63 * x, 127), v: point(vx, 0) };
}
function timeRail(s) {
  const x = timeX + s.frame * frameStep;
  return ticks(timeX, timeY, frameStep, 0, 8, []) + rect(x - 5, timeY - 9, 10, 18, "url(#lab-steel)", 3, P.metal) +
    textAt(timeX, timeY + 22, "0 s", P.muted, 14) + textAt(timeX + 8 * frameStep, timeY + 22, "4 s", P.muted, 14);
}
function motionGrips(s, physical) {
  const grips = [handle("frame", "拖动读片框选择时刻", point(timeX + frameStep * s.frame, timeY), "P", (next, x) => {
    next.frame = clamp(Math.round((x - timeX) / frameStep), 0, 8);
  }, frameStep)];
  if (s.motion !== "rest") {
    grips.push(handle("observed", physical ? "沿轨迹拖动到其他时刻" : "沿轨迹选择速度样本",
      observation(s.motion, s.frame).p, "B", (next, x, y) => {
        const pos = point(x, y);
        let nearest = 0;
        for (let i = 1; i <= 8; i++) {
          if (distance(pos, observation(next.motion, i).p) < distance(pos, observation(next.motion, nearest).p)) nearest = i;
        }
        next.frame = nearest;
      }, 16));
  }
  return grips;
}
function samples(s, arrows) {
  let svg = "";
  for (let i = 0; i <= s.frame; i++) {
    const { p, v } = observation(s.motion, i);
    svg += circle(p.x, p.y, i === s.frame ? 5 : 2.8, i === s.frame ? P.B : P.muted);
    if (arrows && (i === s.frame || i % 2 === 0)) svg += force(p, v, 29, i === s.frame ? P.B : P.muted);
  }
  return svg;
}
function motionBench(s) {
  const { p } = observation(s.motion, s.frame);
  let svg;
  if (s.motion === "circle") {
    const spoke = point(disc.x - (p.x - disc.x), disc.y - (p.y - disc.y));
    svg = circle(disc.x, disc.y + 3, orbit + 12, P.metal, P.edge, 2) +
      circle(disc.x, disc.y, orbit + 12, "url(#lab-wood)", P.edge, 2) +
      segment(spoke, p, P.wood, 3) + ring(disc.x, disc.y, 7) + samples(s, false) + ring(p.x, p.y, 6);
  } else {
    svg = board(64, 155, 369, 9) + rect(76, 164, 12, 11, "url(#lab-steel)", 2) +
      rect(406, 164, 12, 11, "url(#lab-steel)", 2) + cart(p.x - 30, 114, 60) +
      line(63, 86, 435, 86, P.metal, 1, "3 5");
    for (let i = 0; i <= s.frame; i++) svg += circle(observation(s.motion, i).p.x, 86, 3, P.B);
    if (s.motion === "accelerate") {
      const top = point(p.x - 13, 106);
      svg += line(top.x, top.y, top.x, 116, P.metal, 3) + circle(top.x, top.y - 4, 10, P.paper, P.metal, 1.5) +
        line(top.x - 6, top.y - 9, top.x + 6, top.y + 1, P.B, 3);
    }
    svg += circle(p.x, p.y, 4, P.B);
  }
  return svg + timeRail(s);
}
const motionMetrics = (s) => {
  const { v } = observation(s.motion, s.frame);
  return [["观测时刻", s.frame * 0.5, "s"], ["速度大小", round(magnitude(v), 2), "m/s"], ["相邻照片间隔", 0.5, "s"]];
};
const diskTest = point(225, 143), highest = point(225, 77), rightmost = point(291, 143);
const state = {
  initial: { motion: "uniform", frame: 4 },
  bench: {
    title: "在等时间隔的照片之间来回看",
    instruction: "拖小车、转盘标记或下方读片框查看各帧。换一种运动，再比较每半秒走过的位置。",
    draw: motionBench, handles: (s) => motionGrips(s, true), metrics: motionMetrics, actions: motionChoices,
    note: "水平直轨记录小车的位置，风扇可提供近似恒定的推力。匀速转盘记录盘边一个标记的位置。",
  },
  model: {
    title: "逐帧比较速度的大小和方向",
    instruction: "拖读片框，用箭头比较各帧速度。把匀速直行和匀速转盘的记录放在一起想一想。",
    draw(s) {
      const trace = s.motion === "circle" ? circle(disc.x, disc.y, orbit, "none", P.edge, 1.5)
        : guide(point(69, 127), point(424, 127));
      const still = s.motion === "rest" ? textAt(147, 108, "v = 0", P.B) : "";
      return trace + samples(s, true) + still + timeRail(s);
    },
    handles: (s) => motionGrips(s, false), metrics: motionMetrics, actions: motionChoices,
    note: (s) => ({
      rest: "各帧的位置相同，速度一直为零，小车处于平衡状态。",
      uniform: "相等时间内，小车向同一方向通过相等位移。各帧速度矢量相同，小车处于平衡状态。",
      accelerate: "小车沿直线前进，速度箭头逐渐变长，处于非平衡状态。",
      circle: "速度始终沿切线，箭头长度相同，方向持续改变，标记处于非平衡状态。",
    })[s.motion],
  },
  challenge: {
    initial: { predicted: { x: 1, y: 0 }, verdict: "" },
    title: "转到最高点时，速度指向哪里",
    instruction: "标记从圆盘右端逆时针匀速转到最高点，速率为 2 m/s。拖出最高点的速度，再判断是否平衡。",
    draw(s) {
      return circle(diskTest.x, diskTest.y, 66, "none", P.edge, 2) +
        guide(diskTest, highest) + guide(diskTest, rightmost) + dot(diskTest) +
        force(rightmost, point(0, 2), 31, P.A) + textAt(rightmost.x + 12, 102, "2 m/s", P.A, 15, "start") +
        force(highest, s.predicted, 31, P.P) + dot(rightmost, P.A) + dot(highest, P.B) +
        textAt(225, 53, "最高点", P.B, 15);
    },
    handles: (s) => [vectorHandle(s, "velocity", "最高点的速度箭头", "predicted", highest, 31, "P")],
    metrics: (s) => [["预测速率", round(magnitude(s.predicted), 2), "m/s"], ["右端速率", 2, "m/s"]],
    actions: (s) => [choice(s, "verdict", "balanced", "yes", "处于平衡"), choice(s, "verdict", "unbalanced", "no", "处于非平衡")],
    hint: "最高点的切线是水平的。先看标记下一瞬沿切线向哪边，再与右端速度比较。",
    check(s) {
      if (s.predicted.x >= 0 || Math.abs(s.predicted.y) > 0.3) return retry("逆时针经过最高点时，标记沿水平切线向左。把箭头转向左方。");
      if (Math.abs(s.predicted.x + 2) > 0.3) return retry("方向已对。匀速转动使速率保持 2 m/s，请把两支速度箭头画到等长。");
      if (s.verdict !== "no") return retry("两处速度等大，方向已经改变。再选择标记在这一段的平衡状态。");
      return pass("最高点速度水平向左，大小仍为 2 m/s。速度方向改变，需要指向圆心的合力，标记处于非平衡状态。");
    },
  },
};

const balanceRigO = point(238, 131), balancePlotO = point(251, 135), balanceTestO = point(247, 116);
function ringForces(s) {
  return [
    { id: "east", v: point(s.east, 0), color: P.A },
    { id: "north", v: point(0, 4), color: P.B },
    { id: "diagonal", v: point(-s.east, -4), color: P.P },
  ];
}
function balanceMeter(s, i) {
  const { v } = ringForces(s)[i], length = magnitude(v);
  const arm = i === 0 ? 77 + 9 * length : i === 1 ? 92 : 80 + 3 * length;
  return tip(balanceRigO, v, arm / length);
}
function instantSum(s) {
  const sum = point(0, 0);
  for (const { id, v } of ringForces(s)) {
    if (s.omit !== id) { sum.x += v.x; sum.y += v.y; }
  }
  return sum;
}
const releaseActions = (s) => [
  ["", "三绳连接"], ["east", "松开右绳"], ["north", "松开上绳"], ["diagonal", "松开斜绳"],
].map(([id, title]) => choice(s, "omit", id || "attach", id, title));
function balanceGrip(s, model) {
  const o = model ? balancePlotO : balanceRigO;
  const shift = model ? 0 : 77, scale = model ? 19 : 9;
  return handle("east", model ? "调原有右向力" : "拖右端测力计重新配平", point(o.x + shift + s.east * scale, o.y), "A",
    (next, x) => {
      next.east = round(clamp((x - o.x - shift) / scale, 1, 5), 1);
      if (!model) next.omit = "";
    }, model ? 3 : 2);
}
const zero = {
  initial: { east: 3, omit: "" },
  bench: {
    title: "拉平小环，再松开一根绳",
    instruction: "拖右表改变拉力，斜表随之调到平衡。松开任一根绳，观察刚松手的瞬间。",
    draw(s) {
      const o = balanceRigO;
      let svg = rect(63, 31, 376, 194, "url(#lab-wood)", 12, P.edge, 2);
      for (const [i, { id, v, color }] of ringForces(s).entries()) {
        const end = balanceMeter(s, i);
        const start = id === s.omit ? tip(o, v, 24 / magnitude(v)) : o;
        svg += springBalance(start, end, magnitude(v), color, "");
        if (id === s.omit) svg += ring(start.x, start.y, 3.5);
      }
      return svg + ring(o.x, o.y) + textAt(365, 151, "右绳", P.A, 15) +
        textAt(261, 61, "上绳", P.B, 15, "start") + textAt(156, 193, "斜绳", P.P, 15, "end");
    },
    handles: (s) => [withBarrel(balanceGrip(s, false),balanceRigO)], actions: releaseActions,
    metrics: (s) => [
      ["撤力前右绳", s.east, "N"], ["撤力前上绳", 4, "N"], ["撤力前斜绳", round(Math.hypot(s.east, 4)), "N"],
    ],
    note: (s) => s.omit
      ? "画面定格在松绳瞬间，环的位置来不及改变。其余两根有弹性的绳仍保持原来的伸长量。"
      : "俯视水平实验板，重力和桌面的支持力抵消。三根绳拉住轻小环，松绳前它静止。",
  },
  model: {
    title: "分别求两个方向的合力",
    instruction: "拖右向箭头设定撤力前的拉力，再选择松开哪一根绳。读出剩余拉力的矢量和。",
    draw(s) {
      const o = balancePlotO, k = 19, sum = instantSum(s);
      let svg = graph(o, k);
      for (const { id, v, color } of ringForces(s)) {
        const end = tip(o, v, k);
        svg += s.omit === id ? guide(o, end, color) : drawArrow(o, end, color);
      }
      return svg + (magnitude(sum) ? force(o, sum, k, P.R) : circle(o.x, o.y, 8, "none", P.R, 2)) +
        dot(o) + textAt(o.x + 5, o.y + 23, "O") +
        (magnitude(sum) ? textAt(tip(o, sum, k).x + 14, tip(o, sum, k).y - 9, "R", P.R) : "");
    },
    handles: (s) => [balanceGrip(s, true)], actions: releaseActions,
    metrics(s) {
      const sum = instantSum(s);
      return [["水平合力", round(sum.x), "N"], ["竖直合力", round(sum.y), "N"], ["合力大小", round(magnitude(sum)), "N"]];
    },
    note: (s) => s.omit ? "向右、向上为正。刚撤去一力，剩余拉力的合力与原来被撤掉的力等大反向。"
      : "水平方向和竖直方向的合力同时为零，三根绳对环的合力为零。",
  },
  challenge: {
    initial: { third: { x: -1.25, y: -1.5 } },
    title: "补上让小环平衡的第三个力",
    instruction: "两绳分别向右拉 3 N、向上拉 4 N。每格 1 N，拖第三根绳的力箭头，使总拉力为零。",
    draw(s) {
      const o = balanceTestO, k = 22;
      return graph(o, k) + force(o, point(3, 0), k, P.A) + force(o, point(0, 4), k, P.B) + force(o, s.third, k, P.P) +
        ring(o.x, o.y) + textAt(o.x + 79, o.y + 11, "3 N", P.A) + textAt(o.x + 30, o.y - 83, "4 N", P.B);
    },
    handles: (s) => [vectorHandle(s, "third-force", "第三绳的拉力", "third", balanceTestO, 22, "P")],
    metrics: (s) => [["第三绳张力", round(magnitude(s.third), 2), "N"], ["水平合力", round(3 + s.third.x, 2), "N"], ["竖直合力", round(4 + s.third.y, 2), "N"]],
    hint: "先用第三根绳的水平分量抵消向右的 3 N，再用它的竖直分量抵消向上的 4 N。",
    check(s) {
      const x = 3 + s.third.x, y = 4 + s.third.y;
      if (Math.hypot(x, y) <= 0.32) return pass("第三根绳向左分担 3 N、向下分担 4 N，张力约为 5 N。两个方向的合力都为零。");
      if (Math.abs(x) > 0.23) return retry("水平方向还剩向" + (x > 0 ? "右" : "左") + "的力，把第三根绳的箭头再向" + (x > 0 ? "左" : "右") + "调。");
      return retry("水平方向已接近平衡。竖直方向还剩向" + (y > 0 ? "上" : "下") + "的力，调整箭头高度。");
    },
  },
};

const rampToe = point(108, 204), rampLength = 195;
const cableJoint = point(224, 144), cableRailY = 51;
const isolated = point(245, 129), solveTestO = point(248, 122);
const rigActions = (s) => [
  choice(s, "rig", "ramp", "ramp", "光滑斜面"), choice(s, "rig", "cables", "cables", "悬挂绳结"),
];
function solveRead(s) {
  const ramp = s.rig === "ramp";
  const angle = ramp ? s.rampAngle : s.cableAngle, a = rad(angle);
  return {
    ramp, angle, weight: 10,
    first: ramp ? 10 * Math.sin(a) : 10 / Math.tan(a),
    second: ramp ? 10 * Math.cos(a) : 10 / Math.sin(a),
  };
}
function cableSupport(s) {
  return point(cableJoint.x + (cableJoint.y - cableRailY) / Math.tan(rad(s.cableAngle)), cableRailY);
}
function solveGrip(s, model) {
  const { ramp, angle } = solveRead(s);
  if (model) {
    const o = isolated, radius = ramp ? 103 : 107;
    return handle("inclination", ramp ? "调整斜面的方向" : "调整右绳方向", along(o, radius, angle), "P", (next, x, y) => {
      const value = Math.round(angleTo(o, Math.max(x, o.x + 1), y));
      if (ramp) next.rampAngle = clamp(value, 15, 52);
      else next.cableAngle = clamp(value, 30, 65);
    }, 4);
  }
  if (ramp) return handle("inclination", "抬高或放低斜面顶端", along(rampToe, rampLength, angle), "P", (next, x, y) => {
    next.rampAngle = clamp(Math.round(angleTo(rampToe, Math.max(x, rampToe.x + 1), y)), 15, 52);
  }, 6);
  return handle("inclination", "沿横梁移动斜绳悬点", cableSupport(s), "P", (next, x) => {
    next.cableAngle = clamp(Math.round(deg(Math.atan2(cableJoint.y - cableRailY, Math.max(x - cableJoint.x, 1)))), 30, 65);
  }, 5);
}
function rampBench(s) {
  const end = along(rampToe, rampLength, s.rampAngle);
  const structure = board(rampToe.x - 26, rampToe.y + 5, 266, 8) +
    rect(end.x - 5, end.y, 10, rampToe.y + 5 - end.y, "url(#lab-steel)", 3, P.metal) +
    rect(end.x - 11, rampToe.y - 8, 22, 12, "url(#lab-steel)", 3, P.edge);
  const plane = board(0, 0, rampLength, 8) + block(59, -28, 53, 28) +
    line(112, -14, rampLength - 3, -14, P.edge, 2.6) +
    line(rampLength - 3, -15, rampLength - 3, 0, P.metal, 4) + ring(rampLength - 3, -14, 3.5);
  return structure + group(plane, "translate(" + rampToe.x + " " + rampToe.y + ") rotate(" + -s.rampAngle + ")") +
    ring(rampToe.x, rampToe.y, 5) + ring(end.x, end.y, 5) + textAt(388, 181, "G = 10 N", P.muted, 16);
}
function hangingBench(s) {
  const o = cableJoint, support = cableSupport(s), { first, second } = solveRead(s);
  return board(76, 34, 345, 10) + rect(80, 42, 7, 112, "url(#lab-steel)", 3, P.metal) +
    rect(support.x - 9, 42, 18, 10, "url(#lab-steel)", 3, P.metal) +
    springBalance(o, point(84, o.y), first, P.A, "", 25) + springBalance(o, support, second, P.B, "", 25) +
    line(o.x, o.y, o.x, 174, P.edge, 3) + ring(o.x, o.y) +
    rect(o.x - 20, 173, 40, 33, "url(#lab-brass)", 6, P.edge) + textAt(o.x, 190, "10 N", "#493c25", 13);
}
function coordinateAxes(o, angle) {
  const x1 = along(o, 114, angle + 180), x2 = along(o, 116, angle);
  const y1 = along(o, 90, angle - 90), y2 = along(o, 96, angle + 90);
  return guide(x1, x2) + guide(y1, y2) +
    textAt(x2.x + 8, x2.y - 8, "x", P.muted, 14) + textAt(y2.x - 6, y2.y - 9, "y", P.muted, 14);
}
function solvePlot(s) {
  const { ramp, angle, first, second } = solveRead(s);
  const o = isolated, k = ramp ? 8.1 : 6;
  const axisAngle = s.axes === "slope" ? angle : 0;
  const gravity = tip(o, point(0, -10), k);
  const a = along(o, first * k, ramp ? angle : 180), b = along(o, second * k, ramp ? angle + 90 : angle);
  const grip = solveGrip(s, true);
  const gx = along(o, -10 * Math.sin(rad(axisAngle)) * k, axisAngle);
  const gy = along(o, -10 * Math.cos(rad(axisAngle)) * k, axisAngle + 90);
  return coordinateAxes(o, axisAngle) + guide(o, grip, P.P) +
    (axisAngle ? guide(gx, gravity, P.R) + guide(gy, gravity, P.R) : "") +
    drawArrow(o, gravity, P.R) + drawArrow(o, a, P.A) + drawArrow(o, b, P.B) + dot(o) +
    textAt(gravity.x + 14, gravity.y - 2, "G", P.R) +
    textAt(a.x + (ramp ? 10 : -4), a.y + 15, ramp ? "T" : "T左", P.A, 15) +
    textAt(b.x - 6, b.y - 12, ramp ? "N" : "T右", P.B, 15) + ring(grip.x, grip.y, 4);
}
const solveMetrics = (s) => {
  const { ramp, angle, first, second } = solveRead(s);
  return [[ramp ? "斜面倾角" : "右绳仰角", angle, "°"],
    [ramp ? "沿面张力 T" : "左绳张力", round(first, 2), "N"], [ramp ? "支持力 N" : "右绳张力", round(second, 2), "N"]];
};
const solve = {
  initial: { rig: "ramp", rampAngle: 30, cableAngle: 45, axes: "slope" },
  bench: {
    title: "改变斜面或悬绳的角度",
    instruction: "拖升降架顶端改变倾角，看轻绳如何拉住木块。换成绳结后，沿横梁拖动右绳悬点。",
    draw: (s) => s.rig === "ramp" ? rampBench(s) : hangingBench(s),
    handles: (s) => [solveGrip(s, false)], actions: rigActions, metrics: solveMetrics,
    note: (s) => s.rig === "ramp" ? "斜面光滑，轻绳与斜面平行。木块静止时，重力、张力和斜面的支持力共同平衡。"
      : "缓慢调整悬点和绳长，保持结点在原处。左绳水平，右绳向右上方拉，重物通过下绳向下拉结点 10 N。",
  },
  model: {
    title: "隔离研究对象，再选两条坐标轴",
    instruction: "拖斜线端的圆环改变倾角。试用水平、竖直坐标轴，再把 x 轴转到斜面或右绳方向。",
    draw: solvePlot, handles: (s) => [solveGrip(s, true)], metrics: solveMetrics,
    actions: (s) => [...rigActions(s), choice(s, "axes", "horizontal", "world", "水平与竖直"),
      choice(s, "axes", "aligned", "slope", s.rig === "ramp" ? "沿斜面取轴" : "沿右绳取轴")],
    note(s) {
      if (s.rig === "ramp") return s.axes === "slope" ? "取沿斜面向上为 x 正方向，沿外法线为 y 正方向。T = G sin θ，N = G cos θ。"
        : "取水平、竖直轴。沿 x 有 T cos θ − N sin θ = 0，沿 y 有 T sin θ + N cos θ − G = 0。";
      return s.axes === "world" ? "取向右、向上为正。水平有 T右 cos θ = T左，竖直有 T右 sin θ = G。"
        : "取 x 沿右绳向上。沿 x 有 T右 − T左 cos θ − G sin θ = 0，沿 y 有 T左 sin θ − G cos θ = 0。";
    },
  },
  challenge: {
    initial: { tension: 8.2, normal: 3.2 },
    title: "让斜面上的木块保持静止",
    instruction: "倾角 30°，木块重 10 N，斜面光滑。沿轻绳和斜面法线拖两支力箭头，使两个方向都平衡。",
    draw(s) {
      const o = solveTestO, k = 9, tangent = along(o, k * s.tension, 30), normal = along(o, k * s.normal, 120);
      return coordinateAxes(o, 30) + force(o, point(0, -10), k, P.R) +
        drawArrow(o, tangent, P.A) + drawArrow(o, normal, P.B) + dot(o) + textAt(o.x + 16, o.y + 85, "G", P.R) +
        textAt(tangent.x + 15, tangent.y + 7, "T", P.A) + textAt(normal.x - 16, normal.y, "N", P.B);
    },
    handles: (s) => [
      lengthHandle(s, "tension", "沿面调张力 T", "tension", solveTestO, 30, 9, [1.5, 12], "A"),
      lengthHandle(s, "normal", "沿法线调支持力 N", "normal", solveTestO, 120, 9, [1.5, 12], "B"),
    ],
    metrics: (s) => [["绳张力 T", s.tension, "N"], ["支持力 N", s.normal, "N"], ["已知重力", 10, "N"]],
    hint: "先把重力投到斜面方向和法线方向。张力抵消沿面分量，支持力抵消法向分量。",
    check(s) {
      if (Math.abs(s.tension - 5) > 0.3) return retry("沿斜面方向还没有平衡。重力沿面分量为 10 sin 30°，请据此调节张力。");
      if (Math.abs(s.normal - 10 * Math.cos(rad(30))) > 0.3) return retry("沿面张力已合适。法向还需抵消重力压向斜面的分量 10 cos 30°，请调整支持力。");
      return pass("张力约 5 N，支持力约 8.66 N，分别抵消重力沿斜面和垂直斜面的分量。木块可以保持静止。");
    },
  },
};

export const vectorTopics = { concurrent, parallelogram, split, multiple, vector, state, zero, solve };

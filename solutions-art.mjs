// Original answer diagrams. The coordinates are independent of the textbook PDF.
const ink = "#243c36",
  green = "#087363",
  rust = "#ad4127",
  blue = "#285d92";
const grey = "#64756f",
  pale = "#dfebe5",
  sand = "#f0daa9",
  paper = "#fffdf7";
const W = 500,
  rad = (d) => (d * Math.PI) / 180;

function brush(ctx) {
  function line(x1, y1, x2, y2, color = ink, weight = 2, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dashed ? [5, 5] : []);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }
  function polygon(points, fill, stroke = ink, weight = 1.5) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }
  function arrow(x1, y1, x2, y2, color = green) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const point = (offset) => [
      x2 - 10 * Math.cos(a + offset),
      y2 - 10 * Math.sin(a + offset),
    ];
    line(x1, y1, x2, y2, color, 2.8);
    polygon([[x2, y2], point(0.42), point(-0.42)], color, null);
  }
  function dot(x, y, r = 4, color = ink) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function label(x, y, value, color = ink, size = 17, align = "left") {
    ctx.font =
      "500 " +
      size +
      'px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  function block(x, y, width, height, color = sand) {
    polygon(
      [
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height],
      ],
      color,
    );
  }
  return { ctx, line, polygon, arrow, dot, label, block };
}

function threeScales(p) {
  const parts = [
    ["火箭重心", "重力", "每格 5 000 N", 4, "20 000 N", 93],
    ["车的受推处", "推力", "每格 50 N", 5, "250 N", 242],
    ["绳的下端", "拉力", "每格 0.1 N", 5, "0.5 N", 398],
  ];
  parts.forEach(([object, force, scale, count, value, x], i) => {
    p.label(x, 23, object, ink, 18, "center");
    const vertical = i !== 1,
      dx = vertical ? 0 : 1,
      dy = vertical ? 1 : 0;
    const ox = vertical ? x : x - 48,
      oy = vertical ? 63 : 110;
    const endX = ox + count * 20 * dx,
      endY = oy + count * 20 * dy;
    p.arrow(ox, oy, endX, endY, rust);
    p.dot(ox, oy, 3.5);
    for (let j = 1; j < count; j++) {
      const px = ox + 20 * j * dx,
        py = oy + 20 * j * dy;
      p.line(px - 4 * dy, py - 4 * dx, px + 4 * dy, py + 4 * dx, rust, 1);
    }
    p.label(x, 188, force + " " + value, rust, 16, "center");
    p.line(x - 10, 211, x + 10, 211);
    p.line(x - 10, 207, x - 10, 215);
    p.line(x + 10, 207, x + 10, 215);
    p.label(x, 235, scale, grey, 15, "center");
  });
}

function triangleCenter(p) {
  const a = [115, 38],
    b = [48, 206],
    c = [267, 178],
    gx = (a[0] + b[0] + c[0]) / 3,
    gy = (a[1] + b[1] + c[1]) / 3;
  p.polygon([a, b, c], sand);
  for (const [point, other] of [
    [a, [b, c]],
    [b, [a, c]],
    [c, [a, b]],
  ]) {
    p.line(
      ...point,
      (other[0][0] + other[1][0]) / 2,
      (other[0][1] + other[1][1]) / 2,
      grey,
      1.5,
      true,
    );
  }
  p.dot(gx, gy, 5, rust);
  p.label(gx + 8, gy + 12, "C", rust);
  p.label(303, 64, "先画三条中线");
  p.label(303, 113, "换两个悬点");
  p.label(303, 148, "两次静止时的铅垂线");
  p.label(303, 182, "均通过标记 C");
}

function inclinedPipe(p) {
  p.line(55, 164, 435, 164, grey, 3);
  p.line(367, 129, 367, 26, grey, 2);
  p.line(340, 26, 394, 26, grey, 3);
  p.line(105, 159, 367, 126, "#8c9b95", 10);
  p.arrow(105, 159, 105, 116, blue);
  p.arrow(367, 126, 367, 83, green);
  p.arrow(236, 143, 236, 229, rust);
  p.label(64, 102, "地面支持力", blue);
  p.label(377, 87, "绳拉力", green);
  p.label(251, 215, "重力", rust);
}

function lever(p) {
  p.polygon(
    [
      [43, 81],
      [57, 57],
      [71, 81],
    ],
    pale,
  );
  p.polygon(
    [
      [240, 81],
      [254, 57],
      [268, 81],
    ],
    pale,
  );
  p.line(57, 57, 254, 57, grey, 2, true);
  p.line(57, 57, 154, 65, green, 4);
  p.line(154, 65, 254, 57, green, 4);
  p.arrow(154, 16, 154, 56, rust);
  p.label(167, 31, "轻压尺的中点", rust);
  p.line(154, 67, 154, 100, ink, 3);
  p.line(154, 96, 420, 96, grey, 1.5, true);
  p.line(154, 100, 420, 74, blue, 3);
  p.polygon(
    [
      [185, 123],
      [196, 96],
      [207, 123],
    ],
    pale,
  );
  p.dot(196, 96, 4);
  p.label(175, 145, "支点");
  p.arrow(435, 96, 435, 72, rust);
  p.label(339, 120, "长臂端上移", blue);
  p.label(76, 126, "短臂端下降", blue);
  p.label(250, 178, "虚线表示受力前的位置", grey, 15, "center");
}

function springGraph(p) {
  const x = (v) => 63 + v * 6000,
    y = (v) => 214 - v * 100;
  p.arrow(63, 214, 450, 214, ink);
  p.arrow(63, 214, 63, 35, ink);
  p.label(28, 22, "F / N");
  p.label(416, 247, "x / m");
  for (const v of [0.02, 0.04, 0.06]) {
    p.line(x(v), 210, x(v), 218);
    p.label(x(v), 229, v.toFixed(2), grey, 14, "center");
  }
  for (const f of [0.5, 1, 1.5]) {
    p.line(60, y(f), x(0.06), y(f), "#d9e4dd", 1);
    p.label(52, y(f), f.toFixed(1), grey, 14, "right");
  }
  p.label(51, 223, "0", grey, 14);
  p.line(x(0), y(0), x(0.06), y(0.06 * 25.9), green, 2.4);
  [
    [0, 0],
    [0.012, 0.3],
    [0.023, 0.6],
    [0.035, 0.9],
    [0.046, 1.2],
    [0.058, 1.5],
  ].forEach(([a, b]) => p.dot(x(a), y(b), 4, rust));
  p.label(260, 22, "红点为观测值，斜率约 26 N/m", ink, 16, "center");
}

function tippingBucket(p) {
  function bucket(ox, oy, angle, filled) {
    const cs = Math.cos(angle),
      sn = Math.sin(angle);
    const map = ([x, y]) => [ox + x * cs - y * sn, oy + x * sn + y * cs];
    const shape = [
      [-46, -45],
      [-33, 27],
      [28, 23],
      [67, -51],
      [81, -59],
    ];
    p.polygon(shape.map(map), pale, null);
    shape
      .slice(1)
      .forEach((point, i) => p.line(...map(shape[i]), ...map(point), ink, 2));
    if (filled)
      p.polygon(
        [
          [-38, -20],
          [51, -20],
          [28, 22],
          [-32, 25],
        ].map(map),
        "#a7d7dc",
        null,
      );
    p.dot(...map([-31, 14]), 9, grey);
    p.dot(ox, oy, 6, ink);
    const center = map(filled ? [14, -2] : [-24, 8]);
    p.line(center[0], center[1], center[0], oy + 62, rust, 1.5, true);
    p.dot(...center, 4, rust);
    p.polygon(
      [
        [ox - 15, oy + 57],
        [ox, oy + 3],
        [ox + 15, oy + 57],
      ],
      null,
      grey,
    );
    p.label(
      ox,
      oy + 83,
      filled ? "满桶总重心在轴右" : "空桶总重心在轴左",
      ink,
      15,
      "center",
    );
  }
  p.label(115, 23, "接水前", green, 18, "center");
  p.label(363, 23, "刚到翻转阈值后", green, 18, "center");
  bucket(112, 106, 0, false);
  bucket(364, 106, 0, true);
  p.line(67, 135, 92, 135, grey, 4);
  p.label(51, 154, "挡块", grey, 14);
  p.arrow(385, 130, 408, 146, rust);
  p.label(413, 151, "向右倒", rust, 14);
  p.label(
    250,
    220,
    "深色大圆为配重，小红点为桶和水的总重心",
    grey,
    15,
    "center",
  );
}

function scaleForces(p) {
  p.label(118, 24, "研究物体", ink, 18, "center");
  p.label(362, 24, "研究秤盘", ink, 18, "center");
  p.block(66, 90, 104, 53);
  p.line(51, 149, 185, 149, grey, 5);
  p.arrow(118, 142, 118, 58, blue);
  p.arrow(118, 114, 118, 196, rust);
  p.label(105, 53, "N", blue);
  p.label(144, 190, "G", rust);
  p.dot(118, 114, 3);
  p.block(311, 142, 110, 10, pale);
  p.arrow(364, 141, 364, 224, green);
  p.label(375, 204, "P", green);
  p.label(117, 245, "平衡：N = G", ink, 17, "center");
  p.label(364, 245, "相互作用：P = N", ink, 17, "center");
}

function stacked(p) {
  p.block(185, 79, 129, 52, pale);
  p.block(166, 131, 165, 64, sand);
  p.line(58, 197, 442, 197, grey, 3);
  p.label(249, 103, "A", ink, 19, "center");
  p.label(246, 154, "B", ink, 19, "center");
  p.arrow(197, 133, 197, 175, rust);
  p.label(79, 176, "A 对 B 的压力", rust, 15);
  p.arrow(252, 163, 252, 213, rust);
  p.label(259, 227, "B 的重力", rust, 15);
  p.arrow(288, 194, 288, 102, blue);
  p.label(324, 100, "桌面支持力", blue, 15);
  p.arrow(330, 163, 431, 163, green);
  p.label(368, 148, "牵引力", green, 15);
  p.arrow(202, 194, 101, 194, blue);
  p.label(64, 216, "桌面静摩擦力", blue, 15);
}

function twoAngles(p) {
  // A common length scale allows both constructions to be compared directly.
  [
    [57, 151, 30],
    [337, 151, 150],
  ].forEach(([x, y, deg]) => {
    const x1 = x + 111,
      y1 = y,
      x2 = x + 83.25 * Math.cos(rad(deg)),
      y2 = y - 83.25 * Math.sin(rad(deg));
    const rx = x1 + x2 - x,
      ry = y1 + y2 - y;
    p.line(x1, y1, rx, ry, grey, 1.4, true);
    p.line(x2, y2, rx, ry, grey, 1.4, true);
    p.arrow(x, y, x1, y1, blue);
    p.arrow(x, y, x2, y2, green);
    p.arrow(x, y, rx, ry, rust);
    p.dot(x, y, 3);
    p.label(x, y + 24, deg + "°", ink, 16);
  });
  p.label(35, 37, "120 N", blue);
  p.label(128, 37, "90 N", green);
  p.label(211, 37, "合力", rust);
  p.label(136, 208, "203 N，偏转约 13°", rust, 17, "center");
  p.label(361, 208, "62 N，偏转约 47°", rust, 17, "center");
  p.label(
    250,
    242,
    "偏转角均从 120 N 的方向向 90 N 一侧量取",
    grey,
    15,
    "center",
  );
}

function missingComponent(p) {
  const x = 244,
    y = 55,
    scale = 0.54;
  const left = x - 240 * scale,
    right = x + 240 * scale,
    down = y + 180 * scale;
  p.line(left, down, x, down, grey, 1.5, true);
  p.line(right, y, x, down, grey, 1.5, true);
  p.arrow(x, y, right, y, blue);
  p.arrow(x, y, x, down, rust);
  p.arrow(x, y, left, down, green);
  p.label(317, 32, "240 N", blue);
  p.label(254, 154, "合力 180 N", rust);
  p.label(62, 178, "300 N", green);
  p.line(x, y, left, y, grey, 1.5, true);
  p.label(162, 72, "36.9°", green, 15);
  p.label(250, 210, "待求分力向左下方", ink, 17, "center");
}

function slopeForce(p) {
  const o = [175, 179],
    scale = 1.66;
  const a = [
    scale * 86.60254 * Math.cos(rad(15)),
    -scale * 86.60254 * Math.sin(rad(15)),
  ];
  const b = [-scale * 50 * Math.sin(rad(15)), -scale * 50 * Math.cos(rad(15))];
  const add = (x, y) => [o[0] + x, o[1] + y],
    ex = add(...a),
    ey = add(...b),
    end = add(a[0] + b[0], a[1] + b[1]);
  p.line(48, 213, 415, 115, grey, 2);
  p.line(...ex, ...end, grey, 1.4, true);
  p.line(...ey, ...end, grey, 1.4, true);
  p.arrow(...o, ...ex, blue);
  p.arrow(...o, ...ey, green);
  p.arrow(...o, ...end, rust);
  p.dot(...o, 3);
  p.label(281, 169, "沿坡 86.6 N", blue);
  p.label(47, 85, "离开坡面 50 N", green);
  p.label(296, 57, "拉力 100 N", rust);
  p.label(204, 161, "30°", grey, 14);
}

function slopeGravity(p) {
  const x = 300,
    y = 49,
    theta = rad(29),
    g = 143;
  const dx = -g * Math.sin(theta) * Math.cos(theta),
    dy = g * Math.sin(theta) ** 2;
  p.line(
    61,
    y + (x - 61) * Math.tan(theta),
    349,
    y - (349 - x) * Math.tan(theta),
    grey,
    2,
  );
  p.line(x + dx, y + dy, x, y + g, grey, 1.4, true);
  p.line(x - dx, y + g - dy, x, y + g, grey, 1.4, true);
  p.arrow(x, y, x + dx, y + dy, green);
  p.arrow(x, y, x - dx, y + g - dy, blue);
  p.arrow(x, y, x, y + g, rust);
  p.dot(x, y, 3);
  p.label(123, 84, "下坡 G sinθ", green);
  p.label(355, 182, "入坡 G cosθ", blue);
  p.label(282, 210, "G", rust);
  p.label(314, 104, "θ", grey, 15);
}

function removedForce(p) {
  p.dot(246, 120, 5);
  p.label(256, 119, "O");
  p.line(246, 120, 145, 210, grey, 2, true);
  p.label(54, 208, "撤去的 F1", grey);
  p.arrow(246, 120, 347, 30, rust);
  p.label(350, 39, "其余四力", rust);
  p.label(346, 63, "的合力", rust);
  p.label(288, 207, "等长、反向、共线", ink, 16);
}

function ladder(p) {
  p.line(128, 21, 128, 191, grey, 4);
  p.line(95, 193, 439, 193, grey, 4);
  p.line(132, 41, 300, 188, "#a38452", 8);
  p.arrow(132, 41, 208, 41, blue);
  p.label(224, 42, "墙的支持力", blue);
  p.arrow(215, 113, 215, 177, rust);
  p.label(225, 156, "重力", rust);
  p.arrow(300, 188, 300, 124, green);
  p.label(311, 111, "地面支持力", green);
  p.arrow(300, 188, 224, 188, blue);
  p.label(215, 216, "地面静摩擦力", blue);
}

function paperExperiment(p) {
  p.line(35, 146, 463, 146, grey, 3);
  p.block(110, 86, 108, 55, sand);
  p.line(107, 143, 220, 143, green, 4);
  p.line(107, 132, 107, 143, green, 3);
  p.line(220, 132, 220, 143, green, 3);
  p.label(164, 111, "木块", ink, 17, "center");
  p.label(143, 168, "包纸的底面", green, 16, "center");
  p.line(218, 107, 261, 107, grey, 2);
  p.block(261, 95, 79, 24, pale);
  for (let j = 0; j < 9; j++)
    p.line(269 + 8 * j, 96, 269 + 8 * j, 101, grey, 1);
  p.label(302, 71, "测力计", grey, 16, "center");
  p.arrow(340, 107, 429, 107, blue);
  p.label(361, 85, "水平拉动", blue, 16);
  p.arrow(129, 142, 54, 142, rust);
  p.label(49, 161, "f", rust);
  p.label(250, 208, "匀速直线滑动时读 F，μ = F/(Mg)", ink, 17, "center");
}

function directionSector(p) {
  const x = 202,
    y = 142,
    r = 84,
    theta = rad(32);
  const end = Math.PI / 2 - theta,
    start = -Math.PI / 2;
  p.ctx.beginPath();
  p.ctx.moveTo(x, y);
  p.ctx.arc(x, y, r, start, end);
  p.ctx.closePath();
  p.ctx.fillStyle = "#d0ebe1";
  p.ctx.fill();
  p.line(x, y, x, y - 115, grey, 2, true);
  p.line(
    x,
    y,
    x + (r + 48) * Math.cos(end),
    y + (r + 48) * Math.sin(end),
    grey,
    2,
    true,
  );
  p.line(x, y, x - 67 * Math.sin(theta), y - 67 * Math.cos(theta), ink, 3);
  p.dot(x, y, 5);
  p.arrow(x, y, x + 80, y - 24, green);
  p.label(100, 79, "绳", ink);
  p.label(213, 24, "竖直向上", grey);
  p.label(295, 113, "允许方向示例", green);
  p.label(294, 214, "绳向右下的延长线", grey, 15);
  p.label(
    250,
    263,
    "着色扇区内 T > 0。竖直向上仅对应 T = 0。",
    ink,
    15,
    "center",
  );
}

const drawings = new Map([
  [
    "0/2",
    [
      threeScales,
      256,
      "火箭重心处向下四格、车受推处向右五格、细绳下端向下五格。三图下方分别标有标度。",
    ],
  ],
  [
    "0/3",
    [
      triangleCenter,
      225,
      "三角形的三条中线相交于 C，分别悬挂时通过悬点的重力作用线都经过 C。",
    ],
  ],
  [
    "0/4",
    [
      inclinedPipe,
      243,
      "倾斜钢管左端受向上的地面支持力，右端受向上的绳拉力，中点受向下的重力。",
    ],
  ],
  [
    "0/5",
    [
      lever,
      198,
      "横尺两端架起，中点下压推动杠杆短臂下降，长臂端上移，放大微小形变。",
    ],
  ],
  [
    "0/6",
    [
      springGraph,
      268,
      "弹力随伸长量近似线性增大。红色散点靠近从原点出发的拟合直线，斜率约为 26 N/m。",
    ],
  ],
  [
    "0/7",
    [
      tippingBucket,
      242,
      "接水容器绕转轴转动，左侧配重使空桶复位，水量增大使总重心越过转轴向右而倾倒。",
    ],
  ],
  [
    "2/1",
    [
      scaleForces,
      267,
      "在物体上画支持力 N 向上和重力 G 向下。在秤盘上画压力 P 向下。三者大小相等。",
    ],
  ],
  [
    "2/4",
    [
      stacked,
      256,
      "B 上有向下的重力和 A 的压力、向上的地面支持力、向右的牵引力和向左的静摩擦力。",
    ],
  ],
  [
    "3/3",
    [
      twoAngles,
      264,
      "同一标度下 120 N 与 90 N 夹角分别为 30 度和 150 度。合力分别约为 203 N 和 62 N。",
    ],
  ],
  [
    "3/4",
    [
      missingComponent,
      235,
      "向右 240 N 与向左下 300 N 合成为竖直向下的 180 N。左下分力与向左水平线成 36.9 度。",
    ],
  ],
  [
    "3/6",
    [
      slopeForce,
      234,
      "拉力与上坡方向夹角 30 度，沿坡分量向上坡，法向分量离开坡面。",
    ],
  ],
  [
    "3/7",
    [
      slopeGravity,
      234,
      "竖直向下的重力分解为沿斜面向下的 Gsinθ 和垂直压向坡面的 Gcosθ。",
    ],
  ],
  [
    "4/1",
    [
      removedForce,
      238,
      "虚线表示撤去的西南向力，另外四个力的合力沿同一直线等长地指向右上。",
    ],
  ],
  [
    "5/2",
    [
      ladder,
      239,
      "梯子重心受向下重力。靠墙上端受背离墙面的支持力。梯脚受向上支持力和指向墙的静摩擦力。",
    ],
  ],
  [
    "5/3",
    [
      paperExperiment,
      233,
      "纸包住木块底面，水平测力计向右匀速拉木块，桌面对纸的滑动摩擦力向左。",
    ],
  ],
  [
    "6/5",
    [
      directionSector,
      285,
      "张力为正时，允许的外力方向在竖直向上与细绳向右下延长线之间的扇区内。竖直向上仅对应零张力。",
    ],
  ],
]);

export function drawSolution(canvas, group, num) {
  const drawing = drawings.get(group + "/" + num);
  if (!drawing) return false;
  const [draw, height, description] = drawing;
  const density = 2;
  canvas.width = W * density;
  canvas.height = height * density;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", description);
  const ctx = canvas.getContext("2d");
  ctx.scale(density, density);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  draw(brush(ctx));
  return true;
}

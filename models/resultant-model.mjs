/* Planar quasi-static tensile springs. The ring is free; targets are not solver inputs.
 * Convex elastic energy yields vector equilibrium. All positions in metres.
 */
const finite = (v, a, b) =>
    typeof v === "number" && Number.isFinite(v) && v >= a && v <= b,
  point = (p) => p && finite(p.x, -2, 2) && finite(p.y, -2, 2);
export function validateResultantSetup(s) {
  if (
    !s ||
    (s.anchored !== undefined && typeof s.anchored !== "boolean") ||
    !point(s.anchor) ||
    !finite(s.natural, 0.01, 0.4) ||
    !finite(s.rubberK, 1, 1000) ||
    !finite(s.meterNatural, 0.01, 0.4) ||
    !finite(s.meterK, 1, 1000) ||
    !Array.isArray(s.attached) ||
    new Set(s.attached).size !== s.attached.length ||
    s.attached.some((k) => !["A", "B"].includes(k)) ||
    !s.hands ||
    !point(s.hands.A) ||
    !point(s.hands.B) ||
    (s.initial !== undefined && !point(s.initial))
  )
    throw Error("invalid resultant geometry");
  return s;
}
function spring(q, a, L, k) {
  const dx = q.x - a.x,
    dy = q.y - a.y,
    r = Math.hypot(dx, dy),
    extension = Math.max(0, r - L);
  if (!extension)
    return {
      energy: 0,
      gx: 0,
      gy: 0,
      hxx: 0,
      hxy: 0,
      hyy: 0,
      force: 0,
      vector: { x: 0, y: 0 },
    };
  const ux = dx / r,
    uy = dy / r,
    F = k * extension,
    f = k * (1 - L / r),
    radial = (k * L) / r;
  return {
    energy: (k * extension * extension) / 2,
    gx: F * ux,
    gy: F * uy,
    hxx: f + radial * ux * ux,
    hxy: radial * ux * uy,
    hyy: f + radial * uy * uy,
    force: F,
    vector: { x: -F * ux, y: -F * uy },
  };
}
function evaluate(s, q) {
  const rubber =
      s.anchored === false
        ? {
            energy: 0,
            gx: 0,
            gy: 0,
            hxx: 0,
            hxy: 0,
            hyy: 0,
            force: 0,
            vector: { x: 0, y: 0 },
          }
        : spring(q, s.anchor, s.natural, s.rubberK),
    meters = Object.fromEntries(
      ["A", "B"].map((id) => [
        id,
        s.attached.includes(id)
          ? spring(q, s.hands[id], s.meterNatural, s.meterK)
          : {
              energy: 0,
              gx: 0,
              gy: 0,
              hxx: 0,
              hxy: 0,
              hyy: 0,
              force: 0,
              vector: { x: 0, y: 0 },
            },
      ]),
    );
  const terms = [rubber, ...Object.values(meters)],
    sum = (key) => terms.reduce((v, t) => v + t[key], 0);
  return {
    rubber,
    meters,
    energy: sum("energy"),
    gx: sum("gx"),
    gy: sum("gy"),
    hxx: sum("hxx"),
    hxy: sum("hxy"),
    hyy: sum("hyy"),
  };
}
export function resultantAt(s, q) {
  validateResultantSetup(s);
  if (!point(q)) throw Error("invalid resultant observation point");
  const v = evaluate(s, q);
  return {
    point: { ...q },
    energy: v.energy,
    residual: Math.hypot(v.gx, v.gy),
    rubber: {
      force: v.rubber.force,
      vector: v.rubber.vector,
      length: Math.hypot(q.x - s.anchor.x, q.y - s.anchor.y),
    },
    meters: Object.fromEntries(
      Object.entries(v.meters).map(([id, m]) => {
        const dx = s.hands[id].x - q.x,
          dy = s.hands[id].y - q.y;
        return [
          id,
          {
            force: m.force,
            vector: m.vector,
            angle:
              m.force > 0
                ? ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360
                : null,
            length: Math.hypot(dx, dy),
          },
        ];
      }),
    ),
  };
}
export function solveResultant(s) {
  validateResultantSetup(s);
  let q = s.attached.length
      ? { ...(s.initial || { x: s.anchor.x, y: s.anchor.y + s.natural }) }
      : { x: s.anchor.x, y: s.anchor.y + s.natural },
    v = evaluate(s, q),
    iterations = 0;
  for (; iterations < 120 && Math.hypot(v.gx, v.gy) > 1e-10; iterations++) {
    const det = v.hxx * v.hyy - v.hxy * v.hxy,
      L = s.rubberK + s.attached.length * s.meterK;
    let dx, dy;
    if (det > 1e-18) {
      dx = -(v.hyy * v.gx - v.hxy * v.gy) / det;
      dy = -(-v.hxy * v.gx + v.hxx * v.gy) / det;
    } else {
      dx = -v.gx / L;
      dy = -v.gy / L;
    }
    const slope = v.gx * dx + v.gy * dy;
    let alpha = 1,
      accepted = false;
    for (let j = 0; j < 45; j++) {
      const candidate = { x: q.x + alpha * dx, y: q.y + alpha * dy },
        next = evaluate(s, candidate);
      if (
        next.energy <= v.energy + 1e-4 * alpha * slope ||
        (next.energy <= v.energy + 1e-14 &&
          Math.hypot(next.gx, next.gy) < Math.hypot(v.gx, v.gy))
      ) {
        q = candidate;
        v = next;
        accepted = true;
        break;
      }
      alpha /= 2;
    }
    if (!accepted) break;
  }
  const residual = Math.hypot(v.gx, v.gy);
  if (residual > 1e-8) throw Error("resultant equilibrium did not converge");
  return {
    point: q,
    energy: v.energy,
    residual,
    iterations,
    rubber: {
      force: v.rubber.force,
      vector: v.rubber.vector,
      length: Math.hypot(q.x - s.anchor.x, q.y - s.anchor.y),
    },
    meters: Object.fromEntries(
      Object.entries(v.meters).map(([id, m]) => {
        const dx = s.hands[id].x - q.x,
          dy = s.hands[id].y - q.y;
        return [
          id,
          {
            force: m.force,
            vector: m.vector,
            angle:
              m.force > 0
                ? ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360
                : null,
            length: Math.hypot(dx, dy),
          },
        ];
      }),
    ),
  };
}

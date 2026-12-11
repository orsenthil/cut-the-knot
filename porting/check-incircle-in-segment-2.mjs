#!/usr/bin/env node
"use strict";

/*
 * Logic test for incircle-in-segment-2/incircle-in-segment-2-core.js.
 *
 *   node porting/check-incircle-in-segment-2.mjs
 *
 * The applet IncircleInSegment2 has no cut-the-knot page: the site's sitemap
 * lists IncircleInSegment and IncircleInSegment1 but not 2, and the Wayback
 * Machine never archived one. So there are no page claims to check; instead
 * this test checks the statements the port's maths section makes:
 *
 *   (1) the inversion centred at M with radius sqrt(|MC|*|ML3|) swaps C and
 *       L3 and sends the big circle to a line through C, perpendicular to OM;
 *   (2) the green circle touches the big circle at L3 and the line at C;
 *   (3) it is orthogonal to the inversion circle, so it is its own inverse;
 *   (4) the second inversion (centre L5) sends the big circle to another line
 *       and the green circle to another circle, tangent to it.
 *
 * All of them are checked on a dense grid of M and C positions, and the whole
 * construction is transcribed a second time from the bytecode (IntersectX/Y,
 * Perp, InvertCinC and the two Draw methods) and compared with the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("incircle-in-segment-2/incircle-in-segment-2-core.js", "IncircleInSegment2Core");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const distToLine = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.hypot(dx, dy);
};
const unit = (p) => {
  const n = Math.hypot(p.x, p.y) || 1;
  return P(p.x / n, p.y / n);
};

/* ---------------------- a second transcription, straight from the bytecode */

const R = 100;
const O = P(180, 150);

/** IncircleInSegment2Canvas.init(): M on the circle, C at half a radius. */
function appletInit(angle) {
  return {
    O, R,
    M: P(O.x, O.y + R),
    C: P(O.x + R / 2 * Math.cos(angle), O.y - R / 2 * Math.sin(angle)),
  };
}

/** GeoSDoub.Intersect(DoubLine, DoubCircle) -> IntersectX or IntersectY. */
function appletCircleLine(circle, m1, m2) {
  if (Math.abs(m1.y - m2.y) > 1) return appletIntersectX(circle, m1, m2);
  if (Math.abs(m1.x - m2.x) > 1) return appletIntersectY(circle, m1, m2);
  return null;
}

/** GeoSDoub.IntersectX: solve x = s*y + t (the + root first). */
function appletIntersectX(c, m1, m2) {
  const s = (m1.x - m2.x) / (m1.y - m2.y);
  const t = m2.x - s * m2.y;
  const a = s * s + 1;
  const lin = s * (t - c.x) - c.y;
  const con = (t - c.x) * (t - c.x) + c.y * c.y - c.R * c.R;
  const disc = lin * lin - a * con;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y0 = (-lin + root) / a, y1 = (-lin - root) / a;
  return [P(s * y0 + t, y0), P(s * y1 + t, y1)];
}

/** GeoSDoub.IntersectY: solve y = s*x + t (the - root first). */
function appletIntersectY(c, m1, m2) {
  const s = (m1.y - m2.y) / (m1.x - m2.x);
  const t = m2.y - s * m2.x;
  const a = s * s + 1;
  const lin = s * (t - c.y) - c.x;
  const con = (t - c.y) * (t - c.y) + c.x * c.x - c.R * c.R;
  const disc = lin * lin - a * con;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x0 = (-lin - root) / a, x1 = (-lin + root) / a;
  return [P(x0, s * x0 + t), P(x1, s * x1 + t)];
}

/** GeoSDoub.Intersect(a,b,c,d): line-line, a NaN pair when |det| < 1. */
function appletLineIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/** IncircleInSegment2Canvas.Perp(p, line). */
function appletPerp(p, m1, m2) {
  return P(p.x + (m1.y - m2.y), p.y - (m1.x - m2.x));
}

/** Inversion.Invert(DoubCircle, DoubPoint): centre + k*(p - centre). */
function appletInvertPoint(invCenter, invR, p) {
  const d = dist(invCenter, p);
  const k = invR * invR / d / d;
  return P(invCenter.x + k * (p.x - invCenter.x), invCenter.y + k * (p.y - invCenter.y));
}

/** InvLine.InvertCinC(DoubCircle, false) for a circle not through the centre. */
function appletInvertCircle(invCenter, invR, c, r) {
  const d2 = (c.x - invCenter.x) ** 2 + (c.y - invCenter.y) ** 2;
  const k = invR * invR / (d2 - r * r);
  return { center: P(invCenter.x + (c.x - invCenter.x) * k,
    invCenter.y + (c.y - invCenter.y) * k), radius: Math.abs(k) * r };
}

/** Draw() and DrawInversions(), the whole figure, with no reference to the core. */
function appletPicture(state) {
  const { O, R, M } = state;
  const Cc = state.C;
  const pts = appletCircleLine({ ...O, R }, M, Cc);
  if (!pts) return null;
  const L3 = dist(M, pts[0]) < 0.1 ? pts[1] : pts[0];
  const d = Math.sqrt(dist(M, Cc) * dist(M, L3));
  const foot = P(M.x + (O.x - M.x) * d * d / (2 * R * R), M.y + (O.y - M.y) * d * d / (2 * R * R));
  const lineQ = P(foot.x + -(O.y - M.y), foot.y + (O.x - M.x));
  const center = appletLineIntersect(O, L3, Cc, appletPerp(Cc, foot, lineQ));
  if (!Number.isFinite(center.x)) return null;
  const moving = { center, radius: dist(center, Cc) };

  // DrawInversions(): the horizontal through C, its left end L5, inversion.
  const horiz = appletCircleLine({ ...O, R }, P(0, Cc.y), P(400, Cc.y));
  if (!horiz) return null;
  const L5 = horiz[0].x < horiz[1].x ? horiz[0] : horiz[1];
  const invR = dist(L5, M);
  // The big circle passes through L5: the bytecode inverts its antipode and
  // draws the tangent there.
  const P2 = P(2 * O.x - L5.x, 2 * O.y - L5.y);
  const Pinv = appletInvertPoint(L5, invR, P2);
  const imgLine = { p: Pinv, q: P(Pinv.x - (O.y - L5.y), Pinv.y + (O.x - L5.x)) };
  const imgCircle = appletInvertCircle(L5, invR, moving.center, moving.radius);
  const L12 = appletLineIntersect(imgLine.p, imgLine.q, P(0, Cc.y), P(1, Cc.y));
  return { O, R, M, C: Cc, L3, d, foot, lineQ, center, moving, L5, invR, imgLine, imgCircle, L12,
    hintCircle: { center: M, radius: dist(M, L5) } };
}

/* ---------------------------------------------- 1. the starting position */

{
  const s = C.start({});
  const h = C.handles(s);
  equal("the board is 360x300 with radius min/3", [s.m, C.VIEW, C.RADIUS],
    [P(180, 250), { width: 360, height: 300 }, 100]);
  check("C starts at half the radius from O, as init() puts it",
    close(dist(h.C, h.O), 50, 1e-12));
  check("the fixed start angle is in the applet's (rng+3)*PI/4 range",
    C.DEFAULT_ANGLE >= 3 * Math.PI / 4 && C.DEFAULT_ANGLE <= 7 * Math.PI / 4);
  check("Hint starts unchecked, as in the applet's checkbox", s.hint === false);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a fresh diagram is not marked explored", s.explored === false);
}

/* ------------------------- 2. the construction and its claims on one view */

{
  const g = C.geometry(C.start({}));
  check("the construction exists on the first view", !g.degenerate && g.moving.radius > 0);
  check("claim (1): C is the inverse of L3, |MC|*|ML3| = d^2",
    close(dist(g.M, g.C) * dist(g.M, g.L3), g.d * g.d, 1e-9));
  check("claim (1): C lies on the inverted line", distToLine(g.C, g.line.p, g.line.q) < 1e-9);
  check("claim (1): the inverted line is perpendicular to OM",
    close((g.line.q.x - g.line.p.x) * (g.O.x - g.M.x) + (g.line.q.y - g.line.p.y) * (g.O.y - g.M.y), 0, 1e-9));
  check("claim (1): the line is d^2/(2R) from M",
    close(distToLine(g.M, g.line.p, g.line.q), g.d * g.d / (2 * C.RADIUS), 1e-9));
  check("claim (2): the green circle touches the big circle at L3", (() => {
    const t = 1e-8 * C.RADIUS;
    return close(dist(g.O, g.moving.center) + g.moving.radius, C.RADIUS, t)
      && close(dist(g.L3, g.moving.center), g.moving.radius, t);
  })());
  check("claim (2): it touches the line at C", (() => {
    const t = 1e-8 * C.RADIUS;
    return close(distToLine(g.moving.center, g.line.p, g.line.q), g.moving.radius, t)
      && close(dist(g.C, g.moving.center), g.moving.radius, t);
  })());
  check("claim (3): it is orthogonal to the inversion circle",
    close(dist(g.M, g.moving.center) ** 2, g.d * g.d + g.moving.radius ** 2, 1e-8 * g.d * g.d));
  check("claim (4): the second inverted line goes through the image of L3", (() => {
    const img = appletInvertPoint(g.L5, g.invR, g.L3);
    return distToLine(img, g.imgLine.p, P(g.imgLine.p.x + g.imgLine.dir.x, g.imgLine.p.y + g.imgLine.dir.y)) < 1e-9;
  })());
}

/* --------------------------------------------- 3. moves, options and guards */

{
  const s = C.start({});
  const outside = C.move(s, { type: "point", name: "C", x: 1000, y: 150 });
  check("dragging C outside pulls it back onto the circle",
    close(dist(C.handles(outside).C, C.handles(s).O), 100, 1e-9));
  check("dragging M is free on the board but stays inside it",
    (() => {
      const q = C.move(s, { type: "point", name: "M", x: 5000, y: -20 });
      return q.m.x === C.VIEW.width - 12 && q.m.y === 12;
    })());
  check("a drag marks the diagram explored without changing the old state",
    outside.explored && !s.explored && outside !== s);
  check("the Hint checkbox toggles and does not explore",
    C.move(s, { type: "hint" }).hint && !C.move(s, { type: "hint" }).explored);
  check("Reset restores the starting picture but keeps Hint", (() => {
    const q = C.move(C.move(s, { type: "hint" }), { type: "reset" });
    return q.hint && closePoint(q.m, s.m, 0) && closePoint(q.c, s.c, 0) && !q.explored;
  })());
  check("New diagram follows the applet's random angle range", (() => {
    const q = C.move(s, { type: "new", rng: rng(9) });
    const h = C.handles(q);
    return close(dist(h.C, h.O), 50, 1e-12) && q.explored
      && Math.atan2(-(h.C.y - h.O.y), h.C.x - h.O.x) >= 3 * Math.PI / 4 - 1e-12;
  })());
  check("unknown and non-finite moves are ignored",
    C.move(s, { type: "nope" }) === s
      && C.move(s, { type: "point", name: "C", x: NaN, y: 0 }) === s
      && C.move(s, { type: "nudge", name: "M", dx: Infinity }) === s);
  check("legal moves cover both handles, the option and the two buttons",
    C.legalMoves(s).length === 7);
  check("the saved position is plain board data", (() => {
    const pos = C.position(C.move(s, { type: "hint" }));
    return pos.hint && pos.M && pos.C && pos.L3 && pos.moving && !pos.explored;
  })());
  check("describe() speaks in words and reports the hint", (() => {
    const text = C.describe(C.move(s, { type: "hint" }));
    return /green circle/.test(text) && /[Hh]int/.test(text);
  })());
}

/* ---------- 4. the claims on a dense grid of M and C positions ----------- */

{
  const rand = rng(20261210);
  let tested = 0, failures = 0;
  let worstSwap = 0, worstOrth = 0, worstTangent = 0, worstLine = 0;
  let worstL5 = 0, worstHint = 0;
  for (let mi = 0; mi < 24; mi++) {
    // M on the big circle, all the way round (the applet starts at the bottom).
    const mAng = (mi / 24) * 2 * Math.PI;
    const m = P(O.x + C.RADIUS * Math.cos(mAng), O.y + C.RADIUS * Math.sin(mAng));
    for (let ci = 0; ci < 12; ci++) {
      const cAng = rand() * 2 * Math.PI, cr = C.RADIUS * (0.1 + 0.85 * rand());
      const s = C.move(C.move(C.start({}), { type: "point", name: "M", x: m.x, y: m.y }),
        { type: "point", name: "C", x: O.x + cr * Math.cos(cAng), y: O.y + cr * Math.sin(cAng) });
      const g = C.geometry(s);
      if (g.degenerate) { failures++; continue; }
      tested++;
      const scale = Math.max(1, C.RADIUS);
      // (1) swap: inverting C gives L3.
      const swapped = appletInvertPoint(g.M, g.d, g.C);
      worstSwap = Math.max(worstSwap, dist(swapped, g.L3) / scale);
      // (1) C on the line, line perpendicular to OM.
      if (distToLine(g.C, g.line.p, g.line.q) > 1e-7 * scale) failures++;
      // (2) tangency at L3.
      worstTangent = Math.max(worstTangent,
        Math.max(Math.abs(dist(g.O, g.moving.center) + g.moving.radius - C.RADIUS),
          Math.abs(dist(g.L3, g.moving.center) - g.moving.radius)) / scale);
      // (3) orthogonality.
      worstOrth = Math.max(worstOrth,
        Math.abs(dist(g.M, g.moving.center) ** 2 - g.d * g.d - g.moving.radius ** 2) / (g.d * g.d));
      // (4) the image circle is tangent to the image line.
      if (g.imgCircle) {
        const lineQ = P(g.imgLine.p.x + g.imgLine.dir.x, g.imgLine.p.y + g.imgLine.dir.y);
        worstLine = Math.max(worstLine,
          Math.abs(distToLine(g.imgCircle.center, g.imgLine.p, lineQ) - g.imgCircle.radius)
            / Math.max(scale, g.imgCircle.radius));
      }
      if (g.L12 && (!close(g.L12.y, g.C.y, 1e-9))) failures++;
      // L5 is on the big circle and the horizontal through C.
      worstL5 = Math.max(worstL5, Math.abs(dist(g.L5, g.O) - C.RADIUS), Math.abs(g.L5.y - g.C.y));
      // The hint circle is the inversion circle centred at M.
      worstHint = Math.max(worstHint, Math.abs(dist(g.M, g.L5) - g.hintCircle.radius));
    }
  }
  check(`the claims hold on ${tested} grid configurations`, tested > 250 && failures === 0, `${failures} failures`);
  check("C is L3's inverse to machine precision", worstSwap < 1e-9, `worst ${worstSwap}`);
  check("the green circle touches both to machine precision", worstTangent < 1e-9, `worst ${worstTangent}`);
  check("it is orthogonal to the inversion circle", worstOrth < 1e-9, `worst ${worstOrth}`);
  check("the second-inversion images are tangent", worstLine < 1e-9, `worst ${worstLine}`);
  check("L5 is the left end of the horizontal chord through C", worstL5 < 1e-9, `worst ${worstL5}`);
  check("the hint circle is centred at M through L5", worstHint < 1e-12, `worst ${worstHint}`);
  // The maths section's tip: M at the bottom makes the green circle touch
  // the horizontal through C as well.
  let worstBottom = 0, bottomCases = 0;
  for (let k = 0; k < 60; k++) {
    const a = rand() * 2 * Math.PI, rr = C.RADIUS * (0.15 + 0.8 * rand());
    const s = C.move(C.move(C.start({}), { type: "point", name: "M", x: 180, y: 250 }),
      { type: "point", name: "C", x: O.x + rr * Math.cos(a), y: O.y + rr * Math.sin(a) });
    const g = C.geometry(s);
    if (g.degenerate) continue;
    bottomCases++;
    worstBottom = Math.max(worstBottom,
      Math.abs(distToLine(g.moving.center, { x: 0, y: g.C.y }, { x: 1, y: g.C.y }) - g.moving.radius));
  }
  check(`with M at the bottom the green circle touches the horizontal through C (${bottomCases} cases)`,
    bottomCases > 50 && worstBottom < 1e-9, `worst ${worstBottom}`);
}

/* ------------------- 5. compare with the applet's second transcription */

{
  const rand = rng(2718);
  let compared = 0, mismatches = 0;
  const compare = (label, state) => {
    // Use the core's own state for M and C, so AdjustC is applied exactly once.
    const s = C.move(C.move(C.start({}), { type: "point", name: "M", x: state.M.x, y: state.M.y }),
      { type: "point", name: "C", x: state.C.x, y: state.C.y });
    const g = C.geometry(s);
    const ap = appletPicture({ ...state, M: g.M, C: g.C });
    if (!ap || g.degenerate) return;
    compared++;
    const tol = 1e-6 * Math.max(1, C.RADIUS);
    const bad = () => {
      mismatches++;
      check(`${label}: the core matches the bytecode`, false,
        `core ${JSON.stringify({ L3: g.L3, d: g.d, center: g.moving.center, r: g.moving.radius })} ` +
        `applet ${JSON.stringify({ L3: ap.L3, d: ap.d, center: ap.moving.center, r: ap.moving.radius })}`);
    };
    if (!closePoint(g.L3, ap.L3, tol) || !close(g.d, ap.d, tol)
      || !closePoint(g.moving.center, ap.moving.center, tol)
      || !close(g.moving.radius, ap.moving.radius, tol)
      || !closePoint(g.foot, ap.foot, tol)) bad();
    if (!closePoint(g.L5, ap.L5, tol) || !close(g.invR, ap.invR, tol)
      || !closePoint(g.imgLine.p, ap.imgLine.p, tol)
      || !close(g.imgCircle.center.x, ap.imgCircle.center.x, tol)
      || !close(g.imgCircle.center.y, ap.imgCircle.center.y, tol)
      || !close(g.imgCircle.radius, ap.imgCircle.radius, tol)) bad();
    if (ap.L12 && Number.isFinite(ap.L12.x) && g.L12) {
      if (!closePoint(g.L12, ap.L12, tol)) bad();
    }
    if (!close(g.hintCircle.radius, ap.hintCircle.radius, tol)) bad();
  };

  // M on the circle at every angle, C over a spread of directions and depths.
  for (let mi = 0; mi < 30; mi++) {
    const mAng = (mi / 30) * 2 * Math.PI;
    for (let k = 0; k < 5; k++) {
      const cAng = rand() * 2 * Math.PI, cr = C.RADIUS * (0.05 + 0.9 * rand());
      compare(`circle ${mi}/${k}`, { ...appletInit(0.7),
        M: P(O.x + C.RADIUS * Math.cos(mAng), O.y + C.RADIUS * Math.sin(mAng)),
        C: P(O.x + cr * Math.cos(cAng), O.y + cr * Math.sin(cAng)) });
    }
  }
  // M dragged off the circle (the applet allows it), C anywhere inside.
  for (let t = 0; t < 300; t++) {
    const M = P(12 + rand() * (C.VIEW.width - 24), 12 + rand() * (C.VIEW.height - 24));
    const cAng = rand() * 2 * Math.PI, cr = C.RADIUS * (0.05 + 0.9 * rand());
    compare(`random ${t}`, { ...appletInit(0.7), M, C: P(O.x + cr * Math.cos(cAng), O.y + cr * Math.sin(cAng)) });
  }
  // The applet's own opening picture, at a spread of initial angles.
  for (let t = 0; t < 40; t++) {
    const angle = (t / 40) * 2 * Math.PI;
    compare(`init ${t}`, appletInit(angle));
  }
  check(`core and bytecode agree on ${compared} configurations`,
    compared > 300 && mismatches === 0, `${mismatches} mismatches`);
}

/* --------------------------------------------------- 6. degenerate safety */

{
  const s = C.start({});
  const atM = C.move(s, { type: "point", name: "C", x: C.handles(s).M.x, y: C.handles(s).M.y });
  check("C dragged onto M gives a degenerate picture, not a crash",
    C.geometry(atM).degenerate === true);
  check("describe() is safe when the picture is degenerate",
    typeof C.describe(atM) === "string" && /collapsed/.test(C.describe(atM)));
  check("describe() is safe before any geometry exists", typeof C.describe({}) === "string");
  check("the core never reaches for the DOM", typeof globalThis.document === "undefined");
}

done("incircle-in-segment-2");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for product-in-ellipse/product-in-ellipse-core.js.
 *
 *   node porting/check-product-in-ellipse.mjs
 *
 * Four groups of checks:
 *  1. the applet's opening picture, all five handles, the three checkboxes,
 *     Reset, refused moves, the centre guard and the on-ellipse projection;
 *  2. the page's claims, checked over an angle lattice and thousands of random
 *     ellipses: |F1P1|*|F2P2| = |F2P2|*|F2P'| = b², the feet lie on the major
 *     circle, the two tangents are parallel, the horizontal tangent gives b²,
 *     the altitude to the diameter satisfies UF2² = F2P2*F2P', and the page's
 *     perpendicular chord has length 2b (the applet's own U is the diameter);
 *  3. an independent second transcription of the applet's TangentAt, foot,
 *     Compute and drag operations, compared with the core over thousands of
 *     random pictures and drags in both axis orientations;
 *  4. degenerate edges: zero axes, the apex tangent, a too-short chord line,
 *     toggles, Reset and a JSON round trip of the saved position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("product-in-ellipse/product-in-ellipse-core.js", "ProductInEllipseCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const near = (p, q, tol = 1e-7) => !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const nearSet = (a, b, tol = 1e-6) => a && b && a.length === b.length &&
  a.every((p) => b.some((q) => near(p, q, tol))) &&
  b.every((q) => a.some((p) => near(p, q, tol)));
const nearGeo = (a, b, tol = 1e-7) => {
  if (a.nan || b.nan) return !!a.nan === !!b.nan;
  return near(a.center, b.center, tol) && Math.abs(a.a - b.a) <= tol &&
    Math.abs(a.b - b.b) <= tol && near(a.T, b.T, tol) &&
    a.F.every((p, i) => near(p, b.F[i], tol)) &&
    a.P.every((p, i) => near(p, b.P[i], tol)) &&
    near(a.M, b.M, tol) && Math.abs(a.circle.radius - b.circle.radius) <= tol &&
    near(a.tangent.a, b.tangent.a, tol) && near(a.tangent.b, b.tangent.b, tol) &&
    Math.abs(a.product - b.product) <= tol;
};

/* ----------------------------------- second transcription, from the bytecode */

const W = 500, H = 450;

/** init(): Java's int division 500/4 and 450/8, then EllipseAt(-3PI/4). */
function appletStart() {
  const cx = W / 2, cy = H / 2;
  const halfW = Math.trunc(W / 4), halfH = Math.trunc(H / 8);
  const V = [
    { x: cx - halfW, y: cy + halfH }, { x: cx + halfW, y: cy + halfH },
    { x: cx + halfW, y: cy - halfH }, { x: cx - halfW, y: cy - halfH },
  ];
  const e = { c: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2 };
  const th = -2.356194490192345;
  return { V, e, T: { x: e.c.x + e.A * Math.cos(th), y: e.c.y + e.B * Math.sin(th) },
    names: true, hint: true, circle: true, moves: 0 };
}

/** CTKEllipse.TangentAt, read as the analytic tangent direction at a point. */
function appletTangent(e, p) {
  const u = (p.x - e.c.x) / e.A, v = (p.y - e.c.y) / e.B;
  const dir = { x: -e.A * v, y: e.B * u };
  return { a: { ...p }, b: add(p, dir) };
}

/** GeoSDoub.NearestPoint, written as a dot-product projection. */
function appletFoot(p, a, b) {
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return { ...p };
  const d = sub(b, a);
  const t = (dot(sub(p, a), d)) / dot(d, d);
  return { x: a.x + t * d.x, y: a.y + t * d.y };
}

/** Compute(), with a circle-line cut written as a closest-point calculation. */
function appletPicture(s) {
  const e = s.e;
  const A = Math.abs(e.A), B = Math.abs(e.B);
  const big = A > B ? A : B, small = A > B ? B : A;
  const f = Math.sqrt(big * big - small * small);
  if (Number.isNaN(f)) return { nan: true };
  const horizontal = A > B ? 1 : 0;
  const F = horizontal
    ? [{ x: e.c.x - f, y: e.c.y }, { x: e.c.x + f, y: e.c.y }]
    : [{ x: e.c.x, y: e.c.y - f }, { x: e.c.x, y: e.c.y + f }];
  const S = { x: 2 * e.c.x - s.T.x, y: 2 * e.c.y - s.T.y };
  const t1 = appletTangent(e, s.T), t2 = appletTangent(e, S);
  if (!t1 || !t2) return { nan: true, F, T: { ...s.T } };
  const P = [appletFoot(F[0], t1.a, t1.b), appletFoot(F[1], t1.a, t1.b),
    appletFoot(F[1], t2.a, t2.b)];
  const M = { x: (P[1].x + P[2].x) / 2, y: (P[1].y + P[2].y) / 2 };
  const R = dist(M, P[1]);
  const L = { x: F[1].x + P[0].y - P[1].y, y: F[1].y - P[0].x + P[1].x };
  // The line through F2 and L hits the circle in the two diameter ends.
  // Solve |F2 + t*u - M|² = R² for t; unlike the core this never uses the
  // applet's x/y slope split.
  const dl = sub(L, F[1]);
  const dlLen = len(dl);
  let U = null;
  if (dlLen > 1) {
    const unit = { x: dl.x / dlLen, y: dl.y / dlLen };
    const b = dot(sub(F[1], M), unit);
    const disc = b * b - (dist(F[1], M) ** 2 - R * R);
    if (disc >= -1e-9) {
      const root = Math.sqrt(Math.max(0, disc));
      U = [add(F[1], mul(unit, -b + root)), add(F[1], mul(unit, -b - root))];
    }
  }
  const d1 = dist(F[0], P[0]), d2 = dist(F[1], P[1]), dp = dist(F[1], P[2]);
  return { e, F, T: { ...s.T }, S, P, M, R, U, t1, t2, d1, d2, dp, product: d1 * d2,
    minor: small, major: big };
}

/** mouseDragged: MaintainRect mirrors the other corners about a fixed O. */
function appletCorner(V, i, p) {
  const c = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
  const out = V.map((v) => ({ ...v }));
  const dx = c.x - p.x, dy = c.y - p.y;
  if (Math.abs(p.x - W / 2) <= 10 && Math.abs(p.y - H / 2) <= 10) return null;
  const mirror = (k, sx, sy) => {
    out[k] = { x: sx > 0 ? c.x + dx : c.x - dx, y: sy > 0 ? c.y + dy : c.y - dy };
  };
  (i === 0 ? [[1, 1, -1], [2, 1, 1], [3, -1, 1]]
    : i === 1 ? [[0, 1, -1], [2, -1, 1], [3, 1, 1]]
    : i === 2 ? [[0, 1, 1], [1, -1, 1], [3, 1, -1]]
    : [[0, -1, 1], [1, 1, 1], [2, 1, -1]]).forEach(([k, sx, sy]) => mirror(k, sx, sy));
  out[i] = { ...p };
  return out;
}

/** CTKEllipse.KeepOnEllipse, via GeoSDoub.ComputeSignedAngle's law of cosines. */
function appletOnEllipse(e, p) {
  const a = e.c, b = { x: e.c.x + 200, y: e.c.y };
  const den = 2 * dist(a, p) * dist(a, b);
  if (!den) return null;
  const co = (dist(a, p) ** 2 + dist(a, b) ** 2 - dist(p, b) ** 2) / den;
  const angle = Math.acos(co);
  // FindOrientation(centre, centre+(200,0), p) is +1 exactly when p.y > O.y.
  const th = p.y > e.c.y ? angle : -angle;
  return { x: e.c.x + e.A * Math.cos(th), y: e.c.y + e.B * Math.sin(th) };
}

function appletEllipse(V) {
  return { c: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2 };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const stateWith = (A, B, theta, options) => C.start({
  center: { x: 250, y: 225 }, a: A, b: B,
  V: [
    { x: 250 - A, y: 225 + B }, { x: 250 + A, y: 225 + B },
    { x: 250 + A, y: 225 - B }, { x: 250 - A, y: 225 - B },
  ],
  T: { x: 250 + A * Math.cos(theta), y: 225 + B * Math.sin(theta) },
  ...(options || {}),
});
const appletStateWith = (A, B, theta) => {
  const V = [
    { x: 250 - A, y: 225 + B }, { x: 250 + A, y: 225 + B },
    { x: 250 + A, y: 225 - B }, { x: 250 - A, y: 225 - B },
  ];
  return { V, e: appletEllipse(V), T: { x: 250 + A * Math.cos(theta), y: 225 + B * Math.sin(theta) },
    names: true, hint: true, circle: true, moves: 0 };
};

/* ---------------------------------------------------------- 1. opening / UI */

{
  const s = C.start();
  equal("the opening rectangle uses Java's int division 500/4 and 450/8", s.V, [
    { x: 125, y: 281 }, { x: 375, y: 281 }, { x: 375, y: 169 }, { x: 125, y: 169 },
  ]);
  check("T starts on the ellipse at the applet's -3PI/4 angle",
    Math.abs(s.T.x - (250 - 125 * Math.SQRT1_2)) < 1e-12 &&
    Math.abs(s.T.y - (225 - 56 * Math.SQRT1_2)) < 1e-12);
  check("all three Show checkboxes start on (Show=1)",
    s.showNames && s.showHint && s.showCircle);
  check("a fresh picture has no result; any change counts as explored",
    C.result(s) === null && C.result(C.move(s, { type: "reset" })) === "done");
  const moves = C.legalMoves(s);
  check("five handles, three checkboxes and Reset are the legal moves",
    moves.length === 9 && C.HANDLES.every((n, i) => moves[i].name === n) &&
    moves.slice(5, 8).every((m) => m.type === "toggle") && moves[8].type === "reset");
  check("unknown moves, non-finite points and unknown names are refused",
    [C.move(s, { type: "nothing" }),
      C.move(s, { type: "point", name: "T", point: { x: NaN, y: 4 } }),
      C.move(s, { type: "corner", name: "V9", point: { x: 20, y: 20 } }),
      C.move(s, { type: "toggle", name: "size" })].every((r) => r === null));
  check("PointIsGood refuses a corner drag within 10 px of (250,225)",
    C.move(s, { type: "corner", name: "V0", point: { x: 255, y: 222 } }) === null &&
    C.move(s, { type: "corner", name: "V0", point: { x: 60, y: 420 } }) !== null);
  const dragged = C.move(s, { type: "corner", name: "V0", point: { x: 60, y: 420 } });
  const polar = Math.atan2(s.T.y - 225, s.T.x - 250);
  check("MaintainRect mirrors the corner and leaves the ellipse centre fixed",
    near(dragged.V[0], { x: 60, y: 420 }) && near(dragged.V[1], { x: 440, y: 420 }) &&
    near(dragged.V[2], { x: 440, y: 30 }) && near(dragged.V[3], { x: 60, y: 30 }) &&
    near(C.ellipseFromCorners(dragged.V).center, C.ellipseFromCorners(s.V).center) &&
    Math.abs(dragged.T.x - (250 + 190 * Math.cos(polar))) < 1e-9 &&
    Math.abs(dragged.T.y - (225 + 195 * Math.sin(polar))) < 1e-9);
  const moved = C.move(s, { type: "point", name: "T", point: { x: 375, y: 225 } });
  check("KeepOnEllipse puts a dragged T back on the oval",
    moved && Math.abs(((moved.T.x - 250) / 125) ** 2 + ((moved.T.y - 225) / 56) ** 2 - 1) < 1e-9);
}

/* ----------------------------------------------- 2. the page's claims, proved */

{
  let lattice = 0, maxProduct = 0, maxFoot = 0, maxAltitude = 0;
  for (let ai = 0; ai < 6; ai++) {
    const A = 40 + ai * 25, B = 20 + (ai % 3) * 30;
    for (let ti = 0; ti < 180; ti++) {
      const th = (ti * 2 * Math.PI) / 180;
      const g = C.compute(stateWith(A, B, th));
      if (g.nan) continue;
      if (!Number.isFinite(g.product)) continue;
      maxProduct = Math.max(maxProduct, Math.abs(g.product - B * B));
      maxFoot = Math.max(maxFoot,
        Math.abs(Math.hypot(g.P[0].x - g.center.x, g.P[0].y - g.center.y) - Math.max(A, B)),
        Math.abs(Math.hypot(g.P[1].x - g.center.x, g.P[1].y - g.center.y) - Math.max(A, B)),
        Math.abs(Math.hypot(g.P[2].x - g.center.x, g.P[2].y - g.center.y) - Math.max(A, B)));
      // The page's geometric-mean claim: UF2² = F2P2 * F2P' for the chord
      // perpendicular to the diameter; its half-length is the minor semiaxis.
      maxAltitude = Math.max(maxAltitude,
        Math.abs(dist(g.hint[0], g.F[1]) ** 2 - g.d2 * g.dp),
        Math.abs(dist(g.hint[0], g.hint[1]) - 2 * Math.min(A, B)));
      lattice++;
    }
  }
  check("the tangent product equals b² for 1080 ellipse-angle pairs",
    lattice === 1080 && maxProduct < 1e-7, `max error ${maxProduct.toExponential(2)}`);
  check("the feet of the perpendiculars lie on the major circle",
    maxFoot < 1e-7, `max radius error ${maxFoot.toExponential(2)}`);
  check("the page's altitude and 2b chord claims hold on every one",
    maxAltitude < 1e-6, `max error ${maxAltitude.toExponential(2)}`);

  // Horizontal tangents (T at the top/bottom of the ellipse) give b² directly:
  // both foci are b away from the line y = cy - B.
  let horiz = 0, horizMax = 0;
  for (const [A, B] of [[125, 56], [56, 125], [90, 90], [200, 15], [15, 200]]) {
    // A tangent parallel to the major axis: top/bottom if A>B, left/right
    // if B>A (the page assumes a horizontal major axis).
    for (const th of A >= B ? [Math.PI / 2, -Math.PI / 2] : [0, Math.PI]) {
      const g = C.compute(stateWith(A, B, th));
      horizMax = Math.max(horizMax, Math.abs(g.d1 - Math.min(A, B)),
        Math.abs(g.d2 - Math.min(A, B)), Math.abs(g.product - Math.min(A, B) ** 2));
      horiz++;
    }
  }
  check("tangents parallel to the major axis make d(F,P)=b, so the product is b²",
    horiz === 10 && horizMax < 1e-8, `max error ${horizMax.toExponential(2)}`);

  let parallel = 0, parMax = 0, symMax = 0, chordMax = 0;
  for (let i = 0; i < 1000; i++) {
    const A = rnd(20, 220), B = rnd(10, 120);
    const g = C.compute(stateWith(A, B, rnd(-Math.PI, Math.PI)));
    if (g.nan || !Number.isFinite(g.product)) continue;
    const t1 = sub(g.tangent.b, g.tangent.a);
    const t2 = sub(g.secondTangent.b, g.secondTangent.a);
    parMax = Math.max(parMax, Math.abs(cross(t1, t2)) / (len(t1) * len(t2)));
    symMax = Math.max(symMax,
      Math.abs(C.distanceToLine(g.F[0], g.secondTangent.a, g.secondTangent.b) - g.d2),
      Math.abs(g.dp - g.d1));
    // The intersecting-chords theorem for any chord of the major circle
    // through F2: its power is major² - focal² = b².
    const phi = rnd(0, Math.PI), u = { x: Math.cos(phi), y: Math.sin(phi) };
    const footM = add(g.F[1], mul(u, dot(sub(g.circle.center, g.F[1]), u)));
    const half = Math.sqrt(Math.max(0, g.circle.radius ** 2 - dist(footM, g.circle.center) ** 2));
    chordMax = Math.max(chordMax, Math.abs((half + dot(sub(g.circle.center, g.F[1]), u)) *
      (half - dot(sub(g.circle.center, g.F[1]), u)) - g.minor ** 2));
    parallel++;
  }
  check("the tangent at T and the tangent at the opposite point stay parallel",
    parallel > 950 && parMax < 1e-10, `max sine ${parMax.toExponential(2)}`);
  check("the two foci have equal distances to the two parallel tangents",
    symMax < 1e-8, `max difference ${symMax.toExponential(2)}`);
  check("the power of a focus in the major circle is b² (intersecting chords)",
    chordMax < 1e-7, `max error ${chordMax.toExponential(2)}`);
  check("the applet's own U is the diameter end P2/P', not the page's chord",
    nearSet(C.compute(stateWith(125, 56, 1)).Uapplet,
      [C.compute(stateWith(125, 56, 1)).P[1], C.compute(stateWith(125, 56, 1)).P[2]], 1e-6));
}

/* ------------------------- 3. the core against a second transcription of Java */

{
  let pictures = 0, maxPic = 0, moves = 0, maxMove = 0;
  for (let k = 0; k < 3000; k++) {
    const A = rnd(20, 220), B = rnd(10, 120);
    const th = rnd(-Math.PI, Math.PI);
    const s = stateWith(A, B, th);
    const second = appletStateWith(A, B, th);
    const g = C.compute(s), h = appletPicture(second);
    if (g.nan || h.nan) continue;
    // The two transcriptions may list the diameter ends in either order.
    const uError = !g.Uapplet || !h.U ? (!g.Uapplet && !h.U ? 0 : 1e9) : Math.max(
      Math.min(...h.U.map((q) => dist(g.Uapplet[0], q))),
      Math.min(...h.U.map((q) => dist(g.Uapplet[1], q))));
    const err = Math.max(Math.abs(g.product - h.product),
      dist(g.P[0], h.P[0]), dist(g.P[1], h.P[1]), dist(g.P[2], h.P[2]),
      dist(g.F[0], h.F[0]), dist(g.F[1], h.F[1]),
      Math.abs(g.circle.radius - h.R), uError);
    maxPic = Math.max(maxPic, err);
    pictures++;
    if (err > 1e-6) {
      check("the independent transcription agrees on every picture", false,
        `sample ${k}: A=${A} B=${B} theta=${th}; core ${JSON.stringify(g.P)} vs Java ${JSON.stringify(h.P)}; ` +
        `product ${g.product} vs ${h.product}; U ${JSON.stringify(g.Uapplet)} vs ${JSON.stringify(h.U)}; ` +
        `radius ${g.circle.radius} vs ${h.R}; error ${err}`);
      break;
    }
    const p = { x: rnd(0, W), y: rnd(0, H) };
    const name = k % 2 ? "T" : C.CORNERS[k % 4];
    const m = { type: name === "T" ? "point" : "corner", name, point: p };
    const got = C.move(s, m);
    const e = appletEllipse(second.V);
    const wantV = name === "T" ? second.V : appletCorner(second.V, C.CORNERS.indexOf(name), p);
    if (!wantV) {
      check("both transcriptions refuse a corner drag near the centre", got === null);
      continue;
    }
    const e2 = appletEllipse(wantV);
    const wantT = name === "T" ? appletOnEllipse(e, p) : appletOnEllipse(e2, second.T);
    if (!got || !near(got.T, wantT, 1e-6) || got.V.some((v, i) => !near(v, wantV[i], 1e-9))) {
      check("the independent transcription agrees on every drag", false,
        `sample ${k}, ${name} -> ${JSON.stringify(p)}; core ${JSON.stringify(got)}`);
      break;
    }
    maxMove = Math.max(maxMove, dist(got.T, wantT));
    moves++;
  }
  check("3000 pictures match a second transcription of Compute()",
    pictures === 3000 && maxPic < 1e-6, `${pictures} pictures, max error ${maxPic.toExponential(2)}`);
  check("3000 drags match MaintainRect and KeepOnEllipse",
    moves > 2900 && maxMove < 1e-6, `${moves} drags, max error ${maxMove.toExponential(2)}`);
  const opening = appletStart();
  const secondOpening = appletPicture(opening);
  const coreOpening = C.compute(C.start());
  check("the second transcription reproduces the opening foci and feet",
    nearGeo(coreOpening, {
      center: secondOpening.e.c, a: secondOpening.e.A, b: secondOpening.e.B,
      F: secondOpening.F, T: secondOpening.T, P: secondOpening.P,
      M: secondOpening.M, circle: { radius: secondOpening.R },
      tangent: secondOpening.t1, product: secondOpening.product,
    }, 1e-9));
}

/* ------------------------------------------------------------ 4. edge cases */

{
  const degenerate = stateWith(0, 56, 0.7);
  check("a zero semiaxis makes TangentAt return null, as the applet does",
    C.compute(degenerate).nan === true);
  const apex = stateWith(125, 56, 0);
  const ga = C.compute(apex);
  check("at the tangent apex the applet's chord line collapses and U is absent",
    ga.Uapplet === null && Math.abs(ga.product - 56 * 56) < 1e-8);
  const short = C.lineCircleIntersections({ x: 0, y: 0 }, { x: 0.5, y: 0.5 },
    { x: 0, y: 0 }, 10);
  check("a line shorter than 1 px in both axes has no circle intersections", short === null);
  const footOnEnd = C.foot({ x: 3, y: 4 }, { x: 3, y: 4 }, { x: 9, y: 9 });
  check("NearestPoint returns the point itself when it is on the line's first end",
    near(footOnEnd, { x: 3, y: 4 }));
  let s = C.start();
  s = C.move(s, { type: "toggle", name: "names" });
  s = C.move(s, { type: "toggle", name: "hint", value: true });
  s = C.move(s, { type: "toggle", name: "circle", value: false });
  check("the three checkboxes toggle independently and in both directions",
    !s.showNames && s.showHint && !s.showCircle && s.moves === 3);
  const reset = C.move(s, { type: "reset" });
  check("Reset restores the opening picture but keeps the checkbox states",
    near(reset.T, C.start().T) && !reset.showNames && !reset.showCircle && reset.moves === 4);
  check("the saved position is plain data, safe for JSON and the tutor",
    JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s) &&
    C.HANDLES.every((n) => near(C.handlePoint(s, n), C.handlePoint(JSON.parse(JSON.stringify(s)), n))) &&
    s.moves > 0);
  check("clampPoint keeps a dragged handle inside the 500x450 canvas",
    near(C.clampPoint({ x: -40, y: 900 }), { x: 0, y: 450 }));
  check("the focal distance and major/minor axes follow the dragged frame",
    Math.abs(C.compute(stateWith(200, 60, 1)).focal - Math.sqrt(200 * 200 - 60 * 60)) < 1e-9 &&
    C.compute(stateWith(60, 200, 1)).horizontal === false);
  const flipped = stateWith(-125, -56, 0.7);
  check("crossed-over frame corners still give the same product, by the absolutes",
    Math.abs(C.compute(flipped).product - 56 * 56) < 1e-7);
}

done("product-in-ellipse");

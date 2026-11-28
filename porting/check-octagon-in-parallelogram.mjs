#!/usr/bin/env node
"use strict";

/*
 * Logic test for octagon-in-parallelogram/octagon-in-parallelogram-core.js.
 *
 *   node porting/check-octagon-in-parallelogram.mjs
 *
 * What is checked:
 *   1. Canvas.init()'s starting parallelogram, the panel's default radio and
 *      checkbox, and every move made by mouseDragged()/UpdatePoints().
 *   2. The page's exact claims, on fixed and thousands of random
 *      parallelograms: the octagon is 1/6; the eight complementing triangles
 *      are 1/8 and 1/12 each; the inner X1X3X5X7 is 1/9; the medians are cut
 *      2:1; the even X are midpoints of the small parallelograms' diagonals.
 *   3. Bui's note: the redefined octagon in ANY convex quadrilateral is 1/6.
 *   4. A second transcription of Compute(), Midpoint(), Centroid(),
 *      Tri12/Tri8 and every drawn segment, straight from the bytecode,
 *      compared with the core over all fixed cases and 1500 random ones.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("octagon-in-parallelogram/octagon-in-parallelogram-core.js", "OctagonInParallelogramCore");

const P = (x, y) => ({ x, y });
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const closePoint = (p, q, t) => !!p && !!q && Math.abs(p.x - q.x) <= t && Math.abs(p.y - q.y) <= t;
const close = (a, b, t) => Math.abs(a - b) <= t;
const polygonArea = (pts) => Math.abs(pts.reduce((s, p, i) => {
  const q = pts[(i + 1) % pts.length];
  return s + p.x * q.y - q.x * p.y;
}, 0) / 2);
const scaleOf = (a, b, c, d) => Math.max(1,
  dist(a, b), dist(b, c), dist(c, d), dist(d, a), dist(a, c), dist(b, d));
const PAD = 12;
const clamp = (p) => P(Math.max(PAD, Math.min(500 - PAD, p.x)),
  Math.max(PAD, Math.min(400 - PAD, p.y)));

/* -------------------------------------------- applet transcription (bytecode) */

/*
 * OctagonInParallelogramCanvas.init() on the page's 500x400 drawing canvas:
 *   Center = (W/2, H/2), s = (int)(min(Center.x, Center.y) / 2.0)
 *   A = (cx-s, cy+s); B = (cx+round(1.5*s), cy+s)
 *   C = (cx+s, cy-s); D = (cx-round(1.5*s), cy-s)
 */
function appletInit(W = 500, H = 400) {
  const center = P(Math.floor(W / 2), Math.floor(H / 2));
  const s = Math.floor(Math.min(center.x, center.y) / 2);
  const t = Math.round(1.5 * s);
  return {
    A: P(center.x - s, center.y + s),
    B: P(center.x + t, center.y + s),
    C: P(center.x + s, center.y - s),
    D: P(center.x - t, center.y - s),
    center, s,
  };
}

/* Canvas.mouseDragged()/UpdatePoints(), plus the clamp the SVG handles use so
 * a keyboard drag cannot push the reflected corner off the board. */
function appletDrag(state, name, at) {
  const q = clamp(P(at.x, at.y));
  const mirror = P(2 * 250 - q.x, 2 * 200 - q.y);
  const next = Object.assign({}, state, {
    A: P(state.A.x, state.A.y), B: P(state.B.x, state.B.y),
    C: P(state.C.x, state.C.y), D: P(state.D.x, state.D.y),
    explored: true,
  });
  if (name === "A") {
    next.A = q; next.C = mirror;
    next.B.y = q.y; next.D.y = mirror.y;
  } else if (name === "B") {
    next.B = q; next.D = mirror;
    next.A.y = q.y; next.C.y = mirror.y;
  } else if (name === "C") {
    next.C = q; next.A = mirror;
    next.D.y = q.y; next.B.y = mirror.y;
  } else if (name === "D") {
    next.D = q; next.B = mirror;
    next.C.y = q.y; next.A.y = mirror.y;
  }
  return next;
}

/*
 * Canvas.Midpoint(target,p,q) and Centroid(target,p,q,r) write into their
 * first argument.  Compute() fills M,N,P,Q,O and X[0..7] in that order;
 * Tri12/Tri8 are wired up in the constructor.
 */
function appletMidpointInto(target, p, q) {
  target.x = (p.x + q.x) / 2.0;
  target.y = (p.y + q.y) / 2.0;
  return target;
}
function appletCentroidInto(target, p, q, r) {
  target.x = (p.x + q.x + r.x) / 3.0;
  target.y = (p.y + q.y + r.y) / 3.0;
  return target;
}
function appletCompute(a, b, c, d) {
  const fresh = () => P(0, 0);
  const M = fresh(), N = fresh(), Pm = fresh(), Q = fresh(), O = fresh();
  appletMidpointInto(M, a, b);
  appletMidpointInto(N, b, c);
  appletMidpointInto(Pm, c, d);
  appletMidpointInto(Q, d, a);
  appletMidpointInto(O, a, c);
  const X = Array.from({ length: 8 }, fresh);
  appletCentroidInto(X[0], a, b, d);
  appletCentroidInto(X[2], b, c, a);
  appletCentroidInto(X[4], c, d, b);
  appletCentroidInto(X[6], d, a, c);
  appletMidpointInto(X[1], a, N);
  appletMidpointInto(X[3], b, Pm);
  appletMidpointInto(X[5], c, Q);
  appletMidpointInto(X[7], d, M);
  const tri12 = [[X[0], M, b], [X[2], N, c], [X[4], Pm, d], [X[6], Q, a]];
  const tri8 = [[X[1], b, N], [X[3], c, Pm], [X[5], d, Q], [X[7], a, M]];
  const lines = [
    [a, b], [b, c], [c, d], [d, a],
    [a, N], [a, Pm], [b, Pm], [b, Q],
    [c, Q], [c, M], [d, M], [d, N],
  ];
  const inner = {
    quad: [X[0], X[2], X[4], X[6]],
    triangles: [[X[0], X[1], X[2]], [X[2], X[3], X[4]],
      [X[4], X[5], X[6]], [X[6], X[7], X[0]]],
    diagonals: [[X[0], X[4]], [X[2], X[6]]],
  };
  return { M, N, P: Pm, Q, O, X, tri12, tri8, lines, inner };
}

/* A third, page-shaped derivation of every claim, not using the core at all. */
function pageClaim(a, b, c, d) {
  const M = mid(a, b), N = mid(b, c), P = mid(c, d), Q = mid(d, a);
  const X = [
    P3((a.x + b.x + d.x) / 3, (a.y + b.y + d.y) / 3),
    mid(a, N),
    P3((b.x + c.x + a.x) / 3, (b.y + c.y + a.y) / 3),
    mid(b, P),
    P3((c.x + d.x + b.x) / 3, (c.y + d.y + b.y) / 3),
    mid(c, Q),
    P3((d.x + a.x + c.x) / 3, (d.y + a.y + c.y) / 3),
    mid(d, M),
  ];
  const outer = polygonArea([a, b, c, d]);
  const t = 1e-8 * Math.max(outer, scaleOf(a, b, c, d) ** 2);
  const tri8 = [[X[1], b, N], [X[3], c, P], [X[5], d, Q], [X[7], a, M]];
  const tri12 = [[X[0], M, b], [X[2], N, c], [X[4], P, d], [X[6], Q, a]];
  const inner = polygonArea([X[0], X[2], X[4], X[6]]);
  const rows = [
    [d, X[0], M], [a, X[2], N], [b, X[4], P], [c, X[6], Q],
  ];
  const medians = rows.map(([v, x, m]) => close(dist(v, x) / dist(x, m), 2, 1e-8));
  const evenXs = [
    closePoint(X[1], mid(a, N), t) && closePoint(X[1], mid(b, Q), t),
    closePoint(X[3], mid(b, P), t) && closePoint(X[3], mid(c, M), t),
    closePoint(X[5], mid(c, Q), t) && closePoint(X[5], mid(d, N), t),
    closePoint(X[7], mid(d, M), t) && closePoint(X[7], mid(a, P), t),
  ].every(Boolean);
  return {
    ratio: close(polygonArea(X) / outer, 1 / 6, 1e-8),
    eighth: tri8.every((tri) => close(polygonArea(tri), outer / 8, t)),
    twelfth: tri12.every((tri) => close(polygonArea(tri), outer / 12, t)),
    ninth: close(inner, outer / 9, t),
    medians: medians.every(Boolean),
    evenXs,
    centre: closePoint(mid(a, c), mid(b, d), t),
  };
}
const P3 = (x, y) => P(x, y);

/* --------------------------------------------------------- 1. start and moves */

{
  const init = appletInit();
  const s = C.start({});
  equal("the applet's start A", s.A, init.A);
  equal("the applet's start B", s.B, init.B);
  equal("the applet's start C", s.C, init.C);
  equal("the applet's start D", s.D, init.D);
  check("the start is a genuine parallelogram", closePoint(mid(s.A, s.C), mid(s.B, s.D), 1e-12));
  check("the panel's 0 radio is selected at the start", s.options.mode === 0);
  check("the names checkbox is off at the start", s.options.showNames === false);
  check("a fresh diagram is not explored", !s.explored);
  check("an illustration has no result", C.result(s) === null);

  const o = C.start({ mode: 2, showNames: true });
  check("start honours mode 2 and the names checkbox", o.options.mode === 2 && o.options.showNames);
  check("an invalid mode falls back to 0", C.start({ mode: 9 }).options.mode === 0);
  check("reset restores the corners but keeps the options",
    closePoint(C.reset(o).A, init.A, 0) && C.reset(o).options.mode === 2 && C.reset(o).explored === false);
  check("reset keeps explored when it was set", C.reset(C.move(o, "A", P(200, 300))).explored);
  check("an unknown corner is ignored", C.move(s, "Z", P(30, 30)) === s);
  check("a non-finite corner is ignored", C.move(s, "A", P(NaN, 30)) === s);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);
  check("an invalid mode is ignored", C.setOption(s, "mode", 7) === s);
  check("a non-boolean names value is ignored", C.setOption(s, "showNames", "yes") === s);
  check("setting an option marks the diagram explored", C.setOption(s, "mode", 1).explored);
}

/* Every reachable grid position of each corner, against the applet's own
 * drag code: 4 corners x 9 x 9 positions = 324 exact comparisons. */
{
  const s = C.start({});
  for (const name of ["A", "B", "C", "D"]) {
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        const at = P(10 + i * 60, 10 + j * 48);
        equal(`drag ${name} to (${at.x},${at.y})`,
          C.move(s, name, at), appletDrag(s, name, at));
      }
    }
  }
}

/* ------------------------------------------------ 2. the page's exact claims */

const square = [P(100, 100), P(400, 100), P(400, 300), P(100, 300)];
const rectangle = [P(40, 30), P(460, 30), P(460, 370), P(40, 370)];
const slanted = [P(180, 330), P(440, 250), P(320, 70), P(60, 150)];
const thin = [P(120, 198), P(380, 198), P(360, 202), P(100, 202)];
const mirrored = [P(350, 100), P(100, 100), P(150, 300), P(400, 300)];
const startQ = [C.start().A, C.start().B, C.start().C, C.start().D];
const fixed = [
  ["the applet's start", startQ], ["a square", square], ["a wide rectangle", rectangle],
  ["a slanted parallelogram", slanted], ["a very thin one", thin],
  ["a reflected one", mirrored],
];

function checkClaims(label, q) {
  const g = C.compute(...q);
  const claim = pageClaim(...q);
  check(`${label}: the core builds a construction`, !!g);
  if (!g) return;
  check(`${label}: the octagon is 1/6 of the parallelogram`,
    g.claims.octagonOneSixth && claim.ratio, `ratio ${g.ratio}`);
  check(`${label}: the four 1/8 triangles`, g.claims.eighthTriangles && claim.eighth);
  check(`${label}: the four 1/12 triangles`, g.claims.twelfthTriangles && claim.twelfth);
  check(`${label}: X1X3X5X7 is 1/9`, g.claims.innerNinth && claim.ninth);
  check(`${label}: the medians are divided 2:1`, g.claims.mediansTwoToOne && claim.medians);
  check(`${label}: the even X cut the small parallelograms' diagonals in half`,
    g.claims.evenXsAreMidpoints && claim.evenXs);
  check(`${label}: O is the centre of both diagonals`, g.claims.centreOfDiagonals && claim.centre);
  check(`${label}: every claim the core reports is true`,
    Object.values(g.claims).every(Boolean));
  check(`${label}: the independent and core ratios agree`,
    close(g.ratio, polygonArea(g.octagon) / polygonArea([q[0], q[1], q[2], q[3]]), 1e-9));
}

for (const [name, q] of fixed) checkClaims(name, q);

{
  const rand = rng(6312);
  let claimFailures = 0, coreFailures = 0, compared = 0;
  for (let trial = 0; trial < 1500; trial++) {
    /* Random parallelograms of every shear, including very flat ones. */
    const a = P(15 + rand() * 470, 15 + rand() * 370);
    const u = P(20 + rand() * 280, (rand() - 0.5) * 120);
    const v = P((rand() - 0.5) * 200, 20 + rand() * 220);
    const b = P(a.x + u.x, a.y + u.y);
    const d = P(a.x + v.x, a.y + v.y);
    const c = P(b.x + v.x, b.y + v.y);
    const q = [a, b, c, d];
    if (Math.abs(polygonArea(q)) < 1e-6) continue;
    const claim = pageClaim(...q);
    const g = C.compute(...q);
    if (!Object.values(claim).every(Boolean)) {
      claimFailures++;
      check(`random ${trial}: the page's claim holds`, false, JSON.stringify(claim));
      continue;
    }
    compared++;
    if (!g || !Object.values(g.claims).every(Boolean)) {
      coreFailures++;
      check(`random ${trial}: the core's claims hold`, false, JSON.stringify(g && g.claims));
    }
  }
  check(`${compared} random parallelograms satisfy every claim on the page`,
    compared > 1400 && claimFailures === 0);
  check("the core matches the page on all of them", coreFailures === 0);
}

/* ---------------------- 3. the whole drawing, from a second bytecode reading */

function sameDrawing(label, q, hint) {
  const g = C.compute(...q);
  const ap = appletCompute(...q);
  const t = 1e-9 * scaleOf(...q);
  const pairs = [
    ["M", g.M, ap.M], ["N", g.N, ap.N], ["P", g.P, ap.P],
    ["Q", g.Q, ap.Q], ["O", g.O, ap.O],
  ];
  for (let i = 0; i < 8; i++) pairs.push([`X[${i}]`, g.X[i], ap.X[i]]);
  const okPoints = pairs.every(([, p, q2]) => closePoint(p, q2, t));
  const samePairs = (a, b) => a.length === b.length && a.every((segment, i) =>
    segment.length === b[i].length && segment.every((p, j) => closePoint(p, b[i][j], t)));
  const samePoints = (a, b) => a.length === b.length && a.every((p, i) => closePoint(p, b[i], t));
  const okTriangles = samePairs(g.tri8, ap.tri8) && samePairs(g.tri12, ap.tri12)
    && samePairs(g.inner.triangles, ap.inner.triangles)
    && samePoints(g.inner.quad, ap.inner.quad)
    && samePairs(g.lines, ap.lines)
    && samePairs(g.inner.diagonals, ap.inner.diagonals);
  const at = 1e-8 * Math.max(1, g.areas.para);
  const okAreas = close(g.areas.octagon, polygonArea(ap.X), at)
    && g.areas.tri8.every((v, i) => close(v, polygonArea(ap.tri8[i]), at))
    && g.areas.tri12.every((v, i) => close(v, polygonArea(ap.tri12[i]), at));
  check(`${label}: the core draws the applet's points and lines`, okPoints && okTriangles && okAreas,
    `${hint || ""} points=${okPoints} triangles=${okTriangles} areas=${okAreas}`);
  return okPoints && okTriangles && okAreas;
}

{
  let mismatches = 0;
  for (const [name, q] of fixed) if (!sameDrawing(name, q)) mismatches++;
  const s = C.start({ mode: 2, showNames: true });
  if (!sameDrawing("start with names shown",
    [s.A, s.B, s.C, s.D], `mode ${s.options.mode}`)) mismatches++;
  const rand = rng(9143);
  let compared = 0;
  for (let trial = 0; trial < 1500; trial++) {
    const at = P(20 + rand() * 460, 20 + rand() * 360);
    const name = ["A", "B", "C", "D"][trial % 4];
    const moved = C.move(s, name, at);
    const q = [moved.A, moved.B, moved.C, moved.D];
    if (!sameDrawing(`random drag ${trial}`, q)) mismatches++;
    compared++;
  }
  check("the second transcription agrees on every fixed case and 1500 drags",
    compared === 1500 && mismatches === 0);
}

/* ------------------------------------- 4. Bui's quadrilateral generalization */

function convexQuad(points) {
  const c = P(points.reduce((s, p) => s + p.x, 0) / 4,
    points.reduce((s, p) => s + p.y, 0) / 4);
  const pts = points.slice().sort((p, q) =>
    Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(q.y - c.y, q.x - c.x));
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4], d = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (d.y - b.y) - (b.y - a.y) * (d.x - b.x);
    if (Math.abs(cross) < 1e-6) return null;
    const next = Math.sign(cross);
    if (sign && next !== sign) return null;
    sign = next;
  }
  return pts;
}

{
  const rand = rng(2028);
  let tested = 0, failures = 0;
  for (let trial = 0; trial < 3000; trial++) {
    const q = convexQuad([0, 1, 2, 3].map(() => P(20 + rand() * 460, 20 + rand() * 360)));
    if (!q) continue;
    const g = C.generalOctagon(...q);
    if (!g || g.ratio === null) {
      failures++;
      check(`convex ${trial}: the generalized octagon exists`, false);
      continue;
    }
    tested++;
    if (!close(g.ratio, 1 / 6, 1e-9)) {
      failures++;
      check(`convex ${trial}: Bui's octagon is also 1/6`, false, `ratio ${g.ratio}`);
    }
  }
  check(`${tested} convex quadrilaterals confirm the page's last claim`,
    tested > 1500 && failures === 0);

  /* For a parallelogram, Bui's construction reproduces the applet's eight X. */
  for (const [name, q] of fixed) {
    const gen = C.generalOctagon(...q);
    const ap = appletCompute(...q);
    const t = 1e-8 * scaleOf(...q);
    check(`${name}: Bui's eight points are the applet's eight X`,
      !!gen && gen.points.every((p, i) => closePoint(p, ap.X[i], t)));
  }
  check("an empty quadrilateral has no generalized octagon",
    C.generalOctagon(P(0, 0), P(1, 0), P(2, 0), P(3, 0)) === null);
  check("a non-finite quadrilateral has no generalized octagon",
    C.generalOctagon(P(NaN, 0), P(1, 0), P(2, 1), P(0, 2)) === null);
}

/* ---------------------------------------- 5. options, status, degenerate input */

{
  const s = C.start({});
  const flat = C.move(s, "A", P(250, 200)); // A and C collapse onto the centre
  const flatGeom = C.geometry(flat);
  check("a collapsed parallelogram has no area ratio", flatGeom === null || flatGeom.ratio === null);
  check("a collapsed parallelogram still has no win or loss", C.result(flat) === null);
  check("the status warns about a collapsed parallelogram", /corner away/.test(C.describe(flat)));
  check("the status describes mode 0", /1\/6/.test(C.describe(s)));
  check("the status describes the 1/8 and 1/12 triangles of mode 1",
    /1\/8/.test(C.describe(C.setOption(s, "mode", 1))));
  check("the status describes the 1/9 parallelogram of mode 2",
    /1\/9/.test(C.describe(C.setOption(s, "mode", 2))));
  check("showing names is announced in the status",
    /names/.test(C.describe(C.setOption(s, "showNames", true))));
  check("identical corners give no construction",
    C.compute(P(0, 0), P(0, 0), P(2, 1), P(1, 2)) === null);
  check("a non-finite corner gives no construction",
    C.compute(P(NaN, 0), P(1, 0), P(2, 1), P(0, 2)) === null);
  check("a missing geometry has a helpful status", typeof C.describe({}) === "string");
  check("the core touches no DOM", typeof globalThis.document === "undefined"
    && typeof globalThis.window === "undefined");
}

done("octagon-in-parallelogram");

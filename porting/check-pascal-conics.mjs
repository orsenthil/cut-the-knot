#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-conics/pascal-conics-core.js.
 *
 *   node porting/check-pascal-conics.mjs
 *
 * Groups:
 *  1. the opening picture against a second transcription of init();
 *  2. every claim on the cut-the-knot page: Pascal's three collinear points,
 *     the converse, the construction F = AQ ∩ ER for thousands of X, its
 *     reachability in both directions, P fixed while Q and R slide, the
 *     MacLaurin description, and the degenerate pair-of-lines case;
 *  3. Compute(), KeepOnEllipse() and MaintainRect() written a second time
 *     from the bytecode and compared over thousands of random positions and
 *     every kind of move;
 *  4. the edges: parallel lines, the cross-shaped centre guard, a free X
 *     outside the canvas, zero axes, refused moves and the "done" result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-conics/pascal-conics-core.js", "PascalConicsCore");
const rnd = rng(7132);
const rand = (lo, hi) => lo + rnd() * (hi - lo);

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (p, q, tol = 1e-7) => finite(p) && finite(q) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const onLine = (p, a, b) => {
  const d = sub(b, a);
  return Math.abs(cross(d, sub(p, a))) / Math.hypot(d.x, d.y);
};

/* ----------------------------------------- independent geometric primitives */

/** Intersection from line equations n·x = k, rather than the core's ratios. */
function apInter(a, b, c, d) {
  const n1 = { x: b.y - a.y, y: a.x - b.x };
  const n2 = { x: d.y - c.y, y: c.x - d.x };
  const k1 = n1.x * a.x + n1.y * a.y;
  const k2 = n2.x * c.x + n2.y * c.y;
  const den = n1.x * n2.y - n2.x * n1.y;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (n2.y * k1 - n1.y * k2) / den, y: (n1.x * k2 - n2.x * k1) / den };
}

/** Exact intersection, with no pixel cut-off, for the page's theorems. */
function exactInter(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(c, a), s) / den;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}

const ellipseAt2 = (e, t) => ({
  x: e.center.x + e.a * Math.cos(t), y: e.center.y + e.b * Math.sin(t),
});

/** A conic through five points, written with the x² coefficient fixed at 1. */
function fitConic(pts) {
  const m = pts.map((p) => [p.x * p.y, p.y * p.y, p.x, p.y, 1, -p.x * p.x]);
  for (let col = 0; col < 5; col++) {
    let pivot = col;
    for (let i = col + 1; i < 5; i++) {
      if (Math.abs(m[i][col]) > Math.abs(m[pivot][col])) pivot = i;
    }
    if (Math.abs(m[pivot][col]) < 1e-9) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const d = m[col][col];
    for (let j = col; j < 6; j++) m[col][j] /= d;
    for (let i = 0; i < 5; i++) {
      if (i === col) continue;
      const f = m[i][col];
      for (let j = col; j < 6; j++) m[i][j] -= f * m[col][j];
    }
  }
  return [1, m[0][5], m[1][5], m[2][5], m[3][5], m[4][5]];
}

const norm = (c) => Math.hypot(...c);
const conicValue2 = (c, p) =>
  c[0] * p.x * p.x + c[1] * p.x * p.y + c[2] * p.y * p.y +
  c[3] * p.x + c[4] * p.y + c[5];
const conicResidual = (c, p) => {
  const scale = Math.max(1, p.x * p.x + p.y * p.y);
  return Math.abs(conicValue2(c, p)) / (norm(c) * scale);
};

/** random ellipse and five angles, avoiding coincident points */
function randomFigure(r) {
  const e = {
    center: { x: r(-120, 620), y: r(-120, 570) },
    a: r(50, 320), b: r(50, 280),
  };
  const t = {};
  for (const name of ["A", "B", "C", "D", "E"]) t[name] = r(-Math.PI, Math.PI);
  const pts = {};
  for (const name of Object.keys(t)) pts[name] = ellipseAt2(e, t[name]);
  return { e, t, pts };
}

/* --------------------------- second transcription of the applet's own code */

function apCorners(w, h) {
  const cx = w / 2, cy = h / 2, aw = Math.trunc(w / 3), ah = Math.trunc(h / 3);
  return [
    { x: cx - aw, y: cy + ah }, { x: cx + aw, y: cy + ah },
    { x: cx + aw, y: cy - ah }, { x: cx - aw, y: cy - ah },
  ];
}

function apStart(w = C.WIDTH, h = C.HEIGHT) {
  const V = apCorners(w, h);
  const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
  const a = (V[1].x - V[0].x) / 2, b = (V[1].y - V[2].y) / 2;
  const e = { center, a, b };
  const s = { V, center, a, b, showNames: false, moves: 0 };
  for (const name of C.RIDERS) s[name] = ellipseAt2(e, C.ANGLES[name]);
  const base = ellipseAt2(e, C.ANGLES.X);
  s.X = { x: base.x + w / 3.5, y: base.y - Math.trunc(h / 5) };
  return s;
}

/** PascalConicsCanvas.Compute() written independently of the core. */
function apPicture(s) {
  const P = apInter(s.A, s.B, s.D, s.E);
  const Q = apInter(P, s.X, s.C, s.D);
  const R = apInter(P, s.X, s.B, s.C);
  const F = apInter(s.E, R, s.A, Q);
  return { P, Q, R, F,
    lines: { AB: [s.A, s.B], BC: [s.B, s.C], CD: [s.C, s.D], DE: [s.D, s.E],
      EF: [s.E, R], FA: [Q, s.A], XLine: [P, s.X] } };
}

/**
 * CTKEllipse.KeepOnEllipse() written with atan2 instead of the applet's
 * acos + orientation sign. Notice the subtlety: it measures the angle of the
 * *board* vector from the centre, not the parameter in the circle map, then
 * feeds that angle to EllipseAt. That is why a point dropped on a stretched
 * ellipse does not stay exactly under the pointer.
 */
function apKeep(p, e) {
  if (e.a === 0 || e.b === 0 || (p.x === e.center.x && p.y === e.center.y)) {
    return { x: NaN, y: NaN };
  }
  const t = Math.atan2(p.y - e.center.y, p.x - e.center.x);
  return ellipseAt2(e, t);
}

/** CTKEllipse.MaintainRect(): the four explicit mirror cases in the bytecode. */
function apMaintain(V, which, p, o) {
  const out = V.map((v) => ({ ...v }));
  const dx = o.x - p.x, dy = o.y - p.y;
  const at = (i, x, y) => { out[i] = { x, y }; };
  if (which === 0) {
    at(0, p.x, p.y); at(1, o.x + dx, o.y - dy);
    at(2, o.x + dx, o.y + dy); at(3, o.x - dx, o.y + dy);
  } else if (which === 1) {
    at(1, p.x, p.y); at(0, o.x + dx, o.y - dy);
    at(2, o.x - dx, o.y + dy); at(3, o.x + dx, o.y + dy);
  } else if (which === 2) {
    at(2, p.x, p.y); at(0, o.x + dx, o.y + dy);
    at(1, o.x - dx, o.y + dy); at(3, o.x + dx, o.y - dy);
  } else {
    at(3, p.x, p.y); at(0, o.x - dx, o.y + dy);
    at(1, o.x + dx, o.y + dy); at(2, o.x + dx, o.y - dy);
  }
  return out;
}

/** mouseDragged + the applet's UpdateLocation/KeepOnEllipse behaviour. */
function apMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") return { ...apStart(), showNames: s.showNames, moves: s.moves + 1 };
  if (m.type === "showNames") {
    return { ...s, showNames: typeof m.value === "boolean" ? m.value : !s.showNames,
      moves: s.moves + 1 };
  }
  if (!finite(m.point)) return null;
  const p = { ...m.point };
  const out = { ...s, center: { ...s.center }, V: s.V.map((v) => ({ ...v })), moves: s.moves + 1 };
  if (m.type === "point") {
    if (!C.MOVABLE.includes(m.name)) return null;
    out[m.name] = m.name === "X" ? p
      : apKeep(p, { center: s.center, a: s.a, b: s.b });
  } else if (m.type === "corner") {
    const i = C.CORNERS.indexOf(m.name);
    if (i < 0) return null;
    // PointIsGood: either coordinate within 10px of the centre refuses a drag.
    if (Math.abs(p.x - s.center.x) <= 10 || Math.abs(p.y - s.center.y) <= 10) return null;
    out.V = apMaintain(s.V, i, p, s.center);
    out.a = (out.V[1].x - out.V[0].x) / 2;
    out.b = (out.V[1].y - out.V[2].y) / 2;
    const e = { center: s.center, a: out.a, b: out.b };
    for (const name of C.RIDERS) out[name] = apKeep(s[name], e);
  } else return null;
  return out;
}

const nearPicture = (g, h, tol = 1e-6) =>
  C.DERIVED.every((n) => near(g[n], h[n], tol));

const nearState = (a, b, tol = 1e-6) =>
  near(a.center, b.center, tol) && Math.abs(a.a - b.a) < tol &&
  Math.abs(a.b - b.b) < tol && a.showNames === b.showNames &&
  a.V.every((v, i) => near(v, b.V[i], tol)) &&
  C.MOVABLE.every((n) => near(a[n], b[n], tol));

/* ----------------------------------------- 1. the opening picture, twice */

{
  const s = C.start();
  check("the opening ellipse and rectangle match a transcription of init()",
    nearState(s, apStart()));
  check("names start hidden and a fresh picture is not finished",
    s.showNames === false && s.moves === 0 && C.result(s) === null);
  check("the opening X is inside the frame but outside the ellipse, as in the applet",
    s.X.x > 0 && s.X.x < C.WIDTH && s.X.y > 0 && s.X.y < C.HEIGHT &&
    ((s.X.x - s.center.x) / s.a) ** 2 + ((s.X.y - s.center.y) / s.b) ** 2 > 1,
    `X = (${s.X.x.toFixed(2)}, ${s.X.y.toFixed(2)})`);
  const g = C.compute(s), h = apPicture(apStart());
  check("the opening P, Q, R and F match a second transcription of Compute()",
    nearPicture(g, h), `${JSON.stringify(g.F)} vs ${JSON.stringify(h.F)}`);
  check("the opening P is AB ∩ DE and F lies on the ellipse",
    near(g.P, exactInter(s.A, s.B, s.D, s.E), 1e-6) &&
    Math.abs(((g.F.x - s.center.x) / s.a) ** 2 + ((g.F.y - s.center.y) / s.b) ** 2 - 1) < 1e-9);
}

/* ------------------------------------------- 2. every claim on the page */

{
  // "P = AB ∩ DE, Q = CD ∩ AF, R = BC ∩ EF are collinear" (Pascal's theorem).
  let samples = 0, worst = 0;
  for (let k = 0; k < 3000; k++) {
    const f = randomFigure(rand);
    const F = ellipseAt2(f.e, rand(-Math.PI, Math.PI));
    const P = exactInter(f.pts.A, f.pts.B, f.pts.D, f.pts.E);
    const Q = exactInter(f.pts.C, f.pts.D, f.pts.A, F);
    const R = exactInter(f.pts.B, f.pts.C, f.pts.E, F);
    if (!P || !Q || !R) continue;
    const scale = Math.max(f.e.a, f.e.b);
    worst = Math.max(worst, onLine(Q, P, R) / scale);
    samples++;
  }
  check("Pascal: P = AB∩DE, Q = CD∩AF and R = BC∩EF are collinear",
    samples > 2950 && worst < 1e-10,
    `${samples} configurations, worst offset ${worst.toExponential(2)}`);

  // "F is guaranteed to lie on the conic" — check against a conic fitted
  // independently through A..E, not against the ellipse the applet drew.
  let fitted = 0, skipped = 0, fWorst = 0;
  for (let k = 0; k < 3000; k++) {
    const f = randomFigure(rand);
    const c = fitConic([f.pts.A, f.pts.B, f.pts.C, f.pts.D, f.pts.E]);
    if (!c) { skipped++; continue; }
    const X = { x: rand(-400, 900), y: rand(-400, 850) };
    const s = C.start({ center: f.e.center, a: f.e.a, b: f.e.b,
      angles: f.t, X });
    const g = C.compute(s);
    if (!finite(g.P) || !finite(g.Q) || !finite(g.R) || !finite(g.F)) { skipped++; continue; }
    const scale = Math.max(f.e.a, f.e.b);
    fWorst = Math.max(fWorst, conicResidual(c, g.F), onLine(g.Q, s.C, s.D) / scale,
      onLine(g.R, s.B, s.C) / scale);
    fitted++;
  }
  check("every random X gives an F on the conic fitted through A, B, C, D, E",
    fitted > 2900 && fWorst < 1e-9,
    `${fitted} fits, ${skipped} degenerate, worst residual ${fWorst.toExponential(2)}`);

  // The opening, one angle at a time: no random holes in the parameter sweep.
  const s0 = C.start();
  const c0 = fitConic([s0.A, s0.B, s0.C, s0.D, s0.E]);
  let sweepMax = 0, sweepN = 0;
  for (let deg = 0; deg < 360; deg += 2) {
    const t = deg * Math.PI / 180;
    const e0 = C.ellipse(s0);
    const X = { x: s0.center.x + (e0.a + 70) * Math.cos(t),
      y: s0.center.y + (e0.b + 70) * Math.sin(t) };
    const g = C.compute(C.move(s0, { type: "point", name: "X", point: X }));
    if (!finite(g.F)) continue;
    sweepMax = Math.max(sweepMax, conicResidual(c0, g.F));
    sweepN++;
  }
  check("a full 180-position sweep of X keeps F on the ellipse",
    sweepN === 180 && sweepMax < 1e-9,
    `${sweepN} positions, max residual ${sweepMax.toExponential(2)}`);

  // "any other point on the conic can be constructed this way by varying X":
  // for a target F, Q = AF∩CD and R = EF∩BC; Pascal puts Q,R and P on a
  // line, so choosing X on that line reconstructs F. A and E are the two
  // exceptions because AF or EF is then not a line.
  let reached = 0, reverseWorst = 0, impossible = 0;
  const known = [C.ANGLES.A, C.ANGLES.E].map((a) => (a + 2 * Math.PI) % (2 * Math.PI));
  for (let deg = 0; deg < 360; deg++) {
    const t = deg * Math.PI / 180;
    // At A and E the line AF or EF collapses; measure those as the two
    // exceptions rather than relying on floating point in a near-zero line.
    if (known.some((a) => Math.abs(t - a) < 1e-6 || Math.abs(t - a - 2 * Math.PI) < 1e-6)) {
      impossible++;
      continue;
    }
    const target = ellipseAt2(C.ellipse(s0), t);
    const Q = exactInter(s0.A, target, s0.C, s0.D);
    const R = exactInter(s0.E, target, s0.B, s0.C);
    if (!Q || !R) { impossible++; continue; }
    const X = { x: Q.x + 1.7 * (R.x - Q.x), y: Q.y + 1.7 * (R.y - Q.y) };
    const g = C.compute(C.start({ X }));
    if (!finite(g.F)) { impossible++; continue; }
    reverseWorst = Math.max(reverseWorst, dist(g.F, target));
    reached++;
  }
  check("every target on the ellipse except A and E is reachable by some X",
    reached === 358 && impossible === 2 && reverseWorst < 1e-7,
    `${reached} reached, ${impossible} exceptions, max error ${reverseWorst.toExponential(2)}`);

  // "Point P remains fixed, Q slides along CD while R slides along BC."
  const P0 = C.compute(s0).P;
  let slides = 0, slideWorst = 0;
  for (let k = 0; k < 1000; k++) {
    const X = { x: rand(-400, 900), y: rand(-400, 850) };
    const g = C.compute(C.move(s0, { type: "point", name: "X", point: X }));
    if (!finite(g.P) || !finite(g.Q) || !finite(g.R)) continue;
    slides++;
    slideWorst = Math.max(slideWorst, dist(g.P, P0),
      onLine(g.Q, s0.C, s0.D), onLine(g.R, s0.B, s0.C));
  }
  check("P is fixed while Q stays on CD and R stays on BC for every X",
    slides === 1000 && slideWorst < 1e-7,
    `${slides} positions, max error ${slideWorst.toExponential(2)}`);

  // "None of other points moves, except for F" while X is dragged.
  let quiet = 0;
  for (let k = 0; k < 300; k++) {
    const X = { x: rand(-200, 700), y: rand(-200, 650) };
    const next = C.move(s0, { type: "point", name: "X", point: X });
    if (C.RIDERS.every((n) => near(next[n], s0[n], 0)) &&
        near(next.X, X, 0) && near(C.compute(next).P, P0, 0)) quiet++;
  }
  check("dragging X moves no point but X and F", quiet === 300);

  // MacLaurin's description: B = AP ∩ BC, D = EP ∩ CD; the conic goes
  // through A, E and C, the intersection of the two given lines.
  let mac = 0, macWorst = 0;
  for (let k = 0; k < 1000; k++) {
    const f = randomFigure(rand);
    const s = C.start({ center: f.e.center, a: f.e.a, b: f.e.b, angles: f.t });
    const P = exactInter(s.A, s.B, s.D, s.E);
    const B = exactInter(s.A, P, s.B, s.C);
    const D = exactInter(s.E, P, s.C, s.D);
    if (!B || !D) continue;
    macWorst = Math.max(macWorst, dist(B, s.B), dist(D, s.D));
    mac++;
  }
  check("MacLaurin's fixed points are B = AP∩BC and D = EP∩CD",
    mac === 1000 && macWorst < 1e-7,
    `${mac} figures, max error ${macWorst.toExponential(2)}`);
  const cMac = fitConic([s0.A, s0.E, s0.C, s0.B, s0.D]);
  check("the conic passes through A, E and C, where lines BC and CD meet",
    !!cMac && conicResidual(cMac, s0.B) < 1e-9 &&
    conicResidual(cMac, s0.D) < 1e-9 &&
    near(exactInter(s0.B, s0.C, s0.C, s0.D) || s0.C, s0.C, 0));

  // The page's "which may degenerate into a pair of lines" is real: put
  // A, C, E on one line and B, D, F on another and the Pascal points still
  // line up. The conic through them is the pair of those lines.
  const A = { x: 80, y: 100 }, Cc = { x: 250, y: 100 }, E = { x: 420, y: 100 };
  const B = { x: 140, y: 350 }, D = { x: 300, y: 350 }, F = { x: 460, y: 350 };
  const pD = exactInter(A, B, D, E);
  const qD = exactInter(Cc, D, A, F);
  const rD = exactInter(B, Cc, E, F);
  const degenerate = (p) => Math.abs((p.y - 100) * (p.y - 350)) < 1e-7;
  check("the converse admits a degenerate conic: two lines of three points",
    !!pD && !!qD && !!rD && onLine(qD, pD, rD) < 1e-9 &&
    [A, Cc, E, B, D, F].every(degenerate));
}

/* ------------------------- 3. the core against the applet's own operations */

{
  let computations = 0, computeWorst = 0;
  for (let k = 0; k < 4000; k++) {
    const f = randomFigure(rand);
    const X = { x: rand(-400, 900), y: rand(-400, 850) };
    const s = C.start({ center: f.e.center, a: f.e.a, b: f.e.b, angles: f.t, X });
    const t = apPicture(s);
    const g = C.compute(s);
    if (!finite(g.P) || !finite(g.Q) || !finite(g.R) || !finite(g.F)) continue;
    computations++;
    for (const n of C.DERIVED) {
      computeWorst = Math.max(computeWorst, dist(g[n], t[n]));
    }
    for (const n of C.LINE_NAMES) {
      computeWorst = Math.max(computeWorst, dist(g.lines[n].a, t.lines[n][0]),
        dist(g.lines[n].b, t.lines[n][1]));
    }
  }
  check("4000 constructions agree with a second transcription of Compute()",
    computations > 3900 && computeWorst < 1e-6,
    `${computations} pictures, worst point difference ${computeWorst.toExponential(2)}`);

  let moves = 0;
  for (let k = 0; k < 4000; k++) {
    const f = randomFigure(rand);
    const s = C.start({ center: f.e.center, a: f.e.a, b: f.e.b, angles: f.t });
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = C.CORNERS.includes(name)
      ? { x: rand(-100, 600), y: rand(-100, 550) }
      : { x: rand(-300, 800), y: rand(-300, 750) };
    const m = C.CORNERS.includes(name)
      ? { type: "corner", name, point: target }
      : { type: "point", name, point: target };
    const got = C.move(s, m), want = apMove(s, m);
    if ((got === null) !== (want === null) || (got && !nearState(got, want))) {
      check("every drag matches a second transcription of the applet", false,
        `sample ${k}: ${m.type} ${name} -> ${JSON.stringify(target)}`);
      break;
    }
    if (got) moves++;
  }
  check("4000 drags match MaintainRect and KeepOnEllipse exactly", moves >= 3600,
    `${moves} accepted moves`);

  let toggles = 0;
  for (let k = 0; k < 1000; k++) {
    const s = C.start({ showNames: k % 2 === 0 });
    const got = C.move(s, { type: "showNames" });
    const want = apMove(s, { type: "showNames" });
    if (got.showNames === !s.showNames && want.showNames === got.showNames) toggles++;
    const reset = C.move(s, { type: "reset" });
    if (!nearState(reset, C.start({ showNames: s.showNames })) || reset.moves !== 1) {
      check("Reset restores the opening picture and keeps the names choice", false);
      break;
    }
  }
  check("the names checkbox and Reset agree with the applet in both directions",
    toggles === 1000);
}

/* -------------------------------------------------- 4. edges and refusals */

{
  const s = C.start();
  // Parallel AB and DE: GeoSDoub.Intersect returns NaN, not a point at
  // infinity, and the rest of the chain inherits it.
  const parallel = C.start({
    angles: { A: 0, B: Math.PI / 4, C: Math.PI / 2, D: 0, E: Math.PI / 4 },
  });
  const pg = C.compute(parallel);
  check("parallel opposite sides leave P, Q, R and F undefined (NaN)",
    pg.nan.P && pg.nan.Q && pg.nan.R && pg.nan.F);

  const guardX = C.move(s, { type: "corner", name: "V1", point: { x: 255, y: 400 } });
  const guardY = C.move(s, { type: "corner", name: "V1", point: { x: 400, y: 223 } });
  const good = C.move(s, { type: "corner", name: "V1", point: { x: 470, y: 440 } });
  check("the 10px centre guard refuses a corner in either coordinate",
    guardX === null && guardY === null && !!good &&
    Math.abs(good.a - 220) < 1e-9);

  const outside = C.move(s, { type: "point", name: "X", point: { x: 900, y: -100 } });
  check("X is free to leave the canvas and the ellipse does not follow it",
    outside && outside.X.x === 900 && outside.X.y === -100 &&
    C.RIDERS.every((n) => near(outside[n], s[n], 0)));

  const flat = C.start({ a: 0 });
  check("a zero axis makes the applet's ellipse snap return NaN",
    finite(C.move(s, { type: "point", name: "A", point: { x: 200, y: 100 } }).A) &&
    !finite(C.move(flat, { type: "point", name: "A", point: flat.A }).A));

  const refusals = [
    C.move(s, { type: "point", name: "Z", point: s.A }),
    C.move(s, { type: "corner", name: "V9", point: s.A }),
    C.move(s, { type: "point", name: "X", point: { x: NaN, y: 0 } }),
    C.move(s, null), C.move(s, { type: "unknown" }),
  ];
  check("every refused move returns null and leaves the original untouched",
    refusals.every((r) => r === null) && s.moves === 0 && s.a === 166);

  const explored = C.move(s, { type: "showNames" });
  check("a picture has no winner: the first change reports 'done'",
    C.result(s) === null && C.result(explored) === "done" &&
    C.result(C.move(explored, { type: "reset" })) === "done");

  check("legalMoves lists all ten handles plus the toggle and Reset",
    C.legalMoves(s).length === 12 &&
    C.HANDLES.every((n) => C.legalMoves(s).some((m) => m.name === n)) &&
    C.handlePoint(s, "V2") === s.V[2] && near(C.handlePoint(s, "X"), s.X, 0));

  check("the intersection helper keeps the applet's 1px parallel cut-off",
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 },
      { x: 0, y: 10 }, { x: 100, y: 10 }).x) &&
    near(C.intersect({ x: 0, y: 0 }, { x: 10, y: 10 },
      { x: 0, y: 10 }, { x: 10, y: 0 }), { x: 5, y: 5 }));
}

done("pascal-conics");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for ttts-in-ellipse/ttts-in-ellipse-core.js.
 *
 *   node porting/check-ttts-in-ellipse.mjs
 *
 * The cut-the-knot page claims that, for a triangle T0T1T2 inscribed in a
 * non-degenerate conic, the three intersections of chord TiTj with the tangent
 * at the remaining vertex are collinear, and explains this as a degenerate
 * Pascal hexagon. This test checks the claim on 4,320 well-separated triples
 * over six ellipses, on 300 random diagrams, on a circle and on an affine
 * image of a circle, plus the finite Pascal hexagon that converges to it.
 *
 * The second half writes the applet's own arithmetic a second time, straight
 * from the bytecode (CTKEllipse, DoubCircle.Tangent, GeoSDoub.Intersect,
 * ComputeSignedAngle, FindOrientation, InsideTest and Compute / DefineLine),
 * and compares it with the core on every one of those diagrams and on every
 * kind of drag. Collinearity is measured here with an independent determinant
 * rather than the core's point-to-line distance.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ttts-in-ellipse/ttts-in-ellipse-core.js", "TttsInEllipseCore");

const P = (x, y) => ({ x, y });
const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const dist = (p, q) => Math.sqrt(sq(p, q));
const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) =>
  finite(p) && finite(q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
/* Both coordinates NaN means the applet's |det| < 1 guard fired: a match. */
const samePoint = (p, q, tol) =>
  (p && q && Number.isNaN(p.x) && Number.isNaN(p.y) &&
    Number.isNaN(q.x) && Number.isNaN(q.y)) || closePoint(p, q, tol);

/* Independent collinearity: cross product of (M1-M0) and (M2-M0). */
function collinearError(a, b, c) {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
}
function lineDistance(p, a, b) {
  const len = dist(a, b);
  if (!(len > 0)) return Infinity;
  return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
}

/* ---------------------------- the applet's own arithmetic, transcribed twice */

/* GeoSDoub.Intersect, javap's locals kept in their original order. */
function bytecodeIntersect(a, b, c, d) {
  const s4 = a.y - b.y;
  const s6 = b.x - a.x;
  const s8 = a.x * b.y - a.y * b.x;
  const s10 = c.y - d.y;
  const s12 = d.x - c.x;
  const s14 = c.x * d.y - c.y * d.x;
  const det = s4 * s12 - s10 * s6;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((s6 * s14 - s12 * s8) / det, (s8 * s10 - s14 * s4) / det);
}

function bytecodeOrientation(a, b, c) {
  const cross = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return cross > 0 ? 1 : -1;
}

function bytecodeSignedAngle(a, b, c) {
  const ab = sq(a, b), ac = sq(a, c), bc = sq(b, c);
  const cosine = (ab + ac - bc) / (2 * Math.sqrt(ab) * Math.sqrt(ac));
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
  return bytecodeOrientation(a, b, c) === 1 ? angle : -angle;
}

/* CTKEllipse constructor / EllipseUpdated. */
function bytecodeEllipse(V) {
  const center = P((V[0].x + V[1].x) / 2, (V[1].y + V[2].y) / 2);
  return {
    center,
    inf: P(center.x + 200, center.y),
    A: (V[1].x - V[0].x) / 2,
    B: (V[1].y - V[2].y) / 2,
  };
}

function bytecodeEllipseAt(e, t) {
  return P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
}

/* DoubCircle.Tangent(u) on the unit circle scaled by 1000. */
function bytecodeCircleTangent(u) {
  const radius = Math.sqrt(u.x * u.x + u.y * u.y);
  if (Math.abs(radius - 1000) > 1) return null;
  return P(u.x + u.y, u.y - u.x);
}

/* CTKEllipse.TangentAt(p). */
function bytecodeTangent(e, p) {
  const u = P(((p.x - e.center.x) / e.A) * 1000, ((p.y - e.center.y) / e.B) * 1000);
  const t = bytecodeCircleTangent(u);
  if (!t) return null;
  return {
    p,
    q: P(e.center.x + (t.x * e.A) / 1000, e.center.y + (t.y * e.B) / 1000),
  };
}

/* CTKEllipse.KeepOnEllipse(p). */
function bytecodeKeepOnEllipse(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  return bytecodeEllipseAt(e,
    bytecodeSignedAngle(e.center, e.inf, P(e.center.x + u.x, e.center.y + u.y)));
}

/* CTKEllipse.MaintainRect: the four mirrored-corner branches. */
function bytecodeMaintainRect(V, index, p) {
  const center = bytecodeEllipse(V).center;
  const dx = center.x - p.x, dy = center.y - p.y;
  const v = V.map((q) => P(q.x, q.y));
  v[index] = P(p.x, p.y);
  const put = (i, x, y) => { v[i] = P(x, y); };
  if (index === 0) {
    put(1, center.x + dx, center.y - dy);
    put(2, center.x + dx, center.y + dy);
    put(3, center.x - dx, center.y + dy);
  } else if (index === 1) {
    put(0, center.x + dx, center.y - dy);
    put(2, center.x - dx, center.y + dy);
    put(3, center.x + dx, center.y + dy);
  } else if (index === 2) {
    put(0, center.x + dx, center.y + dy);
    put(1, center.x - dx, center.y + dy);
    put(3, center.x + dx, center.y - dy);
  } else {
    put(0, center.x - dx, center.y + dy);
    put(1, center.x + dx, center.y + dy);
    put(2, center.x + dx, center.y - dy);
  }
  return v;
}

/* InsideTest.IsInside(a,b,c) and CTKGeometryPlus.DefineLine. */
function bytecodeIsInside(a, b, c) {
  const dot = (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y);
  return dot <= 0;
}
function bytecodeDefineLine(a, b, c) {
  if (bytecodeIsInside(b, a, c)) return { p: a, q: c };
  if (bytecodeIsInside(c, a, b)) return { p: a, q: b };
  return { p: b, q: c };
}

/* TTTSinEllipseCanvas.Compute, following javap instruction order exactly. */
function bytecodeCompute(state) {
  const e = bytecodeEllipse(state.V);
  const tangents = state.T.map((p) => bytecodeTangent(e, p));
  if (!tangents.every(Boolean)) {
    return { e, tangents, A: [], cevians: [], meetings: [], S: null, M: [], line: null, noDraw: true };
  }
  const ix = (a, b, c, d) => bytecodeIntersect(a, b, c, d);
  const tangentIx = (l, m) => ix(l.p, l.q, m.p, m.q);
  tangents.forEach((t) => { /* SetBounds only clips drawing, not the maths. */ });
  /* A2 = t0∩t1, A0 = t1∩t2, A1 = t2∩t0. */
  const A = [
    tangentIx(tangents[1], tangents[2]),
    tangentIx(tangents[2], tangents[0]),
    tangentIx(tangents[0], tangents[1]),
  ];
  const S1 = ix(A[0], state.T[0], A[1], state.T[1]);
  const S2 = ix(A[1], state.T[1], A[2], state.T[2]);
  const S3 = ix(A[2], state.T[2], A[0], state.T[0]);
  const S = finite(S1) && finite(S2) && finite(S3)
    ? P((S1.x + S2.x + S3.x) / 3, (S1.y + S2.y + S3.y) / 3) : null;
  const cevians = A.map((p, i) => ({ p, q: state.T[i] }));
  const side = [0, 1, 2].map((i) => ({ p: state.T[i], q: state.T[(i + 1) % 3] }));
  const M = [null, null, null];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const hit = ix(state.T[i], state.T[j], A[i], A[j]);
    if (hit && Number.isFinite(hit.x) && Number.isFinite(hit.y)) M[i] = hit;
  }
  /* DefineLine with a null argument throws NullPointerException in Java,
     which the applet's handler turns into NoDraw = 1. */
  if (!M.every(Boolean)) {
    return { e, tangents, A, cevians, meetings: [S1, S2, S3], S, M, line: null, noDraw: true };
  }
  return {
    e, tangents, A, cevians, meetings: [S1, S2, S3], S, M,
    line: bytecodeDefineLine(M[0], M[1], M[2]), noDraw: false,
  };
}

/* ------------------------------------------------------------- test helpers */

function randomState(rnd) {
  const cx = 150 + rnd() * 100, cy = 110 + rnd() * 80;
  const rx = 45 + rnd() * 85, ry = 35 + rnd() * 60;
  const V = [P(cx - rx, cy + ry), P(cx + rx, cy + ry),
    P(cx + rx, cy - ry), P(cx - rx, cy - ry)];
  const e = bytecodeEllipse(V);
  const start = -Math.PI + rnd() * 0.5;
  const angles = [start, start + 1.2 + rnd() * 0.6, start + 2.6 + rnd() * 0.8];
  return {
    view: { width: 400, height: 300 }, V, angles,
    T: angles.map((t) => bytecodeEllipseAt(e, t)),
    explored: false, names: true,
  };
}

const ANGLES = [-2.8, -2.2, -1.6, -1.0, -0.4, 0.2, 0.8, 1.4, 2.0, 2.6];
const SHAPES = [
  [200, 150, 100, 37.5], [200, 150, 80, 80], [200, 150, 140, 25],
  [200, 150, 30, 120], [200, 150, 60, 60], [200, 150, 110, 70],
];

function gridStates() {
  const out = [];
  for (const [cx, cy, rx, ry] of SHAPES) {
    const V = [P(cx - rx, cy + ry), P(cx + rx, cy + ry),
      P(cx + rx, cy - ry), P(cx - rx, cy - ry)];
    const e = bytecodeEllipse(V);
    for (const t0 of ANGLES) for (const t1 of ANGLES) for (const t2 of ANGLES) {
      if (t0 === t1 || t1 === t2 || t2 === t0) continue;
      out.push({
        view: { width: 400, height: 300 }, V, angles: [t0, t1, t2],
        T: [t0, t1, t2].map((t) => bytecodeEllipseAt(e, t)),
        explored: false, names: true,
      });
    }
  }
  return out;
}

const scaleOf = (s) => {
  const g = bytecodeCompute(s);
  return Math.max(1, Math.abs(g.e.center.x), Math.abs(g.e.center.y),
    Math.abs(g.e.A), Math.abs(g.e.B),
    ...g.A.filter(finite).flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
};

/** Tangent equation of the ellipse at p, evaluated at q. */
function tangentError(e, p, q) {
  return Math.abs(
    ((p.x - e.center.x) * (q.x - e.center.x)) / (e.A * e.A) +
    ((p.y - e.center.y) * (q.y - e.center.y)) / (e.B * e.B) - 1,
  );
}

/* ------------------------------------------------ 1. the starting position */

{
  const s = C.start({});
  const e = bytecodeEllipse(s.V);
  check("start uses the applet's 400x300 canvas", s.view.width === 400 && s.view.height === 300);
  check("the four frame corners use the applet's w/15, h/12 integers",
    closePoint(s.V[0], P(174, 175), 1e-9) && closePoint(s.V[1], P(226, 175), 1e-9) &&
    closePoint(s.V[2], P(226, 125), 1e-9) && closePoint(s.V[3], P(174, 125), 1e-9));
  check("start ellipse has the applet's centre and half-axes",
    closePoint(C.ellipseFrom(s.V).center, e.center, 1e-9) &&
    close(C.ellipseFrom(s.V).A, 26, 1e-9) && close(C.ellipseFrom(s.V).B, 25, 1e-9));
  equal("the three starting angles are EllipseAt's in the applet",
    C.START_ANGLES, [0.15707963267948966, -1.3463968515384828, 2.0943951023931953]);
  check("the three starting touches are EllipseAt(t) for those angles",
    s.T.every((p, i) => closePoint(p, bytecodeEllipseAt(e, C.START_ANGLES[i]), 1e-9)));
  check("names are on by default, as the applet's Show=1 parameter says",
    s.names === true && s.explored === false);
  check("an illustration cannot be won or lost", C.result(s) === null);
}

/* ------------------- 2. the core against the second, literal transcription */

{
  const rnd = rng(4101);
  const cases = [C.start({}), ...gridStates(), ...Array.from({ length: 300 }, () => randomState(rnd))];
  let tangentsOK = true, verticesOK = true, ceviansOK = true, SOK = true;
  let MOK = true, lineOK = true, flagOK = true, touchOK = true, cornerOK = true;
  for (const s of cases) {
    const a = C.compute(s), b = bytecodeCompute(s);
    const tol = 1e-7 * scaleOf(s);
    for (let i = 0; i < 3; i++) {
      if (!a.tangents[i] || !b.tangents[i] ||
          !closePoint(a.tangents[i].p, b.tangents[i].p, 1e-9) ||
          !closePoint(a.tangents[i].q, b.tangents[i].q, 1e-7)) tangentsOK = false;
      if (!samePoint(a.vertices[i], b.A[i], tol)) verticesOK = false;
      if (!samePoint(a.cevians[i].p, b.cevians[i].p, tol) ||
          !closePoint(a.cevians[i].q, b.cevians[i].q, 1e-9)) ceviansOK = false;
      if (!samePoint(a.meetings[i], b.meetings[i], tol)) SOK = false;
      if (!(a.M[i] === null && b.M[i] === null) &&
          !samePoint(a.M[i], b.M[i], tol)) MOK = false;
      if (tangentError(b.e, s.T[i], b.tangents[i].p) > 1e-5 ||
          tangentError(b.e, s.T[i], b.tangents[i].q) > 1e-5) touchOK = false;
      const j = (i + 1) % 3;
      if (finite(b.A[i]) && (lineDistance(b.A[i], b.tangents[j].p, b.tangents[j].q) > tol ||
          lineDistance(b.A[i], b.tangents[(j + 1) % 3].p, b.tangents[(j + 1) % 3].q) > tol))
        cornerOK = false;
    }
    if (!((a.S === null && b.S === null) ||
          (finite(a.S) && finite(b.S) && closePoint(a.S, b.S, tol)))) SOK = false;
    if (!((a.line === null && b.line === null) ||
          (finite(a.line.p) && finite(b.line.p) &&
           closePoint(a.line.p, b.line.p, tol) && closePoint(a.line.q, b.line.q, tol))))
      lineOK = false;
    if (a.noDraw !== b.noDraw) flagOK = false;
  }
  check(`tangentAt equals CTKEllipse.TangentAt on all ${cases.length} diagrams`, tangentsOK);
  check("the three triangle vertices equal A2/A0/A1 from the bytecode", verticesOK);
  check("the three cevians A[i]—T[i] equal the applet's", ceviansOK);
  check("the pairwise cevian meetings and barycentre S equal the applet's", SOK);
  check("the three chord/tangent crossings M[i] equal the applet's", MOK);
  check("DefineLine picks the same pair of crossings as the applet", lineOK);
  check("NoDraw agrees with the applet on every diagram", flagOK);
  check("every tangent equation holds at both of its points", touchOK);
  check("each triangle corner lies on both tangents that define it", cornerOK);
}

/* ---------------------- 3. the page's claim, over the whole grid and random */

{
  const cases = [C.start({}), ...gridStates()];
  const rnd = rng(7182);
  for (let i = 0; i < 300; i++) cases.push(randomState(rnd));
  /* Crossings without the applet's |det| < 1 guard, so the theorem itself is
     tested even where the applet throws its hands up and hides the line.
     Homogeneous coordinates keep the few exactly parallel cases honest: their
     crossing is a point at infinity, and collinearity remains meaningful. */
  const cross3 = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const normalized = (v) => {
    const len = Math.hypot(v[0], v[1], v[2]);
    return len > 0 ? v.map((x) => x / len) : null;
  };
  const homLine = (a, b) => cross3([a.x, a.y, 1], [b.x, b.y, 1]);
  const homCross = (a, b, c, d) => normalized(cross3(homLine(a, b), homLine(c, d)));
  const det3 = (a, b, c) =>
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
    a[1] * (b[0] * c[2] - b[2] * c[0]) +
    a[2] * (b[0] * c[1] - b[1] * c[0]);

  let theoremOK = 0, finiteCrossings = 0, drawnOK = 0, guardOK = 0, flagsOK = 0;
  let cornerIsTangent = 0, worst = 0, guarded = 0, atInfinity = 0;
  for (const s of cases) {
    const g = C.compute(s);
    const e = g.ellipse, scale = scaleOf(s);
    /* An independent construction of the same three points: tangent lines
       from the ellipse equation, then intersections without any guard. */
    const tangents = s.T.map((p) => {
      const nx = (p.x - e.center.x) / (e.A * e.A);
      const ny = (p.y - e.center.y) / (e.B * e.B);
      return { p, q: P(p.x + 1000 * ny, p.y - 1000 * nx) };
    });
    const Xh = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      return homCross(s.T[i], s.T[j], tangents[k].p, tangents[k].q);
    });
    if (Xh.every(Boolean)) {
      const error = Math.abs(det3(Xh[0], Xh[1], Xh[2]));
      worst = Math.max(worst, error);
      if (error < 1e-10) theoremOK++;
      if (Xh.some((p) => Math.abs(p[2]) < 1e-12)) atInfinity++;
    }
    const c = C.claims(s);
    if (g.M.every(finite) && g.line) {
      finiteCrossings++;
      if (g.M.every((p) => lineDistance(p, g.line.p, g.line.q) / scale < 1e-9)) drawnOK++;
      if (c.cornerLinesAreTangents) cornerIsTangent++;
      if (c.collinear && c.tangentsTouch && c.verticesOnTangents &&
          c.cornerLinesAreTangents && c.concurrent) flagsOK++;
    } else {
      guarded++;
      /* The applet's null M makes DefineLine throw; it sets NoDraw. */
      if (g.noDraw === true && bytecodeCompute(s).noDraw === true &&
          c.collinear === false) guardOK++;
    }
  }
  check(`the page's collinearity claim holds on all ${cases.length} diagrams`,
    theoremOK === cases.length, `only ${theoremOK}/${cases.length}`);
  check(`worst normalized projective collinearity error is below 1e-10 (${worst.toExponential(2)})`, worst < 1e-10);
  check(`${atInfinity} exactly parallel grid cases put a crossing at infinity`, atInfinity > 0);
  check(`${finiteCrossings} diagrams have a finite line through all three crossings`,
    drawnOK === finiteCrossings, `only ${drawnOK}/${finiteCrossings}`);
  check("A[i]A[j] is the tangent at the third point wherever the line is drawn",
    cornerIsTangent === finiteCrossings, `only ${cornerIsTangent}/${finiteCrossings}`);
  check("the core's five claim flags are true wherever the line is drawn",
    flagsOK === finiteCrossings, `only ${flagsOK}/${finiteCrossings}`);
  check(`the ${guarded} near-parallel diagrams are hidden by NoDraw, as in the applet`,
    guardOK === guarded && guarded > 0, `only ${guardOK}/${guarded}`);
}

/* ------------------ 4. the Pascal hexagon the page invokes, and circle cases */

{
  const hexagonErrors = [];
  let hexagonDiagrams = 0;
  /* P0,P1 → T0; P2,P3 → T1; P4,P5 → T2, in that cyclic order. The sides then
     alternate tangent, chord, tangent, chord, tangent, chord; Pascal's three
     opposite-side intersections must tend to the applet's M points. Well-
     separated random diagrams avoid the ill-conditioned parallel cases. */
  const hexRnd = rng(2026);
  const hexStates = [C.start({}), ...Array.from({ length: 120 }, () => randomState(hexRnd))];
  for (const s of hexStates) {
    const e = C.ellipseFrom(s.V);
    const angles = s.angles || C.START_ANGLES;
    const eps = 1e-5;
    const pt = (t) => C.pointAt(e, t);
    const H = [
      pt(angles[0] + eps), pt(angles[0] - eps),
      pt(angles[1] + eps), pt(angles[1] - eps),
      pt(angles[2] + eps), pt(angles[2] - eps),
    ];
    const intersectPoints = (a, b, c, d) => {
      /* Independent solve, not the applet's Cramer arrangement. */
      const den = (b.y - a.y) * (d.x - c.x) - (b.x - a.x) * (d.y - c.y);
      if (Math.abs(den) < 1e-12) return null;
      const u = ((a.x - c.x) * (d.y - c.y) - (a.y - c.y) * (d.x - c.x)) / den;
      return P(a.x + u * (b.x - a.x), a.y + u * (b.y - a.y));
    };
    const X = [
      intersectPoints(H[0], H[1], H[3], H[4]), // t0 ∩ T1T2 = M1
      intersectPoints(H[1], H[2], H[4], H[5]), // T0T1 ∩ t2 = M0
      intersectPoints(H[2], H[3], H[5], H[0]), // t1 ∩ T2T0 = M2
    ];
    if (!X.every(finite)) continue;
    const g = C.compute(s);
    const scale = scaleOf(s);
    if (!g.M.every(finite) ||
        g.M.some((p) => Math.abs(p.x) > 25 * scale || Math.abs(p.y) > 25 * scale)) continue;
    hexagonDiagrams++;
    hexagonErrors.push(collinearError(X[0], X[1], X[2]) / (scale * scale));
    for (let i = 0; i < 3; i++) {
      const want = g.M[i === 0 ? 1 : i === 1 ? 0 : 2];
      hexagonErrors.push(dist(X[i], want) / scale);
    }
  }
  const worstHex = Math.max(...hexagonErrors);
  check(`coalescing Pascal hexagon agrees with the applet on ${hexagonDiagrams} diagrams`,
    hexagonDiagrams >= 100 && worstHex < 1e-3, `worst ${worstHex}`);

  /* A circle is a conic too, and an affine image of it is this ellipse. */
  const circleV = [P(100, 210), P(300, 210), P(300, 10), P(100, 10)];
  const circleE = bytecodeEllipse(circleV);
  const angles = [-2.5, -0.7, 1.3];
  const circle = {
    view: { width: 400, height: 300 }, V: circleV,
    T: angles.map((t) => bytecodeEllipseAt(circleE, t)), explored: false, names: true,
  };
  const cg = C.compute(circle);
  check("the circle case has three finite crossings and a result line",
    cg.M.every(finite) && Boolean(cg.line) && C.claims(circle).collinear);

  const map = (p) => P(200 + 1.5 * p.x + 0.35 * p.y, 150 + 0.2 * p.x + 0.75 * p.y);
  const base = angles.map((t) => P(60 * Math.cos(t), 60 * Math.sin(t)));
  const tangents = base.map((p) => {
    const t = bytecodeCircleTangent(P((p.x * 1000) / 60, (p.y * 1000) / 60));
    return { p: map(p), q: map(P((t.x * 60) / 1000, (t.y * 60) / 1000)) };
  });
  const corner = (i, j) => bytecodeIntersect(tangents[i].p, tangents[i].q,
    tangents[j].p, tangents[j].q);
  const A = [corner(1, 2), corner(2, 0), corner(0, 1)];
  const crosses = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3;
    return bytecodeIntersect(map(base[i]), map(base[j]), A[i], A[j]);
  });
  const affScale = Math.max(1, ...A.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
  check("an affine image of a circle keeps the three crossings collinear",
    crosses.every(finite) && collinearError(crosses[0], crosses[1], crosses[2]) / (affScale * affScale) < 1e-9);
}

/* ------------------------------- 5. dragging, guards and edge cases */

{
  const rnd = rng(97);
  let snapped = true, mirrored = true, movedTouches = true;
  for (let n = 0; n < 180; n++) {
    const s = n === 0 ? C.start({}) : randomState(rnd);
    const p = P(180 + rnd() * 60, 90 + rnd() * 100);
    const i = n % 3;
    if (!closePoint(C.keepOnEllipse(C.ellipseFrom(s.V), p),
      bytecodeKeepOnEllipse(bytecodeEllipse(s.V), p), 1e-6)) snapped = false;

    const cornerIndex = n % 4;
    const q = P(s.V[cornerIndex].x + (rnd() - 0.5) * 30,
      s.V[cornerIndex].y + (rnd() - 0.5) * 30);
    const Vgot = C.maintainRect(s.V, cornerIndex, q);
    const Vwant = bytecodeMaintainRect(s.V, cornerIndex, q);
    if (!Vgot.every((v, k) => closePoint(v, Vwant[k], 1e-9))) mirrored = false;

    const after = C.move(s, "V" + cornerIndex, q);
    const e2 = bytecodeEllipse(Vwant);
    if (!after.V.every((v, k) => closePoint(v, Vwant[k], 1e-9)) ||
        !after.T.every((v, k) => closePoint(v, bytecodeKeepOnEllipse(e2, s.T[k]), 1e-6)))
      movedTouches = false;
  }
  check("KeepOnEllipse matches the applet's signed-angle snap", snapped);
  check("MaintainRect mirrors frame corners exactly like CTKEllipse", mirrored);
  check("moving a frame corner keeps all three touches on the new ellipse", movedTouches);

  const s = C.start({});
  const p = P(s.T[2].x + 5, s.T[2].y - 9);
  const after = C.move(s, "T3", p);
  check("moving a touch point uses KeepOnEllipse",
    closePoint(after.T[2], bytecodeKeepOnEllipse(bytecodeEllipse(after.V), p), 1e-6));
  check("a move never changes the input position",
    closePoint(s.T[0], bytecodeEllipseAt(bytecodeEllipse(s.V), C.START_ANGLES[0]), 1e-9));
  equal("the seven draggable handles are the applet's four corners and three touches",
    C.legalMoves(), ["V0", "V1", "V2", "V3", "T1", "T2", "T3"]);

  /* Coincident touches make a NaN intersection: the applet's M stays null
     and DefineLine's null argument sets NoDraw. */
  const coincident = { ...s, T: s.T.map((q) => P(q.x, q.y)) };
  coincident.T[1] = { ...coincident.T[0] };
  const degenerate = C.compute(coincident), wantDegenerate = bytecodeCompute(coincident);
  check("coincident touches give NaN intersections, as in the applet",
    Number.isNaN(degenerate.vertices[2].x) && Number.isNaN(wantDegenerate.A[2].x));
  check("a degenerate triangle has no crossings, no line and NoDraw set",
    degenerate.M.some((p) => p === null) && degenerate.line === null &&
    degenerate.noDraw === true && wantDegenerate.noDraw === true);
  check("the core's collinearity claim is false for a degenerate triangle",
    C.claims(coincident).collinear === false);

  const near = C.clampCorner(P(200, 150), s);
  check("clampCorner refuses a collapse onto the centre lines (PointIsGood)",
    Math.abs(near.x - 200) >= 11 && Math.abs(near.y - 150) >= 11);
  const out = C.clamp(P(-100, 999), s);
  check("clamp keeps handles on the board",
    out.x >= 6 && out.x <= 394 && out.y >= 6 && out.y <= 294);
  check("the status describes crossings without claiming a win",
    /Check the theorem/.test(C.describe(s)) && C.result(s) === null);
  check("the status changes once the theorem has been checked",
    /one straight line/.test(C.describe({ ...s, explored: true })));
  const pos = C.position(s);
  check("the saved position is plain board-unit data",
    Array.isArray(pos.V) && Array.isArray(pos.T) && Array.isArray(pos.M) &&
    pos.M.every(finite) && finite(pos.S) &&
    pos.explored === false && pos.names === true);
}

done("ttts-in-ellipse");

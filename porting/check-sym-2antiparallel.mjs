#!/usr/bin/env node
"use strict";

/*
 * Logic test for sym-2antiparallel/sym-2antiparallel-core.js.
 *
 *   node porting/check-sym-2antiparallel.mjs
 *
 * The core is compared with a second transcription of the applet's own method
 * (GetSymmedian, GetAntiparallel with Perp, GetParallelTo and Intersect, written
 * with different algebra) over 20,000 random triangles. Then every claim on the
 * page is tried on those triangles: the lines are antiparallel (the corners of
 * the cut-off triangle are concyclic with the other two), the symmedian bisects
 * the antiparallel to AB (TU = TV), TR = TN, TL = TV, TM = TU, MR = LN for every
 * position of T, MR = TM + TR, and all three antiparallels equal at the
 * symmedian point.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sym-2antiparallel/sym-2antiparallel-core.js", "Sym2antiparallelCore");

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rp = () => ({ x: 20 + 360 * rnd(), y: 20 + 260 * rnd() });
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, tol = 1e-6) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const area2 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("applet start A", s.A, { x: 100, y: 220 });
  equal("applet start B", s.B, { x: 300, y: 230 });
  check("applet start C", near(s.C.x, 250) && near(s.C.y, 150 - 100 * Math.sin(Math.PI / 3)));
  equal("T starts at 0.4 of the way along CS", s.t, 0.4);
  check("names and hint on at the start", s.names === true && s.hint === true);
  const m = C.measurements(s);
  check("the start is a triangle", !m.degenerate);
  // T is C + 0.4 (S - C)
  check("T at 0.4", nearP(m.T, { x: s.C.x + 0.4 * (m.S.x - s.C.x), y: s.C.y + 0.4 * (m.S.y - s.C.y) }));
  check("S lies on AB", Math.abs(area2(s.A, s.B, m.S)) < 1e-6);
  check("start: MR = LN = UV only at K, not here", m.equalMRLN && !m.allEqual);
  const flat = C.measurements({ A: { x: 0, y: 0 }, B: { x: 10, y: 10 }, C: { x: 20, y: 20 }, t: 0.4 });
  check("collinear corners are degenerate", flat.degenerate === true);
  const moved = C.withPoint(s, "A", { x: 50, y: 60 });
  equal("moving A leaves the old position alone", s.A, { x: 100, y: 220 });
  equal("moving A", moved.A, { x: 50, y: 60 });
  equal("moving A keeps t", moved.t, 0.4);
  const mt = C.measurements(s);
  const t2 = C.withPoint(s, "T", { x: mt.S.x, y: mt.S.y });
  check("dragging T onto S makes t = 1", near(t2.t, 1));
  const off = C.withPoint(s, "T", { x: 0, y: 0 });
  check("T stays on the line CS when dragged anywhere", Math.abs(area2(s.C, mt.S, C.tPoint(off))) < 1e-6);
  const o = C.withOptions(s, { names: false });
  check("options change only themselves", o.names === false && o.hint === true && s.names === true);
}

/* ---------------------------------- 2. the applet's own method, a second time */

// GetAntiparallel as the bytecode has it: circumcentre by solving the two
// perpendicular-bisector equations, Perp(P, O) gives a point P + 10 (dy, -dx)
// where (dx, dy) = O - P... the tangent is perpendicular to PO either way,
// GetParallelTo(T, ...) is the line through T with that direction, and
// Intersect meets it with PQ and PR through determinants.
function appletCircumcenter(a, b, c) {
  // |O-a|^2 = |O-b|^2 and |O-a|^2 = |O-c|^2: two linear equations.
  const a1 = 2 * (b.x - a.x), b1 = 2 * (b.y - a.y), c1 = b.x ** 2 + b.y ** 2 - a.x ** 2 - a.y ** 2;
  const a2 = 2 * (c.x - a.x), b2 = 2 * (c.y - a.y), c2 = c.x ** 2 + c.y ** 2 - a.x ** 2 - a.y ** 2;
  const det = a1 * b2 - a2 * b1;
  return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
}
function appletPerp(p1, p2) { // Perp(p1, p2): line from p1 to p3
  return [p1, { x: p1.x + (p2.y - p1.y) * 10, y: p1.y - (p2.x - p1.x) * 10 }];
}
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p2.y - p1.y, b1 = p1.x - p2.x, c1 = a1 * p1.x + b1 * p1.y;
  const a2 = p4.y - p3.y, b2 = p3.x - p4.x, c2 = a2 * p3.x + b2 * p3.y;
  const det = a1 * b2 - a2 * b1;
  return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
}
function appletAnti(P, Q, R, X) {
  const O = appletCircumcenter(P, Q, R);
  const [m1, m2] = appletPerp(P, O);
  const X2 = { x: X.x + (m2.x - m1.x), y: X.y + (m2.y - m1.y) }; // GetParallelTo
  return [appletIntersect(X, X2, P, Q), appletIntersect(X, X2, P, R)];
}
function appletSymmedian(c, a, b) {
  let l4 = (c.x - a.x) ** 2 + (c.y - a.y) ** 2, l6 = (c.x - b.x) ** 2 + (c.y - b.y) ** 2;
  const l8 = l4 + l6;
  l4 /= l8; l6 /= l8;
  return { x: l6 * a.x + l4 * b.x, y: l6 * a.y + l4 * b.y };
}

const N = 20000;
const samples = [];
while (samples.length < N) {
  const A = rp(), B = rp(), Cc = rp();
  if (Math.abs(area2(A, B, Cc)) < 2000) continue;       // keep them fat enough for tight tolerances
  samples.push({ A, B, C: Cc, t: -0.5 + 2 * rnd(), names: true, hint: true });
}

{
  let bad = 0;
  for (const s of samples) {
    const m = C.measurements(s);
    const S = appletSymmedian(s.C, s.A, s.B);
    const T = { x: s.C.x + s.t * (S.x - s.C.x), y: s.C.y + s.t * (S.y - s.C.y) };
    const [U, V] = appletAnti(s.C, s.A, s.B, T);
    const [R, M] = appletAnti(s.A, s.B, s.C, T);
    const [L, Nn] = appletAnti(s.B, s.C, s.A, T);
    const ok = nearP(m.S, S) && nearP(m.T, T) && nearP(m.U, U) && nearP(m.V, V) &&
      nearP(m.R, R) && nearP(m.M, M) && nearP(m.L, L) && nearP(m.N, Nn);
    if (!ok) bad++;
  }
  check(`core agrees with the applet's method on ${N} triangles`, bad === 0, `${bad} differ`);
}

/* ------------------------------------------- 3. the page's claims, every one */

{
  // (a) antiparallel: AR * AB = AM * AC (power of the point A for the circle
  // through B, C, M, R) with R on line AB and M on line AC, same side.
  let bad = 0;
  const dotv = (o, p, q) => (p.x - o.x) * (q.x - o.x) + (p.y - o.y) * (q.y - o.y);
  for (const s of samples) {
    const m = C.measurements(s);
    const okA = near(dotv(s.A, m.R, s.B), dotv(s.A, m.M, s.C), 1e-6);
    const okB = near(dotv(s.B, m.L, s.C) * 1, dotv(s.B, m.N, s.A) * 1, 1e-6);
    const okC = near(dotv(s.C, m.U, s.A), dotv(s.C, m.V, s.B), 1e-6);
    // the line through T also really passes through R, M (collinear with T)
    const col = Math.abs(area2(m.R, m.M, m.T)) < 1e-6 * 1e5 && Math.abs(area2(m.L, m.N, m.T)) < 1e-6 * 1e5 &&
      Math.abs(area2(m.U, m.V, m.T)) < 1e-6 * 1e5;
    if (!(okA && okB && okC && col)) bad++;
  }
  check("the three lines through T are antiparallels (AR.AB = AM.AC, and so on)", bad === 0, `${bad} fail`);
}

{
  // (b) the symmedian bisects the antiparallel to AB, so TU = TV; T is the midpoint of UV.
  let bad = 0, mid = 0;
  for (const s of samples) {
    const m = C.measurements(s);
    if (!near(m.len.TU, m.len.TV, 1e-6)) bad++;
    if (!nearP(m.T, { x: (m.U.x + m.V.x) / 2, y: (m.U.y + m.V.y) / 2 }, 1e-6)) mid++;
  }
  check("TU = TV for every T on the symmedian", bad === 0, `${bad} fail`);
  check("T is the midpoint of UV", mid === 0);
}

{
  // (c) the isosceles triangles: TR = TN, TL = TV, TM = TU, hence TM = TL.
  let a = 0, b = 0, c = 0, e = 0;
  for (const s of samples) {
    const { len } = C.measurements(s);
    if (!near(len.TR, len.TN, 1e-6)) a++;
    if (!near(len.TL, len.TV, 1e-6)) b++;
    if (!near(len.TM, len.TU, 1e-6)) c++;
    if (!near(len.TM, len.TL, 1e-6)) e++;
  }
  check("TR = TN", a === 0, `${a} fail`);
  check("TL = TV", b === 0, `${b} fail`);
  check("TM = TU", c === 0, `${c} fail`);
  check("the pieces cut by the symmedian: TM = TL", e === 0, `${e} fail`);
}

{
  // (d) MR = LN everywhere on the symmedian line (t from -0.5 to 1.5), and the
  // sum MR = TM + TR whenever T is between M and R.
  let bad = 0, sums = 0, between = 0;
  for (const s of samples) {
    const m = C.measurements(s);
    if (!near(m.len.MR, m.len.LN, 1e-6)) bad++;
    const dot = (m.M.x - m.T.x) * (m.R.x - m.T.x) + (m.M.y - m.T.y) * (m.R.y - m.T.y);
    if (dot <= 0) {
      between++;
      if (!near(m.len.MR, m.len.TM + m.len.TR, 1e-6)) sums++;
    }
  }
  check("MR = LN for every position of T on the symmedian", bad === 0, `${bad} fail`);
  check("MR = TM + TR when T lies between M and R", sums === 0 && between > 1000, `${sums} fail of ${between}`);
}

{
  // (e) at the symmedian point K all three antiparallels are equal; elsewhere
  // UV differs from MR (the claim is about K, not about every T).
  let bad = 0, other = 0, tested = 0;
  for (const s of samples) {
    const t = C.tOfSymmedianPoint(s);
    const atK = Object.assign({}, s, { t });
    const m = C.measurements(atK);
    if (!(near(m.len.MR, m.len.LN, 1e-6) && near(m.len.LN, m.len.UV, 1e-6))) bad++;
    const m0 = C.measurements(s);
    if (Math.abs(t - s.t) > 0.05 && Math.abs(m0.len.UV - m0.len.MR) > 1e-3) other++;
    tested++;
  }
  check("all three antiparallels through K are equal", bad === 0, `${bad} fail`);
  check("away from K the third antiparallel is generally different", other > tested * 0.9, `${other} of ${tested}`);
}

{
  // (f) the symmedian: S is on AB with AS:SB = CA^2:CB^2, and CS is the mirror
  // of the median in the bisector (equal angles with the sides swapped).
  let bad = 0, bad2 = 0;
  for (const s of samples.slice(0, 5000)) {
    const S = C.symmedianFoot(s.C, s.A, s.B);
    const as = d(s.A, S), sb = d(S, s.B), ca = d(s.C, s.A), cb = d(s.C, s.B);
    if (!near(as / sb, (ca * ca) / (cb * cb), 1e-6)) bad++;
    // Isogonal: sin(ACS)/sin(SCB) = CA... for the symmedian, AS/SB = (CA sin ACS)/(CB sin SCB),
    // and the symmedian satisfies sin(ACS)/sin(SCB) = CA/CB.
    const ang = (o, p, q) => Math.abs(Math.atan2(area2(o, p, q), (p.x - o.x) * (q.x - o.x) + (p.y - o.y) * (q.y - o.y)));
    if (!near(Math.sin(ang(s.C, s.A, S)) / Math.sin(ang(s.C, S, s.B)), ca / cb, 1e-5)) bad2++;
  }
  check("AS : SB = CA^2 : CB^2", bad === 0, `${bad} fail`);
  check("the symmedian is the isogonal of the median", bad2 === 0, `${bad2} fail`);
}

{
  // (g) the circumcentre helper, and the "meet on the symmedian" wording: the
  // symmedian point K is on the symmedian from B as well.
  let bad = 0, bad2 = 0;
  for (const s of samples.slice(0, 5000)) {
    const O = C.circumcenter(s.A, s.B, s.C);
    if (!(near(d(O, s.A), d(O, s.B), 1e-6) && near(d(O, s.A), d(O, s.C), 1e-6))) bad++;
    const K = C.symmedianPoint(s);
    const S3 = C.symmedianFoot(s.B, s.C, s.A);
    if (Math.abs(area2(s.B, S3, K)) > 1e-6 * 1e5) bad2++;
  }
  check("circumcentre is equidistant from the corners", bad === 0);
  check("the three symmedians meet in K", bad2 === 0, `${bad2} fail`);
}

/* ------------------------------ 4. the edges: T off the segment, thin triangles */

{
  // Beyond S (t > 1) and before C (t < 0) the equal-length claim still holds
  // (counted in (d)). A very flat triangle must not produce NaN.
  const s = { A: { x: 10, y: 150 }, B: { x: 390, y: 152 }, C: { x: 200, y: 145 }, t: 0.4, names: true, hint: true };
  const m = C.measurements(s);
  check("a flat triangle gives finite numbers", !m.degenerate && Object.values(m.len).every(Number.isFinite));
}

done("sym-2antiparallel");

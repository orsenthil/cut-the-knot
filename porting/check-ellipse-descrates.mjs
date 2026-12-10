#!/usr/bin/env node
"use strict";

/*
 * Logic test for ellipse-descrates/ellipse-descrates-core.js.
 *
 *   node porting/check-ellipse-descrates.mjs
 *
 * The first half writes the construction's own arithmetic out a second time,
 * literally (CTKEllipse.EllipseAt / KeepOnEllipse / MaintainRect,
 * GeoSDoub.Intersect by its IntersectX / IntersectY circle-and-line cases,
 * Rotate, Dist, CTKGeometryPlus.Midpoint / Prorate / DrawLine and its
 * InsideTest, and the Compute step that picks the nearer cut, rotates it a
 * quarter turn and mixes coordinates), then compares the core with it over
 * hundreds of ellipses and parameter values.
 *
 * The second half checks every claim of the "Between Major and Minor
 * Circles" page: P(t) = (a cos t, b sin t) is read off A(t) on the major
 * circle and B(t) on the minor circle; both circles touch the ellipse at
 * its vertices; triangle ABP is right-angled at P and M, the midpoint of
 * AB, satisfies MA = MB = MP, OM = (a+b)/2 and MP = |a-b|/2; for a > b the
 * direction M->P is -arg(zM); zP = (a+b)/2 e^{it} + (a-b)/2 e^{-it}; OA is
 * perpendicular to OA' (and OB to OB'); PP' and QQ' are the conjugate
 * diameters for parameters a quarter turn apart. One claim needs a
 * correction: PP' and QQ' are perpendicular not only on the axes — for a
 * circle (a = b) they are perpendicular at every parameter, which the test
 * exhibits directly.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ellipse-descrates/ellipse-descrates-core.js", "EllipseDescratesCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) =>
  finite(p) && finite(q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const dot2 = (a, b) => a.x * b.x + a.y * b.y;
const sub2 = (a, b) => P(a.x - b.x, a.y - b.y);

/* --------------------------------- the construction's own arithmetic, again */

/* GeoSDoub.Dist / SqDist. */
const appletSqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const appletDist = (a, b) => Math.sqrt(appletSqDist(a, b));

/* CTKEllipse(MoveablePoint[]) and EllipseUpdated, literal. */
function appletEllipse(V) {
  const center = P((V[0].x + V[1].x) / 2, (V[1].y + V[2].y) / 2);
  return { center, inf: P(center.x + 200, center.y),
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2 };
}

/* CTKEllipse.EllipseAt(t), literal. */
function appletEllipseAt(e, t) {
  return P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
}

/* GeoSDoub.FindOrientation and ComputeSignedAngle, literal (cosine clamped
   only against rounding, where the original would produce NaN). */
function appletOrientation(a, b, c) {
  const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return s > 0 ? 1 : -1;
}
function appletSignedAngle(a, b, c) {
  const v = (appletSqDist(a, b) + appletSqDist(a, c) - appletSqDist(b, c)) /
    (2 * appletDist(a, b) * appletDist(a, c));
  const cl = Math.max(-1, Math.min(1, v));
  return appletOrientation(a, b, c) === 1 ? Math.acos(cl) : -Math.acos(cl);
}

/* CTKEllipse.KeepOnEllipse, literal. */
function appletKeepOnEllipse(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  const onUnitCircle = P(e.center.x + u.x, e.center.y + u.y);
  return appletEllipseAt(e, appletSignedAngle(e.center, e.inf, onUnitCircle));
}

/* CTKEllipse.MaintainRect(p), literal, following each of the four branches. */
function appletMaintainRect(V, index, p) {
  const center = appletEllipse(V).center;
  const dx = center.x - p.x, dy = center.y - p.y;
  const v = V.map((q) => P(q.x, q.y));
  v[index] = P(p.x, p.y); // the mover has already moved the point itself
  const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
  if (index === 0) {
    set(1, center.x + dx, center.y - dy);
    set(2, center.x + dx, center.y + dy);
    set(3, center.x - dx, center.y + dy);
  } else if (index === 1) {
    set(0, center.x + dx, center.y - dy);
    set(2, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y + dy);
  } else if (index === 2) {
    set(0, center.x + dx, center.y + dy);
    set(1, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y - dy);
  } else {
    set(0, center.x - dx, center.y + dy);
    set(1, center.x + dx, center.y + dy);
    set(2, center.x + dx, center.y - dy);
  }
  return v;
}

/* CTKGeometryPlus.Prorate(p, anchor, d), literal: p + (d/dist)(anchor-p). */
function appletProrate(p, anchor, d) {
  const len = appletDist(p, anchor);
  if (len < 0.1) return P(p.x, p.y);
  const k = d / len;
  return P(p.x + (anchor.x - p.x) * k, p.y + (anchor.y - p.y) * k);
}

/* GeoSDoub.Rotate(centre, point, angle, direction), literal. */
function appletRotate(centre, point, angle, direction) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return P(centre.x + cs * (point.x - centre.x) - direction * sn * (point.y - centre.y),
    centre.y + direction * sn * (point.x - centre.x) + cs * (point.y - centre.y));
}

/* CTKGeometryPlus.Midpoint(a, b), literal. */
function appletMidpoint(a, b) {
  return P((a.x + b.x) / 2, (a.y + b.y) / 2);
}

/* GeoSDoub.IntersectX(line, circle), literal. */
function appletIntersectX(l, c) {
  const m = (l.p.x - l.q.x) / (l.p.y - l.q.y);
  const s4 = l.q.x - m * l.q.y;
  const s6 = m * m + 1;
  const s8 = m * (s4 - c.center.x) - c.center.y;
  const s10 = c.center.y * c.center.y + (s4 - c.center.x) ** 2 - c.radius * c.radius;
  const disc = s8 * s8 - s6 * s10;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-s8 + root) / s6, y2 = (-s8 - root) / s6;
  return [P(m * y1 + s4, y1), P(m * y2 + s4, y2)];
}

/* GeoSDoub.IntersectY(line, circle), literal. */
function appletIntersectY(l, c) {
  const m = (l.p.y - l.q.y) / (l.p.x - l.q.x);
  const s4 = l.q.y - m * l.q.x;
  const s6 = m * m + 1;
  const s8 = m * (s4 - c.center.y) - c.center.x;
  const s10 = c.center.x * c.center.x + (s4 - c.center.y) ** 2 - c.radius * c.radius;
  const disc = s8 * s8 - s6 * s10;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-s8 + root) / s6, x2 = (-s8 - root) / s6;
  return [P(x1, m * x1 + s4), P(x2, m * x2 + s4)];
}

/* GeoSDoub.Intersect(circle, line): the X case when the line moves in y. */
function appletIntersectCircleLine(c, l) {
  if (Math.abs(l.p.y - l.q.y) > 1) return appletIntersectX(l, c);
  if (Math.abs(l.p.x - l.q.x) > 1) return appletIntersectY(l, c);
  return null;
}

/* InsideTest.IsInside(p, a, b): dot(p-a, p-b) <= 0. */
function appletInside(p, a, b) {
  return dot2(sub2(p, a), sub2(p, b)) <= 0;
}

/* CTKGeometryPlus.DrawLine(p, q, r), literal choice of the one segment. */
function appletDrawSpan(p, q, r) {
  if (appletInside(q, p, r)) return [p, r];
  if (appletInside(r, p, q)) return [p, q];
  return [q, r];
}

/* EllipseDescratesCanvas.Compute, literal. */
function appletCompute(state) {
  const e = appletEllipse(state.V);
  const big = { center: e.center, radius: e.A };
  const small = { center: e.center, radius: e.B };
  const Pt = state.P;
  const hitsB = appletIntersectCircleLine(big,
    { p: Pt, q: P(Pt.x, Pt.y - 10) });
  const Pb = appletDist(hitsB[0], Pt) > appletDist(hitsB[1], Pt) ? hitsB[1] : hitsB[0];
  const hitsS = appletIntersectCircleLine(small,
    { p: Pt, q: P(Pt.x - 100, Pt.y) });
  const Ps = appletDist(hitsS[0], Pt) > appletDist(hitsS[1], Pt) ? hitsS[1] : hitsS[0];
  const M = appletMidpoint(Pb, Ps);
  const Qb = appletRotate(e.center, Pb, Math.PI / 2, 1);
  const Qs = appletRotate(e.center, Ps, Math.PI / 2, 1);
  const Q = P(Qb.x, Qs.y);
  const Pp = appletProrate(Pt, e.center, 2 * appletDist(big.center, Pt));
  const Qp = appletProrate(Q, e.center, 2 * appletDist(big.center, Q));
  return { e, P: Pt, Pb, Ps, M, Qb, Qs, Q, Pp, Qp,
    radiusSpan: appletDrawSpan(e.center, Pb, Ps),
    conjugateSpan: appletDrawSpan(e.center, Qb, Qs) };
}

/* ------------------------------------------------------------- test helpers */

/** Rectangle V0..V3 with centre (200,150) and half-axes a,b. */
function rect(a, b) {
  return [P(200 - a, 150 + b), P(200 + a, 150 + b),
    P(200 + a, 150 - b), P(200 - a, 150 - b)];
}

function config(a, b, t) {
  const V = rect(a, b);
  const e = appletEllipse(V);
  return { view: { width: 400, height: 300 }, V, P: appletEllipseAt(e, t),
    names: false, conjugate: false, explored: false };
}

function configurations() {
  const out = [];
  for (const a of [30, 50, 80, 110, 160]) {
    for (const b of [20, 30, 60, 75]) {
      for (let i = 0; i < 24; i++) {
        const t = -Math.PI + ((i + 0.5) * Math.PI * 2) / 24;
        out.push(config(a, b, t));
      }
    }
  }
  return out;
}

const ALL = configurations();

/* ----------------------------------------------------- 1. the starting state */

{
  const s = C.start({});
  const e = C.ellipseFrom(s.V);
  check("start builds the 400x300 bounding rectangle a=160, b=75 about (200,150)",
    s.V.length === 4 && e.center.x === 200 && e.center.y === 150 &&
    e.A === 160 && e.B === 75, JSON.stringify(s.V));
  const wantP = appletEllipseAt(appletEllipse(s.V), C.START_ANGLE);
  check("start puts P at EllipseAt(-3π/4)", closePoint(s.P, wantP, 1e-12));
  check("both boxes start switched off", s.names === false && s.conjugate === false);
  check("an unexplored illustration is not done yet", C.result(s) === null);
  check("explored reads as done", C.result({ ...s, explored: true }) === "done");
  const pos = C.position(s);
  check("the saved position is plain board-unit data",
    Array.isArray(pos.V) && finite(pos.P) && finite(pos.Pb) && finite(pos.M) &&
    finite(pos.Q) && finite(pos.Qp) && pos.explored === false);
}

/* --------------- 2. second transcription of the construction, everywhere */

{
  const names = ["Pb", "Ps", "M", "Qb", "Qs", "Q", "Pp", "Qp"];
  const ok = Object.fromEntries(names.map((n) => [n, 0]));
  let spanOk = 0, conjSpanOk = 0, n = 0;
  for (const state of ALL) {
    const g = C.compute(state), a = appletCompute(state);
    const tol = 1e-6;
    n++;
    for (const name of names) if (closePoint(g[name], a[name], tol)) ok[name]++;
    if (g.radiusSpan && a.radiusSpan &&
        closePoint(g.radiusSpan[0], a.radiusSpan[0], tol) &&
        closePoint(g.radiusSpan[1], a.radiusSpan[1], tol)) spanOk++;
    if (g.conjugateSpan && a.conjugateSpan &&
        closePoint(g.conjugateSpan[0], a.conjugateSpan[0], tol) &&
        closePoint(g.conjugateSpan[1], a.conjugateSpan[1], tol)) conjSpanOk++;
  }
  for (const name of names) {
    check(`core ${name} equals the literal construction in all ${n} configurations`,
      ok[name] === n, `${ok[name]}/${n}`);
  }
  check(`core radius span equals DrawLine's choice in all ${n} configurations`,
    spanOk === n, `${spanOk}/${n}`);
  check(`core conjugate span equals DrawLine's choice in all ${n} configurations`,
    conjSpanOk === n, `${conjSpanOk}/${n}`);
}

/* -------------------------------------------- 3. the page's claims, measured */

{
  const flags = [
    "fromComponents", "aOnMajor", "bOnMinor", "pOnEllipse", "rightAtP",
    "mMidpoint", "circumcentre", "oa", "ob", "om", "mp",
    "complexFormula", "touchAtVertices", "qFromComponents", "qpFormula",
    "qParamShift", "oaPerpOap", "obPerpObp", "qOnEllipse", "qbOnMajor",
    "qsOnMinor", "antipodes", "perpendicularCharacterised", "apollonius1",
  ];
  const count = Object.fromEntries(flags.map((f) => [f, 0]));
  let angleOk = 0, angleN = 0;
  for (const state of ALL) {
    const c = C.claims(state);
    for (const f of flags) if (c[f]) count[f]++;
    if (Math.abs(c.a - c.b) > C.EPS) { angleN++; if (c.angleClaim) angleOk++; }
    if (!C.allClaims(c)) count.__all = (count.__all || 0) + 1;
  }
  const n = ALL.length;
  for (const f of flags) {
    check(`claim ${f} holds in all ${n} configurations`, count[f] === n, `${count[f]}/${n}`);
  }
  check(`the direction of M->P is -arg(zM) (or π-arg(zM) when b>a) in all ${angleN} non-circle configurations`,
    angleOk === angleN, `${angleOk}/${angleN}`);
  check("every claim holds together in all configurations", !count.__all, `${count.__all || 0} failures`);
  check("the perpendicular claim is characterised, not blindly true",
    ALL.every((s) => C.claims(s).perpendicularCharacterised));
}

/* ------------------------- 4. the page's formulas, measured directly */

{
  let aOk = 0, bOk = 0, qOk = 0, omOk = 0, mpOk = 0, angleOk = 0, cplxOk = 0,
    dotOk = 0, perpOk = 0, n = 0;
  for (const a of [25, 50, 90, 140]) {
    for (const b of [18, 35, 60, 100]) {
      const V = rect(a, b), e = appletEllipse(V), O = e.center;
      for (let i = 0; i < 36; i++) {
        const t = -Math.PI + ((i + 0.5) * Math.PI * 2) / 36;
        const state = config(a, b, t);
        const g = C.compute(state);
        if (closePoint(g.Pb, P(O.x + a * Math.cos(t), O.y + a * Math.sin(t)), 1e-6)) aOk++;
        if (closePoint(g.Ps, P(O.x + b * Math.cos(t), O.y + b * Math.sin(t)), 1e-6)) bOk++;
        if (closePoint(g.Q, P(O.x - a * Math.sin(t), O.y + b * Math.cos(t)), 1e-6)) qOk++;
        if (close(dist(O, g.M), (a + b) / 2, 1e-6)) omOk++;
        if (close(dist(g.M, g.P), Math.abs(a - b) / 2, 1e-6)) mpOk++;
        const wantAngle = a > b ? -t : Math.PI - t;
        const gotAngle = Math.atan2(g.P.y - g.M.y, g.P.x - g.M.x);
        if (Math.abs(wrap(gotAngle - wantAngle)) < 1e-6) angleOk++;
        const cplx = P(
          O.x + ((a + b) / 2) * Math.cos(t) + ((a - b) / 2) * Math.cos(t),
          O.y + ((a + b) / 2) * Math.sin(t) - ((a - b) / 2) * Math.sin(t));
        if (closePoint(g.P, cplx, 1e-6)) cplxOk++;
        const wantDot = (b * b - a * a) * Math.sin(t) * Math.cos(t);
        if (close(dot2(sub2(g.P, O), sub2(g.Q, O)), wantDot, 1e-4)) dotOk++;
        const perpendicular = Math.abs(dot2(sub2(g.P, O), sub2(g.Q, O))) < 1e-6;
        if (perpendicular === (Math.abs(Math.sin(2 * t)) < 1e-9)) perpOk++;
        n++;
      }
    }
  }
  check(`A(t) = (a cos t, a sin t) on the major circle (${n} points)`, aOk === n, `${aOk}/${n}`);
  check(`B(t) = (b cos t, b sin t) on the minor circle (${n} points)`, bOk === n, `${bOk}/${n}`);
  check(`Q = (-a sin t, b cos t), a quarter turn on (${n} points)`, qOk === n, `${qOk}/${n}`);
  check(`OM = (a+b)/2 (${n} points)`, omOk === n, `${omOk}/${n}`);
  check(`MP = |a-b|/2 (${n} points)`, mpOk === n, `${mpOk}/${n}`);
  check(`direction M->P is -t when a>b, π-t when a<b (${n} points)`, angleOk === n, `${angleOk}/${n}`);
  check(`zP = (a+b)/2 e^{it} + (a-b)/2 e^{-it} (${n} points)`, cplxOk === n, `${cplxOk}/${n}`);
  check(`OP·OQ dot product is (b²-a²) sin t cos t (${n} points)`, dotOk === n, `${dotOk}/${n}`);
  check(`for a≠b, PP' ⟂ QQ' exactly on the axes (${n} points)`, perpOk === n, `${perpOk}/${n}`);
}

/* ------------------- 5. the one correction: a circle at every parameter */

{
  let perp = 0, n = 0;
  for (let i = 0; i < 36; i++) {
    const t = -Math.PI + ((i + 0.37) * Math.PI * 2) / 36; /* no axis values */
    const c = C.claims(config(60, 60, t));
    n++;
    if (c.diametersPerpendicular) perp++;
  }
  check(`on a circle PP' and QQ' are perpendicular at every parameter (${n} cases)`,
    perp === n, `${perp}/${n}`);
  const axis = C.claims(config(80, 30, 0));
  check("on a non-circle the axes themselves are perpendicular",
    axis.diametersPerpendicular === true && Math.abs(Math.sin(axis.t)) < 1e-12);
  const offAxis = C.claims(config(80, 30, 0.7));
  check("on a non-circle off the axes PP' and QQ' are not perpendicular",
    offAxis.diametersPerpendicular === false);
  const circOff = C.claims(config(60, 60, 0.7));
  check("the same off-axis parameter on a circle IS perpendicular (the correction)",
    circOff.diametersPerpendicular === true);
  check("Apollonius OP²+OQ²=a²+b² holds on the circle too",
    circOff.apollonius1 === true);
  check("the characterisation flag agrees on axes, off-axis and circle",
    axis.perpendicularCharacterised && offAxis.perpendicularCharacterised &&
    circOff.perpendicularCharacterised);
}

/* --------------------------------- 6. dragging, snapping and the guards */

{
  const rnd = rng(7729);
  let snapOk = 0, rectOk = 0, movedPOk = 0, movedVOk = 0, n = 0;
  for (let k = 0; k < 120; k++) {
    const a = 35 + rnd() * 110, b = 20 + rnd() * 55;
    const state = config(a, b, rnd() * 6.28);
    const e = appletEllipse(state.V);
    n++;
    const p = P(150 + rnd() * 110, 90 + rnd() * 120);
    if (closePoint(C.keepOnEllipse(e, p), appletKeepOnEllipse(e, p), 1e-6)) snapOk++;
    const corner = k % 4;
    const q = P(state.V[corner].x + (rnd() - 0.5) * 30, state.V[corner].y + (rnd() - 0.5) * 30);
    if (C.maintainRect(state.V, corner, q).every((v, i) =>
      closePoint(v, appletMaintainRect(state.V, corner, q)[i], 1e-9))) rectOk++;

    const afterP = C.move(state, "P", p);
    if (closePoint(afterP.P, appletKeepOnEllipse(e, p), 1e-6)) movedPOk++;

    const afterV = C.move(state, "V" + corner, q);
    const Vwant = appletMaintainRect(state.V, corner, q);
    const eWant = appletEllipse(Vwant);
    const keptP = appletKeepOnEllipse(eWant, state.P);
    if (afterV.V.every((v, i) => closePoint(v, Vwant[i], 1e-9)) &&
        closePoint(afterV.P, keptP, 1e-6)) movedVOk++;
  }
  check(`KeepOnEllipse matches the signed-angle snap (${n} points)`, snapOk === n, `${snapOk}/${n}`);
  check(`MaintainRect mirrors corners exactly (${n} drags)`, rectOk === n, `${rectOk}/${n}`);
  check(`moving P snaps it onto the ellipse (${n} drags)`, movedPOk === n, `${movedPOk}/${n}`);
  check(`moving a corner reshapes and keeps P on the new ellipse (${n} drags)`,
    movedVOk === n, `${movedVOk}/${n}`);

  const s = C.start({});
  const out = C.clamp(P(-100, 999), s);
  check("clamp keeps handles on the board",
    out.x >= 6 && out.x <= 394 && out.y >= 6 && out.y <= 294);
  const nearC = C.clampCorner(P(200, 150), s);
  check("clampCorner refuses a collapse onto the centre line",
    Math.abs(nearC.x - 200) >= 11 && Math.abs(nearC.y - 150) >= 11);
  check("an unknown handle name changes nothing",
    JSON.stringify(C.move(s, "Q", P(1, 2))) === JSON.stringify(s));
  const flagged = C.move({ ...s, conjugate: true, names: true }, "P", P(250, 100));
  check("moves preserve the names and conjugate switches",
    flagged.names === true && flagged.conjugate === true);
}

/* --------------------------------------------------- 7. degenerate pictures */

{
  /* P far outside the major circle: the vertical misses it, and the picture
     has no A, B, M or Q — but no NaNs leak into the saved position. */
  const wild = C.start({ V: rect(50, 30), P: P(400, 150) });
  const g = C.compute(wild);
  check("a point whose vertical misses the major circle has no A point", g.Pb === null);
  check("claims stay boolean-valued on that picture",
    typeof C.claims(wild).fromComponents === "boolean" &&
    C.claims(wild).fromComponents === false);
  check("the saved position carries nulls there, not NaNs",
    C.position(wild).Pb === null && C.position(wild).M === null);
  check("describe tells the player to move P back",
    /Move P/.test(C.describe(wild)));

  /* A flat ellipse: b = 0, P on the centre line. */
  const flat = C.start({ V: [P(150, 150), P(250, 150), P(250, 150), P(150, 150)],
    P: P(200, 150) });
  check("a flat ellipse is not claimed to be an ellipse picture",
    C.claims(flat).pOnEllipse === false && C.allClaims(C.claims(flat)) === false);

  /* P at a vertex: the vertical is tangent to the major circle. */
  const vertex = config(80, 30, 0);
  const gv = C.compute(vertex);
  check("at t=0, A and P coincide on the major circle's vertex",
    closePoint(gv.Pb, gv.P, 1e-9));
  check("at t=0, B is the minor circle's vertex on the same axis",
    closePoint(gv.Ps, P(230, 150), 1e-9));
  check("at t=0 the whole claim set still holds", C.allClaims(C.claims(vertex)));
}

done("ellipse-descrates");

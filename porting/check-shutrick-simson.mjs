#!/usr/bin/env node
"use strict";

/*
 * Logic test for shutrick-simson/shutrick-simson-core.js.
 *
 *   node porting/check-shutrick-simson.mjs
 *
 * Checked: the init geometry and the three applet switches; every move; then,
 * on a 24x24 grid of P,Q on the circumcircle, on the start circle all the way
 * round, and on seeded random triangles, every claim on the cut-the-knot page
 * (perpendicular antipodal Simsons, the inscribed-angle rule, the cyclic
 * quadrilateral MSVT and the angle chase in the V=A case).
 *
 * Two honest corrections to the article, both verified below. (1) Its exact
 * angle equalities — ∠PAPc = ∠PPbPc, ∠QAQb = ∠QQcQb, ∠QcMPb = 180−∠PAQ,
 * ∠SAT+∠SMT = 180° — are directed-angle equalities: they hold "modulo a
 * straight angle" (equal OR supplementary), and only in the one V=A ordering
 * the article pictures; other orderings give the equal (not supplementary)
 * form. (2) The Simson angle equals ∠PvQ only modulo a straight angle too:
 * when ∠PvQ is obtuse, the (acute) angle between the two lines is its
 * supplement. The general theorem MSVT cyclic holds on every well-formed
 * drawing. A drawing where the applet's NearestPoint short-circuits (P or Q
 * within sqrt(0.1) of a vertex) has no true Simson feet and is excluded from
 * the angle claims, as is any drawing with coincident crossings.
 *
 * The comparison group is a second, literal transcription of
 * ShutrickSimsonCanvas.Compute — Intersect, NearestPoint, InsideTest, GetLine,
 * FindOpposite, OtherVertex and GetCircle — compared with the core on every
 * drawing, including near-degenerate ones (all 900).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("shutrick-simson/shutrick-simson-core.js", "ShutrickSimsonCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const same = (a, b, tol) => (Number.isNaN(a) && Number.isNaN(b)) || close(a, b, tol);
const samePt = (p, q, tol) => Boolean(p && q) &&
  (Number.isNaN(p.x) && Number.isNaN(q.x) ? true : closePt(p, q, tol));
const deg = (r) => r * 180 / Math.PI;

/* ------------------- a second transcription of the applet, from its bytecode */

/* GeoSDoub.Intersect: solve the two line equations by Cramer's rule. */
function appletIntersect(u1, u2, v1, v2) {
  const rx = u2.x - u1.x, ry = u2.y - u1.y;
  const sx = v2.x - v1.x, sy = v2.y - v1.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const qx = v1.x - u1.x, qy = v1.y - u1.y;
  const t = (qx * sy - qy * sx) / den;
  return { x: u1.x + t * rx, y: u1.y + t * ry };
}

/* GeoSDoub.FindCircumcenter + GetCircle(A,B,C)'s averaged radius. */
function appletCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const p = { x: m1.x + b.y - a.y, y: m1.y - b.x + a.x };
  const q = { x: m2.x + c.y - b.y, y: m2.y - c.x + b.x };
  const o = appletIntersect(m1, p, m2, q);
  const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
  return { x: o.x, y: o.y, r };
}

/* GeoSDoub.NearestPoint(P,X,Y), with its SqDist(X,P) < 0.1 early return. */
function appletFoot(p, x, y) {
  if ((x.x - p.x) ** 2 + (x.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const dx = y.x - x.x, dy = y.y - x.y;
  const t = ((p.x - x.x) * dx + (p.y - x.y) * dy) / (dx * dx + dy * dy);
  return { x: x.x + t * dx, y: x.y + t * dy };
}

/* InsideTest.IsInside(A,B,C): the angle at A is obtuse or right. */
function appletInside(a, b, c) {
  return (a.x - b.x) * (a.x - c.x) + (a.y - b.y) * (a.y - c.y) <= 0;
}

/* ShutrickSimsonCanvas.GetLine(f1,f2,f3). */
function appletLine(f1, f2, f3) {
  if (appletInside(f1, f2, f3)) return [f2, f3];
  if (appletInside(f2, f3, f1)) return [f3, f1];
  return [f1, f2];
}

/* DoesCross(P,V,U,W) and FindOpposite(P) from the applet. */
function appletOpposite(p, a, b, c) {
  if (appletInside(appletIntersect(p, a, b, c), b, c)) return "A";
  if (appletInside(appletIntersect(p, b, c, a), c, a)) return "B";
  return "C";
}

/* OtherVertex(v1,v2) from the applet's three if-else blocks. */
function appletOther(v1, v2) {
  if (v1 === "A") return v2 === "B" ? "C" : "B";
  if (v1 === "B") return v2 === "C" ? "A" : "C";
  return v2 === "A" ? "B" : "A";
}

/* ShutrickSimsonCanvas.Compute, in bytecode order. LP is S and LQ is T. */
function appletCompute(s) {
  const Pa = appletFoot(s.P, s.B, s.C);
  const Pb = appletFoot(s.P, s.C, s.A);
  const Pc = appletFoot(s.P, s.A, s.B);
  const Qa = appletFoot(s.Q, s.B, s.C);
  const Qb = appletFoot(s.Q, s.C, s.A);
  const Qc = appletFoot(s.Q, s.A, s.B);
  const lineP = appletLine(Pa, Pb, Pc);
  const lineQ = appletLine(Qa, Qb, Qc);
  const M = appletIntersect(lineP[0], lineP[1], lineQ[0], lineQ[1]);
  const vp = appletOpposite(s.P, s.A, s.B, s.C);
  const vq = appletOpposite(s.Q, s.A, s.B, s.C);
  const V = vp === vq ? vp : appletOther(vp, vq);
  const Vpt = s[V];
  const T = appletIntersect(lineQ[0], lineQ[1], Vpt, s.P);
  const S = appletIntersect(lineP[0], lineP[1], Vpt, s.Q);
  const ok = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  return {
    Pa, Pb, Pc, Qa, Qb, Qc, lineP, lineQ, M, vp, vq, V, Vpt, S, T,
    hintCircle: ok(S) && ok(T) ? appletCircle(Vpt, T, S) : null,
  };
}

/** Compare every value the applet computes with the core's value. */
function compareWithApplet(label, s) {
  const core = C.compute(s);
  const ref = appletCompute(s);
  const tol = 1e-6 * Math.max(1, Math.abs(s.circle.r));
  const bad = [];
  const pointNames = ["Pa", "Pb", "Pc", "Qa", "Qb", "Qc", "M", "S", "T"];
  for (const name of pointNames) {
    if (!samePt(core[name], ref[name], tol)) bad.push(name);
  }
  const sameLine = (a, b) =>
    (samePt(a[0], b[0], tol) && samePt(a[1], b[1], tol)) ||
    (samePt(a[0], b[1], tol) && samePt(a[1], b[0], tol));
  if (!sameLine(core.lineP, ref.lineP)) bad.push("lineP");
  if (!sameLine(core.lineQ, ref.lineQ)) bad.push("lineQ");
  if (core.vP !== ref.vp || core.vQ !== ref.vq || core.V !== ref.V) bad.push("vertices");
  if (!samePt(core.Vpt, ref.Vpt, 0)) bad.push("Vpt");
  if (!ref.hintCircle !== !core.hintCircle) bad.push("hint presence");
  if (ref.hintCircle) {
    if (!samePt(core.hintCircle, ref.hintCircle, tol) ||
        !same(core.hintCircle.r, ref.hintCircle.r, tol)) bad.push("hint circle");
  }
  check(`${label}: core matches applet Compute`, bad.length === 0, bad.join(", "));
}

/** The article's exact angle chase needs three distinct crossing points. */
function wellSeparated(d, scale) {
  const pts = [d.M, d.S, d.T];
  return pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    Math.min(dist(pts[0], pts[1]), dist(pts[1], pts[2]), dist(pts[0], pts[2])) > 1e-3 * scale;
}

/**
 * GeoSDoub.NearestPoint returns P itself (not the perpendicular foot) when P
 * is within sqrt(0.1) of a side's first vertex. Such a drawing has no true
 * Simson line, so the article's theorems cannot be tested on it; exclude it.
 */
function nearVertex(s) {
  for (const pt of [s.P, s.Q]) {
    for (const v of [s.A, s.B, s.C]) {
      if (dist(pt, v) ** 2 < 0.1) return true;
    }
  }
  return false;
}

/** P,Q at grid positions i,j on a given circle, with their antipode at j=i+12. */
function gridState(base, i, j, steps) {
  const n = steps || 24;
  const at = (k) => C.pointOnCircle(base.circle, (2 * Math.PI * k) / n);
  return { ...base, P: at(i), Q: at(j) };
}

/* -------------------------------- 1. init, options and moves */

{
  const s = C.start();
  const radius = Math.floor(Math.min(C.VIEW.width, C.VIEW.height) / 3);
  const at = (a) => ({
    x: C.VIEW.width / 2 + radius * Math.cos(a),
    y: C.VIEW.height / 2 + radius * Math.sin(a),
  });
  // Reprojecting onto the circumcircle introduces ~1e-14 of float noise, so
  // compare within a tolerance rather than by exact JSON equality.
  check("start A is init's cos/sin(-1.6)", closePt(s.A, at(-1.6), 1e-9));
  check("start B is init's cos/sin(-4)", closePt(s.B, at(-4), 1e-9));
  check("start C is init's cos/sin(-0.2)", closePt(s.C, at(-0.2), 1e-9));
  check("start circle matches the applet's GetCircle", closePt(s.circle, appletCircle(s.A, s.B, s.C), 1e-9));
  check("start P lies on the circle at an angle in init's [0,PI] range",
    C.P_ANGLE >= 0 && C.P_ANGLE <= Math.PI && close(dist(s.P, s.circle), s.circle.r, 1e-9));
  check("start Q is P's antipode", closePt(s.Q, {
    x: 2 * s.circle.x - s.P.x, y: 2 * s.circle.y - s.P.y,
  }, 1e-9));
  check("the page's first applet has names off, and perps and hint off",
    !s.showNames && !s.showPerps && !s.showHint);
  check("an unexplored illustration has no result", C.result(s) === null);
  equal("start counters", [s.moves, s.explored], [0, false]);
  check("the view is the applet's suggested 400x250", C.VIEW.width === 400 && C.VIEW.height === 250);

  check("legal moves cover five points, three switches and reset", C.legalMoves(s).length === 9);
  const dragged = C.move(s, { type: "point", name: "Q", point: { x: 999, y: -999 } });
  check("dragging Q projects it back onto the circle",
    dragged && close(dist(dragged.Q, s.circle), s.circle.r, 1e-9));
  check("a drag records one exploration and changes nothing else",
    dragged && dragged.moves === 1 && C.result(dragged) === "done" &&
    ["A", "B", "C", "P"].every((n) => dist(dragged[n], s[n]) === 0));
  check("a drag onto another point is refused", C.move(s, { type: "point", name: "Q", point: s.P }) === null);
  check("an unknown point, option or move is refused",
    C.move(s, { type: "point", name: "Z", point: s.P }) === null &&
    C.move(s, { type: "option", key: "wrong", value: true }) === null &&
    C.move(s, { type: "nonsense" }) === null);
  let t = s;
  for (const key of C.OPTION_KEYS) t = C.move(t, { type: "option", key, value: true });
  check("all three applet switches can be ticked independently",
    C.OPTION_KEYS.every((k) => t[k]) && t.moves === 3 && C.result(t) === "done");
  const reset = C.move(t, { type: "reset" });
  check("reset restores the points but keeps the switches and the exploration",
    ["A", "B", "C", "P", "Q"].every((n) => dist(reset[n], s[n]) < 1e-9) &&
    C.OPTION_KEYS.every((k) => reset[k]) && C.result(reset) === "done");
  check("a move never changes the position it was given",
    s.moves === 0 && !s.explored && !s.showHint);
  check("the status text names the angle and the crossing",
    /\d+\.\d°/.test(C.describe(s)) && /M/.test(C.describe(s)));
  check("the hint text quotes the article's inscribed-angle step",
    /PAPc/.test(C.describe({ ...s, showHint: true })));
}

/* ---------------------- 2. comparison and claims on a 24x24 P,Q grid */

{
  const base = C.start();
  let compared = 0, claimed = 0, vA = 0, exact = 0, antipodal = 0;
  let worstSimson = 0, worstCyclic = 0, worstPerp = 0, worstPerpClaim = 0;
  let worstFeet = 0, worstPapc = 0, worstQaqb = 0, worstHint = 0;
  let hintChecked = 0, bad = 0;
  for (let i = 0; i < 24; i++) {
    for (let j = i + 1; j < 24; j++) {
      const s = gridState(base, i, j);
      const d = C.compute(s);
      compareWithApplet(`grid ${i},${j}`, s);
      compared++;
      if (!wellSeparated(d, s.circle.r)) continue; // near-coincident M,S,T: the article's circle is undefined
      claimed++;
      const c = C.claims(s);
      worstSimson = Math.max(worstSimson, c.simsonVsVertices);
      worstCyclic = Math.max(worstCyclic, c.cyclic);
      worstFeet = Math.max(worstFeet, c.rightAngles);
      const feet = [d.Pa, d.Pb, d.Pc];
      const collinear = Math.abs(C.cross(C.sub(feet[1], feet[0]), C.sub(feet[2], feet[0]))) / s.circle.r;
      worstFeet = Math.max(worstFeet, collinear);
      // When V, T, S are collinear the applet's GetCircle has no real circle
      // (its center is DoubPoint's NaN): skip it rather than divide by NaN.
      if (d.hintCircle && Number.isFinite(d.hintCircle.r) && d.hintCircle.r > 0) {
        hintChecked++;
        worstHint = Math.max(worstHint, Math.abs(dist(d.hintCircle, d.M) - d.hintCircle.r) / d.hintCircle.r);
      }
      if (c.simsonVsVertices > 1e-7 || c.cyclic > 1e-7 || c.rightAngles > 1e-7) bad++;
      if (j - i === 12) {
        antipodal++;
        worstPerp = Math.max(worstPerp, c.perpendicular);
        worstPerpClaim = Math.max(worstPerpClaim, Math.abs(deg(c.simsonAngle) - 90));
      }
      if (d.V === "A") {
        vA++;
        worstPapc = Math.max(worstPapc, c.papc);
        worstQaqb = Math.max(worstQaqb, c.qaqb);
        const paq = C.angleAt(s.A, s.P, s.Q);
        const qcmpb = C.angleAt(d.M, d.Qc, d.Pb);
        const sat = C.angleAt(s.A, d.S, d.T);
        const smt = C.angleAt(d.M, d.S, d.T);
        // The article's pictured case has the exact 180-degree forms.
        if (close(qcmpb + paq, Math.PI, 1e-7) && close(sat + smt, Math.PI, 1e-7)) {
          exact++;
          if (!close(C.angleAt(s.A, s.P, d.Pc), C.angleAt(d.Pb, s.P, d.Pc), 1e-7) ||
              !close(C.angleAt(s.A, s.Q, d.Qb), C.angleAt(d.Qc, s.Q, d.Qb), 1e-7)) bad++;
        }
      }
    }
  }
  check("all 276 P,Q grid drawings match the applet's Compute", compared === 276);
  check("273 of them have three distinct crossing points", claimed === 273, `${claimed}`);
  check(`the inscribed-angle and cyclic claims hold on all ${claimed} (worst ${worstSimson.toExponential(1)}, ${worstCyclic.toExponential(1)})`,
    worstSimson < 1e-7 && worstCyclic < 1e-7 && bad === 0, `${bad} failures`);
  check("all six feet are on the sides and the three feet of P are collinear", worstFeet < 1e-7, `${worstFeet}`);
  check("the 12 antipodal grid pairs are perpendicular to better than a millionth of a degree",
    antipodal === 12 && worstPerp < 1e-9 && worstPerpClaim < 1e-7, `${antipodal}, ${worstPerpClaim}`);
  check("the applet's hint circle passes through M on every drawing where it is a real circle",
    hintChecked > 100 && worstHint < 1e-7, `${hintChecked} circles, worst ${worstHint}`);
  check("V=A occurs often enough on the grid", vA > 80, `${vA}`);
  check("the article's exact angle chase occurs often enough on the grid", exact > 30, `${exact}`);
  check("∠PAPc = ∠PPbPc and ∠QAQb = ∠QQcQb in the V=A configurations",
    worstPapc < 1e-7 && worstQaqb < 1e-7, `${worstPapc}, ${worstQaqb}`);
}

/* ------------------- 3. the full sweep of P on the starting circle */

{
  const base = C.start();
  let worstPerp = 0, worstCyclic = 0, worstAngle = 0, worstHint = 0, hintChecked = 0;
  for (let i = 0; i < 72; i++) {
    const theta = (2 * Math.PI * i) / 72;
    const Q = C.pointOnCircle(base.circle, theta + Math.PI);
    const s = { ...base, P: C.pointOnCircle(base.circle, theta), Q };
    const d = C.compute(s), c = C.claims(s);
    compareWithApplet(`sweep ${i}/72`, s);
    if (!wellSeparated(d, s.circle.r)) continue;
    worstPerp = Math.max(worstPerp, c.perpendicular);
    worstCyclic = Math.max(worstCyclic, c.cyclic);
    worstAngle = Math.max(worstAngle, Math.abs(deg(c.simsonAngle) - 90));
    if (d.hintCircle && Number.isFinite(d.hintCircle.r) && d.hintCircle.r > 0) {
      hintChecked++;
      worstHint = Math.max(worstHint, Math.abs(dist(d.hintCircle, d.M) - d.hintCircle.r) / d.hintCircle.r);
    }
  }
  check("at 72 places round the circle an antipodal pair is still perpendicular", worstPerp < 1e-9, `${worstPerp}`);
  check("the angle in degrees is 90 at all 72 places", worstAngle < 1e-7, `${worstAngle}`);
  check("M, S, V, T stay concyclic at all 72 places", worstCyclic < 1e-7, `${worstCyclic}`);
  check("the applet's hint circle contains M at all 72 places",
    hintChecked === 72 && worstHint < 1e-7, `${hintChecked} circles, worst ${worstHint}`);
}

/* ------------------- 4. random triangles: claims and the applet method */

{
  const rand = rng(7354);
  let tested = 0, comparedCount = 0, degenerate = 0, worstSimson = 0, worstCyclic = 0;
  let worstPerp = 0, worstPapc = 0, worstQaqb = 0, worstQcmpb = 0, worstSat = 0;
  let vA = 0, obtuse = 0, acute = 0;
  // Compare all 900 drawings with the second transcription. The article's
  // claims run on the well-formed ones: exclude coincident crossings, the
  // applet's NearestPoint short-circuit (a point within sqrt(0.1) of a vertex),
  // and any drawing whose cyclic angle is undefined.
  for (let trial = 0; trial < 900; trial++) {
    const circle = { x: 80 + rand() * 240, y: 60 + rand() * 130, r: 50 + rand() * 25 };
    const at = (a) => C.pointOnCircle(circle, a);
    const a = rand() * 2 * Math.PI;
    const b = a + 0.9 + rand() * 1.9;
    const c = b + 0.9 + rand() * 1.9;
    const base = { ...C.start(), circle, A: at(a), B: at(b), C: at(c) };
    const P = at(rand() * 2 * Math.PI);
    const Q = at(rand() * 2 * Math.PI);
    const s = { ...base, P, Q };
    const d = C.compute(s);
    compareWithApplet(`random ${trial}`, s);
    comparedCount++;
    const cl = C.claims(s);
    if (!cl || !wellSeparated(d, circle.r) || nearVertex(s) || !Number.isFinite(cl.cyclic)) {
      degenerate++; continue;
    }
    worstSimson = Math.max(worstSimson, cl.simsonVsVertices);
    worstCyclic = Math.max(worstCyclic, cl.cyclic);
    if (cl.antipodal) worstPerp = Math.max(worstPerp, cl.perpendicular);
    // The article's angle chase is written for the one case V = A; elsewhere
    // the equalities use the opposite vertex V, not A, so they are not tested.
    if (d.V === "A") {
      vA++;
      worstPapc = Math.max(worstPapc, cl.papc);
      worstQaqb = Math.max(worstQaqb, cl.qaqb);
      worstQcmpb = Math.max(worstQcmpb, cl.qcmpb);
      worstSat = Math.max(worstSat, cl.satSmt);
    }
    const angles = ["A", "B", "C"].map((v) => C.angleAt(s[v], s.P, s.Q));
    if (angles.some((x) => x > Math.PI / 2)) obtuse++; else acute++;
    tested++;
  }
  check("hundreds of random triangles were tested for the article's claims", tested > 400, `${tested}`);
  check("all 900 random drawings match the second transcription",
    comparedCount === 900, `${comparedCount}`);
  check("degenerate drawings were counted but not used for angle claims",
    degenerate > 0 && tested + degenerate === comparedCount, `${degenerate}`);
  check("random drawings include obtuse and acute inscribed angles", obtuse > 0 && acute > 0,
    `${obtuse} obtuse, ${acute} acute`);
  check("the Simson angle equals an inscribed angle modulo a straight angle on every random drawing",
    worstSimson < 1e-7, `${worstSimson}`);
  check("M, S, V, T are concyclic on every random drawing", worstCyclic < 1e-7, `${worstCyclic}`);
  check("random antipodal pairs are perpendicular", worstPerp < 1e-7, `${worstPerp}`);
  check("the V=A case occurs often enough among random drawings", vA > 100, `${vA}`);
  check("the V=A inscribed-angle equalities hold modulo a straight angle",
    worstPapc < 1e-7 && worstQaqb < 1e-7, `${worstPapc}, ${worstQaqb}`);
  check("in the V=A case ∠QcMPb and ∠SAT+∠SMT agree with the article modulo 180°",
    worstQcmpb < 1e-7 && worstSat < 1e-7, `${worstQcmpb}, ${worstSat}`);
}

/* ------------------- 5. what the article's exact claim does not say */

{
  const base = C.start();
  let exact = 0, supplement = 0, sumExact = 0, sumEqual = 0, total = 0;
  for (let i = 0; i < 36; i++) {
    for (let j = i + 1; j < 36; j++) {
      const s = gridState(base, i, j, 36);
      const d = C.compute(s);
      if (d.V !== "A" || !wellSeparated(d, s.circle.r)) continue;
      total++;
      const paq = C.angleAt(s.A, s.P, s.Q);
      const qcmpb = C.angleAt(d.M, d.Qc, d.Pb);
      const sat = C.angleAt(s.A, d.S, d.T);
      const smt = C.angleAt(d.M, d.S, d.T);
      if (close(qcmpb + paq, Math.PI, 1e-7)) exact++;
      else if (close(qcmpb, paq, 1e-7)) supplement++;
      if (close(sat + smt, Math.PI, 1e-7)) sumExact++;
      else if (close(sat, smt, 1e-7)) sumEqual++;
    }
  }
  check("the article's 180°-∠PAQ form is common (exact ordering)", exact > 100, `${exact}`);
  check("other orderings give ∠QcMPb = ∠PAQ instead (article's case restriction)",
    supplement > 50, `${supplement}`);
  check("∠SAT+∠SMT = 180° holds only in the pictured ordering", sumExact > 100, `${sumExact}`);
  check("elsewhere the two angles are equal, as concyclicity requires", sumEqual > 50, `${sumEqual}`);
  // There are 208 V=A well-separated pairs on the 36x36 grid (not >300); the
  // honest claim is that every one of them is one of the two alternatives.
  check("every measured V=A pair is one of the two alternatives",
    total > 100 && exact + supplement === total, `${exact + supplement} of ${total}`);
}

/* ------------------- 6. degenerate drawings stay safe */

{
  const s = C.start();
  const repeated = { ...s, Q: { ...s.P } };
  const d = C.compute(repeated);
  check("Q on P gives no finite crossing", !Number.isFinite(d.M.x));
  check("a drawing with no crossing reports no claim values", C.claims(repeated) === null);
  check("a repeated vertex gives no circle through S and T",
    (() => { const z = C.compute({ ...s, C: { ...s.B } }); return !z.hintCircle || !Number.isFinite(z.hintCircle.r); })());
  check("a point off the circle can be projected back by the glider",
    (() => {
      const p = C.projectOnCircle({ x: 9999, y: -9999 }, s.circle);
      return close(dist(p, s.circle), s.circle.r, 1e-9);
    })());
  check("checking the degenerate positions did not change the start",
    closePt(s.P, C.start().P, 0) && closePt(s.Q, C.start().Q, 0));
}

done("shutrick-simson");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-parabola-tangents/three-parabola-tangents-core.js.
 *
 *   node porting/check-three-parabola-tangents.mjs
 *
 * Checks:
 *   1. Initial state, clamping and ordering rules (B <= C <= A), flag toggles,
 *      and degenerate cases when two tangents coincide.
 *   2. Every claim on the cut-the-knot page, exhaustively over 20,825 ordered
 *      triples (tB < tC < tA in [-250, 250], step 10) and all 501 integer t:
 *        - Lambert's theorem: circumcircle of SVU passes through focus F.
 *        - Similar triangles / equal angles: ∠FSU = ∠FBS = ∠FVU (3-arc group)
 *          and ∠FAS = ∠FSB = ∠FUC (2-arc group); cyclic quadrilateral SUFV
 *          (misprinted as "SUFS" on the original page).
 *        - Vertex tangent ("x-axis") is the pedal curve / Simson line of F.
 *        - Four tangents: two circumcircles determine F uniquely (the other
 *          intersection is the shared tangent intersection), and reflections
 *          of F across any tangent lie on the directrix.
 *   3. An independent second transcription of the applet's bytecode
 *      (ThreeParabolaTangentsCanvas and ThreeParabolaTangentsPanel).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("three-parabola-tangents/three-parabola-tangents-core.js", "ThreeParabolaTangentsCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function circleIntersections(c1, r1, c2, r2) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-12 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h2 = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(h2);
  const mx = c1.x + (dx * a) / d;
  const my = c1.y + (dy * a) / d;
  if (h < 1e-9) return [{ x: mx, y: my }];
  return [
    { x: mx - (dy * h) / d, y: my + (dx * h) / d },
    { x: mx + (dy * h) / d, y: my - (dx * h) / d },
  ];
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("initial parameters match applet Tt = [180, -130, 40]", s.t, [180, -130, 40]);
  check("initial checkboxes are all false", !s.showNames && !s.showCircle && !s.showAngles);

  // Ordering invariant B (t[1]) <= C (t[2]) <= A (t[0]) and range [-250, 250]
  equal("moving A below C clamps A to C", C.withT(s, 0, -50).t, [40, -130, 40]);
  equal("moving A above T_MAX clamps to 250", C.withT(s, 0, 999).t, [250, -130, 40]);
  equal("moving B above C clamps B to C", C.withT(s, 1, 100).t, [180, 40, 40]);
  equal("moving B below T_MIN clamps to -250", C.withT(s, 1, -999).t, [180, -250, 40]);
  equal("moving C above A clamps C to A", C.withT(s, 2, 220).t, [180, -130, 180]);
  equal("moving C below B clamps C to B", C.withT(s, 2, -200).t, [180, -130, -130]);

  // Flag toggles are immutable
  const s2 = C.withFlag(s, "showCircle", true);
  check("withFlag sets target flag without mutating original", s2.showCircle === true && s.showCircle === false);
  equal("withFlag ignores unknown flag names", C.withFlag(s, "bogus", true), s);

  // Degenerate cases when two tangents coincide
  for (const t of [[40, -130, 40], [180, 40, 40], [40, 40, 40]]) {
    const g = C.compute(C.start({ t }));
    check(`coincident tangents [${t}] are marked degenerate with null circle`, g.degenerate && g.circle === null && g.angles === null);
  }

  // Parabola curve sampling
  const curve = C.parabolaCurve();
  check("parabolaCurve has 251 samples from -250 to 250 step 2", curve.length === 251 && curve[0].x === C.AXIS_X - 250 && curve[250].x === C.AXIS_X + 250);
}

/* ------------------------------------------- 2. every page claim checked */

{
  // Exhaustive lattice of all strictly ordered triples tB < tC < tA in [-250, 250] step 10:
  // C(51, 3) = 20,825 triangles.
  const vals = [];
  for (let v = C.T_MIN; v <= C.T_MAX; v += 10) vals.push(v);

  let count = 0;
  let maxFocusErr = 0;
  let maxVertexErr = 0;
  let maxGroup3Diff = 0;
  let maxGroup2Diff = 0;
  let maxClosedFormErr = 0;
  let betweenOk = true;

  for (let ib = 0; ib < vals.length; ib++) {
    for (let ic = ib + 1; ic < vals.length; ic++) {
      for (let ia = ic + 1; ia < vals.length; ia++) {
        const tB = vals[ib], tC = vals[ic], tA = vals[ia];
        const g = C.compute(C.start({ t: [tA, tB, tC] }));
        count++;

        // Claim 1: Lambert's theorem — circumcircle of SVU passes through F
        maxFocusErr = Math.max(maxFocusErr, g.focusOnCircleError);
        for (const v of g.vertices) {
          maxVertexErr = Math.max(maxVertexErr, Math.abs(dist(v, g.circle.center) - g.circle.radius));
        }

        // Claim 2: ∠FSU = ∠FBS = ∠FVU (group3) and ∠FAS = ∠FSB = ∠FUC (group2)
        const g3 = g.angles.group3;
        maxGroup3Diff = Math.max(
          maxGroup3Diff,
          Math.abs(g3.FSU - g3.FBS),
          Math.abs(g3.FBS - g3.FVU),
          Math.abs(g3.FVU - g3.FSU),
        );
        const g2 = g.angles.group2;
        maxGroup2Diff = Math.max(
          maxGroup2Diff,
          Math.abs(g2.FAS - g2.FSB),
          Math.abs(g2.FSB - g2.FUC),
          Math.abs(g2.FUC - g2.FAS),
        );

        // Check ray ordering: U between A and S, V between B and S, C between V and U
        const [A, B, Cp] = g.points;
        const [S, V, U] = g.vertices;
        if (Math.abs(dist(A, U) + dist(U, S) - dist(A, S)) > 1e-6) betweenOk = false;
        if (Math.abs(dist(B, V) + dist(V, S) - dist(B, S)) > 1e-6) betweenOk = false;
        if (Math.abs(dist(V, Cp) + dist(Cp, U) - dist(V, U)) > 1e-6) betweenOk = false;

        // Algebraic closed form for tangent intersections:
        // S = tan(A)&tan(B), V = tan(B)&tan(C), U = tan(C)&tan(A)
        const expected = [
          { x: C.AXIS_X + (tA + tB) / 2, y: g.vertexY - (tA * tB) / (4 * C.A) },
          { x: C.AXIS_X + (tB + tC) / 2, y: g.vertexY - (tB * tC) / (4 * C.A) },
          { x: C.AXIS_X + (tC + tA) / 2, y: g.vertexY - (tC * tA) / (4 * C.A) },
        ];
        for (let k = 0; k < 3; k++) {
          maxClosedFormErr = Math.max(maxClosedFormErr, dist(g.vertices[k], expected[k]));
        }
      }
    }
  }

  check(`tested all ${count} ordered triples in [-250, 250] step 10`, count === 20825);
  check(`Lambert's theorem: focus F lies on circumcircle of SVU (max err ${maxFocusErr.toExponential(2)})`, maxFocusErr < 1e-7);
  check(`all three vertices S, V, U lie on circumcircle (max err ${maxVertexErr.toExponential(2)})`, maxVertexErr < 1e-7);
  check(`equal angles ∠FSU = ∠FBS = ∠FVU (max diff ${maxGroup3Diff.toExponential(2)} deg)`, maxGroup3Diff < 1e-7);
  check(`equal angles ∠FAS = ∠FSB = ∠FUC (max diff ${maxGroup2Diff.toExponential(2)} deg)`, maxGroup2Diff < 1e-7);
  check("for B < C < A, U lies on AS, V lies on BS, and C lies on VU (so SUFV is cyclic)", betweenOk);
  check(`tangent intersections match closed form (max err ${maxClosedFormErr.toExponential(2)})`, maxClosedFormErr < 1e-9);
}

{
  // Claim 3 (Simson line / pedal curve) & Claim 4b (reflections on directrix):
  // Exhaustively over all 501 integer values of t in [-250, 250].
  const F = { x: C.AXIS_X, y: C.HEIGHT - 2 * C.A - C.DH };
  const vertexY = C.HEIGHT - C.A - C.DH;
  const directrixY = C.HEIGHT - C.DH;
  let maxFootYErr = 0;
  let maxFootXErr = 0;
  let maxRefYErr = 0;
  let maxRefXErr = 0;

  for (let t = C.T_MIN; t <= C.T_MAX; t++) {
    const p = C.pointOnParabola(t);
    const q = C.tangentPoint(t);
    const f = C.foot(F, p, q);
    const r = C.reflect(F, p, q);
    maxFootYErr = Math.max(maxFootYErr, Math.abs(f.y - vertexY));
    maxFootXErr = Math.max(maxFootXErr, Math.abs(f.x - (C.AXIS_X + t / 2)));
    maxRefYErr = Math.max(maxRefYErr, Math.abs(r.y - directrixY));
    maxRefXErr = Math.max(maxRefXErr, Math.abs(r.x - (C.AXIS_X + t)));
  }

  check(`Simson line: foot from F to every tangent lies on vertex tangent y = ${vertexY} (max err ${maxFootYErr.toExponential(2)})`, maxFootYErr < 1e-9 && maxFootXErr < 1e-9);
  check(`Directrix: reflection of F in every tangent lies on directrix y = ${directrixY} (max err ${maxRefYErr.toExponential(2)})`, maxRefYErr < 1e-9 && maxRefXErr < 1e-9);
}

{
  // Claim 4a: Parabola from four tangents — any two circumcircles of triples
  // from 4 tangents meet at the shared tangent intersection and uniquely at F.
  const vals = [-220, -140, -60, 20, 100, 180, 240];
  let quads = 0;
  let maxOtherFocusErr = 0;
  let allTwoPoints = true;
  const F = { x: C.AXIS_X, y: C.HEIGHT - 2 * C.A - C.DH };

  for (let i = 0; i < vals.length; i++) {
    for (let j = i + 1; j < vals.length; j++) {
      for (let k = j + 1; k < vals.length; k++) {
        for (let m = k + 1; m < vals.length; m++) {
          const [t1, t2, t3, t4] = [vals[i], vals[j], vals[k], vals[m]];
          const c1 = C.compute(C.start({ t: [t3, t1, t2] })).circle;
          const c2 = C.compute(C.start({ t: [t4, t1, t2] })).circle;
          const sharedVertex = C.lineIntersection(
            C.pointOnParabola(t1), C.tangentPoint(t1),
            C.pointOnParabola(t2), C.tangentPoint(t2),
          );
          const hits = circleIntersections(c1.center, c1.radius, c2.center, c2.radius);
          quads++;
          if (hits.length !== 2) {
            allTwoPoints = false;
            continue;
          }
          // One hit is sharedVertex, the other must be F
          const d0s = dist(hits[0], sharedVertex);
          const d1s = dist(hits[1], sharedVertex);
          const other = d0s < d1s ? hits[1] : hits[0];
          const sharedErr = Math.min(d0s, d1s);
          if (sharedErr > 1e-6) allTwoPoints = false;
          maxOtherFocusErr = Math.max(maxOtherFocusErr, dist(other, F));
        }
      }
    }
  }

  check(`four tangents (${quads} quads): two circumcircles meet at shared vertex and uniquely at F (max err ${maxOtherFocusErr.toExponential(2)})`, allTwoPoints && maxOtherFocusErr < 1e-6);
}

/* ----------------------------- 3. the same answers as the applet's own method */

{
  // Literal transcription of ThreeParabolaTangentsPanel.adjustmentValueChanged
  function appletAdjust(tt, sourceIndex, rawValue) {
    const v = Math.max(-250, Math.min(250, Math.round(rawValue)));
    const next = tt.slice();
    next[sourceIndex] = v;
    let v0 = next[0], v1 = next[1], v2 = next[2];
    if (sourceIndex === 0) {
      if (v0 < v2) v0 = v2;
      next[0] = v0;
    } else if (sourceIndex === 1) {
      if (v1 > v2) v1 = v2;
      next[1] = v1;
    } else if (sourceIndex === 2) {
      if (v2 > v0) v2 = v0;
      else if (v2 < v1) v2 = v1;
      next[2] = v2;
    }
    return next;
  }

  // Compare adjustmentValueChanged against Core.withT over a dense grid
  let adjustOk = true;
  const probes = [-300, -250, -130, 0, 40, 180, 250, 300];
  for (const tB of [-200, -130, 0]) {
    for (const tC of [-100, 40, 100]) {
      for (const tA of [120, 180, 240]) {
        if (!(tB <= tC && tC <= tA)) continue;
        const st = C.start({ t: [tA, tB, tC] });
        for (let idx = 0; idx < 3; idx++) {
          for (const val of probes) {
            const got = C.withT(st, idx, val).t;
            const exp = appletAdjust(st.t, idx, val);
            if (got[0] !== exp[0] || got[1] !== exp[1] || got[2] !== exp[2]) {
              adjustOk = false;
            }
          }
        }
      }
    }
  }
  check("Core.withT matches ThreeParabolaTangentsPanel.adjustmentValueChanged identically", adjustOk);

  // Literal transcription of ThreeParabolaTangentsCanvas (with Java int division)
  function appletCompute(tt) {
    const a = 60, Dh = 100, W = C.WIDTH, H = C.HEIGHT;
    const midX = Math.trunc(W / 2);
    const parabola = (t) => Math.trunc(Math.trunc((t * t) / 4) / a);
    const computeY = (h, t) => h - a - parabola(t) - Dh;
    const A = [], AT = [];
    for (let i = 0; i < 3; i++) {
      const slope = tt[i] / a / 2.0;
      const y = computeY(H, tt[i]);
      A.push({ x: midX + tt[i], y });
      AT.push({ x: midX + tt[i] + 50, y: y - 50 * slope });
    }
    const AP = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3;
      return C.lineIntersection(A[i], AT[i], A[j], AT[j]);
    });
    const F = { x: Math.trunc(W / 2), y: H - 2 * a - Dh };
    const circ = C.circumcircle(AP[0], AP[1], AP[2]);
    return { A, AP, F, circ };
  }

  let maxPointDiff = 0;
  let maxAppletFocusErr = 0;
  for (const tt of [[180, -130, 40], [220, -200, 0], [150, -80, 30], [240, -190, -50]]) {
    const app = appletCompute(tt);
    const core = C.compute(C.start({ t: tt }));
    for (let i = 0; i < 3; i++) {
      maxPointDiff = Math.max(maxPointDiff, dist(app.A[i], core.points[i]));
    }
    maxAppletFocusErr = Math.max(maxAppletFocusErr, Math.abs(dist(app.F, app.circ.center) - app.circ.radius));
  }
  check(`core points agree with Java applet within < 1 px int-truncation (max diff ${maxPointDiff.toFixed(3)})`, maxPointDiff < 1.0);
  check(`Java int division introduces small focus-on-circle drift (${maxAppletFocusErr.toFixed(3)} px) that exact floats eliminate`, maxAppletFocusErr > 0.01);
}

done("three-parabola-tangents");

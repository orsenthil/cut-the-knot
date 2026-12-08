#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-isosceles-triangles/three-isosceles-triangles-core.js.
 *
 *   node porting/check-three-isosceles-triangles.mjs
 *
 * Checks:
 *  1. Starting position from ThreeIsoscelesTrianglesCanvas.init() (400x250)
 *     and state-update invariants (UpgradePoints, UpgradeX, clamping, flags).
 *  2. Exact agreement with a second, independent transcription of the
 *     applet's FindApex method across a 4D grid covering all 6 orderings of
 *     A, B, C and both sides of the base line.
 *  3. Every claim on the cut-the-knot page:
 *     - Honsberger's theorem: Z is always collinear with A, B, C.
 *     - All three triangles are isosceles with equal apex angles, ABX and BCY
 *       similarly oriented, XYZ oppositely oriented.
 *     - Complex formulas (1)-(4) and coefficient sum = 1.
 *     - Degenerate cases (A=B, B=C, X on ABC, A=C).
 *     - Disproof of the page's false Remark claim that formula (4) remains
 *       real when Re(c) != 1/2.
 *     - Proof by exhaustive grid check of Nathan Bowler's two true
 *       generalizations (similar triangles using c_bar, and arbitrary X' on
 *       BX, Y' on BY).
 *     - Rotation/translation invariance for tilted lines ABC.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore(
  "three-isosceles-triangles/three-isosceles-triangles-core.js",
  "ThreeIsoscelesTrianglesCore"
);

/* ---- Independent second transcription of the applet's bytecode ---- */

function appletDist(p, q) {
  return Math.hypot(q.x - p.x, q.y - p.y);
}

function appletSignedAngle(a, b, c) {
  const a1 = Math.atan2(b.y - a.y, b.x - a.x);
  const a2 = Math.atan2(c.y - a.y, c.x - a.x);
  let d = a2 - a1;
  while (d <= -Math.PI) d += 2 * Math.PI;
  while (d > Math.PI) d -= 2 * Math.PI;
  return d;
}

function appletRotate(p, q, angle, dir) {
  const a = dir * angle;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  return {
    x: p.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: p.y + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

function appletIntersect(p1, p2, p3, p4) {
  const dx1 = p2.x - p1.x, dy1 = p2.y - p1.y;
  const dx2 = p4.x - p3.x, dy2 = p4.y - p3.y;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((p3.x - p1.x) * dy2 - (p3.y - p1.y) * dx2) / denom;
  return { x: p1.x + t * dx1, y: p1.y + t * dy1 };
}

function appletFindApex(A, B, X, P, Q) {
  if (appletDist(P, Q) < 0.1 || appletDist(A, B) < 0.1) return null;
  const theta = appletSignedAngle(A, B, X);
  const r1 = appletRotate(P, Q, theta, 1);
  const r2 = appletRotate(Q, P, theta, -1);
  const res = appletIntersect(P, r1, Q, r2);
  if (!res || !Number.isFinite(res.x) || !Number.isFinite(res.y)) return null;
  if (res.x === 0 && res.y === 0) return null;
  return res;
}

/* ---- Complex arithmetic helpers ---- */

const cAdd = (u, v) => ({ re: u.re + v.re, im: u.im + v.im });
const cSub = (u, v) => ({ re: u.re - v.re, im: u.im - v.im });
const cMul = (u, v) => ({ re: u.re * v.re - u.im * v.im, im: u.re * v.im + u.im * v.re });
const cConj = (u) => ({ re: u.re, im: -u.im });
const cNorm2 = (u) => u.re * u.re + u.im * u.im;
const cOne = { re: 1, im: 0 };

function cross2(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/* ------------------------------------------------------------ 1. start & state */

{
  const s = C.start();
  const y = Math.floor((250 * 6) / 7);
  equal("start A matches init()", s.A, { x: Math.floor(400 / 6), y });
  equal("start B matches init()", s.B, { x: Math.floor((400 * 15) / 36), y });
  equal("start C matches init()", s.C, { x: Math.floor((400 * 3) / 4), y });
  equal("start X matches init() + UpgradeX()", s.X, { x: (s.A.x + s.B.x) / 2, y: (y * 2) / 3 });
  check("start checkboxes are off", s.showNames === false && s.showHint === false);

  const g = C.compute(s);
  check("start configuration has Y and Z", Boolean(g.Y && g.Z));
  check("start Z lies on line ABC", g.collinearError < 1e-9);

  // Moving A moves the whole horizontal line and keeps X centered over AB.
  const sA = C.withPoint(s, "A", { x: 40, y: 180 });
  check("moving A moves B.y and C.y together", sA.A.y === 180 && sA.B.y === 180 && sA.C.y === 180);
  check("moving A updates X.x to midpoint of AB", Math.abs(sA.X.x - (sA.A.x + sA.B.x) / 2) < 1e-12);
  check("original state is unchanged (immutable)", s.A.x === 66 && s.A.y === y);

  // Moving X only changes X.y, never X.x or A/B/C.
  const sX = C.withPoint(s, "X", { x: 350, y: 90 });
  check("moving X locks X.x to midpoint of AB", sX.X.x === (s.A.x + s.B.x) / 2 && sX.X.y === 90);
  equal("moving X leaves A, B, C unchanged", [sX.A, sX.B, sX.C], [s.A, s.B, s.C]);

  // Clamping and unknown names/flags.
  const sClamp = C.withPoint(s, "C", { x: 999, y: -50 });
  check("withPoint clamps to board margins",
    sClamp.C.x === C.APPLET.width - C.APPLET.margin && sClamp.C.y === C.APPLET.margin);
  check("unknown point name is a no-op", C.withPoint(s, "Y", { x: 10, y: 10 }) === s);
  check("withFlag toggles valid flags and ignores invalid ones",
    C.withFlag(s, "showNames", true).showNames === true &&
    C.withFlag(s, "showHint", true).showHint === true &&
    C.withFlag(s, "bogus", true) === s);
}

/* --------------------- 2. exhaustive grid: theorem, applet parity & formulas */

{
  const xs = [30, 95, 160, 225, 290, 355];
  const yBase = 170;
  const xYs = [35, 95, 145, 195, 225]; // both above and below yBase

  let tested = 0;
  let maxAppletErr = 0;
  let maxCollinearErr = 0;
  let maxIsoErr = 0;
  let maxAngleErr = 0;
  let maxFormulaErr = 0;
  let orientationOk = 0;
  const orderingsSeen = new Set();

  for (const ax of xs) {
    for (const bx of xs) {
      if (ax === bx) continue;
      for (const cx of xs) {
        if (cx === bx) continue;
        for (const xy of xYs) {
          const st = {
            A: { x: ax, y: yBase },
            B: { x: bx, y: yBase },
            C: { x: cx, y: yBase },
            X: { x: (ax + bx) / 2, y: xy },
            showNames: false,
            showHint: false,
          };
          const g = C.compute(st);
          const refY = appletFindApex(st.A, st.B, st.X, st.B, st.C);
          const refZ = refY ? appletFindApex(st.A, st.B, st.X, refY, st.X) : null;
          if (!g.Y || !g.Z || !refY || !refZ) {
            throw new Error(`unexpected null for A=${ax}, B=${bx}, C=${cx}, Xy=${xy}`);
          }
          tested++;

          // Ordering signature among A, B, C (including A === C).
          const ord = `${Math.sign(ax - bx)},${Math.sign(bx - cx)},${Math.sign(ax - cx)}`;
          orderingsSeen.add(ord);

          // Applet parity.
          const errY = Math.hypot(g.Y.x - refY.x, g.Y.y - refY.y);
          const errZ = Math.hypot(g.Z.x - refZ.x, g.Z.y - refZ.y);
          maxAppletErr = Math.max(maxAppletErr, errY, errZ);

          // Collinearity: Z lies on y = yBase.
          maxCollinearErr = Math.max(maxCollinearErr, Math.abs(g.Z.y - yBase));

          // Isosceles leg equalities.
          const iso1 = Math.abs(C.distance(st.A, st.X) - C.distance(st.B, st.X));
          const iso2 = Math.abs(C.distance(st.B, g.Y) - C.distance(st.C, g.Y));
          const iso3 = Math.abs(C.distance(st.X, g.Z) - C.distance(g.Y, g.Z));
          maxIsoErr = Math.max(maxIsoErr, iso1, iso2, iso3);

          // Equal apex angles at X, Y, Z.
          const aX = C.unsignedAngle(st.X, st.A, st.B);
          const aY = C.unsignedAngle(g.Y, st.B, st.C);
          const aZ = C.unsignedAngle(g.Z, st.X, g.Y);
          maxAngleErr = Math.max(maxAngleErr, Math.abs(aX - aY), Math.abs(aX - aZ));

          // Orientations: ABX and BCY same sign, XYZ opposite sign.
          const o1 = Math.sign(cross2(st.A, st.B, st.X));
          const o2 = Math.sign(cross2(st.B, st.C, g.Y));
          const o3 = Math.sign(cross2(st.X, g.Y, g.Z));
          if (o1 !== 0 && o1 === o2 && o3 === -o1) orientationOk++;

          // Complex formulas (1)-(4) with c = 1/2 + k*i.
          const k = (xy - yBase) / (bx - ax);
          const wAC = 0.25 + k * k;
          const wB = 0.5 - 2 * k * k;
          const zFormulaX = wAC * ax + wB * bx + wAC * cx;
          const zFormulaY = wAC * yBase + wB * yBase + wAC * yBase;
          maxFormulaErr = Math.max(
            maxFormulaErr,
            Math.hypot(g.Z.x - zFormulaX, g.Z.y - zFormulaY),
            Math.abs(wAC + wB + wAC - 1)
          );
        }
      }
    }
  }

  check(`tested ${tested} grid configurations across all 6 strict orderings plus both A=C cases`,
    tested === 6 * 5 * 5 * 5 && orderingsSeen.size === 8);
  check(`core agrees with second bytecode transcription (max err ${maxAppletErr.toExponential(2)})`,
    maxAppletErr < 1e-9);
  check(`Z is always collinear with A, B, C (max err ${maxCollinearErr.toExponential(2)})`,
    maxCollinearErr < 1e-8);
  check(`all three triangles are isosceles (max leg diff ${maxIsoErr.toExponential(2)})`,
    maxIsoErr < 1e-8);
  check(`all three apex angles are equal (max angle diff ${maxAngleErr.toExponential(2)})`,
    maxAngleErr < 1e-9);
  check(`ABX and BCY match orientation and XYZ is opposite (${orientationOk}/${tested})`,
    orientationOk === tested);
  check(`complex formula (4) matches Z and weights sum to 1 (max err ${maxFormulaErr.toExponential(2)})`,
    maxFormulaErr < 1e-8);
}

/* ----------------------------------------------------- 3. degenerate cases */

{
  const base = C.start();
  // A === B -> Y and Z are null.
  const sameAB = C.compute({ ...base, B: { ...base.A }, X: { x: base.A.x, y: 100 } });
  check("A = B yields Y = null, Z = null", sameAB.Y === null && sameAB.Z === null);

  // B === C -> Y and Z are null.
  const sameBC = C.compute({ ...base, C: { ...base.B } });
  check("B = C yields Y = null, Z = null", sameBC.Y === null && sameBC.Z === null);

  // X on line ABC -> base angle 0 -> parallel rays -> Y = null, Z = null.
  const flatX = C.compute({ ...base, X: { x: base.X.x, y: base.A.y } });
  check("X on line ABC yields Y = null, Z = null", flatX.Y === null && flatX.Z === null);

  // A === C (with A !== B, X off line) -> Y is reflection of X across line, Z still on ABC!
  const sameAC = C.compute({ ...base, C: { ...base.A } });
  check("A = C still produces Y and collinear Z",
    Boolean(sameAC.Y && sameAC.Z) && sameAC.collinearError < 1e-9 &&
    Math.abs(sameAC.Y.x - base.X.x) < 1e-9 &&
    Math.abs((sameAC.Y.y + base.X.y) / 2 - base.A.y) < 1e-9);
}

/* ----------------------- 4. page Remark: FALSE claim vs TRUE generalizations */

{
  // Page Remark FALSE claim: "the fact that (4) is real is independent of
  // the requirement that the real part Re(c) of c equals 1/2."
  // Counterexample: A=0, B=1, C=3, c = 1/4 + i.
  const cBad = { re: 0.25, im: 1 };
  const oneMinusC = cSub(cOne, cBad);
  const coeffAC = cMul(cBad, oneMinusC);
  const coeffB = cAdd(cMul(cBad, cBad), cMul(oneMinusC, oneMinusC));
  check("page Remark claim about (4) being real for Re(c) != 1/2 is FALSE",
    Math.abs(coeffAC.im - 0.5) < 1e-12 && Math.abs(coeffB.im + 1) < 1e-12);

  // Compute Z via (1)-(3) for A=(0,0), B=(1,0), C=(3,0), c = 1/4 + i.
  const A = { x: 0, y: 0 }, B = { x: 1, y: 0 }, Cp = { x: 3, y: 0 };
  const X = C.complexCombine(A, B, cBad);
  const Y = C.complexCombine(B, Cp, cBad);
  const Zwrong = C.complexCombine(Y, X, cBad); // (1-c)Y + cX
  check("formula (3)-(4) puts Z off the line ABC when Re(c) != 1/2 (Im(Z) = 0.5)",
    Math.abs(Zwrong.y - 0.5) < 1e-12);

  // Nathan Bowler's TRUE generalization #1: similar triangles with XYZ
  // oppositely oriented (mirror-similar), i.e. Z = (1 - c_bar)X + c_bar Y.
  const as = [-0.5, 0.1, 0.25, 0.5, 0.8, 1.3];
  const ks = [-1.5, -0.4, 0.3, 1.2];
  const triples = [
    [0, 1, 3],
    [-2, 5, 1],
    [4, -1, -3],
    [1, 1.5, 1.2],
  ];
  let bowler1Count = 0;
  let bowler1MaxErr = 0;
  for (const a of as) {
    for (const k of ks) {
      const c = { re: a, im: k };
      const cb = cConj(c);
      const omc = cSub(cOne, c);
      for (const [ax, bx, cx] of triples) {
        const pA = { x: ax, y: 0 }, pB = { x: bx, y: 0 }, pC = { x: cx, y: 0 };
        const pX = C.complexCombine(pA, pB, c);
        const pY = C.complexCombine(pB, pC, c);
        const pZ = C.complexCombine(pX, pY, cb); // (1 - c_bar)X + c_bar Y
        const wA = cNorm2(omc);
        const wB = 2 * cMul(cb, omc).re;
        const wC = cNorm2(c);
        const expectedX = wA * ax + wB * bx + wC * cx;
        bowler1MaxErr = Math.max(
          bowler1MaxErr,
          Math.abs(pZ.y),
          Math.abs(pZ.x - expectedX),
          Math.abs(wA + wB + wC - 1)
        );
        bowler1Count++;
      }
    }
  }
  check(`Bowler generalization #1 (similar triangles with c_bar) holds for all ${bowler1Count} cases (max err ${bowler1MaxErr.toExponential(2)})`,
    bowler1MaxErr < 1e-11);

  // Nathan Bowler's TRUE generalization #2: arbitrary X' on BX and Y' on BY.
  const params = [-1.2, 0.3, 0.7, 1.0, 2.4];
  let bowler2Count = 0;
  let bowler2MaxErr = 0;
  for (const a of [0.25, 0.5, 0.9]) {
    for (const k of [-0.8, 0.6]) {
      const c = { re: a, im: k };
      const cb = cConj(c);
      const pA = { x: -2, y: 0 }, pB = { x: 1, y: 0 }, pC = { x: 5, y: 0 };
      const pX = C.complexCombine(pA, pB, c);
      const pY = C.complexCombine(pB, pC, c);
      for (const s of params) {
        for (const t of params) {
          const Xp = { x: pB.x + s * (pX.x - pB.x), y: pB.y + s * (pX.y - pB.y) };
          const Yp = { x: pB.x + t * (pY.x - pB.x), y: pB.y + t * (pY.y - pB.y) };
          const Zp = C.complexCombine(Xp, Yp, cb);
          bowler2MaxErr = Math.max(bowler2MaxErr, Math.abs(Zp.y));
          bowler2Count++;
        }
      }
    }
  }
  check(`Bowler generalization #2 (X' on BX, Y' on BY) holds for all ${bowler2Count} cases (max err ${bowler2MaxErr.toExponential(2)})`,
    bowler2MaxErr < 1e-11);
}

/* ------------------------------------------- 5. tilted-line invariance */

{
  let maxTiltErr = 0;
  let tiltCount = 0;
  for (const phi of [0.3, 1.1, 2.2, -0.7]) {
    const ux = Math.cos(phi), uy = Math.sin(phi);
    const nx = -uy, ny = ux;
    const p = (t) => ({ x: 50 + t * ux, y: 30 + t * uy });
    const A = p(0), B = p(80), Cp = p(210);
    for (const h of [-90, -25, 45, 130]) {
      const X = { x: (A.x + B.x) / 2 + h * nx, y: (A.y + B.y) / 2 + h * ny };
      const Y = C.findApex(A, B, X, B, Cp);
      const Z = C.findApex(A, B, X, Y, X);
      // Signed perpendicular distance from Z to line AB.
      const distToLine = Math.abs((Z.x - A.x) * nx + (Z.y - A.y) * ny);
      maxTiltErr = Math.max(maxTiltErr, distToLine);
      tiltCount++;
    }
  }
  check(`collinearity holds for ${tiltCount} tilted lines (max err ${maxTiltErr.toExponential(2)})`,
    maxTiltErr < 1e-9);
}

done("three-isosceles-triangles");

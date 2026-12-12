#!/usr/bin/env node
"use strict";

/*
 * Logic test for simpson-parrondo/simpson-parrondo-core.js.
 *
 *   node porting/check-simpson-parrondo.mjs
 *
 * The cut-the-knot page has lost its text, so the claims to check are the
 * applet's own geometry. Everything here is checked over the whole parameter
 * space, not a sample:
 *
 *  1. the counter: a second, literal transcription of CTKNumberCanvas
 *     UpdateFast compared with the core for every value 1..22, and the
 *     Pow/Modulus mismatch (the counter starts at 3, Pow at 2) kept;
 *  2. the curve: DrawGraph's pixel loop transcribed a second time and compared
 *     with the core polyline for every P from 2 to 20, plus the fairness
 *     identity p1 p2^(M-1) = q1 q2^(M-1) solved a second way;
 *  3. the tangent: the applet's two endpoints against an exact derivative;
 *  4. the foot of the perpendicular: GeoSDoub.Intersect/FindAltitude compared
 *     with a textbook projection on a whole grid of A, B and probe points,
 *     and the two printed numbers checked to be barycentric weights;
 *  5. the edge cases: parallel lines, A = B, the 0.01 guard, formatting.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("simpson-parrondo/simpson-parrondo-core.js", "SimpsonParrondoCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const P_VALUES = [];
for (let p = 2; p <= 20; p++) P_VALUES.push(p);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("a new picture is the applet's starting position", s, {
    modulus: 3, pow: 2, diagonal: false, tangent: false,
    A: { x: 0.5, y: 0.5 }, B: { x: 0.74, y: 0.1 }, probe: null, measured: false,
  });
  check("nothing measured yet, so no result", C.result(s) === null);
  check("measuring ends an illustration", C.result(C.measure(s, { x: 0.3, y: 0.7 })) === "done");
  equal("A is the applet's FixX/FixY of (0.5, 0.5)",
    C.toPixel(s.A), { x: 200, y: 150 });
  equal("B is the applet's FixX/FixY of (0.74, 0.1)",
    C.toPixel(s.B), { x: 272, y: 255 });
  equal("the plotting rectangle is the applet's m_Rect", C.RECT,
    { x: 50, y: 19, width: 300, height: 262 });
}

/* ---------------------------- 2. the counter: Pow comes from the number ---- */

{
  // CTKNumberCanvas.UpdateFast, written out again from the bytecode.
  function appletStep(value, up) {
    let v = value;
    if (up) {
      v += 1;
      if (v > 20) v = 3 + v - 20 - 1;
    } else {
      v -= 1;
      if (v < 3) v = 20 + v - 3 + 1;
    }
    return v;
  }

  let bad = 0;
  // The counter never leaves 3..20, so these are the only values UpdateFast sees.
  for (let v = 3; v <= 20; v++) {
    if (C.wrapCounter(v + 1) !== appletStep(v, true)) bad++;
    if (C.wrapCounter(v - 1) !== appletStep(v, false)) bad++;
  }
  check("the wrap matches UpdateFast for every reachable value, both directions", bad === 0,
    `${bad} differ`);
  equal("the wrap formula continues past the range: 21 -> 3, 22 -> 4",
    [C.wrapCounter(21), C.wrapCounter(22)], [3, 4]);
  equal("and below it: 2 -> 20, 1 -> 19",
    [C.wrapCounter(2), C.wrapCounter(1)], [20, 19]);

  const s = C.start({});
  check("the counter starts at 3 while the curve exponent starts at 2",
    s.modulus === 3 && s.pow === 2);
  const up = C.stepCounter(s, +1);
  equal("the first up click is 4 and sets the exponent to 4", [up.modulus, up.pow], [4, 4]);
  const down = C.stepCounter(s, -1);
  equal("the first down click wraps to 20, not 2", [down.modulus, down.pow], [20, 20]);
  equal("a jump to the maximum wraps to the minimum", C.setModulus(s, 21).modulus, 3);
  equal("a jump to the minimum wraps to the maximum", C.setModulus(s, 2).modulus, 20);

  let walk = s;
  let out = 0;
  for (let i = 0; i < 200; i++) {
    walk = C.stepCounter(walk, i % 7 === 0 ? -1 : +1);
    if (walk.pow !== walk.modulus || walk.modulus < 3 || walk.modulus > 20) out++;
  }
  check("after any click the exponent equals the counter and stays in 3..20", out === 0,
    `${out} bad steps`);
}

/* ---------------------------------- 3. the curve: DrawGraph, round 2 ----- */

{
  // DrawGraph exactly as the bytecode runs it: pixel coordinates, 50 segments,
  // starting from the corner.
  function appletPolyline(p) {
    const pts = [];
    const step = 1 / 50;
    let lastX = Math.round(C.RECT.x + (1 - 1) * C.RECT.width);
    let lastY = Math.round(C.RECT.y + 0 * C.RECT.height);
    for (let i = 1; i <= 50; i++) {
      const y = i * step;
      const t = Math.pow(1 - y, p);
      const x = t / (t + Math.pow(y, p));
      const px = Math.round(C.RECT.x + (1 - x) * C.RECT.width);
      const py = Math.round(C.RECT.y + y * C.RECT.height);
      pts.push({ from: { x: lastX, y: lastY }, to: { x: px, y: py } });
      lastX = px;
      lastY = py;
    }
    return pts;
  }

  let worst = 0;
  let count = 0;
  for (const p of P_VALUES) {
    const mine = C.graphPoints(p);
    const theirs = appletPolyline(p);
    worst = Math.max(worst, Math.hypot(
      C.toPixel(mine[0]).x - theirs[0].from.x, C.toPixel(mine[0]).y - theirs[0].from.y));
    for (let i = 1; i < mine.length; i++) {
      const a = C.toPixel(mine[i]);
      const b = theirs[i - 1].to;
      worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y));
      count++;
    }
  }
  check(`the polyline matches DrawGraph's pixels for all ${P_VALUES.length} exponents`,
    worst <= 1, `worst ${worst.toFixed(3)} px over ${count} vertices`);
  equal("the polyline has the applet's 51 vertices", C.graphPoints(2).length, 51);
  equal("it starts at the corner (0, 1) in data coordinates", C.graphPoints(5)[0], { x: 0, y: 1 });
  check("it ends at (1, 0)", near(C.graphPoints(5)[50].x, 1) && near(C.graphPoints(5)[50].y, 0));

  let off = 0;
  for (const p of P_VALUES) {
    for (const q of C.graphPoints(p)) if (C.sideOfCurve(q, p) !== 0) off++;
  }
  check("every vertex is on the curve", off === 0, `${off} off`);

  // The same curve, solved from the fairness equation a second way:
  // p1 p2^P = q1 q2^P  =>  log-odds(p1) = -P log-odds(p2).
  let bad = 0;
  for (const p of P_VALUES) {
    for (let i = 1; i < 50; i++) {
      const y = i / 50;
      const x = C.curveX(y, p);
      const solved = 1 / (1 + Math.exp(-p * Math.log((1 - y) / y)));
      if (!near(x, solved, 1e-12)) bad++;
      const fair = x * Math.pow(y, p) - (1 - x) * Math.pow(1 - y, p);
      if (!near(fair, 0, 1e-12)) bad++;
    }
  }
  check("the formula is the fairness boundary p1 p2^P = q1 q2^P, solved independently",
    bad === 0, `${bad} bad`);

  let mono = 0;
  let sym = 0;
  for (const p of P_VALUES) {
    if (!near(C.curveX(0.5, p), 0.5)) mono++;
    for (let i = 1; i <= 100; i++) {
      const y = i / 100;
      if (C.curveX(y, p) > C.curveX(y - 0.01, p) + 1e-12) mono++;
    }
    for (let i = 1; i < 20; i++) {
      const y = i / 20;
      if (!near(C.curveX(1 - y, p), 1 - C.curveX(y, p), 1e-12)) sym++;
    }
  }
  check("every curve passes through (1/2, 1/2) and falls as y grows", mono === 0, `${mono} bad`);
  check("f(1 - y) = 1 - f(y): the curve is point-symmetric about (1/2, 1/2)", sym === 0);

  let side = 0;
  for (const p of P_VALUES) {
    for (let i = 1; i < 20; i++) {
      const y = i / 20;
      const x = C.curveX(y, p);
      if (C.driftSign(x, y, p + 1) !== 0) side++;
      if (C.driftSign(x + 0.01, y, p + 1) !== 1) side++;
      if (C.driftSign(x - 0.01, y, p + 1) !== -1) side++;
      if (C.sideOfCurve({ x, y }, p) !== 0) side++;
      if (C.sideOfCurve({ x: x + 0.01, y }, p) !== 1) side++;
    }
  }
  check("the curve separates winning from losing: above wins, below loses", side === 0,
    `${side} bad`);

  let diag = 0;
  for (let i = 0; i <= 100; i++) {
    const y = i / 100;
    if (!near(C.curveX(y, 1), 1 - y, 1e-12)) diag++;
  }
  check("the diagonal is the same curve with P = 1 (modulus 2)", diag === 0);

  let diagSide = 0;
  for (const p of P_VALUES) {
    for (let i = 1; i <= 19; i++) {
      const y = i / 20;
      if (y === 0.5) continue;
      if ((C.curveX(y, p) > 1 - y) !== (y < 0.5)) diagSide++;
    }
  }
  check("for P > 1 the curve is above the diagonal on the upper-left half and below it on the lower-right",
    diagSide === 0, `${diagSide} bad`);
}

/* --------------------------------------------------- 4. the tangent line ---- */

{
  let bad = 0;
  for (const p of P_VALUES) {
    const [top, bottom] = C.tangent(p);
    const yAt = (x) => top.y + (bottom.y - top.y) * x;
    if (!near(yAt(0.5), 0.5, 1e-12)) bad++;              // touches the curve
    if (!near(yAt(1) - yAt(0), -1 / p, 1e-12)) bad++;    // slope -1/p
    if (!near(top.y, (1 + p) / (2 * p), 1e-12)) bad++;
    const h = 1e-6;
    const dxdy = (C.curveX(0.5 + h, p) - C.curveX(0.5 - h, p)) / (2 * h);
    if (!near(1 / dxdy, -1 / p, 1e-5)) bad++;            // derivative agrees
  }
  check("the tangent at (1/2, 1/2) really touches, with slope -1/P, for every P",
    bad === 0, `${bad} bad`);

  const d = C.diagonal();
  equal("the diagonal runs corner to corner", d, [{ x: 0, y: 1 }, { x: 1, y: 0 }]);
}

/* --------------------------- 5. the foot of the perpendicular, DrawRatio ---- */

{
  // A textbook projection, independent of the applet's Cramer code.
  function projection(m, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const t = ((m.x - a.x) * abx + (m.y - a.y) * aby) / (abx * abx + aby * aby);
    return { x: a.x + t * abx, y: a.y + t * aby, t };
  }

  const grid = [0, 0.1, 0.25, 0.5, 0.6, 0.74, 0.9, 1];
  let bad = 0;
  let cases = 0;
  let worst = 0;
  for (const ax of grid) for (const ay of grid) {
    for (const bx of grid) for (const by of grid) {
      const a = C.toPixel({ x: ax, y: ay });
      const b = C.toPixel({ x: bx, y: by });
      if (a.x === b.x && a.y === b.y) continue;
      for (const mx of grid) for (const my of grid) {
        const m = C.toPixel({ x: mx, y: my });
        const foot = C.findAltitude(m, a, b);
        const want = projection(m, a, b);
        cases++;
        if (!foot) { bad++; continue; }
        const err = Math.hypot(foot.x - want.x, foot.y - want.y);
        worst = Math.max(worst, err);
        if (err > 1e-6) bad++;
      }
    }
  }
  check(`FindAltitude matches the projection on all ${cases} grid cases`, bad === 0,
    `${bad} differ, worst ${worst.toExponential(2)}`);
  check("that is more than a handful of cases", cases > 10000);

  // Intersect against a determinant solve of the same two lines.
  const line = (p, q) => {
    // a x + b y = c
    const A = q.y - p.y;
    const B = p.x - q.x;
    return { A, B, C: A * p.x + B * p.y };
  };
  let ibad = 0;
  let icount = 0;
  for (let i = 0; i <= 20; i++) {
    for (let j = 0; j <= 20; j++) {
      for (let k = 0; k <= 20; k++) {
        for (let l = 0; l <= 20; l++) {
          const p1 = { x: i * 7, y: j * 5 };
          const p2 = { x: k * 13 + 1, y: l * 11 + 2 };
          const p3 = { x: j * 9, y: k * 6 + 3 };
          const p4 = { x: l * 8 + 4, y: i * 10 + 1 };
          const got = C.intersect(p1, p2, p3, p4);
          const l1 = line(p1, p2);
          const l2 = line(p3, p4);
          const det = l1.A * l2.B - l2.A * l1.B;
          icount++;
          if (Math.abs(det) < 1) {
            if (got !== null) ibad++;
          } else {
            const want = { x: (l1.C * l2.B - l2.C * l1.B) / det, y: (l1.A * l2.C - l2.A * l1.C) / det };
            if (!got || !near(got.x, want.x, 1e-9) || !near(got.y, want.y, 1e-9)) ibad++;
          }
        }
      }
    }
  }
  check(`Intersect matches Cramer's rule on all ${icount} line pairs`, ibad === 0, `${ibad} differ`);

  // The two printed numbers are the barycentric weights of the foot on AB.
  let rbad = 0;
  let rcount = 0;
  for (const ax of grid) for (const ay of grid) {
    for (const bx of grid) for (const by of grid) {
      if (ax === bx && ay === by) continue;
      for (const mx of grid) for (const my of grid) {
        const s = C.measure(C.start({ A: { x: ax, y: ay }, B: { x: bx, y: by } }), { x: mx, y: my });
        const r = C.ratio(s);
        rcount++;
        const a = C.toPixel(s.A);
        const b = C.toPixel(s.B);
        const cross = a.x * b.y - a.y * b.x;
        if (Math.abs(cross) < 0.01) {
          if (r !== null) rbad++; // the applet's 0.01 guard
          continue;
        }
        if (!r) { rbad++; continue; }
        if (!near(r.alpha + r.beta, 1, 1e-9)) rbad++;
        if (!near(r.alpha * a.x + r.beta * b.x, r.foot.x, 1e-9)) rbad++;
        if (!near(r.alpha * a.y + r.beta * b.y, r.foot.y, 1e-9)) rbad++;
        if (!near(r.footData.x, C.reverseFixX(r.foot.x), 1e-12)) rbad++;
      }
    }
  }
  check(`the printed numbers rebuild the foot: alpha + beta = 1 and foot = alpha A + beta B (${rcount} cases)`,
    rbad === 0, `${rbad} bad`);

  // Each edge case the applet has.
  const guarded = C.start({
    A: C.toData({ x: 100, y: 100 }),
    B: C.toData({ x: 200, y: 200 }),
    probe: { x: 0.4, y: 0.6 },
  });
  check("A and B on one line through the pixel origin: the 0.01 guard gives no numbers",
    C.ratio(C.measure(guarded, guarded.probe)) === null);
  const same = C.start({ A: { x: 0.3, y: 0.4 }, B: { x: 0.3, y: 0.4 }, probe: { x: 0.8, y: 0.2 } });
  check("A = B leaves the perpendicular undefined", C.ratio(C.measure(same, same.probe)) === null);
  check("nothing is printed before a click", C.ratio(C.start({})) === null);
  const ok = C.measure(C.start({}), { x: 0.2, y: 0.8 });
  check("a click on the plot is measured", ok.measured === true && C.ratio(ok) !== null);
  check("moving A keeps the measurement live",
    C.ratio(C.withPoint(ok, "A", { x: 0.7, y: 0.2 })) !== null);
}

/* ----------------------------------------------------------- 6. the rest ---- */

{
  // The claim in "Why this is Simpson's paradox": on the lower-right half the
  // chord between two points of the curve lies above it, so mixing two fair
  // games is never a losing mixture (and at the 50-pixel samples, strictly
  // winning away from the flat end).
  let chord = 0;
  let strict = 0;
  let total = 0;
  for (const p of P_VALUES) {
    for (let i = 1; i <= 9; i++) {
      for (let j = i + 1; j <= 10; j++) {
        const y1 = 0.5 + i / 20;
        const y2 = 0.5 + j / 20;
        const midX = (C.curveX(y1, p) + C.curveX(y2, p)) / 2;
        const midY = (y1 + y2) / 2;
        total++;
        const s = C.sideOfCurve({ x: midX, y: midY }, p);
        if (midX <= C.curveX(midY, p) || s < 0) chord++;
        if (s === 1) strict++;
      }
    }
  }
  check("on the lower-right half a chord of the fair curve is never a losing mixture",
    chord === 0, `${chord} of ${total} bad`);
  check("most of those chords are strictly winning", strict > total / 2);

  // The naive fair line: equal weight to the two coins, 1/M p1 + (M-1)/M p2 = 1/2.
  // It is not the curve: it crosses it at (1/2, 1/2), so a "fair by average"
  // game wins on one half and loses on the other.
  let naive = 0;
  let differ = 0;
  let ncases = 0;
  for (const p of P_VALUES) {
    const m = p + 1;
    for (let i = 1; i <= 99; i++) {
      const y = i / 100;
      if (y === 0.5) continue;
      const x = (0.5 - ((m - 1) / m) * y) * m;
      if (x < 0 || x > 1) continue;
      ncases++;
      if (Math.sign(x - C.curveX(y, p)) !== Math.sign(0.5 - y)) naive++;
      if (Math.abs(x - C.curveX(y, p)) > 1e-6) differ++;
    }
  }
  check(`the arithmetic-average line crosses the curve at (1/2, 1/2) (${ncases} cases)`,
    naive === 0, `${naive} bad`);
  check("and it is not the curve anywhere else", differ === ncases);

  // The reading it is NOT: swapping the coins gives x^P y = (1-x)^P (1-y).
  let same = 0;
  for (const p of P_VALUES) {
    for (let i = 1; i <= 19; i++) {
      const y = i / 20;
      if (y === 0.5) continue;
      const r = Math.pow((1 - y) / y, 1 / p);
      const x = r / (1 + r);
      if (Math.abs(x - C.curveX(y, p)) < 1e-9) same++;
    }
  }
  check("it is not the curve for the swapped coins (p1 at the non-multiples)", same === 0,
    `${same} points agree`);
}

/* ------------------------------------------------------------- 7. display ---- */

{
  equal("two decimals, as NumberFormat prints", C.format2(0.5), "0.50");
  equal("a third rounds to 0.33", C.format2(1 / 3), "0.33");
  equal("a negative rounds to -0.13", C.format2(-0.126), "-0.13");
  check("points are clamped to the unit square",
    JSON.stringify(C.withPoint(C.start({}), "A", { x: 2, y: -1 }).A) === JSON.stringify({ x: 1, y: 0 }));
  check("an unknown point name changes nothing",
    C.withPoint(C.start({}), "Q", { x: 0.1, y: 0.1 }).Q === undefined);
  check("the diagonal checkbox toggles", C.withOption(C.start({}), "diagonal", true).diagonal === true);
  check("the tangent checkbox toggles", C.withOption(C.start({}), "tangent", true).tangent === true);
}

done("simpson-parrondo");

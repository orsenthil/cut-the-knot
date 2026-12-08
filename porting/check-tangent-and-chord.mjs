#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-and-chord/tangent-and-chord-core.js.
 *
 *   node porting/check-tangent-and-chord.mjs
 *
 * The core follows the applet's slope/quadratic line-circle intersection.
 * This test transcribes the same geometry a second, independent way: vectors
 * on the perpendicular bisector for the centres, and a projected parameter
 * along the tangent for M. It walks a grid of chords and centre distances,
 * then the exact "Q on (O)" case for every chord, checking every claim on the
 * applet's page: both circles pass through A and B; QA = QB = QM; the tangent
 * at B is perpendicular to OB; the tangent-chord angle is twice the inscribed
 * angle ABQ; BQ bisects that angle; triangles AQB and BQM agree; and AB = BM.
 * It also checks the opening figure, drags, option toggles and the two
 * degenerate cases where the applet stops drawing.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const K = loadCore("tangent-and-chord/tangent-and-chord-core.js", "TangentAndChordCore");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (dist(a, { x: 0, y: 0 }) * dist(b, { x: 0, y: 0 })))));
};

/* -------------------------------------------- 1. the applet's opening figure */

{
  const s = K.start();
  equal("opening A is (W/2, H/4)", s.A, { x: 200, y: 75 });
  equal("opening B is (2W/5, 3H/4)", s.B, { x: 160, y: 225 });
  check("opening DistO is min(W,H)/5 by Java integer division", s.distO === 60);
  check("opening DistQ is -min(W,H)/7 by Java integer division", s.distQ === -42);
  check("names shown, hint hidden, as in the applet", s.showNames === true && s.showHint === false);
  check("an illustration has no win or loss", K.result(s) === null);
  const f = K.compute(s);
  check("the opening figure draws", !f.noDraw && !!f.O && !!f.Q && !!f.M);
  check("the opening figure is not yet finished", f.finished === false);
  check("the hint box is disabled until Q lies on (O)", f.hintEnabled === false);
  check("the opening status reports both lengths", /\bAB = .*, BM = .*\./.test(K.describe(f, s)));
}

/* ------------------------- 2. a second, independent transcription of Compute */

/** The centres and M from vector arithmetic, with no slope or quadratic. */
function reference(A, B, distO, distQ) {
  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const ab = sub(B, A);
  const len = Math.hypot(ab.x, ab.y);
  if (len < 2) return null;
  // Unit normal to AB pointing towards the side the applet calls positive.
  const u = { x: -ab.y / len, y: ab.x / len };
  const O = { x: mid.x + distO * u.x, y: mid.y + distO * u.y };
  const Q = { x: mid.x + distQ * u.x, y: mid.y + distQ * u.y };
  if (dist(O, Q) < 2) return null;
  const rO = dist(O, A), rQ = dist(Q, A);
  // DoubCircle.Tangent(B): the unit tangent is u rotated about OB. Project
  // B - Q on it; the two roots of |B + t*v - Q| = rQ are t=0 and t=-2*(B-Q).v.
  const v0 = sub(B, O);
  const vlen = Math.hypot(v0.x, v0.y);
  const v = { x: v0.y / vlen, y: -v0.x / vlen };
  const t = -2 * dot(sub(B, Q), v);
  const M = { x: B.x + t * v.x, y: B.y + t * v.y };
  return { O, Q, rO, rQ, M, mid, finished: Math.abs(dist(O, Q) - rO) < 1 };
}

const xsA = [80, 160, 240, 320], ysA = [60, 140, 220];
const xsB = [60, 140, 220, 300], ysB = [80, 160, 240];
const qs = [-90, -42, -15, 15, 42, 90];
let grid = 0;

for (const xA of xsA) for (const yA of ysA) for (const xB of xsB) for (const yB of ysB) {
  const A = { x: xA, y: yA }, B = { x: xB, y: yB };
  if (dist(A, B) < 60) continue;
  for (const q of qs) for (const shift of [-40, 0, 30]) {
    const distO = shift - q; // OQ = shift, so some cases are exactly finished
    const r = reference(A, B, distO, q);
    if (!r) continue;
    const s = { A, B, distO, distQ: q, showNames: true, showHint: false };
    const f = K.compute(s);
    grid++;
    if (grid % 7 === 0) {
      check("core draws wherever the independent construction exists (" + grid + ")", !f.noDraw);
      if (f.noDraw) continue;
      check("centre O matches the vector construction (" + grid + ")", dist(f.O, r.O) < 1e-8);
      check("centre Q matches the vector construction (" + grid + ")", dist(f.Q, r.Q) < 1e-8);
      check("radius (O) matches the vector construction (" + grid + ")", near(f.rO, r.rO, 1e-10));
      check("radius (Q) matches the vector construction (" + grid + ")", near(f.rQ, r.rQ, 1e-10));
      check("M matches the projected tangent length (" + grid + ")", dist(f.M, r.M) < 1e-6,
        "core " + JSON.stringify(f.M) + " vs " + JSON.stringify(r.M));
      check("finished flag matches the applet's < 1 px test (" + grid + ")", f.finished === r.finished);
    } else {
      // The rest of the grid still exercises the core and the claims below.
      if (f.noDraw) continue;
      check("M matches the independent construction (" + grid + ")", dist(f.M, r.M) < 1e-6);
    }
    if (f.noDraw) continue;
    check("A and B lie on (O) (" + grid + ")", near(dist(f.O, A), f.rO, 1e-9) && near(dist(f.O, B), f.rO, 1e-9));
    check("A and B lie on (Q) (" + grid + ")", near(dist(f.Q, A), f.rQ, 1e-9) && near(dist(f.Q, B), f.rQ, 1e-9));
    check("M lies on (Q) (" + grid + ")", near(dist(f.Q, f.M), f.rQ, 1e-9));
    check("BM is tangent to (O) at B (" + grid + ")", Math.abs(dot(sub(B, f.O), sub(f.M, B))) < 1e-6);
    check("M is the intersection away from B (" + grid + ")", dist(f.M, B) > 1);
    check("the hint is shown only when finished and ticked (" + grid + ")", f.showHint === false && f.hintEnabled === r.finished);
    check("an illustration never ends (" + grid + ")", K.result(s) === null);
  }
}
check("the grid covered hundreds of chords and centre positions", grid > 2000, "grid = " + grid);

/* ---------------------------------------- 3. every claim on the applet's page */

// Exact Q-on-(O) positions: solve (t-q)^2 = t^2 + h^2, as in the proof.
let exact = 0;
for (const xA of xsA) for (const yA of ysA) for (const xB of xsB) for (const yB of ysB) {
  const A = { x: xA, y: yA }, B = { x: xB, y: yB };
  if (dist(A, B) < 60) continue;
  for (const q of qs) {
    if (q === 0) continue;
    const h = dist(A, B) / 2;
    const t = (q * q - h * h) / (2 * q);
    if (Math.abs(t) > 250 || dist({ x: t, y: 0 }, { x: q, y: 0 }) < 2) continue;
    const s = { A, B, distO: t, distQ: q, showNames: true, showHint: false };
    const f = K.compute(s);
    if (f.noDraw) continue;
    exact++;
    const r = reference(A, B, t, q);
    const AB = dist(A, B), BM = dist(B, f.M);
    check("Q is exactly on (O) in this case (" + exact + ")", near(dist(f.O, f.Q), f.rO, 1e-9));
    check("the circles meet at A and B, their common chord (" + exact + ")",
      near(dist(f.O, A), dist(f.O, B), 1e-9) && near(dist(f.Q, A), dist(f.Q, B), 1e-9));
    check("QA = QB = QM, all radii of (Q) (" + exact + ")",
      near(dist(f.Q, A), dist(f.Q, B), 1e-9) && near(dist(f.Q, B), dist(f.Q, f.M), 1e-9));
    check("AQB and BQM are isosceles (" + exact + ")",
      near(dist(f.Q, A), dist(f.Q, f.B), 1e-9) && near(dist(f.Q, f.B), dist(f.Q, f.M), 1e-9));
    check("the tangent-chord angle ABM is twice the inscribed angle ABQ (" + exact + ")",
      near(K.angle(f.B, f.A, f.M), 2 * K.angle(f.B, f.A, f.Q), 1e-7),
      "ABM = " + K.angle(f.B, f.A, f.M) + ", ABQ = " + K.angle(f.B, f.A, f.Q));
    check("the page's bisector claim is about BQ, not BM (" + exact + ")",
      near(K.angle(f.B, f.A, f.Q), K.angle(f.B, f.M, f.Q), 1e-7));
    check("angles AQB and BQM agree (" + exact + ")",
      near(K.angle(f.Q, f.A, f.B), K.angle(f.Q, f.B, f.M), 1e-6));
    check("AB = BM when Q lies on (O) (" + exact + ")", near(AB, BM, 1e-6), "AB = " + AB + ", BM = " + BM);
    check("independent tangent projection agrees too (" + exact + ")", dist(f.M, r.M) < 1e-6);
  }
}
check("the exact-on-(O) cases covered the page's claim many times", exact > 100, "exact = " + exact);

// The applet calls Q on (O) within one pixel; the equality is then approximate.
{
  let s = K.start(), steps = 0;
  while (!K.compute(s).finished && steps < 12) {
    const o = K.construction(s).O;
    s = K.move(s, "O", { x: o.x + 2, y: o.y }); // arrow-key step is 2 units
    steps++;
  }
  const f = K.compute(s);
  check("four keyboard steps on O reach the applet's finished state", steps === 4 && f.finished);
  check("within the applet's 1 px tolerance AB and BM agree to a pixel",
    Math.abs(dist(f.A, f.B) - dist(f.B, f.M)) < 2);
  check("the finished status says the lengths match up to a pixel", /AB and BM match \(up to a pixel here\)/.test(K.describe(f, s)));
  const withHint = K.option(s, "showHint", true);
  check("the hint can only be ticked once finished", K.compute(withHint).showHint === true);
  check("the hint words name the bisector BQ", /BQ bisects/.test(K.describe(K.compute(withHint), withHint)));
}

/* ---------------------------------- 4. dragging, options and degenerate cases */

{
  const s = K.start();
  const moved = K.move(s, "A", { x: -99, y: 999 });
  check("dragging A clamps it to the board", moved.A.x === K.MARGIN && moved.A.y === K.HEIGHT - K.MARGIN);
  check("dragging A keeps O and Q at the same signed distances",
    moved.distO === s.distO && moved.distQ === s.distQ);
  check("dragging does not change the position it was given", s.A.x === 200 && s.A.y === 75);
  check("an unknown handle does nothing", K.move(s, "Z", { x: 0, y: 0 }) === s);
  const o = K.construction(s).O;
  const stay = K.move(s, "O", o);
  check("dropping O where it already is keeps its signed distance", near(stay.distO, s.distO, 1e-9));
  const c0 = K.construction(s);
  const across = K.move(s, "Q", { x: 2 * c0.mid.x - c0.Q.x, y: 2 * c0.mid.y - c0.Q.y });
  check("dragging a centre across the chord flips the sign of its distance", across.distQ > 0);
  check("O and Q stay on the perpendicular bisector after drags", (() => {
    const c = K.construction(across);
    const ab = sub(s.B, s.A);
    return Math.abs(dot(ab, sub(c.O, c.mid))) < 1e-8 && Math.abs(dot(ab, sub(c.Q, c.mid))) < 1e-8;
  })());
}

{
  const s = K.start();
  const off = K.option(s, "showNames", false);
  check("option returns a new position", off !== s && s.showNames === true && off.showNames === false);
  check("a hint tick before the goal stays hidden", K.compute(K.option(s, "showHint", true)).showHint === false);
  check("an unknown option does nothing", K.option(s, "speed", 3) === s);
  check("equal endpoints leave the applet with nothing to draw", K.compute({
    ...s, A: { x: 200, y: 100 }, B: { x: 201, y: 100 },
  }).noDraw === true);
  check("coincident centres leave the applet with nothing to draw", K.compute({
    ...s, distO: 0, distQ: 0,
  }).noDraw === true);
  const degenerate = K.compute({ ...s, distO: 0, distQ: 0 });
  check("the degenerate status asks for a wider figure", /further apart/.test(K.describe(degenerate, s)));
}

done("tangent-and-chord");

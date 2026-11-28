#!/usr/bin/env node
"use strict";

/*
 * Logic test for phantom-circle/phantom-circle-core.js.
 *
 *   node porting/check-phantom-circle.mjs
 *
 * Three things are checked:
 *  1. the applet's opening positions, its circle and P upgrades, its three
 *     draggable points and three checkboxes, and the degenerate moves;
 *  2. the cut-the-knot page's claims over a dense lattice of A, B and P:
 *     angle BQP = angle BOP, both right angles at O and P, B, O, P, Q
 *     concyclic on the circle with diameter BQ, and Q on the x-axis;
 *  3. a second transcription of the applet's own init, UpgradeCircleP,
 *     GeoSDoub.Intersect/FindCircumcenter, GetCircle and Compute, compared
 *     with the core over thousands of random positions and drags.
 *
 * The live cut-the-knot page now embeds a GeoGebra figure, but the 2014
 * Wayback copy embeds CODE="PhantomCircle" (550x450), which is the applet
 * transcribed here.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("phantom-circle/phantom-circle-core.js", "PhantomCircleCore");

const W = 480, H = 400;
const O = { x: W / 2, y: (7 * H) / 8 };
const near = (p, q, tol = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol ||
  (Number.isNaN(a) && Number.isNaN(b));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* -------------------------------- a second transcription of the applet code */

/** PhantomCircleCanvas.init: the 7/8, 1/5 and 1/4 placements, then P. */
function appletStart() {
  const o = { x: W / 2, y: (H * 7) / 8 };
  const A = { x: o.x, y: o.y - H / 5 };
  const B = { x: o.x, y: H / 4 };
  const P = { x: 0, y: 0 };
  return appletUpgrade({ A, B, P, show: { names: true, statement: false, hint: true } });
}

/** GeoSDoub.ComputeSignedAngle with FindOrientation's sign, from bytecode. */
function appletSigned(c, ref, p) {
  const d1 = dist(c, ref), d2 = dist(c, p), d3 = dist(ref, p);
  if (!d1 || !d2) return NaN;
  const cos = (d1 * d1 + d2 * d2 - d3 * d3) / (2 * d1 * d2);
  const orientation = p.x * (c.y - ref.y) + p.y * (ref.x - c.x) +
    c.x * ref.y - ref.x * c.y > 0 ? 1 : -1;
  return orientation * Math.acos(clamp(cos, -1, 1));
}

/** PhantomCircleCanvas.UpgradeCircleP: same angle, new circle. */
function appletUpgrade(s) {
  const r = Math.abs(s.B.y - s.A.y) / 2;
  const cy = (s.A.y + s.B.y) / 2;
  const c = { x: s.O ? s.O.x : W / 2, y: cy };
  let angle = 0.7853981633974483;
  if (s.P.x !== 0 || s.P.y !== 0) {
    angle = appletSigned(c, { x: c.x + 200, y: c.y }, s.P);
  }
  return {
    ...s,
    circle: { center: c, r },
    P: {
      x: c.x + r * Math.cos(angle),
      y: c.y + r * Math.sin(angle),
    },
  };
}

/** GeoSDoub.Intersect, literal line coefficients and |det| < 1 test. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter plus GetCircle's average of three distances. */
function appletGetCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const p1 = { x: m1.x + b.y - a.y, y: m1.y + a.x - b.x };
  const p2 = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
  const center = appletIntersect(m1, p1, m2, p2);
  const r = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
  return { center, r, midpoint: { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 } };
}

/** PhantomCircleCanvas.Compute. */
function appletCompute(s) {
  const ref = { x: O.x + 200, y: O.y };
  const Q = appletIntersect(s.P, s.A, O, ref);
  const phantom = appletGetCircle(s.B, Q, O);
  return { Q, phantom };
}

/** CTKMoveableDoub.UpdateLocation for the three handles, with clamping. */
function appletMove(s, m) {
  if (!m || !s) return null;
  const out = { ...s, show: { ...s.show }, moves: s.moves + 1, explored: true };
  if (m.type === "toggle") {
    if (!C.TOGGLES.includes(m.name)) return null;
    out.show[m.name] = !s.show[m.name];
    return out;
  }
  if (m.type === "reset") {
    const fresh = appletStart();
    return { ...fresh, show: { ...s.show }, moves: s.moves + 1, explored: true };
  }
  if (m.type !== "point" || !C.HANDLES.includes(m.name) ||
      !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = {
    x: clamp(m.point.x, 1, W - 1),
    y: clamp(m.point.y, 1, H - 1),
  };
  if (m.name === "A" || m.name === "B") {
    out[m.name] = { x: O.x, y: p.y };
    return appletUpgrade(out);
  }
  const circle = { center: { x: O.x, y: (s.A.y + s.B.y) / 2 }, r: Math.abs(s.B.y - s.A.y) / 2 };
  const d = dist(p, circle.center);
  if (!circle.r || !d) return null;
  out.P = {
    x: circle.center.x + (circle.r * (p.x - circle.center.x)) / d,
    y: circle.center.y + (circle.r * (p.y - circle.center.y)) / d,
  };
  return out;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("O is at (W/2, 7H/8), A at O.y - H/5 and B at H/4",
    [C.O, s.A, s.B],
    [{ x: 240, y: 350 }, { x: 240, y: 270 }, { x: 240, y: 100 }]);
  near(C.start().P, appletStart().P, 1e-9);
  check("P opens at 45 degrees on circle k",
    near(s.P, { x: 240 + 85 * Math.cos(Math.PI / 4), y: 185 + 85 * Math.sin(Math.PI / 4) }, 1e-9));
  check("circle k is centred on the y-axis with AB as a diameter",
    near(C.circleOf(s).center, { x: 240, y: 185 }, 1e-9) && C.circleOf(s).r === 85);
  check("the page's 0 < a < b holds at the opening position",
    C.mathPoints(s).A.y === 80 && C.mathPoints(s).B.y === 250);
  equal("the three checkboxes open as the applet's show parameter does", s.show,
    { names: true, statement: false, hint: true });
  check("nothing is finished before the first change", C.result(s) === null && s.moves === 0);
  equal("three handles, three checkboxes and a reset are available",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || "")),
    ["point:A", "point:B", "point:P", "toggle:names", "toggle:statement", "toggle:hint", "reset:"]);
  check("unknown handles and options are refused",
    C.move(s, { type: "point", name: "Q", point: s.A }) === null &&
    C.move(s, { type: "toggle", name: "show" }) === null &&
    C.move(s, { type: "nonsense" }) === null);
  check("a non-finite drag is refused",
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 90 } }) === null);
  check("A and B can only move along the vertical axis",
    near(C.move(s, { type: "point", name: "A", point: { x: 12, y: 240 } }).A,
      { x: C.O.x, y: 240 }) &&
    near(C.move(s, { type: "point", name: "B", point: { x: 400, y: 120 } }).B,
      { x: C.O.x, y: 120 }));
  check("dragging P projects it radially back onto circle k",
    (() => {
      const next = C.move(s, { type: "point", name: "P", point: { x: 310, y: 300 } });
      return next && Math.abs(C.dist(next.P, C.circleOf(s).center) - 85) < 1e-9 &&
        near(next.A, s.A);
    })());
  check("a collapsed circle is refused rather than leaving a NaN point",
    C.move(C.start({ A: { y: 200 }, B: { y: 201 } }),
      { type: "point", name: "B", point: { x: 240, y: 200 } }) === null);
  check("each change marks the illustration explored",
    C.move(s, { type: "toggle", name: "hint" }).show.hint === false &&
    C.result(C.move(s, { type: "toggle", name: "hint" })) === "done" &&
    C.result(C.move(s, { type: "reset" })) === "done");
  check("reset restores the picture but keeps the checkbox choices",
    C.move(C.move(s, { type: "toggle", name: "names" }), { type: "reset" }).show.names === false &&
    near(C.move(s, { type: "reset" }).P, s.P));
  check("a refused move changes nothing", s.moves === 0 && s.explored === false);
}

/* ------------------------- 2. every page claim, over a dense A/B/P lattice */

{
  let cases = 0, skipped = 0, maxAngle = 0, maxRight = 0, maxMid = 0, maxRadius = 0;
  let sameArc = 0, axis = 0, swapped = 0;
  const angles = [];
  for (const a of [10, 40, 80, 120, 170, 200, 250]) {
    for (const b of [a + 10, a + 40, a + 90, a + 160]) {
      if (b > H - 60) continue;
      for (let i = 0; i < 180; i++) {
        const t = (i * 2 * Math.PI) / 180;
        const k = { center: { x: C.O.x, y: C.O.y - (a + b) / 2 }, r: (b - a) / 2 };
        const raw = { x: k.center.x + k.r * Math.cos(t), y: k.center.y + k.r * Math.sin(t) };
        const s = C.start({ A: { y: C.O.y - a }, B: { y: C.O.y - b }, P: raw });
        const g = C.compute(s), r = C.claims(s);
        if (g.degenerate || !Number.isFinite(r.BQP) || !Number.isFinite(r.BOP)) { skipped++; continue; }
        // The applet's parallel cut-off makes the two positions P = A, P = B
        // degenerate; every other point of the circle is fair game.
        maxAngle = Math.max(maxAngle, r.equalGap);
        maxRight = Math.max(maxRight, Math.abs(r.BOQ - Math.PI / 2), Math.abs(r.BPQ - Math.PI / 2));
        maxMid = Math.max(maxMid, r.midpointGap);
        maxRadius = Math.max(maxRadius, Math.abs(r.phantomR - r.BQ / 2));
        if (r.sameArc) sameArc++;
        if (Math.abs(g.Q.y - C.O.y) < 1e-6) axis++;
        if (Math.abs(C.dist(s.P, g.circle.center) - g.circle.r) < 1e-9 &&
            s.A.x === C.O.x && s.B.x === C.O.x) swapped++;
        angles.push(r.BQP);
        cases++;
      }
    }
  }
  check("the lattice has thousands of non-degenerate pictures", cases > 3000, `${cases} cases, ${skipped} skipped`);
  check("the page's claim angle BQP = angle BOP holds on every picture",
    maxAngle < 1e-8, `worst ${maxAngle}`);
  check("angle BOQ and angle BPQ are right angles (Thales)",
    maxRight < 1e-8, `worst ${maxRight}`);
  check("B, O, P, Q are concyclic about the midpoint of BQ",
    maxMid < 1e-6, `worst ${maxMid}`);
  check("GetCircle's mean radius agrees with half of BQ",
    maxRadius < 1e-6, `worst ${maxRadius}`);
  check("Q and O lie on the same arc BP, so the angles are equal, not supplementary",
    sameArc === cases, `${sameArc}/${cases}`);
  check("Q is always on the x-axis and A, B stay on the y-axis", axis === cases && swapped === cases);
  check("the shared angle really varies with P", Math.max(...angles) - Math.min(...angles) > 0.3);
  // The page assumes 0 < a < b; the construction also survives A and B
  // swapping sides, which the applet lets a drag do.
  const flip = C.start({ A: { y: C.O.y - 250 }, B: { y: C.O.y - 80 },
    P: { x: C.O.x + 85 * Math.cos(1.1), y: C.O.y - 165 + 85 * Math.sin(1.1) } });
  check("the equality survives swapping A and B, stronger than the page's claim",
    C.claims(flip).equalGap < 1e-8);
  // P = A and P = B really are the only exceptions on the circle.
  for (const [name, y] of [["A", C.O.y - 80], ["B", C.O.y - 250]]) {
    const s = C.start({ A: { y: C.O.y - 80 }, B: { y: C.O.y - 250 }, P: { x: C.O.x, y } });
    check(`P at ${name} is a degenerate picture the UI hides`,
      C.compute(s).degenerate || !Number.isFinite(C.claims(s).BQP));
  }
  check("a collapsed circle has no Q or phantom circle",
    C.compute({ A: { x: 240, y: 200 }, B: { x: 240, y: 200 }, P: { x: 240, y: 200 } }).degenerate);
}

/* ------------------ 3. compare the core with the applet's own computation */

{
  const next = rng(20261128);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let moves = 0, geometries = 0, qNan = 0;
  const a0 = appletStart(), s0 = C.start();
  check("the second transcription's opening P matches the core", near(a0.P, s0.P, 1e-9));

  for (let k = 0; k < 8000; k++) {
    const aY = C.O.y - rnd(20, 300), bY = C.O.y - rnd(20, 300);
    if (Math.abs(aY - bY) < 2) continue;
    const raw = {
      x: C.O.x + Math.abs(aY - bY) / 2 * Math.cos(rnd(-Math.PI, Math.PI)),
      y: (aY + bY) / 2 + Math.abs(aY - bY) / 2 * Math.sin(rnd(-Math.PI, Math.PI)),
    };
    const s = C.start({
      A: { y: aY }, B: { y: bY }, P: raw,
      show: { names: k % 2 === 0, statement: k % 3 === 0, hint: k % 5 === 0 },
    });
    const a = {
      A: { x: C.O.x, y: aY }, B: { x: C.O.x, y: bY },
      P: s.P, show: { ...s.show }, moves: 0, explored: false,
    };
    const which = k % 5;
    let m;
    if (which === 0) {
      m = { type: "point", name: "A", point: { x: rnd(0, W), y: rnd(1, H - 1) } };
    } else if (which === 1) {
      m = { type: "point", name: "B", point: { x: rnd(0, W), y: rnd(1, H - 1) } };
    } else if (which === 2 || which === 3) {
      m = { type: "point", name: "P", point: { x: rnd(0, W), y: rnd(0, H) } };
    } else {
      m = { type: "toggle", name: C.TOGGLES[k % 3] };
    }
    const got = C.move(s, m), want = appletMove(a, m);
    if (want && Math.abs(want.B.y - want.A.y) < 1e-9) continue;
    checkPair: {
      if (!want || !got) {
        check("drag and checkbox match the second transcription", !want && !got, `sample ${k}`);
        if (want || got) break checkPair;
      } else {
        const ok = near(got.A, want.A) && near(got.B, want.B) && near(got.P, want.P) &&
          got.moves === want.moves && got.explored === want.explored &&
          C.TOGGLES.every((n) => got.show[n] === want.show[n]);
        check("drag and checkbox match the second transcription", ok, `sample ${k}`);
        if (!ok) break checkPair;
        moves++;
      }
    }
    const cg = C.compute(got || s), ag = appletCompute(want || a);
    const ok = near(cg.Q, ag.Q, 1e-6) &&
      near(cg.phantom.center, ag.phantom.center, 1e-5) &&
      close(cg.phantom.r, ag.phantom.r, 1e-5);
    check("Compute and GetCircle match the core's Q and phantom circle", ok, `sample ${k}`);
    if (!ok) break;
    geometries++;
    if (!cg.qOk) qNan++;
  }
  check("thousands of random drags matched the applet's own method", moves > 7000, `${moves} drags`);
  check("thousands of random pictures matched Compute", geometries > 7000, `${geometries} pictures`);
  check("the parallel cut-off produced some NaN crossings to hide", qNan > 0, `${qNan} NaN`);

  // The exactly-on-axis reference point means a completed angle sweep comes
  // back to the same P: UpgradeCircleP's angle is taken from (centre.x+200,
  // centre.y), whose y is the circle centre's y.
  const s = C.start();
  const full = C.move(s, { type: "point", name: "P",
    point: { x: C.O.x + 85 * Math.cos(1), y: 185 + 85 * Math.sin(1) } });
  check("P can be dragged around circle k", full !== null && full.P.x > C.O.x);
  const dragged = C.move(full, { type: "point", name: "B", point: { x: 240, y: 120 } });
  const newCentre = C.circleOf(dragged).center;
  const reference = { x: newCentre.x + 200, y: newCentre.y };
  check("moving B keeps P at the same signed angle on the new circle", dragged !== null &&
    Math.abs(C.signedAngle(newCentre, reference, full.P) -
      C.signedAngle(newCentre, reference, dragged.P)) < 1e-9);
  check("the opening picture's angle is non-degenerate",
    !C.compute(s).degenerate && C.claims(s).equalGap < 1e-9);
}

done("phantom-circle");

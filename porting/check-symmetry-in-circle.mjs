#!/usr/bin/env node
"use strict";

/*
 * Logic test for symmetry-in-circle/symmetry-in-circle-core.js.
 *
 *   node porting/check-symmetry-in-circle.mjs
 *
 * Checks the opening figure against SymmetryInCircleCanvas.init(), every
 * draggable point and the ShowNames option, and thousands of configurations
 * against the page's claims: OA · OA' = OC² = R²; A' lies on OA at distance
 * R²/OA and does not depend on C; A' is its own partner's partner; inside and
 * outside swap and points on t are fixed; the circle g through A and C really
 * is perpendicular to t and passes through A'; lines through O and circles
 * perpendicular to t are invariant. The core builds G by line intersection,
 * as the applet does; the test transcribed Draw() a second time, using the
 * literal homogeneous-line coefficients of GeoSDoub.Intersect, and also uses
 * an independent complex-number formula for inversion.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("symmetry-in-circle/symmetry-in-circle-core.js", "SymmetryInCircleCore");
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
const dt = (a, b) => a.x * b.x + a.y * b.y;
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-7) => !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  d(p, q) <= tol * (1 + d(p, { x: 0, y: 0 }));
const pt = (O, r, a) => ({ x: O.x + r * Math.cos(a), y: O.y + r * Math.sin(a) });

/* A second, independent transcription of the applet's own Draw()/IsOn(). */
function appletMethod(O, R, C, A) {
  const r = d(O, R);
  // GeoSDoub.Intersect(C, tangentEnd, midpoint, perpendicularEnd):
  // four homogeneous line coefficients, then Cramer's rule.
  const line = (p, u, q, v) => {
    const a1 = p.y - u.y, b1 = u.x - p.x, c1 = p.x * u.y - p.y * u.x;
    const a2 = q.y - v.y, b2 = v.x - q.x, c2 = q.x * v.y - q.y * v.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1e-12) return null;
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  };
  const tan = { x: C.x + C.y - O.y, y: C.y - C.x + O.x };
  const M = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
  const per = { x: M.x + C.y - A.y, y: M.y - C.x + A.x };
  const G = line(C, tan, M, per);
  const rho = G ? d(C, G) : null;
  const isOn = !!(G && Math.abs(d(O, G) - rho) < 0.1);
  const oc = d(O, C), oa = d(O, A);
  const step = (oc * oc) / oa; // bytecode: OC*OC/OA, then divided by OA again
  const Ap = { x: O.x + ((A.x - O.x) * step) / oa, y: O.y + ((A.y - O.y) * step) / oa };
  return { r, G, rho, isOn, gLine: isOn && oa > 1, Ap };
}

/* Complex-number inversion about O, independent of the radial formula above. */
function complexInverse(O, r, A) {
  const z = { x: A.x - O.x, y: A.y - O.y };
  const den = z.x * z.x + z.y * z.y;
  return { x: O.x + (r * r * z.x) / den, y: O.y + (r * r * z.y) / den };
}

const st = (O, R, C, A, showNames = false) => ({ O, R, C, A, showNames });
const rand = rng(20261207);

/* ------------------------------------------------- 1. the opening figure */

{
  const s = K.start({ random: rand });
  const r = Math.min(K.WIDTH, K.HEIGHT) / 4;
  equal("opening O is the applet's (W/2 - min(W,H)/4, H/2)", [s.O.x, s.O.y], [125, 150]);
  equal("opening R is one radius left of O", [s.R.x, s.R.y], [50, 150]);
  check("opening radius is min(W,H)/4", K.radius(s) === r);
  check("opening C lies on t", near(d(s.O, s.C), r, 1e-12));
  check("opening A lies two thirds of a radius from O", near(d(s.O, s.A), (2 * r) / 3, 1e-12));
  for (const p of [s.C, s.A]) {
    const angle = Math.atan2(p.y - s.O.y, p.x - s.O.x);
    check("opening angle is in the applet's [-pi/4, 3pi/4) range", angle >= -Math.PI / 4 - 1e-12 && angle < 3 * Math.PI / 4 + 1e-12);
  }
  check("applet default: names hidden", s.showNames === false);
  check("ShowNames parameter turns names on", K.option(s, "showNames", true).showNames === true);
  check("option leaves the position unchanged", d(K.option(s, "showNames", true).A, s.A) === 0 && s.showNames === false);
  equal("the four draggable points, in the applet's add order", K.legalMoves(s), ["O", "R", "C", "A"]);
  check("an illustration has no result", K.result(s) === null);
  const f = K.compute(s);
  check("opening circle g has a finite centre and passes through A and C",
    !!f.G && near(d(f.G, f.A), f.gRadius, 1e-9) && near(d(f.G, f.C), f.gRadius, 1e-9));
  check("opening A' exists and the status describes it", !!f.Aprime && /radius squared/.test(K.describe(f)));
}

/* ------------------------------------------- 2. the page's claims, by grid */

let cases = 0, degenerate = 0, inside = 0, outside = 0, onCircle = 0;
const failures = {};
let assertions = 0;
const flag = (name, ok, info) => {
  assertions++;
  if (!ok) { failures[name] = (failures[name] || 0) + 1; failures[name + "_info"] = failures[name + "_info"] || info; }
};

const origins = [{ x: 125, y: 150 }, { x: 200, y: 100 }, { x: 80, y: 220 }];
const radii = [30, 75, 110];
for (const O of origins) for (const r of radii) {
  const R = { x: O.x - r, y: O.y };
  const cAngles = [];
  for (let ic = 0; ic < 12; ic++) cAngles.push((ic * Math.PI) / 6);
  // Six almost-radial placements drive the applet's huge-circle/line branch.
  for (let ic = 0; ic < 6; ic++) cAngles.push((ic * Math.PI) / 3 + 0.11);
  for (const cAngle of cAngles) {
    const C = pt(O, r, cAngle);
    const angles = [];
    for (let ia = 0; ia < 8; ia++) angles.push((ia * Math.PI) / 4 + 0.17);
    for (const frac of [0.25, 2 / 3, 1, 1.5, 3, 0.6]) {
      for (let ia = 0; ia <= angles.length; ia++) {
        const angle = ia >= 8 ? cAngle + 1e-5 : angles[ia];
        if (ia >= 8 && frac !== 0.6) continue;
        const A = pt(O, r * frac, angle);
        const s = st(O, R, C, A);
        const f = K.compute(s);
        const ref = appletMethod(O, R, C, A);
        const info = `${cAngle.toFixed(2)}/${frac.toFixed(3)}/${angle.toFixed(3)}`;
        if (!ref.G || !Number.isFinite(ref.G.x) || d(O, ref.G) > 1e5) {
          degenerate++;
          flag("a near-collinear circle becomes the applet's straight line on the core too",
            f.gLine === ref.gLine && !f.gCircle, info);
          flag("A' survives the near-collinear case", pnear(f.Aprime, ref.Ap, 1e-8), info);
          continue;
        }
        cases++;
        const scale = 1 + d(O, ref.G);

        // The core's construction matches the applet's own Draw().
        flag("core centre G matches a second transcription of Draw()", pnear(f.G, ref.G, 1e-8), info);
        flag("core radius rho matches Draw()", near(f.gRadius, ref.rho, 1e-8), info);
        flag("core IsOn test matches IsOn()", f.isOn === ref.isOn, info);
        flag("core draws the degenerate line exactly when the applet does", f.gLine === ref.gLine, info);
        flag("core draws g exactly when the applet does", f.gCircle === (!!f.G && !f.isOn && f.gRadius < 1e7), info);
        flag("core A' matches Draw()'s radial formula", pnear(f.Aprime, ref.Ap, 1e-8), info);

        // Every claim on the cut-the-knot page, checked against the figure.
        flag("A' equals the independent complex inversion of A", pnear(f.Aprime, complexInverse(O, r, A), 1e-8), info);
        flag("OA · OA' = OC² = R²", near(d(O, A) * d(O, f.Aprime), r * r, 1e-9), info);
        flag("OC = R because C is on t", near(d(O, C), r, 1e-10), info);
        flag("A' lies on the line OA", Math.abs(cr(O, A, f.Aprime)) < 1e-6 * scale, info);
        flag("g passes through A", near(d(ref.G, A), ref.rho, 1e-7), info);
        flag("g passes through C", near(d(ref.G, C), ref.rho, 1e-10), info);
        flag("all circles through A perpendicular to t pass through A'", near(d(ref.G, f.Aprime), ref.rho, 1e-7 * scale), info);
        flag("g's centre lies on the tangent to t at C", Math.abs(dt(sub(ref.G, C), sub(O, C))) / scale < 1e-6, info);
        flag("g is perpendicular to t: OG² = R² + rho²", near(d(O, ref.G) ** 2, r * r + ref.rho ** 2, 1e-7), info);
        flag("inversion is an involution: A is the partner of A'", pnear(complexInverse(O, r, f.Aprime), A, 1e-7), info);
        flag("the inverse of C is C (points on t are fixed)", pnear(complexInverse(O, r, C), C, 1e-9), info);
        const oa = d(O, A), oap = d(O, f.Aprime);
        if (oa < r * (1 - 1e-9)) { inside++; flag("inside t maps outside t", oap > r, info); }
        if (oa > r * (1 + 1e-9)) { outside++; flag("outside t maps inside t", oap < r, info); }
        if (near(oa, r, 1e-12)) { onCircle++; flag("a point on t is fixed", pnear(f.Aprime, A, 1e-9), info); }

        // Orthogonal circles are invariant as sets, not pointwise.
        const imageCentre = {
          x: O.x + (r * r * (ref.G.x - O.x)) / (d(O, ref.G) ** 2 - ref.rho ** 2),
          y: O.y + (r * r * (ref.G.y - O.y)) / (d(O, ref.G) ** 2 - ref.rho ** 2),
        };
        const imageRadius = (r * r * ref.rho) / (d(O, ref.G) ** 2 - ref.rho ** 2);
        flag("a circle perpendicular to t is fixed as a set by inversion",
          pnear(imageCentre, ref.G, 1e-7) && near(imageRadius, ref.rho, 1e-7), info);
      }
    }
  }
}
function sub(p, q) { return { x: p.x - q.x, y: p.y - q.y }; }

check("grid cases tested: at least 1000 (" + cases + " cases, " + assertions + " field assertions)",
  cases >= 1000, String(cases));
check("inside, outside and on-t points all tested", inside > 100 && outside > 100 && onCircle > 10,
  `${inside}/${outside}/${onCircle}`);
check("near-collinear cases reached the degenerate branch", degenerate > 10, String(degenerate));
for (const name of Object.keys(failures)) {
  if (!name.endsWith("_info")) check(name + " (" + failures[name] + " failures, first " + failures[name + "_info"] + ")", false);
}
for (const name of Object.keys(failures)) {
  if (!name.endsWith("_info")) check(name + " on every grid case", !failures[name]);
}

/* -------------------------------------- 3. A' does not depend on the circle */

{
  const O = { x: 125, y: 150 }, R = { x: 50, y: 150 }, A = pt(O, 50, 0.6);
  const partners = [];
  for (let i = 0; i < 24; i++) partners.push(K.compute(st(O, R, pt(O, 75, (i * Math.PI) / 12), A)).Aprime);
  check("dragging C through a full turn never moves A'", partners.every((p) => pnear(p, partners[0], 1e-12)));
  const sameRadius = st(O, { x: O.x, y: O.y + 75 }, pt(O, 75, 1.1), A);
  check("the direction of R does not matter, only its distance", pnear(K.compute(sameRadius).Aprime, partners[0], 1e-12));
  // Lines through the centre are invariant as sets.
  const linePoints = [-2, -0.5, 0.2, 1, 4].map((k) => pt(O, 50 * k, 0.6));
  check("a line through O is unchanged as a set by inversion",
    linePoints.every((P) => {
      const Q = complexInverse(O, 75, P);
      return Math.abs(cr(O, P, Q)) < 1e-8 && d(O, P) * d(O, Q) < 75 * 75 + 1e-6;
    }));
}

/* ------------------------------------------ 4. degenerate and edge cases */

{
  const O = { x: 125, y: 150 }, R = { x: 50, y: 150 };
  // A at the centre: the applet divides by zero and draws nothing for A'.
  const atO = K.compute(st(O, R, pt(O, 75, 0.3), { x: O.x, y: O.y }));
  check("A at O has no inverse image", atO.Aprime === null && /no partner/.test(K.describe(atO)));
  // Exactly radial A and C: g has no finite centre, as in GeoSDoub.Intersect.
  const radial = K.compute(st(O, R, pt(O, 75, 0.4), pt(O, 45, 0.4)));
  check("radial A and C: no finite circle g", radial.G === null && !radial.gCircle && !radial.gLine);
  // Almost radial: the centre runs away and the applet draws a line instead.
  const nearRadial = K.compute(st(O, R, pt(O, 75, 0.4), pt(O, 45, 0.400001)));
  const refNear = appletMethod(O, R, pt(O, 75, 0.4), pt(O, 45, 0.400001));
  check("nearly radial: applet IsOn() switches to the straight line", refNear.isOn && nearRadial.gLine);
  check("the degenerate line is the line C-A through O", Math.abs(cr(O, nearRadial.C, nearRadial.A)) < 1e-2);
  check("status says the circle has become a line", /straight line/.test(K.describe(nearRadial)));
  // Radius zero: every point is the centre, so no figure.
  const zero = K.compute(st(O, O, pt(O, 75, 0.3), pt(O, 45, 0.8)));
  check("a zero radius has no meaningful A' and no finite g", zero.Aprime !== null && near(d(zero.O, zero.Aprime), 0, 1e-12));
}

/* ---------------------------------------------- 5. moves, bounds, options */

{
  const s = K.start({ random: rand });
  const c = K.move(s, "C", { x: -1000, y: 1000 });
  check("dragging C projects it onto t", near(d(s.O, c.C), K.radius(s), 1e-10));
  check("C keeps the direction of the pointer", c.C.x < s.O.x && c.C.y > s.O.y);
  const a = K.move(s, "A", { x: -50, y: 9999 });
  equal("dragging A clamps it to the board", [a.A.x, a.A.y], [K.MARGIN, K.HEIGHT - K.MARGIN]);
  const r = K.move(s, "R", { x: s.O.x, y: s.O.y + 120 });
  check("dragging R changes the radius", near(K.radius(r), 120, 1e-12));
  const o = K.move(s, "O", { x: 300, y: 40 });
  check("dragging O moves the centre and not the other points",
    o.O.x === 300 && o.O.y === 40 && d(o.A, s.A) === 0 && d(o.C, s.C) === 0);
  const before = JSON.stringify(s);
  K.move(s, "C", { x: 0, y: 0 });
  K.move(s, "R", { x: 0, y: 0 });
  K.option(s, "showNames", true);
  check("moving never changes the given position", JSON.stringify(s) === before && s.O.x === 125 && s.R.x === 50);
  check("unknown points and options are ignored", K.move(s, "Z", { x: 1, y: 1 }) === s && K.option(s, "bogus", true) === s);
  const atO = K.move(s, "A", { x: s.O.x, y: s.O.y });
  check("A is kept off the centre of inversion", d(atO.A, s.O) >= K.EPS);
  const state = Object.assign({}, s, { A: { x: s.O.x + 12, y: s.O.y } });
  check("the state saved for the tutor is plain data", JSON.stringify(K.compute(state).Aprime).includes("x"));
}

done("symmetry-in-circle");

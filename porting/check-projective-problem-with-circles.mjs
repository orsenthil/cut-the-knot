#!/usr/bin/env node
"use strict";

/*
 * Logic test for projective-problem-with-circles/projective-problem-with-circles-core.js.
 *
 *   node porting/check-projective-problem-with-circles.mjs
 *
 * The applet's own GeoSDoub / Compute / reset methods are transcribed a
 * second time below, straight from javap, and compared with the core over the
 * whole slider range (-60..65, all 126 integers) times 72 positions of P.
 * Every claim on the cut-the-knot page is then checked over that same sweep:
 * BM = MP, CN = NP, AB = AC with base angles half of angle MPN,
 * 2*angle(MAN) + angle(MPN) = 180 degrees, the Pythagorean case at DY = 0,
 * the opposite sides of MN, and the two-circle claim about Q (on P's circle,
 * midpoint of the arc MN on A's side, centre of A's circle, lying on AP and
 * bisecting angle MPN). The A-locus check fixes DY and sweeps P around one
 * arc to confirm A really stays on that circle.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("projective-problem-with-circles/projective-problem-with-circles-core.js", "ProjectiveProblemWithCirclesCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, t) => P(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const same = (a, b, tol = 1e-7) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Independent law-of-cosines angle at v, for the page-claim checks. */
function indAngle(v, p, q) {
  const a = dist(v, p), b = dist(v, q), c = dist(p, q);
  const cos = (a * a + b * b - c * c) / (2 * a * b);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/* -------------------------- the applet's methods, transcribed again verbatim */

// GeoSDoub.ComputeAngle: angle at the first argument, no clamp on acos.
function appAngle(a, b, c) {
  const s = Math.sqrt(sq(a, b)), t = Math.sqrt(sq(a, c)), u = Math.sqrt(sq(b, c));
  return Math.acos((s * s + t * t - u * u) / (2 * s * t));
}

function appOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return v > 0 ? 1 : -1;
}

// GeoSDoub.ComputeSignedAngle with its 0.99 near-antipodal special case.
function appSignedAngle(a, b, c) {
  const s = Math.sqrt(sq(a, b)), t = Math.sqrt(sq(a, c)), u = Math.sqrt(sq(b, c));
  const cos = (s * s + t * t - u * u) / (2 * s * t);
  const value = Math.acos(cos);
  if (value > 0.99 && dot(sub(b, a), sub(c, a)) < 0) return Math.PI;
  return appOrientation(a, b, c) === 1 ? value : -value;
}

// GeoSDoub.Rotate(p, q, theta, sign).
function appRotate(p, q, th, sign) {
  const cs = Math.cos(th), sn = Math.sin(th);
  return P(p.x + cs * (q.x - p.x) - sign * sn * (q.y - p.y),
    p.y + sign * sn * (q.x - p.x) + cs * (q.y - p.y));
}

// GeoSDoub.Intersect(a, b, c, d), including |det| < 1 -> NaN.
function appIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

// GeoSDoub.FindCircumcenter, then the applet's averaged-radius DoubCircle.
function appCircumcircle(a, b, c) {
  const m1 = P((a.x + b.x) / 2, (a.y + b.y) / 2);
  const m2 = P((b.x + c.x) / 2, (b.y + c.y) / 2);
  const p1 = P(m1.x + b.y - a.y, m1.y - (b.x - a.x));
  const p2 = P(m2.x + c.y - b.y, m2.y - (c.x - b.x));
  const centre = appIntersect(m1, p1, m2, p2);
  const r = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
  return { c: centre, r };
}

// ProjectiveProblemWithCirclesCanvas.reset() for a slider value DY.
function appReset(dy, a) {
  const w = 500, h = 450;
  const cx = w / 2, cy = h / 2, step = w / 8;
  const O = P(cx, cy);
  const M = P(cx - step, cy + dy), N = P(cx + step, cy + dy);
  const R = dist(O, M); // the applet computes abs(DY) but never uses it
  return { O, R, M, N, P: P(cx + R * Math.cos(a), cy - R * Math.sin(a)) };
}

// ProjectiveProblemWithCirclesCanvas.Compute(), line by line.
function appCompute(dy, a) {
  const { O, R, M, N, P: p } = appReset(dy, a);
  const pm = dist(p, M), pn = dist(p, N);
  if (pm <= 1 || pn <= 1) return null;
  const B = P(M.x - pm, M.y);
  const C = P(N.x + pn, N.y);
  const half = appAngle(p, M, N) / 2;
  const s = p.y >= M.y ? -1 : 1;
  const rc = appRotate(B, C, half, s);
  const rb = appRotate(C, B, half, -s);
  const A = appIntersect(B, rc, C, rb);
  if (!finite(A)) return null;
  const bigCircle = appCircumcircle(A, B, C);
  const circumcircle = appCircumcircle(A, M, N);
  const right = P(bigCircle.c.x + bigCircle.r, bigCircle.c.y);
  const Mb = P((p.x + B.x) / 2, (p.y + B.y) / 2);
  const Mc = P((p.x + C.x) / 2, (p.y + C.y) / 2);
  return {
    O, R, M, N, P: p, B, C, A, Mb, Mc, pm, pn, half,
    bigCircle, circumcircle,
    circleM: { c: M, r: pm }, circleN: { c: N, r: pn },
    circleAP: appCircumcircle(A, Mb, Mc),
    arcL: {
      start: appSignedAngle(bigCircle.c, A, right),
      value: appSignedAngle(bigCircle.c, B, A),
    },
    arcR: {
      start: appSignedAngle(bigCircle.c, C, right),
      value: appSignedAngle(bigCircle.c, A, C),
    },
  };
}

/* ------------------------------------------------------------ 1. start state */

{
  const s = C.start({});
  check("start is at DY 0 and 30 degrees", s.dy === 0 && near(s.angle, Math.PI / 6));
  const g = C.geometry(s);
  check("start's circle is centred at (250,225) with radius 62.5",
    same(g.O, P(250, 225)) && near(g.R, 62.5));
  check("start's M and N are the ends of a horizontal diameter",
    same(g.M, P(187.5, 225)) && same(g.N, P(312.5, 225)));
  check("start's P lies on its circle", near(dist(g.P, g.O), g.R, 1e-9) && g.P.y < g.M.y);
  check("start's names checkbox is on and the other three are off",
    s.showNames === true && !s.premise && !s.statement && !s.hint);
  check("a picture has no win, loss or result before it is explored",
    C.result(s) === null && s.explored === false && s.moves === 0);
  check("the start state is plain JSON data",
    JSON.parse(JSON.stringify(s)).dy === 0 && Object.keys(C.geometry(s).A).length === 2);
  check("the status describes the measured angles", /Angle MPN/.test(C.describe(s)) && /180 degrees/.test(C.describe(s)));
}

/* ------------------------------------------------------- 2. moves and edges */

{
  const s = C.start({});
  check("legal moves include P, the slider and the four checkboxes",
    ["point", "dy", "toggle", "reset"].every((t) => C.legalMoves(s).some((m) => m.type === t)) &&
    C.OPTIONS.every((k) => C.legalMoves(s).some((m) => m.type === "toggle" && m.key === k)));

  const dragged = C.moveP(s, P(250, 150));
  const base = C.base(0, dragged.angle);
  check("dragging P snaps it to the fixed circle", near(dist(dragged.P || base.P, base.O), base.R, 1e-9));
  check("dragging P sets the angle from the pointer", near(dragged.angle, Math.PI / 2, 1e-9));
  check("dragging P counts as exploration", dragged.explored && C.result(dragged) === "done");
  check("the move did not mutate the old state", s.angle === Math.PI / 6 && s.explored === false && s.moves === 0);

  const low = C.setDy(s, -500), high = C.setDy(s, 999);
  check("the slider clamps at its applet range", low.dy === C.DY_MIN && high.dy === C.DY_MAX);
  check("the slider keeps P's angle", near(C.setDy(dragged, 30).angle, dragged.angle));
  const shifted = C.geometry(C.setDy(s, 40));
  check("DY moves M and N down together and grows the circle",
    shifted.M.y === 265 && shifted.N.y === 265 && near(shifted.R, Math.hypot(62.5, 40), 1e-9));

  let toggled = s;
  for (const key of C.OPTIONS) toggled = C.toggle(toggled, key);
  check("each checkbox flips and marks the picture explored",
    C.OPTIONS.every((k) => toggled[k] === !s[k]) && toggled.explored);
  check("checkboxes do not change the geometry",
    same(C.geometry(toggled).A, C.geometry(s).A) && near(C.geometry(toggled).mpn, C.geometry(s).mpn));

  check("bad moves are refused",
    C.move(s, { type: "nope" }) === null && C.toggle(s, "extra") === null &&
    C.setDy(s, NaN) === null && C.moveP(s, P(NaN, 1)) === null && C.move(s, null) === null);
  check("a pointer at the circle centre leaves the picture alone", C.moveP(s, P(250, 225)) === s);
  check("reset restores the applet's starting picture but keeps exploration",
    C.reset(dragged).dy === 0 && near(C.reset(dragged).angle, Math.PI / 6) && C.reset(dragged).explored);

  const r = rng(20261128);
  let wrapped = true;
  for (let i = 0; i < 1000; i++) {
    const a = (r() * 8 - 4) * Math.PI;
    const w = C.wrapAngle(a);
    wrapped = wrapped && w > -Math.PI - 1e-12 && w <= Math.PI + 1e-12 && near(Math.cos(w), Math.cos(a), 1e-9);
  }
  check("stored angles wrap into the applet's (-pi,pi] range", wrapped);

  const d0 = C.geometry(C.start({ angle: 0 }));
  const dp = C.geometry(C.start({ angle: Math.PI }));
  const dn = C.geometry(C.start({ angle: 1e-8 }));
  check("P exactly on N or M leaves no construction (Compute returns)", d0 === null && dp === null && dn === null);
  check("the status names the degenerate picture", /too close/.test(C.describe(C.start({ angle: 0 }))));
}

/* ------------------------------ 3. second transcription over every DY and P */

{
  let resetOk = true, computeOk = true, arcsOk = true, rawOk = true;
  let cases = 0, skipped = 0;
  for (let dy = C.DY_MIN; dy <= C.DY_MAX; dy++) {
    for (let k = 0; k < 72; k++) {
      const a = (k * 2 * Math.PI) / 72;
      const s = C.start({ dy, angle: a });
      const g = C.geometry(s);
      const appB = appReset(dy, a);
      const base = C.base(dy, a);
      resetOk = resetOk && same(base.O, appB.O) && same(base.M, appB.M) &&
        same(base.N, appB.N) && same(base.P, appB.P) && near(base.R, appB.R);
      const app = appCompute(dy, a);
      if (!g || !app) { skipped++; continue; }
      cases++;
      rawOk = rawOk && Number.isFinite(appAngle(app.P, app.M, app.N));
      computeOk = computeOk &&
        same(g.B, app.B) && same(g.C, app.C) && same(g.A, app.A) &&
        same(g.Mb, app.Mb) && same(g.Mc, app.Mc) &&
        same(g.bigCircle.c, app.bigCircle.c) && near(g.bigCircle.r, app.bigCircle.r) &&
        same(g.circumcircle.c, app.circumcircle.c) && near(g.circumcircle.r, app.circumcircle.r) &&
        same(g.circleAP.c, app.circleAP.c) && near(g.circleAP.r, app.circleAP.r) &&
        same(g.circleM.c, app.circleM.c) && near(g.circleM.r, app.circleM.r) &&
        same(g.circleN.c, app.circleN.c) && near(g.circleN.r, app.circleN.r) &&
        near(g.pm, app.pm) && near(g.pn, app.pn) && near(g.half, app.half);
      // When A is exactly above/below the circle centre the applet's 0.99
      // special case flips on the sign of a dot product that is zero up to
      // rounding; both answers describe the same arc, so skip only those.
      const right = P(app.bigCircle.c.x + app.bigCircle.r, app.bigCircle.c.y);
      const borderline = Math.abs(dot(sub(app.A, app.bigCircle.c), sub(right, app.bigCircle.c))) < 1e-8 * app.R * app.R;
      if (!borderline) {
        arcsOk = arcsOk &&
          angleDiff(g.arcs[0].start, app.arcL.start) < 1e-8 && angleDiff(g.arcs[0].value, app.arcL.value) < 1e-8 &&
          angleDiff(g.arcs[1].start, app.arcR.start) < 1e-8 && angleDiff(g.arcs[1].value, app.arcR.value) < 1e-8;
      }
    }
  }
  check(`reset matches the applet at all 126 slider values x 72 angles (${skipped} degenerate skipped)`, resetOk);
  check(`Compute matches the bytecode at ${cases} positions`, computeOk);
  check("both CTKArc angle pairs match SetAngle", arcsOk);
  check("every sampled applet angle was finite", rawOk);
}

/* ------------------------------------------- 4. every claim on the page */

{
  let equalSides = true, isosceles = true, angleSum = true, opposite = true;
  let pythagorean = true, notRight = true, qCircle = true, qArc = true;
  let qOnAP = true, bisects = true, aOnQ = true, bigOnABC = true, hintOn = true;
  let checked = 0, dy0 = 0;
  for (let dy = C.DY_MIN; dy <= C.DY_MAX; dy++) {
    for (let k = 0; k < 72; k++) {
      const g = C.geometry(C.start({ dy, angle: (k * 2 * Math.PI) / 72 }));
      if (!g) continue;
      checked++;
      equalSides = equalSides && near(dist(g.M, g.B), g.pm) && near(dist(g.N, g.C), g.pn);
      isosceles = isosceles && near(dist(g.A, g.B), dist(g.A, g.C), 1e-6) &&
        near(g.baseB, g.half, 1e-7) && near(g.baseC, g.half, 1e-7) &&
        near(g.apex, Math.PI - g.mpn, 1e-7);
      angleSum = angleSum && near(2 * g.man + g.mpn, Math.PI, 1e-7) &&
        near(indAngle(g.A, g.M, g.N), g.man, 1e-7) &&
        near(indAngle(g.P, g.M, g.N), g.mpn, 1e-7);
      if (Math.abs(g.P.y - g.M.y) > 1e-6) {
        opposite = opposite && (g.A.y - g.M.y) * (g.P.y - g.M.y) < 0;
      }
      if (dy === 0) {
        dy0++;
        pythagorean = pythagorean && near(sq(g.B, g.M) + sq(g.C, g.N), sq(g.M, g.N), 1e-6) &&
          near(g.mpn, Math.PI / 2, 1e-8) && near(g.man, Math.PI / 4, 1e-8);
      } else {
        notRight = notRight && Math.abs(g.mpn - Math.PI / 2) > 1e-4;
      }
      // Q: arc midpoint of MN on the P circle and centre of A's circle.
      qCircle = qCircle && near(dist(g.Q, g.O), g.R, 1e-6) &&
        near(dist(g.Q, g.M), dist(g.Q, g.N), 1e-6);
      qArc = qArc && (g.Q.x - (g.M.x + g.N.x) / 2) * (g.A.x - (g.M.x + g.N.x) / 2) +
        (g.Q.y - (g.M.y + g.N.y) / 2) * (g.A.y - (g.M.y + g.N.y) / 2) > 0;
      aOnQ = aOnQ && near(dist(g.Q, g.A), dist(g.Q, g.M), 1e-5);
      const alongAP = Math.abs(g.A.x - g.P.x) > 1e-6
        ? (g.Q.x - g.P.x) / (g.A.x - g.P.x)
        : (g.Q.y - g.P.y) / (g.A.y - g.P.y);
      qOnAP = qOnAP && near(cross(sub(g.A, g.P), sub(g.Q, g.P)), 0, 1e-5) &&
        alongAP > -1e-6 && alongAP < 1 + 1e-6;
      bisects = bisects && near(indAngle(g.P, g.M, g.Q), indAngle(g.P, g.Q, g.N), 1e-6);
      bigOnABC = bigOnABC &&
        near(dist(g.bigCircle.c, g.A), dist(g.bigCircle.c, g.B), 1e-4) &&
        near(dist(g.bigCircle.c, g.B), dist(g.bigCircle.c, g.C), 1e-4);
      hintOn = hintOn &&
        near(dist(g.circumcircle.c, g.A), dist(g.circumcircle.c, g.M), 1e-4) &&
        near(dist(g.circleAP.c, g.A), dist(g.circleAP.c, g.Mb), 1e-4);
    }
  }
  check(`BM = MP and CN = NP at all ${checked} positions`, equalSides);
  check("ABC is isosceles with base angles half of angle MPN", isosceles);
  check("2*MAN + MPN = 180 degrees at every sampled position (page claim 1)", angleSum);
  check("P and A lie on opposite sides of MN", opposite);
  check("at DY=0 the Pythagorean condition gives MPN=90 and MAN=45", dy0 > 60 && pythagorean);
  check("away from DY=0 angle MPN is not a right angle", notRight);
  check("Q lies on P's circle and is equidistant from M and N", qCircle);
  check("Q is the arc midpoint on the same side of MN as A", qArc);
  check("A lies on the circle centred at Q through M and N", aOnQ);
  check("Q lies on the segment AP (page claim: Q is incident to AP)", qOnAP);
  check("AP bisects angle MPN", bisects);
  check("the big circle passes through A, B and C", bigOnABC);
  check("the two hint circles pass through their defining triples", hintOn);
}

/* --------------------------------- 5. the locus of A for a fixed chord */

{
  let locusOk = true, arcsOk = true, samples = 0;
  for (const dy of [-60, -40, -20, 0, 20, 40, 65]) {
    const qs = [], radii = [];
    for (let k = 1; k < 36; k++) { // keep only P above MN, so A stays on one branch
      const g = C.geometry(C.start({ dy, angle: (k * Math.PI) / 36 }));
      if (!g || g.P.y >= g.M.y) continue;
      qs.push(g.Q);
      radii.push(dist(g.Q, g.A));
      // The two drawn arcs end on the big circle at A->B and C->A.
      const l = g.arcs[0], rr = g.arcs[1];
      const endL = add(l.c, mul(P(Math.cos(l.start + l.value), Math.sin(l.start + l.value)), l.r));
      const endR = add(rr.c, mul(P(Math.cos(rr.start + rr.value), Math.sin(rr.start + rr.value)), rr.r));
      arcsOk = arcsOk && finite(endL) && finite(endR);
      samples++;
    }
    for (const q of qs) locusOk = locusOk && same(q, qs[0], 1e-5);
    for (const r of radii) locusOk = locusOk && near(r, radii[0], 1e-5);
  }
  check(`A's circle centre Q and radius are fixed over ${samples} positions of P (7 chords)`, locusOk);
  check("both circumcircle arcs are finite throughout the sweep", arcsOk);
}

/* ------------------------------------------ 6. random positions, new angles */

{
  const r = rng(7182);
  let claimed = true, second = true, n = 0;
  for (let i = 0; i < 3000; i++) {
    const dy = C.DY_MIN + Math.floor(r() * (C.DY_MAX - C.DY_MIN + 1));
    const a = (r() * 2 - 1) * Math.PI;
    const g = C.geometry(C.start({ dy, angle: a }));
    const app = appCompute(dy, a);
    if (!g || !app) continue;
    n++;
    claimed = claimed && near(2 * g.man + g.mpn, Math.PI, 1e-6) &&
      near(dist(g.A, g.B), dist(g.A, g.C), 1e-5) &&
      near(dist(g.Q, g.A), dist(g.Q, g.M), 1e-4) &&
      near(cross(sub(g.A, g.P), sub(g.Q, g.P)), 0, 1e-4);
    second = second && same(g.A, app.A, 1e-6) && same(g.B, app.B) && same(g.C, app.C) &&
      near(g.bigCircle.r, app.bigCircle.r, 1e-6);
  }
  check(`3000 random positions keep the page's claims (${n} non-degenerate)`, claimed);
  check("3000 random positions match the applet's Compute again", second);
}

done("projective-problem-with-circles");

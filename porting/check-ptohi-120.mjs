#!/usr/bin/env node
"use strict";

/*
 * Logic test for ptohi-120/ptohi-120-core.js.
 *
 *   node porting/check-ptohi-120.mjs
 *
 * Three things are checked:
 *  1. the applet's opening construction (Q, R, the equilateral apex, its
 *     circle and P at angle pi/3), its one draggable point and its three
 *     show switches, plus the reset added by this port;
 *  2. the cut-the-knot page's claims, swept over 7,200 angles of the circle:
 *     the angle at P is only 60° or 120°, PT is perpendicular to the Euler
 *     line, PI is parallel to it at 120° and coincides with PT at 60°, T is
 *     the midpoint of OH, PO = PH = R and PH = 2R|cos(angle P)|, with the
 *     degenerate positions counted separately;
 *  3. a second, literal transcription of the applet's FindIncenter,
 *     FindCircumcenter, NearestPoint, Orthocenter and radial drag, compared
 *     with the core over thousands of on- and off-circle positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ptohi-120/ptohi-120-core.js", "Ptohi120Core");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const errPoint = (p, q) => {
  if (!finite(p) && !finite(q)) return 0;   // both unavailable: applet keeps null
  if (!finite(p) || !finite(q)) return Infinity;
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
};
const same = (p, q, tol = 1e-7) =>
  (!finite(p) && !finite(q)) || errPoint(p, q) <= tol;
const sinLines = (a, b, c, d) => {
  if (![a, b, c, d].every(finite)) return NaN;
  const u = sub(b, a), v = sub(d, c);
  const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
  return lu * lv > 1e-9 ? Math.abs(cross(u, v)) / (lu * lv) : NaN;
};
const angleBetween = (u, v) => {
  const c = dot(u, v) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
};
const near = (a, b, tol = 1e-6, scale = 1) => Math.abs(a - b) <= tol * Math.max(1, scale);

/* --------------------------- a second transcription of the Java bytecode */

// PTOHI120Canvas.init(): Rectangle(0,0,500,450), Q,R from integer division.
const W = 500, H = 450;
const AQ = { x: Math.floor(W * 2 / 7), y: Math.floor(H / 2) };
const AR = { x: Math.floor(W * 5 / 7), y: Math.floor(H / 2) };
const APp = { x: (AQ.x + AR.x) / 2, y: AQ.y + ((AR.x - AQ.x) / 2) * Math.sqrt(3) };
const aDist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
const aSqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

/** GeoSDoub.Intersect(a,b,c,d), with its |det| < 1 parallel test. */
function aIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter: two perpendicular bisectors, then Intersect. */
function aCircumcenter(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const l1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const l2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  return aIntersect(m1, l1, m2, l2);
}

/** GetCircle(Pp,Q,R): circumcenter and the mean of the three distances. */
function aGetCircle() {
  const centre = aCircumcenter(APp, AQ, AR);
  const radius = (aDist(centre, APp) + aDist(centre, AQ) + aDist(centre, AR)) / 3;
  return { x: centre.x, y: centre.y, radius };
}
const ACircle = aGetCircle();

function aAngle(p, q, r) {
  const top = (aSqDist(p, q) + aSqDist(p, r) - aSqDist(q, r)) / 2;
  return Math.acos(Math.max(-1, Math.min(1, top / aDist(p, q) / aDist(p, r))));
}
function aOrientation(a, b, c) {
  const d = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return d > 0 ? 1 : -1;
}
function aRotate(p, q, angle, sign) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: p.x + co * (q.x - p.x) - sign * si * (q.y - p.y),
    y: p.y + sign * si * (q.x - p.x) + co * (q.y - p.y),
  };
}

/** GeoSDoub.FindIncenter, from the bytecode: half angles, rotate, intersect. */
function aFindIncenter(p, q, r) {
  const halfP = aAngle(p, q, r) / 2;
  const halfQ = aAngle(q, r, p) / 2;
  const sign = aOrientation(p, q, r);
  const rayP = aRotate(p, q, halfP, sign);
  const rayQ = aRotate(q, r, halfQ, sign);
  return aIntersect(p, rayP, q, rayQ);
}

/** GeoSDoub.NearestPoint(p,a,b): the two-argument shortcut at distance < 0.1. */
function aNearestPoint(p, a, b) {
  if (aSqDist(a, p) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** PTOHI120Canvas.Orthocenter(): three altitude crossings, then their mean. */
function aOrthocenter(p, q, r) {
  const fp = aNearestPoint(p, q, r);
  const fq = aNearestPoint(q, r, p);
  const fr = aNearestPoint(r, p, q);
  const h1 = aIntersect(p, fp, q, fq);
  const h2 = aIntersect(q, fq, r, fr);
  const h3 = aIntersect(r, fr, p, fp);
  return { x: (h1.x + h2.x + h3.x) / 3, y: (h1.y + h2.y + h3.y) / 3 };
}

/** PTOHI120Canvas.Compute(): I,H,T keep their old value if NaN; O does not. */
function aCompute(P) {
  const rawI = aFindIncenter(P, AQ, AR);
  const I = finite(rawI) ? rawI : null;
  const rawO = aCircumcenter(P, AQ, AR);
  const O = finite(rawO) ? rawO : null;
  const rawH = aOrthocenter(P, AQ, AR);
  const H = finite(rawH) ? rawH : null;
  let T = null;
  if (H && O) {
    const rawT = aNearestPoint(P, O, H);
    if (finite(rawT)) T = rawT;
  }
  return { I, O, H, T };
}

/** CTKMoveableDoub.UpdateLocation for STAY_ON_CIRCLE: radial projection. */
function aDrag(target) {
  const d = aDist(target, ACircle);
  return {
    x: ACircle.x + ((target.x - ACircle.x) * ACircle.radius) / d,
    y: ACircle.y + ((target.y - ACircle.y) * ACircle.radius) / d,
  };
}

/* ------------------------------------------- 1. the rules and the controls */

{
  const s = C.start();
  equal("Q, R and the equilateral apex come from init()", [C.Q, C.R, C.PP], [AQ, AR, APp]);
  check("the circle is FindCircumcenter(Pp,Q,R) with the averaged radius",
    same(C.CIRCLE, ACircle) && near(C.CIRCLE.radius, aDist(ACircle, AQ), 1e-9));
  check("P starts at circle centre + r(cos pi/3, -sin pi/3)",
    same(s.P, { x: ACircle.x + ACircle.radius * Math.cos(Math.PI / 3), y: ACircle.y - ACircle.radius * Math.sin(Math.PI / 3) }));
  check("the opening angle at P is 120 degrees", near(C.angleAt(s.P, C.Q, C.R) * 180 / Math.PI, 120, 1e-9));
  check("all three show switches start off, with no result yet",
    !s.names && !s.statement && !s.premises && s.moves === 0 && C.result(s) === null);
  equal("the player can drag P, toggle three switches or reset",
    C.legalMoves(s).map((m) => m.type + (m.name || m.option || "")),
    ["pointP", "togglenames", "togglestatement", "togglepremises", "reset"]);
  check("unknown points, switches and moves are refused",
    C.move(s, { type: "point", name: "Q", point: s.P }) === null &&
    C.move(s, { type: "toggle", option: "show120" }) === null &&
    C.move(s, { type: "fly" }) === null &&
    C.move(s, null) === null);
  const drag = C.move(s, { type: "point", name: "P", point: { x: 400, y: 100 } });
  const projected = aDrag({ x: 400, y: 100 });
  check("a drag is projected radially onto the circle, as the applet does",
    !!drag && same(drag.P, projected) &&
    near(dist(drag.P, C.CIRCLE), C.CIRCLE.radius, 1e-9) &&
    drag.moves === 1 && C.result(drag) === "done");
  check("a pointer at the circle's centre is refused instead of dividing by zero",
    C.move(s, { type: "point", name: "P", point: { x: C.CIRCLE.x, y: C.CIRCLE.y } }) === null);
  const shown = C.move(C.move(s, { type: "toggle", option: "names" }), { type: "toggle", option: "premises" });
  check("each switch flips only its own show flag",
    shown.names && shown.premises && !shown.statement &&
    C.start().names === false && shown.moves === 2);
  const reset = C.move(shown, { type: "reset" });
  check("Reset restores P but keeps the chosen show flags",
    same(reset.P, s.P) && reset.names && reset.premises && !reset.statement && reset.moves === 3);
}

/* -------------------------------- 2. the page's claims, over the whole arc */

{
  const N_ANGLES = 7200;                 // half a hundredth of a degree apart
  const next = rng(20261128);
  const samples = [];
  for (let i = 0; i < N_ANGLES; i++) {
    const theta = (i / N_ANGLES) * 2 * Math.PI;
    samples.push(C.start({ theta }));
  }
  for (let i = 0; i < 2000; i++) samples.push(C.start({ theta: next() * 2 * Math.PI }));

  let counted = { 60: 0, 120: 0 }, skipped = 0;
  let worst = { angle: 0, radii: 0, cosine: 0, TN: 0, perp: 0, parallel: 0, cross: 0, nearIT: Infinity, collinear: 0, mid: 0, external: 0 };

  for (const s of samples) {
    const g = C.compute(s), m = C.measure(s);
    // The two coincidences P=Q and P=R, the equilateral case O=H and the
    // symmetric case T=P are real degenerate positions; count and skip them.
    if (!g.I || !g.O || !g.H || !g.T || !m.I || !m.O || !m.H || !m.T ||
        dist(g.P, C.Q) < 5 || dist(g.P, C.R) < 5 ||
        dist(m.O, m.H) < 5 || dist(m.T, m.P) < 5) {
      skipped++;
      continue;
    }
    const scale = Math.max(1, Math.abs(m.P.x), Math.abs(m.P.y));
    const is120 = Math.abs(m.angle - 120) < Math.abs(m.angle - 60);
    counted[is120 ? 120 : 60]++;
    worst.angle = Math.max(worst.angle, Math.min(Math.abs(m.angle - 60), Math.abs(m.angle - 120)));
    worst.radii = Math.max(worst.radii,
      Math.abs(m.PO - m.radius), Math.abs(m.PH - m.radius),
      Math.abs(g.PO - m.radius), Math.abs(g.PH - m.radius));
    worst.cosine = Math.max(worst.cosine,
      Math.abs(m.PH - 2 * m.radius * Math.abs(Math.cos(m.angle * Math.PI / 180))));
    worst.TN = Math.max(worst.TN, dist(m.T, m.N), errPoint(g.T, m.N));
    worst.perp = Math.max(worst.perp,
      Math.abs(sinLines(m.P, m.T, m.O, m.H) - 1), Math.abs(sinLines(g.P, g.T, g.O, g.H) - 1));
    worst.mid = Math.max(worst.mid,
      errPoint(m.N, { x: (m.O.x + m.H.x) / 2, y: (m.O.y + m.H.y) / 2 }),
      C.distanceToLine(m.N, m.O, m.H));
    if (is120) {
      worst.parallel = Math.max(worst.parallel, sinLines(m.P, m.I, m.O, m.H), sinLines(g.P, g.I, g.O, g.H));
      worst.cross = Math.max(worst.cross, 1 - sinLines(m.P, m.I, m.P, m.T));
      worst.nearIT = Math.min(worst.nearIT, dist(m.I, m.T) / scale);
      const u = sub(m.H, m.P), v = sub(m.I, m.P), w = sub(m.O, m.P);
      const sum = angleBetween(u, v) + angleBetween(v, w);
      worst.external = Math.max(worst.external, Math.abs(sum - 180));
    } else {
      worst.collinear = Math.max(worst.collinear,
        C.distanceToLine(m.I, m.P, m.T) / scale,
        C.distanceToLine(g.I, g.P, g.T) / scale);
      worst.parallel = Math.max(worst.parallel, 1 - sinLines(m.P, m.I, m.O, m.H));
      const u = sub(m.H, m.P), v = sub(m.I, m.P), w = sub(m.O, m.P);
      worst.external = Math.max(worst.external, Math.abs(angleBetween(u, v) - angleBetween(v, w)));
    }
  }

  check("the sweep reaches both arcs of the circle", counted[60] > 1000 && counted[120] > 1000,
    JSON.stringify(counted));
  check("angle QPR is only 60 or 120 degrees on the applet's circle", worst.angle < 1e-6,
    `worst ${worst.angle}`);
  check("PO = PH = the circumradius", worst.radii < 1e-6, `worst ${worst.radii}`);
  check("PH = 2R|cos(angle QPR)|", worst.cosine < 1e-6, `worst ${worst.cosine}`);
  check("the applet's T is the midpoint N of OH in this family", worst.TN < 1e-6, `worst ${worst.TN}`);
  check("N lies midway on the Euler line OH", worst.mid < 1e-6, `worst ${worst.mid}`);
  check("PN is perpendicular to OH at both angles", worst.perp < 1e-6, `worst ${worst.perp}`);
  check("at 120 degrees PI is parallel to OH", worst.parallel < 1e-6, `worst ${worst.parallel}`);
  check("at 120 degrees PI is perpendicular to, and distinct from, PN",
    worst.cross < 1e-6 && worst.nearIT > 1e-4, `worst cross ${worst.cross}, closest ${worst.nearIT}`);
  check("at 60 degrees I lies on PN", worst.collinear < 1e-6, `worst ${worst.collinear}`);
  check("at 60 degrees PI is perpendicular to OH", worst.parallel < 1e-6, `worst ${worst.parallel}`);
  check("PI bisects one of the angles made by PH and PO", worst.external < 1e-4, `worst ${worst.external}`);
  check("the degenerate positions were counted, not silently passed",
    skipped >= 4, `skipped ${skipped}`);
}

/* ------------------------------------- 3. the exact degenerate positions */

{
  const atQ = C.start({ theta: 5 * Math.PI / 6 });
  const atR = C.start({ theta: Math.PI / 6 });
  check("theta 150° puts P exactly on Q and theta 30° exactly on R",
    dist(atQ.P, C.Q) < 1e-9 && dist(atR.P, C.R) < 1e-9);
  const gq = C.compute(atQ), gr = C.compute(atR);
  check("a collapsed triangle has no usable centres and the page's claim does not apply",
    gq.degenerate.atQ && !gq.I && !gq.O && !gq.H &&
    gr.degenerate.atR && !gr.O && !gr.H && !gr.T);

  const equi = C.start({ theta: 3 * Math.PI / 2 });
  const ge = C.compute(equi);
  check("at the equilateral apex O and H coincide, so the Euler line has no direction",
    ge.degenerate.euler && dist(ge.P, C.PP) < 1e-9 &&
    dist(ge.O, ge.H) < 1e-9 && ge.I !== null);

  const symmetric = C.start({ theta: Math.PI / 2 });
  const gs = C.compute(symmetric);
  check("at the symmetric 120° spot T coincides with P, so PN shrinks to nothing",
    gs.degenerate.tAtP && dist(gs.T, gs.P) < 1e-9 &&
    near(C.angleAt(gs.P, C.Q, C.R) * 180 / Math.PI, 120, 1e-9));

  const offCircle = C.compute(C.start({ P: { x: 250, y: 100 } }));
  const offMeasure = C.measure(C.start({ P: { x: 250, y: 100 } }));
  check("off the applet's circle the foot T is not the nine-point centre",
    dist(offMeasure.T, offMeasure.N) > 10 && dist(offMeasure.T, offCircle.N) > 10 &&
    Math.abs(offMeasure.angle - 60) > 1 && Math.abs(offMeasure.angle - 120) > 1);
}

/* ------------------------------ 4. compare with the second transcription */

{
  const next = rng(71203);
  let worstOn = 0, worstOff = 0, worstDrag = 0;
  for (let i = 0; i < 2000; i++) {
    const theta = next() * 2 * Math.PI;
    const P = C.pointOnCircle(theta);
    const a = aCompute(P), b = C.compute(C.start({ P }));
    for (const name of ["I", "O", "H", "T"]) {
      worstOn = Math.max(worstOn, errPoint(a[name], b[name]));
    }
  }
  for (let i = 0; i < 1000; i++) {
    const P = { x: 10 + next() * 480, y: 10 + next() * 430 };
    const a = aCompute(P), b = C.compute(C.start({ P }));
    for (const name of ["I", "O", "H", "T"]) {
      worstOff = Math.max(worstOff, errPoint(a[name], b[name]));
    }
  }
  for (let i = 0; i < 2000; i++) {
    const target = { x: next() * W, y: next() * H };
    const moved = C.move(C.start(), { type: "point", name: "P", point: target });
    worstDrag = Math.max(worstDrag, errPoint(moved.P, aDrag(target)));
  }
  check("2,000 on-circle centres match the bytecode transcription", worstOn < 1e-7, `worst ${worstOn}`);
  check("1,000 off-circle centres match the bytecode transcription", worstOff < 1e-7, `worst ${worstOff}`);
  check("2,000 radial drags match CTKMoveableDoub.UpdateLocation", worstDrag < 1e-7, `worst ${worstDrag}`);
}

done("ptohi-120");

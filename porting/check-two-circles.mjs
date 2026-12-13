#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles/two-circles-core.js.
 *
 *   node porting/check-two-circles.mjs
 *
 * The applet (classes/TwoCircles.zip: CTKCycloid, cCTKCycloid, hCTKCycloid,
 * CTKCyCanvas) is an animation, so the checks are:
 *
 *  1. the setup: R follows hCTKCycloid's rule (half the height, less the
 *     margin and the starting radius, cut to a multiple of 24), and the two
 *     circles start equal and touching;
 *  2. the drag, over the whole range of radii: r1 + r2 = R, both circles still
 *     touch the big one and each other, and the core matches a literal
 *     transcription of ResetCenter / SetRadius (Java floats and all);
 *  3. the step, over the whole range of radii and a full turn: the core
 *     matches a second, literal transcription of updateCC(-1) and also the
 *     closed-form hypotrochoid z(T) = (R-r)e^{iT} + d e^{i(phi-(R-r)/r T)};
 *  4. the page's claims, numerically: the common point's two curves coincide
 *     (Double Generation Theorem), equal radii give a diameter (Copernicus)
 *     and an ellipse for an interior point, integer ratios give that many
 *     cusps, the 24 blue marks are really 20, and ratios 2, 3, 5, 7 are exact
 *     only when they divide R.
 *
 * The page is cut-the-knot.org/ctk/cwru.shtml ("Mathematics || Computers (Or
 * Is It &&?)"), which embeds this applet next to Copernicus.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("two-circles/two-circles-core.js", "TwoCirclesCore");

const P = (x, y) => ({ x, y });
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* A rolling circle keeps its centre in cx/cy, a point in x/y. */
const at = (c) => ({ x: c.cx === undefined ? c.x : c.cx, y: c.cy === undefined ? c.y : c.cy });
const cdist = (a, b) => dist(at(a), at(b));
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------------ */
/* The applet's own methods, written a second time from the bytecode.        */
/* ------------------------------------------------------------------------ */

/**
 * cCTKCycloid.updateCC(-1), literally: a = (R/r)*2 degrees (m_V is 1 and the
 * parameter -1 flips the sine), each point turns -a about the small centre,
 * then centre and points turn +2 degrees about the big centre.
 */
function appletStep(cy, R, O) {
  const delta = 2 * DEG;
  const a = delta * R / cy.r;
  const cosA = Math.cos(a), sinA = Math.sin(a);
  const cosD = Math.cos(delta), sinD = Math.sin(delta);
  const points = cy.points.map((p) => {
    const dx = p.x - cy.cx, dy = p.y - cy.cy;
    const x1 = cy.cx + dx * cosA + dy * sinA; // RotateInternal(i, -sin, cos)
    const y1 = cy.cy - dx * sinA + dy * cosA;
    const ax = x1 - O.x, ay = y1 - O.y;
    return { x: O.x + ax * cosD - ay * sinD, y: O.y + ax * sinD + ay * cosD };
  });
  const bx = cy.cx - O.x, by = cy.cy - O.y;
  return {
    r: cy.r,
    cx: O.x + bx * cosD - by * sinD,
    cy: O.y + bx * sinD + by * cosD,
    points,
  };
}

/**
 * The same step in closed form: the centre orbits the big centre, and a point
 * keeps its distance from the centre while its angle gains delta - a.
 */
function closedFormStep(cy, R, O) {
  const delta = 2 * DEG;
  const a = delta * R / cy.r;
  const T = Math.atan2(cy.cy - O.y, cy.cx - O.x) + delta;
  const orbit = Math.hypot(cy.cx - O.x, cy.cy - O.y);
  const cx = O.x + orbit * Math.cos(T), cyy = O.y + orbit * Math.sin(T);
  const points = cy.points.map((p) => {
    const d = Math.hypot(p.x - cy.cx, p.y - cy.cy);
    const phi = Math.atan2(p.y - cy.cy, p.x - cy.cx) + delta - a;
    return { x: cx + d * Math.cos(phi), y: cyy + d * Math.sin(phi) };
  });
  return { r: cy.r, cx, cy: cyy, points };
}

/** hCTKCycloid's constructor + reset, for a canvas of the given height. */
function appletCircle(height, second, ratio) {
  const R = Math.floor((Math.floor(height / 2) - 10 - 30) / 24) * 24;
  const rr = second ? ratio / (ratio - 1) : ratio;
  const r = Math.trunc(R / rr);
  return { R, r, cx: C.CENTER.x, cy: C.CENTER.y + (second ? -(R - r) : R - r) };
}

/**
 * hCTKCycloid.updateRadius, then cCTKCycloid.ResetCenter and SetRadius of the
 * second circle, with Java's 32-bit floats where the bytecode uses floats.
 */
function appletDrag(c2, p, R, O) {
  const f = Math.fround;
  const r1 = R - Math.trunc(Math.sqrt((p.x - O.x) ** 2 + (p.y - O.y) ** 2));
  if (r1 <= 0) return { cx: c2.cx, cy: c2.cy, r: c2.r };
  const dx = p.x - O.x, dy = p.y - O.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  let qx = Math.trunc(O.x - (dx / d) * (R - c2.r));
  let qy = Math.trunc(O.y - (dy / d) * (R - c2.r));
  const radius = R - r1;
  const k = f(R - c2.r);
  qx = Math.trunc(f(O.x + f(f(qx - O.x) / k) * f(R - radius)));
  qy = Math.trunc(f(O.y + f(f(qy - O.y) / k) * f(R - radius)));
  return { cx: qx, cy: qy, r: radius };
}

/* ------------------------------------------------------------------------ */
/* 1. the start                                                             */
/* ------------------------------------------------------------------------ */

{
  const s = C.start();
  const [c1, c2] = s.circles;
  check("the board is the applet's suggested 390x350",
    C.VIEW.width === 390 && C.VIEW.height === 350
    && C.CENTER.x === 195 && C.CENTER.y === 175);
  check("R = ((height/2 - 10 - 30)/24)*24 = 120, as hCTKCycloid computes",
    C.R === 120 && C.bigRadius(350) === 120 && appletCircle(350, false, 2).R === 120);
  check("a 440-high canvas (the cwru page's applet) gives R = 168",
    C.bigRadius(440) === 168 && appletCircle(440, false, 2).R === 168);
  check("both circles start with r = R/2 = 60",
    c1.r === 60 && c2.r === 60 && appletCircle(350, false, 2).r === 60);
  check("circle 1 starts below the centre and circle 2 above, touching it",
    c1.cx === 195 && c1.cy === 235 && c2.cx === 195 && c2.cy === 115
    && near(cdist(c1, C.CENTER), C.R - c1.r) && near(cdist(c2, C.CENTER), C.R - c2.r)
    && near(cdist(c1, c2), c1.r + c2.r));
  check("no points, at rest, rods and circles on, slow speed",
    c1.points.length === 0 && c2.points.length === 0 && s.running === false
    && s.rods === true && s.circlesOn === true && s.fast === false && s.explored === false);
  check("the speed is the applet's 100ms slow / 10ms fast",
    C.delay(s) === 100 && C.delay(C.setOption(s, "fast", true)) === 10);
  check("a picture is not a game: no result", C.result(s) === null);
  check("the opening status quotes the radii and the diameter case",
    C.describe(s).includes("Radii 60 and 60") && C.describe(s).includes("diameter"));
}

/* ------------------------------------------------------------------------ */
/* 2. dragging the centre, over every radius                                */
/* ------------------------------------------------------------------------ */

{
  let count = 0, sumOk = 0, touchBig = 0, touchEach = 0, opposite = 0, same = 0;
  let worstBig = 0, worstEach = 0, worstTranscription = 0;
  for (let r1 = 1; r1 < C.R; r1++) {
    const p = P(C.CENTER.x + (C.R - r1), C.CENTER.y);
    const s = C.dragCenter(C.start(), p);
    const [c1, c2] = s.circles;
    count++;
    if (c1.r === r1 && c2.r === C.R - r1) sumOk++;
    const e1 = Math.abs(cdist(c1, C.CENTER) - (C.R - c1.r));
    const e2 = Math.abs(cdist(c2, C.CENTER) - (C.R - c2.r));
    worstBig = Math.max(worstBig, e1, e2);
    if (e1 < 1.01 && e2 < 1.01) touchBig++;
    const e3 = Math.abs(cdist(c1, c2) - (c1.r + c2.r));
    worstEach = Math.max(worstEach, e3);
    if (e3 < 2.01) touchEach++;
    const cross = (c1.cx - C.CENTER.x) * (c2.cy - C.CENTER.y) - (c1.cy - C.CENTER.y) * (c2.cx - C.CENTER.x);
    const dot = (c1.cx - C.CENTER.x) * (c2.cx - C.CENTER.x) + (c1.cy - C.CENTER.y) * (c2.cy - C.CENTER.y);
    if (Math.abs(cross) < 2 && dot < 0) opposite++;
    const app = appletDrag(C.start().circles[1], p, C.R, C.CENTER);
    worstTranscription = Math.max(worstTranscription, Math.abs(app.cx - c2.cx), Math.abs(app.cy - c2.cy));
    if (Math.abs(app.cx - c2.cx) <= 1 && Math.abs(app.cy - c2.cy) <= 1) same++;
  }
  check(`every radius 1..R-1: r1 + r2 = R (${count} drags)`, sumOk === count);
  check("both circles still touch the big circle (integer truncation aside)",
    touchBig === count, `${touchBig}/${count}, worst ${worstBig.toFixed(2)}px`);
  check("the two circles still touch each other",
    touchEach === count, `${touchEach}/${count}, worst ${worstEach.toFixed(2)}px`);
  check("circle 2 is placed opposite circle 1 across the big centre",
    opposite === count, `${opposite}/${count}`);
  check("the core matches ResetCenter/SetRadius within Java's float rounding",
    same === count, `${same}/${count}, worst ${worstTranscription.toFixed(2)}px`);
  const s = C.start();
  check("dragging marks the picture explored and leaves the old one alone",
    C.dragCenter(s, P(255, 175)).explored === true && s.explored === false && s.circles[0].r === 60);
  check("a drag that would swallow the big circle is refused",
    C.dragCenter(s, P(195, 175)) === s && C.dragCenter(s, P(400, 175)) === s);
}

/* ------------------------------------------------------------------------ */
/* 3. the animation, over every radius and a full turn                      */
/* ------------------------------------------------------------------------ */

{
  const steps = 180;
  let count = 0, litOk = 0, formOk = 0, fixedOk = 0, orbitOk = 0, unchanged = 0;
  let worstLit = 0, worstForm = 0;
  for (let r1 = 1; r1 < C.R; r1++) {
    let core = C.dragCenter(C.start(), P(C.CENTER.x + (C.R - r1), C.CENTER.y));
    core = C.addPoint(core, C.touchPoint(core));
    core = C.addPoint(core, P(200, 100));
    let lit = core.circles.map((cy) => ({ ...cy, points: cy.points.map((p) => ({ ...p })) }));
    let cf = core.circles.map((cy) => ({ ...cy, points: cy.points.map((p) => ({ ...p })) }));
    const d0 = core.circles.map((cy) => cy.points.map((p) => cdist(p, cy)));
    count++;
    let litBad = false, formBad = false, fixedBad = false, orbitBad = false;
    for (let t = 0; t < steps; t++) {
      const snapshot = JSON.stringify(core);
      const orbits = core.circles.map((cy) => cdist(cy, C.CENTER));
      core = C.step(core);
      if (JSON.stringify(core) !== snapshot) unchanged++;
      if (orbits.every((v, i) => near(v, cdist(core.circles[i], C.CENTER), 1e-9))) orbitOk++;
      lit = lit.map((cy) => appletStep(cy, C.R, C.CENTER));
      cf = cf.map((cy) => closedFormStep(cy, C.R, C.CENTER));
      for (let i = 0; i < 2; i++) {
        const cy = core.circles[i];
        for (let j = 0; j < cy.points.length; j++) {
          const p = cy.points[j];
          worstLit = Math.max(worstLit, dist(p, lit[i].points[j]));
          worstForm = Math.max(worstForm, dist(p, cf[i].points[j]));
          if (dist(p, lit[i].points[j]) > 1e-9) litBad = true;
          if (dist(p, cf[i].points[j]) > 1e-9) formBad = true;
          if (!near(cdist(p, cy), d0[i][j], 1e-6)) fixedBad = true;
        }
      }
    }
    if (!litBad) litOk++;
    if (!formBad) formOk++;
    if (!fixedBad) fixedOk++;
  }
  check(`the core matches updateCC(-1) step by step for every radius (${count} x ${steps})`,
    litOk === count, `${litOk}/${count}, worst ${worstLit.toExponential(1)}`);
  check("the core matches the closed-form hypotrochoid for every radius",
    formOk === count, `${formOk}/${count}, worst ${worstForm.toExponential(1)}`);
  check("every carried point keeps its distance from its circle's centre",
    fixedOk === count, `${fixedOk}/${count}`);
  check("each centre keeps its distance from the big centre at every step",
    orbitOk === count * steps, `${orbitOk}/${count * steps}`);
  check("a step changes the position every time", unchanged === count * steps, `${unchanged}/${count * steps}`);
}

/* ------------------------------------------------------------------------ */
/* 4. the page's claims, numerically                                        */
/* ------------------------------------------------------------------------ */

{
  /* "The point common to the two small circles ... traces two curves ...
     The Double Generation Theorem states that these two curves coincide."
     Curve 1 is r2 e^{iu} - r1 e^{-i(r2/r1)u}; curve 2 at v is
     -r1 e^{iv} + r2 e^{-i(r1/r2)v}. They coincide when v = -(r2/r1)u. */
  let count = 0, coincide = 0;
  let worstGen = 0;
  for (let r1 = 3; r1 < C.R - 2; r1++) {
    const r2 = C.R - r1;
    let s = C.dragCenter(C.start(), P(C.CENTER.x + (C.R - r1), C.CENTER.y));
    s = C.addPoint(s, C.touchPoint(s));
    count++;
    let bad = false;
    for (let t = 0; t < 360; t++) {
      const T = t * 2 * DEG;
      const v = -(r2 / r1) * T;
      const p2 = { x: C.CENTER.x - r1 * Math.cos(v) + r2 * Math.cos(-(r1 / r2) * v),
                   y: C.CENTER.y - r1 * Math.sin(v) + r2 * Math.sin(-(r1 / r2) * v) };
      const p1 = s.circles[0].points[0];
      worstGen = Math.max(worstGen, dist(p1, p2));
      if (dist(p1, p2) > 1e-9) bad = true;
      s = C.step(s);
    }
    if (!bad) coincide++;
  }
  check(`page claim: the common point's two curves coincide, for every radius (${count})`,
    coincide === count, `${coincide}/${count}, worst ${worstGen.toExponential(1)}`);

  /* The identity above matches parameters; also compare the two sampled
     trails directly for a few radii, running long enough that each trail
     covers its whole curve (nearest neighbour, both ways). */
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let haus = 0;
  for (const r1 of [24, 30, 40, 48, 60, 90]) {
    const r2 = C.R - r1;
    const steps = 180 * Math.max(r1, r2) / gcd(r1, r2);
    let st = C.dragCenter(C.start(), P(C.CENTER.x + (C.R - r1), C.CENTER.y));
    st = C.addPoint(st, C.touchPoint(st));
    const a = [], b = [];
    for (let t = 0; t < steps; t++) {
      a.push(st.circles[0].points[0]);
      b.push(st.circles[1].points[0]);
      st = C.step(st);
    }
    for (const [from, to] of [[a, b], [b, a]]) {
      for (const p of from) {
        let best = Infinity;
        for (const q of to) best = Math.min(best, dist(p, q));
        haus = Math.max(haus, best);
      }
    }
  }
  check("the two sampled trails are the same point set (nearest neighbour, 6 radii)",
    haus < 5, `worst gap ${haus.toFixed(3)}px`);

  /* Copernicus: equal radii give a diameter; an interior point gives an
     ellipse with semi-axes R/2 +- d. */
  {
    let s = C.start();
    s = C.addPoint(s, C.touchPoint(s)); // the common point, at the big centre
    let maxD = 0, collinear = 0, total = 0;
    let first = null;
    for (let t = 0; t < 180; t++) {
      const p = s.circles[0].points[0];
      maxD = Math.max(maxD, dist(p, C.CENTER));
      if (first) {
        const cross = (p.x - C.CENTER.x) * (first.y - C.CENTER.y) - (p.y - C.CENTER.y) * (first.x - C.CENTER.x);
        if (Math.abs(cross) < 1e-6) collinear++;
      } else first = p;
      total++;
      s = C.step(s);
    }
    check("page claim (Copernicus): with equal radii the common point runs along a diameter",
      collinear === total - 1 && near(maxD, C.R, 0.5), `max |p-O| = ${maxD.toFixed(2)}, collinear ${collinear}/${total - 1}`);

    let e = C.start();
    e = C.addPoint(e, P(C.CENTER.x + 30, C.CENTER.y));
    const d = cdist({ x: C.CENTER.x + 30, y: C.CENTER.y }, e.circles[0]);
    let lo = Infinity, hi = 0;
    for (let t = 0; t < 180; t++) {
      const q = e.circles[0].points[0];
      const rr = dist(q, C.CENTER);
      lo = Math.min(lo, rr);
      hi = Math.max(hi, rr);
      e = C.step(e);
    }
    const hiWanted = C.R / 2 + d, loWanted = Math.abs(C.R / 2 - d);
    check("with equal radii an interior point traces an ellipse of semi-axes R/2 +- d",
      near(hi, hiWanted, 0.5) && near(lo, loWanted, 0.5),
      `${lo.toFixed(2)}..${hi.toFixed(2)} vs ${loWanted.toFixed(2)}..${hiWanted.toFixed(2)}`);
  }

  /* The number of cusps of a hypocycloid is the ratio, when it is a whole
     number (cut-the-knot's Hypocycloids page says so; the cwru page does not). */
  {
    const cusps = [];
    for (const k of [2, 3, 4, 5, 6, 8, 10, 12]) {
      const r = C.R / k;
      let s = C.dragCenter(C.start(), P(C.CENTER.x + (C.R - r), C.CENTER.y));
      s = C.addPoint(s, C.touchPoint(s));
      const vals = [];
      for (let t = 0; t < 180; t++) {
        vals.push(dist(s.circles[0].points[0], C.CENTER));
        s = C.step(s);
      }
      // A cusp is where the point touches the big circle; the 2-degree
      // sampling can straddle the exact touch, so count entries into R-1.
      let peaks = 0;
      for (let t = 0; t < vals.length; t++) {
        if (vals[t] >= C.R - 1 && vals[(t + vals.length - 1) % vals.length] < C.R - 1) peaks++;
      }
      cusps.push([k, peaks]);
    }
    check("a whole ratio k gives a k-cusped hypocycloid",
      cusps.every(([k, n]) => k === n), JSON.stringify(cusps));
  }

  /* "The blue points (there are 24 of them)": drawUnits draws 10 marks above
     and 10 below the centre, at R/10 spacing, so 20 (and R is the multiple of
     24). "Ratios 2, 3, 5, 7 are quite easy to obtain": exact whole ratios are
     the divisors of R. */
  {
    const marks = 10 * 2;
    const exact = [2, 3, 5, 7].map((k) => [k, C.R % k === 0]);
    check("page says 24 blue marks; the applet's drawUnits draws 20 (10 above + 10 below)",
      marks === 20 && marks !== 24 && C.R % 24 === 0);
    check("of ratios 2, 3, 5, 7 only the divisors of R are exact (2, 3, 5 at R=120)",
      JSON.stringify(exact) === JSON.stringify([[2, true], [3, true], [5, true], [7, false]]),
      JSON.stringify(exact));
    check("ratios that divide 24 are exact for every board",
      [2, 3, 4, 6, 8, 12].every((k) => (24 % k === 0) && (C.R % k === 0)));
  }
}

/* ------------------------------------------------------------------------ */
/* 5. the rest of the applet's behaviour                                    */
/* ------------------------------------------------------------------------ */

{
  let s = C.start();
  for (let i = 0; i < 60; i++) s = C.addPoint(s, P(200 + i, 100));
  check("at most 50 points are carried", s.circles[0].points.length === 50 && s.circles[1].points.length === 50);
  const before = s;
  check("a 51st point is refused", C.addPoint(s, P(250, 250)) === before);
  const s0 = C.start();
  check("a click within 2 (Manhattan) of circle 1's centre is ignored",
    C.addPoint(s0, P(195, 237)) === s0 && Math.abs(195 - 195) + Math.abs(237 - 235) === 2);
  check("a click further away is taken, with a fresh colour",
    C.addPoint(C.start(), P(195, 238)).circles[0].points.length === 1
    && C.addPoint(C.start(), P(195, 238)).circles[0].points[0].hue === 0
    && C.addPoint(C.addPoint(C.start(), P(195, 238)), P(195, 238)).circles[0].points[1].hue === 1);
  const added = C.addPoint(C.start(), P(150, 250));
  check("the same point is carried by both circles", dist(added.circles[0].points[0], added.circles[1].points[0]) === 0);

  const fast = C.setOption(C.start(), "fast", true);
  const rodsOff = C.setOption(fast, "rods", false);
  check("options change one flag and keep the rest",
    fast.fast === true && rodsOff.rods === false && rodsOff.fast === true && rodsOff.circlesOn === true);
  check("an unknown option is refused", C.setOption(rodsOff, "nonsense", true) === rodsOff);

  let r = C.dragCenter(C.start(), P(255, 175));
  r = C.addPoint(r, P(100, 100));
  r = C.setRunning(r, true);
  const back = C.reset(r);
  check("Reset clears the points and realigns the centres but keeps the radii",
    back.circles[0].points.length === 0 && back.circles[0].r === r.circles[0].r
    && back.circles[0].cx === 195 && back.circles[0].cy === 175 + (C.R - back.circles[0].r)
    && back.circles[1].cx === 195 && back.circles[1].cy === 175 - (C.R - back.circles[1].r)
    && back.time === 0);
  check("Reset keeps running, the Fast flag and the picture's marks",
    back.running === true && back.fast === false && back.explored === true);

  const pos = C.position(added);
  check("the saved position is plain JSON: radii, centres and the points",
    JSON.parse(JSON.stringify(pos)).radii[0] === 60
    && pos.points.length === 1 && pos.points[0].x === 150 && pos.points[0].y === 250
    && pos.centers.length === 2 && typeof pos.running === "boolean");
}

done("two-circles");

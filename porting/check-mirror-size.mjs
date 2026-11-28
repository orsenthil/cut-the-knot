#!/usr/bin/env node
"use strict";

/*
 * Logic test for mirror-size/mirror-size-core.js.
 *
 *   node porting/check-mirror-size.mjs
 *
 * Section 3 writes MirrorSizeCanvas.Compute()/Reflect() a second time, as
 * literally as the bytecode allows (including its six-way sort by y), and
 * compares all nine constructed points with the core over 139,968 states:
 * every ordered choice of three heights from a nine-value grid, four x values
 * per marker and three wall positions. Sections 4 and 5 check the page's
 * claims: the mirror is half the height, it does not depend on the distance
 * to the wall or on the eye height, A and C are the midpoints and the two
 * sight lines cross the wall there, so no shorter mirror can work. The
 * "66 inches tall, 5 feet away" example is checked exactly.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("mirror-size/mirror-size-core.js", "MirrorSizeCore");
const TOL = 1e-9;
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const samePoint = (a, b, tol = TOL) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const point = (x, y) => ({ x, y });
const stateOf = (h, e, t, opts = {}) => Object.assign({
  H: point(h[0], h[1]), E: point(e[0], e[1]), T: point(t[0], t[1]),
  showNames: false, showReflections: false, fixEyeLevel: false,
}, opts);

/* ------------------------------------------------------------ 1. the opening */

{
  const s = C.start();
  equal("the opening markers use the applet's canvas fractions",
    [s.H, s.E, s.T], [point(270, 60), point(270, 90), point(270, 180)]);
  check("all three AWT checkboxes start unchecked",
    !s.showNames && !s.showReflections && !s.fixEyeLevel);
  const f = C.compute(s);
  equal("the opening A is the midpoint of head and eye", f.CH, point(180, 75));
  equal("the opening B is at eye height on the wall", f.CY, point(180, 90));
  equal("the opening C is the midpoint of toe and eye", f.CT, point(180, 135));
  equal("the opening virtual head is reflected across the wall", f.DH, point(90, 60));
  equal("the opening virtual eye and toe are reflected too", [f.DY, f.DT],
    [point(90, 90), point(90, 180)]);
  check("the opening mirror is 60 units and the person is 120 units",
    f.mirrorLength === 60 && f.span === 120);
}

/* ----------------------------------------------------- 2. an exact example */

{
  const f = C.compute(stateOf([270, 40], [270, 70], [270, 160]));
  const x = C.crossings(f);
  check("an exact drawing puts A where E-H' meets E'-H", samePoint(x.A, f.CH));
  check("an exact drawing puts C where E-T' meets E'-T", samePoint(x.C, f.CT));
  check("the sight lines cross the wall at A and C",
    samePoint(x.headRay, f.CH) && samePoint(x.toeRay, f.CT));
  check("that mirror is exactly half of 120 units",
    near(f.mirrorLength, 60) && near(x.C.y - x.A.y, f.mirrorLength));
}

/* ------------------------- 3. a second transcription of Compute()/Reflect() */

/*
 * MirrorSizeCanvas.Compute(), straight from javap: it compares Hm.y with
 * Ym.y with dcmpg, then Tm.y against the relevant y values, and assigns the
 * six-way ordering. CH/CY/CT get x = width/2; Reflect(p,m,out) writes
 * out.x = 2*m - p.x and out.y = p.y into objects it has already allocated.
 */
function appletCompute(hm, ym, tm, wall) {
  const pt = (x, y) => ({ x, y });
  const dcmpg = (a, b) => (Number.isNaN(a) || Number.isNaN(b) ? 1 : a < b ? -1 : a > b ? 1 : 0);
  const reflect = (p, m, out) => { out.x = 2 * m - p.x; out.y = p.y; };
  let H, Y, T;
  if (dcmpg(hm.y, ym.y) < 0) {
    if (dcmpg(tm.y, hm.y) < 0) { H = tm; Y = hm; T = ym; }
    else if (dcmpg(tm.y, ym.y) < 0) { H = hm; Y = tm; T = ym; }
    else { H = hm; Y = ym; T = tm; }
  } else {
    if (dcmpg(tm.y, ym.y) < 0) { H = tm; Y = ym; T = hm; }
    else if (dcmpg(tm.y, hm.y) < 0) { H = ym; Y = tm; T = hm; }
    else { H = ym; Y = hm; T = tm; }
  }
  const CH = pt(0, 0), CY = pt(0, 0), CT = pt(0, 0);
  CH.x = wall; CY.x = wall; CT.x = wall;
  CY.y = Y.y;
  CH.y = (H.y + Y.y) / 2;
  CT.y = (T.y + Y.y) / 2;
  const DH = pt(0, 0), DY = pt(0, 0), DT = pt(0, 0);
  reflect(H, wall, DH);
  reflect(Y, wall, DY);
  reflect(T, wall, DT);
  return { H, Y, T, CH, CY, CT, DH, DY, DT };
}

{
  const ys = [20, 45, 70, 95, 120, 145, 170, 195, 220];
  const xs = [30, 90, 270, 330];
  const walls = [120, 180, 240];
  const names = ["H", "Y", "T", "CH", "CY", "CT", "DH", "DY", "DT"];
  let cases = 0, worst = 0, mismatches = 0;
  let halfFailures = 0, wallFailures = 0, eyeFailures = 0;
  const byHeadToe = new Map();
  for (const hy of ys) for (const ey of ys) for (const ty of ys) {
    const byEyeAndWall = new Map();
    for (const hx of xs) for (const ex of xs) for (const tx of xs) {
      const s = stateOf([hx, hy], [ex, ey], [tx, ty]);
      for (const wall of walls) {
        const core = C.compute(s, wall);
        const ap = appletCompute(s.H, s.E, s.T, wall);
        for (const name of names) {
          cases++;
          const err = Math.max(Math.abs(core[name].x - ap[name].x), Math.abs(core[name].y - ap[name].y));
          worst = Math.max(worst, err);
          if (err !== 0) mismatches++;
        }
        // The page's formula, over all orderings including the applet's
        // top/middle/bottom relabelling quirk.
        const span = Math.max(hy, ey, ty) - Math.min(hy, ey, ty);
        if (Math.abs(core.mirrorLength - span / 2) > TOL) halfFailures++;
        const key = `${wall}`;
        if (!byEyeAndWall.has(key)) byEyeAndWall.set(key, core.mirrorLength);
        else if (!near(byEyeAndWall.get(key), core.mirrorLength)) wallFailures++;
      }
    }
    // Distance and eye height cannot change the mirror length: compare the
    // same head and toe with every eye height in the grid.
    if (ey >= hy && ey <= ty) {
      const key = `${hy}:${ty}`;
      const len = C.compute(stateOf([270, hy], [270, ey], [270, ty])).mirrorLength;
      if (byHeadToe.has(key) && !near(byHeadToe.get(key), len)) eyeFailures++;
      byHeadToe.set(key, len);
    }
  }
  check(`the core and the bytecode agree on ${cases} constructed points`, mismatches === 0, `${mismatches} differ, worst ${worst}`);
  check("that is 139,968 states times nine points", cases === 139968 * 9);
  check(`the mirror is half the span in every state (${halfFailures} failures)`, halfFailures === 0);
  check(`changing distance or wall position never changes it (${wallFailures} failures)`, wallFailures === 0);
  check(`changing eye height never changes it (${eyeFailures} failures)`, eyeFailures === 0);
}

/* ------------------------------- 4. the page's claim, in the normal ordering */

{
  const ys = [20, 45, 70, 95, 120, 145, 170, 195, 220];
  let count = 0, midpointFailures = 0, rayFailures = 0, halfClaimFailures = 0;
  let shortestFailures = 0, segmentsTested = 0, eyeChanges = 0, eyeMoveFailures = 0;
  for (let i = 0; i < ys.length; i++) for (let j = i + 1; j < ys.length; j++) {
    for (let k = j + 1; k < ys.length; k++) {
      const [hy, ey, ty] = [ys[i], ys[j], ys[k]];
      const f = C.compute(stateOf([270, hy], [270, ey], [270, ty]));
      const x = C.crossings(f);
      count++;
      if (!samePoint(x.A, f.CH) || !samePoint(x.C, f.CT)) midpointFailures++;
      if (!samePoint(x.headRay, f.CH) || !samePoint(x.toeRay, f.CT)) rayFailures++;
      if (!near(f.mirrorLength, (ty - hy) / 2)) halfClaimFailures++;
      // Any shorter piece of the wall misses at least one of those crossings.
      for (const lo of ys) for (const hi of ys) {
        if (hi <= lo) continue;
        segmentsTested++;
        const seesBoth = lo <= x.A.y + TOL && hi >= x.C.y - TOL;
        if (seesBoth && hi - lo < f.mirrorLength - TOL) shortestFailures++;
      }
    }
  }
  // Hold head and toe still; slide the eye through every height between.
  for (let i = 0; i < ys.length; i++) for (let k = i + 1; k < ys.length; k++) {
    const first = C.compute(stateOf([270, ys[i]], [270, ys[i + 1]], [270, ys[k]])).mirrorLength;
    for (let j = i + 2; j < k; j++) {
      eyeChanges++;
      if (!near(C.compute(stateOf([270, ys[i]], [270, ys[j]], [270, ys[k]])).mirrorLength, first)) eyeMoveFailures++;
    }
  }
  check(`all ${count} ordered triples have A and C at the midpoints`, midpointFailures === 0);
  check("the eye to H' and eye to T' rays cross the wall at A and C", rayFailures === 0);
  check(`all ${count} triples have mirror length = height / 2`, halfClaimFailures === 0);
  check(`none of ${segmentsTested} shorter wall pieces shows both head and toes`, shortestFailures === 0);
  check(`the ${eyeChanges} eye heights between head and toes change nothing`, eyeMoveFailures === 0);
}

/* ------------------------------------- 5. the 66-inch, 5-foot-away question */

{
  // The page asks about a 66-inch person 5 feet (60 inches) from the wall.
  // Use inches as the units: head y=10, toe y=76, so the height is 66.
  let worst = 0;
  for (const eyeY of [20, 43, 64, 75]) for (const x of [10, 60, 120, 300]) {
    const f = C.compute(stateOf([x, 10], [x, eyeY], [x, 76]));
    worst = Math.max(worst, Math.abs(f.mirrorLength - 33));
  }
  check("a 66-inch person needs a 33-inch mirror at any distance or eye height", worst === 0);
}

/* ----------------------------------------------- 6. dragging and checkboxes */

{
  const s = C.start();
  const h = C.move(s, "H", { x: 200, y: 90 });
  check("dragging any marker copies its x onto all three markers",
    h.H.x === 200 && h.E.x === 200 && h.T.x === 200);
  check("dragging the head changes only the head's height",
    h.H.y === 90 && h.E.y === s.E.y && h.T.y === s.T.y);
  const locked = C.option(s, "fixEyeLevel", true);
  check("turning on Fix eye level does not move the eye", locked.E.y === s.E.y);
  const e = C.move(locked, "E", { x: 60, y: 200 });
  check("a fixed eye keeps its height but still moves sideways with the body",
    e.E.y === s.E.y && e.H.x === 60 && e.T.x === 60);
  check("an unfixed eye moves vertically again", C.move(s, "E", { x: 60, y: 40 }).E.y === 40);
  check("unknown markers are refused", C.move(s, "Z", { x: 1, y: 1 }) === s);
  check("dragging off the board clamps the handle inside it", (() => {
    const q = C.move(s, "T", { x: -500, y: 5000 });
    return q.T.x === C.MARGIN && q.T.y === C.HEIGHT - C.MARGIN;
  })());
  const o = C.option(C.option(s, "showNames", true), "showReflections", true);
  check("the three checkboxes are independent",
    o.showNames && o.showReflections && !o.fixEyeLevel &&
    !C.option(o, "showNames", false).showNames);
  check("the status line reports both lengths and the distance", (() => {
    const text = C.describe(s, C.compute(s));
    return /60\.0 units/.test(text) && /120\.0 units/.test(text) && /half/.test(text) && /90 units/.test(text);
  })());
  // The applet relabels the highest/lowest marker as head/toe. Check the
  // consequence is exposed honestly rather than hidden.
  const flipped = C.compute(stateOf([270, 40], [270, 20], [270, 160]));
  check("an eye above the head makes the span eye-to-toe, as in the applet",
    flipped.H.y === 20 && flipped.mirrorLength === 70 && flipped.span === 140);
}

done("mirror-size");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for mirror-sphere/mirror-sphere-core.js.
 *
 *   node porting/check-mirror-sphere.mjs
 *
 * 1. The opening position, the gliders and the applet's parameters.
 * 2. A second, independent transcription of MirrorSphereCanvas.DrawReflection
 *    (with GeoSDoub.ComputeSignedAngle, Rotate, Intersect and SecondPoint),
 *    compared with the core over a grid of gaze angles and eye heights, at
 *    several MaxIt values, and over random configurations.
 * 3. The page's one sentence (the traced reflection is of the observer's own
 *    body) checked over the whole grid: when the ray does reach the body the
 *    crossing is really on the body segment and ends the last red segment;
 *    the grid also shows that it does NOT always get there in 500 steps, so
 *    the maths section states that honestly. Plus the bounces' circle
 *    invariant, the MaxIt prefix property and the applet's NaN quirk.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mirror-sphere/mirror-sphere-core.js", "MirrorSphereCore");
const G = C.geometry();
const TOL = 1e-8;
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const closePoint = (a, b, tol = TOL) => finite(a) && finite(b) &&
  Math.hypot(a.x - b.x, a.y - b.y) <= tol;
const atPoint = (p) => `(${p.x.toFixed(4)}, ${p.y.toFixed(4)})`;

/* ------------------------------------------------ 1. the opening position */

{
  equal("the canvas is the applet's 400 by 250", [G.width, G.height], [400, 250]);
  equal("the circle centre and radius follow min(W,H)/3",
    [G.center, G.radius], [{ x: 200, y: 125 }, 250 / 3]);
  equal("the body is the vertical diameter of the sphere",
    [G.bottom, G.top], [{ x: 200, y: 125 + 250 / 3 }, { x: 200, y: 125 - 250 / 3 }]);

  const s = C.start();
  check("the eye starts at CreateMidPoint(0.3), above the centre",
    near(s.t, 0.3) && s.head.x === 200 && near(s.head.y, 91.66666666666667));
  check("the gaze point starts on the sphere inside the applet's random arc",
    closePoint(s.up, C.helpers.onSphere(s.angle)) &&
      s.angle >= Math.PI / 2 - Math.PI / 10 - 1e-12 &&
      s.angle <= Math.PI / 2 + Math.PI / 10 + 1e-12);
  check("the applet's MaxIt parameter defaults to 500 and radii are drawn",
    s.maxIt === 500 && s.showRadii === true);

  const moved = C.setHeight(s, 2);
  check("dragging the eye onto the line clamps it to the canvas",
    moved.t === 1.25 && near(moved.head.y, 250) && near(s.head.y, 91.66666666666667) &&
      near(C.setHeight(s, -2).head.y, 0));
  check("dragging the gaze point glides it along the circle",
    closePoint(C.moveUp(s, { x: 300, y: 125 }).up, { x: 200 + 250 / 3, y: 125 }, 1e-9));
  check("MaxIt is capped and rounded like an integer parameter",
    C.setMaxIt(s, 10000).maxIt === 1000 && C.setMaxIt(s, 2.6).maxIt === 3 &&
      C.setMaxIt(s, 0).maxIt === 1 && s.maxIt === 500);
}

/* ------------------------------- 2. a second transcription of the bytecode */

/*
 * Written from javap, independently of the core: p2..p8 are the applet's own
 * local slots in DrawReflection, and each helper repeats the bytecode formula.
 */
function jSq(a, b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); }
function jDist(a, b) { return Math.sqrt(jSq(a, b)); }
function jOrient(a, b, c) {
  return b.x * (c.y - a.y) + c.x * (a.y - b.y) + a.x * (b.y - c.y) > 0 ? 1 : -1;
}
function jAngle(a, b, c) {
  const v = (jSq(a, b) + jSq(a, c) - jSq(b, c)) / 2 / jDist(a, b) / jDist(a, c);
  return jOrient(a, b, c) === 1 ? Math.acos(v) : -Math.acos(v);
}
function jRotate(p, c, t, dir) {
  const u = Math.cos(t), v = Math.sin(t);
  return {
    x: c.x + u * (p.x - c.x) - dir * v * (p.y - c.y),
    y: c.y + dir * v * (p.x - c.x) + u * (p.y - c.y),
  };
}
function jSecond(p1, p2, c) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const k = -2 * (dx * (p1.x - c.x) + dy * (p1.y - c.y)) / (dx * dx + dy * dy);
  return { x: p1.x + k * dx, y: p1.y + k * dy };
}
function jIntersect(a, b, c, d) {
  const l4 = a.y - b.y, l6 = b.x - a.x, l8 = a.x * b.y - a.y * b.x;
  const l10 = c.y - d.y, l12 = d.x - c.x, l14 = c.x * d.y - c.y * d.x;
  const l16 = l6 * l14 - l12 * l8, l18 = l8 * l10 - l14 * l4;
  const l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return { x: 0 / 0, y: 0 / 0 }; // Java NaNd
  return { x: l16 / l20, y: l18 / l20 };
}
const jVertical = (a, b) => Math.abs(a.x - b.x) < 1;
const jHorizontal = (a, b) => Math.abs(a.y - b.y) < 1;
function jBetween(a, b, c) {
  return jHorizontal(a, c) ? (c.x - b.x) * (a.x - b.x) < 0 : (c.y - b.y) * (a.y - b.y) < 0;
}
function appletTrace(angle, t, maxIt) {
  const c = { x: 200, y: 125 }, r = 250 / 3;
  const up = { x: c.x + r * Math.cos(angle), y: c.y - r * Math.sin(angle) };
  const bottom = { x: c.x, y: c.y + r };
  const top = { x: c.x, y: c.y - r };
  // DoubLine.CreateMidPoint(t) = m_1 * t + m_2 * (1 - t), m_1 = Bottom.
  const head = { x: bottom.x * t + top.x * (1 - t), y: bottom.y * t + top.y * (1 - t) };
  let p4 = null;
  let p5 = jSecond(up, jRotate(up, c, jAngle(up, head, c), 1), c);
  let p6 = false, p7 = 0, p8 = up;
  const segments = [[head, up]], normals = [];
  let hit = null, hitAt = null;
  for (;;) {
    if (p6) break;
    p7++;
    if (p7 >= maxIt) break;
    if (!jVertical(p8, p5)) {
      const x = jIntersect(p8, p5, head, bottom);
      if (jBetween(p8, x, p5) && jBetween(head, x, bottom)) {
        p5 = x; p6 = true; hit = { x: x.x, y: x.y }; hitAt = p7;
      }
    }
    segments.push([p8, p5]);
    if (p6) break;
    normals.push([c, p5]);
    p4 = jRotate(p5, c, jAngle(p5, p8, c), 1);
    p8 = p5;
    p5 = jSecond(p8, p4, c);
  }
  return { segments, normals, hit, hitAt, bounces: p7 };
}
function samePoint(a, b) {
  return (finite(a) && finite(b) && closePoint(a, b, 1e-9)) ||
    (!finite(a) && !finite(b));
}
function sameTrace(f, j, label, problems) {
  if (f.segments.length !== j.segments.length) {
    problems.push(`${label}: ${f.segments.length} vs ${j.segments.length} segments`);
    return;
  }
  for (let i = 0; i < j.segments.length; i++) {
    if (!samePoint(f.segments[i].from, j.segments[i][0]) ||
        !samePoint(f.segments[i].to, j.segments[i][1])) {
      problems.push(`${label}: red segment ${i} ${atPoint(f.segments[i].to)} vs ${atPoint(j.segments[i][1])}`);
      return;
    }
  }
  if (f.radii.length !== j.normals.length) {
    problems.push(`${label}: ${f.radii.length} vs ${j.normals.length} radii`);
    return;
  }
  for (let i = 0; i < j.normals.length; i++) {
    if (!samePoint(f.radii[i].to, j.normals[i][1])) {
      problems.push(`${label}: grey radius ${i}`);
      return;
    }
  }
  if ((!f.hit) !== (!j.hit) || f.hitAt !== j.hitAt || f.bounces !== j.bounces) {
    problems.push(`${label}: hit ${!!f.hit}/${!!j.hit} at ${f.hitAt}/${j.hitAt}, bounces ${f.bounces}/${j.bounces}`);
  }
}

{
  const problems = [];
  let compared = 0;
  for (let deg = 0; deg < 360; deg += 2) {
    for (let k = -5; k <= 25; k++) {
      const t = k / 20;
      const angle = (deg * Math.PI) / 180;
      const s = C.start({ angle, t, maxIt: 60 });
      sameTrace(C.trace(s), appletTrace(angle, t, 60),
        `angle ${deg} t ${t}`, problems);
      compared++;
    }
  }
  check(`the core matches the bytecode on a 180 x 31 grid (${compared} configurations)`,
    problems.length === 0, problems.slice(0, 3).join("; "));

  const limits = [];
  for (const maxIt of [1, 2, 3, 7, 60]) {
    for (let deg = 5; deg < 360; deg += 17) {
      const angle = (deg * Math.PI) / 180, t = (deg % 41) / 40;
      sameTrace(C.trace(C.start({ angle, t, maxIt })), appletTrace(angle, t, maxIt),
        `maxIt ${maxIt}, angle ${deg}`, limits);
    }
  }
  check("the core matches the bytecode at every small MaxIt, including the cut-off",
    limits.length === 0, limits.slice(0, 3).join("; "));

  const rand = rng(20261128);
  const randomProblems = [];
  for (let i = 0; i < 200; i++) {
    const angle = rand() * 2 * Math.PI;
    const t = -0.25 + rand() * 1.5;
    const maxIt = 500;
    sameTrace(C.trace(C.start({ angle, t, maxIt })), appletTrace(angle, t, maxIt),
      `random ${i}`, randomProblems);
  }
  check("the core matches the bytecode on 200 random full-length traces",
    randomProblems.length === 0, randomProblems.slice(0, 3).join("; "));
}

/* ------------------------------------ 3. the page's question, over the grid */

{
  let hits = 0, misses = 0, degenerate = 0;
  let badCrossing = 0, offCircle = 0, extraCrossings = 0;
  let examples = 0;
  for (let deg = 0; deg < 360; deg += 3) {
    for (let k = -5; k <= 25; k++) {
      const t = k / 20;
      const angle = (deg * Math.PI) / 180;
      const f = C.trace(C.start({ angle, t, maxIt: 500 }));
      if (f.degenerate) { degenerate++; continue; }
      if (f.hit) {
        hits++;
        // The last red segment must end on the body, between head and bottom.
        const p = f.hit;
        if (Math.abs(p.x - G.bottom.x) > TOL || p.y < G.top.y - TOL ||
            p.y > G.bottom.y + TOL || !closePoint(f.segments[f.segments.length - 1].to, p)) {
          badCrossing++;
        }
        // Earlier segments must not already have met the body.
        for (let i = 1; i < f.segments.length - 1; i++) {
          const a = f.segments[i].from, b = f.segments[i].to;
          const x = C.helpers.intersect(a, b, G.bottom, f.head);
          if (C.helpers.between(a, x, b) && C.helpers.between(G.bottom, x, f.head)) extraCrossings++;
        }
        if (examples < 3) {
          check(`a hit ends exactly on the body (angle ${deg}, t ${t})`,
            badCrossing === 0 && p.y >= G.top.y && p.y <= G.bottom.y);
          examples++;
        }
      } else {
        misses++;
      }
      // Every traced spot on the mirror is on the circle (the hit is inside).
      for (let i = 1; i < f.path.length - (f.hit ? 1 : 0); i++) {
        if (!near(Math.hypot(f.path[i].x - G.center.x, f.path[i].y - G.center.y), G.radius, 1e-7)) {
          offCircle++;
        }
      }
    }
  }
  check("a hit is always on the observer's body segment", badCrossing === 0, `${badCrossing} bad`);
  check("no earlier red segment crossed the body before the hit", extraCrossings === 0, `${extraCrossings} early crossings`);
  check("every reflection point stays on the sphere", offCircle === 0, `${offCircle} off-circle points`);
  check("the page is not an 'always' claim: both outcomes occur on the grid",
    hits > 0 && misses > 0, `hits ${hits}, misses ${misses}`);
  // Pinned counts, so a change in the port's geometry is visible. The page
  // asks a question rather than making an "always" claim; the count shows why.
  check("the grid has exactly 1100 hits and 2483 misses in 500 steps",
    hits === 1100 && misses === 2483, `hits ${hits}, misses ${misses}, degenerate ${degenerate}`);
  check("a few exact alignments degenerate, as in the Java SecondPoint divide",
    degenerate === 137, `degenerate ${degenerate}`);
}

/* ---------------------------------- 4. limits, quirk, status and randomness */

{
  const base = C.start({ angle: 1.4, t: 0.05, maxIt: 40 });
  const full = C.trace(C.start({ angle: 1.4, t: 0.05, maxIt: 500 }));
  let badPrefix = 0;
  for (let k = 1; k <= 40; k++) {
    const f = C.trace(C.setMaxIt(base, k));
    if (f.segments.length !== Math.min(k, full.segments.length)) badPrefix++;
    for (let i = 0; i < f.segments.length; i++) {
      if (!closePoint(f.segments[i].to, full.segments[i].to)) badPrefix++;
    }
  }
  check("MaxIt k draws exactly the first k reflections of the full trace", badPrefix === 0, `${badPrefix} mismatches`);

  const straightUp = C.trace(C.start({ angle: Math.PI / 2, t: 0.7 }));
  check("the exact top point degenerates in both the core and the applet",
    straightUp.degenerate &&
      appletTrace(Math.PI / 2, 0.7, 500).segments.slice(1).some(([, b]) => !finite(b)));
  const movedOff = C.trace(C.start({ angle: Math.PI / 2 + 0.14, t: 0.05, maxIt: 40 }));
  check("moving the eye off that alignment gives a finite, returning ray",
    !movedOff.degenerate && !!movedOff.hit, C.describe(movedOff));

  check("a returning ray says it is a reflection of yourself",
    /reflection of yourself/.test(C.describe(movedOff)));
  const wandering = C.trace(C.start({ angle: (80 * Math.PI) / 180, t: 0.3 }));
  check("a ray that misses says so, without claiming a win",
    !wandering.hit && /has not reached your body/.test(C.describe(wandering)));
  check("the degenerate status asks the player to move the gaze point",
    /line up exactly/.test(C.describe(straightUp)));

  const rand = rng(7);
  let low = 0, high = 0, outside = 0;
  for (let i = 0; i < 2000; i++) {
    const a = C.randomAngle(rand);
    if (a < Math.PI / 2) low++; else high++;
    if (a < Math.PI / 2 - Math.PI / 10 - 1e-12 || a > Math.PI / 2 + Math.PI / 10 + 1e-12) outside++;
  }
  check("random starts use both signs and stay in the applet's 36-degree arc",
    low > 0 && high > 0 && outside === 0, `low ${low}, high ${high}, outside ${outside}`);

  const again = C.trace(C.start({ angle: Math.PI / 2 + 0.14, t: 0.05, maxIt: 40 }));
  check("tracing is deterministic", JSON.stringify(again) === JSON.stringify(movedOff));
}

done("mirror-sphere");

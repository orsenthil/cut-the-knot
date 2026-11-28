#!/usr/bin/env node
"use strict";

/*
 * Logic test for n-circle-rack/n-circle-rack-core.js.
 *
 *   node porting/check-n-circle-rack.mjs
 *
 * Checks the applet's option ranges and radius formula, the shape of all
 * 2N-1 rows for every N=3..10 and percent=0..105 (848 configurations), the
 * result of dragging every interior bottom bottle over a grid of positions,
 * and every claim the page makes about the top layer. The whole geometry is
 * then transcribed a second time, straight from the javap listing of
 * NCircleRackCanvas and GeoSDoub, and compared with the core over the entire
 * parameter space. Finally, a few vectors captured by running the original
 * .class files through a Java harness are checked as golden data.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("n-circle-rack/n-circle-rack-core.js", "NCircleRackCore");

/* ------------------------------------------------------------ 1. the setup */

{
  const s = C.start({});
  check("default N is 4", s.n === C.N_DEFAULT && s.n === 4);
  check("default percent is 50", s.percent === C.P_DEFAULT && s.percent === 50);
  check("slider ranges match the applet", C.N_MIN === 3 && C.N_MAX === 10 &&
    C.P_MIN === 0 && C.P_MAX === 105);
  check("statement is off by default", s.showStatement === false);
  check("canvas is the applet's 400x300", C.WIDTH === 400 && C.HEIGHT === 300);
  check("side points are at the applet's positions", s.p1.x === 101 && s.p1.y === 270 &&
    s.p2.x === 299 && s.p2.y === 270);
  check("default radius is interpolated between 2N and 2(N+1) bottles",
    Math.abs(s.radius - (198 / 8 + (198 / 10 - 198 / 8) * 0.5)) < 1e-12);
  check("N is clamped to the spinner range",
    C.start({ n: 1 }).n === 3 && C.start({ n: 99 }).n === 10);
  check("percent is clamped to the scrollbar range",
    C.start({ percent: -5 }).percent === 0 && C.start({ percent: 500 }).percent === 105);
  check("percent 0 packs N bottles tightly on the floor",
    Math.abs(C.start({ n: 7, percent: 0 }).radius - (198 / (2 * 7))) < 1e-12);
  check("percent 100 leaves room for an (N+1)st bottle",
    Math.abs(C.start({ n: 7, percent: 100 }).radius - (198 / (2 * 8))) < 1e-12);
  const s4 = C.start({ n: 4 });
  check("bottom row starts on the floor with even spacing",
    Math.abs(s4.bottom[0].x - (101 + s4.radius)) < 1e-12 &&
    Math.abs(s4.bottom[3].x - (299 - s4.radius)) < 1e-12 &&
    Math.abs(s4.bottom[1].x - s4.bottom[0].x - 198 / 4) < 1e-12 &&
    s4.bottom.every((c) => Math.abs(c.y - (270 - s4.radius)) < 1e-12));
  check("pure functions leave the previous state alone", (() => {
    const before = JSON.stringify(s4);
    C.setN(s4, 9); C.setPercent(s4, 105); C.drag(s4, 1, 200); C.setStatement(s4, true);
    return JSON.stringify(s4) === before;
  })());
}

/* ------------------------------------------- 2. every configuration, exactly */

{
  let rowCountOK = true, lengthsOK = true, bottomsOK = true, finiteOK = true;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let p = C.P_MIN; p <= C.P_MAX; p++) {
      const s = C.start({ n, percent: p });
      if (s.rows.length !== 2 * n - 1) rowCountOK = false;
      for (let i = 0; i < s.rows.length; i++) {
        if (s.rows[i].length !== (i % 2 === 0 ? n : n - 1)) lengthsOK = false;
        for (const c of s.rows[i]) {
          if (c === null) continue; // the applet silently stops on a missing tangent
          if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) finiteOK = false;
          if (!Number.isFinite(c.r) || Math.abs(c.r - s.radius) > 1e-12) bottomsOK = false;
        }
      }
    }
  }
  check("every rack has 2N-1 layers (N=3..10, percent=0..105)", rowCountOK);
  check("layers alternate N and N-1 bottles", lengthsOK);
  check("every computed bottle has the same radius", bottomsOK);
  check("every computed centre is finite", finiteOK);

  // The top row is complete at every initial setting: the applet's own
  // deterministic choice of tangent always gives a level top layer.
  let completeTop = true, levelTop = true;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let p = C.P_MIN; p <= C.P_MAX; p++) {
      const s = C.start({ n, percent: p });
      const top = C.topRow(s);
      if (top.length !== n || top.some((c) => !c)) completeTop = false;
      else if (C.levels(top, 1e-6).length !== 1) levelTop = false;
    }
  }
  check("the initial top layer is always complete", completeTop);
  check("the initial top layer is always level", levelTop);
}

/* ----------------------------- 3. the same answers as the applet's own code */

/*
 * A second, independent transcription of NCircleRackCanvas.Compute and the
 * GeoSDoub intersection methods, taken line by line from `javap -c -p`.
 * Variable names follow the bytecode's local slots (S2, S4, ...). This code
 * deliberately does not call anything in the core.
 */
function appletRack(n, percent, bottomOverride) {
  const W = 400, H = 300;
  let Radius = 0, P1, P2, B = [], Circle = [];
  let M = 0;

  // GeoSDoub.Intersect(DoubCircle, DoubCircle)
  function circleIntersect(c1, r1, c2, r2) {
    const dx = c1.x - c2.x, dy = c1.y - c2.y;
    if (Math.abs(dx) > 1) {
      const S2 = -dy / dx;
      const S4 = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y -
        r1 * r1 + r2 * r2) / (2 * dx);
      const S6 = S4 - c1.x;
      const S8 = S2 * S2 + 1;
      const S10 = S2 * S6 - c1.y;
      const S12 = S6 * S6 + c1.y * c1.y - r1 * r1;
      const S14 = S10 * S10 - S8 * S12;
      if (S14 < 0) return null;
      const S16 = Math.sqrt(S14);
      const y1 = (-S10 + S16) / S8, y2 = (-S10 - S16) / S8;
      return [{ x: S2 * y1 + S4, y: y1 }, { x: S2 * y2 + S4, y: y2 }];
    }
    if (Math.abs(dy) > 1) {
      const S2 = -dx / dy;
      const S4 = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x -
        r1 * r1 + r2 * r2) / (2 * dy);
      const S6 = S4 - c1.y;
      const S8 = S2 * S2 + 1;
      const S10 = S2 * S6 - c1.x;
      const S12 = S6 * S6 + c1.x * c1.x - r1 * r1;
      const S14 = S10 * S10 - S8 * S12;
      if (S14 < 0) return null;
      const S16 = Math.sqrt(S14);
      const x1 = (-S10 + S16) / S8, x2 = (-S10 - S16) / S8;
      return [{ x: x1, y: S2 * x1 + S4 }, { x: x2, y: S2 * x2 + S4 }];
    }
    return [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  }

  // GeoSDoub.IntersectX of DoubLine((x,0),(x,200)) with a circle, in full.
  function wallIntersect(wall, c) {
    const m1 = { x: wall, y: 0 }, m2 = { x: wall, y: 200 };
    const S2 = (m1.x - m2.x) / (m1.y - m2.y);
    const S4 = m2.x - S2 * m2.y;
    const S6 = S2 * S2 + 1;
    const S8 = S2 * (S4 - c.x) - c.y;
    const S10 = c.y * c.y + (S4 - c.x) * (S4 - c.x) - c.m_R * c.m_R;
    const S12 = S8 * S8 - S6 * S10;
    if (S12 < 0) return null;
    const S14 = Math.sqrt(S12);
    const t1 = (-S8 + S14) / S6, t2 = (-S8 - S14) / S6;
    return [{ x: S2 * t1 + S4, y: t1 }, { x: S2 * t2 + S4, y: t2 }];
  }

  function pickUpper(points, reference) {
    return points[0].y < reference ? points[0] : points[1];
  }
  function circle(centre, radius) {
    return { x: centre.x, y: centre.y, m_R: radius };
  }
  function downTangent(a, b) {
    const c1 = circle(a, 2 * Radius), c2 = circle(b, 2 * Radius);
    const points = circleIntersect(c1, c1.m_R, c2, c2.m_R);
    if (points === null) return null;
    return circle(pickUpper(points, a.y), Radius);
  }
  function wallTangent(x, c) {
    const inflated = circle(c, 2 * Radius);
    const points = wallIntersect(x, inflated);
    if (points === null) return null;
    return circle(pickUpper(points, inflated.y), Radius);
  }
  function cross(candidate, lower, neighbour) {
    // CheckCrossing: Intersect(argument 1, argument 2), then
    // TangentToTwo(argument 2, argument 3).
    return circleIntersect(candidate, Radius, lower, Radius) !== null
      ? downTangent(lower, neighbour) : candidate;
  }

  function setPercent(value) {
    Radius = (P2.x - P1.x) / 2 / n + ((P2.x - P1.x) / 2 / (n + 1) -
      (P2.x - P1.x) / 2 / n) * value / 100;
  }
  function reset() {
    const size = { width: W, height: H };
    const third = Math.floor(size.height / 3);
    const gap = Math.floor((size.width - 2 * third) / (n + 1));
    const margin = Math.floor((size.width - gap * (n + 1)) / 2) + 1;
    P1 = { x: margin, y: size.height * 0.9 };
    P2 = { x: size.width - margin, y: P1.y };
    setPercent(percent);
    M = 2 * n - 1;
    B = [];
    Circle = [];
    for (let i = 0; i < n; i++) {
      if (i === 0) B[i] = { x: P1.x + Radius, y: P1.y - Radius };
      else if (i === n - 1) B[i] = { x: P2.x - Radius, y: P2.y - Radius };
      else B[i] = { x: P1.x + Radius + (P2.x - P1.x) / n * i, y: P1.y - Radius };
    }
  }
  function compute() {
    for (let j = 0; j < n; j++) Circle[0][j] = circle(B[j], Radius);
    try {
      for (let i = 1; i < M; i += 2) {
        for (let j = 0; j < n - 1; j++) {
          Circle[i][j] = downTangent(Circle[i - 1][j], Circle[i - 1][j + 1]);
        }
        Circle[i + 1][0] = wallTangent(P1.x + Radius, Circle[i][0]);
        Circle[i + 1][0] = cross(Circle[i + 1][0], Circle[i - 1][0], Circle[i][0]);
        for (let j = 1; j < n - 1; j++) {
          Circle[i + 1][j] = downTangent(Circle[i][j - 1], Circle[i][j]);
        }
        Circle[i + 1][n - 1] = wallTangent(P2.x - Radius, Circle[i][n - 2]);
        Circle[i + 1][n - 1] = cross(Circle[i + 1][n - 1], Circle[i - 1][n - 1], Circle[i][n - 2]);
      }
    } catch (error) {
      // The bytecode has an exception table around this loop: catch Exception.
    }
  }
  reset();
  if (bottomOverride) B = bottomOverride.map((c) => ({ x: c.x, y: c.y }));
  for (let i = 0; i < M; i++) Circle[i] = new Array(n);
  compute();
  return { n, percent, Radius, P1, P2, B, Circle };
}

{
  let compared = 0, worst = 0, wrong = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let p = C.P_MIN; p <= C.P_MAX; p++) {
      const a = appletRack(n, p);
      const b = C.start({ n, percent: p });
      worst = Math.max(worst, Math.abs(a.Radius - b.radius));
      for (let i = 0; i < 2 * n - 1; i++) {
        for (let j = 0; j < (i % 2 === 0 ? n : n - 1); j++) {
          const x = a.Circle[i][j], y = b.rows[i][j];
          compared++;
          if (!x && !y) continue;
          if (!x || !y) { wrong++; continue; }
          worst = Math.max(worst, Math.abs(x.x - y.x), Math.abs(x.y - y.y));
          if (Math.abs(x.x - y.x) > 1e-9 || Math.abs(x.y - y.y) > 1e-9) wrong++;
        }
      }
    }
  }
  check("second transcription agrees on all 848 racks and every bottle",
    wrong === 0, `${wrong} of ${compared} circles differ`);
  check("second transcription agrees on every radius to 1e-9", worst < 1e-9,
    `worst difference ${worst}`);
}

/* ------------------- 4. vectors produced by the original .class files ----- */

const JAVA_VECTORS = [
  "3|0|33.000000000;134.000000000/237.000000000,200.000000000/237.000000000,266.000000000/237.000000000,;167.000000000/179.842323350,233.000000000/179.842323350,;134.000000000/122.684646700,200.000000000/122.684646700,266.000000000/122.684646700,;167.000000000/65.526970051,233.000000000/65.526970051,;134.000000000/8.369293401,200.000000000/8.369293401,266.000000000/8.369293401,",
  "4|50|22.275000000;123.275000000/247.725000000,172.775000000/247.725000000,222.275000000/247.725000000,276.725000000/247.725000000,;148.025000000/210.682591871,197.525000000/210.682591871,249.500000000/212.461678049,;123.275000000/173.640183742,172.775000000/173.640183742,224.750000000/175.419269920,276.725000000/177.198356099,;148.025000000/136.597775613,200.000000000/138.376861791,251.975000000/140.155947970,;123.275000000/99.555367484,175.250000000/101.334453662,227.225000000/103.113539840,276.725000000/103.113539840,;150.500000000/64.292045533,202.475000000/66.071131711,251.975000000/66.071131711,;123.275000000/29.028723582,177.725000000/29.028723582,227.225000000/29.028723582,276.725000000/29.028723582,",
];

{
  let worst = 0, mismatches = 0;
  for (const vector of JAVA_VECTORS) {
    const [head, ...rows] = vector.split(";");
    const [n, p, radiusText] = head.split("|");
    const state = C.start({ n: Number(n), percent: Number(p) });
    worst = Math.max(worst, Math.abs(state.radius - Number(radiusText)));
    rows.forEach((text, i) => {
      const entries = text.split(",").filter(Boolean);
      entries.forEach((entry, j) => {
        const got = state.rows[i] && state.rows[i][j];
        if (entry === "x") {
          if (got) mismatches++;
          return;
        }
        const [x, y] = entry.split("/").map(Number);
        if (!got) { mismatches++; return; }
        const err = Math.max(Math.abs(got.x - x), Math.abs(got.y - y));
        worst = Math.max(worst, err);
        if (err > 1e-8) mismatches++;
      });
    });
  }
  check("the core reproduces vectors from the original class files",
    mismatches === 0, `${mismatches} differences`);
  check("golden coordinates agree to 1e-8", worst < 1e-8, `worst ${worst}`);
}

/* ------------------------------------- 5. dragging and the page's claims --- */

{
  let dragMismatch = 0;
  let level = 0, tilted = 0, tiltedSmall = 0, tiltedLarge = 0;
  let pairOK = true, levelsOK = true, adjacentPair = true;
  let minTiltedPercent = 999;
  const count = { 1: 0, 2: 0, 3: 0 };
  for (let n = 4; n <= 10; n++) {
    for (let p = 0; p <= 105; p += 5) {
      const first = C.start({ n, percent: p });
      for (let k = 1; k <= n - 2; k++) {
        for (let t = 0; t <= 20; t++) {
          const target = first.bottom[k].x - 25 + (50 * t) / 20;
          const got = C.drag(first, k, target);
          const top = C.topRow(got);
          if (top.length !== n || top.some((c) => !c)) continue;
          const shelves = C.levels(top, 1e-4);
          count[shelves.length] = (count[shelves.length] || 0) + 1;
          if (shelves.length === 1) {
            level++;
          } else {
            tilted++;
            minTiltedPercent = Math.min(minTiltedPercent, p);
            if (p >= 75) tiltedSmall++; else tiltedLarge++;
            if (shelves.length > 3) levelsOK = false;
            const lowestY = Math.min(...top.map((c) => c.y));
            const topIndices = top.map((c, i) => Math.abs(c.y - lowestY) < 1e-4 ? i : -1)
              .filter((i) => i >= 0);
            if (topIndices.length !== 2) pairOK = false;
            else if (topIndices[1] !== topIndices[0] + 1) adjacentPair = false;
          }
          // The whole drag result, compared with the second transcription.
          // PushLeftFrom / PushRightFrom are transcribed from the bytecode
          // once more here, then the literal Compute is replayed on that row.
          if (t % 10 === 0) {
            const ref = appletRack(n, p);
            const push = (i, limit, right) => {
              if (right ? i >= limit : i <= limit) return;
              const a = right ? i + 1 : i - 1;
              const gap = right ? ref.B[a].x - ref.B[i].x : ref.B[i].x - ref.B[a].x;
              if (gap < 2 * ref.Radius) {
                ref.B[a].x = ref.B[i].x + (right ? 2 : -2) * ref.Radius;
                push(a, limit, right);
              }
            };
            let x = target;
            if (x - ref.P1.x - 2 * ref.Radius * k - ref.Radius < 0) x = ref.B[k].x + 3;
            else if (ref.P2.x - x - 2 * ref.Radius * (n - 1 - k) - ref.Radius < 0) x = ref.B[k].x - 3;
            ref.B[k].x = x;
            push(k, 1, false); push(k, n - 2, true);
            const replayed = appletRack(n, p, ref.B);
            for (let i = 0; i < 2 * n - 1; i++) {
              for (let j = 0; j < (i % 2 === 0 ? n : n - 1); j++) {
                const a = replayed.Circle[i][j], b = got.rows[i][j];
                if (!a && !b) continue;
                if (!a || !b || Math.abs(a.x - b.x) > 1e-9 || Math.abs(a.y - b.y) > 1e-9) {
                  dragMismatch++;
                }
              }
            }
          }
        }
      }
    }
  }

  check("dragged racks match the second transcription", dragMismatch === 0,
    `${dragMismatch} differences`);
  check("most top layers are level, as the page says", level > 10 * tilted,
    `${level} level against ${tilted} tilted`);
  check("a top layer can fail to be level", tilted > 0);
  check("tilting only happens with a small radius (page: >= 75 percent)", tiltedLarge === 0,
    `${tiltedLarge} tilted below 75 percent, smallest p=${minTiltedPercent}`);
  check("the two topmost bottles are always a horizontal pair", pairOK);
  check("that pair is always side by side", adjacentPair);
  check("the top layer never needs more than three levels", levelsOK,
    JSON.stringify(count));
  check("two-level and three-level tops both occur", (count[2] || 0) > 0 && (count[3] || 0) > 0);
  check("dragging marks the position as explored",
    C.drag(C.start({}), 1, 170).explored === true);
  check("setN rebuilds a rack of the new size",
    C.setN(C.start({}), 9).rows.length === 17 &&
    C.setN(C.start({}), 9).n === 9);
  check("setPercent pushes the bottom row before changing radius", (() => {
    const before = C.start({ n: 6, percent: 0 });
    const s = C.setPercent(before, 105);
    // UpgradeForRadius uses the old radius; SetPercent then changes only the
    // radius, so the bottom centres keep their old height. That is the applet.
    return s.percent === 105 && s.radius < before.radius &&
      s.bottom.every((c) => Math.abs(c.y - (270 - before.radius)) < 1e-9) &&
      s.bottom[1].x - s.bottom[0].x >= 2 * before.radius - 1e-9;
  })());
  equal("checkbox is a pure state change", C.setStatement(C.start({}), true).showStatement, true);
}

done("n-circle-rack");

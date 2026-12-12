#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-ngon/para-ngon-core.js.
 *
 *   node porting/check-para-ngon.mjs
 *
 * Checked, over the whole parameter space where it is small:
 *   1. the starting polygon against a literal transcription of the applet's
 *      Reset(), for every N from 4 to 20;
 *   2. the core's barycenter against a literal transcription of the applet's
 *      BaryCenter(int), for every N and every corner i;
 *   3. every claim the cut-the-knot page makes: Q is a paragon for every even
 *      N (opposite sides parallel and equal), its long diagonals are bisected
 *      by the common centroid, and Qi+1 - Qi = (Pi+N/2 - Pi)/(N/2). N = 4 is
 *      the Varignon parallelogram. For odd N the opposite-side check fails,
 *      which is why the theorem needs N even;
 *   4. the applet's controls: the N spinner's range 4..20, step 2 and its
 *      exact off-by-one wrap (a literal transcription of UpdateSlow), the
 *      Cycle button, the half highlighted by DrawPolys, and the Hint pairs.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-ngon/para-ngon-core.js", "ParaNgonCore");

const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* ------------------------- the applet's own methods, transcribed literally */

/*
 * ParaNgonCanvas.Reset(): corners on a circle, one per sector of PI/(N/2),
 * each at a random angle inside its sector. The arithmetic is the bytecode's.
 */
function appletReset(N, W, H, rand) {
  const cx = W / 2;                   // width; i2d; ldc 2.0; ddiv
  const cy = H / 2;                   // height; i2d; ldc 2.0; ddiv
  const R = Math.min(W, H) / 4;        // Math.min(width, height); iconst_4; idiv
  const half = Math.floor(N / 2);      // N; iconst_2; idiv
  const P = [];
  for (let i = 0; i < N; i++) {        // iinc 8,1
    const a = Math.PI / half * i + Math.PI / half * rand();
    P.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
  }
  return P;
}

/*
 * ParaNgonCanvas.BaryCenter(int): the average of the window that starts at
 * i - (k/2) and has k = N/2 corners, with the applet's own integer divisons.
 */
function appletBaryCenter(P, N, i) {
  const k = Math.floor(N / 2);         // getfield N; iconst_2; idiv
  const j = Math.floor(k / 2);         // iload_2; iconst_2; idiv
  const l = k - j;                    // iload_2; iload_3; isub
  let sx = 0, sy = 0;                  // dconst_0; dstore 5 / 7
  for (let t = i - j; t < i + l; t++) { // iload 9; iload_1; iload 4; iadd; if_icmpge
    const u = ((t + N) % N);           // iload 9; N; iadd; N; irem
    sx += P[u].x;
    sy += P[u].y;
  }
  return { x: sx / k, y: sy / k };     // iload_2; i2d; ddiv
}

/*
 * CTKNumberCanvas.UpdateSlow(): the range wrap that the applet's spinner uses.
 * Above the maximum it becomes min + v - max - 1; below the minimum,
 * max + v - min + 1. That off-by-one is why odd N is reachable.
 */
function appletStep(n, up, min, max, incr) {
  let v = n;
  if (up) {
    v += incr;
    if (v > max) v = min + v - max - 1;
  } else {
    v -= incr;
    if (v < min) v = max + v - min + 1;
  }
  return v;
}

/* ParaNgonCanvas.DrawPolys(g, c), as index pairs (c is Cycle - 1). */
function appletDrawPolysEdges(N, cycle) {
  const c = cycle - 1;
  const k = Math.floor(N / 2);         // N; iconst_2; idiv
  const j = Math.floor(k / 2);         // iload_3; iconst_2; idiv
  const l = k - j;                    // iload_3; iload 4; isub
  const edges = [];
  for (let m = c - j; m < c + l; m++) {        // iload 6; iload_2; iload 5; iadd; if_icmpge
    const a = ((m + N) % N);                    // iload 6; N; iadd; N; irem
    let b = (a + 1) % N;                        // iload 7; iconst_1; iadd; N; irem
    if (b === ((c + l) % N)) b = ((c - j + N) % N);  // the applet's closing fix-up
    edges.push([a, b]);
  }
  return edges;
}

/* ParaNgonCanvas.DrawHint(g, c): the pairs it joins (the int is unused). */
function appletHintPairs(N) {
  const k = Math.floor(N / 2);
  const out = [];
  for (let i = 0; i < k; i++) out.push([i, (i + k) % N]);
  return out;
}

/* The page's indexing: Qi is the average of Pi .. Pi+N/2-1. */
function pageBaryCenter(P, N, i) {
  const k = N / 2;
  let sx = 0, sy = 0;
  for (let t = 0; t < k; t++) {
    const u = (i + t) % N;
    sx += P[u].x;
    sy += P[u].y;
  }
  return { x: sx / k, y: sy / k };
}

/* A random polygon inside the 400x300 board. */
function randomPolygon(N, seed) {
  const rand = rng(seed);
  return Array.from({ length: N }, () => ({ x: rand() * 400, y: rand() * 300 }));
}

function regularPolygon(N, radius = 100, cx = 200, cy = 150, phase = 0.3) {
  return Array.from({ length: N }, (_, i) => {
    const a = phase + (2 * Math.PI * i) / N;
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  });
}

/* ------------------------------------------------- 1. the start and layout */

{
  const s = C.start({ random: rng(7) });
  equal("a fresh position is a 6-gon", s.n, 6);
  equal("a fresh position starts at cycle 0", s.cycle, 0);
  equal("a fresh position starts with the hint off", s.hint, false);
  check("a fresh illustration has no result", C.result(s) === null);
  equal("the applet's range is 4..20, step 2, from 6", C.LIMITS, { min: 4, max: 20, step: 2, initial: 6 });

  for (let i = 0; i < 6; i++) {
    const d = Math.hypot(s.points[i].x - 200, s.points[i].y - 150);
    check(`corner ${i} starts on the circle of radius min(w,h)/4`, close(d, 75, 1e-9), `distance ${d}`);
    const angle = ((Math.atan2(s.points[i].y - 150, s.points[i].x - 200) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const sector = Math.PI / 3;
    const inSector = angle >= i * sector - 1e-9 && angle <= (i + 1) * sector + 1e-9;
    check(`corner ${i} starts inside its own sector`, inSector, `angle ${angle}`);
  }

  // The whole N range, exactly as Reset computes it.
  for (let N = 4; N <= 20; N++) {
    const got = C.initialPolygon(N, 400, 300, rng(99));
    const want = appletReset(N, 400, 300, rng(99));
    const same = got.every((p, i) => closePoint(p, want[i], 1e-12));
    check(`N=${N}: the start polygon matches the applet's Reset`, same);
  }
}

/* ------------------------------- 2. the barycenter, over the whole space */

{
  const shapes = [
    ["regular", (N) => regularPolygon(N)],
    ["random seed 1", (N) => randomPolygon(N, 1)],
    ["random seed 2", (N) => randomPolygon(N, 2)],
  ];
  let compared = 0;
  for (let N = 4; N <= 20; N++) {
    for (const [name, make] of shapes) {
      const P = make(N);
      for (let i = 0; i < N; i++) {
        const got = C.barycenter(P, i);
        const want = appletBaryCenter(P, N, i);
        if (!closePoint(got, want, 1e-9)) {
          check(`N=${N} ${name} i=${i}: barycenter matches BaryCenter(int)`, false,
            `core ${JSON.stringify(got)}, applet ${JSON.stringify(want)}`);
        }
        compared++;
      }
    }
  }
  check(`the barycenter matches the applet on ${compared} windows (N=4..20, all i)`, compared === 612);

  let checked = 0;
  for (let N = 4; N <= 20; N++) {
    const P = randomPolygon(N, 3);
    for (let i = 0; i < N; i++) {
      const win = C.windowIndices(N, i);
      if (win.length !== Math.floor(N / 2)) {
        check(`N=${N} i=${i}: the window has N/2 corners`, false);
      }
      for (let t = 1; t < win.length; t++) {
        if (win[t] !== (win[t - 1] + 1) % N) check(`N=${N} i=${i}: the window is consecutive`, false);
      }
      if (N % 2 === 0) {
        const win2 = C.windowIndices(N, i + N / 2);
        const union = new Set([...win, ...win2]);
        if (union.size !== N) check(`N=${N} i=${i}: opposite windows are complements`, false);
      }
      checked++;
    }
  }
  check(`the window is N/2 consecutive corners for ${checked} (N, i) pairs`, checked === 204);
}

/* ----------------------------------- 3. the page's claims, exhaustively */

{
  // The theorem: for every even N, every polygon tried gives a paragon.
  let polygons = 0;
  for (let N = 4; N <= 20; N += 2) {
    for (let seed = 1; seed <= 10; seed++) {
      const P = seed === 1 ? regularPolygon(N) : randomPolygon(N, seed * 17 + N);
      const state = { n: N, points: P, cycle: 0, hint: false };
      const cl = C.claims(state);
      const Q = C.barycenters(P);
      const tol = 1e-9 * Math.max(1, Math.hypot(400, 300));
      if (!(cl.nEven && cl.paragon && cl.diagonalsMeet && cl.sideFormula)) {
        check(`N=${N} seed=${seed}: every claim holds`, false, JSON.stringify(cl));
      }
      if (!C.isParagon(Q)) check(`N=${N} seed=${seed}: Q is a paragon`, false);
      if (C.paragonGap(Q) > tol) check(`N=${N} seed=${seed}: opposite sides match`, false);
      if (C.diagonalSpread(P) > tol) check(`N=${N} seed=${seed}: the long diagonals are bisected`, false);
      if (C.sideFormulaError(P) > tol) check(`N=${N} seed=${seed}: Qi+1 - Qi = (Pi+l - Pi-j)/k`, false);
      // The page indexes the windows from i instead of centring them: it is
      // the same polygon, only its labels are shifted. With that indexing the
      // page's simpler formula holds: Qi+1 - Qi = (Pi+N/2 - Pi)/(N/2).
      const page = P.map((_, i) => pageBaryCenter(P, N, i));
      const sorted = (pts) => pts.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`).sort();
      if (JSON.stringify(sorted(page)) !== JSON.stringify(sorted(Q))) {
        check(`N=${N} seed=${seed}: the page's indexing gives the same Q polygon`, false);
      }
      const half = N / 2;
      for (let i = 0; i < N; i++) {
        const side = { x: page[(i + 1) % N].x - page[i].x, y: page[(i + 1) % N].y - page[i].y };
        const chord = { x: (P[(i + half) % N].x - P[i].x) / half, y: (P[(i + half) % N].y - P[i].y) / half };
        if (Math.hypot(side.x - chord.x, side.y - chord.y) > tol) {
          check(`N=${N} seed=${seed} i=${i}: page formula Qi+1 - Qi = (Pi+N/2 - Pi)/(N/2)`, false);
        }
      }
      polygons++;
    }
  }
  check(`Q is a paragon for ${polygons} even-N polygons (N=4..20)`, polygons === 90);

  // N = 4: Q is the Varignon parallelogram, the midpoint of each side.
  {
    const P = randomPolygon(4, 5);
    const Q = C.barycenters(P);
    const midpoints = P.map((_, i) => ({
      x: (P[(i + 3) % 4].x + P[i].x) / 2,
      y: (P[(i + 3) % 4].y + P[i].y) / 2,
    }));
    check("N=4: Q is the Varignon parallelogram of the midpoints",
      Q.every((q, i) => closePoint(q, midpoints[i], 1e-12)));
  }

  // N = 6: three pairs of opposite sides, each pair parallel and equal.
  {
    const P = randomPolygon(6, 8);
    const Q = C.barycenters(P);
    const pairs = [];
    for (let i = 0; i < 3; i++) {
      const a = C.sideVector(Q, i), b = C.sideVector(Q, i + 3);
      pairs.push(close(a.x, -b.x, 1e-9) && close(a.y, -b.y, 1e-9));
    }
    check("N=6: the parahexagon's three opposite pairs match", pairs.every(Boolean));
  }

  // Odd N: there is no corner half a turn away, and the property fails.
  let oddFailures = 0;
  for (let N = 5; N <= 19; N += 2) {
    const P = regularPolygon(N);
    const Q = C.barycenters(P);
    const G = C.centroid(P);
    const k = Math.floor(N / 2);
    let spread = 0;
    for (let i = 0; i < N; i++) {
      spread = Math.max(spread, Math.hypot(Q[i].x + Q[(i + k) % N].x - 2 * G.x,
                                          Q[i].y + Q[(i + k) % N].y - 2 * G.y));
    }
    const cl = C.claims({ n: N, points: P, cycle: 0, hint: false });
    if (!(cl.nEven === false && cl.paragon === false && spread > 1)) {
      check(`N=${N} (odd): the paragon property fails`, false, `spread ${spread}, claims ${JSON.stringify(cl)}`);
    }
    if (!C.isParagon(Q)) oddFailures++;
  }
  check(`the paragon property fails for all 8 odd N (5..19), so N even is needed`, oddFailures === 8);
}

/* --------------------------------------- 4. the applet's controls */

{
  // The spinner against the applet's own UpdateSlow.
  let steps = 0;
  for (let n = 4; n <= 20; n++) {
    for (const up of [true, false]) {
      const got = C.stepN(n, up);
      const want = appletStep(n, up, 4, 20, 2);
      if (got !== want) check(`N=${n} ${up ? "up" : "down"}: stepN matches UpdateSlow`, false, `${got} vs ${want}`);
      steps++;
    }
  }
  check(`stepN matches the applet's spinner on ${steps} presses`, steps === 34);

  // Every value 4..20 is reachable, and nothing else.
  for (const dir of [true, false]) {
    const seen = new Set();
    let n = 6;
    for (let t = 0; t < 200; t++) {
      n = C.stepN(n, dir);
      seen.add(n);
      if (n < 4 || n > 20) { check("the spinner never leaves 4..20", false, `reached ${n}`); break; }
    }
    const all = [];
    for (let v = 4; v <= 20; v++) all.push(v);
    check(`the spinner reaches every N in 4..20 going ${dir ? "up" : "down"}`, all.every((v) => seen.has(v)));
    check(`the spinner reaches nothing outside 4..20 going ${dir ? "up" : "down"}`, [...seen].every((v) => v >= 4 && v <= 20));
  }

  // The Cycle button visits 0..N and returns to 0.
  let cycles = 0;
  for (let N = 4; N <= 20; N++) {
    let c = 0;
    const seen = new Set();
    for (let t = 0; t <= N; t++) {
      seen.add(c);
      c = C.nextCycle(N, c);
    }
    if (!(c === 0 && seen.size === N + 1)) check(`N=${N}: Cycle visits 0..N and wraps`, false);
    cycles++;
  }
  check(`Cycle visits every step for ${cycles} values of N`, cycles === 17);

  // DrawPolys: the red half is exactly the window around Q[cycle-1].
  let edges = 0;
  for (let N = 4; N <= 20; N++) {
    for (let cycle = 1; cycle <= N; cycle++) {
      const want = appletDrawPolysEdges(N, cycle);
      const win = C.cycleWindow(N, cycle);
      const got = win.map((v, t) => [v, win[(t + 1) % win.length]]);
      if (JSON.stringify(got) !== JSON.stringify(want)) {
        check(`N=${N} cycle=${cycle}: the highlighted half matches DrawPolys`, false,
          `core ${JSON.stringify(got)}, applet ${JSON.stringify(want)}`);
      }
      if (win.length !== Math.floor(N / 2)) check(`N=${N} cycle=${cycle}: the half has N/2 corners`, false);
      // The dot Q[cycle-1] is the barycenter of the highlighted corners.
      const P = randomPolygon(N, 40 + N);
      const dot = C.barycenter(P, cycle - 1);
      const avg = {
        x: win.reduce((s, j) => s + P[j].x, 0) / win.length,
        y: win.reduce((s, j) => s + P[j].y, 0) / win.length,
      };
      if (!closePoint(dot, avg, 1e-12)) check(`N=${N} cycle=${cycle}: the dot is the half's barycenter`, false);
      edges++;
    }
  }
  check(`the Cycle highlight matches the applet for ${edges} (N, cycle) pairs`, edges === 204);

  // Hint: the applet's pairs.
  let hints = 0;
  for (let N = 4; N <= 20; N++) {
    if (JSON.stringify(C.hintPairs(N)) !== JSON.stringify(appletHintPairs(N))) {
      check(`N=${N}: Hint pairs match DrawHint`, false);
    }
    hints += C.hintPairs(N).length;
  }
  check(`Hint draws N/2 chords for every N (${hints} in all)`, hints === 98);

  // N changes: fresh corners, the cycle clamped, the hint kept.
  {
    const s = { n: 20, points: regularPolygon(20), cycle: 15, hint: true };
    const t = C.withN(s, 4, { random: rng(1) });
    check("withN sets the new N", t.n === 4);
    check("withN clamps the cycle to N", t.cycle === 4);
    check("withN keeps the hint switch", t.hint === true);
    check("withN gives fresh corners", t.points.length === 4 && !closePoint(t.points[0], s.points[0], 1e-9));
    check("withN does not change the old position", s.n === 20 && s.points.length === 20);

    const moved = C.withPoint(t, 1, { x: 10, y: 20 });
    check("withPoint moves one corner", closePoint(moved.points[1], { x: 10, y: 20 }, 0));
    check("withPoint does not change the old position", !closePoint(t.points[1], { x: 10, y: 20 }, 1e-9));
    check("withPoint ignores an unknown corner", C.withPoint(t, 99, { x: 1, y: 2 }).points.length === 4);

    const sh = C.shuffle(t, { random: rng(2) });
    check("shuffle keeps N, the cycle and the hint",
      sh.n === t.n && sh.cycle === t.cycle && sh.hint === t.hint);
    check("shuffle moves the corners", sh.points.some((p, i) => !closePoint(p, t.points[i], 1e-9)));
  }
}

done("para-ngon");

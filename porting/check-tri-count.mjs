#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-count/tri-count-core.js.
 *
 * The page claims: with an N-gon and M interior points, any full non-crossing
 * drawing has K = N-2+2M triangles and S = (3K-N)/2 = N-3+3M added segments,
 * independent of order. The test does not take those on trust:
 *
 *   1. Both formulas, and their parity, are checked for every option pair the
 *      applet allowed (N = 4..40, M = 0..20).
 *   2. The cross test is compared with a second, independent transcription of
 *      the applet's own method: GeoSDoub.Intersect in ax+by+c form followed by
 *      the four bounding-box products of TriCountCanvas.SegmentsCross. That is
 *      checked over every pair at the start of every option pair and along
 *      many played-out games.
 *   3. Every reachable game on small boards is explored depth-first; each
 *      maximal drawing must have the claimed count and really cut the polygon
 *      into the claimed number of triangular faces, counted by walking the
 *      planar graph (not by using the formula).
 *   4. The applet's refusals, its Take back button and its exact messages are
 *      checked, including the one deliberate correction: the applet never
 *      refused a repeated segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-count/tri-count-core.js", "TriCountCore");

/* ----------------------------------------------- 1. options, messages, claims */

{
  const s = C.start({});
  equal("the applet starts on N=5, M=2", [s.n, s.m], [5, 2]);
  equal("a new game has no segments", s.segments, []);
  equal("and has not finished", C.result(s), null);
  equal("N is clamped below", C.start({ n: 1, m: 3, seed: 1 }).n, C.MIN_N);
  equal("N is clamped above", C.start({ n: 500, m: 3, seed: 1 }).n, C.MAX_N);
  equal("M is clamped below", C.start({ n: 6, m: -4, seed: 1 }).m, C.MIN_M);
  equal("M is clamped above", C.start({ n: 6, m: 400, seed: 1 }).m, C.MAX_M);
  equal("junk options fall back to the defaults", [C.start({ n: NaN, m: "x", seed: 1 }).n,
    C.start({ n: NaN, m: "x", seed: 1 }).m], [C.DEFAULT_N, C.DEFAULT_M]);
  equal("the same seed rebuilds the same layout",
    C.start({ n: 8, m: 3, seed: 77 }).points, C.start({ n: 8, m: 3, seed: 77 }).points);
  check("a different seed moves the dots",
    JSON.stringify(C.start({ n: 8, m: 3, seed: 77 }).points) !==
    JSON.stringify(C.start({ n: 8, m: 3, seed: 78 }).points));
  equal("the applet's messages are kept", [
    C.MESSAGES.same, C.MESSAGES.crosses, C.MESSAGES.side, C.MESSAGES.finished,
    C.MESSAGES.count(7), C.MESSAGES.total(7, 9),
  ], [
    "A line of zero length? Indeed!", "The segments should not cross.",
    "Sides are in your way.", "Please reset the board.",
    "Segment Count: 7", "Total of 7 segments and 9 triangles",
  ]);
}

{
  let claims = 0;
  let bad = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let m = C.MIN_M; m <= C.MAX_M; m++) {
      const triangles = C.triangleCount(n, m);
      const segments = C.maxSegments(n, m);
      const fromSides = C.segmentFromTriangles(n, m);
      claims++;
      if (triangles !== n - 2 + 2 * m || segments !== n - 3 + 3 * m ||
          fromSides !== segments || (3 * triangles - n) % 2 !== 0 ||
          segments < 0 || triangles < 0 ||
          segments > (n + m) * (n + m - 1) / 2 - n) bad++;
    }
  }
  check(`K=N-2+2M and S=(3K-N)/2=N-3+3M for all ${claims} option pairs`, bad === 0, `${bad} failed`);
  equal("a plain pentagon needs 2 segments and 3 triangles", [C.maxSegments(5, 0), C.triangleCount(5, 0)], [2, 3]);
  equal("N=5 M=2 (the applet's default) needs 8 segments and 7 triangles",
    [C.maxSegments(5, 2), C.triangleCount(5, 2)], [8, 7]);
  equal("the largest setting needs 97 segments and 78 triangles",
    [C.maxSegments(40, 20), C.triangleCount(40, 20)], [97, 78]);
}

/* ------------------------- 2. a second transcription of the applet's method */

/*
 * TriCountCanvas.SegmentsCross, solved parametrically. The applet finds the
 * intersection of the two lines with GeoSDoub.Intersect (ax+by+c=0 form,
 * javap of GeoSDoub.class) and asks for it to lie strictly inside both
 * segments, by four coordinate products. Unrolled, that is: with r = p2-p1,
 * s = p4-p3 and q = p3-p1, p1 + t r = p3 + u s has 0 < t < 1 and 0 < u < 1.
 * The comparisons are done on numerators, without dividing, so they are
 * exact on the core's whole-number points: a shared endpoint gives numerator
 * 0 or equal to the denominator, never a rounding error either side.
 */
function appletSegmentsCross(p1, p2, p3, p4) {
  const rx = p2.x - p1.x, ry = p2.y - p1.y;
  const sx = p4.x - p3.x, sy = p4.y - p3.y;
  const qx = p3.x - p1.x, qy = p3.y - p1.y;
  const denom = rx * sy - ry * sx;
  if (denom === 0) return false; // parallel: no point lies inside both
  const tNum = qx * sy - qy * sx;
  const uNum = qx * ry - qy * rx;
  const between = (num) => (denom > 0 ? num > 0 && num < denom : num < 0 && num > denom);
  return between(tNum) && between(uNum);
}

/* TriCountCanvas.Crosses / IsNext / mouseReleased, in the original order. */
function appletCrosses(s, a, b) {
  const pts = s.points;
  for (const [i, j] of s.segments) {
    if (appletSegmentsCross(pts[i], pts[j], pts[a], pts[b])) return true;
  }
  return false;
}
function appletIsNext(n, a, b) {
  const d = Math.abs(b - a);
  return (d === 1 || d === n - 1) && b < n && a < n;
}
function appletClassify(s, a, b) {
  if (s.segments.length >= C.maxSegments(s.n, s.m)) return "finished";
  if (a === b) return "same";
  if (appletCrosses(s, a, b)) return "crosses";
  if (appletIsNext(s.n, a, b)) return "side";
  const e = a < b ? [a, b] : [b, a];
  // The applet has no duplicate test: coincident lines give det 0, NaN
  // intersection and so the same "crosses" refusal.
  if (s.segments.some((d) => d[0] === e[0] && d[1] === e[1])) return "crosses";
  return "ok";
}

function compareAllPairs(state) {
  let wrong = 0;
  for (let a = 0; a < state.points.length; a++) {
    for (let b = 0; b < state.points.length; b++) {
      const mine = C.classify(state, a, b);
      const theirs = appletClassify(state, a, b);
      if (mine !== theirs) {
        wrong++;
        if (wrong < 3) console.error(`  FAIL (${a},${b}): core ${mine}, applet ${theirs}`);
      }
    }
  }
  return wrong;
}

{
  let wrong = 0;
  let positions = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let m = C.MIN_M; m <= C.MAX_M; m++) {
      wrong += compareAllPairs(C.start({ n, m, seed: n * 131 + m * 17 }));
      positions++;
    }
  }
  check(`the core agrees with the applet's cross test at the start of all ${positions} settings`, wrong === 0, `${wrong} pairs differed`);
}

/* --------------------------- 3. every reachable game on small boards */

/* Walk the faces of the planar drawing and count the triangular ones. */
function faces(state) {
  const pts = state.points;
  const n = state.n;
  const nbr = Array.from({ length: pts.length }, () => []);
  const edge = (a, b) => { nbr[a].push(b); nbr[b].push(a); };
  for (let i = 0; i < n; i++) edge(i, (i + 1) % n);
  for (const [a, b] of state.segments) edge(a, b);
  nbr.forEach((list, v) => list.sort((x, y) => {
    const ax = Math.atan2(pts[x].y - pts[v].y, pts[x].x - pts[v].x);
    const ay = Math.atan2(pts[y].y - pts[v].y, pts[y].x - pts[v].x);
    return ax - ay;
  }));
  const used = new Set();
  const sizes = [];
  for (let v = 0; v < pts.length; v++) {
    for (const w of nbr[v]) {
      if (used.has(v + ">" + w)) continue;
      let a = v, b = w, size = 0;
      for (;;) {
        used.add(a + ">" + b);
        size++;
        const ring = nbr[b];
        const back = ring.indexOf(a);
        const next = ring[(back - 1 + ring.length) % ring.length];
        a = b; b = next;
        if (a === v && b === w) break;
        if (size > 1000) throw new Error("face walk did not close");
      }
      sizes.push(size);
    }
  }
  return { bounded: sizes.length - 1, triangles: sizes.filter((s) => s === 3).length, sizes: sizes };
}

function explore(state, seen, dead, faceSamples) {
  const key = state.segments.map((d) => d.join("-")).sort().join(",");
  if (seen.has(key)) return;
  seen.add(key);
  const moves = C.legalMoves(state);
  if (!moves.length) {
    dead.push(state);
    if (faceSamples.length < 12) faceSamples.push(state);
    return;
  }
  for (const [a, b] of moves) {
    const next = C.add(state, a, b);
    if (!next) throw new Error(`legalMoves offered an illegal pair ${a},${b}`);
    explore(next, seen, dead, faceSamples);
  }
}

for (let n = 4; n <= 7; n++) {
  for (let m = 0; m <= 2; m++) {
    const seen = new Set(), dead = [], faceSamples = [];
    explore(C.start({ n, m, seed: 5000 + n * 19 + m }), seen, dead, faceSamples);
    const wrong = dead.filter((s) => s.segments.length !== C.maxSegments(n, m) || C.result(s) !== "done");
    check(`n=${n} m=${m}: all ${dead.length} maximal drawings have exactly N-3+3M segments`, wrong.length === 0,
      `${wrong.length} wrong`);
    check(`n=${n} m=${m}: there was more than one way to play it`, seen.size > 1, `${seen.size} positions`);
    let badFaces = 0;
    for (const s of faceSamples) {
      const f = faces(s);
      if (f.bounded !== C.triangleCount(n, m) || f.triangles !== C.triangleCount(n, m)) badFaces++;
    }
    check(`n=${n} m=${m}: the real faces are ${C.triangleCount(n, m)} triangles`, badFaces === 0, `${badFaces} drawings wrong`);
  }
}

/* ------------------------- 4. played-out games across the option range */

{
  const q = rng(20240517);
  const combos = [];
  for (let n = C.MIN_N; n <= 12; n++) for (let m = C.MIN_M; m <= 4; m++) combos.push([n, m]);
  for (const pair of [[4, 20], [20, 0], [20, 20], [40, 0], [40, 10], [40, 20]]) combos.push(pair);
  for (let i = 0; i < 24; i++) combos.push([4 + Math.floor(q() * 37), Math.floor(q() * 21)]);
  let bad = 0, disagreements = 0, steps = 0;
  for (const [n, m] of combos) {
    let s = C.start({ n, m, seed: Math.floor(q() * 4294967296) });
    for (;;) {
      const moves = C.legalMoves(s);
      if (!moves.length) break;
      if (C.result(s)) { bad++; break; }
      const [a, b] = moves[Math.floor(q() * moves.length)];
      const next = C.add(s, a, b);
      if (!next) { bad++; break; }
      s = next;
      steps++;
      if (q() < 0.12) disagreements += compareAllPairs(s);
    }
    if (s.segments.length !== C.maxSegments(n, m) || C.result(s) !== "done") bad++;
    // Euler: V - E + F = 2, and the outer face is the polygon.
    const eulerTriangles = (n + s.segments.length) - (n + m) + 1;
    if (eulerTriangles !== C.triangleCount(n, m)) bad++;
  }
  check(`${combos.length} played-out games (${steps} moves) all end at the claimed count`, bad === 0, `${bad} wrong`);
  check("the second transcription agrees along the way too", disagreements === 0, `${disagreements} pairs differed`);
}

/* ------------------------------ 5. the applet's own refusals and Take back */

{
  const start = C.start({ n: 6, m: 1, seed: 42 });
  const first = C.add(start, 0, 2);
  check("a legal segment can be drawn", !!first);
  equal("it is stored in index order", first.segments, [[0, 2]]);
  equal("a point joined to itself is refused", C.classify(first, 3, 3), "same");
  equal("a polygon side is refused", C.classify(first, 3, 4), "side");
  equal("the wrap-around side is refused too", C.classify(first, 5, 0), "side");
  equal("a crossing segment is refused", C.classify(first, 1, 4), "crosses");
  equal("a repeated segment gets the applet's crossing message", C.classify(first, 2, 0), "crosses");
  const before = JSON.stringify(first.segments);
  for (const [a, b] of [[3, 3], [3, 4], [1, 4], [2, 0], [99, 1]]) C.add(first, a, b);
  equal("every refusal leaves the board unchanged", JSON.stringify(first.segments), before);
  equal("an unknown point is refused", C.classify(first, 99, 1), "missing");

  const undone = C.takeBack(first);
  equal("Take back removes the last segment", undone.segments, []);
  equal("and reopens the game", C.result(undone), null);
  equal("Take back on an empty board does nothing", C.takeBack(undone), null);
  equal("the undone segment can be drawn again", C.classify(undone, 0, 2), "ok");

  const small = C.start({ n: 4, m: 0, seed: 9 });
  // The two diagonals of a quadrilateral cross, so only one of them fits:
  // N-3 = 1 for M=0.
  const doneState = C.add(small, 0, 2);
  equal("a quadrilateral fills after its one diagonal", C.result(doneState), "done");
  equal("nothing more may be drawn", C.classify(doneState, 0, 1), "finished");
  equal("legalMoves is empty at the end", C.legalMoves(doneState).length, 0);
  equal("Take back reopens a finished board", C.result(C.takeBack(doneState)), null);
}

{
  // The position handed to Track.state must be plain data, round-trippable.
  const s = C.start({ n: 7, m: 3, seed: 1234 });
  const played = C.add(s, 0, 3);
  const back = JSON.parse(JSON.stringify(played));
  equal("a saved position survives JSON unchanged", back, played);
  equal("and the core still plays from it", C.classify(back, 4, 6), C.classify(played, 4, 6));
}

done("tri-count");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-angle-2/right-angle-2-core.js.
 *
 *   node porting/check-right-angle-2.mjs
 *
 * Checks:
 *  1. a second transcription of the applet's MakeOneStep/MakePhantomMove,
 *     compared with the core over many (m,n) and starting positions;
 *  2. the page claims: turn is 180°-2f independent of start, phantom is a
 *     regular/star polygon with turn 180°-2f, closure gives f=180*m/n,
 *     off-O walk traces the phantom polygon twice;
 *  3. controls/ranges/messages and edge cases.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("right-angle-2/right-angle-2-core.js", "RightAngle2Core");
const rnd = rng(0xA2C2);

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const nearPt = (p, q, eps = 1e-5) => dist(p, q) <= eps;

/* ---- second transcription of the applet's own geometry ---- */
function refOther(hits, previous, eps) {
  if (!hits || hits.length < 2) return null;
  if (dist(hits[0], previous) < eps) return dist(hits[1], previous) > eps ? hits[1] : null;
  return dist(hits[0], previous) > eps ? hits[0] : null;
}
function refLineCircle(a, b, centre, radius) {
  const dx = a.x - b.x, dy = a.y - b.y;
  if (Math.abs(dy) > 1) {
    const k = dx / dy, c = b.x - k * b.y;
    const qa = k * k + 1, qb = k * (c - centre.x) - centre.y;
    const qc = centre.y * centre.y + (c - centre.x) * (c - centre.x) - radius * radius;
    const disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-qb + root) / qa, y2 = (-qb - root) / qa;
    return [{ x: k * y1 + c, y: y1 }, { x: k * y2 + c, y: y2 }];
  }
  if (Math.abs(dx) > 1) {
    const k = dy / dx, c = b.y - k * b.x;
    const qa = k * k + 1, qb = k * (c - centre.y) - centre.x;
    const qc = centre.x * centre.x + (c - centre.y) * (c - centre.y) - radius * radius;
    const disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-qb + root) / qa, x2 = (-qb - root) / qa;
    return [{ x: x1, y: k * x1 + c }, { x: x2, y: k * x2 + c }];
  }
  return null;
}
function refReflect(p, a, b) {
  // Mirror of GeoSDoub.ReflectPointInLine: reflect p in line a-b by angle/orientation.
  const angle = C.angleAt(b, p, a);
  const dir = C.orientation(b, p, a);
  return C.rotate(b, p, 2 * angle, dir);
}

/* Simulate the applet walk directly from state data. */
function refWalk(state, steps) {
  const V = [state.C, state.D];
  const phantom = [state.C, state.D];
  const stepLen = dist(state.C, state.D);
  let announce = null;
  let made = 1;
  for (let i = 1; i < steps; i++) {
    if (announce) break;
    const lineIdx = V.length % 2; // 0 -> OA, 1 -> OB
    const line = lineIdx === 0 ? [state.A, state.O] : [state.B, state.O];
    const centre = V[V.length - 1];
    const previous = V[V.length - 2];
    const hits = refLineCircle(line[0], line[1], centre, stepLen);
    const pick = refOther(hits, previous, C.EPSILON);
    if (!pick) { announce = "Attempt to retrace!"; break; }
    V.push(pick);
    made++;
    if (V.length === 3) {
      phantom.push(refReflect(pick, state.O, centre));
    } else {
      // MakePhantomMove
      const size = phantom.length;
      const prevP = phantom[size - 2];
      const centP = phantom[size - 1];
      const end = dist(state.O, prevP) < 1 ? add(state.O, mul(sub(prevP, state.O), 1000)) : prevP;
      const phHits = refLineCircle(state.O, end, centP, stepLen);
      const phPick = refOther(phHits, prevP, C.EPSILON);
      if (!phPick) { announce = "Precision error"; break; }
      const mirrored = refReflect(phPick, state.O, centP);
      phantom.push(mirrored && Number.isFinite(mirrored.x) ? mirrored : phPick);
    }
    if (dist(pick, state.C) <= C.EPSILON) { announce = "Happily back where started!"; break; }
  }
  return { V, phantom, announce, steps: made };
}

/* ---- 1. defaults / ranges ---- */
{
  const s = C.start({});
  equal("default m", s.m, 1);
  equal("default n", s.n, 3);
  check("default angle 60", near(s.angle, 60));
  check("default explored false", s.explored === false);
  equal("result before explore", C.result(s), null);
  const s2 = C.start({ m: 0, n: 999 });
  equal("m clamped low", s2.m, C.MIN_M);
  equal("n clamped high", s2.n, C.MAX_N);
}

/* ---- 2. SetAngle matches formula ---- */
for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  for (let m = C.MIN_M; m <= Math.min(C.MAX_M, n - 1); m++) {
    const s = C.setAngle(C.start({}), m, n);
    check(`angle ${m}/${n}`, near(s.angle, 180 * m / n));
    // B should be at distance |OA| from O rotated by angle
    const dOA = dist(s.O, s.A);
    const dOB = dist(s.O, s.B);
    check(`OB length preserved ${m}/${n}`, near(dOA, dOB, 1e-6));
    const ang = Math.acos(C.clamp(C.dot(C.sub(s.A, s.O), C.sub(s.B, s.O)) / (dOA * dOB), -1, 1)) * 180 / Math.PI;
    check(`actual angle ${m}/${n}`, near(ang, 180 * m / n, 1e-5));
  }
}

/* ---- 3. core step matches reference transcription ---- */
let compared = 0;
for (let n = 3; n <= 12; n++) {
  for (let m = 1; m < n && m <= 10; m++) {
    let s = C.start({ m, n });
    // vary starting C/D a bit
    s = C.movePoint(s, "C", { x: s.C.x + (m - 2) * 7, y: s.C.y });
    s = C.reset(s); // clear walk after move
    // also try moving D
    const sD = C.movePoint(C.start({ m, n }), "D", { x: s.D.x, y: s.D.y - (n - 4) * 5 });
    for (const startState of [C.start({ m, n }), s, C.reset(sD)]) {
      let cur = startState;
      // make up to 2*n+5 steps
      const limit = 2 * n + 8;
      let ref = null;
      for (let k = 0; k < limit; k++) {
        const r = C.step(cur);
        const refN = r.state.V.length === 0 ? 0 : (r.state.V.length - 1); // steps made
        ref = refWalk(startState, Math.max(1, refN));
        // compare last point
        const v = r.state.V;
        check(`len match m=${m} n=${n} k=${k}`, v.length === ref.V.length);
        if (v.length > 0 && ref.V.length > 0) {
          check(`last point m=${m} n=${n} k=${k}`, nearPt(v[v.length - 1], ref.V[ref.V.length - 1], 1e-4));
          check(`phantom last m=${m} n=${n} k=${k}`, nearPt(r.state.phantom[r.state.phantom.length - 1], ref.phantom[ref.phantom.length - 1], 1e-4));
        }
        compared++;
        cur = r.state;
        if (cur.announce) break;
        if (!r.moved) break;
      }
    }
  }
}
check("comparison count", compared > 200);

/* ---- 4. page claim: phantom turn is independent of starting point ---- */
for (const [m, n] of [[1, 3], [1, 5], [2, 5], [3, 7], [2, 9]]) {
  const f = 180 * m / n;
  const expectedTurn = Math.abs(180 - 2 * f); // page formula: angle BAC' = pi - 2f
  let referenceAng = null;
  for (let t = 0; t < 20; t++) {
    let s = C.start({ m, n });
    // randomize C,D along lines (different starting positions)
    const tC = 0.15 + rnd() * 0.7;
    const tD = 0.15 + rnd() * 0.7;
    s = { ...s, C: C.add(s.O, C.mul(C.sub(s.A, s.O), tC)), D: C.add(s.O, C.mul(C.sub(s.B, s.O), tD)), tC, tD, V: [], phantom: [], steps: 0, stepLength: 0, announce: null };
    let cur = s;
    for (let i = 0; i < 4; i++) cur = C.step(cur).state;
    const ph = cur.phantom;
    if (ph.length >= 3) {
      const p1 = ph[0], p2 = ph[1], p3 = ph[2];
      const v1 = sub(p1, p2), v2 = sub(p3, p2);
      const ang = Math.acos(C.clamp(dot(v1, v2) / (dist(p1, p2) * dist(p3, p2)), -1, 1)) * 180 / Math.PI;
      if (referenceAng === null) referenceAng = ang;
      check(`phantom turn independent m=${m} n=${n} t=${t}`, near(ang, referenceAng, 1e-3));
      check(`phantom turn matches pi-2f m=${m} n=${n} t=${t}`, near(ang, expectedTurn, 1e-2));
    }
  }
}

/* ---- 5. page claim: phantom polygon is regular with same turn ---- */
{
  const s = C.start({ m: 1, n: 5 });
  let cur = s;
  for (let i = 0; i < 8; i++) cur = C.step(cur).state;
  const ph = cur.phantom;
  // equal step lengths
  const L = dist(ph[0], ph[1]);
  for (let i = 1; i < ph.length - 1; i++) check(`phantom equal length ${i}`, near(dist(ph[i], ph[i + 1]), L, 1e-4));
  // equal turns
  for (let i = 1; i < ph.length - 1; i++) {
    const v1 = sub(ph[i - 1], ph[i]), v2 = sub(ph[i + 1], ph[i]);
    const ang = Math.acos(C.clamp(dot(v1, v2) / (dist(ph[i - 1], ph[i]) * dist(ph[i + 1], ph[i])), -1, 1)) * 180 / Math.PI;
    check(`phantom equal turn ${i}`, near(ang, 108, 1e-3)); // 180-2*36=108
  }
}

/* ---- 6. closure / twice traversal claim ---- */
{
  // For m=1,n=3, f=60, turn=60, regular triangle. Starting off O gives closure after 6 steps (twice).
  let cur = C.start({ m: 1, n: 3 });
  for (let i = 0; i < 20; i++) { const r = C.step(cur); cur = r.state; if (cur.announce) break; }
  check("m=1,n=3 closes", cur.announce === "Happily back where started!");
  check("m=1,n=3 closes at 6 steps", cur.steps === 6);
}
{
  // m=1,n=4, f=45. closes.
  let cur = C.start({ m: 1, n: 4 });
  for (let i = 0; i < 30; i++) { const r = C.step(cur); cur = r.state; if (cur.announce) break; }
  check("m=1,n=4 closes", cur.announce === "Happily back where started!");
}
{
  // m=2,n=5, star
  let cur = C.start({ m: 2, n: 5 });
  for (let i = 0; i < 40; i++) { const r = C.step(cur); cur = r.state; if (cur.announce) break; }
  check("m=2,n=5 closes", cur.announce === "Happily back where started!");
}

/* ---- 7. reset/toggle/position ---- */
{
  let s = C.start({});
  s = C.step(s).state;
  check("explored after step", C.result(s) === "done");
  const s2 = C.reset(s);
  equal("reset clears V", s2.V.length, 0);
  equal("reset clears announce", s2.announce, null);
  check("reset keeps explored", s2.explored === true);
  const s3 = C.toggle(s2, "folds", true);
  check("toggle folds", s3.flags.folds === true);
  const p = C.position(s3);
  check("position has m", p.m === 1);
  check("position has V", Array.isArray(p.V));
}

done("right-angle-2");

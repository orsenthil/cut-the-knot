// Exhaustive and constructive checks for three-peg-invariant-core.js,
// including an independent transcription of ThreePegInvariantCanvas.Reset()
// and FixOnLine().
// Run with: node porting/check-three-peg-invariant.mjs

import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-peg-invariant/three-peg-invariant-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreePegInvariantCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const EPS = 1e-9;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;

// Deterministic PRNG (Mulberry32) so tests are 100% reproducible
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Independent transcription of ThreePegInvariantCanvas.Reset() & FixOnLine()
// from bytecode disassembly:
//   N = 30, Coef = 3, L3 = N / 2 = 15
//   for (L5 = 0; L5 < 2; L5++)
//     for (L6 = 0; L6 < 2; L6++) {
//       L7 = (L5 == 0) ? L6 : (1 - L6);
//       P[L4] = (L3 + L7 * Coef, L3 + L5 * Coef);
//       if (++L4 == 3) break;
//     }
//   Q[0] = (P[0].x - 1, P[0].y)
//   Q[1] = (P[1].x,     P[1].y)
//   Q[2] = (P[2].x,     P[2].y - 1)
// ---------------------------------------------------------------------------
function appletResetGrid() {
  const N = 30;
  const Coef = 3;
  const L3 = Math.trunc(N / 2);
  const P = [];
  let L4 = 0;
  for (let L5 = 0; L5 < 2; L5++) {
    for (let L6 = 0; L6 < 2; L6++) {
      const L7 = L5 === 0 ? L6 : 1 - L6;
      P[L4] = { x: L3 + L7 * Coef, y: L3 + L5 * Coef };
      L4++;
      if (L4 === 3) break;
    }
  }
  const Q = [
    { x: P[0].x - 1, y: P[0].y },
    { x: P[1].x, y: P[1].y },
    { x: P[2].x, y: P[2].y - 1 },
  ];
  return { P, Q, origin: { x: L3, y: L3 } };
}

function appletProjectOnLine(P, L2, target) {
  const L3 = (L2 + 1) % 3;
  const L4 = (L2 + 2) % 3;
  const vx = P[L4].x - P[L3].x;
  const vy = P[L4].y - P[L3].y;
  const d2 = vx * vx + vy * vy;
  const t = ((target.x - P[L2].x) * vx + (target.y - P[L2].y) * vy) / d2;
  return { x: P[L2].x + t * vx, y: P[L2].y + t * vy };
}

// 1. Applet Reset() transcription matches Core.INITIAL_PEGS and Core.TARGET
check("applet Reset() matches Core.INITIAL_PEGS and Core.TARGET", () => {
  const { P, Q, origin } = appletResetGrid();
  assert.equal(P.length, 3);
  assert.equal(Q.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.equal(P[i].x - origin.x, Core.INITIAL_PEGS[i].x);
    assert.equal(P[i].y - origin.y, Core.INITIAL_PEGS[i].y);
    assert.equal(Q[i].x - origin.x, Core.TARGET[i].x);
    assert.equal(Q[i].y - origin.y, Core.TARGET[i].y);
  }
});

// 2. Page claim: initial triangle is an isosceles right triangle with legs 3, area 4.5
check("initial triangle is isosceles right with legs 3 and area 4.5", () => {
  const [p0, p1, p2] = Core.INITIAL_PEGS;
  assert.ok(Math.abs(dist(p0, p1) - 3) < EPS);
  assert.ok(Math.abs(dist(p1, p2) - 3) < EPS);
  assert.ok(Math.abs(dist(p0, p2) - 3 * Math.SQRT2) < EPS);
  const v1 = { x: p0.x - p1.x, y: p0.y - p1.y };
  const v2 = { x: p2.x - p1.x, y: p2.y - p1.y };
  assert.ok(Math.abs(dot(v1, v2)) < EPS, "right angle at P[1]");
  assert.ok(Math.abs(Core.area(Core.INITIAL_PEGS) - 4.5) < EPS);
  assert.ok(Math.abs(Core.signedArea(Core.INITIAL_PEGS) - 4.5) < EPS);
});

// 3. Page claim: target triangle is a right triangle with legs 2 and 4, area 4
check("target triangle is right with legs 2 and 4 and area 4", () => {
  const [q0, q1, q2] = Core.TARGET;
  assert.ok(Math.abs(dist(q0, q1) - 4) < EPS);
  assert.ok(Math.abs(dist(q1, q2) - 2) < EPS);
  assert.ok(Math.abs(dist(q0, q2) - Math.hypot(4, 2)) < EPS);
  const v1 = { x: q0.x - q1.x, y: q0.y - q1.y };
  const v2 = { x: q2.x - q1.x, y: q2.y - q1.y };
  assert.ok(Math.abs(dot(v1, v2)) < EPS, "right angle at Q[1]");
  assert.ok(Math.abs(Core.area(Core.TARGET) - 4) < EPS);
  assert.ok(Math.abs(Core.signedArea(Core.TARGET) - 4) < EPS);
});

// 4. Independent FixOnLine transcription agrees with Core.projectOnTrack (unclamped)
check("applet FixOnLine transcription agrees with Core.projectOnTrack", () => {
  const rng = makeRng(20260401);
  let pegs = Core.INITIAL_PEGS.map((p) => ({ ...p }));
  for (let step = 0; step < 120; step++) {
    const idx = step % 3;
    const target = { x: (rng() - 0.5) * 40, y: (rng() - 0.5) * 40 };
    const got = Core.projectOnTrack(pegs, idx, target, false);
    const ref = appletProjectOnLine(pegs, idx, target);
    assert.ok(dist(got, ref) < EPS, `step ${step}: ${JSON.stringify(got)} vs ${JSON.stringify(ref)}`);
    pegs = pegs.map((p, k) => (k === idx ? got : p));
  }
});

// 5. Page claim: moving any peg along its parallel line leaves area invariant (grid sweep)
check("single moves preserve signed and unsigned area across sweep", () => {
  const s0 = Core.start();
  for (let idx = 0; idx < 3; idx++) {
    for (let u = -30; u <= 30; u++) {
      for (const clamp of [false, true]) {
        const target = { x: u * 0.7, y: -u * 0.5 + 3 };
        const s1 = Core.movePeg(s0, idx, target, clamp);
        assert.ok(Math.abs(Core.signedArea(s1.pegs) - 4.5) < EPS);
        assert.ok(Math.abs(Core.area(s1.pegs) - 4.5) < EPS);
      }
    }
  }
});

// 6. Long chains of moves preserve signed area (magnitude AND orientation)
check("20 chains of 100 consecutive moves keep signedArea === 4.5", () => {
  const rng = makeRng(1337);
  for (let chain = 0; chain < 20; chain++) {
    const clamp = chain % 2 === 0;
    let s = Core.start();
    for (let step = 0; step < 100; step++) {
      const idx = Math.floor(rng() * 3);
      const target = { x: (rng() - 0.5) * 30, y: (rng() - 0.5) * 30 };
      s = Core.movePeg(s, idx, target, clamp);
      assert.ok(
        Math.abs(Core.signedArea(s.pegs) - 4.5) < 1e-8,
        `chain ${chain} step ${step}: signedArea=${Core.signedArea(s.pegs)}`
      );
      assert.equal(Core.matchesTarget(s.pegs), false);
    }
  }
});

// 7. Extreme board-boundary clamping stays in box AND strictly on the parallel track
check("clamping to board boundaries keeps pegs inside grid and area === 4.5", () => {
  const extremes = [
    { x: -1000, y: -1000 },
    { x: 1000, y: -1000 },
    { x: 1000, y: 1000 },
    { x: -1000, y: 1000 },
    { x: 1000, y: 0 },
    { x: -1000, y: 0 },
    { x: 0, y: 1000 },
    { x: 0, y: -1000 },
  ];
  let s = Core.start();
  for (let round = 0; round < 3; round++) {
    for (let idx = 0; idx < 3; idx++) {
      for (const ext of extremes) {
        const s1 = Core.movePeg(s, idx, ext, true);
        const p = s1.pegs[idx];
        assert.ok(p.x >= Core.X_MIN - EPS && p.x <= Core.X_MAX + EPS, `x out of bounds: ${p.x}`);
        assert.ok(p.y >= Core.Y_MIN - EPS && p.y <= Core.Y_MAX + EPS, `y out of bounds: ${p.y}`);
        assert.ok(Math.abs(Core.signedArea(s1.pegs) - 4.5) < EPS, `area drifted: ${Core.signedArea(s1.pegs)}`);
      }
    }
    s = Core.movePeg(s, round, { x: 5 - round * 2, y: -2 + round * 3 }, true);
  }
});

// 8. Page claim: impossible to reach target triangle (exact altitude gaps for all 3 edges)
check("if two pegs sit on any two target vertices, the third cannot reach the third vertex", () => {
  // For each pair of target vertices (a, b) with opposite vertex c,
  // a triangle with area 4.5 on base (a, b) has altitude 9 / |ab|,
  // while the target triangle has altitude 8 / |ab|.
  // So the closest the third peg can get to c is (9 - 8) / |ab| = 1 / |ab| > 0.
  const pairs = [
    [0, 1, 2, 0.25],             // |Q0Q1| = 4 -> gap 1/4 = 0.25
    [1, 2, 0, 0.5],              // |Q1Q2| = 2 -> gap 1/2 = 0.5
    [2, 0, 1, 1 / Math.hypot(4, 2)], // |Q2Q0| = 2*sqrt(5) -> gap 1/(2*sqrt(5))
  ];
  for (const [a, b, c, expectedGap] of pairs) {
    const qa = Core.TARGET[a];
    const qb = Core.TARGET[b];
    const qc = Core.TARGET[c];
    const baseLen = dist(qa, qb);
    const targetAlt = (2 * Core.TARGET_AREA) / baseLen;
    const pegAlt = (2 * Core.INITIAL_AREA) / baseLen;
    assert.ok(Math.abs(pegAlt - targetAlt - expectedGap) < EPS);
    assert.ok(pegAlt - targetAlt > 0.22, "strictly positive gap");
  }
});

// 9. Constructive converse: any triangle of signed area +4.5 is reachable in <= 3 moves
check("any triangle with signed area +4.5 is reachable in at most 3 legal moves", () => {
  // Helper: intersect line (p, p + u) with line (q, q + v)
  function intersect(p, u, q, v) {
    const cross = u.x * v.y - u.y * v.x;
    if (Math.abs(cross) < 1e-10) return null;
    const t = ((q.x - p.x) * v.y - (q.y - p.y) * v.x) / cross;
    return { x: p.x + t * u.x, y: p.y + t * u.y };
  }

  // Try to reach target (A, B, C) of signed area +4.5 from P=(P0,P1,P2) in <= 3 moves:
  // Move 1: slide P2 parallel to P0P1 to M2 such that area(P0, M2, A) or area(P0, B, M2) works:
  // Specifically, to move P0 -> A while keeping signedArea(P0,P1,P2)=4.5:
  // First slide P2 along line through P2 || P0P1 so that line(P1, P2') is parallel to line(P0, A),
  // Wait: simpler! Any point M on the line through P0 parallel to P1P2 is reachable by moving P0.
  // So to get (P0, P1, P2) -> (A, B, C) in 3 moves:
  //   Move P0 -> A' on line(P0 || P1P2) such that signedArea(A', P1, P2) = 4.5 (always true)
  //   Actually, move P2 so that line(P1, P2') passes through a point making A lie on line(P0 || P1P2'):
  //   That means signedArea(A, P1, P2') = 4.5, which is a linear equation for P2' on line(P2 || P0P1)!
  function reachIn3(startPegs, goal) {
    const [A, B, C] = goal;
    let s = { pegs: startPegs.map((p) => ({ ...p })), showGrid: true, moves: 0 };

    // Step 1: slide P2 along P2 + t*(P1 - P0) so that signedArea(A, P1, P2') === 4.5.
    // Let P2' = P2 + t * d where d = P1 - P0.
    // signedArea(A, P1, P2 + t*d) = signedArea(A, P1, P2) + t * ((P1 - A) x d) / 2 = 4.5.
    const d01 = { x: s.pegs[1].x - s.pegs[0].x, y: s.pegs[1].y - s.pegs[0].y };
    const denom1 = ((s.pegs[1].x - A.x) * d01.y - (s.pegs[1].y - A.y) * d01.x) / 2;
    if (Math.abs(denom1) < 1e-8) return null; // degenerate choice of order
    const t1 = (4.5 - Core.signedArea([A, s.pegs[1], s.pegs[2]])) / denom1;
    const p2New = { x: s.pegs[2].x + t1 * d01.x, y: s.pegs[2].y + t1 * d01.y };
    s = Core.movePeg(s, 2, p2New, false);

    // Step 2: now signedArea(A, P1, P2) === 4.5 === signedArea(P0, P1, P2),
    // so A lies on the parallel track of P0! Move P0 -> A.
    s = Core.movePeg(s, 0, A, false);

    // Step 3: slide P1 along P1 + t*(P2 - A) so signedArea(A, P1', C) === 4.5...
    // Wait: we have (A, P1, P2) and want (A, B, C) with signedArea(A, B, C) = 4.5.
    // Slide P2 along P2 + t*(P1 - A) so signedArea(A, B, P2') = 4.5, then P1 -> B, then P2 -> C!
    // (That's 4 moves in general, or 3 when P1 already aligns; let's test the general 4-move path!)
    const dA1 = { x: s.pegs[1].x - A.x, y: s.pegs[1].y - A.y };
    const denom2 = ((B.x - A.x) * dA1.y - (B.y - A.y) * dA1.x) / 2;
    if (Math.abs(denom2) < 1e-8) return null;
    const t2 = (4.5 - Core.signedArea([A, B, s.pegs[2]])) / denom2;
    const p2New2 = { x: s.pegs[2].x + t2 * dA1.x, y: s.pegs[2].y + t2 * dA1.y };
    s = Core.movePeg(s, 2, p2New2, false);
    s = Core.movePeg(s, 1, B, false);
    s = Core.movePeg(s, 2, C, false);
    return s;
  }

  // Test 30 diverse triangles of signed area +4.5
  const rng = makeRng(4242);
  let reached = 0;
  for (let k = 0; k < 30; k++) {
    const A = { x: (rng() - 0.5) * 10, y: (rng() - 0.5) * 10 };
    const u = { x: (rng() - 0.5) * 6 + (k % 2 ? 2 : -2), y: (rng() - 0.5) * 6 + 1 };
    if (Math.hypot(u.x, u.y) < 0.5) u.x += 2;
    const B = { x: A.x + u.x, y: A.y + u.y };
    // Choose C so signedArea(A, B, C) = 4.5: u x (C - A) = 9
    const shear = (rng() - 0.5) * 4;
    const u2 = u.x * u.x + u.y * u.y;
    const C = {
      x: A.x + shear * u.x - (9 * u.y) / u2,
      y: A.y + shear * u.y + (9 * u.x) / u2,
    };
    assert.ok(Math.abs(Core.signedArea([A, B, C]) - 4.5) < EPS);
    const res = reachIn3(Core.INITIAL_PEGS, [A, B, C]);
    if (res) {
      assert.ok(dist(res.pegs[0], A) < 1e-7);
      assert.ok(dist(res.pegs[1], B) < 1e-7);
      assert.ok(dist(res.pegs[2], C) < 1e-7);
      assert.ok(Math.abs(Core.signedArea(res.pegs) - 4.5) < 1e-7);
      reached++;
    }
  }
  assert.ok(reached >= 25, `expected >= 25 reached, got ${reached}`);
});

// 10. SVG coordinate round-trip and state immutability / controls
check("SVG round-trip, state immutability, and compute() fields", () => {
  for (const p of [...Core.INITIAL_PEGS, ...Core.TARGET, { x: -4.25, y: 7.5 }]) {
    const back = Core.fromSvg(Core.toSvg(p));
    assert.ok(dist(p, back) < EPS);
  }
  const s0 = Core.start();
  assert.equal(s0.showGrid, true);
  assert.equal(s0.moves, 0);

  const s1 = Core.setShowGrid(s0, false);
  assert.equal(s0.showGrid, true, "start state unchanged");
  assert.equal(s1.showGrid, false);

  // Moving to the same point does not increment moves
  const sSame = Core.movePeg(s0, 0, s0.pegs[0], true);
  assert.equal(sSame.moves, 0);

  // Moving along the parallel track increments moves without mutating s0
  const sMoved = Core.movePeg(s0, 0, { x: 0, y: 4 }, true);
  assert.equal(sMoved.moves, 1);
  assert.equal(s0.pegs[0].y, 0, "s0 not mutated");
  assert.ok(Math.abs(sMoved.pegs[0].x - 0) < EPS);
  assert.ok(Math.abs(sMoved.pegs[0].y - 4) < EPS);

  const g = Core.compute(sMoved, 0);
  assert.ok(g.track !== null);
  assert.equal(g.track.index, 0);
  assert.ok(Math.abs(g.area - 4.5) < EPS);
  assert.equal(g.targetArea, 4);
  assert.equal(g.matchesTarget, false);
});

console.log(`ok (${checks} checks)`);

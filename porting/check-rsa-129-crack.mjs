// Logic checks for rsa-129-crack ("Crack the Cipher").
// Run with: node porting/check-rsa-129-crack.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "rsa-129-crack/rsa-129-crack-core.js"), "utf8");
const Core = new Function(`${src}; return Rsa129CrackCore;`)();

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
}

// 1. gcd sanity
check("gcd computes exact values for numbers and BigInts", () => {
  assert.equal(Core.gcd(7663, 8137), 79);
  assert.equal(Core.gcd(7663, 4717), 1);
  assert.equal(Core.gcd(15347n, 103n * 7n), 103n);
});

// 2. ceilSqrt and isPerfectSquare
check("ceilSqrt and isPerfectSquare are exact on boundaries", () => {
  assert.equal(Core.ceilSqrt(5959), 78);
  assert.equal(Core.ceilSqrt(10403), 102);
  assert.equal(Core.ceilSqrt(64), 8);
  assert.deepEqual(Core.isPerfectSquare(441), { ok: true, root: 21 });
  assert.deepEqual(Core.isPerfectSquare(440), { ok: false, root: null });
  assert.deepEqual(Core.isPerfectSquare(-4), { ok: false, root: null });
});

// 3-5. Every Level 1 (shared) puzzle has exactly one vulnerable pair yielding 1 < p < n
Core.PUZZLES.shared.forEach((puzzle, idx) => {
  check(`shared puzzle ${idx} (${puzzle.id}) has exactly one non-coprime pair`, () => {
    const hits = [];
    for (let i = 0; i < puzzle.keys.length; i++) {
      for (let j = i + 1; j < puzzle.keys.length; j++) {
        const g = Core.gcd(puzzle.keys[i], puzzle.keys[j]);
        if (g > 1) hits.push({ i, j, g });
      }
    }
    assert.equal(hits.length, 1);
    const { i, j, g } = hits[0];
    assert.ok(g > 1 && g < puzzle.keys[i] && g < puzzle.keys[j]);
    const st = Core.start({ level: "shared", puzzleIndex: idx });
    const { state: won, result } = Core.checkSharedPair(st, i, j);
    assert.equal(result.ok, true);
    assert.equal(won.outcome, "win");
    assert.equal(result.factorsA[0] * result.factorsA[1], puzzle.keys[i]);
    assert.equal(result.factorsB[0] * result.factorsB[1], puzzle.keys[j]);
  });
});

// 6. Level 1 lose path (3 coprime strikes)
check("shared level loses after 3 coprime pair strikes", () => {
  let st = Core.start({ level: "shared", puzzleIndex: 0 });
  for (const [i, j] of [[0, 1], [1, 2], [1, 3]]) {
    const res = Core.checkSharedPair(st, i, j);
    st = res.state;
    assert.equal(res.result.ok, false);
    assert.equal(res.result.gcd, 1);
  }
  assert.equal(st.strikes, 3);
  assert.equal(st.outcome, "lose");
});

// 7-10. Every Level 2 (fermat) puzzle reaches a perfect square and splits n = p * q
Core.PUZZLES.fermat.forEach((puzzle, idx) => {
  check(`fermat puzzle ${idx} (${puzzle.id}) steps to exact square and splits n`, () => {
    let st = Core.start({ level: "fermat", puzzleIndex: idx });
    assert.equal(puzzle.p * puzzle.q, puzzle.n);
    assert.ok(puzzle.p > 1 && puzzle.p < puzzle.n);
    while (!st.isSquare) {
      const res = Core.fermatStep(st);
      st = res.state;
      assert.equal(st.outcome, null);
    }
    assert.equal(st.b * st.b, st.a * st.a - puzzle.n);
    const split = Core.fermatSplit(st);
    assert.equal(split.result.ok, true);
    assert.equal(split.state.outcome, "win");
    assert.equal(split.result.p * split.result.q, puzzle.n);
    assert.ok(split.result.p > 1 && split.result.p < puzzle.n);
  });
});

// 11. Level 2 lose path via overshoot
check("fermat level loses when jumping far past the solution", () => {
  const st = Core.start({ level: "fermat", puzzleIndex: 0 });
  const { state: lost, result } = Core.fermatStep(st, st.aSol + 5);
  assert.equal(lost.outcome, "lose");
  assert.equal(result.reason, "overshoot");
});

// 12. Level 2 lose path via step budget exhaustion
check("fermat level loses when step budget is exhausted without a square", () => {
  let st = Core.start({ level: "fermat", puzzleIndex: 0 });
  // Repeatedly click split on a non-square a0=78 until maxSteps (6)
  for (let k = 0; k < st.maxSteps; k++) {
    const res = Core.fermatSplit(st);
    st = res.state;
  }
  assert.equal(st.outcome, "lose");
  assert.equal(st.reason, "budget");
});

// 13-15. Every Level 3 (sieve) puzzle: verify every smooth relation x^2 === y (mod n)
// and that the puzzle has BOTH a trivial even subset and a non-trivial factoring subset
Core.PUZZLES.sieve.forEach((puzzle, idx) => {
  check(`sieve puzzle ${idx} (${puzzle.id}) relations are exact & smooth`, () => {
    assert.equal(puzzle.p * puzzle.q, puzzle.n);
    for (const rel of puzzle.relations) {
      const mod = ((rel.x * rel.x - rel.y) % puzzle.n + puzzle.n) % puzzle.n;
      assert.equal(mod, 0, `x=${rel.x}, y=${rel.y} not congruent mod ${puzzle.n}`);
      let prod = rel.exponents["-1"] % 2 === 1 ? -1 : 1;
      for (const p of [2, 3, 5, 7]) {
        prod *= p ** rel.exponents[p];
      }
      assert.equal(prod, rel.y, `factorization mismatch for y=${rel.y}`);
    }
  });

  check(`sieve puzzle ${idx} (${puzzle.id}) has both non-trivial and trivial even subsets`, () => {
    const k = puzzle.relations.length;
    let foundNonTrivial = false;
    let foundTrivial = false;
    for (let mask = 1; mask < (1 << k); mask++) {
      const idxs = [];
      for (let i = 0; i < k; i++) if (mask & (1 << i)) idxs.push(i);
      const totals = Core.sumExponents(puzzle.relations, idxs);
      const allEven = Core.FACTOR_BASE.every((p) => totals[p] % 2 === 0);
      if (!allEven) continue;

      const st = Core.start({ level: "sieve", puzzleIndex: idx });
      const { state: next, result } = Core.combineRelations(st, idxs);
      assert.equal(result.verified, true);
      if (result.ok) {
        assert.equal(next.outcome, "win");
        assert.equal(result.p * result.q, puzzle.n);
        assert.ok(result.p > 1 && result.p < puzzle.n);
        assert.equal(result.message, Core.RSA_129_MESSAGE);
        foundNonTrivial = true;
      } else if (result.trivial) {
        assert.equal(next.outcome, null);
        assert.equal(next.strikes, 0);
        foundTrivial = true;
      }
    }
    assert.equal(foundNonTrivial, true, `No non-trivial subset for ${puzzle.id}`);
    assert.equal(foundTrivial, true, `No trivial subset for ${puzzle.id}`);
  });
});

// 19. Level 3 toggleRelation + lose path on 3 odd-exponent strikes
check("sieve level loses after 3 invalid (odd-exponent or empty) attempts", () => {
  let st = Core.start({ level: "sieve", puzzleIndex: 0 });
  // Attempt 1: empty
  st = Core.combineRelations(st).state;
  assert.equal(st.strikes, 1);
  assert.equal(st.outcome, null);
  // Attempt 2: single row (odd exponents)
  st = Core.toggleRelation(st, 0);
  assert.equal(st.allEven, false);
  st = Core.combineRelations(st).state;
  assert.equal(st.strikes, 2);
  assert.equal(st.outcome, null);
  // Attempt 3: another odd attempt -> lose
  st = Core.combineRelations(st).state;
  assert.equal(st.strikes, 3);
  assert.equal(st.outcome, "lose");
});

// 20. summarize() returns JSON-safe position snapshot for Track.state
check("summarize produces clean JSON-serializable state for all 3 levels", () => {
  for (const level of ["shared", "fermat", "sieve"]) {
    const snap = Core.summarize(Core.start({ level, puzzleIndex: 0 }));
    assert.equal(snap.level, level);
    assert.equal(typeof JSON.stringify(snap), "string");
  }
});

console.log(`rsa-129-crack: ${passed} checks passed`);

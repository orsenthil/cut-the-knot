/*
 * Crack the Cipher (rsa-129-crack) — pure logic module (DOM-free).
 *
 * Teaches how RSA moduli are factored through three playable cryptanalysis
 * levels:
 *   1. shared — Shared-Prime Blunder: four public moduli n_1..n_4 where two
 *      accidentally share a prime factor, cracked instantly by Euclid's gcd.
 *   2. fermat — Close-Primes Trap: Fermat's difference of squares
 *      n = a^2 - b^2 = (a - b)(a + b), stepping a upward from ceil(sqrt(n)).
 *   3. sieve  — Congruence of Squares (Quadratic Sieve, how RSA-129 fell in
 *      1994): combine smooth relations x_i^2 === y_i (mod n) over the factor
 *      base {-1, 2, 3, 5, 7} until every exponent is even, giving X^2 === Y^2
 *      (mod n), then extract a non-trivial factor with gcd(|X - Y|, n).
 */
"use strict";

const Rsa129CrackCore = (() => {
  const FACTOR_BASE = [-1, 2, 3, 5, 7];
  const RSA_129_MESSAGE = "THE MAGIC WORDS ARE SQUEAMISH OSSIFRAGE";
  const MAX_STRIKES = 3;

  function gcdBig(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function gcd(a, b) {
    if (typeof a === "bigint" || typeof b === "bigint") {
      return gcdBig(BigInt(a), BigInt(b));
    }
    return Number(gcdBig(BigInt(Math.trunc(a)), BigInt(Math.trunc(b))));
  }

  function modPowBig(base, exp, mod) {
    let result = 1n;
    let b = ((base % mod) + mod) % mod;
    let e = exp;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % mod;
      b = (b * b) % mod;
      e >>= 1n;
    }
    return result;
  }

  function isqrtBig(n) {
    if (n < 0n) throw new RangeError("Square root of negative integer");
    if (n < 2n) return n;
    let x = BigInt(Math.floor(Math.sqrt(Number(n))));
    while ((x + 1n) * (x + 1n) <= n) x += 1n;
    while (x * x > n) x -= 1n;
    return x;
  }

  function ceilSqrt(n) {
    const N = BigInt(n);
    const r = isqrtBig(N);
    return Number(r * r === N ? r : r + 1n);
  }

  function isPerfectSquare(v) {
    if (v < 0) return { ok: false, root: null };
    const V = BigInt(v);
    const r = isqrtBig(V);
    if (r * r === V) return { ok: true, root: Number(r) };
    return { ok: false, root: null };
  }

  function factorOverBase(y) {
    const exps = { "-1": 0, 2: 0, 3: 0, 5: 0, 7: 0 };
    if (y === 0) return null;
    let v = y;
    if (v < 0) {
      exps["-1"] = 1;
      v = -v;
    }
    for (const p of [2, 3, 5, 7]) {
      while (v % p === 0) {
        exps[p] += 1;
        v = v / p;
      }
    }
    return v === 1 ? exps : null;
  }

  function buildRelation(n, x) {
    let y = (x * x) % n;
    if (y > n / 2) y -= n;
    const exponents = factorOverBase(y);
    if (!exponents) {
      throw new Error(`Relation x=${x}, y=${y} (mod ${n}) is not smooth over factor base`);
    }
    return { x, y, exponents };
  }

  const PUZZLES = {
    shared: [
      {
        id: "shared-1",
        label: "Batch A (4-digit keys)",
        keys: [7663, 4717, 8137, 5063],
        note: "Keys 1 and 3 were generated from the same low-entropy RNG state."
      },
      {
        id: "shared-2",
        label: "Batch B (router certs)",
        keys: [3337, 7169, 5959, 7571],
        note: "Two embedded devices booted with the same clock seed."
      },
      {
        id: "shared-3",
        label: "Batch C (5-digit keys)",
        keys: [7957, 10873, 17653, 18923],
        note: "A prime was reused across two production TLS certificates."
      }
    ],
    fermat: [
      {
        id: "fermat-1",
        label: "n = 5959",
        n: 5959,
        p: 59,
        q: 101,
        maxSteps: 6
      },
      {
        id: "fermat-2",
        label: "n = 6893",
        n: 6893,
        p: 61,
        q: 113,
        maxSteps: 8
      },
      {
        id: "fermat-3",
        label: "n = 9869",
        n: 9869,
        p: 71,
        q: 139,
        maxSteps: 10
      },
      {
        id: "fermat-4",
        label: "n = 10403",
        n: 10403,
        p: 101,
        q: 103,
        maxSteps: 4
      }
    ],
    sieve: [
      {
        id: "sieve-1",
        label: "n = 1649",
        n: 1649,
        p: 17,
        q: 97,
        relations: [32, 33, 37, 39, 40, 41].map((x) => buildRelation(1649, x))
      },
      {
        id: "sieve-2",
        label: "n = 15347",
        n: 15347,
        p: 103,
        q: 149,
        relations: [182, 213, 214, 219, 221, 227].map((x) => buildRelation(15347, x))
      },
      {
        id: "sieve-3",
        label: "n = 3763",
        n: 3763,
        p: 53,
        q: 71,
        relations: [61, 76, 107, 108, 122, 161].map((x) => buildRelation(3763, x))
      }
    ]
  };

  function emptyExponents() {
    return { "-1": 0, 2: 0, 3: 0, 5: 0, 7: 0 };
  }

  function sumExponents(relations, indices) {
    const totals = emptyExponents();
    for (const idx of indices) {
      const rel = relations[idx];
      if (!rel) continue;
      for (const p of FACTOR_BASE) {
        totals[p] += rel.exponents[p];
      }
    }
    return totals;
  }

  function start(opts) {
    const level = (opts && opts.level) || "shared";
    const list = PUZZLES[level];
    if (!list) throw new Error(`Unknown level: ${level}`);
    const idx = ((opts && opts.puzzleIndex) || 0) % list.length;
    const puzzle = list[idx < 0 ? idx + list.length : idx];

    if (level === "shared") {
      return {
        level: "shared",
        puzzleIndex: idx,
        puzzleId: puzzle.id,
        keys: puzzle.keys.slice(),
        selected: [],
        tested: [],
        strikes: 0,
        maxStrikes: MAX_STRIKES,
        outcome: null,
        solution: null
      };
    }

    if (level === "fermat") {
      const a0 = ceilSqrt(puzzle.n);
      const aSol = (puzzle.p + puzzle.q) / 2;
      const bSol = Math.abs(puzzle.q - puzzle.p) / 2;
      const diff = a0 * a0 - puzzle.n;
      const sq = isPerfectSquare(diff);
      return {
        level: "fermat",
        puzzleIndex: idx,
        puzzleId: puzzle.id,
        n: puzzle.n,
        a0,
        aSol,
        bSol,
        a: a0,
        diff,
        isSquare: sq.ok,
        b: sq.root,
        steps: 0,
        maxSteps: puzzle.maxSteps,
        history: [{ a: a0, diff, isSquare: sq.ok, b: sq.root }],
        outcome: null,
        reason: null,
        solution: null
      };
    }

    // level === "sieve"
    return {
      level: "sieve",
      puzzleIndex: idx,
      puzzleId: puzzle.id,
      n: puzzle.n,
      relations: puzzle.relations.map((r) => ({
        x: r.x,
        y: r.y,
        exponents: Object.assign({}, r.exponents)
      })),
      selected: [],
      totals: emptyExponents(),
      allEven: false,
      strikes: 0,
      maxStrikes: MAX_STRIKES,
      lastAttempt: null,
      outcome: null,
      solution: null
    };
  }

  function checkSharedPair(state, i, j) {
    if (state.level !== "shared") throw new Error("checkSharedPair requires level 'shared'");
    if (state.outcome) {
      return { state, result: { ok: false, reason: "finished", outcome: state.outcome } };
    }
    const nKeys = state.keys.length;
    if (i === j || i < 0 || j < 0 || i >= nKeys || j >= nKeys) {
      return { state, result: { ok: false, reason: "invalid-pair", outcome: null } };
    }
    const pair = i < j ? [i, j] : [j, i];
    const a = state.keys[pair[0]];
    const b = state.keys[pair[1]];
    const g = gcd(a, b);
    const next = Object.assign({}, state, {
      selected: pair,
      tested: state.tested.concat([{ pair, a, b, gcd: g }])
    });

    if (g > 1 && g < a && g < b) {
      next.outcome = "win";
      next.solution = {
        pair,
        sharedPrime: g,
        factorsA: [g, a / g],
        factorsB: [g, b / g]
      };
      return {
        state: next,
        result: {
          ok: true,
          gcd: g,
          pair,
          sharedPrime: g,
          factorsA: next.solution.factorsA,
          factorsB: next.solution.factorsB,
          outcome: "win"
        }
      };
    }

    next.strikes = state.strikes + 1;
    if (next.strikes >= next.maxStrikes) {
      next.outcome = "lose";
    }
    return {
      state: next,
      result: {
        ok: false,
        reason: "coprime",
        gcd: g,
        pair,
        strikes: next.strikes,
        outcome: next.outcome
      }
    };
  }

  function fermatStep(state, targetA) {
    if (state.level !== "fermat") throw new Error("fermatStep requires level 'fermat'");
    if (state.outcome) {
      return { state, result: { ok: false, reason: "finished", outcome: state.outcome } };
    }
    const a = targetA === undefined ? state.a + 1 : Math.trunc(Number(targetA));
    if (!Number.isFinite(a) || a < state.a0) {
      return { state, result: { ok: false, reason: "too-small", a: state.a, outcome: null } };
    }
    const diff = a * a - state.n;
    const sq = isPerfectSquare(diff);
    const steps = state.steps + 1;
    const overshotFar = a > state.aSol + 3;
    const budgetOut = steps >= state.maxSteps && !sq.ok;
    let outcome = null;
    let reason = null;
    if (overshotFar) {
      outcome = "lose";
      reason = "overshoot";
    } else if (budgetOut) {
      outcome = "lose";
      reason = "budget";
    }
    const entry = { a, diff, isSquare: sq.ok, b: sq.root };
    const next = Object.assign({}, state, {
      a,
      diff,
      isSquare: sq.ok,
      b: sq.root,
      steps,
      history: state.history.concat([entry]),
      outcome,
      reason
    });
    return {
      state: next,
      result: {
        ok: true,
        a,
        diff,
        isSquare: sq.ok,
        b: sq.root,
        overshot: a > state.aSol,
        steps,
        outcome,
        reason
      }
    };
  }

  function fermatSplit(state) {
    if (state.level !== "fermat") throw new Error("fermatSplit requires level 'fermat'");
    if (state.outcome) {
      return { state, result: { ok: false, reason: "finished", outcome: state.outcome } };
    }
    const diff = state.a * state.a - state.n;
    const sq = isPerfectSquare(diff);
    if (sq.ok) {
      const p = state.a - sq.root;
      const q = state.a + sq.root;
      if (p > 1 && q > 1 && p * q === state.n) {
        const next = Object.assign({}, state, {
          outcome: "win",
          reason: null,
          solution: { a: state.a, b: sq.root, p, q }
        });
        return {
          state: next,
          result: { ok: true, a: state.a, b: sq.root, p, q, outcome: "win" }
        };
      }
    }
    const steps = state.steps + 1;
    const outcome = steps >= state.maxSteps ? "lose" : null;
    const next = Object.assign({}, state, {
      steps,
      outcome,
      reason: outcome ? "budget" : "not-square"
    });
    return {
      state: next,
      result: {
        ok: false,
        reason: outcome ? "budget" : "not-square",
        a: state.a,
        diff,
        steps,
        outcome
      }
    };
  }

  function toggleRelation(state, index) {
    if (state.level !== "sieve") throw new Error("toggleRelation requires level 'sieve'");
    if (state.outcome) return state;
    if (index < 0 || index >= state.relations.length) return state;
    const set = new Set(state.selected);
    if (set.has(index)) set.delete(index);
    else set.add(index);
    const selected = Array.from(set).sort((a, b) => a - b);
    const totals = sumExponents(state.relations, selected);
    const allEven = selected.length > 0 && FACTOR_BASE.every((p) => totals[p] % 2 === 0);
    return Object.assign({}, state, { selected, totals, allEven });
  }

  function combineRelations(state, explicitIndices) {
    if (state.level !== "sieve") throw new Error("combineRelations requires level 'sieve'");
    if (state.outcome) {
      return { state, result: { ok: false, reason: "finished", outcome: state.outcome } };
    }
    const indices = explicitIndices
      ? Array.from(new Set(explicitIndices)).sort((a, b) => a - b)
      : state.selected.slice();

    if (indices.length === 0) {
      const strikes = state.strikes + 1;
      const outcome = strikes >= state.maxStrikes ? "lose" : null;
      const attempt = { ok: false, reason: "empty", indices };
      const next = Object.assign({}, state, { strikes, outcome, lastAttempt: attempt });
      return { state: next, result: Object.assign({}, attempt, { strikes, outcome }) };
    }

    const totals = sumExponents(state.relations, indices);
    const oddPrimes = FACTOR_BASE.filter((p) => totals[p] % 2 !== 0);
    if (oddPrimes.length > 0) {
      const strikes = state.strikes + 1;
      const outcome = strikes >= state.maxStrikes ? "lose" : null;
      const attempt = { ok: false, reason: "odd-exponents", oddPrimes, indices };
      const next = Object.assign({}, state, {
        selected: indices,
        totals,
        allEven: false,
        strikes,
        outcome,
        lastAttempt: attempt
      });
      return { state: next, result: Object.assign({}, attempt, { strikes, outcome }) };
    }

    const N = BigInt(state.n);
    let X = 1n;
    for (const idx of indices) {
      X = (X * BigInt(state.relations[idx].x)) % N;
    }
    let Y = 1n;
    for (const p of [2, 3, 5, 7]) {
      if (totals[p] > 0) {
        Y = (Y * modPowBig(BigInt(p), BigInt(totals[p] / 2), N)) % N;
      }
    }

    const verified = (X * X) % N === (Y * Y) % N;
    const diffMod = (X - Y + N) % N;
    const g = gcdBig(diffMod, N);

    if (verified && g > 1n && g < N) {
      const p = Number(g);
      const q = state.n / p;
      const factors = p <= q ? [p, q] : [q, p];
      const solution = {
        indices,
        X: Number(X),
        Y: Number(Y),
        p: factors[0],
        q: factors[1],
        message: RSA_129_MESSAGE
      };
      const attempt = { ok: true, trivial: false, X: Number(X), Y: Number(Y), gcd: p, p: factors[0], q: factors[1] };
      const next = Object.assign({}, state, {
        selected: indices,
        totals,
        allEven: true,
        outcome: "win",
        lastAttempt: attempt,
        solution
      });
      return {
        state: next,
        result: Object.assign({}, attempt, { verified, outcome: "win", message: RSA_129_MESSAGE })
      };
    }

    // Trivial congruence: X === +-Y (mod n)
    const attempt = {
      ok: false,
      trivial: true,
      reason: "trivial",
      X: Number(X),
      Y: Number(Y),
      gcd: Number(g),
      indices
    };
    const next = Object.assign({}, state, {
      selected: indices,
      totals,
      allEven: true,
      lastAttempt: attempt
    });
    return {
      state: next,
      result: Object.assign({}, attempt, { verified, outcome: null })
    };
  }

  function formatFactorization(exps) {
    const sup = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
    const toSup = (k) => String(k).split("").map((c) => sup[c] || c).join("");
    const parts = [];
    if (exps["-1"] % 2 === 1) parts.push("−1");
    for (const p of [2, 3, 5, 7]) {
      const e = exps[p];
      if (e > 0) parts.push(e === 1 ? String(p) : `${p}${toSup(e)}`);
    }
    return parts.length ? parts.join(" · ") : "1";
  }

  function summarize(state) {
    const base = {
      level: state.level,
      puzzleId: state.puzzleId,
      outcome: state.outcome
    };
    if (state.level === "shared") {
      base.strikes = state.strikes;
      base.testedCount = state.tested.length;
    } else if (state.level === "fermat") {
      base.n = state.n;
      base.a = state.a;
      base.diff = state.diff;
      base.isSquare = state.isSquare;
      base.steps = state.steps;
      base.maxSteps = state.maxSteps;
    } else {
      base.n = state.n;
      base.selected = state.selected.slice();
      base.allEven = state.allEven;
      base.strikes = state.strikes;
    }
    return base;
  }

  return {
    FACTOR_BASE,
    RSA_129_MESSAGE,
    MAX_STRIKES,
    PUZZLES,
    gcd,
    ceilSqrt,
    isPerfectSquare,
    factorOverBase,
    sumExponents,
    start,
    checkSharedPair,
    fermatStep,
    fermatSplit,
    toggleRelation,
    combineRelations,
    formatFactorization,
    summarize
  };
})();

/*
 * The Prime Padlock — pure-logic core (DOM-free).
 *
 * Demonstrates the one-way trapdoor behind RSA encryption, introduced to the
 * public in Martin Gardner's August 1977 Scientific American column:
 * multiplying two primes p * q = n takes one step, whereas factoring n back
 * into p and q requires searching primes up to floor(sqrt(n)), whose count
 * grows exponentially with the number of digits in n.
 *
 * Exposes window.PrimePadlockCore (or global PrimePadlockCore in Node).
 */
"use strict";

const PrimePadlockCore = (function () {
  /**
   * Four difficulty tiers of semiprime locks n = p * q (p < q, both prime).
   * Budgets are chosen so every puzzle is winnable with smart narrowing
   * (binary search on primes <= sqrt(n)) yet strictly below worst-case
   * trial division count so blind brute force runs out of probes.
   */
  const TIERS = [
    {
      id: "2-digit",
      label: "2-digit",
      puzzles: [
        { p: 7, q: 11, n: 77, budget: 3, note: "Warm-up lock" },
        { p: 7, q: 13, n: 91, budget: 3, note: "Looks prime, isn't!" },
        { p: 11, q: 13, n: 143, budget: 4, note: "Twin primes" },
        { p: 13, q: 17, n: 221, budget: 4, note: "Just past 200" },
      ],
    },
    {
      id: "3-digit",
      label: "3-digit",
      puzzles: [
        { p: 17, q: 23, n: 391, budget: 6, note: "3-digit semiprime" },
        { p: 19, q: 23, n: 437, budget: 6, note: "Close prime pair" },
        { p: 23, q: 29, n: 667, budget: 6, note: "No small factors" },
        { p: 29, q: 31, n: 899, budget: 6, note: "Twin primes near 30" },
      ],
    },
    {
      id: "4-digit",
      label: "4-digit",
      puzzles: [
        { p: 47, q: 59, n: 2773, budget: 8, note: "Gardner's 1977 key" },
        { p: 41, q: 43, n: 1763, budget: 8, note: "Twin primes near 42" },
        { p: 59, q: 61, n: 3599, budget: 8, note: "Twin primes near 60" },
        { p: 71, q: 73, n: 5183, budget: 8, note: "Twin primes near 72" },
      ],
    },
    {
      id: "5-digit",
      label: "5-digit",
      puzzles: [
        { p: 101, q: 103, n: 10403, budget: 10, note: "Three-digit twin primes" },
        { p: 101, q: 113, n: 11413, budget: 10, note: "5-digit semiprime" },
        { p: 113, q: 127, n: 14351, budget: 10, note: "Prime gap of 14" },
        { p: 127, q: 131, n: 16637, budget: 10, note: "Mersenne prime 127" },
      ],
    },
  ];

  /**
   * Reference milestones from Martin Gardner's August 1977 article and the
   * 1994 RSA-129 factorization, used for the work-growth comparison bars.
   */
  const GARDNER_SCALE = [
    {
      id: "gardner-1977",
      label: "4 digits (2773, Gardner 1977)",
      digits: 4,
      log10Trials: Math.log10(15),
      trialsText: "15 prime trials",
      timeText: "Under a minute by hand",
    },
    {
      id: "50-digit",
      label: "50 digits",
      digits: 50,
      log10Trials: 23.2,
      trialsText: "~1.7 × 10²³ trials",
      timeText: "Hours in 1977 (3.8 hrs est.)",
    },
    {
      id: "rsa-129",
      label: "129 digits (RSA-129)",
      digits: 129,
      log10Trials: 62.3,
      trialsText: "~2 × 10⁶² trials",
      timeText: "1977 est: 40 quadrillion yrs → 1994: 8 months",
    },
    {
      id: "rsa-2048",
      label: "617 digits (modern RSA-2048)",
      digits: 617,
      log10Trials: 305.6,
      trialsText: "~10³⁰⁵ trials",
      timeText: "Unbroken by classical computers",
    },
  ];

  const FORGE_PRESETS = [
    { p: 7, q: 11, label: "7 × 11" },
    { p: 47, q: 59, label: "47 × 59 (1977)" },
    { p: 101, q: 103, label: "101 × 103" },
    { p: 991, q: 997, label: "991 × 997" },
  ];

  /** Exact primality check for safe integers. */
  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  }

  /** Smallest prime factor of an integer n >= 2 (for helpful composite feedback). */
  function smallestFactor(n) {
    if (!Number.isInteger(n) || n < 2) return null;
    if (n % 2 === 0) return 2;
    if (n % 3 === 0) return 3;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0) return i;
      if (n % (i + 2) === 0) return i + 2;
    }
    return n;
  }

  /** Return all primes <= limit using a sieve of Eratosthenes. */
  function primesUpTo(limit) {
    const max = Math.floor(limit);
    if (max < 2) return [];
    const composite = new Uint8Array(max + 1);
    const out = [];
    for (let i = 2; i <= max; i++) {
      if (!composite[i]) {
        out.push(i);
        if (i * i <= max) {
          for (let j = i * i; j <= max; j += i) composite[j] = 1;
        }
      }
    }
    return out;
  }

  /** Floor of sqrt(n). */
  function sqrtBound(n) {
    if (!Number.isFinite(n) || n < 1) return 0;
    return Math.floor(Math.sqrt(n));
  }

  /**
   * Worst-case number of prime trial divisions needed to guarantee finding
   * a factor of a composite number n: pi(floor(sqrt(n))).
   * Exact for sqrt(n) <= 1,000,000; prime-number-theorem estimate above that.
   */
  function worstCaseTrials(n) {
    if (!Number.isFinite(n) || n < 4) return 0;
    const bound = sqrtBound(n);
    if (bound <= 1000000) {
      return primesUpTo(bound).length;
    }
    return Math.round(bound / Math.log(bound));
  }

  /** Candidate primes <= floor(sqrt(n)) for the clickable prime palette. */
  function candidatePrimes(n) {
    return primesUpTo(sqrtBound(n));
  }

  /** Start a new game state. */
  function start(opts) {
    const o = opts || {};
    const tier = Math.max(0, Math.min(TIERS.length - 1, Number.isInteger(o.tier) ? o.tier : 0));
    const list = TIERS[tier].puzzles;
    const puzzleIndex = ((Number.isInteger(o.puzzleIndex) ? o.puzzleIndex : 0) % list.length + list.length) % list.length;
    const puz = list[puzzleIndex];
    const mode = o.mode === "forge" ? "forge" : "crack";
    const bound = sqrtBound(puz.n);

    return {
      mode,
      tier,
      tierId: TIERS[tier].id,
      puzzleIndex,
      n: puz.n,
      p: puz.p,
      q: puz.q,
      note: puz.note,
      sqrtBound: bound,
      worstCase: worstCaseTrials(puz.n),
      budget: puz.budget,
      probes: [],
      lowBound: 2,
      highBound: bound,
      status: "playing",
      foundFactor: null,
      forgeP: Number.isInteger(o.forgeP) ? o.forgeP : 47,
      forgeQ: Number.isInteger(o.forgeQ) ? o.forgeQ : 59,
    };
  }

  /**
   * Test a prime candidate d against state.n.
   * Pure: returns { state: nextState, probe: entry | null, error: string | null }.
   * Invalid inputs (non-integers, non-primes, duplicates) do not consume budget.
   */
  function probe(state, divisor) {
    if (!state || state.status !== "playing") {
      return { state, probe: null, error: "This lock is already finished. Start a new lock or reset." };
    }
    const d = Number(divisor);
    if (!Number.isInteger(d) || d < 2) {
      return { state, probe: null, error: "Enter a whole number 2 or larger." };
    }
    if (d >= state.n) {
      return { state, probe: null, error: `Pick a prime smaller than ${state.n}.` };
    }
    if (!isPrime(d)) {
      const f = smallestFactor(d);
      return {
        state,
        probe: null,
        error: `${d} is not prime (${f} × ${d / f}). Only primes need to be tested.`,
      };
    }
    if (state.probes.some((entry) => entry.d === d)) {
      return { state, probe: null, error: `You already tested ${d}.` };
    }

    const remainder = state.n % d;
    const quotient = Math.floor(state.n / d);
    const hit = remainder === 0;
    const pastSqrt = d > state.sqrtBound;
    let direction = "hit";
    if (!hit) {
      direction = d < state.p ? "higher" : "lower";
    }

    const entry = { d, remainder, quotient, hit, direction, pastSqrt };
    const probes = state.probes.concat([entry]);

    let lowBound = state.lowBound;
    let highBound = state.highBound;
    if (!hit) {
      if (d < state.p) lowBound = Math.max(lowBound, d + 1);
      else highBound = Math.min(highBound, d - 1);
    }

    let status = "playing";
    let foundFactor = null;
    if (hit) {
      status = "won";
      foundFactor = d;
    } else if (probes.length >= state.budget) {
      status = "lost";
    }

    const nextState = Object.assign({}, state, {
      probes,
      lowBound,
      highBound,
      status,
      foundFactor,
    });

    return { state: nextState, probe: entry, error: null };
  }

  /**
   * Forge a padlock from two primes p and q.
   * Returns { ok, error, p, q, n, digits, multiplySteps, sqrtBound, worstCaseTrials, samePrime }.
   */
  function forge(pRaw, qRaw) {
    const p = Number(pRaw);
    const q = Number(qRaw);
    if (!Number.isInteger(p) || !Number.isInteger(q) || p < 2 || q < 2) {
      return { ok: false, error: "Enter two whole numbers 2 or larger." };
    }
    if (p > 9973 || q > 9973) {
      return { ok: false, error: "Keep each prime at 9973 or below so n stays exact." };
    }
    if (!isPrime(p)) {
      const f = smallestFactor(p);
      return { ok: false, error: `${p} is not prime (${f} × ${p / f}).` };
    }
    if (!isPrime(q)) {
      const f = smallestFactor(q);
      return { ok: false, error: `${q} is not prime (${f} × ${q / f}).` };
    }

    const lo = Math.min(p, q);
    const hi = Math.max(p, q);
    const n = lo * hi;
    const digits = String(n).length;
    const bound = sqrtBound(n);
    const trials = worstCaseTrials(n);

    return {
      ok: true,
      error: null,
      p: lo,
      q: hi,
      n,
      digits,
      multiplySteps: 1,
      sqrtBound: bound,
      worstCaseTrials: trials,
      log10Trials: trials > 0 ? Math.log10(trials) : 0,
      samePrime: lo === hi,
    };
  }

  return {
    TIERS,
    GARDNER_SCALE,
    FORGE_PRESETS,
    isPrime,
    smallestFactor,
    primesUpTo,
    sqrtBound,
    worstCaseTrials,
    candidatePrimes,
    start,
    probe,
    forge,
  };
})();

if (typeof window !== "undefined") {
  window.PrimePadlockCore = PrimePadlockCore;
}

"use strict";

/*
 * Prime or Impostor? — core primality-testing logic (DOM-free).
 *
 * Inspired by Martin Gardner's August 1977 Scientific American column on RSA:
 * how Rivest, Shamir, and Adleman find 100-digit primes rapidly without
 * factoring them. Fermat's Little Theorem (a^(n-1) ≡ 1 mod n) acts as a fast
 * composite sieve, but Carmichael numbers (561, 1105, 1729, ...) fool every
 * coprime Fermat base. The strong probable-prime test (Miller–Rabin) writes
 * n - 1 = 2^s * d and inspects the squaring chain a^d, a^(2d), ..., a^(n-1)
 * mod n: any number other than ±1 whose square is 1 (mod n) proves n is
 * composite and unmasks even Carmichael impostors.
 */

const PrimeWitnessCore = (function () {
  const MAX_MISTAKES = 1;
  const BATCH_SIZE = 6;
  const PRESET_BASES = [2, 3, 5, 7];

  function gcd(a, b) {
    a = Math.abs(Math.trunc(a));
    b = Math.abs(Math.trunc(b));
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function modPow(base, exp, mod) {
    if (mod <= 1) return 0;
    let b = ((BigInt(Math.trunc(base)) % BigInt(mod)) + BigInt(mod)) % BigInt(mod);
    let e = BigInt(Math.trunc(exp));
    const m = BigInt(Math.trunc(mod));
    let result = 1n;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(result);
  }

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  }

  function factorize(n) {
    if (!Number.isInteger(n) || n < 2) return [];
    const factors = [];
    let x = n;
    while (x % 2 === 0) {
      factors.push(2);
      x /= 2;
    }
    for (let d = 3; d * d <= x; d += 2) {
      while (x % d === 0) {
        factors.push(d);
        x /= d;
      }
    }
    if (x > 1) factors.push(x);
    return factors;
  }

  function formatFactors(n) {
    const f = factorize(n);
    if (f.length <= 1) return "prime";
    return f.join(" \u00d7 ");
  }

  /**
   * Korselt's criterion: n is a Carmichael number iff n is composite,
   * square-free, and for every prime factor p of n, (p - 1) divides (n - 1).
   */
  function isCarmichael(n) {
    if (!Number.isInteger(n) || n < 3 || n % 2 === 0 || isPrime(n)) return false;
    const f = factorize(n);
    if (f.length < 3) return false;
    for (let i = 0; i < f.length; i++) {
      if (i > 0 && f[i] === f[i - 1]) return false; // not square-free
      if ((n - 1) % (f[i] - 1) !== 0) return false;
    }
    return true;
  }

  function classifyKind(n) {
    if (isPrime(n)) return "prime";
    if (isCarmichael(n)) return "carmichael";
    return "composite";
  }

  /**
   * Fermat primality test for odd n > 2 and base a (1 < a < n).
   */
  function fermatTest(n, a) {
    const g = gcd(a, n);
    const result = modPow(a, n - 1, n);
    const coprime = g === 1;
    const passes = result === 1;
    const witness = !passes;
    return {
      tool: "fermat",
      n,
      a,
      gcd: g,
      coprime,
      result,
      passes,
      witness,
      factorHint: g > 1 && g < n ? g : null,
    };
  }

  /**
   * Strong probable-prime test (Miller–Rabin) for odd n > 2 and base a (1 < a < n).
   * Writes n - 1 = 2^s * d with d odd and builds the full squaring chain
   * [a^d, a^(2d), ..., a^(n-1)] mod n so players can see any nontrivial
   * square root of 1 (mod n).
   */
  function strongTest(n, a) {
    const g = gcd(a, n);
    let d = n - 1;
    let s = 0;
    while (d % 2 === 0) {
      d /= 2;
      s++;
    }

    const chain = [];
    let x = modPow(a, d, n);
    let exp = d;
    chain.push({ step: 0, exp, value: x });
    for (let i = 1; i <= s; i++) {
      x = modPow(x, 2, n);
      exp *= 2;
      chain.push({ step: i, exp, value: x });
    }

    const fermatResult = chain[chain.length - 1].value;
    let passes = false;
    let reason = "fermat-fail";
    let nontrivialRoot = null;
    let rootStep = null;
    let factorHint = g > 1 && g < n ? g : null;

    if (chain[0].value === 1 || chain[0].value === n - 1) {
      passes = true;
      reason = "passes";
    } else {
      for (let i = 1; i <= s; i++) {
        const prev = chain[i - 1].value;
        const curr = chain[i].value;
        if (curr === 1) {
          // prev != 1 and prev != n - 1, yet prev^2 ≡ 1 (mod n)
          passes = false;
          reason = "nontrivial-sqrt";
          nontrivialRoot = prev;
          rootStep = i - 1;
          const f1 = gcd(prev - 1, n);
          if (f1 > 1 && f1 < n) factorHint = f1;
          break;
        }
        if (curr === n - 1 && i < s) {
          passes = true;
          reason = "passes";
          break;
        }
      }
      if (!passes && reason !== "nontrivial-sqrt") {
        reason = g > 1 && g < n ? "common-factor" : "fermat-fail";
      }
    }

    return {
      tool: "strong",
      n,
      a,
      gcd: g,
      coprime: g === 1,
      s,
      d,
      chain,
      fermatResult,
      passes,
      witness: !passes,
      reason,
      nontrivialRoot,
      rootStep,
      factorHint,
    };
  }

  function randomCoprimeBase(n, rng) {
    const rand = rng || Math.random;
    for (let tries = 0; tries < 64; tries++) {
      const a = 2 + Math.floor(rand() * (n - 3));
      if (gcd(a, n) === 1) return a;
    }
    for (let a = 2; a < n - 1; a++) {
      if (gcd(a, n) === 1) return a;
    }
    return 2;
  }

  // Curated batches: each has 6 odd candidates.
  // Standard batches mix genuine primes, ordinary composites (including a
  // Fermat base-2 pseudoprime like 341), and Carmichael impostors.
  const STANDARD_BATCHES = [
    [97, 91, 561, 341, 1009, 1729],
    [563, 703, 1105, 645, 1487, 2465],
    [353, 221, 1729, 1387, 1999, 2821],
    [619, 899, 561, 1147, 2027, 6601],
  ];

  // Carmichael Challenge: 3 Carmichael impostors and 3 nearby primes.
  const CARMICHAEL_BATCHES = [
    [561, 563, 1105, 1103, 1729, 1733],
    [2465, 2467, 2821, 2819, 6601, 6607],
    [561, 1009, 1729, 2465, 2819, 6607],
  ];

  function getBatchNumbers(mode, batchIndex) {
    const list = mode === "carmichael" ? CARMICHAEL_BATCHES : STANDARD_BATCHES;
    const idx = ((batchIndex % list.length) + list.length) % list.length;
    return list[idx].slice();
  }

  function makeCandidate(n) {
    return {
      n,
      kind: classifyKind(n),
      factors: factorize(n),
      verdict: null, // "prime" | "composite" | null
      correct: null, // boolean | null
      logs: [],
    };
  }

  function cloneState(state) {
    return {
      mode: state.mode,
      batchIndex: state.batchIndex,
      candidates: state.candidates.map((c) => ({
        n: c.n,
        kind: c.kind,
        factors: c.factors.slice(),
        verdict: c.verdict,
        correct: c.correct,
        logs: c.logs.slice(),
      })),
      selected: state.selected,
      mistakes: state.mistakes,
      maxMistakes: state.maxMistakes,
      solved: state.solved,
      status: state.status,
      lastMessage: state.lastMessage,
    };
  }

  function start(opts) {
    const o = opts || {};
    const mode = o.mode === "carmichael" ? "carmichael" : "standard";
    const batchIndex = Number.isInteger(o.batchIndex) ? o.batchIndex : 0;
    const nums = Array.isArray(o.numbers) && o.numbers.length === BATCH_SIZE
      ? o.numbers.slice()
      : getBatchNumbers(mode, batchIndex);

    return {
      mode,
      batchIndex,
      candidates: nums.map(makeCandidate),
      selected: 0,
      mistakes: 0,
      maxMistakes: MAX_MISTAKES,
      solved: 0,
      status: "playing",
      lastMessage: "",
    };
  }

  function select(state, index) {
    if (index < 0 || index >= state.candidates.length) return state;
    const next = cloneState(state);
    next.selected = index;
    return next;
  }

  function runTest(state, tool, a) {
    if (state.status !== "playing") return state;
    const next = cloneState(state);
    const cand = next.candidates[next.selected];
    const base = Math.max(2, Math.min(cand.n - 1, Math.trunc(a)));
    const entry = tool === "strong" ? strongTest(cand.n, base) : fermatTest(cand.n, base);

    // Replace existing log for same (tool, base) or prepend newest at top
    const existing = cand.logs.findIndex((l) => l.tool === entry.tool && l.a === entry.a);
    if (existing >= 0) cand.logs.splice(existing, 1);
    cand.logs.unshift(entry);

    if (entry.tool === "fermat") {
      if (entry.witness) {
        next.lastMessage = `Fermat witness a = ${base}: ${base}^${cand.n - 1} \u2261 ${entry.result} (mod ${cand.n}) \u2260 1 \u2014 ${cand.n} is definitely composite!`;
      } else {
        next.lastMessage = `Fermat base a = ${base}: ${base}^${cand.n - 1} \u2261 1 (mod ${cand.n}) \u2014 passes, but could still be an impostor.`;
      }
    } else {
      if (entry.reason === "nontrivial-sqrt") {
        next.lastMessage = `Strong witness a = ${base}: ${entry.nontrivialRoot}\u00b2 \u2261 1 (mod ${cand.n}) with ${entry.nontrivialRoot} \u2262 \u00b11 \u2014 impostor unmasked!`;
      } else if (entry.witness) {
        next.lastMessage = `Strong witness a = ${base}: chain ends at ${entry.fermatResult} \u2260 1 (mod ${cand.n}) \u2014 ${cand.n} is composite!`;
      } else {
        next.lastMessage = `Strong base a = ${base}: squaring chain passes for ${cand.n}.`;
      }
    }

    return next;
  }

  function classify(state, verdict) {
    if (state.status !== "playing") return state;
    if (verdict !== "prime" && verdict !== "composite") return state;
    const next = cloneState(state);
    const cand = next.candidates[next.selected];
    if (cand.verdict !== null) return state;

    const actuallyPrime = cand.kind === "prime";
    const correct = (verdict === "prime") === actuallyPrime;
    cand.verdict = verdict;
    cand.correct = correct;
    next.solved = next.candidates.filter((c) => c.verdict !== null).length;
    if (!correct) next.mistakes += 1;

    const factStr = actuallyPrime
      ? `${cand.n} is prime`
      : cand.kind === "carmichael"
        ? `${cand.n} = ${formatFactors(cand.n)} (Carmichael impostor!)`
        : `${cand.n} = ${formatFactors(cand.n)}`;

    if (correct) {
      next.lastMessage = `Correct! ${factStr}.`;
    } else {
      next.lastMessage = `Not quite \u2014 ${factStr}.`;
    }

    if (next.mistakes > next.maxMistakes) {
      next.status = "lost";
    } else if (next.solved === next.candidates.length) {
      next.status = "won";
    }

    return next;
  }

  function nextUnclassified(state) {
    const len = state.candidates.length;
    for (let offset = 1; offset <= len; offset++) {
      const idx = (state.selected + offset) % len;
      if (state.candidates[idx].verdict === null) return idx;
    }
    return state.selected;
  }

  return {
    MAX_MISTAKES,
    BATCH_SIZE,
    PRESET_BASES,
    STANDARD_BATCHES,
    CARMICHAEL_BATCHES,
    gcd,
    modPow,
    isPrime,
    factorize,
    formatFactors,
    isCarmichael,
    classifyKind,
    fermatTest,
    strongTest,
    randomCoprimeBase,
    getBatchNumbers,
    start,
    select,
    runTest,
    classify,
    nextUnclassified,
  };
})();

"use strict";

/*
 * Square and Multiply (binary modular exponentiation) — DOM-free core.
 *
 * Puzzle: Given a base M, target exponent e >= 1, and modulus n >= 2, start at
 * exponent k = 1 with value M mod n. Each move either squares the current
 * value (k -> 2k, val -> val^2 mod n) or multiplies by M (k -> k + 1,
 * val -> (val * M) mod n). Because every step reduces modulo n, intermediate
 * values never exceed n - 1 even when M^e has hundreds of digits.
 *
 * Key idea: Reading the binary expansion of e from most-significant bit to
 * least-significant bit (after the leading 1) yields the exact minimum number
 * of moves:
 *   par(e) = floor(log2(e)) + popcount(e) - 1
 * Each 0 bit is one Square; each 1 bit is a Square followed by a Multiply.
 */

const SquareMultiplyCore = (function () {
  const PUZZLES = [
    {
      id: "warmup",
      label: "Warm-up: 3⁵ mod 17",
      note: "5 in binary is 101₂ — just two squares and a multiply.",
      M: 3,
      e: 5,
      n: 17,
    },
    {
      id: "ladder-13",
      label: "Binary ladder: 3¹³ mod 35",
      note: "13 in binary is 1101₂. Watch how the value returns to 3.",
      M: 3,
      e: 13,
      n: 35,
    },
    {
      id: "gardner-enc",
      label: "Gardner's encrypt: 920¹⁷ mod 2773",
      note: "Martin Gardner's 1977 RSA column: encrypt \"IT\" (09 20) with e = 17.",
      M: 920,
      e: 17,
      n: 2773,
    },
    {
      id: "gardner-dec",
      label: "Gardner's decrypt: 948¹⁵⁷ mod 2773",
      note: "Decrypt 948 with the private key d = 157 to recover 920.",
      M: 948,
      e: 157,
      n: 2773,
    },
    {
      id: "all-ones",
      label: "All-ones sprint: 5²⁵⁵ mod 323",
      note: "255 = 11111111₂ is the busiest 8-bit exponent: square, multiply, repeat.",
      M: 5,
      e: 255,
      n: 323,
    },
  ];

  function mod(a, n) {
    const r = a % n;
    return r < 0 ? r + n : r;
  }

  function modMul(a, b, n) {
    const bn = BigInt(n);
    const ba = ((BigInt(a) % bn) + bn) % bn;
    const bb = ((BigInt(b) % bn) + bn) % bn;
    return Number((ba * bb) % bn);
  }

  function modPow(base, exp, modulus) {
    if (!Number.isInteger(exp) || exp < 0) {
      throw new RangeError("Exponent must be a non-negative integer");
    }
    if (!Number.isInteger(modulus) || modulus < 1) {
      throw new RangeError("Modulus must be a positive integer");
    }
    if (modulus === 1) return 0;
    let result = 1n;
    const bn = BigInt(modulus);
    let b = ((BigInt(base) % bn) + bn) % bn;
    let e = BigInt(exp);
    while (e > 0n) {
      if (e & 1n) result = (result * b) % bn;
      b = (b * b) % bn;
      e >>= 1n;
    }
    return Number(result);
  }

  function popcount(e) {
    let x = e;
    let count = 0;
    while (x > 0) {
      count += x & 1;
      x = Math.floor(x / 2);
    }
    return count;
  }

  function bitLength(e) {
    return e.toString(2).length;
  }

  function optimalSteps(e) {
    if (!Number.isInteger(e) || e < 1) {
      throw new RangeError("Exponent must be an integer >= 1");
    }
    return (bitLength(e) - 1) + (popcount(e) - 1);
  }

  function optimalPath(e) {
    if (!Number.isInteger(e) || e < 1) {
      throw new RangeError("Exponent must be an integer >= 1");
    }
    const bits = e.toString(2);
    const ops = [];
    for (let i = 1; i < bits.length; i++) {
      ops.push("square");
      if (bits[i] === "1") ops.push("mul");
    }
    return ops;
  }

  function budgetFor(e) {
    return optimalSteps(e) + 2;
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function randomPuzzle(rng) {
    const rand = typeof rng === "function" ? rng : Math.random;
    const moduli = [29, 37, 53, 77, 91, 119, 143, 187, 221, 299, 391, 551, 713, 899];
    const n = moduli[Math.floor(rand() * moduli.length)];
    let M = 2 + Math.floor(rand() * (n - 3));
    let tries = 0;
    while (gcd(M, n) !== 1 && tries < 50) {
      M = 2 + Math.floor(rand() * (n - 3));
      tries++;
    }
    const e = 9 + Math.floor(rand() * 180);
    return {
      id: "random",
      label: `Random: ${M}^${e} mod ${n}`,
      note: `Reach exponent ${e} (${e.toString(2)}₂) modulo ${n}.`,
      M,
      e,
      n,
    };
  }

  function start(opts) {
    const o = opts || {};
    let cfg;
    if (o.puzzleId) {
      cfg = PUZZLES.find((p) => p.id === o.puzzleId) || PUZZLES[0];
    } else if (o.M !== undefined && o.e !== undefined && o.n !== undefined) {
      cfg = o;
    } else {
      cfg = PUZZLES[0];
    }

    const n = Math.max(2, Math.floor(Number(cfg.n)));
    const e = Math.max(1, Math.floor(Number(cfg.e)));
    const M = Math.floor(Number(cfg.M));
    const initVal = mod(M, n);
    const par = optimalSteps(e);
    const budget = Number.isInteger(cfg.budget) && cfg.budget >= par ? cfg.budget : budgetFor(e);
    const target = modPow(M, e, n);
    const alreadyDone = e === 1;

    return {
      puzzleId: cfg.id || "custom",
      label: cfg.label || `${M}^${e} mod ${n}`,
      note: cfg.note || `Reach exponent ${e} (${e.toString(2)}₂) modulo ${n}.`,
      M,
      e,
      n,
      target,
      par,
      budget,
      k: 1,
      val: initVal,
      steps: 0,
      status: alreadyDone ? "win" : "playing",
      reason: alreadyDone ? "par" : null,
      history: [{ op: "start", k: 1, val: initVal }],
    };
  }

  function step(state, op) {
    if (state.status !== "playing") return state;
    if (op !== "square" && op !== "mul") {
      throw new Error(`Unknown op: ${op}`);
    }
    const nextK = op === "square" ? state.k * 2 : state.k + 1;
    const nextVal = op === "square"
      ? modMul(state.val, state.val, state.n)
      : modMul(state.val, state.M, state.n);
    const nextSteps = state.steps + 1;

    let status = "playing";
    let reason = null;
    if (nextK === state.e) {
      status = "win";
      reason = nextSteps <= state.par ? "par" : "win";
    } else if (nextK > state.e) {
      status = "lose";
      reason = "overshoot";
    } else if (nextSteps >= state.budget) {
      status = "lose";
      reason = "budget";
    }

    return {
      ...state,
      k: nextK,
      val: nextVal,
      steps: nextSteps,
      status,
      reason,
      history: state.history.concat([{ op, k: nextK, val: nextVal }]),
    };
  }

  function undo(state) {
    if (!state.history || state.history.length <= 1) return state;
    const nextHistory = state.history.slice(0, -1);
    const prev = nextHistory[nextHistory.length - 1];
    return {
      ...state,
      k: prev.k,
      val: prev.val,
      steps: nextHistory.length - 1,
      status: "playing",
      reason: null,
      history: nextHistory,
    };
  }

  return {
    PUZZLES,
    modMul,
    modPow,
    popcount,
    optimalSteps,
    optimalPath,
    budgetFor,
    randomPuzzle,
    start,
    step,
    undo,
  };
})();

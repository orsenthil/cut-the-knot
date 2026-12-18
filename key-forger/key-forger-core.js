/*
 * Forge the Secret Key — core logic (DOM-free).
 *
 * Finding the RSA private exponent d satisfying e * d ≡ 1 (mod φ(n)) via the
 * Extended Euclidean Algorithm. Starting from the two Bézout rows:
 *   Row A: φ = 0·e + 1·φ
 *   Row B: e = 1·e + 0·φ
 * each valid step subtracts q copies of the smaller-remainder row from the
 * larger-remainder row (1 <= q <= floor(r_large / r_small)). Because every
 * subtraction is a linear combination of the two rows, the Bézout invariant
 *   r = ce * e + cphi * φ
 * holds identically at every step. The moment a row reaches r = 1, its
 * e-coefficient normalized into 1..φ-1 is the unique modular inverse d, and
 * (M^e)^d mod n === M for every message M.
 */
const KeyForgerCore = (function () {
  "use strict";

  const MAX_MISTAKES = 5;

  const PUZZLES = [
    {
      id: "starter",
      name: "Starter (n = 55)",
      p: 5,
      q: 11,
      n: 55,
      phi: 40,
      e: 3,
      d: 27,
      sampleM: 19
    },
    {
      id: "medium",
      name: "Medium (n = 91)",
      p: 7,
      q: 13,
      n: 91,
      phi: 72,
      e: 5,
      d: 29,
      sampleM: 42
    },
    {
      id: "medium-plus",
      name: "Medium+ (n = 187)",
      p: 11,
      q: 17,
      n: 187,
      phi: 160,
      e: 7,
      d: 23,
      sampleM: 88
    },
    {
      id: "gardner-1977",
      name: "Gardner 1977 (n = 2773)",
      p: 47,
      q: 59,
      n: 2773,
      phi: 2668,
      e: 17,
      d: 157,
      sampleM: 920
    },
    {
      id: "challenge",
      name: "Challenge (n = 3233)",
      p: 61,
      q: 53,
      n: 3233,
      phi: 3120,
      e: 17,
      d: 2753,
      sampleM: 65
    }
  ];

  function normalizeMod(value, mod) {
    return ((value % mod) + mod) % mod;
  }

  function extGcd(a, b) {
    let oldR = Math.trunc(a);
    let r = Math.trunc(b);
    let oldS = 1;
    let s = 0;
    let oldT = 0;
    let t = 1;

    while (r !== 0) {
      const q = Math.trunc(oldR / r);
      const nextR = oldR - q * r;
      oldR = r;
      r = nextR;

      const nextS = oldS - q * s;
      oldS = s;
      s = nextS;

      const nextT = oldT - q * t;
      oldT = t;
      t = nextT;
    }

    if (oldR < 0) {
      return { g: -oldR, x: -oldS, y: -oldT };
    }
    return { g: oldR, x: oldS, y: oldT };
  }

  function modInverse(e, phi) {
    if (!Number.isInteger(phi) || phi <= 1 || !Number.isInteger(e)) {
      return null;
    }
    const { g, x } = extGcd(normalizeMod(e, phi), phi);
    if (g !== 1) return null;
    return normalizeMod(x, phi);
  }

  function modPow(base, exp, mod) {
    if (mod === 1) return 0;
    let result = 1n;
    let b = BigInt(normalizeMod(base, mod));
    let e = BigInt(exp);
    const m = BigInt(mod);
    while (e > 0n) {
      if ((e & 1n) === 1n) {
        result = (result * b) % m;
      }
      e >>= 1n;
      b = (b * b) % m;
    }
    return Number(result);
  }

  function verifyInvariant(row, e, phi) {
    return row.r === row.ce * e + row.cphi * phi;
  }

  function verifyKey(puzzle, d) {
    const M = puzzle.sampleM;
    const C = modPow(M, puzzle.e, puzzle.n);
    const decrypted = modPow(C, d, puzzle.n);
    const invOk = normalizeMod(puzzle.e * d, puzzle.phi) === 1;
    return {
      M,
      C,
      decrypted,
      invOk,
      ok: invOk && decrypted === M
    };
  }

  function cloneRow(row) {
    return { r: row.r, ce: row.ce, cphi: row.cphi };
  }

  function getLargerSmaller(state) {
    const aLarger = state.rowA.r >= state.rowB.r;
    const largerKey = aLarger ? "rowA" : "rowB";
    const smallerKey = aLarger ? "rowB" : "rowA";
    const larger = state[largerKey];
    const smaller = state[smallerKey];
    const maxQ = smaller.r > 0 ? Math.floor(larger.r / smaller.r) : 0;
    return { largerKey, smallerKey, larger, smaller, maxQ };
  }

  function start(opts) {
    const options = opts || {};
    let idx = 0;
    if (typeof options.puzzleIndex === "number" && options.puzzleIndex >= 0 && options.puzzleIndex < PUZZLES.length) {
      idx = options.puzzleIndex;
    } else if (typeof options.puzzleId === "string") {
      const found = PUZZLES.findIndex((p) => p.id === options.puzzleId);
      if (found >= 0) idx = found;
    }
    const puzzle = PUZZLES[idx];
    return {
      puzzleIndex: idx,
      puzzle: { ...puzzle },
      rowA: { r: puzzle.phi, ce: 0, cphi: 1 },
      rowB: { r: puzzle.e, ce: 1, cphi: 0 },
      history: [],
      log: [],
      steps: 0,
      mistakes: 0,
      maxMistakes: MAX_MISTAKES,
      status: "playing",
      forgedD: null,
      verification: null,
      lastMessage: `Subtract the smaller row from the larger row until a remainder hits 1.`,
      lastKind: "info"
    };
  }

  function recordMistake(state, reason) {
    const mistakes = state.mistakes + 1;
    const lost = mistakes >= state.maxMistakes;
    return {
      ...state,
      rowA: cloneRow(state.rowA),
      rowB: cloneRow(state.rowB),
      history: state.history.slice(),
      log: state.log.slice(),
      mistakes,
      status: lost ? "lost" : "playing",
      lastKind: lost ? "lose" : "error",
      lastMessage: lost
        ? `${reason} Out of strikes (${mistakes}/${state.maxMistakes}). The secret key was d = ${state.puzzle.d}.`
        : `${reason} (${mistakes}/${state.maxMistakes} strikes)`
    };
  }

  function subtractStep(state, qRaw) {
    if (state.status !== "playing") return state;
    const q = Number(qRaw);
    const { largerKey, smallerKey, larger, smaller, maxQ } = getLargerSmaller(state);

    if (!Number.isInteger(q) || q < 1) {
      return recordMistake(state, "Choose a whole number q of at least 1.");
    }
    if (q > maxQ) {
      return recordMistake(
        state,
        `×${q} is too large: ${larger.r} − ${q}·${smaller.r} = ${larger.r - q * smaller.r} goes negative (max is ×${maxQ}).`
      );
    }

    const nextLarger = {
      r: larger.r - q * smaller.r,
      ce: larger.ce - q * smaller.ce,
      cphi: larger.cphi - q * smaller.cphi
    };

    const nextRowA = largerKey === "rowA" ? nextLarger : cloneRow(state.rowA);
    const nextRowB = largerKey === "rowB" ? nextLarger : cloneRow(state.rowB);

    const history = state.history.concat([
      {
        rowA: cloneRow(state.rowA),
        rowB: cloneRow(state.rowB),
        steps: state.steps
      }
    ]);

    const logEntry = {
      step: state.steps + 1,
      from: largerKey === "rowA" ? "A" : "B",
      sub: smallerKey === "rowA" ? "A" : "B",
      q,
      r: nextLarger.r,
      ce: nextLarger.ce,
      cphi: nextLarger.cphi
    };
    const log = state.log.concat([logEntry]);
    const steps = state.steps + 1;

    if (nextLarger.r === 1) {
      const forgedD = normalizeMod(nextLarger.ce, state.puzzle.phi);
      const verification = verifyKey(state.puzzle, forgedD);
      const normalizedNote =
        nextLarger.ce < 0
          ? ` (normalized ${nextLarger.ce} + ${state.puzzle.phi} = ${forgedD})`
          : "";
      return {
        ...state,
        rowA: nextRowA,
        rowB: nextRowB,
        history,
        log,
        steps,
        status: "won",
        forgedD,
        verification,
        lastKind: "win",
        lastMessage: `Key forged in ${steps} step${steps === 1 ? "" : "s"}! d = ${forgedD}${normalizedNote}. Verified: (${verification.M}^${state.puzzle.e})^${forgedD} mod ${state.puzzle.n} = ${verification.decrypted}.`
      };
    }

    return {
      ...state,
      rowA: nextRowA,
      rowB: nextRowB,
      history,
      log,
      steps,
      lastKind: "ok",
      lastMessage: `Row ${logEntry.from} ← Row ${logEntry.from} − ${q} × Row ${logEntry.sub}: remainder is now ${nextLarger.r}.`
    };
  }

  function undo(state) {
    if (state.status !== "playing" || state.history.length === 0) return state;
    const prev = state.history[state.history.length - 1];
    return {
      ...state,
      rowA: cloneRow(prev.rowA),
      rowB: cloneRow(prev.rowB),
      steps: prev.steps,
      history: state.history.slice(0, -1),
      log: state.log.slice(0, -1),
      lastKind: "info",
      lastMessage: "Undid the last subtraction."
    };
  }

  function submitKey(state, dRaw) {
    if (state.status !== "playing") return state;
    const d = Number(dRaw);
    const { e, phi } = state.puzzle;
    if (!Number.isInteger(d) || d <= 0 || d >= phi) {
      return recordMistake(state, `Enter a whole number d between 1 and ${phi - 1}.`);
    }
    const prodMod = normalizeMod(e * d, phi);
    if (prodMod !== 1) {
      return recordMistake(
        state,
        `d = ${d} fails: ${e} · ${d} ≡ ${prodMod} (mod ${phi}), not 1.`
      );
    }
    const verification = verifyKey(state.puzzle, d);
    return {
      ...state,
      rowA: cloneRow(state.rowA),
      rowB: cloneRow(state.rowB),
      history: state.history.slice(),
      log: state.log.slice(),
      status: "won",
      forgedD: d,
      verification,
      lastKind: "win",
      lastMessage: `Secret key d = ${d} accepted! Verified: (${verification.M}^${e})^${d} mod ${state.puzzle.n} = ${verification.decrypted}.`
    };
  }

  function giveUp(state) {
    if (state.status !== "playing") return state;
    return {
      ...state,
      rowA: cloneRow(state.rowA),
      rowB: cloneRow(state.rowB),
      history: state.history.slice(),
      log: state.log.slice(),
      status: "lost",
      lastKind: "lose",
      lastMessage: `Gave up. The secret key for e = ${state.puzzle.e}, φ = ${state.puzzle.phi} is d = ${state.puzzle.d}.`
    };
  }

  function serializeState(state) {
    return {
      puzzleId: state.puzzle.id,
      n: state.puzzle.n,
      phi: state.puzzle.phi,
      e: state.puzzle.e,
      rowA: cloneRow(state.rowA),
      rowB: cloneRow(state.rowB),
      steps: state.steps,
      mistakes: state.mistakes,
      status: state.status,
      forgedD: state.forgedD
    };
  }

  return {
    PUZZLES,
    MAX_MISTAKES,
    normalizeMod,
    extGcd,
    modInverse,
    modPow,
    verifyInvariant,
    verifyKey,
    getLargerSmaller,
    start,
    subtractStep,
    undo,
    submitKey,
    giveUp,
    serializeState
  };
})();

if (typeof window !== "undefined") window.KeyForgerCore = KeyForgerCore;

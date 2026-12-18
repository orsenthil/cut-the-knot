"use strict";

/*
 * It's All Greek to Me — core logic for the worked RSA cipher from
 * Martin Gardner's August 1977 Scientific American column.
 *
 * Letters map to two digits: space = 00, A = 01, ..., Z = 26.
 * With Gardner's public modulus n = 47 * 59 = 2773, two letters form a
 * 4-digit block M in 0000..2626 < 2773, encrypted by C = M^17 mod 2773
 * and decrypted by M = C^157 mod 2773 (since 17 * 157 = 2669 = 1 mod 2668).
 * Smaller Eve-mission moduli (n = 391, n = 667) use 1-letter (2-digit)
 * blocks so every plaintext number stays strictly below n.
 *
 * This file is DOM-free and defines one global: AllGreekRsaCore.
 */
const AllGreekRsaCore = (() => {
  const GARDNER = Object.freeze({
    p: 47,
    q: 59,
    n: 2773,
    phi: 2668,
    e: 17,
    d: 157,
    blockLetters: 2,
    message: "ITS ALL GREEK TO ME",
  });

  const DECRYPT_PUZZLES = Object.freeze([
    Object.freeze({
      id: "secret-key",
      label: "Dispatch 1 (10 chars)",
      p: 47,
      q: 59,
      n: 2773,
      phi: 2668,
      e: 17,
      d: 157,
      blockLetters: 2,
      message: "SECRET KEY",
    }),
    Object.freeze({
      id: "prime-lock",
      label: "Dispatch 2 (10 chars)",
      p: 47,
      q: 59,
      n: 2773,
      phi: 2668,
      e: 17,
      d: 157,
      blockLetters: 2,
      message: "PRIME LOCK",
    }),
    Object.freeze({
      id: "open-sesame",
      label: "Dispatch 3 (11 chars)",
      p: 47,
      q: 59,
      n: 2773,
      phi: 2668,
      e: 17,
      d: 157,
      blockLetters: 2,
      message: "OPEN SESAME",
    }),
  ]);

  const CRACK_PUZZLES = Object.freeze([
    Object.freeze({
      id: "eve-391",
      label: "Key 1: n = 391, e = 3",
      p: 17,
      q: 23,
      n: 391,
      phi: 352,
      e: 3,
      d: 235,
      blockLetters: 1,
      message: "PRIME",
    }),
    Object.freeze({
      id: "eve-667",
      label: "Key 2: n = 667, e = 5",
      p: 23,
      q: 29,
      n: 667,
      phi: 616,
      e: 5,
      d: 493,
      blockLetters: 1,
      message: "EULER",
    }),
    Object.freeze({
      id: "eve-2773",
      label: "Key 3: n = 2773, e = 17",
      p: 47,
      q: 59,
      n: 2773,
      phi: 2668,
      e: 17,
      d: 157,
      blockLetters: 2,
      message: "RSA WORKS",
    }),
  ]);

  const MAX_MESSAGE_LEN = 24;
  const MAX_TRIES = 3;

  /** Keep only uppercase A-Z and spaces, capped to MAX_MESSAGE_LEN. */
  function sanitizeText(str) {
    return String(str || "")
      .toUpperCase()
      .replace(/[^A-Z ]+/g, "")
      .slice(0, MAX_MESSAGE_LEN);
  }

  /** Normalize a user's decoded-phrase guess for comparison. */
  function normalizeAnswer(str) {
    return sanitizeText(str).trim().replace(/\s+/g, " ");
  }

  function charToCode(ch) {
    if (ch === " ") return 0;
    const code = ch.charCodeAt(0) - 64;
    return code >= 1 && code <= 26 ? code : 0;
  }

  function codeToChar(code) {
    if (code === 0) return " ";
    if (code >= 1 && code <= 26) return String.fromCharCode(64 + code);
    return "?";
  }

  /**
   * Encode text into integer blocks using Gardner's 2-digit alphabet
   * (space = 00, A = 01, ..., Z = 26). For 2-letter blocks, odd lengths
   * are padded with a trailing space (00).
   */
  function encodeText(str, blockLetters = 2) {
    const clean = sanitizeText(str);
    if (!clean.length) return [];
    const blocks = [];
    if (blockLetters === 1) {
      for (let i = 0; i < clean.length; i++) {
        blocks.push(charToCode(clean[i]));
      }
      return blocks;
    }
    const padded = clean.length % 2 === 1 ? clean + " " : clean;
    for (let i = 0; i < padded.length; i += 2) {
      blocks.push(charToCode(padded[i]) * 100 + charToCode(padded[i + 1]));
    }
    return blocks;
  }

  /** Decode integer blocks back to uppercase text (trimming trailing padding spaces). */
  function decodeBlocks(blocks, blockLetters = 2) {
    let out = "";
    for (let i = 0; i < blocks.length; i++) {
      const m = blocks[i];
      if (blockLetters === 1) {
        out += codeToChar(m);
      } else {
        const hi = Math.floor(m / 100);
        const lo = m % 100;
        out += codeToChar(hi) + codeToChar(lo);
      }
    }
    return out.replace(/\s+$/, "");
  }

  /** Return the exact raw characters represented by one block (including trailing space). */
  function blockChars(m, blockLetters = 2) {
    if (blockLetters === 1) return codeToChar(m);
    return codeToChar(Math.floor(m / 100)) + codeToChar(m % 100);
  }

  /** Zero-pad an integer block to `digits` decimal places (4 for 2-letter, 2 for 1-letter). */
  function formatBlock(num, digits = 4) {
    return String(num).padStart(digits, "0");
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

  /** Fast modular exponentiation (base^exp mod mod) using BigInt to avoid overflow. */
  function modPow(base, exp, mod) {
    if (mod === 1) return 0;
    let b = ((BigInt(base) % BigInt(mod)) + BigInt(mod)) % BigInt(mod);
    let e = BigInt(exp);
    const m = BigInt(mod);
    let res = 1n;
    while (e > 0n) {
      if (e & 1n) res = (res * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(res);
  }

  /** Modular multiplicative inverse d of e modulo phi via extended Euclidean algorithm. */
  function modInverse(e, phi) {
    if (phi <= 0) return null;
    let t = 0;
    let newT = 1;
    let r = phi;
    let newR = ((e % phi) + phi) % phi;
    while (newR !== 0) {
      const q = Math.floor(r / newR);
      [t, newT] = [newT, t - q * newT];
      [r, newR] = [newR, r - q * newR];
    }
    if (r !== 1) return null;
    return t < 0 ? t + phi : t;
  }

  function isPrime(k) {
    if (!Number.isInteger(k) || k < 2) return false;
    if (k === 2 || k === 3) return true;
    if (k % 2 === 0 || k % 3 === 0) return false;
    for (let i = 5; i * i <= k; i += 6) {
      if (k % i === 0 || k % (i + 2) === 0) return false;
    }
    return true;
  }

  function encryptBlocks(blocks, e, n) {
    return blocks.map((m) => modPow(m, e, n));
  }

  function decryptBlocks(blocks, d, n) {
    return blocks.map((c) => modPow(c, d, n));
  }

  /** Validate a factor guess (p, q) for modulus n and public exponent e. */
  function checkFactorGuess(n, e, pGuess, qGuess) {
    const p = Number(pGuess);
    const q = Number(qGuess);
    if (!Number.isInteger(p) || !Number.isInteger(q) || p < 2 || q < 2) {
      return { ok: false, reason: "Enter two whole numbers greater than 1." };
    }
    if (p * q !== n) {
      return { ok: false, reason: `${p} × ${q} = ${p * q}, not ${n}.` };
    }
    if (!isPrime(p) || !isPrime(q)) {
      return { ok: false, reason: "Both factors must be prime numbers." };
    }
    const phi = (p - 1) * (q - 1);
    const d = modInverse(e, phi);
    if (d === null) {
      return { ok: false, reason: `e = ${e} has no inverse mod ${phi}.` };
    }
    const lo = Math.min(p, q);
    const hi = Math.max(p, q);
    return { ok: true, p: lo, q: hi, phi, d };
  }

  /** Return the active key/puzzle descriptor for a given mission and puzzle index. */
  function getMissionConfig(mission, puzzleIndex = 0) {
    if (mission === "decrypt") {
      const idx = Math.max(0, Math.min(DECRYPT_PUZZLES.length - 1, puzzleIndex | 0));
      return DECRYPT_PUZZLES[idx];
    }
    if (mission === "crack") {
      const idx = Math.max(0, Math.min(CRACK_PUZZLES.length - 1, puzzleIndex | 0));
      return CRACK_PUZZLES[idx];
    }
    return GARDNER;
  }

  /** Build a fresh plain-data game state. */
  function start(opts = {}) {
    const mission =
      opts.mission === "decrypt" || opts.mission === "crack" ? opts.mission : "encrypt";
    const puzzleIndex = Number.isInteger(opts.puzzleIndex) ? opts.puzzleIndex : 0;
    const cfg = getMissionConfig(mission, puzzleIndex);
    const message =
      mission === "encrypt" && typeof opts.message === "string"
        ? sanitizeText(opts.message) || GARDNER.message
        : cfg.message;
    const plainBlocks = encodeText(message, cfg.blockLetters);
    const cipherBlocks = encryptBlocks(plainBlocks, cfg.e, cfg.n);

    return {
      mission,
      puzzleIndex: mission === "encrypt" ? 0 : puzzleIndex,
      n: cfg.n,
      e: cfg.e,
      blockLetters: cfg.blockLetters,
      message,
      plainBlocks,
      cipherBlocks,
      locked: plainBlocks.map(() => false),
      verified: false,
      unlocked: cipherBlocks.map(() => false),
      cracked: false,
      foundP: null,
      foundQ: null,
      foundPhi: null,
      foundD: null,
      triesLeft: MAX_TRIES,
      lastBlock: null,
      outcome: null,
    };
  }

  /** Mission 1: lock one plaintext block. */
  function lockBlock(state, index) {
    if (state.mission !== "encrypt" || state.outcome === "win") return state;
    if (index < 0 || index >= state.locked.length) return state;
    const locked = state.locked.slice();
    locked[index] = true;
    return { ...state, locked, lastBlock: index };
  }

  /** Mission 1: lock all plaintext blocks at once. */
  function lockAll(state) {
    if (state.mission !== "encrypt" || state.outcome === "win") return state;
    return {
      ...state,
      locked: state.locked.map(() => true),
      lastBlock: state.locked.length ? state.locked.length - 1 : null,
    };
  }

  /** Mission 1: verify round-trip decryption with d = 157 and finish transmission. */
  function verifyEncrypt(state) {
    if (state.mission !== "encrypt") return state;
    if (!state.locked.length || !state.locked.every(Boolean)) return state;
    const restored = decryptBlocks(state.cipherBlocks, GARDNER.d, GARDNER.n);
    const match =
      restored.length === state.plainBlocks.length &&
      restored.every((v, i) => v === state.plainBlocks[i]);
    return {
      ...state,
      verified: match,
      outcome: match ? "win" : "lose",
    };
  }

  /** Mission 2 / Mission 3 (after factoring): unlock one ciphertext block. */
  function unlockBlock(state, index) {
    if (state.mission === "encrypt" || state.outcome) return state;
    if (state.mission === "crack" && !state.cracked) return state;
    if (index < 0 || index >= state.unlocked.length) return state;
    const unlocked = state.unlocked.slice();
    unlocked[index] = true;
    return { ...state, unlocked, lastBlock: index };
  }

  /** Mission 2 / Mission 3 (after factoring): unlock all ciphertext blocks. */
  function unlockAll(state) {
    if (state.mission === "encrypt" || state.outcome) return state;
    if (state.mission === "crack" && !state.cracked) return state;
    return {
      ...state,
      unlocked: state.unlocked.map(() => true),
      lastBlock: state.unlocked.length ? state.unlocked.length - 1 : null,
    };
  }

  /** Mission 3: submit a factor pair (p, q) for n. */
  function submitFactors(state, pGuess, qGuess) {
    if (state.mission !== "crack" || state.cracked || state.outcome) {
      return { state, ok: false, reason: "" };
    }
    const check = checkFactorGuess(state.n, state.e, pGuess, qGuess);
    if (check.ok) {
      return {
        state: {
          ...state,
          cracked: true,
          foundP: check.p,
          foundQ: check.q,
          foundPhi: check.phi,
          foundD: check.d,
        },
        ok: true,
        reason: "",
      };
    }
    const triesLeft = Math.max(0, state.triesLeft - 1);
    return {
      state: {
        ...state,
        triesLeft,
        outcome: triesLeft === 0 ? "lose" : null,
      },
      ok: false,
      reason: check.reason,
    };
  }

  /** Mission 2 / Mission 3: submit the decoded plaintext phrase. */
  function submitAnswer(state, guess) {
    if (state.mission === "encrypt" || state.outcome) {
      return { state, ok: false };
    }
    if (state.mission === "crack" && !state.cracked) {
      return { state, ok: false };
    }
    const cleanGuess = normalizeAnswer(guess);
    const target = normalizeAnswer(state.message);
    if (cleanGuess && cleanGuess === target) {
      return {
        state: {
          ...state,
          unlocked: state.unlocked.map(() => true),
          outcome: "win",
        },
        ok: true,
      };
    }
    const triesLeft = Math.max(0, state.triesLeft - 1);
    return {
      state: {
        ...state,
        triesLeft,
        outcome: triesLeft === 0 ? "lose" : null,
      },
      ok: false,
    };
  }

  return Object.freeze({
    GARDNER,
    DECRYPT_PUZZLES,
    CRACK_PUZZLES,
    MAX_MESSAGE_LEN,
    MAX_TRIES,
    sanitizeText,
    normalizeAnswer,
    charToCode,
    codeToChar,
    encodeText,
    decodeBlocks,
    blockChars,
    formatBlock,
    gcd,
    modPow,
    modInverse,
    isPrime,
    encryptBlocks,
    decryptBlocks,
    checkFactorGuess,
    getMissionConfig,
    start,
    lockBlock,
    lockAll,
    verifyEncrypt,
    unlockBlock,
    unlockAll,
    submitFactors,
    submitAnswer,
  });
})();

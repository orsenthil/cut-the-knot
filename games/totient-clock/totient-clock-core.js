/*
 * The Hidden Clock — core logic (DOM-free).
 *
 * Explores Euler's totient φ(n) = (p - 1)(q - 1) and Euler's theorem
 * a^φ(n) ≡ 1 (mod n) on composite clocks n = p × q.
 *
 * Only the φ(n) numbers coprime to n ("live spokes") form a multiplicative
 * group under mod n. Raising every live spoke x to a lock exponent e
 * produces a reversible permutation (zero collisions) if and only if
 * gcd(e, φ(n)) = 1.
 */
"use strict";

const TotientClockCore = (() => {
  const MAX_STRIKES = 3;

  const PRESETS = Object.freeze([
    Object.freeze({ p: 3, q: 5, n: 15, phi: 8 }),
    Object.freeze({ p: 3, q: 7, n: 21, phi: 12 }),
    Object.freeze({ p: 3, q: 11, n: 33, phi: 20 }),
    Object.freeze({ p: 5, q: 7, n: 35, phi: 24 }),
    Object.freeze({ p: 5, q: 11, n: 55, phi: 40 })
  ]);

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
    if (mod === 1) return 0;
    let result = 1;
    let b = ((base % mod) + mod) % mod;
    let e = Math.trunc(exp);
    while (e > 0) {
      if (e & 1) result = (result * b) % mod;
      b = (b * b) % mod;
      e = Math.floor(e / 2);
    }
    return result;
  }

  function totient(p, q) {
    return (p - 1) * (q - 1);
  }

  function units(n) {
    const out = [];
    for (let a = 1; a < n; a++) {
      if (gcd(a, n) === 1) out.push(a);
    }
    return out;
  }

  function deadSpokes(n) {
    const out = [];
    for (let a = 0; a < n; a++) {
      if (gcd(a, n) !== 1) out.push(a);
    }
    return out;
  }

  function orbit(a, n) {
    const start = ((a % n) + n) % n;
    if (start === 0 || gcd(start, n) !== 1) return [];
    const seq = [];
    let cur = start;
    for (let step = 0; step < n; step++) {
      seq.push(cur);
      if (cur === 1) break;
      cur = (cur * start) % n;
    }
    return seq;
  }

  function mapPowers(n, e) {
    const live = units(n);
    const pairs = [];
    const buckets = new Map();
    for (let i = 0; i < live.length; i++) {
      const from = live[i];
      const to = modPow(from, e, n);
      pairs.push({ from, to });
      if (!buckets.has(to)) buckets.set(to, []);
      buckets.get(to).push(from);
    }
    const collisions = [];
    const collisionSources = [];
    for (const [target, sources] of buckets.entries()) {
      if (sources.length > 1) {
        collisions.push({ target, sources: sources.slice() });
        for (let i = 0; i < sources.length; i++) {
          collisionSources.push(sources[i]);
        }
      }
    }
    collisionSources.sort((a, b) => a - b);
    return {
      n,
      e,
      pairs,
      collisions,
      collisionSources,
      bijection: collisions.length === 0
    };
  }

  function candidateExponents(phi) {
    const out = [];
    for (let e = 2; e < phi; e++) out.push(e);
    return out;
  }

  function resolvePreset(opts) {
    if (opts && typeof opts.presetIndex === "number") {
      const idx = Math.max(0, Math.min(PRESETS.length - 1, Math.trunc(opts.presetIndex)));
      return { idx, preset: PRESETS[idx] };
    }
    if (opts && typeof opts.n === "number") {
      const idx = PRESETS.findIndex((pr) => pr.n === opts.n);
      if (idx >= 0) return { idx, preset: PRESETS[idx] };
    }
    return { idx: 0, preset: PRESETS[0] };
  }

  function start(opts) {
    const { idx, preset } = resolvePreset(opts);
    const mode = opts && opts.mode === "orbit" ? "orbit" : "lock";
    const live = units(preset.n);
    const defaultSpoke = live.find((x) => x > 1) || 1;
    return {
      presetIndex: idx,
      p: preset.p,
      q: preset.q,
      n: preset.n,
      phi: preset.phi,
      mode,
      phiSolved: false,
      phiGuess: null,
      strikes: 0,
      maxStrikes: MAX_STRIKES,
      tried: [],
      lastE: null,
      selectedSpoke: defaultSpoke,
      outcome: null
    };
  }

  function checkPhi(state, guess) {
    const val = Number(guess);
    const correct = Number.isInteger(val) && val === state.phi;
    const nextState = Object.assign({}, state, {
      phiGuess: Number.isFinite(val) ? val : null,
      phiSolved: state.phiSolved || correct
    });
    return { state: nextState, correct };
  }

  function tryExponent(state, e) {
    const exp = Math.trunc(Number(e));
    if (!Number.isInteger(exp) || exp < 2 || exp >= state.phi) {
      return { state, valid: false, safe: false, mapping: null, outcome: state.outcome, alreadyTried: false };
    }
    if (state.outcome !== null) {
      return {
        state,
        valid: false,
        safe: state.outcome === "win",
        mapping: mapPowers(state.n, exp),
        outcome: state.outcome,
        alreadyTried: state.tried.includes(exp),
        alreadyOver: true
      };
    }

    const mapping = mapPowers(state.n, exp);
    const safe = gcd(exp, state.phi) === 1;
    const alreadyTried = state.tried.includes(exp);
    const tried = alreadyTried ? state.tried.slice() : state.tried.concat(exp);

    let strikes = state.strikes;
    let outcome = null;

    if (safe) {
      outcome = "win";
    } else {
      if (!alreadyTried) strikes += 1;
      if (strikes >= state.maxStrikes) outcome = "lose";
    }

    const nextState = Object.assign({}, state, {
      strikes,
      tried,
      lastE: exp,
      outcome
    });

    return {
      state: nextState,
      valid: true,
      safe,
      mapping,
      outcome,
      alreadyTried
    };
  }

  function selectSpoke(state, a) {
    const spoke = ((Math.trunc(Number(a)) % state.n) + state.n) % state.n;
    if (gcd(spoke, state.n) !== 1) {
      return { state, valid: false, orbit: [] };
    }
    const nextState = Object.assign({}, state, { selectedSpoke: spoke });
    return { state: nextState, valid: true, orbit: orbit(spoke, state.n) };
  }

  return Object.freeze({
    MAX_STRIKES,
    PRESETS,
    gcd,
    modPow,
    totient,
    units,
    deadSpokes,
    orbit,
    mapPowers,
    candidateExponents,
    start,
    checkPhi,
    tryExponent,
    selectSpoke
  });
})();

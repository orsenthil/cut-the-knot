"use strict";

/*
 * Black Hole, from Alexander Bogomolny's applet BlackHole.
 *
 * Take a number, raise each of its digits (in the chosen base) to a chosen
 * power, add the results, and repeat with the new number. The applet ran
 * the iteration until a value repeated itself (at most MaxIter = 150 steps)
 * and laid the terms out in columns, with the full list in a pop-up frame
 * and a "Cut short ..." line when the list filled the iteration budget.
 *
 * The core follows RunIterations/Func: a hash set of the base-b strings
 * already seen, the repeated term appended one last time, and the same
 * digit editing as IntegerString.Update (right half of a digit up, left
 * half down; with "Autonomous digits" off the edit carries or borrows into
 * the digits on its left, including the base-two quirk where stepping up
 * from 0 borrows). One deliberate difference: powers and the starting
 * value are exact BigInts, so the stated sum-of-powers rule still holds
 * at base 36, power 10, where a 32-bit cast of digit^power would saturate.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, BlackHoleCore, so the page loads it
 * with a plain <script> and porting/check-black-hole.mjs loads it in Node.
 * The position is plain data (digitValues most significant first).
 */
const BlackHoleCore = (() => {
  const GLYPHS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const BASE = { min: 2, max: 36, def: 10 };
  const LENGTH = { min: 1, max: 19, def: 5 }; // page asks 30; the panel caps at 19
  const POWER = { min: 2, max: 10, def: 3 }; // page sets MaxPower 10
  const MAX_ITER = 150;

  function intIn(x, min, max, def) {
    const n = Math.round(Number(x));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
  }

  function digitValue(ch, base) {
    const v = GLYPHS.indexOf(String(ch).toUpperCase());
    return v >= 0 && v < base ? v : 0; // an invalid glyph counts as 0
  }

  /** BaseSys.ConvertNum: n written in base, no leading zeros. */
  function convert(n, base) {
    let x = BigInt(n);
    const b = BigInt(base);
    if (x === 0n) return "0";
    let s = "";
    while (x > 0n) {
      s = GLYPHS[Number(x % b)] + s;
      x /= b;
    }
    return s;
  }

  /** A value written as text, parsed as digit values (most significant first). */
  function parseDigits(text, base) {
    const ds = [...String(text).toUpperCase()].map((ch) => digitValue(ch, base));
    while (ds.length > 1 && ds[0] === 0) ds.shift();
    return ds.length ? ds : [0];
  }

  /** SetNumOfDigits: a leading digit 1..base-1, the rest 0..base-1. */
  function randomDigits(base, count, rng) {
    const rand = typeof rng === "function" ? rng : Math.random;
    const ds = [Math.min(base - 1, 1 + Math.floor(rand() * (base - 1)))];
    for (let i = 1; i < count; i++) ds.push(Math.min(base - 1, Math.floor(rand() * base)));
    return ds;
  }

  function start(options = {}) {
    const base = intIn(options.base ?? BASE.def, BASE.min, BASE.max, BASE.def);
    const power = intIn(options.power ?? POWER.def, POWER.min, POWER.max, POWER.def);
    let digitValues;
    if (Array.isArray(options.digitValues)) {
      digitValues = options.digitValues.map((d) => intIn(d, 0, base - 1, 0));
      if (!digitValues.length) digitValues = [0];
    } else if (options.value !== undefined) {
      digitValues = parseDigits(options.value, base);
    } else {
      const count = intIn(options.digits ?? LENGTH.def, LENGTH.min, LENGTH.max, LENGTH.def);
      digitValues = randomDigits(base, count, options.rng);
    }
    return {
      base,
      digits: digitValues.length,
      power,
      autonomous: !!options.autonomous,
      digitValues,
      maxIter: intIn(options.maxIter ?? MAX_ITER, 0, 100000, MAX_ITER),
      explored: !!options.explored,
    };
  }

  /**
   * ProcessNumberChange: a new base or a new digit count makes a fresh
   * number; a new power keeps the digits and only changes the rule.
   */
  function withOptions(state, options = {}) {
    const base = intIn(options.base ?? state.base, BASE.min, BASE.max, BASE.def);
    const digits = intIn(options.digits ?? state.digits, LENGTH.min, LENGTH.max, LENGTH.def);
    const power = intIn(options.power ?? state.power, POWER.min, POWER.max, POWER.def);
    const renew = options.newNumber === true || base !== state.base || digits !== state.digits;
    return {
      ...state,
      base,
      digits,
      power,
      digitValues: renew ? randomDigits(base, digits, options.rng) : state.digitValues.slice(),
      autonomous: options.autonomous === undefined ? state.autonomous : !!options.autonomous,
      maxIter: options.maxIter === undefined ? state.maxIter
        : intIn(options.maxIter, 0, 100000, MAX_ITER),
      explored: true,
    };
  }

  /** The starting digits with leading zeros kept, as drawn. */
  const format = (state) => state.digitValues.map((d) => GLYPHS[d]).join("");

  /** IntegerString.GetLong: the digit values read in the current base. */
  function value(state) {
    let n = 0n;
    for (const d of state.digitValues) n = n * BigInt(state.base) + BigInt(d);
    return n;
  }

  /**
   * IntegerString.Update for one position: index 0 is the leftmost digit.
   * The clicked digit wraps by one; when digits are linked the carry or
   * borrow decides its direction from the OLD digit (base-1 steps up into
   * the digit on the left, 0 steps down), exactly as the bytecode does.
   */
  function editDigit(state, index, direction) {
    if (!Number.isInteger(index) || index < 0 || index >= state.digitValues.length) return state;
    const base = state.base;
    const ds = state.digitValues.slice();
    const old = ds[index];
    const next = (old + (direction >= 0 ? 1 : -1) + base) % base;
    ds[index] = next;
    if (!state.autonomous && (next === 0 || next === base - 1)) {
      const step = old === base - 1 ? 1 : old === 0 ? -1 : 0;
      for (let i = index - 1; step !== 0 && i >= 0; i--) {
        let v = ds[i] + step;
        if (v === base) v = 0;
        else if (v === -1) v = base - 1;
        ds[i] = v;
        if (v !== (step === 1 ? 0 : base - 1)) break;
      }
    }
    return { ...state, digitValues: ds, explored: true };
  }

  /** Func: sum of the p-th powers of the base-b digits of n, exactly. */
  function nextValue(n, base, power) {
    let x = BigInt(n);
    const b = BigInt(base);
    const p = BigInt(power);
    let sum = 0n;
    while (x > 0n) {
      sum += (x % b) ** p;
      x /= b;
    }
    return sum;
  }

  /**
   * RunIterations: the starting term, then Func applied again and again.
   * The first term that has been seen before is appended once more and the
   * run stops; at most maxIter new terms are produced. `cutShort` keeps
   * the listbox condition (terms >= maxIter - 1), so a repeat found on the
   * very last steps still carries the flag even though `found` is true.
   */
  function sequence(state, maxIterOption) {
    const maxIter = intIn(maxIterOption ?? state.maxIter ?? MAX_ITER, 0, 100000, MAX_ITER);
    let n = value(state);
    const terms = [convert(n, state.base)];
    const seen = new Map([[terms[0], 0]]);
    let found = false;
    let iter = 0;
    while (!found && iter < maxIter) {
      n = nextValue(n, state.base, state.power);
      const text = convert(n, state.base);
      terms.push(text);
      if (seen.has(text)) found = true;
      else seen.set(text, terms.length - 1);
      iter++;
    }
    const cycleStart = found ? seen.get(terms[terms.length - 1]) : -1;
    const cycle = found ? terms.slice(cycleStart, terms.length - 1) : [];
    return {
      terms,
      found,
      cutShort: terms.length >= maxIter - 1,
      cycle,
      cycleStart,
      fixedPoint: cycle.length === 1 ? cycle[0] : null,
      iterations: terms.length - 1,
    };
  }

  /** A demo: exploring it finishes the play, nobody wins. */
  const result = (state) => (state.explored ? "done" : null);

  return {
    GLYPHS, BASE, LENGTH, POWER, MAX_ITER, intIn, digitValue, convert,
    parseDigits, randomDigits, start, withOptions, format, value, editDigit,
    nextValue, sequence, result,
  };
})();

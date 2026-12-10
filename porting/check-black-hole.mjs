#!/usr/bin/env node
"use strict";

/*
 * Logic test for black-hole/black-hole-core.js.
 *
 *   node porting/check-black-hole.mjs
 *
 * 1. The core against a second transcription: RunIterations/Func rewritten
 *    from the digit strings (hash of seen terms, repeated term appended,
 *    at most maxIter steps), and IntegerString.Update rewritten in its
 *    internal least-significant-first order. Both are compared with the
 *    core over every base 2..36 and power 2..10: one Func step from every
 *    starting value below base^2, full 150-step sequences from boundary
 *    values, the all-largest-digit string of every length 1..19 and seeded
 *    strings (every start below base^2 in full for powers 2 and 3, and
 *    0..999 in base 10 for every power), plus every digit array of length
 *    1-2 (length 3 for bases up to 8) for digit editing. Full sequences at
 *    the largest bases and powers run to the 150-step cap, so the one-step
 *    sweep is what covers those parameter corners exhaustively.
 * 2. The page's claims, exhaustively in base 10. For powers 2 and 3 a
 *    bound on the number of digits (checked for all lengths up to 60)
 *    shows every larger number eventually drops below 10000, so checking
 *    0..9999 settles the fate of every whole number.
 * 3. Edge cases: defaults, clamping, regeneration, the iteration budget.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("black-hole/black-hole-core.js", "BlackHoleCore");
const GLYPHS = C.GLYPHS;

/* ------------------------------------------- second transcription: Func */

function refConvert(n, base) {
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

function refNext(text, base, power) {
  let sum = 0n;
  for (const ch of text) sum += BigInt(GLYPHS.indexOf(ch)) ** BigInt(power);
  return refConvert(sum, base);
}

function refSequence(startText, base, power, maxIter) {
  const hash = new Map();
  const vec = [];
  let text = startText;
  vec.push(text);
  hash.set(text, "0");
  let found = false;
  for (let iter = 0; iter < maxIter && !found; iter++) {
    text = refNext(text, base, power);
    vec.push(text);
    if (hash.has(text)) found = true;
    else hash.set(text, "0");
  }
  return { terms: vec, found, cutShort: vec.length >= maxIter - 1 };
}

/* --------------------------- second transcription: IntegerString.Update */

function refEditDigit(digitsMSD, base, index, direction, autonomous) {
  const lsd = digitsMSD.slice().reverse(); // the applet's internal order
  const idx = lsd.length - 1 - index;
  const old = lsd[idx];
  const next = (old + (direction >= 0 ? 1 : -1) + base) % base;
  lsd[idx] = next;
  if (!autonomous && (next === 0 || next === base - 1) && idx < lsd.length - 1) {
    if (old === base - 1) {
      for (let j = idx + 1; j < lsd.length; j++) {
        const v = lsd[j] + 1;
        if (v === base) { lsd[j] = 0; } else { lsd[j] = v; break; }
      }
    } else if (old === 0) {
      for (let j = idx + 1; j < lsd.length; j++) {
        if (lsd[j] === 0) { lsd[j] = base - 1; } else { lsd[j] = lsd[j] - 1; break; }
      }
    }
  }
  return lsd.reverse();
}

const values = (ds) => ds.map((d) => GLYPHS[d]).join("");
const cycleKey = (cycle) => {
  if (!cycle.length) return "";
  let m = 0;
  for (let i = 1; i < cycle.length; i++) if (Number(cycle[i]) < Number(cycle[m])) m = i;
  return cycle.slice(m).concat(cycle.slice(0, m)).join(",");
};
const fateKey = (n, p) => {
  const seq = C.sequence(C.start({ value: String(n), base: 10, power: p }));
  return cycleKey(seq.cycle);
};

/* ---------------------------------------------------------------- defaults */

{
  const s = C.start({ rng: rng(7) });
  equal("defaults are base 10, 5 digits, power 3, linked digits, 150 steps",
    [s.base, s.digits, s.power, s.autonomous, s.maxIter],
    [10, 5, 3, false, 150]);
  check("default digits are a 5-digit string with nonzero lead",
    s.digitValues.length === 5 && s.digitValues[0] >= 1 && s.digitValues.every((d) => d >= 0 && d < 10));
  check("a fresh start is not finished", C.result(s) === null);

  const clamped = C.start({ base: 99, digits: 99, power: 99, rng: () => 0 });
  equal("options clamp to base 36, 19 digits, power 10",
    [clamped.base, clamped.digits, clamped.power], [36, 19, 10]);
  const low = C.start({ base: 1, digits: 0, power: 1, rng: () => 0 });
  equal("options clamp to base 2, 1 digit, power 2",
    [low.base, low.digits, low.power], [2, 1, 2]);

  const zero = () => 0;
  equal("random digits with rng 0 are 100...0",
    C.randomDigits(10, 5, zero), [1, 0, 0, 0, 0]);
  equal("random digits with rng just under 1 are all the top digit",
    C.randomDigits(10, 4, () => 0.999999), [9, 9, 9, 9]);

  const kept = C.withOptions(s, { power: 2 });
  equal("changing only the power keeps the digits", kept.digitValues, s.digitValues);
  equal("changing the power to 2", kept.power, 2);
  check("changing an option finishes the exploration", C.result(kept) === "done");

  const rebased = C.withOptions(s, { base: 2, rng: zero });
  equal("changing base makes a fresh number in the new base",
    [rebased.base, rebased.digitValues.length, rebased.digitValues[0]], [2, 5, 1]);
  const resized = C.withOptions(s, { digits: 3, rng: zero });
  equal("changing the digit count makes a fresh 3-digit number",
    resized.digitValues, [1, 0, 0]);
  const renewed = C.withOptions(s, { newNumber: true, rng: () => 0.5 });
  equal("New number with rng 1/2 is 55555 in base 10", renewed.digitValues, [5, 5, 5, 5, 5]);
}

/* -------------------------------------------------------- the worked examples */

{
  check("1127 squared digits give 1+1+4+49 = 55", C.nextValue(1127n, 10, 2) === 55n);
  check("55 squared digits give 50", C.nextValue(55n, 10, 2) === 50n);
  const seq = C.sequence(C.start({ value: "1127", base: 10, power: 2 }));
  equal("the 1127 square sequence", seq.terms,
    ["1127", "55", "50", "25", "29", "85", "89", "145", "42", "20", "4", "16", "37", "58", "89"]);
  check("the 1127 sequence finds its repeat", seq.found === true);
  equal("its cycle is the eight numbers 89..58", seq.cycle,
    ["89", "145", "42", "20", "4", "16", "37", "58"]);

  equal("136 cubed digits give 244", refNext("136", 10, 3), "244");
  equal("244 cubed digits give 136", refNext("244", 10, 3), "136");
  equal("160 -> 217 -> 352 -> 160 under cubing",
    [refNext("160", 10, 3), refNext("217", 10, 3), refNext("352", 10, 3)],
    ["217", "352", "160"]);
  equal("55 -> 250 -> 133 -> 55 under cubing",
    [refNext("55", 10, 3), refNext("250", 10, 3), refNext("133", 10, 3)],
    ["250", "133", "55"]);
  equal("919 -> 1459 -> 919 under cubing",
    [refNext("919", 10, 3), refNext("1459", 10, 3)], ["1459", "919"]);

  const fixed = C.sequence(C.start({ value: "153", base: 10, power: 3 }));
  equal("153 is a fixed point of cubing", fixed.terms, ["153", "153"]);
  equal("its fixed point is reported", fixed.fixedPoint, "153");
}

/* -------------------------------------------- second transcription, whole space */

{
  let mismatches = 0;
  let compared = 0;
  let firstBad = "";
  const rand = rng(20261210);

  function compare(text, base, power) {
    compared++;
    const core = C.sequence(C.start({ value: text, base, power }));
    const ref = refSequence(text, base, power, 150);
    if (JSON.stringify(core.terms) !== JSON.stringify(ref.terms)
      || core.found !== ref.found || core.cutShort !== ref.cutShort) {
      mismatches++;
      if (!firstBad) firstBad = `${text} base ${base} power ${power}`;
    }
  }

  // One Func step from every start below base^2, for every base and power.
  let steps = 0;
  for (let base = 2; base <= 36; base++) {
    for (let power = 2; power <= 10; power++) {
      for (let n = 0; n < base * base; n++) {
        steps++;
        const text = refConvert(BigInt(n), base);
        const st = C.start({ value: text, base, power });
        const got = refConvert(C.nextValue(C.value(st), base, power), base);
        if (got !== refNext(text, base, power)) {
          mismatches++;
          if (!firstBad) firstBad = `step ${text} base ${base} power ${power}`;
        }
      }
    }
  }
  check(`one Func step matches the transcription for all ${steps} starts below base^2 ` +
    `at every base 2..36 and power 2..10`, mismatches === 0, firstBad);

  // Full 150-step sequences: boundary starts and max/seeded strings at every
  // parameter corner, every start below base^2 for powers 2 and 3, and
  // 0..999 in base 10 at every power.
  mismatches = 0;
  firstBad = "";
  compared = 0;
  for (let base = 2; base <= 36; base++) {
    for (let power = 2; power <= 10; power++) {
      const boundary = new Set([0, 1, 2, base - 1, base, base + 1, 2 * base - 1, 2 * base, base * base - 1]);
      for (const n of boundary) compare(refConvert(BigInt(n), base), base, power);
      for (let len = 1; len <= 19; len++) compare(GLYPHS[base - 1].repeat(len), base, power);
      for (let t = 0; t < 3; t++) {
        let text = GLYPHS[1 + Math.floor(rand() * (base - 1))];
        for (let i = 1; i < 19; i++) text += GLYPHS[Math.floor(rand() * base)];
        compare(text, base, power);
        compare(text.slice(0, 5), base, power);
      }
      if (power <= 3) {
        for (let n = 0; n < base * base; n++) compare(refConvert(BigInt(n), base), base, power);
      }
      if (base === 10) {
        for (let n = 0; n < 1000; n++) compare(String(n), base, power);
      }
    }
  }
  check(`core matches the second transcription on ${compared} full sequences ` +
    `(every base/power corner, powers 2-3 below base^2, base 10 below 1000)`,
    mismatches === 0, firstBad);
}

{
  let mismatches = 0;
  let compared = 0;
  let firstBad = "";

  function* arrays(base, len, prefix = []) {
    if (prefix.length === len) { yield prefix.slice(); return; }
    for (let d = 0; d < base; d++) yield* arrays(base, len, [...prefix, d]);
  }

  function compareEdits(base, len) {
    for (const ds of arrays(base, len)) {
      for (let index = 0; index < len; index++) {
        for (const direction of [1, -1]) {
          for (const autonomous of [false, true]) {
            compared++;
            const st = C.start({ digitValues: ds, base, autonomous });
            const got = C.editDigit(st, index, direction).digitValues;
            const want = refEditDigit(ds, base, index, direction, autonomous);
            if (JSON.stringify(got) !== JSON.stringify(want)) {
              mismatches++;
              if (!firstBad) firstBad = `base ${base} [${ds}] index ${index} dir ${direction} auto ${autonomous}`;
            }
          }
        }
      }
    }
  }

  for (let base = 2; base <= 36; base++) { compareEdits(base, 1); compareEdits(base, 2); }
  for (let base = 2; base <= 8; base++) compareEdits(base, 3);
  check(`digit editing matches the IntegerString.Update transcription on ${compared} edits`,
    mismatches === 0, firstBad);

  // The base-two quirk, pinned directly: up from 0 wraps to 1 (= base-1) and,
  // because the old digit was 0, borrows from the digit on the left.
  const linked = C.start({ digitValues: [1, 0], base: 2 });
  equal("linked base-2 step up on 0 borrows", C.editDigit(linked, 1, 1).digitValues, [0, 1]);
  const solo = C.start({ digitValues: [1, 0], base: 2, autonomous: true });
  equal("autonomous base-2 step up on 0 only touches that digit",
    C.editDigit(solo, 1, 1).digitValues, [1, 1]);
}

/* ------------------------------------------------------------ the page's claims */

{
  // Digit bounds: a k-digit number is at least 10^(k-1) and its image is at
  // most k * 9^p. Once k * 9^p < 10^(k-1) every larger number drops below
  // 10000 in one step, so 0..9999 decides every whole number's fate.
  let boundOk = true;
  for (let k = 5; k <= 60; k++) if (BigInt(k) * 729n >= 10n ** BigInt(k - 1)) boundOk = false;
  for (let k = 4; k <= 60; k++) if (BigInt(k) * 81n >= 10n ** BigInt(k - 1)) boundOk = false;
  check("digit bounds: images shrink below 10000 once there are 5 digits (cubes) or 4 (squares)",
    boundOk);

  const squareFixed = [];
  for (let n = 0; n <= 9999; n++) if (C.nextValue(BigInt(n), 10, 2) === BigInt(n)) squareFixed.push(n);
  equal("square fixed points in base 10 up to 9999 are exactly 0 and 1", squareFixed, [0, 1]);

  const happyCycle = "4,16,37,58,89,145,42,20";
  let happy = 0;
  let squareOk = true;
  let squareFirstBad = "";
  for (let n = 0; n <= 9999; n++) {
    const key = fateKey(n, 2);
    if (key === "1") happy++;
    else if (key !== "0" && key !== happyCycle) {
      squareOk = false;
      if (!squareFirstBad) squareFirstBad = `${n} -> ${key}`;
    }
  }
  check("squaring in base 10: every number ends at 0, at 1, or in the one 8-cycle",
    squareOk, squareFirstBad);
  equal("squaring: exactly 1441 numbers from 1 to 9999 reach 1", happy, 1441);

  const cubeFixed = [];
  for (let n = 0; n <= 9999; n++) if (C.nextValue(BigInt(n), 10, 3) === BigInt(n)) cubeFixed.push(n);
  equal("cube fixed points in base 10 up to 9999",
    cubeFixed, [0, 1, 153, 370, 371, 407]);

  const cubeAttractors = new Set([
    "0", "1", "153", "370", "371", "407",
    "55,250,133", "136,244", "160,217,352", "919,1459",
  ]);
  let cubeOk = true;
  let cubeFirstBad = "";
  const mod2Counts = { "371": 0, "407": 0 };
  let mod0All153 = true;
  let mod1FixedOk = true;
  let mod1Counts = { "1": 0, "370": 0 };
  for (let n = 0; n <= 9999; n++) {
    const key = fateKey(n, 3);
    if (!cubeAttractors.has(key)) {
      cubeOk = false;
      if (!cubeFirstBad) cubeFirstBad = `${n} -> ${key}`;
    }
    if (n > 0 && n % 3 === 0 && key !== "153") mod0All153 = false;
    if (n % 3 === 2) {
      if (key === "371" || key === "407") mod2Counts[key]++;
      else mod0All153 = false;
    }
    if (n % 3 === 1) {
      if (key === "1") mod1Counts["1"]++;
      else if (key === "370") mod1Counts["370"]++;
      else if (!["55,250,133", "136,244", "160,217,352", "919,1459"].includes(key)) mod1FixedOk = false;
    }
  }
  check("cubing in base 10: every fate is a fixed point or one of the four cycles",
    cubeOk, cubeFirstBad);
  check("cubing preserves the residue mod 3 for every n up to 9999, and the same holds " +
    "for seeded 19-digit strings (d^3 = d mod 3, digit sum = n mod 3)",
    (() => {
      for (let n = 0; n <= 9999; n++) {
        if (Number(C.nextValue(BigInt(n), 10, 3) % 3n) !== n % 3) return false;
      }
      const rand = rng(99);
      for (let t = 0; t < 200; t++) {
        let text = String(1 + Math.floor(rand() * 9));
        for (let i = 1; i < 19; i++) text += String(Math.floor(rand() * 10));
        const st = C.start({ value: text, base: 10, power: 3 });
        if (Number(C.nextValue(C.value(st), 10, 3) % 3n) !== Number(C.value(st) % 3n)) return false;
      }
      return true;
    })());
  check("every positive multiple of 3 up to 9999 settles on 153 (0 stays 0)", mod0All153);
  equal("numbers 2 mod 3 up to 9999 settle on 371 or 407 (counts)",
    mod2Counts, { "371": 2937, "407": 396 });
  check("numbers 1 mod 3 either cycle or, when they settle, settle on 1 or 370", mod1FixedOk);
  equal("numbers 1 mod 3 up to 9999 settling on the fixed points (counts)",
    mod1Counts, { "1": 100, "370": 1776 });
  check("the five-points claim needs the cycles too: 136 cycles and never reaches a fixed point",
    fateKey(136, 3) === "136,244" && fateKey(55, 3) === "55,250,133" && fateKey(919, 3) === "919,1459");

  // Square fixed points in other bases, from the linked column's examples.
  let oddOk = true;
  let oddFirstBad = "";
  for (let k = 2; k <= 18; k++) {
    const base = 2 * k - 1;
    for (const ds of [[k - 1, k], [k, k]]) {
      const st = C.start({ digitValues: ds, base, power: 2 });
      if (C.nextValue(C.value(st), base, 2) !== C.value(st)) {
        oddOk = false;
        oddFirstBad = `base ${base} digits ${ds}`;
      }
    }
  }
  check("in odd base 2k-1 the two-digit numbers (k-1)k and kk are square fixed points", oddOk, oddFirstBad);

  const b3 = C.start({ digitValues: [1, 2], base: 3, power: 2 });
  check('base 3: "12" is a square fixed point', C.nextValue(C.value(b3), 3, 2) === C.value(b3));
  const b5 = C.start({ digitValues: [2, 3], base: 5, power: 2 });
  check('base 5: "23" is a square fixed point', C.nextValue(C.value(b5), 5, 2) === C.value(b5));
}

/* ------------------------------------------------------- budget and exactness */

{
  const short = C.sequence(C.start({ value: "1127", base: 10, power: 2 }), 4);
  equal("a 4-step budget gives five terms and no repeat", short.terms, ["1127", "55", "50", "25", "29"]);
  check("a 4-step budget is cut short", short.found === false && short.cutShort === true);

  const lastStep = C.sequence(C.start({ value: "153", base: 10, power: 3 }), 1);
  check("a repeat on the last allowed step is found, and the listbox flag is still set",
    lastStep.found === true && lastStep.cutShort === true);

  const top = C.start({ value: "Z", base: 36, power: 10 });
  check("digit 35 to the power 10 is exact in base 36, not saturated",
    C.nextValue(C.value(top), 36, 10) === 35n ** 10n);
  check("value and format round-trip with leading zeros kept in format",
    C.format(C.start({ digitValues: [0, 0, 7], base: 10 })) === "007"
    && C.value(C.start({ digitValues: [0, 0, 7], base: 10 })) === 7n);

  const edited = C.editDigit(C.start({ value: "1299", base: 10 }), 3, 1);
  equal("linked digits: stepping 9 up carries through the next digit", values(edited.digitValues), "1300");
  check("editing a digit finishes the exploration", C.result(edited) === "done");
  const refused = C.editDigit(edited, 9, 1);
  check("editing outside the digits leaves the position unchanged", refused === edited);
}

done("black-hole");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for oet/oet-core.js.
 *
 *   node porting/check-oet.mjs
 *
 * OET replaces a digit string by three numbers written side by side: E, the
 * count of its even digits; O, the count of its odd digits; and E+O. The test
 * does three things:
 *
 *   1. transcribes OETCanvas.Func and RunIterations a second time, straight
 *      from the bytecode, and compares them with the core over the whole
 *      parameter space the applet allows (every base 2..36, every length
 *      1..40, every split into E even and O odd digits);
 *   2. checks every claim on the applet's page (cut-the-knot.org/ctk/March2001.shtml)
 *      by search rather than by trust, and asserts what is actually true when
 *      a claim is wrong or incomplete;
 *   3. checks the digit wheel (carry when the digits are connected, no carry
 *      when they are autonomous) and the random start.
 *
 * The applet's page claims (all in base ten unless it says otherwise):
 *   - the iterations reach 123 and 123 is fixed;
 *   - a 4-digit number can only become 044, 404, 134, 314 or 224;
 *   - 5 digits stay 3 digits, 4 digits first appear at 10, 6 at 20;
 *   - f(n) < n for n with more than 3 digits;
 *   - among 3-digit numbers only 033, 303, 123, 213 need checking;
 *   - every base except 2, 3 and 4 settles on 123;
 *   - base 4 has two terminating points, 1310 and 11011;
 *   - base 3 has only one, 10212;
 *   - binary has two terminating points, 111101001 and 1110111, and a 2-cycle.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("oet/oet-core.js", "OetCore");

/* -------------------------------------- the applet's own methods, transcribed */

const D = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** BaseSys.ConvertNum, written again: 0 is "0", else remainders from the end. */
function convLit(v, base) {
  if (v === 0) return "0";
  let s = "";
  let n = v;
  while (n > 0) {
    s = D[n % base] + s;
    n = Math.floor(n / base);
  }
  return s;
}

/** OETCanvas.Func, written again: count even and odd digits, write E, O, E+O. */
function funcLit(s, base) {
  let even = 0;
  let odd = 0;
  for (const ch of s) {
    const v = D.indexOf(ch);
    if (v % 2 === 0) even++;
    else odd++;
  }
  return convLit(even, base) + convLit(odd, base) + convLit(even + odd, base);
}

/** OETCanvas.RunIterations, written again: stop at the first repeat or MaxIter. */
function runLit(s, base, maxIter = 150) {
  const seen = new Map([[s, 0]]);
  const values = [s];
  let cur = s;
  let cycleStart = -1;
  for (let i = 0; i < maxIter; i++) {
    cur = funcLit(cur, base);
    if (seen.has(cur)) {
      values.push(cur);
      cycleStart = seen.get(cur);
      break;
    }
    seen.set(cur, values.length);
    values.push(cur);
  }
  return { values, cycleStart };
}

/** A string with exactly e even and o odd digits (0 is even, 1 is odd). */
const rep = (e, o) => "0".repeat(e) + "1".repeat(o);

/** The loop a run settles into, as "a→b" (one entry for a fixed point), or "none". */
function attractorLit(s, base) {
  const r = runLit(s, base);
  if (r.cycleStart < 0) return "none";
  const cycle = r.values.slice(r.cycleStart, r.values.length - 1);
  // The same loop can be met at any of its points: start it at the smallest.
  const at = cycle.indexOf([...cycle].sort()[0]);
  return cycle.slice(at).concat(cycle.slice(0, at)).join("→");
}

/* --------------------------------------------- 1. writing numbers in a base */

{
  let bad = 0;
  let cases = 0;
  for (let base = 2; base <= 36; base++) {
    for (let v = 0; v <= Math.max(80, base * base - 1); v++) {
      cases++;
      const s = C.format(v, base);
      if (s !== convLit(v, base)) bad++;
      if (C.text(C.parse(s, base)) !== s) bad++;
    }
  }
  check("format and parse agree with the applet's base conversion", bad === 0, `${bad} of ${cases} differ`);
  equal("zero is written 0", C.format(0, 10), "0");
  equal("digits above nine are letters", C.format(35, 36), "Z");
}

/* ------------------- 2. one step, against the bytecode, over the whole space */

{
  let bad = 0;
  let cases = 0;
  const examples = [];
  for (let base = 2; base <= 36; base++) {
    for (let length = 1; length <= 40; length++) {
      for (let e = 0; e <= length; e++) {
        const s = rep(e, length - e);
        cases++;
        const got = C.text(C.step(C.parse(s, base), base));
        const want = funcLit(s, base);
        if (got !== want) {
          bad++;
          if (examples.length < 3) examples.push(`${s} base ${base}: ${got} vs ${want}`);
        }
      }
    }
  }
  check(
    "one step matches OETCanvas.Func for every base, length and E/O split",
    bad === 0,
    `${bad} of ${cases} differ: ${examples.join("; ")}`,
  );
  equal("the whole parameter space was covered", cases, 35 * 860);
}

/* ------------------------------- 3. a whole run, against the bytecode again */

{
  let bad = 0;
  let cases = 0;
  const examples = [];
  const compare = (s, base, maxIter) => {
    cases++;
    const got = C.iterate(C.start({ digits: C.parse(s, base), base, maxIter }));
    const want = runLit(s, base, maxIter);
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      bad++;
      if (examples.length < 3) examples.push(`${s} base ${base} maxIter ${maxIter}`);
    }
  };
  for (let base = 2; base <= 12; base++) {
    const limit = Math.min(base, 6);
    for (let n = 0; n < Math.pow(base, 2); n++) {
      let s = "";
      let x = n;
      for (let k = 0; k < 2; k++) {
        s = D[x % base] + s;
        x = Math.floor(x / base);
      }
      compare(s, base, 150);
    }
    // every string of length 1..limit for the smallest bases
    if (base <= 6) {
      for (let len = 3; len <= limit; len++) {
        for (let n = 0; n < Math.pow(base, len); n++) {
          let s = "";
          let x = n;
          for (let k = 0; k < len; k++) {
            s = D[x % base] + s;
            x = Math.floor(x / base);
          }
          compare(s, base, 150);
        }
      }
    }
  }
  const random = rng(2026);
  for (let t = 0; t < 500; t++) {
    const base = 2 + Math.floor(random() * 35);
    const length = 1 + Math.floor(random() * 40);
    let s = "";
    for (let k = 0; k < length; k++) s += D[Math.floor(random() * base)];
    compare(s, base, 1 + Math.floor(random() * 10));
  }
  check("a whole run matches OETCanvas.RunIterations", bad === 0, `${bad} of ${cases} differ: ${examples.join("; ")}`);
}

/* ------------------------------------------------- 4. the page's base-ten claims */

{
  // Every (E, O) start, every length 1..40: all reach 123. This covers every
  // string, because a step depends only on the counts, not on the order.
  let bad = 0;
  for (let length = 1; length <= 40; length++) {
    for (let e = 0; e <= length; e++) {
      const s = rep(e, length - e);
      if (attractorLit(s, 10) !== "123") bad++;
    }
  }
  // And every actual string of length 1..4, so the count reduction is not trusted blindly.
  for (let n = 0; n < 10000; n++) {
    const s = String(n).padStart(4, "0");
    if (attractorLit(s, 10) !== "123") bad++;
  }
  check("base ten: every starting string settles on 123", bad === 0, `${bad} starts do not`);
  equal("123 is a fixed point", funcLit("123", 10), "123");
}

{
  const images = new Set();
  for (let n = 0; n < 10000; n++) images.add(funcLit(String(n).padStart(4, "0"), 10));
  equal("a 4-digit number becomes one of exactly five strings", [...images].sort(), ["044", "134", "224", "314", "404"]);
}

{
  let fiveOk = true;
  let firstFour = 99;
  let firstSix = 99;
  for (let length = 1; length <= 40; length++) {
    for (let e = 0; e <= length; e++) {
      const out = funcLit(rep(e, length - e), 10);
      if (length === 5 && out.length !== 3) fiveOk = false;
      if (out.length >= 4 && firstFour === 99) firstFour = length;
      if (out.length >= 6 && firstSix === 99) firstSix = length;
    }
  }
  check("5 digits stay 3 digits", fiveOk);
  equal("4 digits first appear at length 10", firstFour, 10);
  equal("6 digits first appear at length 20", firstSix, 20);
}

{
  // f(n) < n for ordinary numbers (no leading zero) with more than 3 digits.
  let bad = 0;
  for (let length = 4; length <= 40; length++) {
    const smallest = Math.pow(10, length - 1);
    for (let e = 0; e <= length; e++) {
      const out = parseInt(funcLit(rep(e, length - e), 10), 10);
      if (out >= smallest) bad++;
    }
  }
  check("f(n) < n for every ordinary number with more than 3 digits", bad === 0, `${bad} pairs break it`);
  // ... but the applet works on strings, where a leading zero is an even digit:
  equal("the page's f(n) < n fails for the string 0000", funcLit("0000", 10), "404");
}

{
  const three = new Set();
  for (let n = 0; n < 1000; n++) three.add(funcLit(String(n).padStart(3, "0"), 10));
  equal("3-digit strings become only 033, 123, 213, 303", [...three].sort(), ["033", "123", "213", "303"]);
  equal("and each of those becomes 123", [...three].map((s) => funcLit(s, 10)).every((s) => s === "123"), true);
}

/* --------------------------------------------- 5. the page's claims about bases */

{
  let bad = 0;
  let longest = 0;
  for (let base = 5; base <= 36; base++) {
    for (let length = 1; length <= 40; length++) {
      for (let e = 0; e <= length; e++) {
        const r = runLit(rep(e, length - e), base);
        longest = Math.max(longest, r.values.length);
        if (attractorLit(rep(e, length - e), base) !== "123") bad++;
      }
    }
  }
  check("bases 5..36: every start settles on 123", bad === 0, `${bad} starts do not`);
  check("every run loops well inside MaxIter 150", longest < 150, `longest run was ${longest} entries`);
}

{
  const attrs = new Set();
  for (let length = 1; length <= 40; length++) {
    for (let e = 0; e <= length; e++) attrs.add(attractorLit(rep(e, length - e), 4));
  }
  equal("base 4 has three terminating points, not two", [...attrs].sort(), ["11011", "123", "1310"]);
}

{
  const attrs = new Set();
  for (let length = 1; length <= 40; length++) {
    for (let e = 0; e <= length; e++) attrs.add(attractorLit(rep(e, length - e), 3));
  }
  equal("base 3 has three terminating points, not one", [...attrs].sort(), ["10212", "11112", "2211"]);
}

{
  const attrs = new Set();
  for (let length = 1; length <= 40; length++) {
    for (let e = 0; e <= length; e++) attrs.add(attractorLit(rep(e, length - e), 2));
  }
  const fixed = [...attrs].filter((a) => !a.includes("→")).sort();
  const cycles = [...attrs].filter((a) => a.includes("→")).sort();
  equal("binary fixed points are 1110111 and 111101001", fixed, ["1110111", "111101001"]);
  equal("binary has one 2-cycle", cycles, ["1001101010→1011011010"]);
  equal("the 2-cycle really goes both ways", [funcLit("1001101010", 2), funcLit("1011011010", 2)], ["1011011010", "1001101010"]);
}

/* --------------------------------------------------- 6. the digit wheel and start */

{
  const s = C.start({ digits: [1, 9, 9], base: 10 });
  equal("a connected 9 carries: 199 + 1 = 200", C.bump(s, 2, 1).digits, [2, 0, 0]);
  equal("a connected 0 borrows: 200 - 1 = 199", C.bump(C.start({ digits: [2, 0, 0], base: 10 }), 2, -1).digits, [1, 9, 9]);
  const auton = C.start({ digits: [1, 9, 9], base: 10, connected: false });
  equal("an autonomous 9 just wraps: 199 + 1 = 190", C.bump(auton, 2, 1).digits, [1, 9, 0]);
  equal("the position is not changed in place", s.digits, [1, 9, 9]);
  equal("there is no digit past the end", C.bump(s, 3, 1), null);
  equal("a zero move changes nothing", C.bump(s, 1, 0), null);
}

{
  const random = rng(7);
  let ok = true;
  let firsts = new Set();
  for (let t = 0; t < 200; t++) {
    const base = 2 + Math.floor(random() * 35);
    const length = 1 + Math.floor(random() * 40);
    const s = C.start({ base, length, random });
    if (s.digits.length !== length) ok = false;
    if (s.digits.some((v) => v < 0 || v >= base)) ok = false;
    if (s.digits[0] === 0) ok = false;
    firsts.add(s.digits[0]);
  }
  check("a random start has the asked length, valid digits and a non-zero first digit", ok);
  check("the first digit really varies", firsts.size > 1);
  equal("the default start is 10 digits in base 10", C.start({ random: () => 0.5 }).digits.length, 10);
}

done("oet");

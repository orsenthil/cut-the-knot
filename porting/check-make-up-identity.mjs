#!/usr/bin/env node
"use strict";

/*
 * Logic test for make-up-identity/make-up-identity-core.js.
 *
 *   node porting/check-make-up-identity.mjs
 *
 * Three parts, as porting/README.md asks:
 *   1. the applet's own methods, written a second time from the bytecode
 *      (ExpressionCreator and ExpressionCreator$Term), compared with the core
 *      over a grid of settings and seeds, with both generators fed the same
 *      seeded random numbers;
 *   2. the central claims of the cut-the-knot page, checked rather than copied:
 *      every generated row has an integer solution equal to its target, the
 *      two worked examples are right, and "the evaluator ignores spaces" is
 *      only half true - a space between two numbers does not join them;
 *   3. the row buffer: the five symbol sets, Expand/Shrink, Replace, the
 *      "!"/"?" marks, and solving rows by typing the Help solution.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("make-up-identity/make-up-identity-core.js", "MakeUpIdentityCore");

/* ===================================================================== */
/* 1. a second transcription, straight from the bytecode                  */
/* ===================================================================== */

/*
 * ExpressionCreator + ExpressionCreator$Term, written as a Java-shaped
 * object: the same fields, the same loops in the same order, the same
 * Math.random calls. `rng` stands in for Math.random so a run repeats.
 */

/** CTKFormulaParser's grammar again, but by precedence climbing. */
function evalLiteral(text) {
  const s = String(text);
  const toks = [];
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (c === " " || c === "\t" || c === "\r" || c === "\n") { i++; continue; }
    if (c >= "0" && c <= "9") {
      let j = i;
      while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
      if (s[j] === "." && s[j + 1] >= "0" && s[j + 1] <= "9") {
        j++;
        while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
      }
      toks.push({ k: "num", v: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if ("+-*/^()".includes(c)) { toks.push({ k: c }); i++; continue; }
    toks.push({ k: "bad" });
    i++;
  }
  let pos = 0;
  const PREC = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
  function atom() {
    const t = toks[pos];
    if (!t) throw new Error("end");
    if (t.k === "num") { pos++; return t.v; }
    if (t.k === "(") {
      pos++;
      const v = expr(0);
      if (!toks[pos] || toks[pos].k !== ")") throw new Error(")");
      pos++;
      return v;
    }
    if (t.k === "-") { pos++; return -atom(); }
    if (t.k === "+") { pos++; return atom(); }
    throw new Error("bad");
  }
  function expr(min) {
    let left = atom();
    for (;;) {
      const t = toks[pos];
      const p = t ? PREC[t.k] : undefined;
      if (p === undefined || p < min) return left;
      pos++;
      const right = expr(t.k === "^" ? p : p + 1);
      if (t.k === "+") left = left + right;
      else if (t.k === "-") left = left - right;
      else if (t.k === "*") left = left * right;
      else if (t.k === "/") left = left / right;
      else left = Math.pow(left, right);
    }
  }
  const v = expr(0);
  if (pos !== toks.length) throw new Error("trailing");
  return v;
}

/** ExpressionCreator.Evaluate: the int value, or -1 after a parse error. */
function evaluateLiteral(text) {
  try {
    return intValueLiteral(evalLiteral(text));
  } catch {
    return -1;
  }
}

/** Double.intValue(). */
function intValueLiteral(v) {
  if (Number.isNaN(v)) return 0;
  if (v >= 2147483647) return 2147483647;
  if (v <= -2147483648) return -2147483648;
  return Math.trunc(v);
}

/**
 * One ExpressionCreator, with its inner Term, written from the bytecode.
 * Returns the ten sorted problems the way Reset does.
 */
function literalGenerate(settings, rng) {
  const Min = settings.min;
  const Max = settings.max;
  const NDigits = settings.nDigits;
  const TargetFixed = Max === Min;
  const HowManyOps = settings.ops ? 1 : 0;
  const Below10 = [[2, 2], [3, 3], [4, 4], [4, 2], [5, 5], [6, 6], [6, 3], [7, 7], [8, 8], [8, 4], [9, 9], [9, 3]];

  /* ---------------------------------------------- ExpressionCreator$Term */

  function Generate1(allowZero) {
    return String(allowZero ? ((10.0 * rng()) | 0) : 1 + ((9.0 * rng()) | 0));
  }
  function OneOnOne() {
    const pair = Below10[(Below10.length * rng()) | 0];
    return pair[0] + "/" + pair[1];
  }
  function Times() {
    const a = 1 + ((9.0 * rng()) | 0);
    const b = 1 + ((9.0 * rng()) | 0);
    return a + "*" + b;
  }
  function TwoPlus() {
    const a = 1 + ((9.0 * rng()) | 0);
    const b = (10.0 * rng()) | 0;
    return a + "+" + b;
  }
  function TwoMinus2() {
    const a = 1 + ((5.0 * rng()) | 0);
    const b = ((10 - a) * rng()) | 0;
    return a + "-" + b;
  }
  function TwoMinus3() {
    const a = (5.0 + 5.0 * rng()) | 0;
    const b = (5.0 + 5.0 * rng()) | 0;
    return a + "+" + b + "-" + (a + b);
  }
  function Generate2() {
    const r = rng();
    if (HowManyOps > 0) {
      if (r < 0.2) return String(10 + ((90.0 * rng()) | 0));
      if (r < 0.4) return OneOnOne();
      if (r < 0.6) return TwoPlus();
      if (r < 0.8) return TwoMinus2();
      return Times();
    }
    if (r < 0.2) return String(10 + ((90.0 * rng()) | 0));
    if (r < 0.6) return TwoMinus2();
    return TwoPlus();
  }
  function Generate3() {
    if (HowManyOps > 0) {
      if (rng() < 0.5) return TwoPlus() + "*" + Generate1(false);
      if (rng() < 0.5) return TwoMinus3();
      return TwoMinus2() + "*" + Generate1(false);
    }
    return TwoMinus3();
  }
  function TermGenerate(count) {
    if (count === 3) return Generate3();
    if (count === 2) return Generate2();
    return Generate1(false);
  }

  /* ------------------------------------------ the Augment helper methods */

  function IsInAddtableUp(op, delta) {
    for (let a = 9; a > 0; a--) {
      for (let b = 9; b > 0; b--) {
        if (delta === a + b) return op + "(" + a + "+" + b + ")";
      }
    }
    return null;
  }
  function IsInAddtableDown(op, delta) {
    for (let a = 1; a < 10; a++) {
      for (let b = 0; b < 10; b++) {
        if (delta === a + b) return op + "(" + a + "+" + b + ")";
      }
    }
    return null;
  }
  function IsInAddtable(op, delta) {
    return rng() < 0.5 ? IsInAddtableUp(op, delta) : IsInAddtableDown(op, delta);
  }
  function IsInMultableUp(op, delta) {
    for (let a = 1; a < 10; a++) {
      for (let b = 1; b < 10; b++) {
        if (delta === a * b) return op + a + "*" + b;
      }
    }
    return null;
  }
  function IsInMultableDown(op, delta) {
    for (let a = 9; a > 0; a--) {
      for (let b = 9; b > 0; b--) {
        if (delta === a * b) return op + a + "*" + b;
      }
    }
    return null;
  }
  function IsInMultable(op, delta) {
    return rng() < 0.5 ? IsInMultableUp(op, delta) : IsInMultableDown(op, delta);
  }
  function IsInAddtable3(op, delta) {
    for (let a = 1; a < 10; a++) {
      for (let b = 1; b < 10; b++) {
        for (let c = 1; c < 10; c++) {
          const l = op === "-" ? "(" : "";
          const r = op === "-" ? ")" : "";
          if (delta === a + b + c) return op + l + a + "+" + b + "+" + c + r;
          if (delta === a + c - b) return op + l + a + "+" + c + "-" + b + r;
          if (delta === a - (c - b)) return op + l + a + "-(" + c + "-" + b + ")" + r;
        }
      }
    }
    return null;
  }
  function IsInMultable3Up(op, delta) {
    const a = (3.0 * rng()) | 0;
    const b = (3.0 * rng()) | 0;
    for (let m = 1; m < 10; m++) {
      for (let c = a; c < 8 + a; c++) {
        for (let d = b; d < 8 + b; d++) {
          if (delta === m * (d + c)) return op + m + "*(" + d + "+" + c + ")";
          if (delta === m * (d - c)) return op + m + "*(" + d + "-" + c + ")";
        }
      }
    }
    return null;
  }
  function IsInMultable3Down(op, delta) {
    const a = (3.0 * rng()) | 0;
    const b = (3.0 * rng()) | 0;
    for (let m = 9; m > 0; m--) {
      for (let c = a; c < 8 + a; c++) {
        for (let d = b; d < 8 + b; d++) {
          if (delta === m * (c + d)) return op + m + "*(" + c + "+" + d + ")";
          if (delta === m * (d - c)) return op + m + "*(" + d + "-" + c + ")";
        }
      }
    }
    return null;
  }
  function IsInMultable3(op, delta) {
    return rng() < 0.5 ? IsInMultable3Up(op, delta) : IsInMultable3Down(op, delta);
  }
  function AugmentWith2Digits(s, value) {
    let piece = null;
    if (rng() < 0.5) {
      piece = value <= Max ? IsInAddtable("+", Max - value) : IsInAddtable("-", value - Max);
    }
    if (piece === null) {
      piece = value <= Max ? IsInMultable("+", Max - value) : IsInMultable("-", value - Max);
    }
    if (piece === null) return null;
    if (piece.charAt(0) === "+") return piece.substring(1) + "+" + s;
    return s + piece;
  }
  function AugmentWith3Digits(s, value) {
    if (value < Max && value !== 0 && rng() < 0.3) {
      const k = (Max / value) | 0;
      if (k > 1 && NumOfDigits(k) === 1) return AugmentWith2Digits("(" + s + ")*" + k, k * value);
    }
    if (value > Max && rng() < 0.3) {
      let q = 0;
      for (let d = 2; d < 9; d++) {
        if (value % d === 0 && NumOfDigits(Math.abs(Max - ((value / d) | 0))) < 3) { q = d; break; }
      }
      if (q > 0) return AugmentWith2Digits("(" + s + ")/" + q, (value / q) | 0);
    }
    let piece = null;
    if (rng() < 0.5) {
      piece = value <= Max ? IsInAddtable3("+", Max - value) : IsInAddtable3("-", value - Max);
    }
    if (piece === null) {
      piece = value <= Max ? IsInMultable3("+", Max - value) : IsInMultable3("-", value - Max);
    }
    return piece === null ? null : s + piece;
  }
  function Augment(s, digitsLeft, value) {
    return digitsLeft === 2 ? AugmentWith2Digits(s, value) : AugmentWith3Digits(s, value);
  }
  function NumOfDigits(v) {
    if (v < 10) return 1;
    if (v < 100) return 2;
    if (v < 1000) return 3;
    return 4;
  }

  /* ------------------------------------------------------- GetOne/Reset */

  function GetOne() {
    for (let tries = 0; tries < 20000; tries++) {
      const v = [];
      let n = NDigits;
      const unusedTarget = (Min + (Max - Min + 1) * rng()) | 0; // drawn, then unused
      void unusedTarget;
      while ((TargetFixed && n > 3) || (!TargetFixed && n > 0)) {
        if (rng() < 0.3 || n < 2) {
          v.push(Generate1(n === NDigits));
          n -= 1;
        } else if (rng() < 0.7) {
          v.push(TermGenerate(2));
          n -= 2;
        } else if (n > 4 && HowManyOps > 0) {
          v.push(TermGenerate(3));
          n -= 3;
        } else {
          v.push(Generate1(false));
          n -= 1;
        }
      }
      for (let i = v.length - 1; i > 0; i--) {
        let op;
        if (HowManyOps > 0) {
          if (rng() < 0.2) op = "*";
          else op = rng() < 0.5 ? "+" : "-";
        } else {
          op = rng() < 0.5 ? "+" : "-";
        }
        v.splice(i, 0, op);
      }
      let expression = "";
      for (let i = 0; i < v.length; i++) expression += v[i];
      const value = evaluateLiteral(expression);
      if (TargetFixed) {
        const augmented = Augment(expression, n, value);
        if (augmented !== null) {
          expression = augmented;
          if (evaluateLiteral(expression) === Max) {
            return { digits: expression.replace(/[^0-9]/g, ""), target: Max, solution: expression };
          }
        }
      } else if (value >= Min && value <= Max) {
        return { digits: expression.replace(/[^0-9]/g, ""), target: value, solution: expression };
      }
    }
    throw new Error("Could not make an identity with these settings");
  }

  const problems = [];
  for (let i = 0; i < 10; i++) problems.push(GetOne());
  problems.sort((a, b) => (a.target < b.target ? -1 : a.target > b.target ? 1 : 0));
  return problems;
}

/* ------------------------------- compare the two over the option grid */

{
  const settingsGrid = [];
  for (const nDigits of [3, 4, 5, 6, 7, 8, 9]) {
    for (const ops of [0, 1]) {
      for (const [min, max] of [[0, 20], [1, 10], [1, 30], [10, 20], [30, 60], [5, 5]]) {
        settingsGrid.push({ min, max, nDigits, ops, selection: 2 });
      }
    }
  }
  let runs = 0;
  let mismatches = [];
  for (const settings of settingsGrid) {
    for (let seed = 1; seed <= 2; seed++) {
      let a;
      let b;
      try { a = JSON.stringify(C.generate(settings, C.createRng(seed))); } catch { a = "gave up"; }
      try { b = JSON.stringify(literalGenerate(settings, C.createRng(seed))); } catch { b = "gave up"; }
      runs++;
      if (a !== b) mismatches.push(JSON.stringify(settings) + " seed " + seed);
    }
  }
  check(
    `the core's generator matches the second transcription in all ${runs} runs`,
    mismatches.length === 0,
    mismatches.slice(0, 3).join("; "),
  );
}

/* ------------------------- an impossible range only retries, then gives up */

{
  let coreThrew = false;
  let literalThrew = false;
  try { C.generate({ min: 0, max: 0, nDigits: 3, ops: 1 }, C.createRng(7)); } catch { coreThrew = true; }
  try { literalGenerate({ min: 0, max: 0, nDigits: 3, ops: 1 }, C.createRng(7)); } catch { literalThrew = true; }
  check("target 0 with no free target cannot be made (the applet would retry for ever)", coreThrew && literalThrew);
}

/* ===================================================================== */
/* 2. the page's claims                                                  */
/* ===================================================================== */

/* The five symbol sets, exactly as ArithmeticString's static init builds them. */
{
  equal("five symbol sets", C.SELECTIONS.length, 5);
  equal("long set", C.SELECTIONS[0].join(""), " ()+-*/^");
  equal("plus/minus set", C.SELECTIONS[1].join(""), " +-");
  equal("brackets set", C.SELECTIONS[2].join(""), " ()+-*/");
  equal("plus/minus/times/divide set", C.SELECTIONS[3].join(""), " +-*/");
  equal("decimal set", C.SELECTIONS[4].join(""), " ()+-*/^.");
}

/* "given a sequence of digits and a target, ... an expression equal to it" */
{
  let rows = 0;
  let bad = [];
  for (const settings of [{ min: 0, max: 20, nDigits: 6, ops: 1, selection: 2 }, { min: 1, max: 30, nDigits: 7, ops: 1, selection: 2 }, { min: 30, max: 60, nDigits: 8, ops: 0, selection: 1 }]) {
    for (let seed = 1; seed <= 6; seed++) {
      const problems = C.generate(settings, C.createRng(seed));
      if (problems.length !== C.COUNT) bad.push("not ten rows");
      const sorted = problems.every((p, i) => i === 0 || problems[i - 1].target <= p.target);
      if (!sorted) bad.push("rows not sorted by target");
      for (const p of problems) {
        rows++;
        if (C.evaluate(p.solution) === null) bad.push("solution does not parse: " + p.solution);
        if (C.intValue(C.evaluate(p.solution)) !== p.target) bad.push("solution value: " + p.solution);
        if (C.digitsOf(p.solution) !== p.digits) bad.push("solution digits: " + p.solution);
        if (p.target < settings.min || p.target > settings.max) bad.push("target out of range: " + p.target);
      }
    }
  }
  check(`every one of ${rows} generated rows has a solution equal to its integer target, in range and sorted`, bad.length === 0, bad.slice(0, 3).join("; "));
}

/* The page's two worked examples. */
{
  equal("1+1+16-8", C.intValue(C.evaluate("1+1+16-8")), 10);
  equal("8*5-6*(1+4)", C.intValue(C.evaluate("8*5-6*(1+4)")), 10);
  equal("[10]: comes before the digits", C.expressionOf({ buffer: " 8 5 6 1 4 ".split("") }).indexOf("8"), 1);
}

/* "The evaluator ignores the spaces; multidigit numbers can be used freely." */
{
  equal("spaces are ignored between tokens", C.evaluate("1 + 2 * 3"), 7);
  equal("a joined run of digits is one number", C.evaluate("123"), 123);
  check("but a space between numbers does NOT join them", C.evaluate("1 2 3") === null);
  check("nor does a space inside a number", C.evaluate("12 34") === null);
  check("nor after an operator", C.evaluate("1 + 2 3") === null);
  equal("after Shrink the digits are one number", C.evaluate("1 2 3".replace(/ /g, "")), 123);
}

/* The evaluator's precedence, checked against the second parser on many rows. */
{
  const cases = [
    ["2+3*4", 14], ["2*3+4", 10], ["8-4-2", 2], ["8/4/2", 1], ["2^3^2", 512],
    ["(2+3)*4", 20], ["-3+5", 2], ["2*-3", -6], ["2^-2", 0.25], ["10/4", 2.5], ["1.5*4", 6],
  ];
  let bad = [];
  for (const [expr, want] of cases) if (C.evaluate(expr) !== want) bad.push(expr);
  check("precedence, associativity, unary minus, brackets and decimals", bad.length === 0, bad.join(" "));
  const broken = ["", "1+", "(1+2", "1+2)", "1 2", "12 34", "abc", "2(3+4)", "1..2", "^2"];
  bad = broken.filter((e) => C.evaluate(e) !== null);
  check("broken expressions do not parse", bad.length === 0, bad.join(" "));
}

/* The parser and the second parser agree on every a op b op c, and on bracketings. */
{
  let checked = 0;
  let bad = [];
  const ops = ["+", "-", "*", "/", "^"];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      for (let c = 1; c <= 9; c++) {
        for (const o1 of ops) {
          for (const o2 of ops) {
            const e = `${a}${o1}${b}${o2}${c}`;
            checked++;
            const x = C.evaluate(e);
            const y = evalLiteral(e);
            if (x === null || Math.abs(x - y) > 1e-9) bad.push(e);
          }
        }
      }
    }
  }
  for (let a = 1; a <= 4; a++) {
    for (let b = 1; b <= 4; b++) {
      for (let c = 1; c <= 4; c++) {
        for (const o1 of ops) {
          for (const o2 of ops) {
            const e = `(${a}${o1}${b})${o2}${c}`;
            const f = `${a}${o1}(${b}${o2}${c})`;
            checked += 2;
            const x = C.evaluate(e);
            const y = evalLiteral(e);
            if (x === null || Math.abs(x - y) > 1e-9) bad.push(e);
            const u = C.evaluate(f);
            const v = evalLiteral(f);
            if (u === null || Math.abs(u - v) > 1e-9) bad.push(f);
          }
        }
      }
    }
  }
  check(`the two parsers agree on ${checked} expressions`, bad.length === 0, bad.slice(0, 5).join(" "));
}

/* Double.intValue's edges. */
{
  equal("NaN", C.intValue(NaN), 0);
  equal("+Infinity", C.intValue(Infinity), 2147483647);
  equal("-Infinity", C.intValue(-Infinity), -2147483648);
  equal("2.9", C.intValue(2.9), 2);
  equal("-2.9", C.intValue(-2.9), -2);
  equal("1/0 through the parser", C.intValue(C.evaluate("1/0")), 2147483647);
}

/* ===================================================================== */
/* 3. the row buffer                                                     */
/* ===================================================================== */

/* Strip leaves a space in front of every digit and after the last one. */
{
  const s = C.start({ min: 1, max: 30, nDigits: 7, ops: 1, selection: 2 }, C.createRng(3));
  const p = s.problems[0];
  check("a row has one gap before, between and after its digits",
    p.buffer.length === 2 * p.digits.length + 1 &&
    p.buffer[0] === " " && p.buffer[p.buffer.length - 1] === " " &&
    p.buffer.every((ch, i) => (i % 2 === 1 ? ch === p.digits[(i - 1) / 2] : ch === " ")),
    p.buffer.join(""));
}

/* Expand and Shrink are the applet's: a space at every position, or none. */
{
  const s = C.start({}, C.createRng(4));
  const e = C.expand(s);
  check("Expand inserts a space at every position", e.problems.every((p) => p.buffer.join("") === " " + s.problems[e.problems.indexOf(p)].buffer.join(" ") + " "));
  const sh = C.shrink(e);
  check("Shrink removes every space", sh.problems.every((p) => !p.buffer.includes(" ")));
  const again = C.expand(sh);
  check("Shrink then Expand gives the spaced digits back", again.problems.every((p, i) => p.buffer.join("") === " " + s.problems[i].digits.split("").join(" ") + " "));
}

/* ArithmeticString.Replace: only a symbol of the current set, only inside. */
{
  let accepts = 0;
  let rejects = 0;
  let bad = [];
  for (let selection = 0; selection < 5; selection++) {
    const s = C.start({ selection }, C.createRng(5));
    for (let code = 0; code < 128; code++) {
      const ch = String.fromCharCode(code);
      const allowed = C.SELECTIONS[selection].includes(ch);
      const next = C.setChar(s, 0, 1, ch);
      if (allowed) {
        accepts++;
        if (next.problems[0].buffer[1] !== ch) bad.push(`selection ${selection} refused ${JSON.stringify(ch)}`);
      } else {
        rejects++;
        if (next.problems[0].buffer[1] !== s.problems[0].buffer[1]) bad.push(`selection ${selection} took ${JSON.stringify(ch)}`);
      }
    }
    if (C.setChar(s, 0, -1, "+") !== s) bad.push("took a position below zero");
    if (C.setChar(s, 0, s.problems[0].buffer.length, "+") !== s) bad.push("took the position past the end");
  }
  check(`Replace takes exactly the ${accepts} allowed symbols and refuses the ${rejects} others and the edges`, bad.length === 0, bad.slice(0, 3).join("; "));
}

/* Verify's marks: "!" a hit, "?" a broken expression, "" a wrong value. */
{
  const s = C.start({ min: 1, max: 30, nDigits: 6, ops: 1, selection: 2 }, C.createRng(6));
  const p = s.problems[0];
  const broken = C.setChar(s, 0, 0, "(");
  check("a row of digits with spaces does not parse", C.verify(p) === "?");
  const compact = C.shrink(s);
  const valid = C.setChar(compact, 0, 1, "+");
  check("a parsed row with the wrong value is marked neither way", C.verify(valid.problems[0]) === "");
  check("a broken row is marked ?", C.verify(broken.problems[0]) === "?");
}

/* Typing the Help solution into the gaps solves a row, and ten solved rows end it. */
{
  function fillRow(state, row) {
    let s = state;
    const need = s.problems[row].solution.length - s.problems[row].digits.length;
    while (s.problems[row].buffer.length - s.problems[row].digits.length < need) s = C.expand(s);
    const sol = s.problems[row].solution;
    let cell = 0;
    for (const ch of sol) {
      const buf = s.problems[row].buffer;
      if (ch >= "0" && ch <= "9") {
        while (cell < buf.length && !(buf[cell] >= "0" && buf[cell] <= "9")) cell++;
        if (buf[cell] !== ch) return null;
      } else {
        while (cell < buf.length && buf[cell] !== " ") cell++;
        if (cell >= buf.length) return null;
        s = C.setChar(s, row, cell, ch);
      }
      cell++;
    }
    return s;
  }
  let s = C.start({ min: 1, max: 30, nDigits: 7, ops: 1, selection: 2 }, C.createRng(8));
  const solvedRow = fillRow(s, 0);
  check("one row typed from its Help solution is an identity", solvedRow !== null && C.isSolved(solvedRow.problems[0]) && C.solvedCount(solvedRow) === 1);
  check("one solved row is not the end", C.result(solvedRow) === null);
  for (let row = 0; row < C.COUNT; row++) s = fillRow(s, row);
  s = C.shrink(s); // the spaces must go before "4 5" can be the number 45
  check("all ten rows typed from their solutions end the page", C.solvedCount(s) === C.COUNT && C.result(s) === "done");
  check("Help shows the generator's own solution", s.problems.every((p) => C.intValue(C.evaluate(C.helpOf(p))) === p.target));
}

/* Select only chooses a row, out of range is refused. */
{
  const s = C.start({}, C.createRng(9));
  equal("select a row", C.select(s, 4).current, 4);
  equal("select out of range", C.select(s, 99).current, s.current);
}

done("make-up-identity");

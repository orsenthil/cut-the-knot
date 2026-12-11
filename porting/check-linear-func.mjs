#!/usr/bin/env node
"use strict";

/*
 * Logic test for linear-func/linear-func-core.js.
 *
 *   node porting/check-linear-func.mjs
 *
 * LinearFunc is an illustration: a draggable line whose equation is printed
 * in eight forms. The thing to get right is the equation formatter, so this
 * checks it four ways and then the page's claims:
 *
 *   1. the start position and the small helpers (gcd, integer division,
 *      CutDigits);
 *   2. 128 named outputs of the ORIGINAL Java classes (MoveableLine.Equation
 *      run from classes.zip), covering all eight forms, both Reduce states,
 *      vertical, horizontal, negative-slope and coincident lines;
 *   3. a second, independent transcription of MoveableLine.Equation compared
 *      with the core on every line with endpoints in [-4, 4]^2 (6,561 lines,
 *      104,976 equations);
 *   4. a FNV-1a hash of the original applet's 456,976 outputs for endpoints in
 *      [-6, 6]^2, so the core is checked against the applet itself, not just
 *      against another transcription of it;
 *   5. the page's claims: each printed equation really is the line (parsed
 *      back and evaluated at both defining points), the normalized
 *      coefficients, the "Reduce" promises, and the vertical-line shortcut.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("linear-func/linear-func-core.js", "LinearFuncCore");

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("a new page starts with one line, selected, two-point form, no Reduce",
    [s.lines.length, s.selected, s.type, s.reduced, s.showGrid, s.trace], [1, 0, 0, false, false, false]);
  equal("the first line is the applet's, from (-1, 0) to (3, 2)", s.lines[0], { p1: { x: -1, y: 0 }, p2: { x: 3, y: 2 } });
  equal("the view is the page's: origin (150, 250), 30px grid, minimum 15",
    s.axes, { originX: 150, originY: 250, tick: 30, minTick: 15 });
  equal("the eight forms are the applet's Choice, in order", C.TYPES,
    ["Two points", "General", "Normalized", "Intercepts", "Point-slope", "Slope-intercept", "Parametric", "Implicit"]);

  equal("gcd is the applet's GCD.gcd, sign and all", [C.gcd(4, 6), C.gcd(-4, -6), C.gcd(0, 0), C.gcd(0, 5), C.gcd(5, 0)], [2, -2, 0, 5, 5]);
  equal("integer division truncates towards zero as Java's does", [C.idiv(-7, 2), C.idiv(7, -2), C.idiv(-8, 2)], [-3, -3, -4]);
  check("division by zero throws, as Java does", (() => { try { C.idiv(1, 0); return false; } catch (e) { return true; } })());

  equal("CutDigits keeps two decimals and drops the leading zero",
    [C.cutDigits(0.45, 2), C.cutDigits(0.894, 2), C.cutDigits(-0.45, 2), C.cutDigits(0.5, 2), C.cutDigits(1, 2), C.cutDigits(0.005, 2), C.cutDigits(0, 2)],
    [".45", ".89", "-.45", ".50", "1.00", ".01", "0"]);
  equal("CutDigits of NaN is 0, as Java's Math.round(NaN) is 0", C.cutDigits(NaN, 2), "0");
}

/* ------------------------------------ 2. the original applet's own outputs */

/*
 * Produced by running MoveableLine.Equation from classes.zip (a throw-away
 * Java harness built against the extracted classes): x1 y1 x2 y2, form,
 * Reduce, then the string the applet printed. null is where the applet threw
 * an ArithmeticException (division by zero) and printed nothing.
 */
const GOLDEN = [
    [-1, 0, 3, 2, 0, 0, "4(y - 2) = 2(x - 3)"],
    [-1, 0, 3, 2, 0, 1, "2(y - 2) = x - 3"],
    [-1, 0, 3, 2, 1, 0, "-2x + 4y - 2 = 0"],
    [-1, 0, 3, 2, 1, 1, "-1x + 2y - 1 = 0"],
    [-1, 0, 3, 2, 2, 0, "-.45x + .89y - .45 = 0"],
    [-1, 0, 3, 2, 2, 1, "-.45x + .89y - .45 = 0"],
    [-1, 0, 3, 2, 3, 0, "x/(-2/2) + y/(2/4) = 1"],
    [-1, 0, 3, 2, 3, 1, "x/(-1) + y/(1/2) = 1"],
    [-1, 0, 3, 2, 4, 0, "y - 2 = 2/4(x - 3)"],
    [-1, 0, 3, 2, 4, 1, "y - 2 = 1/2(x - 3)"],
    [-1, 0, 3, 2, 5, 0, "y = 2/4 x + 2/4"],
    [-1, 0, 3, 2, 5, 1, "y = 1/2 x + 1/2"],
    [-1, 0, 3, 2, 6, 0, "(x, y) = (-1, 0) + t(4, 2)"],
    [-1, 0, 3, 2, 6, 1, "(x, y) = (-1, 0) + t(2, 1)"],
    [-1, 0, 3, 2, 7, 0, "4(y - 2) - 2(x - 3) = 0"],
    [-1, 0, 3, 2, 7, 1, "2(y - 2) - (x - 3) = 0"],
    [-2, 3, 4, -1, 0, 0, "6(y + 1) =  - 4(x - 4)"],
    [-2, 3, 4, -1, 0, 1, "3(y + 1) =  - 2(x - 4)"],
    [-2, 3, 4, -1, 1, 0, "4x + 6y - 10 = 0"],
    [-2, 3, 4, -1, 1, 1, "2x + 3y - 5 = 0"],
    [-2, 3, 4, -1, 2, 0, ".55x + .83y - 1.39 = 0"],
    [-2, 3, 4, -1, 2, 1, ".55x + .83y - 1.39 = 0"],
    [-2, 3, 4, -1, 3, 0, "x/(10/4) + y/(10/6) = 1"],
    [-2, 3, 4, -1, 3, 1, "x/(5/2) + y/(5/3) = 1"],
    [-2, 3, 4, -1, 4, 0, "y + 1 =  - 4/6(x - 4)"],
    [-2, 3, 4, -1, 4, 1, "y + 1 =  - 2/3(x - 4)"],
    [-2, 3, 4, -1, 5, 0, "y =  - 4/6 x + 10/6"],
    [-2, 3, 4, -1, 5, 1, "y =  - 2/3 x + 5/3"],
    [-2, 3, 4, -1, 6, 0, "(x, y) = (-2, 3) + t(-6, 4)"],
    [-2, 3, 4, -1, 6, 1, "(x, y) = (-2, 3) + t(3, -2)"],
    [-2, 3, 4, -1, 7, 0, "6(y + 1) + 4(x - 4) = 0"],
    [-2, 3, 4, -1, 7, 1, "3(y + 1) + 2(x - 4) = 0"],
    [1, 1, 1, 5, 0, 0, "0(y - 5) = 4(x - 1)"],
    [1, 1, 1, 5, 0, 1, "0 = x - 1"],
    [1, 1, 1, 5, 1, 0, "-4x - 0y + 4 = 0"],
    [1, 1, 1, 5, 1, 1, "-1x - 0y + 1 = 0"],
    [1, 1, 1, 5, 2, 0, "-1.00x - 0y + 1.00 = 0"],
    [1, 1, 1, 5, 2, 1, "-1.00x - 0y + 1.00 = 0"],
    [1, 1, 1, 5, 3, 0, "x/(4/4) + (0/4)y = 1"],
    [1, 1, 1, 5, 3, 1, "x/1 = 1"],
    [1, 1, 1, 5, 4, 0, "x = 1"],
    [1, 1, 1, 5, 4, 1, "x = 1"],
    [1, 1, 1, 5, 5, 0, "x = 1"],
    [1, 1, 1, 5, 5, 1, "x = 1"],
    [1, 1, 1, 5, 6, 0, "(x, y) = (1, 1) + t(0, 4)"],
    [1, 1, 1, 5, 6, 1, "(x, y) = (1, 1) + t(0, 1)"],
    [1, 1, 1, 5, 7, 0, "x = 1"],
    [1, 1, 1, 5, 7, 1, "x = 1"],
    [0, 3, 0, -3, 0, 0, "0(y + 3) = 6(x - 0)"],
    [0, 3, 0, -3, 0, 1, "0 = x"],
    [0, 3, 0, -3, 1, 0, "6x - 0y + 0 = 0"],
    [0, 3, 0, -3, 1, 1, "1x - 0y + 0 = 0"],
    [0, 3, 0, -3, 2, 0, "1.00x - 0y + 0 = 0"],
    [0, 3, 0, -3, 2, 1, "1.00x - 0y + 0 = 0"],
    [0, 3, 0, -3, 3, 0, "6x + 0y = 0"],
    [0, 3, 0, -3, 3, 1, "x = 0"],
    [0, 3, 0, -3, 4, 0, "x = 0"],
    [0, 3, 0, -3, 4, 1, "x = 0"],
    [0, 3, 0, -3, 5, 0, "x = 0"],
    [0, 3, 0, -3, 5, 1, "x = 0"],
    [0, 3, 0, -3, 6, 0, "(x, y) = (0, 3) + t(0, 6)"],
    [0, 3, 0, -3, 6, 1, "(x, y) = (0, 3) + t(0, 1)"],
    [0, 3, 0, -3, 7, 0, "x = 0"],
    [0, 3, 0, -3, 7, 1, "x = 0"],
    [0, 0, 1, 0, 0, 0, "(y - 0) = 0(x - 1)"],
    [0, 0, 1, 0, 0, 1, "y = 0"],
    [0, 0, 1, 0, 1, 0, "0x + 1y + 0 = 0"],
    [0, 0, 1, 0, 1, 1, "0x + 1y + 0 = 0"],
    [0, 0, 1, 0, 2, 0, "0x + 1.00y + 0 = 0"],
    [0, 0, 1, 0, 2, 1, "0x + 1.00y + 0 = 0"],
    [0, 0, 1, 0, 3, 0, "0x + 1y = 0"],
    [0, 0, 1, 0, 3, 1, "y = 0"],
    [0, 0, 1, 0, 4, 0, "y = 0"],
    [0, 0, 1, 0, 4, 1, "y = 0"],
    [0, 0, 1, 0, 5, 0, "y = 0"],
    [0, 0, 1, 0, 5, 1, "y = 0"],
    [0, 0, 1, 0, 6, 0, "(x, y) = (0, 0) + t(1, 0)"],
    [0, 0, 1, 0, 6, 1, "(x, y) = (0, 0) + t(1, 0)"],
    [0, 0, 1, 0, 7, 0, "y = 0"],
    [0, 0, 1, 0, 7, 1, "y = 0"],
    [5, -4, -1, 2, 0, 0, "6(y - 2) =  - 6(x + 1)"],
    [5, -4, -1, 2, 0, 1, "y - 2 =  - (x + 1)"],
    [5, -4, -1, 2, 1, 0, "-6x - 6y + 6 = 0"],
    [5, -4, -1, 2, 1, 1, "-1x - 1y + 1 = 0"],
    [5, -4, -1, 2, 2, 0, "-.71x - .71y + .71 = 0"],
    [5, -4, -1, 2, 2, 1, "-.71x - .71y + .71 = 0"],
    [5, -4, -1, 2, 3, 0, "x/(6/6) + y/(6/6) = 1"],
    [5, -4, -1, 2, 3, 1, "x/1 + y/1 = 1"],
    [5, -4, -1, 2, 4, 0, "y - 2 =  - 6/6(x + 1)"],
    [5, -4, -1, 2, 4, 1, "y - 2 =  - (x + 1)"],
    [5, -4, -1, 2, 5, 0, "y =  - 6/6 x + 6/6"],
    [5, -4, -1, 2, 5, 1, "y =  -  x + 1"],
    [5, -4, -1, 2, 6, 0, "(x, y) = (5, -4) + t(6, -6)"],
    [5, -4, -1, 2, 6, 1, "(x, y) = (5, -4) + t(1, -1)"],
    [5, -4, -1, 2, 7, 0, "6(y - 2) + 6(x + 1) = 0"],
    [5, -4, -1, 2, 7, 1, "y - 2 + x + 1 = 0"],
    [2, 2, 2, 2, 0, 0, "0(y - 2) = 0(x - 2)"],
    [2, 2, 2, 2, 0, 1, null],
    [2, 2, 2, 2, 1, 0, "0x - 0y + 0 = 0"],
    [2, 2, 2, 2, 1, 1, null],
    [2, 2, 2, 2, 2, 0, "0x - 0y + 0 = 0"],
    [2, 2, 2, 2, 2, 1, null],
    [2, 2, 2, 2, 3, 0, "0x + 0y = 0"],
    [2, 2, 2, 2, 3, 1, null],
    [2, 2, 2, 2, 4, 0, "x = 2"],
    [2, 2, 2, 2, 4, 1, "x = 2"],
    [2, 2, 2, 2, 5, 0, "x = 2"],
    [2, 2, 2, 2, 5, 1, "x = 2"],
    [2, 2, 2, 2, 6, 0, "(x, y) = (2, 2) + t(0, 0)"],
    [2, 2, 2, 2, 6, 1, null],
    [2, 2, 2, 2, 7, 0, "x = 2"],
    [2, 2, 2, 2, 7, 1, "x = 2"],
    [0, 0, 0, 1, 0, 0, "0(y - 1) = (x - 0)"],
    [0, 0, 0, 1, 0, 1, "0 = x"],
    [0, 0, 0, 1, 1, 0, "-1x - 0y + 0 = 0"],
    [0, 0, 0, 1, 1, 1, "-1x - 0y + 0 = 0"],
    [0, 0, 0, 1, 2, 0, "-1.00x - 0y + 0 = 0"],
    [0, 0, 0, 1, 2, 1, "-1.00x - 0y + 0 = 0"],
    [0, 0, 0, 1, 3, 0, "-1x + 0y = 0"],
    [0, 0, 0, 1, 3, 1, "x = 0"],
    [0, 0, 0, 1, 4, 0, "x = 0"],
    [0, 0, 0, 1, 4, 1, "x = 0"],
    [0, 0, 0, 1, 5, 0, "x = 0"],
    [0, 0, 0, 1, 5, 1, "x = 0"],
    [0, 0, 0, 1, 6, 0, "(x, y) = (0, 0) + t(0, 1)"],
    [0, 0, 0, 1, 6, 1, "(x, y) = (0, 0) + t(0, 1)"],
    [0, 0, 0, 1, 7, 0, "x = 0"],
    [0, 0, 0, 1, 7, 1, "x = 0"],
];

{
  let bad = 0;
  for (const [x1, y1, x2, y2, type, reduced, want] of GOLDEN) {
    const got = C.equation({ p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }, type, !!reduced);
    if (got !== want) {
      bad++;
      if (bad <= 6) console.error(`  FAIL golden ${x1},${y1} -> ${x2},${y2} form ${type} reduce ${reduced}: want ${JSON.stringify(want)} got ${JSON.stringify(got)}`);
    }
  }
  check(`all ${GOLDEN.length} outputs of the original Java classes are reproduced`, bad === 0);
}

/* ---------------------- 3. a second transcription, over every small line */

/*
 * MoveableLine.Equation written a second time from the bytecode, in a
 * different shape (early returns, template strings, its own helpers). It
 * shares nothing with the core, so a slip in one shows as a difference.
 */
const equation2 = (() => {
  const div = (a, b) => { if (b === 0) throw new RangeError("div0"); return Math.trunc(a / b); };
  const gg = (a, b) => { while (b !== 0) { const t = a % b; a = b; b = t; } return a; };

  function exprTerm(a, b, v, c, reduced, flag) {
    if (b === 0 && reduced) return "0";
    const head = v + (c === 0 && reduced ? "" : (c < 0 ? " + " : " - ") + Math.abs(c));
    if (b === 1 && a >= 0 && reduced) return head;
    const coef = (a < 0 ? " - " : "") + (b === 1 ? "" : String(b));
    return coef + (flag || (reduced && c === 0) ? head : "(" + head + ")");
  }

  function fracTerm(a, b, c, v, d, reduced) {
    if (b === 0 && reduced) return "0";
    const head = v + (d === 0 && reduced ? "" : (d < 0 ? " + " : " - ") + Math.abs(d));
    if (b === c && a >= 0 && reduced) return head;
    let out = a < 0 ? " - " : "";
    if (b !== c || !reduced) {
      out += b;
      if (c !== 1 || !reduced) out += "/" + c;
    }
    return out + (d !== 0 || !reduced ? "(" + head + ")" : head);
  }

  function oneInt(a, c, v, reduced) {
    if (a === 0) {
      if (reduced) return "";
      return (c >= 0 ? "(" : "") + "0/" + c + (c >= 0 ? ")" : "") + v;
    }
    const same = a * c > 0;
    if (!same) { a = Math.abs(a); c = Math.abs(c); }
    const d = gg(a, c);
    if (reduced) { a = div(a, d); c = div(c, d); }
    let out = v + "/" + (!same ? "(-" : a !== 1 ? "(" : "") + c;
    if (a !== 1) out += "/" + a;
    if (a !== 1 || !same) out += ")";
    return out;
  }

  return function equation2(line, type, reduced) {
    const p = { x: Math.round(line.p1.x), y: Math.round(line.p1.y) };
    const q = { x: Math.round(line.p2.x), y: Math.round(line.p2.y) };
    const noShortcut = (k) => type !== k;
    if (p.x === q.x && noShortcut(6) && noShortcut(0) && noShortcut(1) && noShortcut(2) && noShortcut(3)) return `x = ${p.x}`;
    if (p.y === q.y && noShortcut(6) && noShortcut(0) && noShortcut(1) && noShortcut(2) && noShortcut(3)) return `y = ${p.y}`;
    let dx = p.x - q.x, dy = p.y - q.y;
    const pos = dx * dy >= 0;
    try {
      switch (type) {
        case 0: {
          let a = Math.abs(dy), b = Math.abs(dx);
          if (reduced) { const k = gg(a, b); a = div(a, k); b = div(b, k); }
          return `${exprTerm(1, b, "y", q.y, reduced, false)} = ${exprTerm(pos ? 1 : -1, a, "x", q.x, reduced, false)}`;
        }
        case 1: {
          let A = dy, B = dx, K = -q.x * dy + q.y * dx;
          const sA = A < 0 ? " - " : " + ", sB = B < 0 ? " + " : " - ", sK = K < 0 ? " - " : " + ";
          A = Math.abs(A); B = Math.abs(B); K = Math.abs(K);
          if (reduced) { let k = gg(A, B); k = gg(k, K); A = div(A, k); B = div(B, k); K = div(K, k); }
          return (sA === " - " ? "-" : "") + A + "x" + sB + B + "y" + sK + K + " = 0";
        }
        case 2: {
          let A = dy, B = dx, K = -q.x * dy + q.y * dx;
          const sA = A < 0 ? " - " : " + ", sB = B < 0 ? " + " : " - ", sK = K < 0 ? " - " : " + ";
          A = Math.abs(A); B = Math.abs(B); K = Math.abs(K);
          if (reduced) { let k = gg(A, B); k = gg(k, K); A = div(A, k); B = div(B, k); K = div(K, k); }
          const n = Math.sqrt(A * A + B * B);
          return (sA === " - " ? "-" : "") + C.cutDigits(A / n, 2) + "x" + sB + C.cutDigits(B / n, 2) + "y" +
            sK + C.cutDigits(K / n, 2) + " = 0";
        }
        case 3: {
          let A = dy, B = -dx, K = q.x * dy - q.y * dx;
          if (reduced) { let k = gg(A, Math.abs(B)); k = gg(k, Math.abs(K)); A = div(A, k); B = div(B, k); K = div(K, k); }
          if (K < 0) { A = -A; B = -B; K = -K; }
          if (K === 0) {
            const s = (B > 0 && A !== 0) ? " - " : " + ";
            B = Math.abs(B);
            let out = "";
            if (A !== 0 || !reduced) { if (A !== 1 || !reduced) out += A; out += "x"; }
            if (B !== 0 || !reduced) {
              if (A !== 0 || s === " - " || !reduced) out += s;
              if (B !== 1 || !reduced) out += B;
              out += "y";
            }
            return out + " = 0";
          }
          let out = "";
          if (A !== 0 || !reduced) out += oneInt(A, K, "x", reduced);
          if ((A !== 0 && B !== 0) || !reduced) out += " + ";
          if (B !== 0 || !reduced) out += oneInt(B, K, "y", reduced);
          return out + " = 1";
        }
        case 4: {
          let m = dy, n = dx;
          if (reduced) { const k = gg(Math.abs(m), Math.abs(n)); m = div(m, k); n = div(n, k); }
          const sign = m * n < 0 ? -1 : 1;
          m = Math.abs(m); n = Math.abs(n);
          return `${exprTerm(1, 1, "y", q.y, reduced, true)} = ${fracTerm(sign, m, n, "x", q.x, reduced)}`;
        }
        case 5: {
          let K = -q.x * dy + q.y * dx, B = dx;
          const sK = K * B < 0 ? " - " : " + ";
          K = Math.abs(K); B = Math.abs(B);
          let m = dy, n = dx;
          const sM = m * n < 0 ? " - " : "";
          m = Math.abs(m); n = Math.abs(n);
          if (reduced) {
            let k = gg(K, B); K = div(K, k); B = div(B, k);
            k = gg(m, n); m = div(m, k); n = div(n, k);
          }
          let out = "y = ";
          if (m !== 0 || !reduced) {
            out += sM;
            if (m !== n || !reduced) { out += m; if (n !== 1 || !reduced) out += "/" + n; }
            out += " x";
          }
          if (K !== 0 || !reduced) {
            if (m !== 0 || sK === " - ") out += sK;
            if (K !== B || !reduced) { out += K; if (B !== 1 || !reduced) out += "/" + B; }
            else out += "1";
          }
          return out;
        }
        case 6: {
          let out = `(x, y) = (${p.x}, ${p.y})`;
          if (pos && (dx < 0 || dy < 0)) { dx = Math.abs(dx); dy = Math.abs(dy); }
          if (reduced) { const k = gg(dy, dx); dy = div(dy, k); dx = div(dx, k); }
          return out + ` + t(${dx}, ${dy})`;
        }
        default: {
          let a = Math.abs(dy), b = Math.abs(dx);
          if (reduced) { const k = gg(a, b); a = div(a, k); b = div(b, k); }
          return exprTerm(1, b, "y", q.y, reduced, false) + (pos ? "" : " + ") +
            exprTerm(pos ? -1 : 1, a, "x", q.x, reduced, false) + " = 0";
        }
      }
    } catch (e) {
      if (e instanceof RangeError) return null;
      throw e;
    }
  };
})();

{
  let n = 0, bad = 0;
  const R = 4;
  for (let x1 = -R; x1 <= R; x1++)
    for (let y1 = -R; y1 <= R; y1++)
      for (let x2 = -R; x2 <= R; x2++)
        for (let y2 = -R; y2 <= R; y2++)
          for (let t = 0; t < 8; t++)
            for (let red = 0; red < 2; red++) {
              const line = { p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } };
              const a = C.equation(line, t, !!red);
              const b = equation2(line, t, !!red);
              n++;
              if (a !== b) {
                bad++;
                if (bad <= 6) console.error(`  FAIL transcription ${x1},${y1} -> ${x2},${y2} form ${t} reduce ${red}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
              }
            }
  check(`the second transcription agrees on all ${n} equations (endpoints in [-${4}, ${4}]^2)`, bad === 0);
}

/* -------------------- 4. the original applet itself, as one aggregate hash */

/*
 * FNV-1a over every output for endpoints in [-R, R]^2, in the order
 * x1, y1, x2, y2, form, Reduce, each record "x1,y1,x2,y2;t;r;<output>\n"
 * (null is written EXCEPTION:ArithmeticException). The expected values were
 * computed by running the ORIGINAL MoveableLine.Equation from classes.zip.
 */
const JAVA_HASH = { 4: 639598050, 6: 2585309134 };

function hashCases(R) {
  let h = 2166136261;
  for (let x1 = -R; x1 <= R; x1++)
    for (let y1 = -R; y1 <= R; y1++)
      for (let x2 = -R; x2 <= R; x2++)
        for (let y2 = -R; y2 <= R; y2++)
          for (let t = 0; t < 8; t++)
            for (let red = 0; red < 2; red++) {
              const s = C.equation({ p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }, t, !!red);
              const rec = `${x1},${y1},${x2},${y2};${t};${red};${s === null ? "EXCEPTION:ArithmeticException" : s}\n`;
              for (let i = 0; i < rec.length; i++) { h ^= rec.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
            }
  return h >>> 0;
}

equal("the 104,976 outputs for endpoints in [-4, 4]^2 match the original applet", hashCases(4), JAVA_HASH[4]);
equal("the 456,976 outputs for endpoints in [-6, 6]^2 match the original applet", hashCases(6), JAVA_HASH[6]);

/* ---------------------- 5. every printed equation is the line it names */

/*
 * A small parser for the applet's printed equations (numbers, x, y, + - / and
 * brackets, with implicit multiplication as in "4(y - 2)" and "2/4 x"). It
 * returns the equation as a linear expression L(x, y) = left - right, or null
 * for the parametric form, which is checked separately.
 */
function linearExpression(text) {
  const eq = text.indexOf(" = ");
  if (eq < 0) return null;
  const left = parseSide(text.slice(0, eq));
  const right = parseSide(text.slice(eq + 3));
  if (!left || !right) return null;
  return { x: left.x - right.x, y: left.y - right.y, c: left.c - right.c };
}

function parseSide(src) {
  const tokens = src.match(/\d+\.?\d*|\.\d+|[xy()+\-/]/g);
  if (!tokens) return null;
  let i = 0;
  const constant = (v) => ({ x: 0, y: 0, c: v });
  const scale = (e, k) => ({ x: e.x * k, y: e.y * k, c: e.c * k });
  function expr() {
    let v = term();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++];
      const r = term();
      v = op === "+" ? { x: v.x + r.x, y: v.y + r.y, c: v.c + r.c } : { x: v.x - r.x, y: v.y - r.y, c: v.c - r.c };
    }
    return v;
  }
  function term() {
    let v = unary();
    while (i < tokens.length && (tokens[i] === "/" || tokens[i] === "(" || tokens[i] === "x" || tokens[i] === "y" || /^[\d.]/.test(tokens[i]))) {
      if (tokens[i] === "/") {
        i++;
        const r = unary();
        if (r.x !== 0 || r.y !== 0 || r.c === 0) return { x: NaN, y: NaN, c: NaN };
        v = scale(v, 1 / r.c);
      } else {
        const r = unary();
        if (v.x === 0 && v.y === 0) v = scale(r, v.c);
        else if (r.x === 0 && r.y === 0) v = scale(v, r.c);
        else return { x: NaN, y: NaN, c: NaN };
      }
    }
    return v;
  }
  function unary() {
    if (tokens[i] === "-") {
      i++;
      const v = unary();
      return { x: -v.x, y: -v.y, c: -v.c };
    }
    return primary();
  }
  function primary() {
    const t = tokens[i++];
    if (t === "(") { const v = expr(); i++; return v; }
    if (t === "x") return { x: 1, y: 0, c: 0 };
    if (t === "y") return { x: 0, y: 1, c: 0 };
    return constant(Number(t));
  }
  const v = expr();
  return i === tokens.length ? v : null;
}

const PARAMETRIC = /^\(x, y\) = \((-?\d+), (-?\d+)\) \+ t\((-?\d+), (-?\d+)\)$/;

{
  const r = rng(2024);
  let parsed = 0, onLine = 0, failed = 0, parametric = 0, parametricOk = 0;
  const offLine = [];
  for (let k = 0; k < 400; k++) {
    const line = {
      p1: { x: Math.round((r() - 0.5) * 24), y: Math.round((r() - 0.5) * 24) },
      p2: { x: Math.round((r() - 0.5) * 24), y: Math.round((r() - 0.5) * 24) },
    };
    for (let t = 0; t < 8; t++) {
      for (const red of [false, true]) {
        const s = C.equation(line, t, red);
        if (s === null) continue;
        if (t === 6) {
          const m = PARAMETRIC.exec(s);
          parametric++;
          if (!m) { failed++; continue; }
          const [, a, b, u, v] = m.map(Number);
          const cross = (line.p2.x - line.p1.x) * v - (line.p2.y - line.p1.y) * u;
          const side = (line.p1.x - a) * v - (line.p1.y - b) * u;
          if (cross === 0 && side === 0) parametricOk++;
          continue;
        }
        const f = linearExpression(s);
        if (!f) { failed++; continue; }
        parsed++;
        /* The normalized form is the exact equation with its coefficients
         * rounded to 2 decimals, so its residual grows with the point. */
        const at = (p) => {
          const tol = t === 2 ? 0.0051 * (Math.abs(p.x) + Math.abs(p.y) + 1) : 1e-9;
          return Math.abs(f.x * p.x + f.y * p.y + f.c) <= tol;
        };
        if (at(line.p1) && at(line.p2)) onLine++;
        else offLine.push({ t, line });
      }
    }
  }
  equal(`every parsed equation passes through both of its points (${parsed} equations, 400 random lines)`, onLine, parsed - offLine.length);
  check("no printed equation failed to parse", failed === 0);
  check(`every parametric form names a point on its line and a parallel direction (${parametric} forms)`, parametricOk === parametric);
  /* The one exception is the applet's intercept form for a line through the
   * origin: it prints A x + |B| y = 0 with a sign chosen from B before the
   * absolute value, so the printed line is sometimes a different line. */
  check("the only equations that miss their line are intercept forms of lines through the origin",
    offLine.length > 0 && offLine.every((o) => o.t === 3 && o.line.p1.x * o.line.p2.y - o.line.p1.y * o.line.p2.x === 0));
  equal("e.g. the line through (0, 0) and (-4, -5): the applet's intercept form says 5x + 4y = 0, which (-4, -5) does not satisfy",
    [C.equation({ p1: { x: 0, y: 0 }, p2: { x: -4, y: -5 } }, 3, false), 5 * -4 + 4 * -5], ["5x + 4y = 0", -40]);
}

/* ------------------------------------ 6. the page's claims, one by one */

{
  /* "A^2 + B^2 = 1" for the normalized form, "approximately" because of rounding. */
  let maxErr = 0, maxDecimals = 0;
  for (let x1 = -6; x1 <= 6; x1++)
    for (let y1 = -6; y1 <= 6; y1++)
      for (let x2 = -6; x2 <= 6; x2++)
        for (let y2 = -6; y2 <= 6; y2++) {
          const s = C.equation({ p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }, 2, false);
          const m = /^(-?[.\d]+)x ([+-]) ([.\d]+)y ([+-]) ([.\d]+) = 0$/.exec(s);
          if (!m) { maxErr = Infinity; continue; }
          const A = Number(m[1]), B = Number(m[3]);
          if (A === 0 && B === 0) continue; // the degenerate line prints 0x - 0y + 0 = 0
          maxErr = Math.max(maxErr, Math.abs(A * A + B * B - 1));
          for (const c of [m[1], m[3], m[5]]) {
            const dot = c.indexOf(".");
            if (dot >= 0) maxDecimals = Math.max(maxDecimals, c.length - dot - 1);
          }
        }
  check("normalized coefficients satisfy A^2+B^2 = 1 to within 0.011 (it is only approximate)", maxErr <= 0.011, `max error ${maxErr}`);
  equal("the applet rounds normalized coefficients to 2 decimals, not the page's 6", maxDecimals, 2);

  /* "With the Reduce box checked, the equation appears in its simplest form." */
  const vertical = { p1: { x: 1, y: 1 }, p2: { x: 1, y: 5 } };
  equal("Reduce does not make x/1 simpler: the intercept form of a vertical line still says x/1 = 1",
    C.equation(vertical, 3, true), "x/1 = 1");
  let primitive = true, lowestTerms = true;
  for (let x1 = -6; x1 <= 6; x1++)
    for (let y1 = -6; y1 <= 6; y1++)
      for (let x2 = -6; x2 <= 6; x2++)
        for (let y2 = -6; y2 <= 6; y2++) {
          if (x1 === x2 && y1 === y2) continue;
          const line = { p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } };
          const gen = C.equation(line, 1, true);
          const m = /^(-?\d+)x ([+-]) (\d+)y ([+-]) (\d+) = 0$/.exec(gen);
          if (!m) { primitive = false; continue; }
          const A = Number(m[1]), B = Number(m[3]) * (m[2] === "+" ? 1 : -1), K = Number(m[5]) * (m[4] === "+" ? 1 : -1);
          if (C.gcd(C.gcd(Math.abs(A), Math.abs(B)), Math.abs(K)) !== 1) primitive = false;
          const slope = C.equation(line, 4, true);
          const fm = /^(-?\d+)\/(-?\d+)/.exec(slope);
          if (fm && C.gcd(Number(fm[1]), Number(fm[2])) !== 1) lowestTerms = false;
        }
  check("Reduce leaves the general form with no common factor", primitive);
  check("Reduce leaves the fractions of the point-slope form in lowest terms", lowestTerms);

  /* The page's two-point formula and its "x = x1" shortcut. */
  let pageFormula = true, twoPointShortcut = false, othersShortcut = true;
  for (let x1 = -5; x1 <= 5; x1++)
    for (let y1 = -5; y1 <= 5; y1++)
      for (let x2 = -5; x2 <= 5; x2++)
        for (let y2 = -5; y2 <= 5; y2++) {
          if (x1 === x2 && y1 === y2) continue;
          const line = { p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } };
          if (x1 !== x2) {
            /* the page's y = y1 + (y2-y1)/(x2-x1) (x-x1) at a third point */
            const f = linearExpression(C.equation(line, 0, false));
            const x = x1 + 2, y = y1 + ((y2 - y1) / (x2 - x1)) * (x - x1);
            if (!f || Math.abs(f.x * x + f.y * y + f.c) > 1e-9) pageFormula = false;
          }
          if (x1 === x2) {
            /* the page says the two-point form becomes x = x1; it does not */
            if (/^x = /.test(C.equation(line, 0, false))) twoPointShortcut = true;
            for (const t of [4, 5, 7]) if (C.equation(line, t, false) !== `x = ${x1}`) othersShortcut = false;
          }
        }
  check("the applet's two-point form agrees with the page's formula when x1 != x2", pageFormula);
  check("the page says a vertical line's equation simplifies to x = x1; the two-point form does not do it", !twoPointShortcut);
  check("point-slope, slope-intercept and implicit do print x = x1 for a vertical line", othersShortcut);

  /* General equation: "A, B are not both 0". */
  equal("for two equal points the general form is 0x - 0y + 0 = 0, so A and B ARE both 0 there",
    C.equation({ p1: { x: 2, y: 2 }, p2: { x: 2, y: 2 } }, 1, false), "0x - 0y + 0 = 0");

  /* Coincident points: the applet throws exactly for the reduced forms that divide by gcd(0,0). */
  const throws = [];
  for (let t = 0; t < 8; t++) {
    if (C.equation({ p1: { x: 2, y: 2 }, p2: { x: 2, y: 2 } }, t, true) === null) throws.push(t);
  }
  equal("a degenerate line is undefined (the applet throws) exactly in reduced forms 0, 1, 2, 3, 6", throws, [0, 1, 2, 3, 6]);

  /* Slope-intercept is unique: the same line from swapped points gives the same equation. */
  let unique = true;
  for (let x1 = -5; x1 <= 5; x1++)
    for (let y1 = -5; y1 <= 5; y1++)
      for (let x2 = -5; x2 <= 5; x2++)
        for (let y2 = -5; y2 <= 5; y2++) {
          if (x1 === x2) continue;
          const a = C.equation({ p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }, 5, true);
          const b = C.equation({ p1: { x: x2, y: y2 }, p2: { x: x1, y: y1 } }, 5, true);
          if (a !== b) unique = false;
        }
  check("the slope-intercept form is the same whichever point is dragged first", unique);
}

/* ------------------------------------------ 7. the position and its moves */

{
  const s = C.start();
  equal("selecting an existing line changes the selection", C.selectLine(s, 0).selected, 0);
  check("selecting a line that is not there is refused", C.selectLine(s, 3) === s && C.selectLine(s, -1) === s);
  const d = C.duplicateLine(s);
  equal("Duplicate makes a copy and selects it", [d.lines.length, d.selected, d.lines[1]], [2, 1, s.lines[0]]);
  check("the copy is a copy, not the same object", d.lines[1] !== s.lines[0] && d.lines[1].p1 !== s.lines[0].p1);
  equal("Remove last keeps at least one line", C.removeLastLine(s).lines.length, 1);
  equal("Remove last drops the last line and fixes the selection", [C.removeLastLine(C.duplicateLine(s)).lines.length, C.removeLastLine(C.duplicateLine(s)).selected], [1, 0]);
  const m1 = C.moveEndpoint(s, 0, "p1", 2, 3);
  equal("moving an endpoint moves only that endpoint", [m1.lines[0].p1, m1.lines[0].p2], [{ x: 1, y: 3 }, s.lines[0].p2]);
  equal("moving a line moves both endpoints", C.moveLine(s, 0, -1, 1).lines[0], { p1: { x: -2, y: 1 }, p2: { x: 2, y: 3 } });
  check("moving an endpoint of a missing line, or to a bad name, is refused", C.moveEndpoint(s, 5, "p1", 1, 1) === s && C.moveEndpoint(s, 0, "p3", 1, 1) === s);
  check("a move returns a new position and leaves the old one alone", s.lines[0].p1.x === -1 && m1 !== s);
  const o = C.setOption(s, "axes", { tick: 20 });
  equal("setOption merges the axes", o.axes, { originX: 150, originY: 250, tick: 20, minTick: 15 });

  /* Board coordinates <-> model coordinates. */
  let roundTrip = true;
  for (let x = -8; x <= 8; x++)
    for (let y = -8; y <= 8; y++) {
      const p = C.modelToReal(s.axes, { x, y });
      const back = C.nearest(s.axes, p);
      if (back.x !== x || back.y !== y) roundTrip = false;
    }
  check("model -> board -> nearest model is the identity on grid points", roundTrip);
  equal("the origin is a board point", C.modelToReal(s.axes, { x: 0, y: 0 }), { x: 150, y: 250 });
  equal("one grid step right is one tick, one grid step up is one tick", C.modelToReal(s.axes, { x: 1, y: 1 }), { x: 180, y: 220 });

  /* The equation of the selected line, and of nothing. */
  equal("the selected line's equation is the form's", C.selectedEquation(s), C.equation(s.lines[0], 0, false));
  equal("with no selection there is no equation", C.selectedEquation({ ...s, selected: null }), null);

  /* Slope and intercepts. */
  equal("the slope of the first line", C.slope(s.lines[0]), 0.5);
  equal("a vertical line has no slope", C.slope({ p1: { x: 1, y: 0 }, p2: { x: 1, y: 5 } }), null);
  equal("the intercepts of y = x/2 + 1/2", C.intercepts(s.lines[0]), { x: -1, y: 0.5 });
}

done("linear-func");

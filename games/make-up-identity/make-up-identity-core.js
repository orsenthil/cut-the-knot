"use strict";

/*
 * Make An Identity, from Alexander Bogomolny's MakeUpIdentity applet.
 *
 * Ten arithmetic puzzles: a row of digits and a target, and you insert
 * +, -, *, / (and brackets, depending on the symbol set) into the gaps so the
 * row becomes an identity. The applet's ExpressionCreator builds each row
 * from random digit chunks, fixes the target to the value of the expression
 * (or retries until the value lies between Min and Max), and ArithmeticString
 * keeps the row as a StringBuffer of characters that the player edits.
 *
 * This file transcribes that logic as plain data: the expression generator,
 * the target-fixing Augment helpers, the arithmetic evaluator (the grammar
 * of CTKFormulaParser), and the row buffer operations. The page owns the DOM.
 *
 * One detail worth knowing: the evaluator's lexer skips spaces but does not
 * merge digit runs across them, so "1 2 3" is three numbers and does not
 * parse; pressing Shrink joins the digits into "123" first. That is the
 * applet's behaviour and is kept.
 */

const MakeUpIdentityCore = (() => {
  /* The applet's five symbol tables, in SetSelection order (WhichSelection). */
  const SELECTIONS = [
    [" ", "(", ")", "+", "-", "*", "/", "^"],
    [" ", "+", "-"],
    [" ", "(", ")", "+", "-", "*", "/"],
    [" ", "+", "-", "*", "/"],
    [" ", "(", ")", "+", "-", "*", "/", "^", "."],
  ];

  const COUNT = 10;

  /* ArithmeticString's static defaults, and ExpressionCreator.HowManyOps. */
  const DEFAULTS = { min: 0, max: 20, nDigits: 6, ops: 1, selection: 3 };

  /* ExpressionCreator$Term.Below10, the digit pairs of OneOnOne. */
  const BELOW_10 = [[2, 2], [3, 3], [4, 4], [4, 2], [5, 5], [6, 6], [6, 3], [7, 7], [8, 8], [8, 4], [9, 9], [9, 3]];

  /** A small seeded PRNG, so a run can be repeated in a test. */
  function createRng(seed) {
    let a = (Number(seed) >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* -------------------------------------------------- expression evaluation */

  /*
   * CTKFormulaParser's grammar, over the token stream its lexer makes:
   *   sum     -> term (('+'|'-') term)*
   *   term    -> exp (('*'|'/') exp)*
   *   exp     -> unary ('^' exp)?        (right associative)
   *   unary   -> ('-'|'+') unary | element
   *   element -> number | '(' sum ')'
   * The lexer skips spaces and takes the longest run of digits (with an
   * optional decimal part) as one number, so two numbers with only a space
   * between them are two tokens and the parse fails.
   */
  function tokenize(text) {
    const s = String(text);
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " " || c === "\t" || c === "\r" || c === "\n") { i++; continue; }
      if (c >= "0" && c <= "9") {
        let j = i;
        while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
        if (s[j] === "." && s[j + 1] >= "0" && s[j + 1] <= "9") {
          j++;
          while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
        }
        tokens.push({ t: "num", v: Number(s.slice(i, j)) });
        i = j;
        continue;
      }
      if ("+-*/^()".includes(c)) { tokens.push({ t: c }); i++; continue; }
      tokens.push({ t: "bad", c });
      i++;
    }
    return tokens;
  }

  /** The value of an expression, or null when it does not parse. */
  function evaluate(text) {
    const tokens = tokenize(text);
    let i = 0;
    function sum() {
      let v = term();
      if (v === null) return null;
      while (i < tokens.length && (tokens[i].t === "+" || tokens[i].t === "-")) {
        const op = tokens[i++].t;
        const w = term();
        if (w === null) return null;
        v = op === "+" ? v + w : v - w;
      }
      return v;
    }
    function term() {
      let v = exp();
      if (v === null) return null;
      while (i < tokens.length && (tokens[i].t === "*" || tokens[i].t === "/")) {
        const op = tokens[i++].t;
        const w = exp();
        if (w === null) return null;
        v = op === "*" ? v * w : v / w;
      }
      return v;
    }
    function exp() {
      const v = unary();
      if (v === null) return null;
      if (i < tokens.length && tokens[i].t === "^") {
        i++;
        const w = exp();
        if (w === null) return null;
        return Math.pow(v, w);
      }
      return v;
    }
    function unary() {
      if (i < tokens.length && tokens[i].t === "-") { i++; const v = unary(); return v === null ? null : -v; }
      if (i < tokens.length && tokens[i].t === "+") { i++; return unary(); }
      return element();
    }
    function element() {
      if (i >= tokens.length) return null;
      const tok = tokens[i];
      if (tok.t === "num") { i++; return tok.v; }
      if (tok.t === "(") {
        i++;
        const v = sum();
        if (v === null || !tokens[i] || tokens[i].t !== ")") return null;
        i++;
        return v;
      }
      return null;
    }
    const v = sum();
    return v === null || i !== tokens.length ? null : v;
  }

  /** Double.intValue(): truncate, NaN is 0, the infinities are the int ends. */
  function intValue(v) {
    if (v === null || Number.isNaN(v)) return 0;
    if (v >= 2147483647) return 2147483647;
    if (v <= -2147483648) return -2147483648;
    return Math.trunc(v);
  }

  /** ExpressionCreator.Evaluate: the int value, or -1 when it does not parse. */
  function evaluateInt(text) {
    const v = evaluate(text);
    return v === null ? -1 : intValue(v);
  }

  /** The digits of an expression, in order (ArithmeticString's buffer content). */
  function digitsOf(expression) {
    return String(expression).replace(/[^0-9]/g, "");
  }

  /** ExpressionCreator.NumOfDigits. */
  function numDigits(v) {
    return v < 10 ? 1 : v < 100 ? 2 : v < 1000 ? 3 : 4;
  }

  /* -------------------------------------------------------- term generator */

  /* Each function below is one method of ExpressionCreator$Term. */

  function generate1(rng, allowZero) {
    return String(allowZero ? Math.floor(rng() * 10) : 1 + Math.floor(rng() * 9));
  }

  function oneOnOne(rng) {
    const pair = BELOW_10[Math.floor(rng() * BELOW_10.length)];
    return pair[0] + "/" + pair[1];
  }

  function times(rng) {
    return 1 + Math.floor(rng() * 9) + "*" + (1 + Math.floor(rng() * 9));
  }

  function twoPlus(rng) {
    return 1 + Math.floor(rng() * 9) + "+" + Math.floor(rng() * 10);
  }

  function twoMinus2(rng) {
    const a = 1 + Math.floor(rng() * 5);
    return a + "-" + Math.floor(rng() * (10 - a));
  }

  function twoMinus3(rng) {
    const a = 5 + Math.floor(rng() * 5);
    const b = 5 + Math.floor(rng() * 5);
    return a + "+" + b + "-" + (a + b);
  }

  function generate2(rng, ops) {
    const r = rng();
    if (ops > 0) {
      if (r < 0.2) return String(10 + Math.floor(rng() * 90));
      if (r < 0.4) return oneOnOne(rng);
      if (r < 0.6) return twoPlus(rng);
      if (r < 0.8) return twoMinus2(rng);
      return times(rng);
    }
    if (r < 0.2) return String(10 + Math.floor(rng() * 90));
    if (r < 0.6) return twoMinus2(rng);
    return twoPlus(rng);
  }

  function generate3(rng, ops) {
    if (ops > 0) {
      if (rng() < 0.5) return twoPlus(rng) + "*" + generate1(rng, false);
      if (rng() < 0.5) return twoMinus3(rng);
      return twoMinus2(rng) + "*" + generate1(rng, false);
    }
    return twoMinus3(rng);
  }

  function generateTerm(rng, ops, count) {
    if (count === 3) return generate3(rng, ops);
    if (count === 2) return generate2(rng, ops);
    return generate1(rng, false);
  }

  /* ------------------------------------------------------- target fixing */

  /* IsInAddtableUp: a and b from 9 down to 1. */
  function isInAddtableUp(op, delta) {
    for (let a = 9; a >= 1; a--) {
      for (let b = 9; b >= 1; b--) {
        if (delta === a + b) return op + "(" + a + "+" + b + ")";
      }
    }
    return null;
  }

  /* IsInAddtableDown: a 1..9, b 0..9. */
  function isInAddtableDown(op, delta) {
    for (let a = 1; a <= 9; a++) {
      for (let b = 0; b <= 9; b++) {
        if (delta === a + b) return op + "(" + a + "+" + b + ")";
      }
    }
    return null;
  }

  function isInAddtable(rng, op, delta) {
    return rng() < 0.5 ? isInAddtableUp(op, delta) : isInAddtableDown(op, delta);
  }

  /* IsInMultableUp: a, b 1..9 ascending. */
  function isInMultableUp(op, delta) {
    for (let a = 1; a <= 9; a++) {
      for (let b = 1; b <= 9; b++) {
        if (delta === a * b) return op + a + "*" + b;
      }
    }
    return null;
  }

  /* IsInMultableDown: a, b 9..1 descending. */
  function isInMultableDown(op, delta) {
    for (let a = 9; a >= 1; a--) {
      for (let b = 9; b >= 1; b--) {
        if (delta === a * b) return op + a + "*" + b;
      }
    }
    return null;
  }

  function isInMultable(rng, op, delta) {
    return rng() < 0.5 ? isInMultableUp(op, delta) : isInMultableDown(op, delta);
  }

  /* IsInAddtable3: a, b, c 1..9 in that nesting order. */
  function isInAddtable3(op, delta) {
    const l = op === "-" ? "(" : "";
    const r = op === "-" ? ")" : "";
    for (let a = 1; a <= 9; a++) {
      for (let b = 1; b <= 9; b++) {
        for (let c = 1; c <= 9; c++) {
          if (delta === a + b + c) return op + l + a + "+" + b + "+" + c + r;
          if (delta === a + c - b) return op + l + a + "+" + c + "-" + b + r;
          if (delta === a - (c - b)) return op + l + a + "-(" + c + "-" + b + ")" + r;
        }
      }
    }
    return null;
  }

  /* IsInMultable3Up: m 1..9; c from a, d from b, each over eight values. */
  function isInMultable3Up(rng, op, delta) {
    const a = Math.floor(rng() * 3);
    const b = Math.floor(rng() * 3);
    for (let m = 1; m <= 9; m++) {
      for (let c = a; c < 8 + a; c++) {
        for (let d = b; d < 8 + b; d++) {
          if (delta === m * (d + c)) return op + m + "*(" + d + "+" + c + ")";
          if (delta === m * (d - c)) return op + m + "*(" + d + "-" + c + ")";
        }
      }
    }
    return null;
  }

  /* IsInMultable3Down: the same with m from 9 down to 1. */
  function isInMultable3Down(rng, op, delta) {
    const a = Math.floor(rng() * 3);
    const b = Math.floor(rng() * 3);
    for (let m = 9; m >= 1; m--) {
      for (let c = a; c < 8 + a; c++) {
        for (let d = b; d < 8 + b; d++) {
          if (delta === m * (c + d)) return op + m + "*(" + c + "+" + d + ")";
          if (delta === m * (d - c)) return op + m + "*(" + d + "-" + c + ")";
        }
      }
    }
    return null;
  }

  function isInMultable3(rng, op, delta) {
    return rng() < 0.5 ? isInMultable3Up(rng, op, delta) : isInMultable3Down(rng, op, delta);
  }

  /* AugmentWith2Digits: two more digits that carry the value to the target. */
  function augment2(rng, target, value, s) {
    let piece = null;
    if (rng() < 0.5) {
      piece = value <= target ? isInAddtable(rng, "+", target - value) : isInAddtable(rng, "-", value - target);
    }
    if (piece === null) {
      piece = value <= target ? isInMultable(rng, "+", target - value) : isInMultable(rng, "-", value - target);
    }
    if (piece === null) return null;
    if (piece[0] === "+") return piece.slice(1) + "+" + s;
    return s + piece;
  }

  /* AugmentWith3Digits: a factor, a divisor, or a three-digit patch. */
  function augment3(rng, target, value, s) {
    if (value < target && value !== 0 && rng() < 0.3) {
      const k = Math.trunc(target / value);
      if (k > 1 && numDigits(k) === 1) return augment2(rng, target, k * value, "(" + s + ")*" + k);
    }
    if (value > target && rng() < 0.3) {
      let q = 0;
      for (let d = 2; d < 9; d++) {
        if (value % d === 0 && numDigits(Math.abs(target - Math.trunc(value / d))) < 3) { q = d; break; }
      }
      if (q > 0) return augment2(rng, target, Math.trunc(value / q), "(" + s + ")/" + q);
    }
    let piece = null;
    if (rng() < 0.5) {
      piece = value <= target ? isInAddtable3("+", target - value) : isInAddtable3("-", value - target);
    }
    if (piece === null) {
      piece = value <= target ? isInMultable3(rng, "+", target - value) : isInMultable3(rng, "-", value - target);
    }
    return piece === null ? null : s + piece;
  }

  /* ------------------------------------------------------------- one row */

  /** One generated problem, or null when the applet would retry. */
  function makeOne(settings, rng) {
    const ops = settings.ops;
    const fixed = settings.min === settings.max;
    /* GetOne draws a random target here and never uses it; kept so a seeded
       run follows the applet's own random sequence. */
    rng();
    let n = settings.nDigits;
    const parts = [];
    while ((fixed && n > 3) || (!fixed && n > 0)) {
      if (rng() < 0.3 || n < 2) {
        parts.push(generate1(rng, n === settings.nDigits));
        n -= 1;
      } else if (rng() < 0.7) {
        parts.push(generateTerm(rng, ops, 2));
        n -= 2;
      } else if (n > 4 && ops > 0) {
        parts.push(generateTerm(rng, ops, 3));
        n -= 3;
      } else {
        parts.push(generate1(rng, false));
        n -= 1;
      }
    }
    for (let i = parts.length - 1; i > 0; i--) {
      let op;
      if (ops > 0) {
        if (rng() < 0.2) op = "*";
        else op = rng() < 0.5 ? "+" : "-";
      } else {
        op = rng() < 0.5 ? "+" : "-";
      }
      parts.splice(i, 0, op);
    }
    let expression = parts.join("");
    const value = evaluateInt(expression);
    if (fixed) {
      const augmented = n === 2
        ? augment2(rng, settings.max, value, expression)
        : augment3(rng, settings.max, value, expression);
      if (augmented === null) return null;
      expression = augmented;
      if (evaluateInt(expression) !== settings.max) return null;
    } else if (value < settings.min || value > settings.max) {
      return null;
    }
    return { digits: digitsOf(expression), target: evaluateInt(expression), solution: expression };
  }

  /** The applet's SortedVectorCI order: by target, ascending. */
  function generate(settings, rng) {
    const opts = normalize(settings);
    const random = rng || Math.random;
    const problems = [];
    for (let i = 0; i < COUNT; i++) {
      let problem = null;
      for (let tries = 0; tries < 20000 && problem === null; tries++) problem = makeOne(opts, random);
      if (problem === null) throw new Error("Could not make an identity with these settings");
      problems.push(problem);
    }
    problems.sort((a, b) => a.target - b.target);
    return problems;
  }

  /** Sane option values; the applet takes them from the page's parameters. */
  function normalize(settings) {
    const opts = Object.assign({}, DEFAULTS, settings || {});
    opts.min = Math.trunc(Number(opts.min) || 0);
    opts.max = Math.trunc(Number(opts.max) || 0);
    if (opts.min > opts.max) { const t = opts.min; opts.min = opts.max; opts.max = t; }
    opts.nDigits = Math.min(9, Math.max(3, Math.trunc(opts.nDigits) || 6));
    opts.ops = opts.ops ? 1 : 0;
    opts.selection = ((Math.trunc(opts.selection) % SELECTIONS.length) + SELECTIONS.length) % SELECTIONS.length;
    return opts;
  }

  /* ------------------------------------------------------------- the row */

  /** The buffer Strip leaves: a space before every digit and after the last. */
  function spaced(digits) {
    return (" " + digits.split("").join(" ") + " ").split("");
  }

  function start(settings, rng) {
    const opts = normalize(settings);
    const problems = generate(opts, rng).map((p) => ({
      digits: p.digits,
      target: p.target,
      solution: p.solution,
      buffer: spaced(p.digits),
    }));
    return { options: opts, problems, current: 0 };
  }

  function copyProblem(p) {
    return { digits: p.digits, target: p.target, solution: p.solution, buffer: p.buffer.slice() };
  }

  function copyState(state) {
    return {
      options: Object.assign({}, state.options),
      problems: state.problems.map(copyProblem),
      current: state.current,
    };
  }

  /** The whole row as the applet's Buffer string (spaces included). */
  function expressionOf(problem) {
    return problem.buffer.join("");
  }

  function valueOf(problem) {
    return intValue(evaluate(expressionOf(problem)));
  }

  /** ArithmeticString.Verify's mark: "!" an identity, "?" a broken row, "" otherwise. */
  function verify(problem) {
    const v = evaluate(expressionOf(problem));
    if (v === null) return "?";
    return intValue(v) === problem.target ? "!" : "";
  }

  function isSolved(problem) {
    return verify(problem) === "!";
  }

  function solvedCount(state) {
    return state.problems.filter(isSolved).length;
  }

  /** The applet's Help text: the solution the row was built from. */
  function helpOf(problem) {
    return problem.solution;
  }

  /** ArithmeticString.Replace: the buffer position takes a symbol of the set. */
  function setChar(state, row, index, ch) {
    const p = state.problems[row];
    if (!p || index < 0 || index >= p.buffer.length) return state;
    if (!SELECTIONS[state.options.selection].includes(ch)) return state;
    const next = copyState(state);
    next.problems[row].buffer[index] = ch;
    return next;
  }

  /** ArithmeticString.Expand: a space at every position of every row. */
  function expand(state) {
    const next = copyState(state);
    next.problems = next.problems.map((p) =>
      Object.assign({}, p, { buffer: (" " + p.buffer.join(" ") + " ").split("") }));
    return next;
  }

  /** ArithmeticString.Shrink: every space removed. */
  function shrink(state) {
    const next = copyState(state);
    next.problems = next.problems.map((p) =>
      Object.assign({}, p, { buffer: p.buffer.filter((c) => c !== " ") }));
    return next;
  }

  function select(state, row) {
    if (row < 0 || row >= state.problems.length) return state;
    const next = copyState(state);
    next.current = row;
    return next;
  }

  /** "done" once all ten rows are identities; a practice page has no loss. */
  function result(state) {
    return solvedCount(state) === state.problems.length ? "done" : null;
  }

  return {
    COUNT, SELECTIONS, DEFAULTS,
    createRng, tokenize, evaluate, intValue, evaluateInt, digitsOf,
    generate, start,
    expressionOf, valueOf, verify, isSolved, solvedCount, helpOf,
    setChar, expand, shrink, select, result,
  };
})();

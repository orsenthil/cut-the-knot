#!/usr/bin/env node
"use strict";

/*
 * Logic test for letter-counting/letter-counting-core.js.
 *
 *   node porting/check-letter-counting.mjs
 *
 * Sections:
 *   1. the start position, the two buttons and their 0..999 wrap-around;
 *   2. spelling every number 0..999 against a second, literal transcription of
 *      LetterCountingInteger.Verbalize;
 *   3. the sentence's pieces and letter counts against a second transcription
 *      of LetterCountingSentence (its constructor, InsertRelated, Count,
 *      CountInString, IsTrue and Iterate), over all 1,000,000 pairs;
 *   4. the page's claims, searched exhaustively: whether any pair makes the
 *      sentence true, what the famous pair is, and where iteration goes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("letter-counting/letter-counting-core.js", "LetterCountingCore");

/* ------------------------------ the applet's classes, transcribed a second time */

const Applet = (() => {
  /* LetterCountingInteger's static arrays. */
  const Tens = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const Units = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const Sins = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen"];

  /* LetterCountingSentence's own two arrays. */
  const Vowels = ["a", "e", "i", "o", "u"];
  const Consonants = ["b", "c", "d", "f", "g", "h", "j", "k", "l", "m", "n", "p", "q", "r",
    "s", "t", "v", "w", "x", "y", "z"];

  /* LetterCountingInteger.Verbalize, branch for branch, in vector order. */
  function verbalize(V) {
    const words = [];
    const S = String(V);
    const N = S.length;
    if (N === 1) {
      words.push(Units[V]);
      return words;
    }
    let H = 0;
    if (N === 3) H = Math.trunc(V / 100);
    const R = V - H * 100;
    if (R < 10) {
      if (R > 0) words.push(Units[R]);
    } else if (R < 20) {
      words.push(Sins[R - 10]);
    } else {
      const U = R % 10;
      const T = Math.trunc(R / 10);
      if (U !== 0) words.push(Units[U]);
      words.push(Tens[T - 2]);
    }
    if (H > 0) {
      words.push("hundred");
      words.push(Units[H]);
    }
    return words;
  }

  /* LetterCountingSentence.CountInString, loop for loop. */
  function countInString(text, letterCount) {
    for (let i = 0; i < text.length; i++) {
      const piece = text.substring(i, i + 1);
      let found = false;
      for (let k = 0; k < Vowels.length && !found; k++) {
        if (piece.toLowerCase() === Vowels[k]) {
          letterCount[0] += 1;
          found = true;
        }
      }
      for (let k = 0; k < Consonants.length && !found; k++) {
        if (piece.toLowerCase() === Consonants[k]) {
          letterCount[1] += 1;
          found = true;
        }
      }
    }
  }

  /*
   * One LetterCountingSentence: pieces with m_Named / m_Info, the integers
   * registered by InsertVerbals, and RemoveOldRelated / InsertRelated around
   * each verbalization. Built as the applet does, then asked for its count and
   * its truth; slow on purpose, so it is used on samples.
   */
  function sentence(template, values) {
    const m_Pieces = [];
    for (const token of template.split(/\s+/)) {
      if (!token) continue;
      if (token.charAt(0) === "@") {
        const name = token.substring(1, 2);
        const named = { name, value: values[Number(name)], related: [] };
        m_Pieces.push({ named, info: null, suffix: token.length === 2 ? null : token.substring(2) });
      } else {
        m_Pieces.push({ named: null, info: token, suffix: null });
      }
    }
    const integers = m_Pieces.filter((p) => p.named).map((p) => p.named);

    function findInteger(named) {
      return m_Pieces.findIndex((p) => p.named === named);
    }
    function removeOldRelated(named) {
      for (const word of named.related) {
        const at = m_Pieces.indexOf(word);
        if (at !== -1) m_Pieces.splice(at, 1);
      }
    }
    function valueChanged(named) {
      removeOldRelated(named);
      named.related = verbalize(named.value).map((text) => ({ named: null, info: text, suffix: null }));
      const at = findInteger(named);
      if (at !== -1) for (const word of named.related) m_Pieces.splice(at, 0, word);
    }
    function count() {
      const letterCount = [0, 0];
      for (const p of m_Pieces) if (p.info !== null) countInString(p.info, letterCount);
      return letterCount;
    }
    function isTrue() {
      const letterCount = count();
      for (const p of m_Pieces) {
        if (!p.named) continue;
        if (p.named.value !== letterCount[Number(p.named.name)]) return false;
      }
      return true;
    }
    function iterate() {
      const letterCount = count();
      const changed = [];
      for (const p of m_Pieces) {
        if (!p.named) continue;
        p.named.value = letterCount[Number(p.named.name)];
        changed.push(p.named);
      }
      for (const named of changed) valueChanged(named);
    }
    for (const named of integers) valueChanged(named);

    return {
      texts: () => m_Pieces.map((p) => p.info ?? `(${p.named.value})${p.suffix ?? ""}`),
      count,
      isTrue,
      iterate,
      values: () => integers.map((n) => n.value),
    };
  }

  return { verbalize, countInString, sentence };
})();

const pair = (v, c) => C.start({ values: [v, c] });
const TEMPLATES = [C.SENTENCES.composed, C.SENTENCES.contains];

/* --------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the applet's starting numbers", s.values, [123, 200]);
  equal("the page's sentence", s.sentence, "This sentence is composed of @0 vowels and @1 consonants.");
  equal("the applet's range", [s.min, s.max], [0, 999]);
  equal("the starting sentence as shown",
    C.pieces(s).map((p) => p.text).join(" "),
    "This sentence is composed of one hundred twenty three (123) vowels and two hundred (200) consonants.");
  equal("the starting counts", C.counts(s), [25, 49]);
  check("the start is not true", !C.isTrue(s));
  check("a demo is not over while it is not true", C.result(s) === null);
  equal("the orbit entry", C.simpleString(s), "(123)-(200)");

  equal("one click each way", [
    C.increase(pair(123, 200), 0).values,
    C.decrease(pair(123, 200), 0).values,
    C.increase(pair(123, 200), 1).values,
    C.decrease(pair(123, 200), 1).values,
  ], [[124, 200], [122, 200], [123, 201], [123, 199]]);

  equal("999 and one more wraps to 0", C.increase(pair(999, 5), 0).values, [0, 5]);
  equal("0 and one less wraps to 999", C.decrease(pair(0, 5), 0).values, [999, 5]);
  equal("the second number wraps too",
    [C.increase(pair(5, 999), 1).values, C.decrease(pair(5, 0), 1).values], [[5, 0], [5, 999]]);

  const before = JSON.stringify(s);
  C.increase(s, 0);
  C.decrease(s, 1);
  C.iterate(s);
  check("no function changes the position it is given", JSON.stringify(s) === before);

  const random = rng(11);
  let inRange = true, othersFixed = true;
  let t = C.start();
  for (let i = 0; i < 200; i++) {
    const which = random() < 0.5 ? 0 : 1;
    const other = t.values[1 - which];
    t = random() < 0.5 ? C.increase(t, which) : C.decrease(t, which);
    if (t.values[which] < 0 || t.values[which] > 999) inRange = false;
    if (t.values[1 - which] !== other) othersFixed = false;
  }
  check("200 clicks stay in 0..999", inRange);
  check("a click moves one number only", othersFixed);
}

/* ------------------------------------------------------------ 2. the spelling */

{
  let same = true;
  for (let v = 0; v <= 999; v++) {
    if (JSON.stringify(C.numberWords(v)) !== JSON.stringify(Applet.verbalize(v))) same = false;
  }
  check("every 0..999 spells as the applet's Verbalize does", same);

  equal("0", C.numberWords(0), ["zero"]);
  equal("5 is one word, not two", C.numberWords(5), ["five"]);
  equal("10 and 19 come from Sins", [C.numberWords(10), C.numberWords(19)], [["ten"], ["nineteen"]]);
  equal("20 is just a ten", C.numberWords(20), ["twenty"]);
  equal("23 is units then tens", C.numberWords(23), ["three", "twenty"]);
  equal("100 is hundred then the digit", C.numberWords(100), ["hundred", "one"]);
  equal("999", C.numberWords(999), ["nine", "ninety", "hundred", "nine"]);

  const allowed = new Set(["hundred",
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen",
    "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]);
  let known = true;
  for (let v = 0; v <= 999; v++) for (const w of C.numberWords(v)) if (!allowed.has(w)) known = false;
  check("every spelled word is one of the applet's words", known);
}

/* --------------------- 3. the pieces and the counts, against the applet's own method */

{
  // The whole piece sequence, for every value of each number, in both sentences.
  let same = true;
  for (const template of TEMPLATES) {
    for (let v = 0; v <= 999; v++) {
      for (const values of [[v, 0], [0, v]]) {
        const model = Applet.sentence(template, values);
        const mine = C.pieces(C.start({ sentence: template, values })).map((p) => p.text);
        if (JSON.stringify(model.texts()) !== JSON.stringify(mine)) same = false;
      }
    }
  }
  check("pieces match InsertRelated's reversal, for every number in both sentences", same);

  const named = C.pieces(pair(123, 200)).filter((p) => p.named !== null);
  equal("the bracketed number is the named piece", named.map((p) => [p.text, p.named]),
    [["(123)", 0], ["(200)", 1]]);
}

/* The applet's count of a whole sentence, per template and number, with the
   fixed words counted once. The core's side uses its own exported spelling
   and letter counting, so both sides can be compared over every pair without
   building a sentence a million times. C.counts itself is checked against
   this on samples below. */
  const appletPerNumber = [];
  for (let v = 0; v <= 999; v++) {
    const n = [0, 0];
    for (const w of Applet.verbalize(v)) Applet.countInString(w, n);
    appletPerNumber.push(n);
  }
  const appletFixed = TEMPLATES.map((template) => {
    const n = [0, 0];
    for (const w of template.replace(/@[01]/g, "").split(/\s+/)) if (w) Applet.countInString(w, n);
    return n;
  });
  equal("the words that are always there, counted", appletFixed, [[15, 28], [13, 26]]);

  const corePerNumber = [];
  for (let v = 0; v <= 999; v++) {
    const n = [0, 0];
    for (const w of C.numberWords(v)) {
      const k = C.letters(w);
      n[0] += k[0];
      n[1] += k[1];
    }
    corePerNumber.push(n);
  }
  const coreFixed = TEMPLATES.map((template) => {
    const n = [0, 0];
    for (const w of template.replace(/@[01]/g, "").split(/\s+/)) if (w) {
      const k = C.letters(w);
      n[0] += k[0];
      n[1] += k[1];
    }
    return n;
  });
  equal("the core counts the fixed words the same", coreFixed, appletFixed);

  const appletCount = (t, v, c) => [appletFixed[t][0] + appletPerNumber[v][0] + appletPerNumber[c][0],
    appletFixed[t][1] + appletPerNumber[v][1] + appletPerNumber[c][1]];
  const coreCount = (t, v, c) => [coreFixed[t][0] + corePerNumber[v][0] + corePerNumber[c][0],
    coreFixed[t][1] + corePerNumber[v][1] + corePerNumber[c][1]];

  let countsSame = true;
  for (let t = 0; t < TEMPLATES.length && countsSame; t++) {
    for (let v = 0; v <= 999 && countsSame; v++) {
      for (let c = 0; c <= 999 && countsSame; c++) {
        if (JSON.stringify(coreCount(t, v, c)) !== JSON.stringify(appletCount(t, v, c))) countsSame = false;
      }
    }
  }
  check("counts agree over all 2,000,000 pairs", countsSame);

  // C.counts is exactly that sum, for every v and for a spread of pairs.
  let composed = true;
  for (let t = 0; t < TEMPLATES.length; t++) {
    for (let v = 0; v <= 999; v++) {
      if (JSON.stringify(C.counts(C.start({ sentence: TEMPLATES[t], values: [v, 0] })))
        !== JSON.stringify(coreCount(t, v, 0))) composed = false;
      if (JSON.stringify(C.counts(C.start({ sentence: TEMPLATES[t], values: [0, v] })))
        !== JSON.stringify(coreCount(t, 0, v))) composed = false;
    }
  }
  const random = rng(5);
  for (let i = 0; i < 5000; i++) {
    const v = Math.floor(random() * 1000), c = Math.floor(random() * 1000);
    const t = i % 2;
    if (JSON.stringify(C.counts(C.start({ sentence: TEMPLATES[t], values: [v, c] })))
      !== JSON.stringify(coreCount(t, v, c))) composed = false;
  }
  check("C.counts is the sum of the pieces, for every single number and 5,000 pairs", composed);

  // And the literal model, through its own objects, on a sample.
  let sampleSame = true;
  for (let i = 0; i < 200; i++) {
    const v = Math.floor(random() * 1000), c = Math.floor(random() * 1000);
    for (const template of TEMPLATES) {
      const model = Applet.sentence(template, [v, c]);
      const s = C.start({ sentence: template, values: [v, c] });
      if (JSON.stringify(model.count()) !== JSON.stringify(C.counts(s))) sampleSame = false;
      if (model.isTrue() !== C.isTrue(s)) sampleSame = false;
    }
  }
  check("200 random pairs agree on count and truth with the object model", sampleSame);

  // Iteration: the model and the core walk the same path.
  let iterSame = true;
  for (let seed = 1; seed <= 40; seed++) {
    const r = rng(seed);
    const values = [Math.floor(r() * 1000), Math.floor(r() * 1000)];
    const template = TEMPLATES[seed % 2];
    const model = Applet.sentence(template, values.slice());
    let s = C.start({ sentence: template, values });
    for (let step = 0; step < 8; step++) {
      model.iterate();
      s = C.iterate(s);
      if (JSON.stringify(model.values()) !== JSON.stringify(s.values)) iterSame = false;
    }
  }
  check("40 starts iterate step for step like the applet", iterSame);

/* ------------------------------------------------------ 4. the page's claims */

{
  // "Can you find a pair of integers that would make the sentence correct?"
  // With the applet counting the spelled numbers too, there is no such pair.
  for (let t = 0; t < TEMPLATES.length; t++) {
    const solutions = [];
    for (let v = 0; v <= 999; v++) for (let c = 0; c <= 999; c++) {
      const n = coreCount(t, v, c);
      if (n[0] === v && n[1] === c) solutions.push([v, c]);
    }
    equal(`no pair makes "${TEMPLATES[t].slice(0, 24)}..." true`, solutions, []);
  }
  // C.isTrue is exactly that comparison, on a spread of pairs.
  {
    const r = rng(9);
    let same = true;
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(r() * 1000), c = Math.floor(r() * 1000);
      const n = coreCount(i % 2, v, c);
      const s = C.start({ sentence: TEMPLATES[i % 2], values: [v, c] });
      const truth = n[0] === v && n[1] === c;
      if (C.isTrue(s) !== truth) same = false;
      if (C.result(s) !== (truth ? "done" : null)) same = false;
    }
    check("C.isTrue is 'both numbers equal the counts', and result follows it, for 5,000 pairs", same);
  }

  // The pair everybody quotes works only if the spelled numbers are NOT
  // counted: then the sentence is true exactly when both numbers equal the
  // count of the fixed words, 15/28 ("is composed of") or 13/26 ("contains").
  // The applet does count them, so it never says "Which is true!".
  check("15 and 28 is not true in the applet", !C.isTrue(pair(15, 28)));
  check("13 and 26 is not true in the applet",
    !C.isTrue(C.start({ sentence: C.SENTENCES.contains, values: [13, 26] })));

  // Iterate from the start: it falls into a short cycle, never a fixed point.
  const walk = (template, steps) => {
    let s = C.start({ sentence: template });
    const out = [s.values.slice()];
    for (let i = 0; i < steps; i++) {
      s = C.iterate(s);
      out.push(s.values.slice());
    }
    return out;
  };
  equal("the page's sentence from the start", walk(C.SENTENCES.composed, 4),
    [[123, 200], [25, 49], [21, 41], [21, 39], [21, 41]]);
  equal("the other sentence from the start", walk(C.SENTENCES.contains, 6),
    [[123, 200], [23, 47], [19, 41], [20, 35], [17, 38], [20, 39], [17, 38]]);

  /* The whole map v,c -> counts, for both sentences: nothing is a fixed
     point, every start reaches a cycle, and the cycles are short. */
  for (const [t, template] of TEMPLATES.entries()) {
    const N = 1000;
    const map = new Int32Array(N * N);
    for (let v = 0; v < N; v++) for (let c = 0; c < N; c++) {
      const n = coreCount(t, v, c);
      map[v * N + c] = n[0] * N + n[1];
    }
    const lengths = new Map();
    let fixedPoints = 0;
    const stamp = new Int8Array(N * N); // 0 new, 1 in this walk, 2 settled
    for (let s0 = 0; s0 < N * N; s0++) {
      if (stamp[s0] === 2) continue;
      const path = [];
      let x = s0;
      while (stamp[x] === 0) {
        stamp[x] = 1;
        path.push(x);
        x = map[x];
      }
      // A 1 belongs to this walk, so x closes a cycle found for the first time.
      if (stamp[x] === 1) {
        const period = path.length - path.indexOf(x);
        lengths.set(period, (lengths.get(period) ?? 0) + 1);
        if (period === 1) fixedPoints++;
      }
      for (const p of path) stamp[p] = 2;
    }
    equal(`no fixed point anywhere in "${template.slice(0, 24)}..."`, fixedPoints, 0);
    equal(`the cycles of "${template.slice(0, 24)}..."`,
      [...lengths.entries()].sort((a, b) => a[0] - b[0]),
      t === 0 ? [[2, 2], [3, 2]] : [[2, 2]]);
  }

  // Auto can never stop, so the applet's "Which is true!" message is unreachable.
  let anyTrue = false;
  for (let t = 0; t < TEMPLATES.length && !anyTrue; t++) {
    for (let v = 0; v <= 999 && !anyTrue; v++) for (let c = 0; c <= 999 && !anyTrue; c++) {
      const n = coreCount(t, v, c);
      if (n[0] === v && n[1] === c) anyTrue = true;
    }
  }
  check('the "Which is true!" message can never appear', !anyTrue);
}

done("letter-counting");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for hidden-word/hidden-word-core.js.
 *
 *   node porting/check-hidden-word.mjs
 *
 * The applet's one surviving page is cut-the-knot's Addition10, five
 * arithmetic word problems with a HiddenWord answer blank in each. What the
 * page builds each blank's "Selection" from is a PHP function the public page
 * does not show, so the port writes the selections itself; everything the
 * page and the applet do say is checked here:
 *
 *   1. a second, literal transcription of the applet's Word constructor and
 *      popup menu, compared with the core over every awkward selection and a
 *      fuzz of more;
 *   2. the drawing and dialog arithmetic over the whole small range;
 *   3. the rules and the quirks: no repeat, an unreachable hidden word, the
 *      tally, the dialog, and picking a right word twice;
 *   4. the page's five problems: small numbers, one repeated word each, and
 *      that word is the sum the problem asks for.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("hidden-word/hidden-word-core.js", "HiddenWordCore");

/* -------------------- 1. the same answers as the applet's own method ------ */

/* java.util.StringTokenizer(s, "|"), returnDelims false: runs of non-| text,
   empty tokens skipped. */
class StringTokenizer {
  constructor(s, delim) {
    this.s = String(s);
    this.delim = String(delim);
    this.pos = 0;
  }
  hasMoreTokens() {
    while (this.pos < this.s.length && this.delim.includes(this.s[this.pos])) this.pos++;
    return this.pos < this.s.length;
  }
  nextToken() {
    if (!this.hasMoreTokens()) throw new Error("NoSuchElementException");
    const start = this.pos;
    while (this.pos < this.s.length && !this.delim.includes(this.s[this.pos])) this.pos++;
    return this.s.slice(start, this.pos);
  }
}

function javaTokens(selection) {
  const out = [];
  const st = new StringTokenizer(selection, "|");
  while (st.hasMoreTokens()) out.push(st.nextToken());
  return out;
}

/* HiddenWordCanvas$Word.<init>: a Hashtable of the tokens and RightWord,
   the last token already in it. */
function javaWord(selection) {
  const Words = new Map();
  let RightWord = null;
  const st = new StringTokenizer(selection, "|");
  while (st.hasMoreTokens()) {
    const t = st.nextToken();
    if (Words.get(t) !== undefined) RightWord = t;
    Words.set(t, t);
  }
  return { keys: [...Words.keys()], right: RightWord };
}

/* The popup menu in HiddenWordCanvas$1: every value that does not start
   with a space. (Java's Hashtable order is unspecified, so compare sets.) */
function javaMenu(selection) {
  return javaWord(selection).keys.filter((w) => !w.startsWith(" ")).sort();
}

function compareWithApplet(label, selection) {
  const mine = C.build(selection);
  const java = javaWord(selection);
  equal(`${label}: tokens`, C.tokenize(selection), javaTokens(selection));
  equal(`${label}: right word`, mine.right, java.right);
  equal(`${label}: distinct words`, mine.words.slice().sort(), java.keys.slice().sort());
  equal(`${label}: menu`, C.menu(mine).slice().sort(), javaMenu(selection));
}

const SELECTIONS = [
  "",
  "|",
  "|||",
  "a",
  "a|a",
  "a|a|a",
  "a||b",
  "|a|b|",
  " a|a",
  "a| a",
  " a| a",
  "a|b|a|b",
  "x|y|x|y|x",
  "5|4| 5|5|6",
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|one",
  "form|from|farm|frame|form|firm|forum|froth|fort|fork",
  " |  | ",
  "a| b|a| b",
  "caf\u00e9|na\u00efve|caf\u00e9",
  "a|ab|abc|ab",
  " otter|otter|otter ",
  "\n\n5\n\n",
];
for (const s of SELECTIONS) compareWithApplet(`selection ${JSON.stringify(s)}`, s);

/* A fuzz over the awkward alphabet: repeats, leading spaces, empty tokens. */
{
  const alphabet = ["a", "b", "ab", " a", "b ", " ", "\u00e9", "5"];
  const r = rng(7);
  for (let n = 0; n < 500; n++) {
    const k = Math.floor(r() * 13);
    const parts = [];
    for (let i = 0; i < k; i++) parts.push(alphabet[Math.floor(r() * alphabet.length)]);
    compareWithApplet(`fuzz ${n}`, parts.join("|"));
  }
}

/* ------------------- 2. the drawing and dialog arithmetic ----------------- */

/* HiddenWordCanvas$Word.Draw, literally. LEFT = 0, CENTER = 1, RIGHT = 2. */
function javaAlignX(Adjust, width, textWidth) {
  let x = 0;
  if (Adjust === 1) x = Math.trunc((width - textWidth) / 2);
  else if (Adjust === 2) x = width - textWidth;
  return x;
}
for (const adjust of [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5]) {
  for (const width of [0, 1, 7, 100, 360]) {
    for (const textWidth of [0, 1, 33, 359, 400]) {
      equal(`alignX(${adjust}, ${width}, ${textWidth})`,
        C.alignX(adjust, width, textWidth), javaAlignX(adjust, width, textWidth));
    }
  }
}

/* Integer.parseInt(v) % 3, written as Java's truncated remainder. */
for (let n = -10; n <= 10; n++) {
  equal(`adjustOf(${n})`, C.adjustOf(n), n - Math.trunc(n / 3) * 3);
}
equal("adjustOf(4) is CENTER", C.adjustOf(4), 1);
equal("adjustOf(-1) stays -1, drawn as left", C.alignX(C.adjustOf(-1), 360, 100), 0);

/* ------------------------------- 3. the rules, the tally and the dialog --- */

{
  const s = C.start({ problems: [{ text: "no repeat", selection: "a|b|c" }], numProblems: 1 });
  check("a list with no repeat is right with no choice", C.isRight(s.problems[0]));
  equal("...and there is no hidden word", s.problems[0].right, null);
  // actionPerformed only calls CheckAllWords when RightWord != null.
  const picked = C.choose(s, 0, "b");
  equal("picking a word in a no-repeat list opens no dialog", picked.dialog, null);
  equal("...and never adds to the tally", picked.done, 0);
}

{
  const s = C.start({ problems: [{ text: "one", selection: "a|b|a" }], numProblems: 1 });
  check("nothing picked yet is not right", !C.isRight(s.problems[0]));
  const wrong = C.choose(s, 0, "b");
  equal("a wrong pick is written", wrong.problems[0].current, "b");
  check("a wrong pick is not right, so it is underlined", !C.isRight(wrong.problems[0]));
  equal("a wrong pick opens no dialog", wrong.dialog, null);
  const right = C.choose(wrong, 0, "a");
  equal("the hidden word is the repeated one", right.problems[0].right, "a");
  check("the hidden word is right", C.isRight(right.problems[0]));
  equal("the original position was not changed", s.problems[0].current, null);
}

{
  // The leading space is part of the word, so " a" repeats only with itself.
  const s = C.start({ problems: [{ text: "spaced", selection: "a| a| a" }], numProblems: 1 });
  equal("a spaced duplicate is the hidden word", s.problems[0].right, " a");
  equal("...but it is not on the menu", C.menu(s.problems[0]), ["a"]);
  const tried = C.choose(s, 0, " a");
  equal("a word off the menu cannot be picked", tried.problems[0].current, null);
  check("so this list can never be solved", !C.isRight(C.choose(s, 0, "a").problems[0]));
}

{
  // A spaced copy of the answer stays out of the menu and does not disturb it.
  const s = C.start({ problems: [{ text: "spaced copy", selection: "5|4| 5|5|6" }], numProblems: 1 });
  equal("the hidden word is the plain copy", s.problems[0].right, "5");
  equal("the menu has each answer once", C.menu(s.problems[0]), ["5", "4", "6"]);
  check("the hidden word is on the menu", C.menu(s.problems[0]).includes(s.problems[0].right));
}

{
  const s0 = C.start({ numProblems: 5, adjust: 1 });
  equal("the page's problems", s0.problems.length, 5);
  equal("the applet's default NumOfProblemsOnPage", C.start().numProblems, 1);
  equal("the applet's default ADJUST is CENTER", C.start().adjust, 1);
  equal("no dialog at the start", s0.dialog, null);
  equal("nothing won at the start", C.result(s0), null);

  let s = s0;
  for (let i = 0; i < 4; i++) {
    s = C.choose(s, i, s.problems[i].right);
    equal(`after ${i + 1} answers, no dialog yet`, s.dialog, null);
    equal(`after ${i + 1} answers, not a win yet`, C.result(s), null);
  }
  /* HiddenWord$Greetings with a fixed run of random numbers:
     i = (int)(r*3); do j = (int)(r*3) while j == i; leftover = 3 - i - j. */
  const G = ["Well done!", "Congratulations!", "Great!"];
  const seq = [0.7, 0.7, 0.2];
  let k = 0;
  const rnd = () => seq[k++ % seq.length];

  s = C.choose(s, 4, s.problems[4].right, rnd);
  equal("all answered is a win", C.result(s), "win");
  equal("the tally adds the page's problems", s.done, 5);
  check("the dialog opened", !!s.dialog);
  equal("the message", C.message(s), "You are now past 5 problems.");

  k = 0;
  const i = Math.floor(rnd() * 3);
  let j = Math.floor(rnd() * 3);
  while (j === i) j = Math.floor(rnd() * 3);
  equal("the title is two of the three phrases", s.dialog.title, G[i] + " " + G[j]);
  equal("the body has the third", s.dialog.phrase, G[3 - i - j]);

  /* Picking the right word again counts the page again: the applet calls
     CheckAllWords on every right pick. */
  const again = C.choose(s, 4, s.problems[4].right);
  equal("picking it again adds the page again", again.done, 10);
  check("...and opens the dialog again", !!again.dialog);

  const closed = C.closeDialog(again);
  equal("closing the dialog", closed.dialog, null);
  equal("the problems stay solved", C.result(closed), "win");
}

/* The GPanel's plural rule: "s." only above one. */
{
  const expected = [
    "You are now past 0 problem.",
    "You are now past 1 problem.",
    "You are now past 2 problems.",
    "You are now past 3 problems.",
    "You are now past 12 problems.",
  ];
  for (const n of [0, 1, 2, 3, 12]) {
    equal(`message for ${n}`, C.message({ done: n }), expected[[0, 1, 2, 3, 12].indexOf(n)]);
  }
}

/* The alignment option, set live on the position. */
{
  const s = C.setAdjust(C.start(), 2);
  equal("setAdjust(2) is RIGHT", s.adjust, 2);
  equal("setAdjust(5) is RIGHT again", C.setAdjust(s, 5).adjust, 2);
  equal("setAdjust(-1) draws left", C.alignX(C.setAdjust(s, -1).adjust, 100, 40), 0);
  equal("setAdjust leaves the original", C.start().adjust, 1);
}

/* ------------------------------- 4. the page's five problems ------------ */

equal("NumOfProblemsOnPage on the page is 5", C.DEFAULT_PROBLEMS.length, 5);
for (const [n, p] of C.DEFAULT_PROBLEMS.entries()) {
  const built = C.build(p.selection);
  const tokens = C.tokenize(p.selection);
  equal(`problem ${n + 1}: exactly one word is written twice`, built.words.length, tokens.length - 1);
  check(`problem ${n + 1}: it has a hidden word`, built.right !== null);
  equal(`problem ${n + 1}: the hidden word is the sum`, built.right, String(p.sum));
  check(`problem ${n + 1}: the sums stay small (1..10 each)`, p.sum >= 1 && p.sum <= 20);
  check(`problem ${n + 1}: the hidden word is on the menu`, C.menu(built).includes(built.right));
  check(`problem ${n + 1}: the menu offers a choice`, C.menu(built).length >= 3);
}

done("hidden-word");

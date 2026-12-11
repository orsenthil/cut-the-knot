"use strict";

/*
 * Hidden Word, from Alexander Bogomolny's applet HiddenWord.
 *
 * The applet is a tiny answer blank: a canvas a few characters wide that draws
 * a line until an answer is picked, then the picked word, underlined while it
 * is wrong. Its "Selection" parameter is a "|"-separated list of words; the
 * applet puts them in a hash table, and a word that is already there becomes
 * the hidden one. Clicking the blank pops up a menu of the table's words, so
 * the answer is in the data - written twice - but the menu shows each distinct
 * word only once. When every applet on the page has the right answer, a
 * congratulations dialog adds NumOfProblemsOnPage to a running total.
 *
 * The cut-the-knot page that still uses it (Outline/Practice/Addition10.shtml)
 * puts five of these blanks inside small arithmetic word problems, each with
 * NumOfProblemsOnPage = 5, so this port does the same: five problems, each
 * blank offering its candidate answers.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, HiddenWordCore, so the page loads it with a
 * plain <script> and porting/check-hidden-word.mjs loads it in Node.
 *
 * The position is plain data (numbers, strings, arrays, plain objects), so it
 * can be saved and handed to the tutor as it is. Functions take a position
 * and return a new one; they do not change what they are given.
 */
const HiddenWordCore = (() => {
  // The three phrases the congratulations dialog is built from.
  const PHRASES = ["Well done!", "Congratulations!", "Great!"];

  /* The five problems of the ported page. Each selection is the applet's
     "Selection" parameter: the answer is written twice (once as " 5", which
     the menu leaves out) among a few wrong answers, so the table finds it.
     The sum is kept beside it only so the test can check that the hidden word
     really is the answer to the question. */
  const DEFAULT_PROBLEMS = [
    { text: "There are 3 oranges and 2 apples on the table, so there are __ fruits in all.",
      sum: 5, selection: "5|4| 5|5|6" },
    { text: "6 girls and 3 boys played hide-and-seek. How many children played? __",
      sum: 9, selection: "9|8|9|10|7" },
    { text: "Eli has 4 small balls and 6 big balls. How many balls in all? __",
      sum: 10, selection: "10|9|10|8|11" },
    { text: "2 doves and 6 swallows perched on wires. How many birds? __",
      sum: 8, selection: "8|7|8|9|6" },
    { text: "In a parking lot there were 3 cars and 4 trucks. How many vehicles? __",
      sum: 7, selection: "7|6|7|8|9" },
  ];

  /* Java's StringTokenizer(selection, "|"): split on the delimiter and skip
     empty tokens, so "a||b|" gives a and b. */
  function tokenize(selection) {
    const text = selection === null || selection === undefined ? "" : String(selection);
    return text.split("|").filter((t) => t !== "");
  }

  /* The applet's Word constructor: a Hashtable keyed by the words, and
     RightWord, the last token that was already in the table. The table's
     iteration order in Java is unspecified; here the words keep the order in
     which they were first seen, and the menu is a set either way. */
  function build(selection) {
    const words = [];
    const seen = new Set();
    let right = null;
    for (const t of tokenize(selection)) {
      if (seen.has(t)) right = t;
      else {
        seen.add(t);
        words.push(t);
      }
    }
    return {
      selection: selection === null || selection === undefined ? "" : String(selection),
      words,
      right,
      current: null,
    };
  }

  /* The popup menu: every distinct word except the ones starting with a space
     (the applet's startsWith(" ") filter). */
  function menu(puzzle) {
    return puzzle.words.filter((w) => !w.startsWith(" "));
  }

  /* TheWordIsRight: a list with no repeated word counts as right with no
     choice at all; otherwise the chosen word must be the hidden one. */
  function isRight(puzzle) {
    return puzzle.right === null || puzzle.current === puzzle.right;
  }

  /* Java's ADJUST % 3: the remainder keeps the sign of the number, and Draw
     treats anything that is not 1 (center) or 2 (right) as left. */
  function adjustOf(value) {
    const n = Math.trunc(Number(value) || 0);
    return n % 3;
  }

  /* The applet's Draw x for a word of textWidth on a canvas of width. Java's
     integer division truncates toward zero, as Math.trunc does here. */
  function alignX(adjust, width, textWidth) {
    if (adjust === 1) return Math.trunc((width - textWidth) / 2);
    if (adjust === 2) return width - textWidth;
    return 0;
  }

  /* The first line of the dialog's message, with the applet's plural rule:
     "s." only when more than one problem has been passed. */
  function message(state) {
    return "You are now past " + state.done + " problem" + (state.done > 1 ? "s." : ".");
  }

  function clone(state) {
    return {
      problems: state.problems.map((p) => ({
        text: p.text,
        selection: p.selection,
        words: p.words.slice(),
        right: p.right,
        current: p.current,
      })),
      adjust: state.adjust,
      numProblems: state.numProblems,
      done: state.done,
      dialog: state.dialog ? { title: state.dialog.title, phrase: state.dialog.phrase } : null,
    };
  }

  /** The opening position: every blank built, nothing picked. */
  function start(options) {
    const o = options || {};
    const problems = o.problems && o.problems.length ? o.problems : DEFAULT_PROBLEMS;
    return {
      problems: problems.map((p) => Object.assign(build(p.selection), { text: p.text })),
      adjust: adjustOf(o.adjust === undefined ? 1 : o.adjust),
      numProblems: o.numProblems === undefined ? 1 : Math.trunc(o.numProblems),
      done: o.done === undefined ? 0 : Math.trunc(o.done),
      dialog: null,
    };
  }

  /** The ADJUST display option (the applet read it once, at startup). */
  function setAdjust(state, value) {
    const s = clone(state);
    s.adjust = adjustOf(value);
    return s;
  }

  /** Pick a word from the menu of one blank. */
  function choose(state, index, word, random) {
    const p = state.problems[index];
    if (!p || !menu(p).includes(word)) return state;
    const s = clone(state);
    s.problems[index].current = word;
    // The applet's actionPerformed calls CheckAllWords only when the picked
    // word is the right one (a list with no right word never calls it).
    if (p.right !== null && s.problems[index].current === p.right && s.problems.every(isRight)) {
      s.done += s.numProblems;
      const rnd = random || Math.random;
      const i = Math.floor(rnd() * 3);
      let j = Math.floor(rnd() * 3);
      while (j === i) j = Math.floor(rnd() * 3);
      s.dialog = { title: PHRASES[i] + " " + PHRASES[j], phrase: PHRASES[3 - i - j] };
    }
    return s;
  }

  /** Close the congratulations dialog; the problems stay solved. */
  function closeDialog(state) {
    const s = clone(state);
    s.dialog = null;
    return s;
  }

  /** "win" once every problem is right, else null. There is no loss. */
  function result(state) {
    return state && state.problems.length && state.problems.every(isRight) ? "win" : null;
  }

  return {
    PHRASES,
    DEFAULT_PROBLEMS,
    tokenize,
    build,
    menu,
    isRight,
    adjustOf,
    alignX,
    message,
    start,
    setAdjust,
    choose,
    closeDialog,
    result,
  };
})();

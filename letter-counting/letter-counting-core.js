"use strict";

/*
 * Letter Counting, from Alexander Bogomolny's applet LetterCounting.
 *
 * The sentence "This sentence is composed of @0 vowels and @1 consonants."
 * talks about its own letters: it is true when @0 is the number of vowels in
 * it and @1 the number of consonants. Each number is shown in brackets and
 * also spelled out in words, and those words are part of the sentence, so
 * changing a number changes the count it has to match.
 *
 * The one idea the code relies on: with the sentence fixed, the pair of
 * counts is a function of the pair of numbers, and pressing Iterate applies
 * that function. Repeating it is a fixed-point search - here it falls into a
 * short cycle instead of settling.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, LetterCountingCore, so the page loads it
 * with a plain <script> and porting/check-letter-counting.mjs loads it in Node.
 *
 * The position is plain data: { sentence, values, min, max }. Functions take
 * a position and return a new one; they do not change what they are given.
 */
const LetterCountingCore = (() => {
  /* LetterCountingInteger's arrays, in the applet's order. */
  const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const SINS = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen"];

  /* LetterCountingSentence's two alphabets: y is a consonant, and nothing
     else (spaces, digits, brackets, punctuation) is a letter. */
  const VOWELS = ["a", "e", "i", "o", "u"];
  const CONSONANTS = ["b", "c", "d", "f", "g", "h", "j", "k", "l", "m", "n", "p", "q", "r",
    "s", "t", "v", "w", "x", "y", "z"];

  /* The page's sentence, and the class's own default (the second, commented-out
     applet on the page uses it). */
  const SENTENCES = {
    composed: "This sentence is composed of @0 vowels and @1 consonants.",
    contains: "This sentence contains @0 vowels and @1 consonants.",
  };

  /* The applet's parameters on the page: two numbers, 123 and 200, each with
     the range 0 to 999. */
  const START = [123, 200];
  const MIN = 0;
  const MAX = 999;

  /**
   * LetterCountingInteger.Verbalize: the words that spell a number, in the
   * applet's own order (units, tens, "hundred", hundreds digit). The sentence
   * inserts them one at a time at the same place, which reverses them, so the
   * page reads "one hundred twenty three".
   */
  function numberWords(value) {
    const words = [];
    const digits = String(value);
    const length = digits.length;
    if (length === 1) {
      words.push(UNITS[value]);
      return words;
    }
    let hundreds = 0;
    if (length === 3) hundreds = Math.trunc(value / 100);
    const rest = value - hundreds * 100;
    if (rest < 10 && rest > 0) words.push(UNITS[rest]);
    else if (rest < 20 && rest > 0) words.push(SINS[rest - 10]);
    else if (rest !== 0) {
      const units = rest % 10;
      const tens = Math.trunc(rest / 10);
      if (units !== 0) words.push(UNITS[units]);
      words.push(TENS[tens - 2]);
    }
    if (hundreds > 0) {
      words.push("hundred");
      words.push(UNITS[hundreds]);
    }
    return words;
  }

  /**
   * The pieces of the sentence in display order, as the applet holds them:
   *   { text, named }  named is the number's index, or null for a word.
   * A number's words come before its bracketed value, because InsertRelated
   * inserts every word at the number's own index, reversing the vector.
   */
  function pieces(state) {
    const out = [];
    for (const token of state.sentence.split(/\s+/)) {
      if (!token) continue;
      if (token.charAt(0) === "@") {
        const index = Number(token.substring(1, 2));
        if (!Number.isInteger(index) || index < 0 || index >= state.values.length) continue;
        const value = state.values[index];
        const words = numberWords(value);
        for (let i = words.length - 1; i >= 0; i--) out.push({ text: words[i], named: null });
        const suffix = token.length > 2 ? token.substring(2) : "";
        out.push({ text: `(${value})${suffix}`, named: index });
      } else {
        out.push({ text: token, named: null });
      }
    }
    return out;
  }

  /** The letters in one string, as [vowels, consonants]. */
  function letters(text) {
    const count = [0, 0];
    for (const ch of text) {
      const c = ch.toLowerCase();
      if (VOWELS.includes(c)) count[0]++;
      else if (CONSONANTS.includes(c)) count[1]++;
    }
    return count;
  }

  /**
   * LetterCountingSentence.Count: only pieces with a word in them are counted
   * (m_Info), so a number's bracketed value adds nothing - but its spelled-out
   * words do.
   */
  function counts(state) {
    const total = [0, 0];
    for (const piece of pieces(state)) {
      if (piece.named !== null) continue;
      const [vowels, consonants] = letters(piece.text);
      total[0] += vowels;
      total[1] += consonants;
    }
    return total;
  }

  /** LetterCountingSentence.IsTrue: every number equals its letter count. */
  function isTrue(state) {
    const count = counts(state);
    for (const piece of pieces(state)) {
      if (piece.named === null) continue;
      if (state.values[piece.named] !== count[piece.named]) return false;
    }
    return true;
  }

  /** One press of Iterate: each number becomes the count it should equal. */
  function iterate(state) {
    const count = counts(state);
    const values = state.values.slice();
    for (const piece of pieces(state)) {
      if (piece.named !== null) values[piece.named] = count[piece.named];
    }
    return { ...state, values };
  }

  /** A click on the right half of a number (LetterCountingInteger.Increase). */
  function increase(state, index) {
    const values = state.values.slice();
    values[index]++;
    if (values[index] === state.max + 1) values[index] = state.min;
    return { ...state, values };
  }

  /** A click on the left half of a number (LetterCountingInteger.Decrease). */
  function decrease(state, index) {
    const values = state.values.slice();
    values[index]--;
    if (values[index] === state.min - 1) values[index] = state.max;
    return { ...state, values };
  }

  /** The applet's starting position: its sentence and its two numbers. */
  function start(options = {}) {
    const sentence = typeof options.sentence === "string" ? options.sentence : SENTENCES.composed;
    const values = Array.isArray(options.values) ? options.values.slice() : START.slice();
    return { sentence, values, min: MIN, max: MAX };
  }

  /** "done" once the sentence is true, null while it is not: a demo has no
      win or loss, and this one can never be true (see the page). */
  function result(state) {
    return isTrue(state) ? "done" : null;
  }

  /** The applet's GetSimpleString, the entry it puts in the orbit list. */
  function simpleString(state) {
    return state.values.map((value) => `(${value})`).join("-");
  }

  return {
    MIN, MAX, START, SENTENCES, VOWELS, CONSONANTS,
    numberWords, pieces, letters, counts, isTrue, iterate, increase, decrease,
    start, result, simpleString,
  };
})();

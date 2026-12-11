/*
 * run_game_logic actions and saved-position reader for Hidden Word.
 *
 * Everything is computed with the game's real core
 * (hidden-word/hidden-word-core.js, copied into src/generated/cores/ at build
 * time as cores["hidden-word"]). The applet is an answer blank built from a
 * "Selection" string: a "|"-separated list of words. Splitting skips empty
 * tokens, the distinct words keep their first-seen order, and the hidden right
 * word is the LAST token that was already in the table. The popup menu shows
 * every distinct word except those starting with a space, and a blank counts
 * as right when there is no repeated word at all, or when the pick is the
 * hidden one. A wrong pick is drawn underlined. Five arithmetic word problems
 * are on the page; when every blank is right the congratulations dialog adds
 * NumOfProblemsOnPage to a running total. There is a win but no loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Puzzle {
  selection: string;
  words: string[];
  right: string | null;
  current: string | null;
}

interface Problem extends Puzzle {
  text: string;
}

interface Dialog {
  title: string;
  phrase: string;
}

interface State {
  problems: Problem[];
  adjust: number;
  numProblems: number;
  done: number;
  dialog: Dialog | null;
}

interface StartProblem {
  text: string;
  selection: string;
}

interface StartOptions {
  problems?: StartProblem[];
  adjust?: number;
  numProblems?: number;
  done?: number;
}

interface HiddenWordCoreType {
  PHRASES: string[];
  DEFAULT_PROBLEMS: { text: string; sum: number; selection: string }[];
  tokenize(selection: string | null | undefined): string[];
  build(selection: string | null | undefined): Puzzle;
  menu(puzzle: Puzzle): string[];
  isRight(puzzle: Puzzle): boolean;
  adjustOf(value: unknown): number;
  alignX(adjust: number, width: number, textWidth: number): number;
  message(state: State): string;
  start(options?: StartOptions): State;
  setAdjust(state: State, value: unknown): State;
  choose(state: State, index: number, word: string, random?: () => number): State;
  closeDialog(state: State): State;
  result(state: State): "win" | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): HiddenWordCoreType => {
  const entry = (cores as unknown as Record<string, { HiddenWordCore: HiddenWordCoreType } | undefined>)["hidden-word"];
  if (!entry?.HiddenWordCore) {
    throw new Error(
      'the generated cores have no "hidden-word" entry yet: add ' +
      '"hidden-word/hidden-word-core.js": ["HiddenWordCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.HiddenWordCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === "string";

function str(args: Json, key: string): string {
  const v = args[key];
  if (!isString(v)) throw new Error(`argument "${key}" must be a string, got ${JSON.stringify(v)}`);
  return v;
}

export function actions(): GameActions {
  return {
    parse_selection: {
      describe:
        "Parse an applet Selection string (words separated by \"|\") with the core: the non-empty tokens, the distinct words in first-seen order, the hidden right word, and the popup menu. The right word is the last token that repeated, and the menu leaves out words starting with a space.",
      args: '{ "selection": "5|4| 5|5|6" }',
      run: (args) => {
        const C = core();
        const selection = str(args, "selection");
        const p = C.build(selection);
        return {
          selection: p.selection,
          tokens: C.tokenize(selection),
          words: p.words,
          right: p.right,
          menu: C.menu(p),
          note:
            "words keeps the first of each distinct token, so the answer appears once in the menu even though the Selection writes it twice. " +
            "A Selection with no repeated word has right null, and the blank then counts as right with no pick at all.",
        };
      },
    },

    judge_word: {
      describe:
        "Build one answer blank from a Selection and pick `word` from its menu with the core, then say whether the blank counts as right, what it shows, and what the congratulations dialog would say. A word outside the menu is refused, leaving the blank unpicked.",
      args: '{ "selection": "5|4| 5|5|6", "word": "4" }',
      run: (args) => {
        const C = core();
        const selection = str(args, "selection");
        const word = str(args, "word");
        // One blank; the applet's dialog picks two different phrases at random.
        const state = C.start({ problems: [{ text: "one blank", selection }], numProblems: 1 });
        const menu = C.menu(state.problems[0]);
        const inMenu = menu.includes(word);
        const draws = [0.1, 0.5];
        let draw = 0;
        const random = () => draws[draw++ % draws.length];
        const after = C.choose(state, 0, word, random);
        const p = after.problems[0];
        return {
          selection,
          word,
          inMenu,
          menu,
          hiddenAnswer: p.right,
          pickAfter: p.current,
          countsAsRight: C.isRight(p),
          doneAfter: after.done,
          dialog: after.dialog,
          message: C.message(after),
          note: !inMenu
            ? "The word is not in the menu, so choose leaves the blank unpicked."
            : p.right === null
              ? "No word repeats in this Selection, so the blank counts as right whatever is picked."
              : p.current === p.right
                ? "It is the hidden word; with this one blank every blank is right, so the dialog opens and done grows by numProblems."
                : "It is not the hidden word, so the pick stays underlined until it is changed.",
        };
      },
    },
  };
}

/** Rebuild one saved blank, refusing anything the core could not have built. */
function savedProblem(C: HiddenWordCoreType, raw: unknown, i: number): Problem {
  const bad = (why: string): never => {
    throw new Error(`saved Hidden Word position: problems[${i}] ${why}`);
  };
  if (!isPlain(raw)) bad(`must be an object, got ${JSON.stringify(raw)}`);
  const obj = raw as Json;
  const text = obj.text;
  if (!isString(text)) bad(`"text" must be a string, got ${JSON.stringify(text)}`);
  const selection = obj.selection;
  if (!isString(selection)) bad(`"selection" must be a string, got ${JSON.stringify(selection)}`);
  const words = obj.words;
  if (!Array.isArray(words) || !words.every(isString)) {
    bad(`"words" must be an array of strings, got ${JSON.stringify(words)}`);
  }
  const right = obj.right;
  if (right !== null && !isString(right)) bad(`"right" must be a word or null, got ${JSON.stringify(right)}`);
  const current = obj.current;
  if (current !== null && !isString(current)) bad(`"current" must be a word or null, got ${JSON.stringify(current)}`);

  const rebuilt = C.build(selection as string);
  const sameWords = rebuilt.words.length === (words as string[]).length &&
    rebuilt.words.every((w, k) => w === (words as string[])[k]);
  if (!sameWords || rebuilt.right !== right) {
    bad(
      `does not fit its selection ${JSON.stringify(selection)}: the core builds ` +
      `words ${JSON.stringify(rebuilt.words)} and right ${JSON.stringify(rebuilt.right)}`,
    );
  }
  if (current !== null && !C.menu(rebuilt).includes(current as string)) {
    bad(`"current" ${JSON.stringify(current)} is not in the menu ${JSON.stringify(C.menu(rebuilt))}`);
  }
  return {
    text: text as string,
    selection: selection as string,
    words: (words as string[]).slice(),
    right: right as string | null,
    current: current as string | null,
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: HiddenWordCoreType, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved Hidden Word position: ${why}`);
  };
  const rawProblems = state.problems;
  if (!Array.isArray(rawProblems) || rawProblems.length === 0) {
    bad(`"problems" must be a non-empty array, got ${JSON.stringify(rawProblems)}`);
  }
  const problems = (rawProblems as unknown[]).map((p, i) => savedProblem(C, p, i));

  const adjust = state.adjust;
  if (typeof adjust !== "number" || !Number.isInteger(adjust) || C.adjustOf(adjust) !== adjust) {
    bad(`"adjust" must be a whole number the core normalises to itself (Java's ADJUST % 3), got ${JSON.stringify(adjust)}`);
  }
  const numProblems = state.numProblems;
  if (typeof numProblems !== "number" || !Number.isInteger(numProblems) || numProblems < 1) {
    bad(`"numProblems" must be a positive whole number, got ${JSON.stringify(numProblems)}`);
  }
  const done = state.done;
  if (typeof done !== "number" || !Number.isInteger(done) || done < 0) {
    bad(`"done" must be a whole number of problems passed so far, got ${JSON.stringify(done)}`);
  }
  const rawDialog = state.dialog;
  let dialog: Dialog | null = null;
  if (rawDialog !== null) {
    const dlg = rawDialog as Json;
    if (!isPlain(dlg) || !isString(dlg.title) || !isString(dlg.phrase)) {
      bad(`"dialog" must be null or an object with a title and a phrase, got ${JSON.stringify(rawDialog)}`);
    }
    dialog = { title: dlg.title as string, phrase: dlg.phrase as string };
  }
  return { problems, adjust: adjust as number, numProblems: numProblems as number, done: done as number, dialog };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Hidden Word state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Hidden Word position must be an object with problems, adjust, numProblems, done and dialog");
  const C = core();
  const s = savedState(C, state);
  const result = C.result(s);
  const problems = s.problems.map((p, i) => ({
    number: i + 1,
    text: p.text,
    selection: p.selection,
    words: p.words,
    menu: C.menu(p),
    pick: p.current,
    hiddenAnswer: p.right,
    right: C.isRight(p),
    underlined: p.current !== null && !C.isRight(p),
  }));
  const answered = problems.filter((p) => p.pick !== null).length;
  const blanksRight = problems.filter((p) => p.right).length;
  const noRightWord = s.problems.filter((p) => p.right === null).length;
  return {
    valid: true,
    adjust: s.adjust,
    alignment: s.adjust === 1 ? "centre" : s.adjust === 2 ? "right" : "left",
    numProblems: s.numProblems,
    done: s.done,
    problems,
    blanksAnswered: answered,
    blanksRight,
    dialog: s.dialog,
    message: C.message(s),
    result,
    solved: result === "win",
    finished: result === "win",
    note: result === "win"
      ? "Every blank counts as right, so the game is won; this game has no loss."
      : `${answered} of ${problems.length} blanks answered, ${blanksRight} counting as right. ` +
        "A wrong pick stays underlined until it is changed." +
        (noRightWord
          ? ` ${noRightWord} blank(s) have a Selection with no repeated word and count as right without a pick.`
          : ""),
  };
}

/*
 * run_game_logic actions and saved-position reader for Make An Identity.
 *
 * Ten rows, each a target and a row of digits: insert + - * / (and brackets,
 * depending on the symbol set) between the digits so the row works out to the
 * target. Everything is computed with the game's real core
 * (make-up-identity/make-up-identity-core.js, copied into
 * src/generated/cores/ at build time as cores["make-up-identity"]). The
 * evaluator follows the applet's grammar, and each row's target is the value
 * of the expression the generator built, so every row has a solution by
 * construction. The page saves its ten rows (digits, target, the current
 * buffer as `expression`, and whether the row is solved) through Track.state.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface IdentityOptions {
  min: number;
  max: number;
  nDigits: number;
  ops: number;
  selection: number;
}

interface IdentityProblem {
  digits: string;
  target: number;
  solution: string | null;
  buffer: string[];
}

interface IdentityState {
  options: IdentityOptions;
  problems: IdentityProblem[];
  current: number;
}

interface GeneratedProblem {
  digits: string;
  target: number;
  solution: string;
}

interface Token {
  t: string;
  v?: number;
  c?: string;
}

interface MakeUpIdentityCoreType {
  COUNT: number;
  SELECTIONS: string[][];
  DEFAULTS: IdentityOptions;
  createRng(seed: number): () => number;
  tokenize(text: string): Token[];
  evaluate(text: string): number | null;
  intValue(v: number | null): number;
  evaluateInt(text: string): number;
  digitsOf(expression: string): string;
  generate(settings: Partial<IdentityOptions>, rng?: () => number): GeneratedProblem[];
  start(settings: Partial<IdentityOptions>, rng?: () => number): IdentityState;
  expressionOf(problem: IdentityProblem): string;
  valueOf(problem: IdentityProblem): number;
  verify(problem: IdentityProblem): string;
  isSolved(problem: IdentityProblem): boolean;
  solvedCount(state: IdentityState): number;
  helpOf(problem: IdentityProblem): string | null;
  setChar(state: IdentityState, row: number, index: number, ch: string): IdentityState;
  expand(state: IdentityState): IdentityState;
  shrink(state: IdentityState): IdentityState;
  select(state: IdentityState, row: number): IdentityState;
  result(state: IdentityState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MakeUpIdentityCoreType => {
  const entry = (cores as unknown as Record<string, { MakeUpIdentityCore: MakeUpIdentityCoreType } | undefined>)["make-up-identity"];
  if (!entry?.MakeUpIdentityCore) {
    throw new Error(
      'the generated cores have no "make-up-identity" entry yet: add ' +
      '"make-up-identity/make-up-identity-core.js": ["MakeUpIdentityCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MakeUpIdentityCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const int = (args: Json, key: string, fallback?: number): number => {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
};

const flag = (args: Json, key: string): number => {
  const v = args[key];
  if (v === true || v === 1) return 1;
  if (v === false || v === 0) return 0;
  throw new Error(`argument "${key}" must be true/false or 1/0, got ${JSON.stringify(v)}`);
};

const text = (args: Json, key: string): string => {
  const v = args[key];
  if (typeof v !== "string" || v.trim() === "") {
    throw new Error(`argument "${key}" must be a non-empty string, got ${JSON.stringify(v)}`);
  }
  return v;
};

/** The row as the core's editable buffer: the saved expression, one character per slot. */
const rowProblem = (digits: string, target: number, expression: string): IdentityProblem => ({
  digits,
  target,
  solution: null,
  buffer: expression.split(""),
});

/** The settings given in an action's arguments; the core fills in the rest and normalizes. */
function settingsFrom(args: Json, C: MakeUpIdentityCoreType): Partial<IdentityOptions> {
  const out: Partial<IdentityOptions> = {};
  if (args["min"] !== undefined && args["min"] !== null) out.min = int(args, "min");
  if (args["max"] !== undefined && args["max"] !== null) out.max = int(args, "max");
  if (args["nDigits"] !== undefined && args["nDigits"] !== null) {
    const n = int(args, "nDigits");
    if (n < 3 || n > 9) throw new Error(`argument "nDigits" must be 3 to 9, got ${n}`);
    out.nDigits = n;
  }
  if (args["ops"] !== undefined && args["ops"] !== null) out.ops = flag(args, "ops");
  if (args["selection"] !== undefined && args["selection"] !== null) {
    const s = int(args, "selection");
    if (s < 0 || s >= C.SELECTIONS.length) {
      throw new Error(`argument "selection" must be 0 to ${C.SELECTIONS.length - 1}, got ${s}`);
    }
    out.selection = s;
  }
  return out;
}

/** The lexer's tokens, named for reading. */
const tokenReport = (tokens: Token[]): Json[] =>
  tokens.map((tok) =>
    tok.t === "num"
      ? { type: "number", value: tok.v }
      : tok.t === "bad"
        ? { type: "unexpected", char: tok.c }
        : { type: "operator", op: tok.t },
  );

export function actions(): GameActions {
  return {
    generate: {
      describe:
        "Make the ten identity rows for given settings (`nDigits` per row, a `min` to `max` target range, `ops` to allow times and divide, `selection` for the symbol set) with a `seed` so a run repeats. Returns each row's digits, target and one solution expression, sorted by target; every target is the value of the expression that made the row, so a solution always exists.",
      args: '{ "min": 0, "max": 20, "nDigits": 6, "ops": 1, "selection": 3, "seed": 1 }',
      run: (args) => {
        const C = core();
        const settings = settingsFrom(args, C);
        const seed = int(args, "seed", 1);
        try {
          const started = C.start(settings, C.createRng(seed));
          return {
            options: started.options,
            symbols: C.SELECTIONS[started.options.selection].slice(),
            rows: started.problems.map((p, i) => ({
              row: i + 1,
              digits: p.digits,
              target: p.target,
              solution: p.solution,
            })),
          };
        } catch (err) {
          return {
            generated: false,
            why: `Those settings cannot make ten identities (${(err as Error).message}); try a wider target range.`,
          };
        }
      },
    },

    check: {
      describe:
        "Check one row: does `expression`, typed into the row's gaps, work out to `target` using `digits`? Returns the value, the applet's mark ('!' an identity, '?' a row that does not parse, '' a wrong value) and the digits the expression actually uses.",
      args: '{ "digits": "85614", "target": 10, "expression": "8*5 - 6*(1 + 4)" }',
      run: (args) => {
        const C = core();
        const digits = text(args, "digits");
        if (!/^\d+$/.test(digits)) throw new Error(`argument "digits" must be a string of digits, got ${JSON.stringify(digits)}`);
        const target = int(args, "target");
        const expression = text(args, "expression");
        const problem = rowProblem(digits, target, expression);
        const value = C.evaluate(expression);
        return {
          digits,
          target,
          expression,
          parses: value !== null,
          value: value === null ? null : C.intValue(value),
          mark: C.verify(problem),
          solved: C.isSolved(problem),
          digitsUsed: C.digitsOf(expression),
          usesAllDigits: C.digitsOf(expression) === digits,
        };
      },
    },

    evaluate: {
      describe:
        "Evaluate an arithmetic expression with the applet's parser: + - * / ^, brackets and decimals, spaces skipped; a run of digits is one number, so '1 2' is two numbers and does not parse. Returns the value and the whole-number reading the applet uses (the value truncated).",
      args: '{ "expression": "8*5 - 6*(1 + 4)" }',
      run: (args) => {
        const C = core();
        const expression = text(args, "expression");
        const value = C.evaluate(expression);
        return {
          expression,
          parses: value !== null,
          value,
          wholeNumber: value === null ? null : C.intValue(value),
          tokens: tokenReport(C.tokenize(expression)),
        };
      },
    },
  };
}

/** The saved options, checked field by field. */
function readOptions(C: MakeUpIdentityCoreType, raw: unknown, bad: (why: string) => never): IdentityOptions {
  if (!isPlain(raw)) bad(`"options" must be an object, got ${JSON.stringify(raw)}`);
  const o = raw as Json;
  const integer = (key: string): number => {
    const v = o[key];
    if (!finite(v) || !Number.isInteger(v)) bad(`"options.${key}" must be an integer, got ${JSON.stringify(v)}`);
    return v as number;
  };
  const min = integer("min");
  const max = integer("max");
  const nDigits = integer("nDigits");
  const ops = integer("ops");
  const selection = integer("selection");
  if (min < 0 || min > 999 || max < 0 || max > 999 || min > max) {
    bad(`"options.min" and "options.max" must be 0 to 999 with min <= max, got ${min} to ${max}`);
  }
  if (nDigits < 3 || nDigits > 9) bad(`"options.nDigits" must be 3 to 9, got ${nDigits}`);
  if (ops !== 0 && ops !== 1) bad(`"options.ops" must be 0 or 1, got ${ops}`);
  if (selection < 0 || selection >= C.SELECTIONS.length) {
    bad(`"options.selection" must be 0 to ${C.SELECTIONS.length - 1}, got ${selection}`);
  }
  return { min, max, nDigits, ops, selection };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Make An Identity state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Make An Identity position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Make An Identity position: ${why}`);
  };
  const options = readOptions(C, state.options, bad);

  const rawRows = state.rows;
  if (!Array.isArray(rawRows)) bad(`"rows" must be an array, got ${JSON.stringify(rawRows)}`);
  const savedRows = rawRows as unknown[];
  if (savedRows.length !== C.COUNT) bad(`"rows" must hold ${C.COUNT} rows, got ${savedRows.length}`);

  const current = state.current;
  if (!finite(current) || !Number.isInteger(current) || current < 0 || current >= C.COUNT) {
    bad(`"current" must be a row index 0 to ${C.COUNT - 1}, got ${JSON.stringify(current)}`);
  }

  const rows = savedRows.map((raw, i) => {
    if (!isPlain(raw)) bad(`rows[${i}] must be an object, got ${JSON.stringify(raw)}`);
    const r = raw as Json;
    if (r.row !== i + 1) bad(`rows[${i}].row must be ${i + 1}, got ${JSON.stringify(r.row)}`);
    const digits = r.digits;
    if (typeof digits !== "string" || !/^\d+$/.test(digits)) {
      bad(`rows[${i}].digits must be a string of digits, got ${JSON.stringify(digits)}`);
    }
    const target = r.target;
    if (!finite(target) || !Number.isInteger(target)) bad(`rows[${i}].target must be an integer, got ${JSON.stringify(target)}`);
    const expression = r.expression;
    if (typeof expression !== "string") bad(`rows[${i}].expression must be a string, got ${JSON.stringify(expression)}`);
    const savedSolved = r.solved;
    if (typeof savedSolved !== "boolean") bad(`rows[${i}].solved must be true or false, got ${JSON.stringify(savedSolved)}`);
    return {
      digits: digits as string,
      target: target as number,
      expression: expression as string,
      savedSolved: savedSolved as boolean,
      problem: rowProblem(digits as string, target as number, expression as string),
    };
  });

  const rebuilt: IdentityState = { options, problems: rows.map((r) => r.problem), current: current as number };
  const solvedCount = C.solvedCount(rebuilt);
  const result = C.result(rebuilt);
  return {
    valid: true,
    options,
    symbols: C.SELECTIONS[options.selection].slice(),
    current,
    currentRow: (current as number) + 1,
    rowCount: rows.length,
    savedSolvedCount: rows.filter((r) => r.savedSolved).length,
    solvedCount,
    remaining: rows.length - solvedCount,
    rows: rows.map((r, i) => {
      const value = C.evaluate(r.expression);
      return {
        row: i + 1,
        digits: r.digits,
        target: r.target,
        expression: r.expression,
        savedSolved: r.savedSolved,
        solved: C.isSolved(r.problem),
        mark: C.verify(r.problem),
        parses: value !== null,
        value: value === null ? null : C.intValue(value),
        digitsIntact: C.digitsOf(r.expression) === r.digits,
      };
    }),
    result,
    finished: result === "done",
    note:
      "A practice page with no loss: it is done when all ten rows are identities (the page says 'All ten are identities!'). " +
      "'mark' is the applet's own: '!' an identity, '?' a row that does not parse, '' a wrong value. " +
      "Help's generated solution is not part of the saved position, so it cannot be shown here.",
  };
}

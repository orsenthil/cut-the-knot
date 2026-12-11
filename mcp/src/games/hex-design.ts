/*
 * run_game_logic actions and saved-position reader for Hex Design.
 *
 * Everything is computed with the game's real core
 * (hex-design/hex-design-core.js, copied into src/generated/cores/ at build
 * time as cores["hex-design"]). The board is an n by n rhombus of dots on the
 * triangular grid: a dot (i, j) is i steps along u = (1, 0) and j steps along
 * v = (cos 60, sin 60). The applet's product turns q - p 60 degrees clockwise
 * about p (f sends u to u - v and v to u), so
 *
 *     p * q = p + f(q - p) = (q.i + q.j - p.j, p.i + p.j - q.i)
 *     q * p = q + f(p - q)
 *
 * f is a rotation, so p * q and q * p are the two equilateral third vertices on
 * the segment pq: |p - q| = |p - (p*q)| = |q - (p*q)|, and likewise for q * p.
 * A dot's order is the norm a^2 + ab + b^2 = |a + b e^{i60}|^2, which the
 * rotation preserves. With wrap on, an index outside 0..n-1 is reduced by the
 * applet's Java remainder rule; with it off the highlight is simply skipped.
 * There is no opponent and nothing to win: two picked dots count as done.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

type Pair = [number, number];
interface Pt { x: number; y: number; }

interface State {
  n: number;
  wrap: boolean;
  first: Pair | null;
  second: Pair | null;
}

interface Derived {
  which: number;
  raw: Pair;
  i: number;
  j: number;
  inside: boolean;
}

interface HexCoreType {
  MIN_N: number; MAX_N: number; DEFAULT_N: number; SIN60: number;
  start(options?: { n?: number; wrap?: boolean }): State;
  setN(state: State, n: number): State;
  setWrap(state: State, wrap: boolean): State;
  wrapIndex(value: number, n: number): number;
  product(p: Pair, q: Pair): Pair;
  rawProducts(state: State): Pair[];
  derived(state: State): Derived[];
  click(state: State, i: number, j: number): State;
  result(state: State): string | null;
  pointAt(n: number, i: number, j: number): Pt;
  dotRadius(n: number): number;
  cartesian(p: Pair): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): HexCoreType => {
  const entry = (cores as unknown as Record<string, { HexDesignCore: HexCoreType } | undefined>)["hex-design"];
  if (!entry?.HexDesignCore) {
    throw new Error(
      'the generated cores have no "hex-design" entry yet: add ' +
      '"hex-design/hex-design-core.js": ["HexDesignCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.HexDesignCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const same = (p: Pair, q: Pair): boolean => p[0] === q[0] && p[1] === q[1];
const sub = (p: Pair, q: Pair): Pair => [p[0] - q[0], p[1] - q[1]];
/** The order (norm) of a lattice point: a^2 + ab + b^2 = |a + b e^{i60}|^2. */
const order = (p: Pair): number => p[0] * p[0] + p[0] * p[1] + p[1] * p[1];
const cart = (C: HexCoreType, p: Pair): Pt => ({ x: r6(C.cartesian(p).x), y: r6(C.cartesian(p).y) });

const NOTE =
  "Indices are (row, column) counted from the bottom-left corner. order is a^2 + ab + b^2 = |a + b e^{i60}|^2, " +
  "and the 60 degree turn is a rotation, so it keeps the three sides of each triangle at one order. " +
  "Wrapping moves a product to another dot, whose order can differ from the raw product's.";

function boardSize(C: HexCoreType, args: Json): number {
  const n = num(args, "n", C.DEFAULT_N);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args.n)}`);
  }
  return n;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A [row, column] pair of whole numbers on the n by n board. */
function dotArg(args: Json, key: string, n: number): Pair {
  const v = numArray(args, key);
  if (v.length !== 2 || !v.every(Number.isInteger)) {
    throw new Error(`argument "${key}" must be a [row, column] pair of whole numbers, got ${JSON.stringify(args[key])}`);
  }
  const [i, j] = v as [number, number];
  if (i < 0 || j < 0 || i >= n || j >= n) {
    throw new Error(`argument "${key}" (${i}, ${j}) is off the ${n} by ${n} board: rows and columns run 0 to ${n - 1}`);
  }
  return [i, j];
}

function dotOut(C: HexCoreType, p: Pair) {
  return { row: p[0], column: p[1], cartesian: cart(C, p), order: order(p) };
}

/** The two highlights as the applet draws them, with what wrapping did to each. */
function productsOut(C: HexCoreType, s: State) {
  return C.derived(s).map((d) => {
    const wrapped = d.i !== d.raw[0] || d.j !== d.raw[1];
    return {
      which: d.which,
      role: d.which === 0 ? "p * q: q turned 60 degrees clockwise about p" : "q * p: p turned 60 degrees clockwise about q",
      raw: d.raw,
      drawn: { row: d.i, column: d.j },
      inside: d.inside,
      wrapped,
      order: order(d.raw),
      orderOfDrawnDot: wrapped && d.inside ? order([d.i, d.j]) : null,
      cartesian: d.inside ? cart(C, [d.i, d.j]) : null,
    };
  });
}

/** p, q and the two third vertices, with the orders that being equilateral makes equal. */
function triangle(C: HexCoreType, p: Pair, q: Pair) {
  const pq = C.product(p, q);
  const qp = C.product(q, p);
  const sideOrders = {
    betweenPicks: order(sub(q, p)),
    fromPToPq: order(sub(pq, p)),
    fromQToQp: order(sub(qp, q)),
  };
  return {
    thirdVertices: { pTimesQ: pq, qTimesP: qp },
    sideOrders,
    equilateral:
      sideOrders.betweenPicks === sideOrders.fromPToPq && sideOrders.betweenPicks === sideOrders.fromQToQp,
  };
}

export function actions(): GameActions {
  return {
    multiply_points: {
      describe:
        "Multiply two dots of the n by n triangular grid with the applet's rule: p * q turns q 60 degrees clockwise about p, and q * p turns p the same way about q, so both are equilateral third vertices on pq. Out-of-board indices are wrapped by the applet's Java remainder when `wrap` is true and skipped when it is false. Returns the raw products, the dots actually drawn, and the order a^2+ab+b^2 of each.",
      args: '{ "p": [2, 1], "q": [0, 3], "n": 10, "wrap": true }',
      run: (args) => {
        const C = core();
        const n = boardSize(C, args);
        const wrap = flag(args, "wrap", true);
        const p = dotArg(args, "p", n);
        const q = dotArg(args, "q", n);
        if (same(p, q)) throw new Error('"p" and "q" must be different dots: the applet unpicks a dot clicked twice');
        let s = C.start({ n, wrap });
        s = C.click(s, p[0], p[1]);
        s = C.click(s, q[0], q[1]);
        const result = C.result(s);
        return {
          n,
          wrap,
          first: dotOut(C, p),
          second: dotOut(C, q),
          products: productsOut(C, s),
          triangle: triangle(C, p, q),
          result,
          finished: result === "done",
          note: NOTE,
        };
      },
    },

    pick_dots: {
      describe:
        "Replay a list of clicks with the applet's own rule: the first click picks a dot, the second picks another, a third replaces the second, clicking the second again unpicks it, and clicking the first moves it to first. Returns the picks after every click and the two products at the end.",
      args: '{ "n": 6, "clicks": [[0, 0], [1, 1], [2, 2], [2, 2]] }',
      run: (args) => {
        const C = core();
        const n = boardSize(C, args);
        const wrap = flag(args, "wrap", true);
        const clicks = args.clicks;
        if (!Array.isArray(clicks) || clicks.length === 0 || clicks.length > 30) {
          throw new Error('argument "clicks" must be an array of 1 to 30 [row, column] pairs');
        }
        let s = C.start({ n, wrap });
        const steps = clicks.map((c, k) => {
          if (!Array.isArray(c) || c.length !== 2 || !c.every(Number.isInteger)) {
            throw new Error(`clicks[${k}] must be a [row, column] pair of whole numbers, got ${JSON.stringify(c)}`);
          }
          const [i, j] = c as [number, number];
          if (i < 0 || j < 0 || i >= n || j >= n) {
            throw new Error(`clicks[${k}] (${i}, ${j}) is off the ${n} by ${n} board: rows and columns run 0 to ${n - 1}`);
          }
          s = C.click(s, i, j);
          return { click: [i, j], first: s.first, second: s.second };
        });
        const result = C.result(s);
        return {
          n,
          wrap,
          steps,
          first: s.first ? dotOut(C, s.first) : null,
          second: s.second ? dotOut(C, s.second) : null,
          products: productsOut(C, s),
          result,
          finished: result === "done",
          note: "A click on the second dot unpicks it; a third click elsewhere replaces it and keeps the first. " + NOTE,
        };
      },
    },
  };
}

/** A saved pick: null, or a [row, column] pair of whole numbers on the board. */
function savedPick(v: unknown, what: string, n: number): Pair | null {
  if (v === null) return null;
  if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isInteger)) {
    throw new Error(`saved Hex Design position: ${what} must be null or a [row, column] pair of whole numbers, got ${JSON.stringify(v)}`);
  }
  const [i, j] = v as number[];
  if (i < 0 || j < 0 || i >= n || j >= n) {
    throw new Error(`saved Hex Design position: ${what} (${i}, ${j}) is off the ${n} by ${n} board`);
  }
  return [i, j];
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Hex Design state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Hex Design position must be an object with n, wrap, first and second");
  const C = core();
  const n = state.n;
  if (!Number.isInteger(n) || (n as number) < C.MIN_N || (n as number) > C.MAX_N) {
    throw new Error(`saved Hex Design position: "n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(n)}`);
  }
  const size = n as number;
  const wrap = state.wrap;
  if (typeof wrap !== "boolean") {
    throw new Error(`saved Hex Design position: "wrap" must be true or false, got ${JSON.stringify(wrap)}`);
  }
  const first = savedPick(state.first, '"first"', size);
  const second = savedPick(state.second, '"second"', size);
  if (second && !first) {
    throw new Error('saved Hex Design position: "second" is set but "first" is not: the applet picks the first dot before the second');
  }
  if (first && second && same(first, second)) {
    throw new Error('saved Hex Design position: "first" and "second" are the same dot: the applet unpicks a dot clicked twice');
  }

  const s: State = { n: size, wrap, first, second };
  const result = C.result(s);
  return {
    valid: true,
    n: size,
    wrap,
    first: first ? dotOut(C, first) : null,
    second: second ? dotOut(C, second) : null,
    products: productsOut(C, s),
    triangle: first && second ? triangle(C, first, second) : null,
    result,
    finished: result === "done",
    note:
      "This is a demo with nothing to win or lose: it counts as done once two dots are picked. " +
      (result === "done"
        ? "Both products are drawn; with wrap on, a product off the board reappears at the wrapped dot."
        : "Pick a second dot to see the two products.") +
      " " + NOTE,
  };
}

/*
 * run_game_logic actions and saved-position reader for Poncelet Theorem.
 *
 * Everything is computed with the game's real core
 * (poncelet/poncelet-core.js, copied into src/generated/cores/ at build time as
 * cores["poncelet"]). Two n-gons are inscribed in one circle with their sides
 * paired. Dragging a corner keeps the pairs parallel: with auto update the core
 * rebuilds the dragged polygon forward from the corner to side n-2 and backward
 * to side 0, so pair n-1 (the side joining the last corner to the first) is
 * never forced; with it off it moves one corner of the other polygon so a
 * single pair becomes parallel. Once the other n-1 pairs are parallel the last
 * one comes out parallel for even n and equal in length for odd n - the
 * Poncelet-theorem droodle.
 *
 * Coordinates are the page's board units: x to the right, y downwards, the
 * circle at (180, 130) with radius 105. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { x: number; y: number; r: number; }
interface Pos { n: number; auto: boolean; circle: Circle; points: Pt[]; second: Pt[]; }
interface Pair { index: number; parallel: boolean; equal: boolean; lengthA: number; lengthB: number; }
interface Summary { n: number; parallel: number; equalOnly: number; broken: number; open: number[]; }

interface PonceletCoreType {
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  start(options?: { n?: number; auto?: boolean; circle?: Circle }): Pos;
  drag(position: Pos, which: "points" | "second", index: number, point: Pt): Pos | null;
  setN(position: Pos, n: number): Pos;
  setAuto(position: Pos, on: boolean): Pos;
  pairs(position: Pos): Pair[];
  summary(position: Pos): Summary;
  angle(p: Pt, circle: Circle): number;
  chordEnd(circle: Circle, p: Pt, a: Pt, b: Pt): Pt;
  clampToCircle(circle: Circle, p: Pt): Pt | null;
  regular(n: number, circle: Circle, phase?: number): Pt[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PonceletCoreType => {
  const entry = (cores as unknown as Record<string, { PonceletCore: PonceletCoreType } | undefined>)["poncelet"];
  if (!entry?.PonceletCore) {
    throw new Error(
      'the generated cores have no "poncelet" entry yet: add ' +
      '"poncelet/poncelet-core.js": ["PonceletCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PonceletCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Pt => ({ x: f(p.x), y: f(p.y) });
const circleOut = (c: Circle): Json => ({ x: r3(c.x), y: r3(c.y), r: r3(c.r) });

/*
 * Track.state saves corners rounded to 2 decimals, so a pair the page had made
 * parallel can miss by a few hundredths of a board unit. 0.05 is the slack for
 * calling a saved pair parallel (and the last pair equal) in the picture.
 */
const SAVE_SLACK = 0.05;

const NOTE =
  "Board units: x to the right, y downwards; the circle is the page's own (centre (180, 130), radius 105 by default). " +
  "Side i of `points` is paired with side i of `second`. With auto update the core rebuilds the dragged polygon around the " +
  "corner, so sides 0 to n-2 match the other polygon and pair n-1 is never forced; the theorem says that last pair is " +
  "parallel for even n and equal in length for odd n once the others are parallel.";

function readCircle(v: unknown, what: string): Circle {
  if (!isPlain(v)) throw new Error(`${what} must be an object { x, y, r }, got ${JSON.stringify(v)}`);
  const x = Number(v.x), y = Number(v.y), r = Number(v.r);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r)) {
    throw new Error(`${what} must have finite x, y and r, got ${JSON.stringify(v)}`);
  }
  if (r <= 0) throw new Error(`${what} must have a positive radius, got ${r}`);
  return { x, y, r };
}

function readPoint(v: unknown, what: string): Pt {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${what} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
    const x = Number(v[0]), y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${what} must be two finite numbers, got ${JSON.stringify(v)}`);
    return { x, y };
  }
  if (isPlain(v)) {
    const x = Number(v.x), y = Number(v.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${what} must have finite x and y, got ${JSON.stringify(v)}`);
    return { x, y };
  }
  throw new Error(`${what} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
}

/** Whole number in [lo, hi], or the fallback when the argument is absent. */
function int(args: Json, key: string, lo: number, hi: number, fallback?: number): number {
  const raw = args[key];
  if (raw === undefined || raw === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const v = Number(raw);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(raw)}`);
  }
  return v;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** n corners for an action, each projected onto the circle as a drag is. */
function corners(C: PonceletCoreType, v: unknown, n: number, what: string, circle: Circle): Pt[] {
  if (!Array.isArray(v) || v.length !== n) {
    throw new Error(`argument "${what}" must be an array of exactly n = ${n} points, got ${JSON.stringify(v)}`);
  }
  return v.map((p, i) => {
    const q = C.clampToCircle(circle, readPoint(p, `argument "${what}[${i}]"`));
    if (!q) throw new Error(`argument "${what}[${i}]" is not a finite point`);
    return q;
  });
}

const circleFrom = (args: Json, C: PonceletCoreType): Circle =>
  args["circle"] === undefined || args["circle"] === null
    ? C.start().circle
    : readCircle(args["circle"], 'argument "circle"');

interface PairReading extends Pair {
  gapA: number;
  gapB: number;
  parallelWithinSave: boolean;
}

/*
 * The core's pair test plus a residual: chordEnd gives the corner where the
 * next one would sit for the pair to be parallel, so the distance from the
 * actual corner is how far the pair is from parallel, in board units.
 */
function pairReadings(C: PonceletCoreType, pos: Pos): PairReading[] {
  return C.pairs(pos).map((pair) => {
    const i = pair.index;
    const j = (i + 1) % pos.n;
    const endA = C.chordEnd(pos.circle, pos.points[i], pos.second[i], pos.second[j]);
    const endB = C.chordEnd(pos.circle, pos.second[i], pos.points[i], pos.points[j]);
    const gapA = Math.hypot(pos.points[j].x - endA.x, pos.points[j].y - endA.y);
    const gapB = Math.hypot(pos.second[j].x - endB.x, pos.second[j].y - endB.y);
    return {
      index: i,
      parallel: pair.parallel,
      equal: pair.equal,
      lengthA: r3(pair.lengthA),
      lengthB: r3(pair.lengthB),
      gapA: r3(gapA),
      gapB: r3(gapB),
      parallelWithinSave: gapA <= SAVE_SLACK && gapB <= SAVE_SLACK,
    };
  });
}

const centroid = (pts: Pt[]): Pt => ({
  x: pts.reduce((sum, p) => sum + p.x, 0) / pts.length,
  y: pts.reduce((sum, p) => sum + p.y, 0) / pts.length,
});

/** What the core says about one position, for actions and for position(). */
function reading(C: PonceletCoreType, pos: Pos): Json {
  const pairs = pairReadings(C, pos);
  const lastIndex = pos.n - 1;
  const last = pairs[lastIndex];
  const othersParallel = pairs.filter((p) => p.index !== lastIndex).every((p) => p.parallelWithinSave);
  const even = pos.n % 2 === 0;
  const lengthGap = Math.abs(last.lengthA - last.lengthB);
  const lastEqual = lengthGap <= SAVE_SLACK;
  const first = centroid(pos.points);
  const second = centroid(pos.second);
  return {
    pairs,
    summary: C.summary(pos),
    parallelWithinSave: pairs.filter((p) => p.parallelWithinSave).length,
    autoNeverForcesPair: lastIndex,
    lastPair: {
      index: lastIndex,
      parallel: last.parallel,
      equal: last.equal,
      lengthA: last.lengthA,
      lengthB: last.lengthB,
      lengthGap: r3(lengthGap),
      parallelWithinSave: last.parallelWithinSave,
      equalWithinSave: lastEqual,
    },
    theorem: {
      parity: even ? "even" : "odd",
      expected: even ? "parallel" : "equal length",
      othersParallel,
      holds: othersParallel ? (even ? last.parallelWithinSave : lastEqual) : null,
    },
    centroids: {
      first: pt(first),
      second: pt(second),
      distance: r3(Math.hypot(first.x - second.x, first.y - second.y)),
    },
  };
}

export function actions(): GameActions {
  return {
    polygons: {
      describe:
        "The two n-gons the page opens with for n sides (3 to 34), both inscribed in the same circle: their corners, every paired side's parallel and equal test with the two lengths, the residual from parallel, and the core's summary. " +
        "`points` and `second` optionally place the corners of the first and second polygon (n points each, [x, y] or { x, y }), projected onto the circle as a drag is; omit them for the regular polygon.",
      args: '{ "n": 6 }',
      run: (args) => {
        const C = core();
        const n = int(args, "n", C.MIN_N, C.MAX_N, C.DEFAULT_N);
        const circle = circleFrom(args, C);
        let pos = C.start({ n, circle });
        if (args["points"] !== undefined && args["points"] !== null) {
          pos = { ...pos, points: corners(C, args["points"], n, "points", circle) };
        }
        if (args["second"] !== undefined && args["second"] !== null) {
          pos = { ...pos, second: corners(C, args["second"], n, "second", circle) };
        }
        return {
          n,
          circle: circleOut(circle),
          points: pos.points.map((p) => pt(p)),
          second: pos.second.map((p) => pt(p)),
          ...reading(C, pos),
          note: NOTE,
        };
      },
    },

    drag_corner: {
      describe:
        "Drag corner `index` (0 to n-1) of `which` (points or second) to board x, y. With `auto` true (the default) the core rebuilds that polygon forward from the corner to side n-2 and backward to side 0, so its sides match the other polygon's and pair n-1 is never forced; with `auto` false it moves one corner of the other polygon so a single pair becomes parallel. Returns the reading before and after and which corners moved.",
      args: '{ "n": 5, "which": "second", "index": 0, "x": 184, "y": 25.08, "auto": true }',
      run: (args) => {
        const C = core();
        const n = int(args, "n", C.MIN_N, C.MAX_N, C.DEFAULT_N);
        const circle = circleFrom(args, C);
        const auto = boolArg(args, "auto", true);
        const which = String(args["which"] ?? "second");
        if (which !== "points" && which !== "second") {
          throw new Error(`argument "which" must be "points" or "second", got ${JSON.stringify(args["which"])}`);
        }
        const index = int(args, "index", 0, n - 1);
        const x = num(args, "x");
        const y = num(args, "y");
        let before = C.start({ n, circle, auto });
        if (args["points"] !== undefined && args["points"] !== null) {
          before = { ...before, points: corners(C, args["points"], n, "points", circle) };
        }
        if (args["second"] !== undefined && args["second"] !== null) {
          before = { ...before, second: corners(C, args["second"], n, "second", circle) };
        }
        const after = C.drag(before, which, index, { x, y });
        if (!after) throw new Error(`the core could not drag ${which}[${index}] to (${x}, ${y})`);
        const moved = (key: "points" | "second"): number[] =>
          after[key]
            .map((p, i) => (Math.hypot(p.x - before[key][i].x, p.y - before[key][i].y) > 1e-9 ? i : -1))
            .filter((i) => i >= 0);
        const pairMoved = index === 0 ? 0 : index - 1;
        return {
          n,
          auto,
          which,
          index,
          requested: { x, y },
          draggedCornerTo: pt(after[which][index]),
          before: reading(C, before),
          after: reading(C, after),
          changedCorners: { points: moved("points"), second: moved("second") },
          pairsTouched: auto
            ? { mode: "auto", rebuiltAround: index, forcedPairs: { from: 0, to: n - 2 }, neverForcedPair: n - 1 }
            : { mode: "manual", movedCornerOfOther: index, pairMadeParallel: pairMoved },
          note:
            (auto
              ? "Auto update: the dragged polygon was rebuilt around the corner, so sides 0 to n-2 now match the other polygon and side n-1 was not forced. "
              : `Manual update: corner ${index} of the other polygon moved so pair ${pairMoved} is parallel. `) + NOTE,
        };
      },
    },
  };
}

/**
 * The page's saved position: n, auto, points and second (it never saves the
 * circle, which cannot move), checked and rebuilt as a core position.
 */
function savedPosition(C: PonceletCoreType, state: Json): Pos {
  const bad = (why: string): never => {
    throw new Error(`saved Poncelet position: ${why}`);
  };
  const n = state.n;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    bad(`"n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(n)}`);
  }
  const auto = state.auto;
  if (typeof auto !== "boolean") bad(`"auto" must be true or false, got ${JSON.stringify(auto)}`);
  const circle = state.circle === undefined || state.circle === null
    ? C.start().circle
    : readCircle(state.circle, 'saved "circle"');
  const cornersOf = (key: string): Pt[] => {
    const v = state[key];
    if (!Array.isArray(v) || v.length !== n) {
      bad(`"${key}" must be ${n} corners, one per polygon vertex, got ${JSON.stringify(v)}`);
    }
    return (v as unknown[]).map((p, i) => {
      const q = readPoint(p, `"${key}[${i}]"`);
      const off = Math.abs(Math.hypot(q.x - circle.x, q.y - circle.y) - circle.r);
      if (off > Math.max(SAVE_SLACK, circle.r / 1000)) {
        bad(`"${key}[${i}]" is ${r3(off)} board units off the circle; the page keeps every corner on it`);
      }
      return q;
    });
  };
  const points = cornersOf("points");
  const second = cornersOf("second");
  return { n: n as number, auto: auto as boolean, circle, points, second };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poncelet Theorem state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Poncelet position must be an object with n, auto, points and second");
  const C = core();
  const pos = savedPosition(C, state);
  return {
    valid: true,
    stateVersion,
    n: pos.n,
    auto: pos.auto,
    circle: circleOut(pos.circle),
    points: pos.points.map((p) => pt(p, r6)),
    second: pos.second.map((p) => pt(p, r6)),
    ...reading(C, pos),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss, so there is no result. Both polygons are inscribed in one circle and side i of one is paired with side i of the other. " +
      "pairs[i].parallel and .equal are the core's exact tests on the saved numbers; gapA and gapB say how far each next corner is from where the core would put it to make that pair parallel (board units). " +
      "The page saves corners rounded to 2 decimals, so parallelWithinSave (gaps at most 0.05) is the honest reading of the picture. " +
      "The auto update never forces pair n-1: the theorem says it comes out parallel for even n and equal in length for odd n once the other pairs are parallel.",
  };
}

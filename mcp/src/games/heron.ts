/*
 * run_game_logic actions and saved-position reader for Heron's Shortest Path.
 *
 * Everything is computed with the game's real core (heron/heron-core.js,
 * copied into src/generated/cores/ at build time as cores["heron"]). Two
 * points A and B lie above a fixed line l (y = 150 on the 400 by 300 board,
 * y downwards), and C slides along l. Reflecting A and B in l gives A' and
 * B'; the helper lines A-B' and B-A' cross at K, and A-C-B is shortest
 * exactly when C is K: then A-C-B' is the straight segment A-B' and the two
 * angles at C match. The core's derive() rebuilds A', B', K and the "close"
 * flag, and measure() gives the broken length A-C-B, the shortest A-K-B and
 * the straight A-B'. This is a demo with nothing to win or lose: result() is
 * "done" once C is within SNAP (1 unit) of K.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface HeronState {
  A: Pt; B: Pt; C: Pt; t: number;
  showHelpers?: boolean;
  AA?: Pt; BB?: Pt; K?: Pt | null; close?: boolean;
}

interface HeronMeasure {
  AA: Pt; BB: Pt; K: Pt | null;
  gap: number | null; sum: number; best: number | null;
  reflectedSum: number; straight: number;
  incoming: number; outgoing: number;
  anglesEqual: boolean; close: boolean;
}

interface HeronCoreType {
  WIDTH: number; MID: number; INSET: number; SNAP: number;
  pt(x: number, y: number): Pt;
  dist(p: Pt, q: Pt): number;
  reflect(p: Pt, lineY?: number): Pt;
  fold(y: number): number;
  derive(state: HeronState): HeronState;
  start(options?: { random?: () => number; t?: number; showHelpers?: boolean }): HeronState;
  move(state: HeronState, name: string, to: Pt): HeronState | null;
  snap(state: HeronState): HeronState | null;
  measure(state: HeronState): HeronMeasure;
  result(state: HeronState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): HeronCoreType => {
  const entry = (cores as unknown as Record<string, { HeronCore: HeronCoreType } | undefined>)["heron"];
  if (!entry?.HeronCore) {
    throw new Error(
      'the generated cores have no "heron" entry: add "heron/heron-core.js": ["HeronCore"] ' +
      "to CORE_GLOBALS in scripts/build-index.mjs and rebuild",
    );
  }
  return entry.HeronCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const roundPt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The core's reading of a derived position, rounded for the tutor. */
function reading(C: HeronCoreType, s: HeronState) {
  const m = C.measure(s);
  const result = C.result(s);
  const shortest = m.K
    ? "C is within " + C.SNAP + " unit of the crossing point K, so A-C-B is as short as the straight line A-B' and the two angles at C match. This demo counts that as done."
    : "A and B stand above the same spot (or on the line), so the helper lines are parallel and there is no single shortest point. This demo counts as done once C comes within " + C.SNAP + " unit of K.";
  const longer = "This is a demo with nothing to win or lose: it counts as done once C is within " + C.SNAP +
    " unit of the crossing point K. The broken path A-C-B is longer than the straight line A-B' by gapToShortest, so sliding C towards K shortens it.";
  return {
    A: roundPt(s.A),
    B: roundPt(s.B),
    C: roundPt(s.C),
    t: s.t,
    mirrorLine: { y: C.MID },
    reflections: { A: roundPt(m.AA), B: roundPt(m.BB) },
    crossing: m.K ? roundPt(m.K) : null,
    path: {
      AC: r3(C.dist(s.A, s.C)),
      CB: r3(C.dist(s.B, s.C)),
      broken: r3(m.sum),
      shortest: m.best === null ? null : r3(m.best),
      straightAToBReflected: r3(m.straight),
      gapToShortest: m.gap === null ? null : r3(m.gap),
      cIsShortest: m.close,
    },
    anglesAtC: {
      incomingDegrees: r3(m.incoming),
      outgoingDegrees: r3(m.outgoing),
      equal: m.anglesEqual,
    },
    result,
    finished: result === "done",
    note: result === "done" ? shortest : m.K ? longer : shortest,
  };
}

function pointArg(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${what} must be a point {x, y} of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v.x as number, y: v.y as number };
}

export function actions(): GameActions {
  return {
    reflect_point: {
      describe:
        "Mirror a point in the line y = MID (150, or another `line`): the mirror keeps x and puts y at 2*line - y, so the line is the perpendicular bisector of the point and its image and both are the same distance from it. A point below the line also shows where the core's fold puts it, which is how a dragged A or B is kept above the line. Board coordinates: x to the right, y downwards.",
      args: '{ "x": 104, "y": 102 }',
      run: (args) => {
        const C = core();
        const p = C.pt(num(args, "x"), num(args, "y"));
        const lineY = num(args, "line", C.MID);
        const q = C.reflect(p, lineY);
        return {
          point: roundPt(p),
          line: { y: r3(lineY) },
          reflected: roundPt(q),
          heightAboveLine: r3(lineY - p.y),
          reflectedHeight: r3(lineY - q.y),
          midpointOnLine: { x: r3(p.x), y: r3(lineY) },
          distanceToLine: r3(Math.abs(p.y - lineY)),
          foldedAboveLine: roundPt({ x: p.x, y: C.fold(p.y) }),
          note: "The line is the midpoint of the point and its image, and the two heights are opposite. foldedAboveLine equals reflected when the point is below the line and the point itself when it is above, which is the applet's rule for dragging A or B.",
        };
      },
    },

    shortest_path: {
      describe:
        "From the opening picture, place A and B (a point below the line is folded above it, as the page does) and C (projected onto the line), then read from the core: the reflections A' and B', the crossing K of A-B' and B-A', the broken path A-C-B, the shortest A-K-B and the straight A-B'. Leave C out to put it on K with the core's snap. Also says whether C is at the shortest point and whether the two angles at C match.",
      args: '{ "A": { "x": 104, "y": 102 }, "B": { "x": 300, "y": 82 }, "C": { "x": 257, "y": 150 } }',
      run: (args) => {
        const C = core();
        let s = C.start();
        for (const name of ["A", "B"] as const) {
          if (args[name] === undefined || args[name] === null) continue;
          const next = C.move(s, name, pointArg(args[name], `argument "${name}"`));
          if (!next) throw new Error(`argument "${name}" is refused by the core`);
          s = next;
        }
        if (args.C !== undefined && args.C !== null) {
          const next = C.move(s, "C", pointArg(args.C, 'argument "C"'));
          if (!next) throw new Error('argument "C" is refused by the core');
          s = next;
        } else {
          s = C.snap(s) ?? s;
        }
        return reading(C, s);
      },
    },
  };
}

/** A point the page could have saved: on the board, and A and B above the line. */
function savedPt(C: HeronCoreType, v: unknown, what: string, onLine: boolean): Pt {
  const where = `saved Heron's Shortest Path position: ${what}`;
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${where} must be a point {x, y} of finite numbers, got ${JSON.stringify(v)}`);
  }
  const x = v.x;
  const y = v.y;
  if (x < C.INSET || x > C.WIDTH - C.INSET || y < C.INSET || y > C.MID) {
    throw new Error(`${where} must be on the board (x ${C.INSET}..${C.WIDTH - C.INSET}, y ${C.INSET}..${C.MID}), got (${x}, ${y})`);
  }
  if (onLine && y !== C.MID) throw new Error(`${where} must be on the mirror line y = ${C.MID}, got (${x}, ${y})`);
  return { x, y };
}

/** Rebuild the derived position the page saved (A, B, C and the slider fraction t). */
function savedState(C: HeronCoreType, state: Json): HeronState {
  const bad = (why: string): never => {
    throw new Error(`saved Heron's Shortest Path position: ${why}`);
  };
  const A = savedPt(C, state.A, '"A"', false);
  const B = savedPt(C, state.B, '"B"', false);
  const Cp = savedPt(C, state.C, '"C"', true);
  const t = state.t;
  if (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > 1) {
    bad(`"t" must be a number from 0 to 1, got ${JSON.stringify(t)}`);
  }
  const expected = (C.WIDTH - C.INSET - Cp.x) / (C.WIDTH - 2 * C.INSET);
  if (Math.abs((t as number) - expected) > 1e-6) {
    bad(`"t" ${t} does not match C at x = ${Cp.x} (the page computes ${expected})`);
  }
  return C.derive({ A, B, C: Cp, t: t as number });
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Heron's Shortest Path state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Heron's Shortest Path position must be an object with A, B, C and t");
  const C = core();
  return reading(C, savedState(C, state));
}

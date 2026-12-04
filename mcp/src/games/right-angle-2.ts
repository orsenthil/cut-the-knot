/*
 * run_game_logic actions and saved-position reader for Right Angle II.
 *
 * The real core is right-angle-2/right-angle-2-core.js (global
 * RightAngle2Core), copied into src/generated/cores/ at build time. Two lines
 * through O meet at f = 180·m/n degrees; the walk starts with the step C to D
 * and hops from line to line in steps of that length; the "phantom" walk is
 * its unfolding. The core keeps the applet's one-pixel rule, so some walks end
 * before the exact walk would. To tell the two apart, exactWalk() below uses
 * the closed formula that porting/check-right-angle-2.mjs checks against the
 * core: with L the step, t the direction of C to D from line OB and f the
 * direction of OA from line OB, point k is L·sin(kf − t)/sin f along its line.
 *
 * The page saves O, A, B, C, D, the step count and the ending, not the whole
 * walk; position() replays the walk with the core and refuses (null) any state
 * the page could not have saved. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  m: number; n: number; angle: number;
  O: Pt; A: Pt; B: Pt; C: Pt; D: Pt; tC: number; tD: number;
  V: Pt[]; phantom: Pt[]; stepLength: number; steps: number; announce: string | null;
  focus: Record<string, Pt>; flags: Record<string, boolean>; explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  MIN_M: number; MAX_M: number; MIN_N: number; MAX_N: number;
  EPSILON: number; TRACK_POINTS: number; FOCUS_NAMES: string[]; FLAG_NAMES: string[];
  HAPPY: string; RETRACE: string; PRECISION: string;
  dist(a: Pt, b: Pt): number;
  ratio(m: number, n: number): { p: number; q: number };
  rotate(centre: Pt, p: Pt, angle: number, dir: number): Pt;
  start(options?: Json): State;
  setAngle(s: State, m: number, n: number): State;
  step(s: State): { state: State; moved: boolean; more: boolean };
  run(s: State, count: number): { state: State; made: number };
  fan(s: State, name: string): [Pt, Pt][];
};

const core = (): Core =>
  (cores as unknown as Record<string, { RightAngle2Core: Core }>)["right-angle-2"].RightAngle2Core;

/** No walk between two different lines needs more than this (see the logic test). */
const WALK_LIMIT = 130;
/** The longest saved walk the reader will replay (only coinciding lines get long). */
const REPLAY_LIMIT = 5000;

const r = (v: number, places = 4): number => {
  const k = 10 ** places;
  const x = Math.round(v * k) / k;
  return x === 0 ? 0 : x;
};
const sig = (v: number): number => Number(v.toExponential(3));
const pt = (p: Pt): Pt => ({ x: r(p.x, 2), y: r(p.y, 2) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isInt = (v: unknown, lo: number, hi: number): v is number =>
  isNum(v) && Number.isInteger(v) && v >= lo && v <= hi;
const isPt = (v: unknown): v is Pt => isPlain(v) && isNum(v.x) && isNum(v.y);
const lineName = (index: number): "OA" | "OB" => (index % 2 === 0 ? "OA" : "OB");

/* ------------------------------------------------------------- arguments */

function onlyKeys(args: Json, allowed: string[]): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) {
      throw new Error(`unknown argument "${key}"; allowed: ${allowed.join(", ") || "none"}`);
    }
  }
}

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (!isInt(v, lo, hi)) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return v;
}

function shareArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (!isNum(v) || v < -1 || v > 1) {
    throw new Error(`argument "${key}" must be a number from -1 to 1, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** The applet's opening picture turned to m, n, with C and D at shares tC, tD of OA, OB. */
function setUp(C: Core, args: Json, m0: number, n0: number): State {
  const m = intArg(args, "m", m0, C.MIN_M, C.MAX_M);
  const n = intArg(args, "n", n0, C.MIN_N, C.MAX_N);
  const tC = shareArg(args, "tC", 0.4);
  const tD = shareArg(args, "tD", 0.3);
  const s = C.setAngle(C.start({ tC, tD }), m, n);
  if (C.dist(s.C, s.D) < 1e-9) throw new Error("C and D are the same point, so the step has no length");
  return s;
}

/* --------------------------------------------------------------- geometry */

/**
 * The walk with no one-pixel rule: it is "back" at the first k where point k is
 * C again, or "stuck" at k where the only next point is point k − 1.
 */
function exactWalk(C: Core, s: State): { how: "back" | "stuck" | "never"; steps: number | null } {
  const { q } = C.ratio(s.m, s.n);
  if (q === 1) return { how: "never", steps: null };
  const base = Math.atan2(s.B.y - s.O.y, s.B.x - s.O.x);
  let f = Math.atan2(s.A.y - s.O.y, s.A.x - s.O.x) - base;
  f = Math.atan2(Math.sin(f), Math.cos(f));
  const t = Math.atan2(s.D.y - s.C.y, s.D.x - s.C.x) - base;
  const L = C.dist(s.C, s.D);
  const at = (k: number): Pt => {
    const along = L * Math.sin(k * f - t) / Math.sin(f);
    const direction = base + (k % 2 === 0 ? f : 0);
    return { x: s.O.x + along * Math.cos(direction), y: s.O.y + along * Math.sin(direction) };
  };
  for (let k = 1; k <= 2 * q + 2; k++) {
    if (C.dist(at(k), at(0)) < 1e-6) return { how: "back", steps: k };
    if (C.dist(at(k + 1), at(k - 1)) < 1e-6) return { how: "stuck", steps: k };
  }
  return { how: "never", steps: null };
}

/** The largest difference between a corner's distance from O and its phantom's. */
function distanceGap(C: Core, s: State): number | null {
  const count = Math.min(s.V.length, s.phantom.length);
  if (!count) return null;
  let worst = 0;
  for (let k = 0; k < count; k++) worst = Math.max(worst, Math.abs(C.dist(s.O, s.V[k]) - C.dist(s.O, s.phantom[k])));
  return worst;
}

/** How many different directions a fan of segments points in. */
function directions(segments: [Pt, Pt][]): number {
  const seen: number[] = [];
  for (const [a, b] of segments) {
    const t = Math.atan2(b.y - a.y, b.x - a.x);
    if (!seen.some((u) => Math.abs(Math.atan2(Math.sin(t - u), Math.cos(t - u))) < 1e-4)) seen.push(t);
  }
  return seen.length;
}

/** What an ended walk means, set against the exact walk from the same C and D. */
function verdict(C: Core, s: State): Json | null {
  if (!s.announce) return null;
  const exact = exactWalk(C, s);
  const last = s.V[s.V.length - 1];
  if (s.announce === C.HAPPY) {
    const real = exact.how === "back" && exact.steps === s.steps;
    return {
      message: s.announce,
      missFromC: sig(C.dist(last, s.C)),
      exactReturn: real,
      nearMiss: !real,
      meaning: real
        ? "The walk is exactly back at C."
        : "A near miss: the walk came within one pixel of C, which the applet counts as back. The exact walk is not back at this step.",
      exactWalk: exact,
    };
  }
  if (s.announce === C.RETRACE) {
    const real = exact.how === "stuck" && exact.steps === s.steps;
    return {
      message: s.announce,
      exactlyStuck: real,
      onlyByPixelRule: !real,
      meaning: real
        ? "The only next point is exactly the corner the walk has just come from."
        : "The next point of the exact walk is not the previous corner, but the applet cannot tell them apart within one pixel.",
      exactWalk: exact,
    };
  }
  return {
    message: s.announce,
    closestCornerToO: sig(Math.min(...s.V.map((p) => C.dist(p, s.O)))),
    meaning: "The phantom walk was lost to rounding near O, so the applet stopped. This is a limit of its arithmetic, not of the geometry.",
    exactWalk: exact,
  };
}

/* ------------------------------------------------------------ saved state */

/** Rebuild the page's walk, or null when the saved state is not one it could save. */
function replay(C: Core, v: unknown): State | null {
  if (!isPlain(v)) return null;
  const { m, n, angle, O, A, B, C: c, D: d, stepLength, steps, announce, recent, recentPhantom, flags, focus } = v;
  if (!isInt(m, C.MIN_M, C.MAX_M) || !isInt(n, C.MIN_N, C.MAX_N)) return null;
  if (!isNum(angle) || Math.abs(angle - 180 * m / n) > 1e-9) return null;
  if (!isPt(O) || !isPt(A) || !isPt(B) || !isPt(c) || !isPt(d)) return null;
  if (!isNum(stepLength) || !isInt(steps, 0, REPLAY_LIMIT)) return null;
  if (announce !== null && announce !== C.HAPPY && announce !== C.RETRACE && announce !== C.PRECISION) return null;
  if (!isPlain(flags) || !C.FLAG_NAMES.every((k) => typeof flags[k] === "boolean")) return null;
  if (!isPlain(focus)) return null;
  for (const k of C.FOCUS_NAMES) {
    const p = focus[k];
    if (!isPt(p) || p.x < C.EDGE || p.x > C.WIDTH - C.EDGE || p.y < C.EDGE || p.y > C.HEIGHT - C.EDGE) return null;
  }

  // O and A never move; B is A turned about O by the angle, to one side or the other.
  const base = C.start();
  if (C.dist(O, base.O) > 1e-6 || C.dist(A, base.A) > 1e-6) return null;
  if (![1, -1].some((side) => C.dist(B, C.rotate(base.O, base.A, angle * Math.PI / 180, side)) < 1e-6)) return null;
  // C is on line OA and on the board; D is on line OB.
  if (Math.abs(c.y - base.O.y) > 1e-6 || c.x < C.EDGE - 1e-6 || c.x > C.WIDTH - C.EDGE + 1e-6) return null;
  const reach = C.dist(base.O, base.A);
  const off = ((d.x - base.O.x) * (B.y - base.O.y) - (d.y - base.O.y) * (B.x - base.O.x)) / reach;
  if (Math.abs(off) > 1e-6 || C.dist(d, base.O) > Math.hypot(C.WIDTH, C.HEIGHT) / 2) return null;

  const copy = (p: Pt): Pt => ({ x: p.x, y: p.y });
  const savedFlags: Record<string, boolean> = {};
  for (const k of C.FLAG_NAMES) savedFlags[k] = flags[k] as boolean;
  const savedFocus: Record<string, Pt> = {};
  for (const k of C.FOCUS_NAMES) savedFocus[k] = copy(focus[k] as Pt);
  const picture: State = {
    ...base, m, n, angle, O: copy(O), A: copy(A), B: copy(B), C: copy(c), D: copy(d),
    flags: savedFlags, focus: savedFocus,
  };

  let s = C.run(picture, steps).state;
  if (s.steps !== steps) return null;
  // "Attempt to retrace!" is said by the press that adds no step.
  if (announce === C.RETRACE && s.announce === null) s = C.step(s).state;
  if (s.steps !== steps || s.announce !== announce) return null;
  if (Math.abs(s.stepLength - stepLength) > 1e-6) return null;

  const matches = (saved: unknown, walk: Pt[], tolerance: number): boolean => {
    const tail = walk.slice(-C.TRACK_POINTS);
    return Array.isArray(saved) && saved.length === tail.length
      && saved.every((p, i) => isPt(p) && C.dist(p, tail[i]) <= tolerance);
  };
  // The phantom uses trigonometry, which may differ a little between browsers.
  if (!matches(recent, s.V, 0.02) || !matches(recentPhantom, s.phantom, 1)) return null;
  return s;
}

export function actions(): GameActions {
  return {
    take_walk: {
      describe:
        "Set the lines to 180·m/n degrees, put C and D at shares tC and tD (-1 to 1) of OA and OB (defaults 0.4 and 0.3, tC = 0 puts C at O), and walk with the real core until it ends or 'steps' steps are made. Returns each corner's line and distance from O, the ending, and how it compares with the exact walk (no one-pixel rule). This reveals how long the walk takes, so let the learner guess first.",
      args: '{"m":2,"n":5,"tC":0.4,"tD":0.3,"steps":130}',
      run: (args) => {
        const C = core();
        onlyKeys(args, ["m", "n", "tC", "tD", "steps"]);
        const start = setUp(C, args, 1, 3);
        const steps = intArg(args, "steps", WALK_LIMIT, 1, WALK_LIMIT);
        const s = C.run(start, steps).state;
        const { p, q } = C.ratio(s.m, s.n);
        return {
          m: s.m, n: s.n, angle: r(s.angle), lowestTerms: { p, q }, linesCoincide: q === 1,
          cAtO: C.dist(s.C, s.O) === 0,
          stepLength: r(s.stepLength), steps: s.steps,
          ended: s.announce !== null, message: s.announce, ending: verdict(C, s),
          exactWalk: exactWalk(C, start),
          corners: s.V.map((point, k) => ({
            index: k, line: lineName(k), ...pt(point), distanceFromO: r(C.dist(s.O, point)),
          })),
          note: "Index 0 is C and index 1 is D. exactWalk is computed from the closed formula for point k, without the one-pixel rule: 'back' means point 'steps' is C again, 'stuck' means the only next point there is the previous corner, 'never' means the two lines lie on top of each other.",
        };
      },
    },

    unfold: {
      describe:
        "Walk with the real core and measure the phantom (unfolded) walk against the real one: each corner's distance from O in both, the angle between successive phantom sides against 180° − 2f, the circle through O of radius L/(2 sin f) that holds the phantom corners, and how many directions the real and phantom steps point in.",
      args: '{"m":2,"n":5,"tC":0.4,"tD":0.3,"steps":10}',
      run: (args) => {
        const C = core();
        onlyKeys(args, ["m", "n", "tC", "tD", "steps"]);
        const start = setUp(C, args, 2, 5);
        const steps = intArg(args, "steps", 10, 2, WALK_LIMIT);
        const s = C.run(start, steps).state;
        const { p, q } = C.ratio(s.m, s.n);
        const f = Math.PI * s.m / s.n;
        const ph = s.phantom;
        const turns: number[] = [];
        for (let k = 1; k + 1 < ph.length; k++) {
          const a = ph[k - 1], b = ph[k], c = ph[k + 1];
          const cos = ((a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y)) / C.dist(a, b) / C.dist(c, b);
          turns.push(Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI);
        }
        const wanted = Math.acos(Math.cos(Math.PI - 2 * f)) * 180 / Math.PI;

        let circle: Json | null = null;
        if (q > 1 && ph.length >= 2) {
          const radius = s.stepLength / (2 * Math.abs(Math.sin(f)));
          const [a, b] = ph;
          const half = C.dist(a, b) / 2;
          const height = Math.sqrt(Math.max(0, radius * radius - half * half));
          const worst = (centre: Pt): number =>
            Math.max(...[s.O, ...ph].map((point) => Math.abs(C.dist(centre, point) - radius)));
          const centres = [1, -1].map((side) => ({
            x: (a.x + b.x) / 2 - side * height * (b.y - a.y) / (2 * half),
            y: (a.y + b.y) / 2 + side * height * (b.x - a.x) / (2 * half),
          }));
          const centre = worst(centres[0]) <= worst(centres[1]) ? centres[0] : centres[1];
          circle = { radius: r(radius), centre: pt(centre), largestMissIncludingO: sig(worst(centre)) };
        }
        const gap = distanceGap(C, s);
        return {
          m: s.m, n: s.n, angle: r(s.angle), lowestTerms: { p, q },
          stepLength: r(s.stepLength), steps: s.steps, message: s.announce,
          corners: s.V.slice(0, ph.length).map((point, k) => ({
            index: k,
            realDistanceFromO: r(C.dist(s.O, point)),
            phantomDistanceFromO: r(C.dist(s.O, ph[k])),
            phantom: pt(ph[k]),
          })),
          largestDistanceGap: gap === null ? null : sig(gap),
          phantomAngle: {
            expectedDeg: r(wanted), measuredMinDeg: turns.length ? r(Math.min(...turns)) : null,
            measuredMaxDeg: turns.length ? r(Math.max(...turns)) : null,
          },
          phantomCircle: circle,
          directions: { realSteps: directions(C.fan(s, "steps")), phantomSteps: directions(C.fan(s, "phantomSteps")) },
          note: "Each new step is mirrored in the line through O the walk has just touched, and mirroring keeps distances from O. The angle between two successive phantom sides is 180° − 2f (measured as an ordinary angle, 2f − 180° for f above 90°). With the lines on top of each other there is no circle. Walks that pass very close to O lose a few digits.",
        };
      },
    },

    from_o: {
      describe:
        "Put C on O and walk each [m, n] in 'settings' with the real core (default [1,3], [1,4], [2,5], [1,6]). Tests the original page's claim that from O the walk is back after n steps: true when the lowest-terms denominator q is odd and at least 3 (after q steps), false when q is even, where the walk gets stuck after q/2 steps; with q = 1 the lines coincide and it never returns. This gives the result away.",
      args: '{"settings":[[1,3],[1,4],[2,5],[1,6]],"tD":0.3}',
      run: (args) => {
        const C = core();
        onlyKeys(args, ["settings", "tD"]);
        const settings = args.settings ?? [[1, 3], [1, 4], [2, 5], [1, 6]];
        if (!Array.isArray(settings) || settings.length < 1 || settings.length > 30) {
          throw new Error('argument "settings" must be an array of 1 to 30 [m, n] pairs');
        }
        const tD = shareArg(args, "tD", 0.3);
        const rows = settings.map((pair, i) => {
          if (!Array.isArray(pair) || pair.length !== 2
            || !isInt(pair[0], C.MIN_M, C.MAX_M) || !isInt(pair[1], C.MIN_N, C.MAX_N)) {
            throw new Error(`settings[${i}] must be [m, n] with m from ${C.MIN_M} to ${C.MAX_M} and n from ${C.MIN_N} to ${C.MAX_N}`);
          }
          const [m, n] = pair as [number, number];
          const start = setUp(C, { tC: 0, tD }, m, n);
          const s = C.run(start, WALK_LIMIT).state;
          const { p, q } = C.ratio(m, n);
          return {
            m, n, lowestTerms: { p, q },
            coreSteps: s.steps, coreMessage: s.announce,
            exactWalk: exactWalk(C, start),
          };
        });
        return {
          rows,
          note: "coreMessage is null when the walk is still going (lines on top of each other). The core applies the applet's one-pixel rule, so it can end earlier than exactWalk.",
        };
      },
    },

    pixel_rule_survey: {
      describe:
        "Walk all 1,180 settings of m (1–20) and n (2–60) with the real core from the opening C and D, and count how each ends: coinciding lines, happily back after 2q steps, back early by a near miss within one pixel, 'Attempt to retrace!' or 'Precision error'.",
      args: "{}",
      run: (args) => {
        const C = core();
        onlyKeys(args, []);
        const count = { coincidingLines: 0, happyAt2q: 0, earlyNearMiss: 0, retrace: 0, precisionError: 0, other: 0 };
        let settings = 0;
        for (let m = C.MIN_M; m <= C.MAX_M; m++) {
          for (let n = C.MIN_N; n <= C.MAX_N; n++) {
            settings++;
            const { q } = C.ratio(m, n);
            if (q === 1) { count.coincidingLines++; continue; }
            const s = C.run(C.setAngle(C.start(), m, n), WALK_LIMIT).state;
            if (s.announce === C.HAPPY) count[s.steps === 2 * q ? "happyAt2q" : "earlyNearMiss"]++;
            else if (s.announce === C.RETRACE) count.retrace++;
            else if (s.announce === C.PRECISION) count.precisionError++;
            else count.other++;
          }
        }
        const example = C.run(C.setAngle(C.start(), 4, 21), WALK_LIMIT).state;
        return {
          settings, ...count,
          example: {
            m: 4, n: 21, steps: example.steps, message: example.announce,
            missFromC: r(C.dist(example.V[example.V.length - 1], example.C)),
            exactWalk: exactWalk(C, C.setAngle(C.start(), 4, 21)),
          },
          note: "Only the opening C and D are surveyed. Every shortfall from 'happyAt2q' among differing lines comes from the applet's one-pixel tolerance or its rounding, which this port keeps.",
        };
      },
    },
  };
}

/** Replay the saved walk with the core and say what is on the screen; null if unreadable. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) return null;
  const C = core();
  const s = replay(C, state);
  if (!s) return null;
  const { p, q } = C.ratio(s.m, s.n);
  const last = s.V.length - 1;
  const gap = distanceGap(C, s);
  return {
    stateVersion,
    m: s.m, n: s.n, angle: r(s.angle), lowestTerms: { p, q }, linesCoincide: q === 1,
    C: { ...pt(s.C), distanceFromO: r(C.dist(s.C, s.O)), atO: C.dist(s.C, s.O) === 0 },
    D: { ...pt(s.D), distanceFromO: r(C.dist(s.D, s.O)) },
    cdLength: r(C.dist(s.C, s.D)),
    steps: s.steps,
    stepLength: r(s.stepLength),
    finished: s.announce !== null,
    message: s.announce,
    lastCorner: s.steps
      ? {
        line: lineName(last), ...pt(s.V[last]),
        distanceFromO: r(C.dist(s.V[last], s.O)), distanceFromC: r(C.dist(s.V[last], s.C)),
      }
      : null,
    largestPhantomDistanceGap: gap === null ? null : sig(gap),
    ending: verdict(C, s),
    boxesTicked: C.FLAG_NAMES.filter((k) => s.flags[k]),
    note:
      "Right Angle II is a demonstration, with nothing to win or lose. The first step is C to D, every later step has the same length and never goes straight back, and the phantom walk is its unfolding. "
      + (s.steps === 0
        ? "No walk has been made yet."
        : s.announce
          ? "This walk is over; Clear walk, a drag of C or D, or a new m or n starts another."
          : "The walk is still going."),
  };
}

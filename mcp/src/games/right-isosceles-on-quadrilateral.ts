/*
 * run_game_logic actions and saved-position reader for Right Isosceles
 * Triangles on a Quadrilateral.
 *
 * The real core is right-isosceles-on-quadrilateral/
 * right-isosceles-on-quadrilateral-core.js (global
 * RightIsoscelesOnQuadrilateralCore), copied into src/generated/cores/ at
 * build time. P, Q, R, S are the right-angle tips of the right isosceles
 * triangles whose long sides are AB, BC, CD, DA. Positions are in the
 * applet's screen coordinates (y downwards). With y turned upwards,
 * u = C - A, v = D - B and mu = (1 + i)/2:
 *   all on one hand:     PR = mu (v - iu),  QS = (1 - mu)(v - iu), i PR = -QS
 *   Q and S swapped:     P + R = Q' + S',   Q'S' = mu (v + iu)
 * The cut-the-knot page prints formula (6) as i PR = QS: the sign is wrong.
 * Every length and point below is measured with the real core.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C" | "D";
type Quad = Record<Corner, Pt>;
type State = Quad & { same: boolean; names: boolean; hint: boolean };
type Computed = {
  P: Pt; Q: Pt; R: Pt; S: Pt; gapPR: number; gapQS: number;
  meetPR: boolean; meetQS: boolean; finished: boolean; X: Pt | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; COINCIDENT: number; CORNERS: Corner[];
  dist(a: Pt, b: Pt): number;
  eligible(p: Pt): boolean;
  clampPoint(p: Pt): Pt | null;
  start(): State;
  midpoint(a: Pt, b: Pt): Pt;
  crossing(a: Pt, c: Pt, b: Pt, d: Pt): Pt | null;
  compute(s: State): Computed;
  labels(s: State): { key: string; text: string; at: Pt }[];
  describe(s: State): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { RightIsoscelesOnQuadrilateralCore: Core }>)["right-isosceles-on-quadrilateral"]
    .RightIsoscelesOnQuadrilateralCore;

/* Rounded for printing; "+ 0" turns -0 into 0. */
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const len = (a: Pt): number => Math.hypot(a.x, a.y);
/** A quarter turn counterclockwise as seen on screen, in screen coordinates (y down). */
const turn = (w: Pt): Pt => ({ x: w.y, y: -w.x });
/** The acute angle between two directions in degrees; null if either has no length. */
function lineAngle(a: Pt, b: Pt): number | null {
  if (len(a) < 1e-9 || len(b) < 1e-9) return null;
  return r6(Math.atan2(Math.abs(a.x * b.y - a.y * b.x), Math.abs(a.x * b.x + a.y * b.y)) * 180 / Math.PI);
}

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function argsObject(args: unknown): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

function point(v: unknown, what: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  else throw new Error(`${what} must be { x, y } or [x, y], got ${JSON.stringify(v)}`);
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${what} needs finite numbers x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boardPoint(C: Core, v: unknown, what: string): Pt {
  const p = point(v, what);
  if (!C.eligible(p)) {
    throw new Error(`${what} is off the board: need 2 < x < ${C.WIDTH} and 0 < y < ${C.HEIGHT - 2}, got (${p.x}, ${p.y})`);
  }
  return p;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function choice<T extends string>(args: Json, key: string, options: readonly T[], fallback: T): T {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (!options.includes(v as T)) {
    throw new Error(`argument "${key}" must be one of ${options.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as T;
}

/** The opening picture with any corners given in the arguments put in place. */
function quadArgs(C: Core, args: Json, names: readonly Corner[] = C.CORNERS): State {
  const s = C.start();
  for (const name of names) {
    if (args[name] !== undefined && args[name] !== null) s[name] = boardPoint(C, args[name], `corner ${name}`);
  }
  return s;
}

/** Convex, dented or crossed, and which way A, B, C, D run as seen on screen. */
function shapeOf(s: Quad) {
  const ring = [s.A, s.B, s.C, s.D];
  const turns = ring.map((p, i) => {
    const e = sub(ring[(i + 1) % 4], p), f = sub(ring[(i + 2) % 4], ring[(i + 1) % 4]);
    const size = len(e) * len(f);
    // y is downwards, so the sign is flipped to mean "left turn on screen".
    const c = size > 0 ? -(e.x * f.y - e.y * f.x) / size : 0;
    return Math.abs(c) < 1e-9 ? 0 : Math.sign(c);
  });
  if (turns.includes(0)) return { kind: "degenerate (corners coincide or three are in line)", traced: null };
  const left = turns.filter((t) => t > 0).length;
  if (left === 2) return { kind: "crossed", traced: null };
  return {
    kind: left === 4 || left === 0 ? "convex" : "dented",
    traced: left >= 3 ? "counterclockwise" : "clockwise",
  };
}

function reading(C: Core, s: State) {
  const g = C.compute(s);
  const u = sub(s.C, s.A), v = sub(s.D, s.B);
  const pr = sub(g.R, g.P), qs = sub(g.S, g.Q);
  const shape = shapeOf(s);
  let tips: string;
  if (!s.same) tips = "P and R are on one hand of their sides (as A, B, C, D are walked), Q and S on the other.";
  else if (shape.traced === null) tips = "All four tips are on the same hand of their sides; this shape has no consistent inside to name that hand by.";
  else {
    tips = shape.traced === "counterclockwise"
      ? "All four triangles are on the inward side of their sides (a tip may still poke out beyond the far side of a thin shape)."
      : "All four triangles are on the outward side of their sides.";
  }
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    options: { sameOrientation: s.same, names: s.names, hint: s.hint },
    tips: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R), S: pt(g.S) },
    shape,
    tipSides: tips,
    PR: r6(g.gapPR),
    QS: r6(g.gapQS),
    angleBetweenPRandQSDeg: lineAngle(pr, qs),
    midpointPR: pt(C.midpoint(g.P, g.R)),
    midpointQS: pt(C.midpoint(g.Q, g.S)),
    midpointDistance: r6(C.dist(C.midpoint(g.P, g.R), C.midpoint(g.Q, g.S))),
    diagonals: { AC: r6(len(u)), BD: r6(len(v)), angleDeg: lineAngle(u, v) },
    meeting: {
      PmeetsR: g.meetPR, QmeetsS: g.meetQS, finished: g.finished,
      meansCloserThan: C.COINCIDENT,
      crossingOfLinesACandBD: g.X ? pt(g.X) : null,
    },
    namesShown: s.names ? C.labels(s).map((l) => l.text) : [],
    status: C.describe(s),
  };
}

const LAW =
  "With every triangle on the same hand of its side, PR and QS are equally long and at right angles for every quadrilateral, even a dented or crossed one (Van Aubel's theorem). With Q and S swapped to the other hand, PR and QS have the same midpoint, so PQRS is a parallelogram (possibly flattened).";

function savedState(C: Core, state: unknown): State {
  if (!isPlain(state)) throw new Error("the saved state must be an object");
  const corner = (n: Corner) => boardPoint(C, state[n], `saved corner ${n}`);
  const bool = (k: string): boolean => {
    const v = state[k];
    if (typeof v !== "boolean") throw new Error(`saved "${k}" must be true or false`);
    return v;
  };
  const s: State = {
    A: corner("A"), B: corner("B"), C: corner("C"), D: corner("D"),
    same: bool("same"), names: bool("names"), hint: bool("hint"),
  };
  // The page also saves what the core computed, rounded to two decimals.
  const g = C.compute(s);
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.0051;
  for (const k of ["P", "Q", "R", "S"] as const) {
    const p = point(state[k], `saved tip ${k}`);
    if (!near(p.x, g[k].x) || !near(p.y, g[k].y)) throw new Error(`saved tip ${k} does not fit the saved corners`);
  }
  for (const k of ["gapPR", "gapQS"] as const) {
    const n = state[k];
    if (typeof n !== "number" || !near(n, g[k])) throw new Error(`saved "${k}" does not fit the saved corners`);
  }
  if (bool("finished") !== g.finished) throw new Error('saved "finished" does not fit the saved corners');
  return s;
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        `Place the corners (any of A, B, C, D as {x, y} on the 400 x 350 board, y downwards; omitted ones stay where the page opens) and measure the tips P, Q, R, S, the segments PR and QS, their angle and midpoints, the diagonals and the page's status line. Set same to false to put Q and S on the other hand. ${LAW}`,
      args: '{"A":{"x":300,"y":200},"B":{"x":260,"y":80},"C":{"x":90,"y":110},"D":{"x":150,"y":300},"same":true}',
      run: (raw) => {
        const C = core();
        const args = argsObject(raw);
        const s = quadArgs(C, args);
        s.same = flag(args, "same", true);
        return { ...reading(C, s), law: LAW };
      },
    },

    meeting_spot: {
      describe:
        "Find where one corner ('move', default D) must go, the other three staying put, for a pair of tips ('pair': PR, default, or QS) to meet exactly, with the arrow-key presses that get there on the page. With same true both pairs meet together, when BD is AC turned a quarter turn counterclockwise; with same false QS needs the clockwise turn. This gives away the answer to 'can you make P and R meet?', so let the learner try first.",
      args: '{"move":"D","pair":"PR","same":true}',
      run: (raw) => {
        const C = core();
        const args = argsObject(raw);
        const s = quadArgs(C, args);
        s.same = flag(args, "same", true);
        const name = choice<Corner>(args, "move", C.CORNERS, "D");
        const pair = choice(args, "pair", ["PR", "QS"] as const, "PR");
        // Wanted: v = k i u, with u = C - A, v = D - B.
        const k = !s.same && pair === "QS" ? -1 : 1;
        const times = (w: Pt, n: number): Pt => ({ x: w.x * n, y: w.y * n });
        const u = sub(s.C, s.A), v = sub(s.D, s.B);
        const spot: Pt =
          name === "D" ? add(s.B, times(turn(u), k))
          : name === "B" ? sub(s.D, times(turn(u), k))
          : name === "A" ? add(s.C, times(turn(v), k))
          : sub(s.A, times(turn(v), k));
        const exact: State = { ...s, [name]: spot };
        const g = C.compute(exact);
        const onBoard = C.eligible(spot);
        const from = s[name];
        const right = Math.round(spot.x - from.x), down = Math.round(spot.y - from.y);
        const reached = C.clampPoint({ x: from.x + right, y: from.y + down }) as Pt;
        const pressed = C.compute({ ...s, [name]: reached });
        const met = pair === "PR" ? pressed.meetPR : pressed.meetQS;
        const presses = (n: number, plus: string, minus: string) => ({
          key: n === 0 ? null : n > 0 ? plus : minus,
          withShift: Math.floor(Math.abs(n) / 10),
          plain: Math.abs(n) % 10,
        });
        return {
          move: name, pair, sameOrientation: s.same,
          from: pt(from), to: pt(spot), onBoard,
          atThatSpot: { PR: r6(g.gapPR), QS: r6(g.gapQS), tips: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R), S: pt(g.S) } },
          arrowKeys: onBoard && met
            ? {
              horizontal: presses(right, "ArrowRight", "ArrowLeft"),
              vertical: presses(down, "ArrowDown", "ArrowUp"),
              cornerEndsAt: pt(reached),
              PR: r6(pressed.gapPR), QS: r6(pressed.gapQS),
              status: C.describe({ ...s, [name]: reached }),
            }
            : null,
          note: onBoard
            ? "A press moves the corner 1 unit (10 with Shift). Tips count as meeting when closer than 1 unit."
            : "That spot is off the board, so this corner cannot make the pair meet exactly there. Move another corner, or reshape the other three.",
        };
      },
    },

    formula_check: {
      describe:
        "Test the cut-the-knot page's formula (6), i·PR = QS (all triangles on the same hand), on any corners. The sign is wrong: i·PR = -QS for every quadrilateral, with no extra condition; the printed version holds only when QS has no length. Vectors are reported with y upwards, where multiplying by i is a quarter turn counterclockwise.",
      args: '{"D":{"x":150,"y":300}}',
      run: (raw) => {
        const C = core();
        const s = quadArgs(C, argsObject(raw));
        const g = C.compute(s);
        const up = (w: Pt): Pt => ({ x: w.x, y: -w.y });
        const pr = up(sub(g.R, g.P)), qs = up(sub(g.S, g.Q));
        const iPR = { x: -pr.y, y: pr.x };
        const u = up(sub(s.C, s.A)), v = up(sub(s.D, s.B));
        const correct = len(add(iPR, qs)), printed = len(sub(iPR, qs));
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          PR: pt(pr), iTimesPR: pt(iPR), QS: pt(qs),
          correctFormula: { says: "i·PR = -QS", error: r6(correct), holds: correct < 1e-6 },
          printedFormula: { says: "i·PR = QS", error: r6(printed), holds: printed < 1e-6 },
          condition4: { says: "i·AC = BD", error: r6(len(sub(v, { x: -u.y, y: u.x }))) },
          note:
            "PR = mu(BD - i·AC) and QS = (1 - mu)(BD - i·AC) with mu = (1 + i)/2. So i·AC = BD is not what makes PR and QS perpendicular: it is exactly the condition that shrinks both to nothing.",
        };
      },
    },

    meeting_line: {
      describe:
        "The page's 'How come?': with Q and S on the other hand, build D exactly so that P meets R from corners A, B, C, then check that the crossing X of lines AC and BD lies on line QS together with P, at 45 degrees to both diagonals. D is computed and may fall off the board.",
      args: '{"A":{"x":300,"y":200},"B":{"x":260,"y":80},"C":{"x":90,"y":110}}',
      run: (raw) => {
        const C = core();
        const args = argsObject(raw);
        const s = quadArgs(C, args, ["A", "B", "C"]);
        s.same = false;
        const u = sub(s.C, s.A);
        if (len(u) < 1) throw new Error("corners A and C must be at least 1 unit apart to have a diagonal");
        s.D = add(s.B, turn(u));
        const g = C.compute(s);
        const X = C.crossing(s.A, s.C, s.B, s.D) as Pt;
        const line = sub(g.S, g.Q);
        const off = (p: Pt): number => {
          const w = sub(p, g.Q);
          return Math.abs(w.x * line.y - w.y * line.x) / len(line);
        };
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          DOnBoard: C.eligible(s.D),
          tips: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R), S: pt(g.S) },
          PR: r6(g.gapPR), QS: r6(g.gapQS), X: pt(X),
          distanceFromLineQS: { P: r6(off(g.P)), R: r6(off(g.R)), X: r6(off(X)) },
          angleOfLineQSWithACDeg: lineAngle(line, u),
          angleOfLineQSWithBDDeg: lineAngle(line, sub(s.D, s.B)),
          why:
            "Put X at 0, so A = -t·u, B = -w·i·u, C = (1 - t)·u, D = (1 - w)·i·u with t, w real. Then P = R, Q and S all come out as real multiples of (1 - mu)·u, so they lie on one line through X at 45 degrees to both diagonals.",
        };
      },
    },
  };
}

/** Validate what Track.state saved and measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Right Isosceles Triangles on a Quadrilateral state version ${stateVersion}`);
  }
  const C = core();
  const s = savedState(C, state);
  return {
    stateVersion,
    ...reading(C, s),
    law: LAW,
    note:
      "A picture to explore: it finishes when P meets R (or, with Q and S on the other hand, when Q meets S). Coordinates are the board's, 400 x 350 with y downwards.",
  };
}

/*
 * run_game_logic actions and saved-position reader for Right Angle in an
 * Equilateral Triangle II.
 *
 * The real core is right-in-equilateral-2/right-in-equilateral-2-core.js
 * (global RightInEquilateral2Core), copied into src/generated/cores/ at build
 * time. ABC is equilateral, a parallel to AC meets AB at P and BC at M, D is
 * the centre of BMP and E the midpoint of CP; u = BP / BA, positive towards A.
 * The page asks for the angles of ADE, so position() describes the picture
 * without naming them or the proof: those are in the actions, for when the
 * learner has guessed. Every number is measured on the core's own points; see
 * _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Picture = { u: number; A: Pt; B: Pt; C: Pt; P: Pt; M: Pt; D: Pt; E: Pt; N: Pt; Q: Pt; F: Pt };
type Computed = Picture & {
  angles: Record<"DAE" | "ADE" | "AED" | "ABD" | "ACF" | "DAF", number | null>;
  lengths: Record<
    "AB" | "AC" | "BM" | "MP" | "PB" | "CQ" | "QN" | "NC" | "CF" | "DP" | "BD" | "AD" | "AF" | "DF" | "AE" | "DE",
    number
  >;
};
type State = { u: number; showNames: boolean; showHint: boolean; moves: number; explored: boolean };
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; START_U: number; MIN_U: number; MAX_U: number;
  dist(a: Pt, b: Pt): number;
  midpoint(a: Pt, b: Pt): Pt;
  fraction(p: Pt): number;
  drag(pointer: Pt): Pt | null;
  construct(u: number): Picture | null;
  compute(s: { u: number }): Computed | null;
  start(options?: Json): State;
  result(s: State): string | null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { RightInEquilateral2Core: Core }>)["right-in-equilateral-2"]
    .RightInEquilateral2Core;

/* The page saves u to four decimals, which can step just past an end of the slide. */
const SAVED_SLACK = 5e-5;

const round = (v: number, k: number): number => {
  const r = Math.round(v * k) / k;
  return r === 0 ? 0 : r;
};
const r4 = (v: number): number => round(v, 1e4);
const r6 = (v: number): number => round(v, 1e6);
const deg = (v: number | null): number | null => (v === null ? null : r4(v));
const pt = (p: Pt): Pt => ({ x: r4(p.x), y: r4(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function object(v: unknown, what: string): Json {
  if (!isPlain(v)) throw new Error(`${what} must be an object`);
  return v;
}

function finiteNumber(v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`${what} must be a finite number, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

/** u within the stretch of the line AB that a drag can reach. */
function checkU(C: Core, v: unknown, what: string): number {
  const u = finiteNumber(v, what);
  if (u < C.MIN_U - SAVED_SLACK || u > C.MAX_U + SAVED_SLACK) {
    throw new Error(`${what} must be from ${r4(C.MIN_U)} to ${r4(C.MAX_U)} (BP / BA, positive towards A), got ${u}`);
  }
  return Math.min(C.MAX_U, Math.max(C.MIN_U, u));
}

function uArg(C: Core, args: Json): number {
  const a = object(args, "arguments");
  return a.u === undefined || a.u === null ? C.START_U : checkU(C, a.u, 'argument "u"');
}

function picture(C: Core, u: number): Computed {
  const g = C.compute({ u });
  if (!g) throw new Error(`the core could not build the picture for u = ${u}`);
  return g;
}

function whereIs(u: number): string {
  const percent = (x: number): string => (x * 100 < 1 ? "less than 1%" : `${Math.round(x * 100)}%`);
  if (Math.abs(u) < 0.0005) return "P is on B, and the small triangle BMP has shrunk to a point.";
  if (Math.abs(u - 1) < 0.0005) return "P is on A.";
  if (u < 0) return `P is past B, by ${percent(-u)} of the length of AB.`;
  if (u > 1) return `P is past A, by ${percent(u - 1)} of the length of AB.`;
  return `P is ${percent(u)} of the way from B to A.`;
}

const area = (p: Pt, q: Pt, r: Pt): number =>
  Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;

/** p turned about o; positive degrees look clockwise on the screen (y points down). */
function turn(o: Pt, p: Pt, degrees: number): Pt {
  const t = degrees * Math.PI / 180;
  const x = p.x - o.x, y = p.y - o.y;
  return { x: o.x + x * Math.cos(t) - y * Math.sin(t), y: o.y + x * Math.sin(t) + y * Math.cos(t) };
}

const adeAngles = (g: Computed) => ({ A: deg(g.angles.DAE), D: deg(g.angles.ADE), E: deg(g.angles.AED) });

const sizes = (C: Core, g: Computed) => ({
  AD: r4(g.lengths.AD), DE: r4(g.lengths.DE), AE: r4(g.lengths.AE),
  ADoverAB: r6(g.lengths.AD / g.lengths.AB),
  area: r4(area(g.A, g.D, g.E)),
  adSquaredOverAbSquared: r6((g.lengths.AD / g.lengths.AB) ** 2),
  formula: r6(1 - g.u + g.u * g.u / 3),
});

const SPOILER =
  "This gives away what the page asks the learner to find; let them drag P and guess first.";

export function actions(): GameActions {
  return {
    measure_triangle: {
      describe:
        `Build the picture for P at u = BP / BA (default 0.3, the opening; negative is past B, above 1 past A) with the real core and measure triangle ADE: its three angles and its sides. ${SPOILER}`,
      args: '{"u":0.3}',
      run: (args) => {
        const C = core();
        const g = picture(C, uArg(C, args));
        return {
          u: r6(g.u), where: whereIs(g.u),
          range: { min: r4(C.MIN_U), max: r4(C.MAX_U) },
          points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), P: pt(g.P), M: pt(g.M), D: pt(g.D), E: pt(g.E) },
          sideAB: r4(g.lengths.AB), sideBMP: r4(g.lengths.BM),
          angles: adeAngles(g),
          triangle: sizes(C, g),
          note: "The angles at A, D and E come out as 30°, 60° and 90° at every position of P; the size of ADE changes.",
        };
      },
    },

    sweep: {
      describe:
        `Measure the angles and size of ADE at several positions of P: pass "values", 1 to 25 values of u = BP / BA inside the slide, or take the default six, which include both ends beyond AB and P on B and on A. ${SPOILER}`,
      args: '{"values":[-0.5,0,0.3,1,1.5,1.6]}',
      run: (args) => {
        const C = core();
        const v = object(args, "arguments").values ?? [-0.5, 0, 0.3, 1, 1.5, 1.6];
        if (!Array.isArray(v) || v.length < 1 || v.length > 25) {
          throw new Error('argument "values" must be an array of 1 to 25 values of u');
        }
        const rows = v.map((x, i) => {
          const g = picture(C, checkU(C, x, `values[${i}]`));
          return { u: r6(g.u), angles: adeAngles(g), triangle: sizes(C, g) };
        });
        return {
          rows,
          note: "The angles stay 30°, 60°, 90°. The size follows AD² = AB² × (1 − u + u²/3), smallest at u = 1.5, where AD is half of AB.",
        };
      },
    },

    half_turn: {
      describe:
        "The hint's second small triangle at a given u: build CQN and its centre F with the core, and check that a half turn about E, the midpoint of CP, takes P to C, M to Q, B to N and D to F. A step towards the proof; it does not name the angles of ADE.",
      args: '{"u":0.3}',
      run: (args) => {
        const C = core();
        const g = picture(C, uArg(C, args));
        const pairs = ([["P", "C"], ["M", "Q"], ["B", "N"], ["D", "F"]] as const).map(([from, to]) => {
          const gap = C.dist(C.midpoint(g[from], g[to]), g.E);
          return { from, to, midpointIsE: gap < 1e-7 };
        });
        const cfMinusPd = Math.hypot((g.F.x - g.C.x) - (g.P.x - g.D.x), (g.F.y - g.C.y) - (g.P.y - g.D.y));
        const flat = Math.abs(g.u) < 1e-9; // the only place on the slide where CF and DP vanish
        return {
          u: r6(g.u), where: whereIs(g.u),
          points: { E: pt(g.E), Q: pt(g.Q), N: pt(g.N), F: pt(g.F), D: pt(g.D) },
          sidesCQN: { CQ: r4(g.lengths.CQ), QN: r4(g.lengths.QN), NC: r4(g.lengths.NC) },
          sidesBMP: { BM: r4(g.lengths.BM), MP: r4(g.lengths.MP), PB: r4(g.lengths.PB) },
          pairs,
          cfEqualsAndParallelsDp: cfMinusPd < 1e-7,
          CF: r4(g.lengths.CF), DP: r4(g.lengths.DP),
          cfpdIsFlat: flat,
          note: flat
            ? "With P on B, CFPD is squashed flat, but E is still the midpoint of DF."
            : "CF is equal and parallel to DP, so CFPD is a parallelogram and its diagonals CP and DF cut each other in half at E.",
        };
      },
    },

    turn_about_a: {
      describe:
        `The page's proof at a given u: compare triangles ABD and ACF, turn D by 60° about A onto F, and measure triangle ADF. ${SPOILER}`,
      args: '{"u":0.3}',
      run: (args) => {
        const C = core();
        const g = picture(C, uArg(C, args));
        const landed = turn(g.A, g.D, 60);
        const gap = C.dist(landed, g.F);
        const abd = deg(g.angles.ABD), acf = deg(g.angles.ACF);
        const onB = abd === null || acf === null;
        return {
          u: r6(g.u), where: whereIs(g.u),
          AB: r4(g.lengths.AB), AC: r4(g.lengths.AC), BD: r4(g.lengths.BD), CF: r4(g.lengths.CF),
          angleABD: abd, angleACF: acf,
          turn: { degrees: 60, centre: "A", clockwiseOnScreen: true, takesBtoC: C.dist(turn(g.A, g.B, 60), g.C) < 1e-7, takesDtoF: gap < 1e-7 },
          ADF: { AD: r4(g.lengths.AD), AF: r4(g.lengths.AF), DF: r4(g.lengths.DF), angleDAF: deg(g.angles.DAF) },
          E: { isMidpointOfDF: C.dist(C.midpoint(g.D, g.F), g.E) < 1e-7 },
          anglesOfADE: adeAngles(g),
          note: onB
            ? "With P on B, D is B and F is C, so the angles ABD and ACF do not exist; ADF is ABC itself and E is the midpoint of its side."
            : `ABD and ACF are both ${g.u > 0 ? "30°" : "150° (P is past B, where the page's 30° is not true)"}, with AB = AC and BD = CF, so the two triangles are congruent. ADF is equilateral and ADE is half of it.`,
        };
      },
    },

    drag_point: {
      describe:
        'Where P lands for a pointer on the 500 by 500 board: pass "x" and "y" in board units (y points down). The core keeps the pointer 3 units inside the canvas, as the applet does, and drops it square onto the line AB.',
      args: '{"x":142,"y":100}',
      run: (args) => {
        const C = core();
        const a = object(args, "arguments");
        const pointer = { x: finiteNumber(a.x, 'argument "x"'), y: finiteNumber(a.y, 'argument "y"') };
        const P = C.drag(pointer);
        if (!P) throw new Error("the core could not place P for that pointer");
        const u = C.fraction(P);
        return {
          pointer, P: pt(P), u: r6(u), where: whereIs(u),
          range: { min: r4(C.MIN_U), max: r4(C.MAX_U) },
        };
      },
    },
  };
}

/** What the core can say about the position the page saved, short of the answer. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Right Angle in an Equilateral Triangle II state version ${stateVersion}`);
  }
  const C = core();
  const s = object(state, "the saved state");
  const u = checkU(C, s.u, 'saved "u"');
  for (const key of ["showNames", "showHint", "explored"]) {
    if (typeof s[key] !== "boolean") throw new Error(`saved "${key}" must be true or false`);
  }
  const moves = finiteNumber(s.moves, 'saved "moves"');
  if (!Number.isSafeInteger(moves) || moves < 0) {
    throw new Error(`saved "moves" must be a whole number of at least 0, got ${moves}`);
  }
  const g = picture(C, u);

  /* The page saves the three measured angles too. They are checked, not repeated. */
  let savedAnglesMatchCore: boolean | null = null;
  if (s.angles !== undefined) {
    const a = object(s.angles, 'saved "angles"');
    const mine = adeAngles(g);
    savedAnglesMatchCore = (["A", "D", "E"] as const)
      .map((k) => Math.abs(finiteNumber(a[k], `saved "angles.${k}"`) - (mine[k] as number)) <= 0.011)
      .every(Boolean);
  }

  const showNames = s.showNames as boolean;
  const showHint = s.showHint as boolean;
  const explored = s.explored as boolean;
  return {
    stateVersion,
    u: r4(u), where: whereIs(u),
    showNames, showHint, moves, explored,
    finished: C.result({ u, showNames, showHint, moves, explored }) === "done",
    savedAnglesMatchCore,
    picture: {
      P: pt(g.P), M: pt(g.M), D: pt(g.D), E: pt(g.E),
      sideAB: r4(g.lengths.AB), sideBMP: r4(g.lengths.BM), AD: r4(g.lengths.AD),
      hintPoints: showHint ? { Q: pt(g.Q), N: pt(g.N), F: pt(g.F) } : null,
    },
    note:
      "This is a demo with no win or loss: it counts as played once P has been moved or the hint switched. The question is what stays the same about triangle ADE as P slides, so ask for a guess before measuring. "
      + (showHint
        ? "The hint is on: it shows CQN, a copy of BMP, with centre F, and E halfway from D to F. Ask how CQN is related to BMP, and what the segments from A to D and to F have to do with each other."
        : "The hint is off. Suggest dragging P a long way, past B or past A too, and comparing the shape and the size of ADE.")
      + " The actions measure_triangle, sweep and turn_about_a give the answer away; half_turn is a gentler step.",
  };
}

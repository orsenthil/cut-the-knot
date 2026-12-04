/*
 * run_game_logic actions and saved-position reader for Rusty Compass.
 *
 * The real core is rusty-compass/rusty-compass-core.js (global
 * RustyCompassCore), copied into src/generated/cores/ at build time; it does
 * not use assets/geom.js, which only the page draws with. A compass stuck at
 * the opening R draws circles about A and B; when 2R > AB they meet at D, the
 * circle about D meets them again at E and F, and the circles about E and F
 * meet at D and at C, with ABC equilateral. Angle BCD is 30 degrees only
 * while R < AB; it is 150 when R > AB and undefined when R = AB (C is D).
 *
 * The page's A, B and R are whole numbers, so which case applies is decided
 * here in exact integer arithmetic (4R^2 against AB^2), not from a rounded
 * length. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type State = {
  A: Pt; B: Pt; R: number;
  showNames: boolean; showLines: boolean; showMoreLines: boolean; removeCircles: boolean;
};
type Built = { stage: string; d: number; c1: Circle; c2: Circle; D: Pt; E: Pt; F: Pt; C: Pt };
type Core = {
  start(options?: Json): State;
  compute(s: State): Built;
  describe(s: State): string;
  intersect(p: Circle, q: Circle): Pt[] | null;
  angleDegrees(v: Pt, p: Pt, q: Pt): number;
  onBoard(p: Pt): boolean;
  OPTIONS: (keyof State)[];
  constants: {
    WIDTH: number; HEIGHT: number; EDGE: number;
    R_DEFAULT: number; R_MIN: number; R_MAX: number;
  };
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { RustyCompassCore: Core }>)["rusty-compass"].RustyCompassCore;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-5;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** 1 or -1 for the two sides of the line AB, 0 for a point on it. */
const side = (A: Pt, B: Pt, p: Pt): number => {
  const v = (B.x - A.x) * (p.y - A.y) - (B.y - A.y) * (p.x - A.x);
  return Math.abs(v) <= 1e-6 ? 0 : Math.sign(v);
};
const equilateral = (A: Pt, B: Pt, p: Pt): boolean => near(dist(A, p), dist(A, B)) && near(dist(B, p), dist(A, B));

function whole(v: unknown, what: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${what} must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

function point(C: Core, v: unknown, what: string): Pt {
  if (!isPlain(v) && !(Array.isArray(v) && v.length === 2)) {
    throw new Error(`${what} must be { x, y } or [x, y], got ${JSON.stringify(v) ?? "nothing"}`);
  }
  const [x, y] = Array.isArray(v) ? v : [v.x, v.y];
  const { WIDTH, HEIGHT, EDGE } = C.constants;
  return { x: whole(x, `${what}.x`, EDGE, WIDTH - EDGE), y: whole(y, `${what}.y`, EDGE, HEIGHT - EDGE) };
}

const radius = (C: Core, v: unknown, what: string): number => whole(v, what, C.constants.R_MIN, C.constants.R_MAX);

/** A position from arguments; what is left out comes from the opening picture. */
function fromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  if (args.A !== undefined) s.A = point(C, args.A, 'argument "A"');
  if (args.B !== undefined) s.B = point(C, args.B, 'argument "B"');
  if (args.R !== undefined) s.R = radius(C, args.R, 'argument "R"');
  return s;
}

function radiiArg(C: Core, args: Json, fallback: number[]): number[] {
  const v = args.radii;
  if (v === undefined) return fallback;
  if (!Array.isArray(v) || v.length < 1 || v.length > 40) {
    throw new Error('argument "radii" must be an array of 1 to 40 compass openings');
  }
  return v.map((x, i) => radius(C, x, `radii[${i}]`));
}

/** Which picture the position gives, decided exactly on whole numbers. */
function classify(s: State) {
  const dx = s.B.x - s.A.x, dy = s.B.y - s.A.y;
  const squared = dx * dx + dy * dy;
  const stage = Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? "same"
    : 4 * s.R * s.R > squared ? "built"
    : 4 * s.R * s.R === squared ? "touch" : "apart";
  const openingAgainstAB = s.R * s.R < squared ? "shorter" : s.R * s.R > squared ? "longer" : "equal";
  return { squared, stage, openingAgainstAB, AB: Math.sqrt(squared) };
}

function reading(C: Core, s: State) {
  const k = classify(s);
  const base = {
    A: s.A, B: s.B, R: s.R, AB: r6(k.AB), halfAB: r6(k.AB / 2),
    stage: k.stage, openingAgainstAB: k.openingAgainstAB,
    statusLine: C.describe(s),
  };
  if (k.stage !== "built") {
    return {
      ...base,
      built: false,
      why: k.stage === "same"
        ? "A and B are within one unit of each other both across and down; the core treats them as one point."
        : k.stage === "touch"
          ? "The opening is exactly half of AB: the circles about A and B only touch, and the applet and the page stop at those two circles. The page's construction asks for more than half."
          : "The opening is less than half of AB, so the circles about A and B do not meet.",
    };
  }
  const g = C.compute(s);
  const { A, B, R } = s;
  const equal = k.openingAgainstAB === "equal";
  return {
    ...base,
    built: true,
    points: { D: pt(g.D), E: pt(g.E), F: pt(g.F), C: pt(g.C) },
    sides: { AB: r6(k.AB), BC: r6(dist(B, g.C)), CA: r6(dist(g.C, A)) },
    angles: {
      atC_ACB: r6(C.angleDegrees(g.C, A, B)),
      BED: r6(C.angleDegrees(g.E, B, g.D)),
      BCD: equal ? null : r6(C.angleDegrees(g.C, B, g.D)),
      ACD: equal ? null : r6(C.angleDegrees(g.C, A, g.D)),
      rule: equal
        ? "The opening equals AB, so C and D are the same point and angles BCD and ACD do not exist."
        : k.openingAgainstAB === "shorter"
          ? "The opening is shorter than AB: BCD is half of the 60-degree angle BED, so 30 degrees, as the page says."
          : "The opening is longer than AB: D lies beyond C, so BCD and ACD are each 150 degrees, not the 30 the cut-the-knot page states. The angle at C is still 360 - 150 - 150 = 60.",
    },
    distanceCD: r6(dist(g.C, g.D)),
    onTheDrawing: { C: C.onBoard(g.C), D: C.onBoard(g.D), E: C.onBoard(g.E), F: C.onBoard(g.F) },
    claims: {
      ABCEquilateral: equilateral(A, B, g.C),
      DonCirclesAandB: near(dist(g.D, A), R) && near(dist(g.D, B), R),
      BDEEquilateral: [dist(B, g.D), dist(B, g.E), dist(g.D, g.E)].every((v) => near(v, R)),
      ADFEquilateral: [dist(A, g.D), dist(A, g.F), dist(g.D, g.F)].every((v) => near(v, R)),
      circlesEandFpassThroughDandC: [dist(g.E, g.D), dist(g.F, g.D), dist(g.E, g.C), dist(g.F, g.C)].every((v) => near(v, R)),
      CEqualsEplusFminusD: near(g.C.x, g.E.x + g.F.x - g.D.x) && near(g.C.y, g.E.y + g.F.y - g.D.y),
    },
  };
}

/** B turned about A by 60 degrees, towards the side of AB that `s` names. */
function turned(A: Pt, B: Pt, s: number): Pt {
  const x = B.x - A.x, y = B.y - A.y, c = 0.5, n = s * Math.sqrt(3) / 2;
  return { x: A.x + c * x - n * y, y: A.y + n * x + c * y };
}

export function actions(): GameActions {
  return {
    construct: {
      describe:
        "Run the five-circle construction with the real core for points A and B (whole board units, x 10-490, y 10-380) and a compass opening R (37-210); anything left out comes from the opening picture. Gives D, E, F, C, the sides, the angles and the checks, or says why nothing is built (circles apart, touching, or A on B).",
      args: '{"A":{"x":185,"y":130},"B":{"x":315,"y":130},"R":75}',
      run: (args) => {
        const C = core();
        return reading(C, fromArgs(C, args));
      },
    },

    opening_sweep: {
      describe:
        "Keep A and B fixed and try several compass openings (\"radii\", up to 40 whole numbers 37-210). Shows when the triangle can be built, that C is the same point (B turned 60 degrees about A) for every such opening, and that angle BCD is 30 degrees when R < AB, 150 when R > AB and undefined when R = AB.",
      args: '{"radii":[50,65,75,100,130,150,210]}',
      run: (args) => {
        const C = core();
        const s = fromArgs(C, args);
        const rows = radiiArg(C, args, [50, 65, 75, 100, 130, 150, 210]).map((R) => {
          const t = { ...s, R };
          const k = classify(t);
          if (k.stage !== "built") return { R, stage: k.stage, openingAgainstAB: k.openingAgainstAB };
          const g = C.compute(t);
          return {
            R, stage: k.stage, openingAgainstAB: k.openingAgainstAB,
            C: pt(g.C), D: pt(g.D),
            angleBCD: k.openingAgainstAB === "equal" ? null : r6(C.angleDegrees(g.C, t.B, g.D)),
            equilateral: equilateral(t.A, t.B, g.C),
            CisBTurned60AboutA: dist(g.C, turned(t.A, t.B, side(t.A, t.B, g.D))) <= 1e-5,
          };
        });
        const built = rows.filter((r): r is typeof r & { C: Pt } => "C" in r);
        return {
          A: s.A, B: s.B, AB: r6(classify(s).AB), rows,
          sameCForEveryBuiltOpening: built.length
            ? built.every((r) => dist(r.C, built[0].C) <= 1e-5) : null,
        };
      },
    },

    other_choices: {
      describe:
        "For one buildable position, try every choice the story leaves open: the circle about D meets each of the first two circles twice, giving four E-F pairs, of which exactly two make ABC equilateral (one on each side of AB; the other two put C on the line AB). Also shows that taking the other meeting point as D gives the mirror triangle.",
      args: '{"R":75}',
      run: (args) => {
        const C = core();
        const s = fromArgs(C, args);
        const k = classify(s);
        if (k.stage !== "built") {
          throw new Error(`nothing is built here (${k.stage}): the opening must be more than half of AB (${r6(k.AB)}) and A apart from B`);
        }
        const g = C.compute(s);
        const meet = (p: Circle, q: Circle): Pt[] => {
          const hits = C.intersect(p, q);
          if (!hits) throw new Error("the core found no meeting point for these circles");
          return hits;
        };
        const choose = (D: Pt) => {
          const third = { center: D, r: s.R };
          const pairs = [];
          for (const E of meet(third, g.c2)) {
            for (const F of meet(g.c1, third)) {
              const apex = { x: E.x + F.x - D.x, y: E.y + F.y - D.y };
              pairs.push({
                E: pt(E), F: pt(F), C: pt(apex),
                equilateral: equilateral(s.A, s.B, apex),
                sideOfAB: side(s.A, s.B, apex),
              });
            }
          }
          return pairs;
        };
        const hits = meet(g.c1, g.c2);
        const mirror = choose(hits[1]);
        const wanted = side(s.A, s.B, hits[1]);
        const other = mirror.find((p) => p.equilateral && p.sideOfAB === wanted);
        return {
          A: s.A, B: s.B, R: s.R,
          pageD: pt(g.D), pageC: pt(g.C), pageSideOfAB: side(s.A, s.B, g.C),
          fourPairsFromPageD: choose(g.D),
          otherD: pt(hits[1]),
          mirrorC: other ? other.C : null,
          note: "sideOfAB is 1 or -1 for the two sides of the line AB and 0 for a point on it. The page follows the applet's choice of D, E and F.",
        };
      },
    },
  };
}

/** The position Track.state saved: A, B, the opening R and the four boxes. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rusty Compass state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Rusty Compass state must be an object");
  const C = core();
  const s = C.start();
  s.A = point(C, state.A, "saved A");
  s.B = point(C, state.B, "saved B");
  s.R = radius(C, state.R, "saved R");
  const boxes: Record<string, boolean> = {};
  for (const name of C.OPTIONS) {
    const v = state[name];
    if (typeof v !== "boolean") throw new Error(`saved "${name}" must be true or false`);
    boxes[name] = v;
  }
  const r = reading(C, s);
  return {
    stateVersion,
    ...r,
    boxes,
    onScreen: {
      circlesAboutAandB: !boxes.removeCircles,
      otherThreeCircles: r.built,
      yellowC: r.built,
      dotsDEF: r.built && boxes.showNames,
      names: !boxes.showNames ? [] : r.built ? ["A", "B", "C", "D", "E", "F"] : ["A", "B"],
      triangleAndSpokeLines: r.built && boxes.showLines,
      lineCD: r.built && boxes.showMoreLines,
    },
    note: "This page is a demonstration with nothing to win or lose. The learner can drag A and B, slide the compass opening and tick boxes.",
  };
}

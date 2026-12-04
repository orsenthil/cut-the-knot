/*
 * run_game_logic actions and saved-position reader for Seven Circles Theorem.
 *
 * The real core is seven-circles-theorem/seven-circles-theorem-core.js (global
 * SevenCirclesTheoremCore), copied into src/generated/cores/ at build time.
 * Circle C has centre o and passes through b; c holds the centres of circles 1
 * to 6, each of radius |R - distance from o|, so that it touches C at Ai on
 * the ray from o. The three lines are A1A4, A2A5 and A3A6.
 *
 * The page's status counts neighbours within 2 units as touching and lines
 * within 6 units as meeting. The reading here keeps those apart from what is
 * exact: the parity rule (the lines pass through one point, or are all
 * parallel, exactly when the touching points make an odd number of turns) is
 * claimed only for an exactly closed ring wholly on one side of C, with
 * circles of positive size and distinct opposite touching points. See
 * _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { o: Pt; b: Pt; c: Pt[] };
type Circle = { center: Pt; radius: number; inside: boolean; a: Pt | null };
type Geometry = {
  R: number; circles: Circle[]; pairs: { gap: number; touch: boolean }[]; a: (Pt | null)[];
  q: Pt | null; spread: number | null; touching: number; finished: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_R: number; OUTSIDE_R: number; TOUCH: number; MEET: number;
  start(random?: () => number): State;
  clampPoint(p: Pt): Pt;
  geometry(state: State): Geometry;
  turns(g: Geometry, o: Pt): number | null;
  loop(o: Pt, R: number, ratios: number[], angle0: number, inside: boolean, m: number): Pt[] | null;
  sixth(state: State): ({ center: Pt; radius: number } | null)[] | null;
  chainOfFive(g: Geometry): boolean;
  swap(state: State): { state?: State; error?: string };
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  describe(state: State): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SevenCirclesTheoremCore: Core }>)["seven-circles-theorem"]
    .SevenCirclesTheoremCore;

const round = (v: number, places = 6): number => {
  const k = 10 ** places;
  const n = Math.round(v * k) / k;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const plainState = (s: State): State => {
  const fine = (p: Pt): Pt => ({ x: round(p.x, 9), y: round(p.y, 9) });
  return { o: fine(s.o), b: fine(s.b), c: s.c.map(fine) };
};
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

/** Far beyond the board: outside rings built by the ring action can reach off it. */
const LIMIT = 1e8;

function pointArg(v: unknown, name: string): Pt {
  if (!isPlain(v) || !isNumber(v.x) || !isNumber(v.y) || Math.abs(v.x) > LIMIT || Math.abs(v.y) > LIMIT) {
    throw new Error(`${name} must be { x, y } with finite numbers of size at most ${LIMIT}, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

function stateFrom(v: Json, prefix: string): State {
  if (!Array.isArray(v.c) || v.c.length !== 6) throw new Error(`${prefix}c must be an array of the 6 centres of circles 1 to 6`);
  return {
    o: pointArg(v.o, `${prefix}o`),
    b: pointArg(v.b, `${prefix}b`),
    c: Array.from(v.c as unknown[], (p, i) => pointArg(p, `${prefix}c[${i}]`)),
  };
}

/** The picture given as o, b and c together, or a fixed opening one. */
function pictureArg(C: Core, args: Json, fallback: () => State): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const given = ["o", "b", "c"].filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length === 0) return fallback();
  if (given.length !== 3) throw new Error('give all of "o", "b" and "c", or none of them');
  return stateFrom(args, 'argument ');
}

/** The applet's random start from a fixed, uneven run of "random" numbers. */
const opening = (C: Core): State => {
  const run = [0.2, 0.9, 0.7, 0.3, 0.4, 0.6, 0.9, 0.2, 0.1, 0.8, 0.6, 0.4];
  let i = 0;
  return C.start(() => run[i++ % run.length]);
};

function closedInside(C: Core): State {
  const s = C.move(opening(C), { type: "close", kind: "inside" });
  if (!s) throw new Error("the opening circles could not be closed up");
  return s;
}

const onBoard = (C: Core, s: State): boolean =>
  [s.o, s.b, ...s.c].every((p) => dist(C.clampPoint(p), p) < 1e-6);

/** Determinant of the three lines in units of C's radius; 0 means one point or all parallel. */
function determinant(o: Pt, R: number, a: Pt[]): number {
  const u = a.map((p) => ({ x: (p.x - o.x) / R, y: (p.y - o.y) / R }));
  const rows = [0, 1, 2].map((i) => {
    const p = u[i], q = u[i + 3];
    const x = p.y - q.y, y = q.x - p.x, z = p.x * q.y - p.y * q.x;
    const n = Math.hypot(x, y);
    return [x / n, y / n, z / n];
  });
  const [r, s, t] = rows;
  return Math.abs(r[0] * (s[1] * t[2] - s[2] * t[1]) - r[1] * (s[0] * t[2] - s[2] * t[0]) +
    r[2] * (s[0] * t[1] - s[1] * t[0]));
}

function products(a: Pt[]) {
  const first = dist(a[0], a[1]) * dist(a[2], a[3]) * dist(a[4], a[5]);
  const second = dist(a[1], a[2]) * dist(a[3], a[4]) * dist(a[5], a[0]);
  const top = Math.max(first, second);
  const apart = top > 0 ? Math.abs(first - second) / top : 0;
  return { A1A2_A3A4_A5A6: round(first, 3), A2A3_A4A5_A6A1: round(second, 3), relativeDifference: round(apart, 9), equal: apart < 1e-6 };
}

/** Everything about one picture, keeping the page's tolerances apart from exact statements. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const sized = g.R >= 1 && g.circles.every((k) => k.radius > 1e-6);
  const allPoints = g.R > 1e-9 && g.a.every((p) => !!p);
  const a = g.a as Pt[];
  const insideCount = g.circles.filter((k) => k.inside).length;
  const sides = !sized ? "some circle (or C) has next to no size"
    : insideCount === 6 ? "all inside C" : insideCount === 0 ? "all outside C" : "mixed";
  const oneSide = sides === "all inside C" || sides === "all outside C";
  const gapExact = g.pairs.map((p, i) =>
    Math.abs(p.gap) <= 1e-7 * (1 + g.circles[i].radius + g.circles[(i + 1) % 6].radius));
  const exactlyClosed = g.finished && gapExact.every(Boolean);
  const same = (i: number, j: number) => dist(a[i], a[j]) <= 1e-6 * g.R;
  const undefinedLines = allPoints ? [0, 1, 2].filter((i) => same(i, i + 3)).map((i) => `A${i + 1}A${i + 4}`) : [];
  const linesDefined = allPoints && undefinedLines.length === 0;
  const consecutiveDistinct = allPoints && [0, 1, 2, 3, 4, 5].every((i) => !same(i, (i + 1) % 6));
  const turns = allPoints && oneSide && consecutiveDistinct ? C.turns(g, s.o) : null;
  const det = linesDefined ? determinant(s.o, g.R, a) : null;
  const spread = g.spread;
  const triangle = spread === null ? "two of the lines are too nearly parallel (or too short) for the core to cross them"
    : `the three crossing points are at most ${round(spread, 3)} units apart`;
  const ruleApplies = exactlyClosed && oneSide && sized && linesDefined && turns !== null;

  let verdict: string;
  if (!allPoints || g.R < 1) {
    verdict = "Not every circle has a single touching point on a circle C of real size, so there are no three lines to judge.";
  } else if (!linesDefined) {
    verdict = `The two ends of ${undefinedLines.join(", ")} coincide, so that line is not defined and the question of concurrency does not arise.`;
  } else if (!g.finished) {
    verdict = `The ring is not closed (${g.touching} of 6 neighbouring pairs within ${C.TOUCH} units), so the theorem says nothing about this picture; ${triangle}.`;
  } else if (!exactlyClosed) {
    verdict = `The page counts the ring as closed (every neighbouring pair within ${C.TOUCH} units) but it is not exactly tangent, and the theorem speaks of exact touching; ${triangle}.`;
  } else if (ruleApplies) {
    verdict = (turns as number) % 2 === 1
      ? `Exactly closed, ${sides}, and the touching points make ${turns} turn(s) round C, an odd number: the three lines pass through one point (or are all parallel).`
      : `Exactly closed, ${sides}, and the touching points make ${turns} turns round C, an even number: the three lines do NOT pass through one point` +
        (spread !== null && spread <= C.MEET ? `, although the triangle they leave is within the ${C.MEET} units the page counts as meeting.` : "; " + triangle + ".");
  } else if (sides === "mixed") {
    const shared = a.find((p) => [0, 1, 2].every((i) => dist(p, a[i]) <= 1e-6 * g.R || dist(p, a[i + 3]) <= 1e-6 * g.R));
    verdict = "Exactly closed with circles on both sides of C: the parity rule does not cover this. " +
      (shared ? "All three lines pass through one touching point that neighbouring circles share."
        : (det as number) < 1e-8 ? "Measured here, the lines pass through one point (or are all parallel)."
          : `Measured here, the lines do not pass through one point; ${triangle}.`);
  } else {
    verdict = `The conditions of the parity rule are not met here; ${triangle}.`;
  }

  return {
    O: pt(s.o), B: pt(s.b), radiusOfC: round(g.R),
    circles: g.circles.map((k, i) => ({
      circle: i + 1, center: pt(k.center), radius: round(k.radius),
      side: k.radius <= 1e-6 ? "centre on C (no size)" : k.inside ? "inside C" : "outside C",
      touchingPointOnC: k.a ? pt(k.a) : null,
    })),
    neighbours: g.pairs.map((p, i) => ({
      pair: `${i + 1}-${(i + 1) % 6 + 1}`, gap: round(p.gap), countsAsTouching: p.touch, exactlyTouching: gapExact[i],
    })),
    touchingPairs: g.touching,
    closedByThePagesRule: g.finished,
    exactlyClosed,
    sides,
    turnsOfTouchingPoints: turns,
    alternateChordProducts: allPoints ? products(a) : null,
    lines: {
      allThreeDefined: linesDefined,
      crossingTriangleLargestSide: spread === null ? null : round(spread),
      middleDot: g.q ? pt(g.q) : null,
      pageCountsThemAsMeeting: g.finished && spread !== null && spread <= C.MEET,
      determinant: det === null ? null : round(det, 12),
    },
    parityRuleApplies: ruleApplies,
    verdict,
    fitsTheDraggableArea: onBoard(C, s),
  };
}

function ratiosArg(v: unknown): number[] {
  if (v === undefined || v === null) return [1, 1.2, 0.8, 1.1, 0.9, 1.3];
  if (!Array.isArray(v) || v.length !== 6 || !Array.from(v as unknown[]).every((x) => isNumber(x) && x >= 0.2 && x <= 5)) {
    throw new Error('argument "radii" must be 6 numbers from 0.2 to 5, the proportions of circles 1 to 6');
  }
  return v as number[];
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Read one picture with the real core: the six circles, touching points, which neighbours touch (within 2 units, and exactly), alternate chord products, how far the three lines are from meeting, and a verdict. Pass o, b and c (6 centres) together on the 500 x 470 board (y down), or nothing for a fixed opening picture. It reveals the rule behind the verdict, so let the learner guess first.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = pictureArg(C, args, () => opening(C));
        return { ...reading(C, s), statusOnScreen: C.describe(s), state: plainState(s) };
      },
    },

    close: {
      describe:
        'Do what the page\'s Close inside or Close outside button does (kind: "inside" or "outside", default inside) to a picture (o, b and c together, or the fixed opening one): an exactly closed ring going once round C, built from the sizes on the board.',
      args: '{"kind":"outside"}',
      run: (args) => {
        const C = core();
        const from = pictureArg(C, args, () => opening(C));
        const kind = args.kind === undefined || args.kind === null ? "inside" : args.kind;
        if (kind !== "inside" && kind !== "outside") throw new Error('argument "kind" must be "inside" or "outside"');
        const s = C.move(from, { type: "close", kind });
        if (!s) return { closed: false, reason: "These circles could not be closed up." };
        return { closed: true, ...reading(C, s), statusOnScreen: C.describe(s), state: plainState(s) };
      },
    },

    other_sixth: {
      describe:
        "Keep circles 1 to 5 and compare the circles that can serve as circle 6, touching circles 5 and 1: whether each exists, the chord products and whether the lines meet. Needs 1 to 5 to be a chain; pass o, b and c together, or nothing for a ring closed inside C. This gives away the page's 'do they always?', so let the learner try the Other circle 6 button first.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = pictureArg(C, args, () => closedInside(C));
        const g = C.geometry(s);
        if (!C.chainOfFive(g)) return { possible: false, reason: "Circles 1 to 5 are not a chain, each touching the next within 2 units." };
        const sols = C.sixth(s);
        if (!sols) return { possible: false, reason: "Circles 1 and 5 must be on the same side of C, have some size and touch C at different points." };
        const choices = sols.map((sol) => {
          if (!sol) {
            return {
              exists: false,
              note: "No circle outside C touches C at this point and also circles 5 and 1 in the same way: the answer there is a straight line or a circle with C inside it.",
            };
          }
          const next: State = { o: s.o, b: s.b, c: s.c.map((p, i) => (i === 5 ? sol.center : p)) };
          const r = reading(C, next);
          return {
            exists: true, center: pt(sol.center), radius: round(sol.radius),
            isTheOneNowOnTheBoard: dist(sol.center, s.c[5]) < 3,
            centreOnTheBoard: dist(C.clampPoint(sol.center), sol.center) < 1e-6,
            touchingPairs: r.touchingPairs, exactlyClosed: r.exactlyClosed, sides: r.sides,
            turnsOfTouchingPoints: r.turnsOfTouchingPoints, alternateChordProducts: r.alternateChordProducts,
            crossingTriangleLargestSide: r.lines.crossingTriangleLargestSide, verdict: r.verdict,
            state: plainState(next),
          };
        });
        const button = C.swap(s);
        return {
          possible: true,
          chainIsExact: reading(C, s).neighbours.slice(0, 4).every((p) => p.exactlyTouching),
          choices,
          pageButton: button.state ? { moves: true, newCentreOfCircle6: pt(button.state.c[5]) } : { moves: false, message: button.error },
          note:
            "Each existing choice touches circles 5 and 1. When circles 1 to 5 are exactly tangent and on one side of C, the two choices touch C on different arcs between A5 and A1, so their turn counts differ by one.",
        };
      },
    },

    ring: {
      describe:
        'Build an exactly closed ring with the real core from radii (6 proportions, 0.2 to 5), side "inside" or "outside" of C, and turns: how many times the ring goes round C (1 or 2). Compare turns 1 and 2 to test whether the three lines always meet; this gives away the answer, so use it after a guess.',
      args: '{"radii":[1,1.2,0.8,1.1,0.9,1.3],"side":"inside","turns":2}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const ratios = ratiosArg(args.radii);
        const side = args.side === undefined || args.side === null ? "inside" : args.side;
        if (side !== "inside" && side !== "outside") throw new Error('argument "side" must be "inside" or "outside"');
        const turns = args.turns === undefined || args.turns === null ? 1 : args.turns;
        if (turns !== 1 && turns !== 2) throw new Error('argument "turns" must be 1 or 2');
        const o = { x: C.WIDTH / 2, y: C.HEIGHT / 2 };
        const R = side === "inside" ? C.BASE_R : C.OUTSIDE_R;
        const c = C.loop(o, R, ratios, 0, side === "inside", turns);
        if (!c) return { built: false, reason: "Circles in these proportions cannot close up that way." };
        const s: State = { o, b: { x: o.x - R, y: o.y }, c };
        const r = reading(C, s);
        if (!r.exactlyClosed) return { built: false, reason: "These proportions are too uneven to close accurately." };
        return { built: true, askedTurns: turns, ...r, state: plainState(s) };
      },
    },

    chord_test: {
      describe:
        "The chord version of Ceva's theorem on bare points: give angles, six distinct places on a circle in degrees for A1 to A6, and get both alternate chord products, the turns made going from each to the next, and whether A1A4, A2A5, A3A6 pass through one point. Try points out of order.",
      args: '{"angles":[0,50,130,180,230,310]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const v = args.angles;
        if (!Array.isArray(v) || v.length !== 6 || !Array.from(v as unknown[]).every((x) => isNumber(x) && Math.abs(x) <= 3600)) {
          throw new Error('argument "angles" must be 6 numbers of degrees (at most 3600 in size)');
        }
        const deg = (v as number[]).map((x) => ((x % 360) + 360) % 360);
        for (let i = 0; i < 6; i++) {
          for (let j = i + 1; j < 6; j++) {
            const d = Math.abs(deg[i] - deg[j]);
            if (Math.min(d, 360 - d) < 0.01) throw new Error(`A${i + 1} and A${j + 1} must be at different places (0.01 degrees apart or more)`);
          }
        }
        const R = 100;
        const a = deg.map((d) => ({ x: R * Math.cos((d * Math.PI) / 180), y: R * Math.sin((d * Math.PI) / 180) }));
        let sum = 0;
        for (let i = 0; i < 6; i++) sum += (deg[(i + 1) % 6] - deg[i] + 360) % 360;
        const turns = Math.round(sum / 360);
        const det = determinant({ x: 0, y: 0 }, R, a);
        const p = products(a);
        const concurrent = turns % 2 === 1 && p.equal;
        return {
          radiusOfCircle: R, turns, inOrderRoundTheCircle: turns === 1 || turns === 5,
          alternateChordProducts: p, determinant: round(det, 12),
          linesPassThroughOnePointOrAreParallel: concurrent,
          note:
            "For six distinct points on a circle the lines A1A4, A2A5, A3A6 pass through one point (or are all parallel) exactly when the two products are equal AND the turn count is odd. Equality is judged to one part in a million, so rounded angles may only come close.",
        };
      },
    },
  };
}

/** The saved picture, checked, then rebuilt by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Seven Circles Theorem state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const s = stateFrom(state, "saved ");
  [s.o, s.b, ...s.c].forEach((p, i) => {
    if (dist(C.clampPoint(p), p) > 1e-6) {
      throw new Error(`saved point ${i === 0 ? "o" : i === 1 ? "b" : `c[${i - 2}]`} is outside the area the page allows`);
    }
  });
  const g = C.geometry(s);
  const r = reading(C, s);
  const swap = C.chainOfFive(g) ? C.swap(s) : null;
  return {
    ...r,
    statusOnScreen: C.describe(s),
    result: C.result(s),
    circlesOneToFiveAreAChain: C.chainOfFive(g),
    otherCircle6Button: swap === null ? "would only ask for circles 1 to 5 to be made a chain first"
      : swap.state ? "would move circle 6" : `would not move anything: ${swap.error}`,
    forTheTutor:
      "The page asks why the three lines tend to meet and whether they always do; there is nothing to win. " +
      "statusOnScreen uses the page's tolerances (2 units for touching, 6 for meeting); verdict says what holds exactly. " +
      "Ask the learner to predict before naming the rule about turns: have them press a Close button, then Other circle 6, and compare the order of A1 to A6 round C.",
  };
}

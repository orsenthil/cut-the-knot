/*
 * run_game_logic actions and saved-position reader for Translate Circle.
 *
 * The real core is translate-circle/translate-circle-core.js (global
 * TranslateCircleCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 640 x 420 board, y down. See _shared.ts for the module shape.
 *
 * Two circles C(O) (center c1, radius point r1) and C(O') (center c3, radius
 * point r3) and a vector v = ve - vs (its direction is the line L, its length
 * the segment length a). A solution is a segment PP' with P on C(O), P' on
 * C(O') and P' - P = +v or -v. The core's solutions() finds them by the
 * textbook circle-circle meeting, and compute() mirrors the applet's own
 * method for the arrow as drawn.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Sol = { circle2: Circle; images: Pt[] | null; sources: Pt[] | null };
type State = {
  vs: Pt;
  ve: Pt;
  c1: Pt;
  r1: Pt;
  c3: Pt;
  r3: Pt;
  showHint: boolean;
  showNames: boolean;
  sol: Sol | null;
};
type Segment = { from: Pt; to: Pt; dir: number };
type Core = {
  BOARD: { width: number; height: number };
  start(): State;
  refresh(state: State): State;
  compute(state: State): Sol | null;
  vector(state: State): Pt;
  radius1(state: State): number;
  radius3(state: State): number;
  solutions(state: State): { segments: Segment[]; infinite: boolean };
  summary(state: State): { count: number; text: string };
  circleCircle(c1: Pt, r1: number, c2: Pt, r2: number): Pt[];
};

const TOLERANCE = 1e-6;
const POINT_NAMES = ["vs", "ve", "c1", "r1", "c3", "r3"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { TranslateCircleCore: Core }>)["translate-circle"]
    .TranslateCircleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > C.BOARD.width) {
    throw new Error(`${label}.x must be a finite number in 0..${C.BOARD.width}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > C.BOARD.height) {
    throw new Error(`${label}.y must be a finite number in 0..${C.BOARD.height}`);
  }
  return { x, y };
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} must be a finite number`);
  return value;
}

function freePoint(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  return { x: finiteNumber(value.x, `${label}.x`), y: finiteNumber(value.y, `${label}.y`) };
}

function circleValue(value: unknown, label: string): Circle {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y, r }`);
  exactFields(value, ["x", "y", "r"], label);
  const r = finiteNumber(value.r, `${label}.r`);
  if (r < 0) throw new Error(`${label}.r must not be negative`);
  return { x: finiteNumber(value.x, `${label}.x`), y: finiteNumber(value.y, `${label}.y`), r };
}

function pairValue(value: unknown, label: string): Pt[] {
  if (!Array.isArray(value) || value.length !== 2) throw new Error(`${label} must be an array of two points`);
  return value.map((p, i) => freePoint(p, `${label}[${i}]`));
}

function solValue(value: unknown, label: string): Sol | null {
  if (value === null) return null;
  if (!isPlain(value)) throw new Error(`${label} must be null or an object`);
  exactFields(value, ["circle2", "images", "sources"], label);
  const circle2 = circleValue(value.circle2, `${label}.circle2`);
  const images = value.images === null ? null : pairValue(value.images, `${label}.images`);
  const sources = value.sources === null ? null : pairValue(value.sources, `${label}.sources`);
  if ((images === null) !== (sources === null)) throw new Error(`${label} images and sources must both be null or both be given`);
  return { circle2, images, sources };
}

/** Rebuild the page's state; a fresh solution must agree with the core, a stale one is only shape-checked. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...POINT_NAMES, "showHint", "showNames", "sol"], label);
  const s = {} as State;
  for (const n of POINT_NAMES) s[n] = pointValue(C, source[n], `${label} ${n}`);
  if (typeof source.showHint !== "boolean") throw new Error(`${label} showHint must be true or false`);
  if (typeof source.showNames !== "boolean") throw new Error(`${label} showNames must be true or false`);
  s.showHint = source.showHint;
  s.showNames = source.showNames;
  s.sol = solValue(source.sol, `${label} sol`);

  const fresh = C.compute(s);
  if (fresh) {
    const near = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE * Math.max(1, Math.abs(b));
    const samePt = (a: Pt, b: Pt) => near(a.x, b.x) && near(a.y, b.y);
    const same =
      s.sol !== null &&
      near(s.sol.circle2.x, fresh.circle2.x) && near(s.sol.circle2.y, fresh.circle2.y) && near(s.sol.circle2.r, fresh.circle2.r) &&
      (fresh.images === null
        ? s.sol.images === null
        : s.sol.images !== null && s.sol.sources !== null && fresh.sources !== null &&
          fresh.images.every((p, i) => samePt(p, s.sol!.images![i])) &&
          fresh.sources.every((p, i) => samePt(p, s.sol!.sources![i])));
    if (!same) throw new Error(`${label} sol does not match what the circles and the arrow give`);
  }
  return s;
}

/** Tool arguments start from the opening picture; any of the six points may be replaced, or radii given. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = [...POINT_NAMES, "radius1", "radius3", ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const s = C.start();
  for (const n of POINT_NAMES) {
    if (n in args) s[n] = pointValue(C, args[n], `argument "${n}"`);
  }
  for (const [rk, centre, rp] of [["radius1", "c1", "r1"], ["radius3", "c3", "r3"]] as const) {
    if (rk in args) {
      if (rp in args) throw new Error(`give either "${rk}" or "${rp}", not both`);
      const r = finiteNumber(args[rk], `argument "${rk}"`);
      if (r <= 0 || r > C.BOARD.width) throw new Error(`argument "${rk}" must be in (0, ${C.BOARD.width}]`);
      s[rp] = { x: s[centre].x + r, y: s[centre].y };
    }
  }
  return C.refresh(s);
}

const countText = (n: number): number | "infinite" => (Number.isFinite(n) ? n : "infinite");

/** The picture as numbers: arrow, circles, and every solution for both directions. */
function report(C: Core, s: State) {
  const v = C.vector(s);
  const a = Math.hypot(v.x, v.y);
  const r1 = C.radius1(s);
  const r3 = C.radius3(s);
  const sum = C.summary(s);
  const sols = C.solutions(s);
  const byDirection = [1, -1].map((dir) => {
    const mine = sols.segments.filter((g) => g.dir === dir);
    const d = dist({ x: s.c1.x + dir * v.x, y: s.c1.y + dir * v.y }, s.c3);
    return {
      direction: dir === 1 ? "+v (the way the arrow points)" : "-v (the arrow reversed)",
      distanceBetweenCenters: r6(d),
      solutionCount: mine.length,
    };
  });
  return {
    arrow: { tail: pt(s.vs), head: pt(s.ve), vector: pt(v), length: r6(a) },
    circleO: { center: pt(s.c1), radius: r6(r1) },
    circleOPrime: { center: pt(s.c3), radius: r6(r3) },
    arrowLongEnough: dist(s.vs, s.ve) >= 2,
    radiiLargeEnough: r1 >= 2 && r3 >= 2,
    solutionCount: countText(sum.count),
    summary: sum.text,
    infinitelyMany: sols.infinite,
    byDirection,
    segments: sols.segments.map((g) => ({ direction: g.dir === 1 ? "+v" : "-v", from: pt(g.from), to: pt(g.to) })),
  };
}

/** For every solution: its length, its direction against v, and whether its ends sit on the right circles. */
function verifySegments(C: Core, s: State) {
  const v = C.vector(s);
  const a = Math.hypot(v.x, v.y);
  const r1 = C.radius1(s);
  const r3 = C.radius3(s);
  const sols = C.solutions(s);
  const rows = sols.segments.map((g) => {
    const dx = g.to.x - g.from.x;
    const dy = g.to.y - g.from.y;
    const length = Math.hypot(dx, dy);
    const cross = dx * v.y - dy * v.x;
    return {
      direction: g.dir === 1 ? "+v" : "-v",
      from: pt(g.from),
      to: pt(g.to),
      length: r6(length),
      lengthGapFromArrow: r6(length - a),
      parallelGap: r6(a > 0 ? cross / a : 0),
      fromDistanceMinusRadiusO: r6(dist(g.from, s.c1) - r1),
      toDistanceMinusRadiusOPrime: r6(dist(g.to, s.c3) - r3),
      allHold:
        Math.abs(length - a) < TOLERANCE * Math.max(1, a) &&
        a > 0 &&
        Math.abs(cross / a) < TOLERANCE * Math.max(1, a) &&
        Math.abs(dist(g.from, s.c1) - r1) < TOLERANCE * Math.max(1, r1) &&
        Math.abs(dist(g.to, s.c3) - r3) < TOLERANCE * Math.max(1, r3),
    };
  });

  // The applet's own method (radical axis) for the arrow as drawn, against the textbook meeting.
  const drawn = C.compute(s);
  let appletAgrees: boolean | null = null;
  if (drawn && drawn.images) {
    const textbook = C.circleCircle(
      { x: s.c1.x + v.x, y: s.c1.y + v.y }, r1, s.c3, r3,
    );
    appletAgrees =
      Math.abs(s.c1.x + v.x - s.c3.x) <= 1 && Math.abs(s.c1.y + v.y - s.c3.y) <= 1
        ? null
        : drawn.images.every((p) => textbook.some((q) => dist(p, q) < 1e-5)) &&
          (textbook.length === 2 || textbook.length === 1);
  }

  return {
    arrowLength: r6(a),
    solutionCount: countText(C.summary(s).count),
    infinitelyMany: sols.infinite,
    segments: rows,
    everySegmentChecksOut: rows.every((r) => r.allHold),
    appletMethodAgreesWithTextbook: appletAgrees,
    tolerance: TOLERANCE,
  };
}

/** For each direction: the distance between the translated center and O' against |r - r'| and r + r'. */
function countByDirection(C: Core, s: State) {
  const v = C.vector(s);
  const r1 = C.radius1(s);
  const r3 = C.radius3(s);
  const lo = Math.abs(r1 - r3);
  const hi = r1 + r3;
  const rows = [1, -1].map((dir) => {
    const d = dist({ x: s.c1.x + dir * v.x, y: s.c1.y + dir * v.y }, s.c3);
    const mine = C.solutions(s).segments.filter((g) => g.dir === dir).length;
    const coincide = d < 1e-9 && Math.abs(r1 - r3) < 1e-9;
    let case_: string;
    if (coincide) case_ = "the two circles coincide: infinitely many";
    else if (d > hi + 1e-9) case_ = "too far apart: the circles miss";
    else if (d < lo - 1e-9) case_ = "one inside the other: the circles miss";
    else if (Math.abs(d - hi) <= 1e-9 || Math.abs(d - lo) <= 1e-9) case_ = "tangent: one meeting point";
    else case_ = "crossing: two meeting points";
    return {
      direction: dir === 1 ? "+v" : "-v",
      distance: r6(d),
      lowerBound: r6(lo),
      upperBound: r6(hi),
      withinBounds: d >= lo - 1e-9 && d <= hi + 1e-9,
      solutionCount: coincide ? "infinite" : mine,
      case: case_,
    };
  });
  const total = C.summary(s);
  const finiteSum = rows.every((r) => typeof r.solutionCount === "number")
    ? rows.reduce((t, r) => t + (r.solutionCount as number), 0)
    : null;
  return {
    arrowLength: r6(Math.hypot(v.x, v.y)),
    radiusO: r6(r1),
    radiusOPrime: r6(r3),
    byDirection: rows,
    totalCount: countText(total.count),
    totalIsSumOfDirections: finiteSum === null ? null : finiteSum === total.count,
  };
}

/** Keep the arrow's direction and stretch it to each length; report how the count changes. */
function lengthSweep(C: Core, s: State, lengths: number[]) {
  const v = C.vector(s);
  const a = Math.hypot(v.x, v.y);
  if (a < 1e-9) throw new Error("the arrow has no direction (tail and head coincide)");
  const ux = v.x / a;
  const uy = v.y / a;
  const rows = lengths.map((len) => {
    const t: State = { ...s, ve: { x: s.vs.x + ux * len, y: s.vs.y + uy * len } };
    const sum = C.summary(t);
    const sols = C.solutions(t);
    const per = [1, -1].map((dir) => sols.segments.filter((g) => g.dir === dir).length);
    return { length: r6(len), count: countText(sum.count), plusV: per[0], minusV: per[1] };
  });
  const seen = new Set(rows.map((r) => r.count));
  return {
    direction: pt({ x: ux, y: uy }),
    originalLength: r6(a),
    rows,
    countsSeen: [...seen].sort((p, q) => (p === "infinite" ? 1 : q === "infinite" ? -1 : (p as number) - (q as number))),
    note: "Lengths are measured along the arrow's own direction; the circles stay where they are.",
  };
}

/** Walk round C(O) and count where P + v (or P - v) crosses C(O'): an independent check on the counts. */
function bruteForce(C: Core, s: State, steps: number) {
  const v = C.vector(s);
  const r1 = C.radius1(s);
  const r3 = C.radius3(s);
  const sols = C.solutions(s);
  const rows = [1, -1].map((dir) => {
    const f = (k: number): number => {
      const th = (2 * Math.PI * k) / steps;
      const p = { x: s.c1.x + r1 * Math.cos(th) + dir * v.x, y: s.c1.y + r1 * Math.sin(th) + dir * v.y };
      return dist(p, s.c3) - r3;
    };
    let crossings = 0;
    let prev = f(0);
    const first = prev;
    for (let k = 1; k <= steps; k++) {
      const cur = k === steps ? first : f(k);
      if ((prev < 0 && cur > 0) || (prev > 0 && cur < 0)) crossings++;
      prev = cur;
    }
    const exact = sols.segments.filter((g) => g.dir === dir).length;
    return { direction: dir === 1 ? "+v" : "-v", signChanges: crossings, coreSolutions: exact };
  });
  const everyMatch = !sols.infinite && rows.every((r) => r.signChanges === r.coreSolutions || r.coreSolutions === 1);
  return {
    steps,
    rows,
    infinitelyMany: sols.infinite,
    scanAgrees: sols.infinite ? null : everyMatch,
    note: "A tangent meeting is a touch, not a sign change, so a scan sees 0 where the core reports 1; every transversal meeting is found as a sign change.",
  };
}

const intArg = (args: Json, key: string, fallback: number, lo: number, hi: number): number => {
  if (!(key in args)) return fallback;
  const v = args[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be an integer in ${lo}..${hi}`);
  }
  return v;
};

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Measure the arrow, both circles and every segment of the arrow's length, parallel to it, with one end on each circle (both directions of the arrow), on the 640 by 420 board (y down). Optional arguments: points vs, ve, c1, r1, c3, r3 as { x, y } inside 0..640 by 0..420, or radius1 / radius3 numbers in place of r1 / r3. Anything omitted uses the opening picture.",
      args: '{ "ve": { "x": 424, "y": 52 }, "radius3": 60 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    verify_segments: {
      describe:
        "Check each segment the core finds: its length against the arrow, how far it is from parallel, and whether its ends lie on C(O) and C(O'). Also compares the applet's own intersection method with the textbook one. Accepts the same arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return verifySegments(C, stateFromArgs(C, args));
      },
    },
    count_by_direction: {
      describe:
        "For +v and -v separately, compare the distance between the moved first center and the second center with |r - r'| and r + r', and say whether the circles cross, touch, miss or coincide. Accepts the same arguments as picture.",
      args: '{ "radius1": 100, "radius3": 80 }',
      run: (args) => {
        const C = core();
        return countByDirection(C, stateFromArgs(C, args));
      },
    },
    length_sweep: {
      describe:
        "Keep the arrow's direction and try several lengths a; report how many segments exist for each (0 to 4, or infinitely many). Needs lengths, an array of 1..60 numbers from 0 to 1000. Also accepts the picture arguments.",
      args: '{ "lengths": [0, 50, 100, 150, 200, 250, 300, 400, 500] }',
      run: (args) => {
        const C = core();
        const lengths = args.lengths;
        if (!Array.isArray(lengths) || lengths.length < 1 || lengths.length > 60) {
          throw new Error('argument "lengths" must be an array of 1..60 numbers');
        }
        const list = lengths.map((x, i) => {
          if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1000) {
            throw new Error(`lengths[${i}] must be a number in 0..1000`);
          }
          return x;
        });
        const rest: Json = { ...args };
        delete rest.lengths;
        return lengthSweep(C, stateFromArgs(C, rest), list);
      },
    },
    brute_force_scan: {
      describe:
        "Independent check by scanning points of C(O): for each direction count where P + v (or P - v) crosses C(O') and compare with the core's count. Optional steps (integer 100..100000, default 20000) plus the picture arguments.",
      args: '{ "steps": 20000 }',
      run: (args) => {
        const C = core();
        const steps = intArg(args, "steps", 20000, 100, 100000);
        const rest: Json = { ...args };
        delete rest.steps;
        return bruteForce(C, stateFromArgs(C, rest), steps);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Translate Circle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Translate Circle position");
  const opening = C.start();
  const openingPicture = POINT_NAMES.every((n) => s[n].x === opening[n].x && s[n].y === opening[n].y);
  const picture = report(C, s);
  const drawn = C.compute(s);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    hintShown: s.showHint,
    namesShown: s.showNames,
    ...picture,
    arrowDrawsAnswer: drawn !== null,
    verification: verifySegments(C, s),
    byDirectionDetail: countByDirection(C, s),
    inWords:
      `The arrow is ${picture.arrow.length} long. Circle O has radius ${picture.circleO.radius} and circle O' has radius ${picture.circleOPrime.radius}. ` +
      `Segments of that length, parallel to the arrow, with one end on each circle: ${picture.summary} in all.`,
    tutorQuestions: [
      "Before looking at the circles, what do you notice about how many segments you can see?",
      "If you slide the first circle along the arrow, which points of the picture end up on top of each other?",
      "What happens to the count if you stretch or shrink the arrow? Can you make it 3?",
    ],
    note:
      "An interactive geometry demo with no win or loss. The saved points are rebuilt with the same core the page draws with; the count and the segments come from it, for both directions of the arrow.",
  };
}

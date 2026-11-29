/*
 * run_game_logic actions and saved-position reader for Equal Areas in a
 * Parallelogram (PythInPara).
 *
 * The real core is pyth-in-para/pyth-in-para-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * A parallelogram ABCD sits inside MNPQ with A on MQ and B on MN; the lines
 * through A parallel to MN and through B parallel to MQ meet at Y, splitting
 * ABCD into two pieces with the same areas as QAYK and BNSY. The four proof
 * buttons slide equal-area parallelograms (Euclid I.35 and I.43), and when
 * both shapes are squares the identity becomes Pythagoras. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  points: Record<string, Pt>;
  coefA: number;
  coefB: number;
  names: boolean;
  step: number;
  moves: number;
  explored: boolean;
};
type Geometry = {
  M: Pt; N: Pt; P: Pt; Q: Pt; A: Pt; B: Pt; C: Pt; D: Pt;
  E: Pt; F: Pt; H: Pt; K: Pt; L: Pt; S: Pt; T: Pt; U: Pt; V: Pt; W: Pt; X: Pt; Y: Pt;
  noDraw: boolean;
  polygons: Record<string, Pt[]>;
  areas: Record<string, number>;
};
type Slide = { from: Pt[]; to: Pt[]; name: string; fixed?: Pt[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  CORNERS: string[];
  STEPS: number[];
  START: Record<string, Pt>;
  COEF_A: number;
  COEF_B: number;
  start(options?: Json): State;
  compute(state: State): Geometry;
  move(state: State, m: Json): State | null;
  slide(state: State): Slide | null;
  describe(state: State): string;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  area(pts: Pt[]): number;
};

const core = (): Core => cores["pyth-in-para"].PythInParaCore as unknown as Core;

/* The core keeps full precision; only what the tutor prints is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const near = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, Math.abs(scale));

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number, min = -Infinity, max = Infinity): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number, min = 0, max = 1e6): number {
  const n = numArg(args, key, fallback, min, max);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles and options take the page's opening ones. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const raw = args.points;
  if (raw !== undefined && raw !== null && !isPlain(raw)) {
    throw new Error(`${where}: "points" must be an object of { x, y } handles`);
  }
  const given = isPlain(raw) ? raw : {};
  const points: Record<string, Pt> = {};
  for (const name of C.CORNERS) points[name] = pointArg(given, name, C.START[name]);
  const step = intArg(args, "step", 0, 0, 5);
  const s = C.start({
    ...points,
    coefA: numArg(args, "coefA", C.COEF_A),
    coefB: numArg(args, "coefB", C.COEF_B),
    names: boolArg(args, "names", false),
    step,
  });
  // start() accepts Steps 0-4; pressing Step 4 leaves a saved Step 5.
  s.step = step;
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** The riders the page saved, which need not be the ones Compute rebuilds. */
function savedRiders(args: Json): { A: Pt | null; B: Pt | null } {
  const raw = isPlain(args) ? args.points : null;
  if (!isPlain(raw)) return { A: null, B: null };
  return {
    A: isPlain(raw.A) ? pt({ x: Number(raw.A.x), y: Number(raw.A.y) }) : null,
    B: isPlain(raw.B) ? pt({ x: Number(raw.B.x), y: Number(raw.B.y) }) : null,
  };
}

const STEP_PAIRS = [
  { step: "Step 1", a: "ABCD", b: "ABFX", why: "Euclid I.35: same base AB, same height" },
  { step: "Step 2", a: "ABFX", b: "YBFW", why: "Euclid I.35 again" },
  { step: "Step 3", a: "SNFW", b: "DTSP", why: "Euclid I.43: DUCP = TENS" },
  { step: "Step 4", a: "DTSP", b: "QAYK", why: "the two parallelograms are equal" },
];

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const sum = g.areas.QAYK + g.areas.BNSY;
  const slide = C.slide(s);
  const equalities = STEP_PAIRS.map((p) => ({
    step: p.step,
    polygons: [p.a, p.b],
    why: p.why,
    areas: [r6(g.areas[p.a]), r6(g.areas[p.b])],
    residual: sig(g.areas[p.a] - g.areas[p.b]),
    equal: near(g.areas[p.a], g.areas[p.b], Math.max(1, g.areas[p.a])),
  }));
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    corners: { M: pt(g.M), N: pt(g.N), P: pt(g.P), Q: pt(g.Q) },
    riders: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    split: { Y: pt(g.Y), K: pt(g.K), S: pt(g.S) },
    hiddenHelpers: g.noDraw,
    areas: {
      outer: r6(g.areas.MNQP),
      ABCD: r6(g.areas.ABCD),
      QAYK: r6(g.areas.QAYK),
      BNSY: r6(g.areas.BNSY),
      piecesTotal: r6(sum),
      residual: sig(g.areas.ABCD - sum),
      holds: near(g.areas.ABCD, sum, Math.max(1, g.areas.ABCD)),
    },
    steps: {
      current: s.step,
      slide: slide
        ? {
            name: slide.name,
            from: r6(C.area(slide.from)),
            to: r6(C.area(slide.to)),
            fixed: slide.fixed ? r6(C.area(slide.fixed)) : null,
            equal: near(C.area(slide.from), C.area(slide.to), Math.max(1, C.area(slide.from))),
          }
        : null,
      ducp: r6(g.areas.DUCP),
      tens: r6(g.areas.TENS),
      duEqualsTens: near(g.areas.DUCP, g.areas.TENS, Math.max(1, g.areas.DUCP)),
      equalities,
      allEqualitiesHold: equalities.every((e) => e.equal),
    },
    description: C.describe(s),
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"points":{"Mm":{"x":93,"y":300},"Nm":{"x":270,"y":300},' +
  '"Pm":{"x":360,"y":100},"Qm":{"x":183,"y":100},' +
  '"A":{"x":147,"y":180},"B":{"x":227.1,"y":390}},' +
  '"coefA":0.6,"coefB":0.3,"names":false,"step":0,"moves":1,"explored":true}';

const AREA_NOTE =
  "Hazard's theorem: Area(ABCD) = Area(QAYK) + Area(BNSY), whatever the slant of the two parallelograms. All three numbers are shoelace areas measured by the real core, so a zero residual (at the scale of the picture) confirms the page's claim rather than quoting it.";
const STEPS_NOTE =
  "The five proof buttons are replayed with the core's own move/slide methods. Step 1 draws the helper lines; the four slides then move ABCD onto ABFX and YBFW (Euclid I.35), move SNFW onto DTSP using the equal small parallelograms DUCP and TENS (Euclid I.43), and finally put DTSP onto QAYK. Every pair is measured by shoelace area, and any drag resets the proof to Step 0.";
const SQUARE_NOTE =
  "When MNPQ is a square of side s and coefA + coefB = 1, ABCD is also a square: writing u = coefB for the bottom fraction and v = coefA for the left one, QAYK is a square of area (su)^2, BNSY one of area (sv)^2, and ABCD is the square on the slanted side with area (su)^2 + (sv)^2. That is the familiar Pythagoras diagram (Proof #9), checked here by the same core.";
const DRAG_NOTE =
  "The page sends drags to the core's point move. Moving an outer corner keeps the sides parallel and calls AdjustABFromCoef, which deliberately uses coefA where coefB would be expected for the N handle, so the rider points saved in state.points can differ from the riders Compute rebuilds from the coefficients; the drawing always uses Compute's ones. Any drag also sends the proof back to Step 0.";

export function actions(): GameActions {
  return {
    equal_areas: {
      describe:
        "Measure the two shaded pieces QAYK and BNSY and the inner parallelogram ABCD, and check Hazard's identity Area(ABCD) = Area(QAYK) + Area(BNSY). Give the four outer handles as points inside a points object and optionally coefA, coefB, names, step, moves and explored, as the page saves them; omission uses its opening picture. The action also reports the derived split point Y, the core's area residual and the current slide, and hides helper pieces when the picture degenerates.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...reading(C, s), note: AREA_NOTE };
      },
    },

    proof_steps: {
      describe:
        "Press the page's Step 1 to Step 4 buttons in order with the real core, rebuild each slide (ABCD to ABFX to YBFW, SNFW to DTSP, DTSP to QAYK) and measure the two parallelograms on either side of every slide, including DUCP against TENS. Accepts the same points, coefficients and saved options as equal_areas, starts the proof at Step 0 and reports each step's name, areas, residual and the reason from Euclid I.35 or I.43. A drag would reset these steps; this action replays them from the current corners.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        let cur = C.start({ ...s.points, coefA: s.coefA, coefB: s.coefB, names: s.names, step: 0 });
        const played = [];
        for (let k = 1; k <= 5; k++) {
          const next = C.move(cur, { type: "step", step: k });
          if (!next) throw new Error(`the core refused Step ${k} from Step ${cur.step}`);
          cur = next;
          const slide = C.slide(cur);
          const g = C.compute(cur);
          played.push({
            step: k,
            slide: slide ? slide.name : null,
            areas: slide ? [r6(C.area(slide.from)), r6(C.area(slide.to))] : null,
            residual: slide ? sig(C.area(slide.from) - C.area(slide.to)) : null,
            equal: slide ? near(C.area(slide.from), C.area(slide.to), Math.max(1, C.area(slide.from))) : null,
            duEqualsTens: near(g.areas.DUCP, g.areas.TENS, Math.max(1, g.areas.DUCP)),
          });
        }
        const r = reading(C, cur);
        return {
          board: r.board,
          corners: r.corners,
          stepsPlayed: played,
          allSlidesEqual: played.filter((p) => p.slide !== null).every((p) => p.equal === true),
          allSmallParallelogramsEqual: played.every((p) => p.duEqualsTens),
          movesMade: cur.moves,
          result: C.result(cur),
          note: STEPS_NOTE,
        };
      },
    },

    square_case: {
      describe:
        "Put MNPQ as a square of side s (default 300, on the board at (40, 340)) and set coefB = 1 - coefA so ABCD is a square too, then check the two shaded pieces are the squares on the legs and ABCD is the square on the hypotenuse. Optional side (20 to 340) and coefA (strictly between 0 and 1) are validated; coefB may be given explicitly and the action reports when the two fractions do not add to one. It gives the measured side lengths, all three areas and the a^2 + b^2 = c^2 residual from the real core.",
      args: '{"side":300,"coefA":0.6}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("argument must be an object with side and coefA");
        const side = numArg(args, "side", 300, 20, 340);
        const coefA = numArg(args, "coefA", C.COEF_A, 1e-9, 1 - 1e-9);
        const coefB = numArg(args, "coefB", 1 - coefA, 0, 1);
        const x = 40, y = 340;
        const s = C.start({
          Mm: { x, y }, Nm: { x: x + side, y },
          Pm: { x: x + side, y: y - side }, Qm: { x, y: y - side },
          coefA, coefB,
        });
        const g = C.compute(s);
        const sideLengths = [
          C.dist(g.A, g.B), C.dist(g.B, g.C), C.dist(g.C, g.D), C.dist(g.D, g.A),
        ].map(r6);
        const quadSides = (poly: Pt[]): number[] => [0, 1, 2, 3].map((i) => r6(C.dist(poly[i], poly[(i + 1) % 4])));
        const a = side * coefB, b = side * coefA, c = C.dist(g.A, g.B);
        const a2b2 = a * a + b * b;
        const qayk = g.areas.QAYK, bnsy = g.areas.BNSY, abcd = g.areas.ABCD;
        return {
          square: {
            side: r6(side),
            coefA: r6(coefA), coefB: r6(coefB), fractionsAddToOne: near(coefA + coefB, 1),
            outerArea: r6(g.areas.MNQP),
            ABCDSides: sideLengths,
            ABCDIsSquare: near(Math.max(...sideLengths), Math.min(...sideLengths)) &&
              near(C.dot(C.sub(g.B, g.A), C.sub(g.C, g.B)), 0),
          },
          pieces: {
            QAYK: { area: r6(qayk), sides: quadSides(g.polygons.QAYK), expected: r6(a * a) },
            BNSY: { area: r6(bnsy), sides: quadSides(g.polygons.BNSY), expected: r6(b * b) },
          },
          pythagoras: {
            a: r6(a), b: r6(b), c: r6(c),
            a2PlusB2: r6(a2b2), c2: r6(c * c),
            piecesTotal: r6(qayk + bnsy),
            ABCDArea: r6(abcd),
            residual: sig(abcd - (qayk + bnsy)),
            holds: near(a2b2, c * c, Math.max(1, c * c)) && near(abcd, qayk + bnsy, Math.max(1, abcd)),
          },
          hiddenHelpers: g.noDraw,
          note: SQUARE_NOTE,
        };
      },
    },

    drag_handles: {
      describe:
        "Apply one drag exactly as the page does: name is one of Mm, Nm, Pm, Qm, A, B and point is { x, y } or [x, y] on the core's 450 by 400 board. Supply the rest of the position through the same points, coefA, coefB, names, step, moves and explored fields as equal_areas. The action reports the old and new coefficients, the rider points saved in the state against those Compute rebuilds, and how the drag resets the proof to Step 0; impossible drags are rejected.",
      args: SAVED_ARGS.slice(0, -1) + ',"drag":{"name":"Mm","point":{"x":100,"y":300}}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const drag = args.drag;
        if (!isPlain(drag)) throw new Error('argument "drag" must be an object with "name" and "point"');
        const name = typeof drag.name === "string" ? drag.name : "";
        if (!C.HANDLES.includes(name)) {
          throw new Error(`argument "drag".name must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(drag.name)}`);
        }
        const point = pointArg(drag, "point", { x: NaN, y: NaN });
        const next = C.move(s, { type: "point", name, point });
        if (!next) throw new Error(`the core refused a drag of ${name} to ${JSON.stringify(point)}`);
        const before = C.compute(s), after = C.compute(next);
        const savedAfter = savedRiders(next);
        const finiteA = pt(savedAfter.A), finiteB = pt(savedAfter.B);
        return {
          handle: name,
          draggedTo: pt(point),
          coefficients: {
            before: { coefA: r6(s.coefA), coefB: r6(s.coefB) },
            after: { coefA: r6(next.coefA), coefB: r6(next.coefB) },
          },
          riders: {
            saved: { A: finiteA, B: finiteB },
            computedBefore: { A: pt(before.A), B: pt(before.B) },
            computedAfter: { A: pt(after.A), B: pt(after.B) },
            savedMatchComputed: {
              A: finiteA !== null && near(finiteA.x, after.A.x) && near(finiteA.y, after.A.y),
              B: finiteB !== null && near(finiteB.x, after.B.x) && near(finiteB.y, after.B.y),
            },
          },
          proof: { stepBefore: s.step, stepAfter: next.step, moves: next.moves, result: C.result(next) },
          areas: {
            ABCD: r6(after.areas.ABCD),
            piecesTotal: r6(after.areas.QAYK + after.areas.BNSY),
            holds: near(after.areas.ABCD, after.areas.QAYK + after.areas.BNSY, Math.max(1, after.areas.ABCD)),
          },
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported PythInPara state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved position");
  const r = reading(C, s);
  const saved = savedRiders(state);
  const savedA = pt(saved.A), savedB = pt(saved.B);
  return {
    stateVersion,
    points: {
      Mm: pt(s.points.Mm), Nm: pt(s.points.Nm), Pm: pt(s.points.Pm), Qm: pt(s.points.Qm),
      A: savedA, B: savedB,
    },
    coefA: r6(s.coefA),
    coefB: r6(s.coefB),
    names: s.names,
    step: s.step,
    moves: s.moves,
    explored: s.explored,
    result: r.result,
    savedRidersMatchCore: {
      A: savedA !== null && near(savedA.x, r.riders.A!.x) && near(savedA.y, r.riders.A!.y),
      B: savedB !== null && near(savedB.x, r.riders.B!.x) && near(savedB.y, r.riders.B!.y),
    },
    reading: {
      ...r,
      note:
        "Track.state saves the four outer handles, the two side fractions, the option flags and the proof step. Compute ignores the saved rider points and rebuilds A and B from the fractions; the applet's AdjustABFromCoef uses coefA twice when an outer corner moves, so a saved B can sit off its side while the drawn one does not. "
        + `${AREA_NOTE} ${STEPS_NOTE}`,
    },
  };
}

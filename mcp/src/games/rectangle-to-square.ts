/*
 * run_game_logic actions and saved-position reader for Rectangle To Square.
 *
 * The real core is rectangle-to-square/rectangle-to-square-core.js, copied into
 * src/generated/cores/ at build time. Three draggable points on one line are,
 * by the applet's InsideTest, A (left), B (middle) and C (right). D and E close
 * rectangle ABDE below the line, F is the semicircle on AC above B, and BF is
 * the side of square BFGH. Because F is on the circle with diameter AC, BF is
 * the altitude of right triangle AFC and BF² = AB·BC. The page's BC = BD and
 * BF² = AB·BD are one unit wrong for the drawn picture: the bytecode sets
 * BD = BC + 1. Every length, point and flag below is measured by the real core;
 * only the numbers printed here are rounded. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  P: Pt; Q: Pt; R: Pt;
  showNames: boolean; moves: number; explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt; H: Pt; O: Pt;
  ab: number; bc: number; side: number;
  squareArea: number; rectangleArea: number; idealRectangleArea: number;
  semicircle: { center: Pt; radius: number };
  guideArc: { center: Pt; radius: number };
  Hnamed: boolean; Onamed: boolean;
  named: { A: boolean; B: boolean; C: boolean };
  pixel: { O: Pt };
};
type Core = {
  WIDTH: number; HEIGHT: number; PAD: number; HANDLES: string[];
  start(options?: Json): State;
  geometry(state: State): Geometry;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  dist(a: Pt, b: Pt): number;
  clampPoint(p: Pt): Pt;
};
type Move = { name: string; point: Pt };

const core = (): Core =>
  (cores as unknown as Record<string, { RectangleToSquareCore: Core }>)["rectangle-to-square"].RectangleToSquareCore;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
function parsePoint(v: unknown, key: string): Pt {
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

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : parsePoint(v, key);
}

function optionalPointArg(args: Json, key: string): Pt | null {
  const v = args[key];
  return v === undefined || v === null ? null : parsePoint(v, key);
}

/** A real core state; omitted handles keep the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, switches and counters");
  const base = C.start();
  const s = C.start({
    P: pointArg(args, "P", base.P),
    Q: pointArg(args, "Q", base.Q),
    R: pointArg(args, "R", base.R),
    showNames: boolArg(args, "showNames", base.showNames),
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** The optional handle drag, validated before it reaches the core. */
function moveArg(C: Core, args: Json): Move | null {
  const v = args.move;
  if (v === undefined || v === null) return null;
  if (!isPlain(v)) throw new Error(`argument "move" must be an object, got ${JSON.stringify(v)}`);
  const name = v.name;
  if (typeof name !== "string" || !C.HANDLES.includes(name)) {
    throw new Error(`argument "move.name" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(name)}`);
  }
  const point = optionalPointArg(v, "point");
  if (!point) throw new Error('argument "move.point" is required');
  return { name, point };
}

/** Everything the core can say about one picture, with only printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const meanResidual = g.side * g.side - g.ab * g.bc;
  const circleResidual = C.dist(g.F, g.semicircle.center) - g.semicircle.radius;
  const perpResidual = (g.F.x - g.B.x) * (g.C.x - g.A.x) + (g.F.y - g.B.y) * (g.C.y - g.A.y);
  const bd = g.D.y - g.B.y;
  const extra = g.rectangleArea - g.squareArea;
  const degenerate = g.ab < 1 || g.bc < 1;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, pad: C.PAD, handles: [...C.HANDLES] },
    handles: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R) },
    showNames: s.showNames,
    roles: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    points: {
      D: pt(g.D), E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H), O: pt(g.O),
    },
    lengths: {
      ab: r6(g.ab), bc: r6(g.bc), bf: r6(g.side), bd: r6(bd),
      semicircleRadius: r6(g.semicircle.radius), guideRadius: r6(g.guideArc.radius),
    },
    areas: {
      square: r6(g.squareArea), drawnRectangle: r6(g.rectangleArea),
      idealRectangle: r6(g.idealRectangleArea), drawnMinusSquare: r6(extra),
    },
    claims: {
      geometricMean: close(meanResidual, 0),
      fOnSemicircle: close(circleResidual, 0),
      bfPerpendicularAc: close(perpResidual, 0),
      guideArcIsBC: close(g.guideArc.radius, g.bc),
      bdIsBCplusOne: close(bd, g.bc + 1),
      drawnExceedsSquareByAB: close(extra, g.ab),
      squareMatchesIdealRectangle: close(g.squareArea, g.idealRectangleArea),
      fAboveB: g.F.y < g.B.y,
      fOnSegmentBD: g.F.y >= g.B.y && g.F.y <= g.D.y,
      pageBCequalsBD: close(g.bc, bd),
      pageBF2equalsABtimesBD: close(g.squareArea, g.ab * bd),
      geometricMeanApplies: !degenerate,
    },
    residuals: {
      mean: sig(meanResidual), circle: sig(circleResidual), perpendicular: sig(perpResidual),
      bdMinusBC: sig(bd - g.bc), extraMinusAB: sig(extra - g.ab),
    },
    guard: { triggered: degenerate, sideIsZero: g.side === 0 },
    labels: {
      A: g.named.A, B: g.named.B, C: g.named.C, H: g.Hnamed, O: g.Onamed,
    },
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

const MEAN_NOTE =
  "AC is a diameter of the semicircle, so the angle AFC is right and BF is the altitude to its hypotenuse AC. The altitude rule (Euclid VI.13) gives BF² = AB·BC; the core also confirms that F lies on the semicircle, that BF is perpendicular to AC, and that the square's area BF² is the ideal rectangle's AB·BC. It draws a side of zero, not a mean, whenever AB or BC is below one unit.";
const QUIRK_NOTE =
  "The cut-the-knot page says BC = BD and BF² = AB·BD. The applet's Compute() actually sets BD = BC + 1 (one original pixel, one board unit here), so BC = BD is false and AB·BD − BF² is exactly AB: the drawn rectangle is bigger than the square. The page also calls F the intersection of BD with the semicircle; F is above B on the line through BD extended, not on the segment BD. The Reset button, the spoken status line and the suppression of overlapping labels are presentation-only additions, not part of the original applet.";
const DRAG_NOTE =
  "Track.state saves the three blue handles in board pixels. A drag through the core clamps the requested point to the board, moves all three handles to its y line (UpgradePoints), increments the move counter and marks the demonstration explored; the geometry is then re-measured from scratch. There is no win or loss: the core's only result is 'done'.";
const GUARD_NOTE =
  "Compute() guards the square with ab < 1 || bc < 1, where ab and bc are the core's own distances, and uses side 0 in that branch. The endpoints of the sweep and any two coincident handles land there; at AB exactly one the genuine construction resumes. The inside tests assign A, B and C by position, not by which handle was dragged.";
const SWEEP_NOTE =
  "Sweeping the middle handle from A to C samples both one-unit guard endpoints and every ordering between them. At each genuine position the core's square area equals AB·BC, F is on the semicircle, BF is perpendicular to AC, the pink guide arc has radius BC, BD is BC + 1, and the drawn rectangle exceeds the square by exactly AB.";

export function actions(): GameActions {
  return {
    square_from_rectangle: {
      describe:
        "Build the construction from three points on a line (left A, middle B, right C) with the real core and report the rectangle ABDE, the semicircle on AC, F, the square BFGH, the lengths AB, BC, BF and BD, and the areas of the square and both rectangles. It checks the geometric-mean identity BF² = AB·BC, F on the semicircle and BF perpendicular to AC, and reports the one-unit guard when either length is below one. Pass P, Q and R as {x,y} or [x,y] to measure another picture.",
      args: '{"P":{"x":105,"y":200},"Q":{"x":245,"y":200},"R":{"x":315,"y":200}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: MEAN_NOTE };
      },
    },

    one_pixel_quirk: {
      describe:
        "Measure the applet's one-unit rectangle quirk: the core's BD is BC + 1, so the page's BC = BD and BF² = AB·BD are both wrong for the drawn picture (AB·BD − BF² is exactly AB), while BF² = AB·BC still holds. The reading also shows F above B on line BD extended rather than on the segment BD, and notes the presentation-only additions.",
      args: '{"P":{"x":109,"y":200},"Q":{"x":245,"y":200},"R":{"x":315,"y":200},"moves":1,"explored":true}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s);
        const r = reading(C, s);
        return {
          handles: r.handles,
          lengths: r.lengths,
          areas: r.areas,
          bdMinusBC: r.residuals.bdMinusBC,
          drawnMinusSquareMinusAB: r.residuals.extraMinusAB,
          pageClaims: {
            bcEqualsBD: r.claims.pageBCequalsBD,
            bf2EqualsABtimesBD: r.claims.pageBF2equalsABtimesBD,
          },
          f: {
            point: r.points.F,
            aboveB: r.claims.fAboveB,
            onSegmentBD: r.claims.fOnSegmentBD,
            aboveBy: r6(g.B.y - g.F.y),
          },
          idealEqualityHolds: r.claims.squareMatchesIdealRectangle,
          note: QUIRK_NOTE,
        };
      },
    },

    drag_position: {
      describe:
        "Rebuild a saved three-handle picture and optionally drag one handle with {move:{name:'P'|'Q'|'R', point:{x,y}}} through the core: that clamp keeps the point on the board, puts all three handles on the same y line, increments the move counter and marks the demo explored. The before and after readings show how AB, BC, BF and the two areas change; every point and measurement comes from the real core.",
      args: '{"P":{"x":109,"y":200},"Q":{"x":245,"y":200},"R":{"x":315,"y":200},"showNames":false,"moves":1,"explored":true,"move":{"name":"Q","point":{"x":280,"y":120}}}',
      run: (args) => {
        const C = core();
        const before = readState(C, args);
        const m = moveArg(C, args);
        if (!m) throw new Error('argument "move" is required for drag_position');
        const clamped = C.clampPoint(m.point);
        const afterState = C.move(before, { type: "point", name: m.name, point: m.point });
        if (!afterState) throw new Error("the core refused that drag");
        const a = reading(C, before);
        const b = reading(C, afterState);
        return {
          move: { name: m.name, requested: pt(m.point) },
          clampedToBoard: !close(clamped.x, m.point.x) || !close(clamped.y, m.point.y),
          before: {
            handles: a.handles, ab: a.lengths.ab, bc: a.lengths.bc, bf: a.lengths.bf,
            squareArea: a.areas.square, moves: a.moves, result: a.result,
          },
          after: {
            handles: b.handles, ab: b.lengths.ab, bc: b.lengths.bc, bf: b.lengths.bf,
            squareArea: b.areas.square, moves: b.moves, result: b.result,
          },
          allHandlesOnOneLine: b.handles.P!.y === b.handles.Q!.y && b.handles.Q!.y === b.handles.R!.y,
          reading: b,
          note: DRAG_NOTE,
        };
      },
    },

    degenerate_guard: {
      describe:
        "Check the one-unit guard in the applet's Compute(): when AB or BC is below one unit the side is set to zero and no square is drawn, while AB = 1 already gives a genuine mean. Four measured examples cover AB under one, BC = 0, all three handles tied and AB exactly one; the role tests assign A, B and C by position even when the handles are out of order.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const cases = [
          { example: "AB below one", P: { x: 100, y: 200 }, Q: { x: 100.5, y: 200 }, R: { x: 250, y: 200 } },
          { example: "BC zero", P: { x: 100, y: 200 }, Q: { x: 250, y: 200 }, R: { x: 250, y: 200 } },
          { example: "all tied", P: { x: 100, y: 200 }, Q: { x: 100, y: 200 }, R: { x: 250, y: 200 } },
          { example: "AB exactly one", P: { x: 100, y: 200 }, Q: { x: 101, y: 200 }, R: { x: 250, y: 200 } },
        ];
        const rows = cases.map((c) => {
          const r = reading(C, C.start({ P: c.P, Q: c.Q, R: c.R }));
          return {
            example: c.example,
            roles: r.roles,
            ab: r.lengths.ab, bc: r.lengths.bc, side: r.lengths.bf, squareArea: r.areas.square,
            guard: r.guard, geometricMean: r.claims.geometricMean,
          };
        });
        return { rows, note: GUARD_NOTE };
      },
    },

    sweep_claims: {
      describe:
        "Sweep the middle handle from A to C (default step 12 board units, pass 'step' between 1 and 100) and test the page's claims with the real core at every sample. It counts the guard endpoints where the side is zero and the failures of BF² = AB·BC, F on the semicircle, BF perpendicular to AC, BD = BC + 1 and the rectangle excess AB over all genuine positions.",
      args: '{"step":12}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const step = Math.trunc(numArg(args, "step", 12));
        if (step < 1 || step > 100) throw new Error(`argument "step" must be between 1 and 100, got ${step}`);
        const from = Math.min(s.P.x, s.R.x);
        const span = Math.abs(s.R.x - s.P.x);
        const n = Math.ceil(span / step);
        let samples = 0, genuine = 0, degenerate = 0;
        let zeroSideFailures = 0;
        const failures = {
          geometricMean: 0, fOnSemicircle: 0, bfPerpendicularAc: 0,
          guideArcIsBC: 0, bdIsBCplusOne: 0, drawnExceedsSquareByAB: 0,
        };
        let first = null, last = null;
        for (let i = 0; i <= n; i++) {
          const x = from + Math.min(i * step, span);
          const r = reading(C, C.start({ P: s.P, Q: { x, y: s.P.y }, R: s.R, showNames: s.showNames }));
          samples++;
          const row = { x: r6(x), ab: r.lengths.ab, bc: r.lengths.bc, side: r.lengths.bf, guard: r.guard.triggered };
          if (first === null) first = row;
          last = row;
          if (r.guard.triggered) {
            degenerate++;
            if (!r.guard.sideIsZero) zeroSideFailures++;
            continue;
          }
          genuine++;
          if (!r.claims.geometricMean) failures.geometricMean++;
          if (!r.claims.fOnSemicircle) failures.fOnSemicircle++;
          if (!r.claims.bfPerpendicularAc) failures.bfPerpendicularAc++;
          if (!r.claims.guideArcIsBC) failures.guideArcIsBC++;
          if (!r.claims.bdIsBCplusOne) failures.bdIsBCplusOne++;
          if (!r.claims.drawnExceedsSquareByAB) failures.drawnExceedsSquareByAB++;
        }
        return {
          step, span: r6(span), samples, genuine, degenerate, zeroSideFailures,
          failures, endpoints: { first, last }, note: SWEEP_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rectangle To Square state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const r = reading(C, s);
  return {
    stateVersion,
    // The fields the page saved: three handles in board pixels, Show names,
    // the move counter and the explored flag.
    P: r.handles.P, Q: r.handles.Q, R: r.handles.R,
    showNames: s.showNames, moves: s.moves, explored: s.explored,
    reading: {
      ...r,
      note:
        "Track.state saves the three draggable handles in board pixels, the Show names checkbox, the move counter and the explored flag. The core reassigns A, B and C by position, rebuilds the rectangle, semicircle and square, and re-measures BF², the page's one-unit quirk and the one-unit guard. "
        + `${MEAN_NOTE} ${QUIRK_NOTE}`,
    },
  };
}

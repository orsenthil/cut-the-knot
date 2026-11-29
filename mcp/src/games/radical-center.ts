/*
 * run_game_logic actions and saved-position reader for Radical Center.
 *
 * The real core is radical-center/radical-center-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Two circles touching at T have centres level with T, so their common tangent
 * is the upright line through T. P is dragged on that tangent; the secants
 * PS1 and PS2 cut the left and right circles in A1, B1 and A2, B2. The core
 * builds a third circle through A1, B1, A2 (mean of the three distances as its
 * radius) and measures B2 against it, P's powers in all three circles, and the
 * three radical axes through P. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  width: number;
  height: number;
  showNames: boolean;
  points: Record<string, Pt>;
};
type Compute = {
  circle1: Circle;
  circle2: Circle;
  circle3: Circle | null;
  hits1: Pt[] | null;
  hits2: Pt[] | null;
  drawn: boolean;
  points: Record<string, Pt> | null;
  tangent: { x: number; y1: number; y2: number };
};
type Core = {
  DEFAULT_WIDTH: number;
  DEFAULT_HEIGHT: number;
  NAMES: string[];
  start(options?: Json): State;
  compute(state: State): Compute;
  power(circle: Circle, p: Pt): number;
  cyclicError(result: Compute): number;
  radicalSpread(state: State, result: Compute): number;
  collinearError(a: Pt, b: Pt, p: Pt): number;
};

const core = (): Core => cores["radical-center"].RadicalCenterCore as unknown as Core;

/* The core keeps full precision; only what the tutor prints is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const near = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, Math.abs(scale));
const nearPt = (a: Pt | null, b: Pt | null, eps = 1e-4): boolean =>
  !!a && !!b && Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;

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

function numArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * A real core state. The core's start() always plants its opening handles, so
 * the six saved points are copied on afterwards, as the page's drag does.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and board options`);
  const raw = args.points;
  if (raw !== undefined && raw !== null && !isPlain(raw)) {
    throw new Error(`${where}: "points" must be an object of { x, y } handles`);
  }
  const given = isPlain(raw) ? raw : {};
  const s = C.start({
    width: numArg(args, "width", C.DEFAULT_WIDTH, 50, 5000),
    height: numArg(args, "height", C.DEFAULT_HEIGHT, 50, 5000),
  });
  s.showNames = boolArg(args, "showNames", true);
  const points: Record<string, Pt> = {};
  for (const name of C.NAMES) points[name] = pointArg(given, name, s.points[name]);
  s.points = points;
  return s;
}

/** The fields the reader echoes from what the page saved. */
function savedCircle(v: unknown): Circle | null {
  if (!isPlain(v) || !isPlain(v.center)) return null;
  const center = pt(v.center as Pt);
  const radius = Number(v.radius);
  if (!center || !Number.isFinite(radius)) return null;
  return { center, radius: r6(radius) };
}
function savedCrossing(v: unknown): Record<string, Pt> | null {
  if (!isPlain(v)) return null;
  const out: Record<string, Pt> = {};
  for (const name of ["A1", "B1", "A2", "B2"]) {
    const p = isPlain(v[name]) ? pt(v[name] as Pt) : null;
    if (!p) return null;
    out[name] = p;
  }
  return out;
}

const CONCYCLIC_NOTE =
  "Four crossings on one circle: the core cuts the left circle on the line PS1 at A1 and B1, the right circle on PS2 at A2 and B2, then draws the circle through A1, B1 and A2. cyclicError is the distance from B2 to that circle divided by its radius, so a value below tolerance is the page's concyclicity claim measured on this very picture. The printed text repeats A1 and writes PS1 twice; the diagram and this core mean A2 and PS2. A secant that misses its circle draws no third circle and the reading is null.";
const POWERS_NOTE =
  "The power of X in a circle with centre O and radius r is OX^2 - r^2. P is kept on the common tangent of the two touching circles, so its powers in them are equal; with the opening handles in this picture both are 45796. Because the four crossings lie on the third circle, the two secants through P are its radical axes with the given circles, so P's power in the third circle matches too. radicalSpread is the largest minus the smallest of the three powers, measured by the core; a near-zero spread confirms equal powers at the radical centre.";
const AXES_NOTE =
  "Three radical axes meet at P, the radical centre: the secant PS1 through A1 and B1 is the axis of the given left circle and the third circle, PS2 through A2 and B2 is the axis of the given right circle and the third circle, and the common tangent through T is the axis of the two given circles. Each sine residual is the core's collinearity measure for a line through those two points tested at P; the tangent is checked by the gap in x. The page's 'A1, B1, A2, B2' is printed with A1 twice and its two secants as PS1 twice; they are A2 and PS2.";
const TANGENT_NOTE =
  "Two circles that touch at T have their centres level with T, and their radii are the horizontal distances from T. For a point (T.x, y) on the upright tangent, the power in each circle is just (y - T.y)^2: the squared horizontal offset cancels the squared radius. So the tangent is the radical axis of the two given circles, and any point on it has equal powers. The action samples that line and one point off it with the core's power method.";
const POSITION_NOTE =
  "Track.state saves the six draggable handles, the board size and the Names flag, together with the applet's derived circles and four crossings. The core rebuilds both given circles from T and the two centres, intersects the secants through P, and re-measures the third circle through A1, B1, A2; savedMatchesCore compares the saved derived numbers with that rebuild.";

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const p = s.points;
  const err = C.cyclicError(g);
  const spread = C.radicalSpread(s, g);
  const powers = g.drawn && g.circle3
    ? [g.circle1, g.circle2, g.circle3].map((c) => C.power(c, p.P))
    : null;
  const powerScale = powers ? Math.max(1, ...powers.map(Math.abs)) : 1;
  const ps1 = g.drawn && g.points ? C.collinearError(g.points.A1, g.points.B1, p.P) : NaN;
  const ps2 = g.drawn && g.points ? C.collinearError(g.points.A2, g.points.B2, p.P) : NaN;
  const tangentGap = Math.abs(p.P.x - g.tangent.x);
  const circle = (c: Circle | null): { center: Pt; radius: number } | null =>
    c ? { center: pt(c.center)!, radius: r6(c.radius) } : null;
  const crossings: Record<string, Pt> | null = g.points
    ? Object.fromEntries(["A1", "B1", "A2", "B2"].map((k) => [k, pt(g.points![k])!]))
    : null;
  const axisResidual = (v: number, scale = 1): number | null =>
    Number.isFinite(v) ? sig(v) : null;
  const axesGood =
    Number.isFinite(ps1) && Math.abs(ps1) <= TOL &&
    Number.isFinite(ps2) && Math.abs(ps2) <= TOL &&
    Number.isFinite(tangentGap) && tangentGap <= TOL;
  return {
    board: { width: s.width, height: s.height },
    points: {
      T: pt(p.T), O1: pt(p.O1), O2: pt(p.O2),
      P: pt(p.P), S1: pt(p.S1), S2: pt(p.S2),
    },
    showNames: s.showNames,
    drawn: g.drawn,
    circles: {
      given1: circle(g.circle1),
      given2: circle(g.circle2),
      throughFour: circle(g.circle3),
    },
    builtThrough: ["A1", "B1", "A2"],
    crossings,
    tangent: { x: r6(g.tangent.x), y1: g.tangent.y1, y2: g.tangent.y2 },
    cyclicError: sig(err),
    cyclic: Number.isFinite(err) && err <= TOL,
    powers: powers ? powers.map(r6) : null,
    radicalSpread: sig(spread),
    equalPowers: Number.isFinite(spread) && spread <= TOL * powerScale,
    axes: {
      ps1: axisResidual(ps1),
      ps2: axisResidual(ps2),
      tangentGapX: axisResidual(tangentGap),
      concurrent: axesGood,
    },
  };
}

/* The page's opening picture, as saved by Track.state (the six handles only). */
const SAVED_ARGS =
  '{"width":500,"height":450,"showNames":true,"points":{' +
  '"T":{"x":255,"y":270},"O1":{"x":179,"y":270},"O2":{"x":312,"y":270},' +
  '"P":{"x":255,"y":56},"S1":{"x":108,"y":420},"S2":{"x":374,"y":420}}}';

export function actions(): GameActions {
  return {
    four_crossings_concyclic: {
      describe:
        "Rebuild the two touching circles and the circle through the four crossings, then measure whether A1, B1, A2 and B2 lie on one circle. Give the six handles T, O1, O2, P, S1, S2 as { x, y } inside a points object, with optional width, height and showNames; omitted handles use the page's opening picture. It reports the two given circles, the circle built from A1, B1, A2, all four crossings and the core's relative distance from B2 to that circle; the printed page repeats A1 and writes PS1 twice where it means A2 and PS2.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...reading(C, s), note: CONCYCLIC_NOTE };
      },
    },

    equal_powers_at_p: {
      describe:
        "Measure P's power in each of the three circles and the spread between the largest and smallest, checking that P is the radical centre. It takes the same six handles, width, height and showNames as four_crossings_concyclic; the two tangent circles are rebuilt from T and their centres, and the third circle from the secant crossings. In the opening picture the two given powers are both 45796; a secant that misses its circle gives null powers instead of a made-up value.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const r = reading(C, s);
        return {
          board: r.board,
          P: r.points.P,
          drawn: r.drawn,
          powers: r.powers,
          radicalSpread: r.radicalSpread,
          equalPowers: r.equalPowers,
          note: POWERS_NOTE,
        };
      },
    },

    radical_axes_concurrent: {
      describe:
        "Check that the three radical axes really pass through one point: PS1 through A1 and B1, PS2 through A2 and B2, and the upright common tangent through T. Supply the six handles and options as in the other actions; each axis is scored with the core's collinearity residual, and the tangent with the gap in x from P to the tangent. The page's secant labels print PS1 twice and repeat A1; the second secant is PS2 and the second crossing on the left circle is A2.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const r = reading(C, s);
        return {
          board: r.board,
          P: r.points.P,
          T: r.points.T,
          tangent: r.tangent,
          drawn: r.drawn,
          axes: {
            leftCircleAndThird: { line: "PS1 through A1, B1", sine: r.axes.ps1 },
            rightCircleAndThird: { line: "PS2 through A2, B2", sine: r.axes.ps2 },
            theTwoGivenCircles: { line: "common tangent through T", gapInX: r.axes.tangentGapX },
            concurrent: r.axes.concurrent,
          },
          crossings: r.crossings,
          note: AXES_NOTE,
        };
      },
    },

    tangent_is_radical_axis: {
      describe:
        "Show that the upright line through the touching point T is the radical axis of the two given circles by sampling P's tangent line with the core's power method and comparing powers on and off it. Accepts the same six handles and options as the other actions; on the tangent every sample has equal powers, while a point moved sideways off it does not. The radii come from the core's own circles, so no tangent or power value is assumed.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const g = C.compute(s);
        const x = g.tangent.x;
        const ys = [g.tangent.y1, s.height / 4, s.height / 2, (3 * s.height) / 4, g.tangent.y2];
        const samples = ys.map((y) => {
          const q = { x, y };
          const p1 = C.power(g.circle1, q);
          const p2 = C.power(g.circle2, q);
          return {
            point: pt(q),
            powerInCircle1: r6(p1),
            powerInCircle2: r6(p2),
            equal: near(p1, p2, Math.max(1, Math.abs(p1), Math.abs(p2))),
          };
        });
        const offX = x + Math.max(1, s.width / 25);
        const off = { x: offX, y: s.points.P.y };
        const offPower1 = C.power(g.circle1, off);
        const offPower2 = C.power(g.circle2, off);
        return {
          board: { width: s.width, height: s.height },
          T: pt(s.points.T),
          centres: { O1: pt(s.points.O1), O2: pt(s.points.O2) },
          radii: { circle1: r6(g.circle1.radius), circle2: r6(g.circle2.radius) },
          tangent: { x: r6(x), y1: g.tangent.y1, y2: g.tangent.y2 },
          onTangent: samples,
          equalOnTangent: samples.every((s) => s.equal),
          offTangent: {
            point: pt(off),
            powerInCircle1: r6(offPower1),
            powerInCircle2: r6(offPower2),
            unequal: !near(offPower1, offPower2, Math.max(1, Math.abs(offPower1), Math.abs(offPower2))),
          },
          note: TANGENT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Radical Center state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved position");
  const r = reading(C, s);
  const saved1 = savedCircle(state.circle1);
  const saved2 = savedCircle(state.circle2);
  const saved3 = savedCircle(state.circle3);
  const savedX = savedCrossing(state.crossing);
  const rebuilt = r.crossings;
  const circlesMatch =
    !!saved1 && !!r.circles.given1 && nearPt(saved1.center, r.circles.given1.center) && near(saved1.radius, r.circles.given1.radius) &&
    !!saved2 && !!r.circles.given2 && nearPt(saved2.center, r.circles.given2.center) && near(saved2.radius, r.circles.given2.radius) &&
    (saved3 === null
      ? r.circles.throughFour === null
      : !!r.circles.throughFour && nearPt(saved3.center, r.circles.throughFour.center) && near(saved3.radius, r.circles.throughFour.radius));
  const crossingsMatch =
    (savedX === null && rebuilt === null) ||
    (!!savedX && !!rebuilt && Object.keys(savedX).every((k) => nearPt(savedX[k], rebuilt[k])));
  return {
    stateVersion,
    width: s.width,
    height: s.height,
    showNames: s.showNames,
    points: {
      T: pt(s.points.T), O1: pt(s.points.O1), O2: pt(s.points.O2),
      P: pt(s.points.P), S1: pt(s.points.S1), S2: pt(s.points.S2),
    },
    saved: {
      drawn: typeof state.drawn === "boolean" ? state.drawn : null,
      circle1: saved1,
      circle2: saved2,
      circle3: saved3,
      crossing: savedX,
    },
    savedMatchesCore: { circles: circlesMatch, crossings: crossingsMatch },
    reading: {
      ...r,
      note:
        POSITION_NOTE + ` ${CONCYCLIC_NOTE} ${POWERS_NOTE} ${AXES_NOTE}`,
    },
  };
}

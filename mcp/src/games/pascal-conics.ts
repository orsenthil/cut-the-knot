/*
 * run_game_logic actions and saved-position reader for Pascal Conics.
 *
 * The real core is pascal-conics/pascal-conics-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Five points A..E ride on the ellipse and a free X builds P = AB∩DE,
 * XLine = PX, Q = PX∩CD, R = PX∩BC and F = ER∩AQ. P, Q, R are collinear by
 * construction, so the converse of Pascal's theorem puts F back on the conic
 * through A..E. The page also notes two exceptions in the backward direction:
 * AF collapses when the target is A and ER collapses when it is E, and the
 * converse can give a degenerate conic — a pair of lines. This is a demo with
 * no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type Ellipse = { center: Pt; a: number; b: number };
type State = {
  width: number; height: number; V: Pt[]; center: Pt; a: number; b: number;
  showNames: boolean; moves: number;
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; X: Pt;
};
type Compute = {
  P: Pt; Q: Pt; R: Pt; F: Pt;
  lines: Record<string, Line>;
  nan: Record<string, boolean>;
};
type Core = {
  WIDTH: number; HEIGHT: number; ANGLES: Record<string, number>;
  start(options?: Json): State;
  compute(s: State): Compute;
  move(s: State, m: Json): State | null;
  result(s: State): "done" | null;
  ellipse(s: State): Ellipse;
  ellipseAt(e: Ellipse, t: number): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  conicThrough(points: Pt[]): number[] | null;
  conicValue(c: number[], p: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  dist(a: Pt, b: Pt): number;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
};

const core = (): Core => cores["pascal-conics"].PascalConicsCore as unknown as Core;

const TOL = 1e-8;
const r6 = (v: number): number | null =>
  Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
/* The residuals are ~1e-13, so print them in exponent form, not rounded to 0. */
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6 }
    : null;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function readNum(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function whole(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const n = readNum(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** A saved point as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${label}"`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isObj(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** Rebuild the page's board from saved fields; omitted fields use the applet's start. */
function readState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object of saved board fields");
  const seed = C.start();
  const width = readNum(args, "width", seed.width);
  const height = readNum(args, "height", seed.height);
  if (width < 50 || width > 5000 || height < 50 || height > 5000) {
    throw new Error('"width" and "height" must each be between 50 and 5000');
  }
  const center = args.center === undefined || args.center === null
    ? { x: width / 2, y: height / 2 }
    : readPoint(args.center, "center");
  const a = readNum(args, "a", Math.trunc(width / 3));
  const b = readNum(args, "b", Math.trunc(height / 3));
  if (a <= 0 || b <= 0) throw new Error('"a" and "b" must be positive semi-axes');
  const s = C.start({
    width, height, center, a, b,
    showNames: args.showNames === undefined ? false : args.showNames === true,
  });
  if (args.V !== undefined && args.V !== null) {
    if (!Array.isArray(args.V) || args.V.length !== 4) {
      throw new Error('argument "V" must be four corners of the dashed frame');
    }
    s.V = args.V.map((v, i) => readPoint(v, `V[${i}]`));
  }
  for (const name of ["A", "B", "C", "D", "E", "X"] as const) {
    if (args[name] !== undefined && args[name] !== null) s[name] = readPoint(args[name], name);
  }
  const moves = whole(args, "moves", seed.moves, 0, 100000);
  s.moves = moves;
  return s;
}

type ConicReading = {
  coefficients: (number | null)[];
  scale: number | null;
  relativeResidual: number | null;
  onConic: boolean;
};

/** conicThrough fixes the scale only up to a factor, so divide by its size. */
function conicReading(C: Core, coeff: number[] | null, p: Pt): ConicReading {
  if (!coeff || coeff.length !== 6) {
    return { coefficients: [], scale: null, relativeResidual: null, onConic: false };
  }
  const scale = Math.max(...coeff.map(Math.abs));
  const relative = C.conicValue(coeff, p) / scale;
  return {
    coefficients: coeff.map(r6),
    scale: r6(scale),
    relativeResidual: sig(relative),
    onConic: Number.isFinite(relative) && Math.abs(relative) < TOL,
  };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const coeff = C.conicThrough([s.A, s.B, s.C, s.D, s.E]);
  const conic = conicReading(C, coeff, g.F);
  const e = C.ellipse(s);
  const ellipseResidual = (p: Pt): number | null => {
    const u = (p.x - e.center.x) / e.a;
    const v = (p.y - e.center.y) / e.b;
    return sig(u * u + v * v - 1);
  };
  const collinearity = C.distanceToLine(g.R, g.P, g.Q);
  return {
    points: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R), F: pt(g.F) },
    drawn: {
      P: !g.nan.P, Q: !g.nan.Q, R: !g.nan.R, F: !g.nan.F,
      XLine: !g.nan.XLine, EF: !g.nan.EF, FA: !g.nan.FA,
    },
    PQR: {
      collinear: Number.isFinite(collinearity) && collinearity < TOL,
      collinearityError: sig(collinearity),
      tolerance: TOL,
    },
    lineIncidence: {
      P_on_AB: sig(C.distanceToLine(g.P, s.A, s.B)),
      P_on_DE: sig(C.distanceToLine(g.P, s.D, s.E)),
      Q_on_CD: sig(C.distanceToLine(g.Q, s.C, s.D)),
      R_on_BC: sig(C.distanceToLine(g.R, s.B, s.C)),
      F_on_AQ: sig(C.distanceToLine(g.F, g.Q, s.A)),
      F_on_ER: sig(C.distanceToLine(g.F, s.E, g.R)),
    },
    conic,
    ridersOnEllipse: {
      A: ellipseResidual(s.A), B: ellipseResidual(s.B), C: ellipseResidual(s.C),
      D: ellipseResidual(s.D), E: ellipseResidual(s.E),
    },
    XOffEllipse: ellipseResidual(s.X),
    result: C.result(s),
  };
}

/* The board saved by the live page (porting/live-fixtures/pascal-conics.json). */
const SAVED_ARGS =
  '{"width":500,"height":450,"center":{"x":250,"y":225},"a":166,"b":150,' +
  '"showNames":false,"moves":1,' +
  '"V":[{"x":84,"y":375},{"x":416,"y":375},{"x":416,"y":75},{"x":84,"y":75}],' +
  '"A":[128.28004177307804,123.0065749147216],"B":[250,375],' +
  '"C":[393.76021702821686,150],"D":[132.62027432303313,331.06601717798213],' +
  '"E":[250,75],"X":[475.8571428571429,264.9038105676658]}';
const argsWith = (json: string, extra: string) => `${json.slice(0, -1)},${extra}}`;

/** Put X by a core move and measure the picture it makes. */
function xSample(C: Core, s: State, X: Pt, fixedF: Pt, fixedP: Pt, fixedCoeff: number[] | null) {
  const next = C.move(s, { type: "point", name: "X", point: X });
  if (!next) return { X: pt(X), moved: false, F: null, onConic: false };
  const g = C.compute(next);
  const conic = conicReading(C, fixedCoeff, g.F);
  return {
    X: pt(X),
    moved: true,
    F: pt(g.F),
    onConic: conic.onConic,
    conicResidual: conic.relativeResidual,
    FDrift: sig(C.dist(g.F, fixedF)),
    PDrift: sig(C.dist(g.P, fixedP)),
    Q_on_CD: sig(C.distanceToLine(g.Q, next.C, next.D)),
    R_on_BC: sig(C.distanceToLine(g.R, next.B, next.C)),
    nanLines: Object.keys(g.nan).filter((k) => g.nan[k]),
  };
}

export function actions(): GameActions {
  return {
    pqr_collinear: {
      describe:
        "For the page's board (omit the fields to use the applet's opening picture), draw P = AB∩DE, the line PX, Q = PX∩CD, R = PX∩BC and F = ER∩AQ with the real core. It reports how far R sits from PQ and the distance of each crossing from the line it should lie on; a tiny residual confirms that the three Pascal crossings are collinear even though F is hidden and X is free.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          board: { width: s.width, height: s.height },
          construction: "P = AB∩DE; XLine = PX; Q = PX∩CD; R = PX∩BC; F = ER∩AQ",
          ...r,
          note:
            "P is fixed by A, B, D, E; Q and R are where the free line PX cuts CD and BC. " +
            "The core's distanceToLine measures R against PQ: below the tolerance that is the " +
            "collinearity half of Pascal's theorem, and the six line incidences say the picture " +
            "was built from the named intersections. Parallel lines get NaN from the applet's " +
            "one-pixel determinant guard, which is reported under drawn rather than invented.",
        };
      },
    },

    f_on_conic: {
      describe:
        "Rebuild the five fixed riders and X, fit the conic through A..E independently with the core, and measure the residual of F = ER∩AQ on it; this is the converse of Pascal's theorem. With samples (0-24, default 12) it also moves X with the core along the line PX, where F must stay still, and around the ellipse, where F must stay on the conic. Saved board fields may be passed in; the example uses the live fixture.",
      args: argsWith(SAVED_ARGS, '"samples":8'),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const samples = whole(args, "samples", 12, 0, 24);
        const base = reading(C, s);
        const P = C.compute(s).P;
        const coeff = C.conicThrough([s.A, s.B, s.C, s.D, s.E]);
        const baseF = C.compute(s).F;
        const alongPX = [0.5, 1, 1.5, 2].map((t) => ({
          t,
          ...xSample(C, s, C.add(P, C.mul(C.sub(s.X, P), t)), baseF, P, coeff),
        }));
        const e = C.ellipse(s);
        const radius = readNum(args, "radius", Math.max(e.a, e.b) + Math.max(8, s.width / 12));
        if (radius <= 0) throw new Error('argument "radius" must be positive');
        const around = Array.from({ length: samples }, (_, i) => {
          const t = 2 * Math.PI * i / samples;
          const X = { x: e.center.x + radius * Math.cos(t), y: e.center.y + radius * Math.sin(t) };
          return { degrees: Math.round(t * 180 / Math.PI * 1e6) / 1e6, ...xSample(C, s, X, baseF, P, coeff) };
        });
        const everyConic = [base.conic.onConic, ...around.map((v) => v.onConic), ...alongPX.map((v) => v.onConic)];
        return {
          board: { width: s.width, height: s.height },
          conic: base.conic,
          F: base.points.F,
          FOnConic: base.conic.onConic,
          radius: r6(radius),
          alongPX,
          around,
          allOnConic: everyConic.every(Boolean),
          result: base.result,
          note:
            "The conic was fitted through the five fixed points alone, so F's residual is an " +
            "independent check of the converse: P, Q, R collinear by construction puts F on that " +
            "conic. Sliding X along PX keeps Q, R and F fixed; swinging X around the ellipse keeps " +
            "P fixed and sends F around the same conic, up to the core's pixel-scale parallel guard.",
        };
      },
    },

    reach_target: {
      describe:
        "Run the construction backwards from a chosen point on the conic, given as [x, y] or { x, y } (omit it to aim at the point at the free X's opening angle). F's line through A meets CD at Q and its line through E meets BC at R; since P, Q, R are collinear, putting X on either P–Q or P–R recovers that target with a real core move. The core's parallel guard collapses AF at A and ER at E, the two exceptions the page reports; the other route still recovers them here.",
      args: argsWith(SAVED_ARGS, '"target":[333,354.9038105676658]'),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const e = C.ellipse(s);
        const target = readPoint(args.target, "target", C.ellipseAt(e, C.ANGLES.X));
        const P = C.compute(s).P;
        const Q = C.intersect(target, s.A, s.C, s.D);
        const R = C.intersect(target, s.E, s.B, s.C);
        const coeff = C.conicThrough([s.A, s.B, s.C, s.D, s.E]);
        const conic = conicReading(C, coeff, target);
        const route = (pivot: Pt, collapsedLine: string) => {
          if (!C.finite(pivot)) {
            return { line: collapsedLine, lineCollapsed: true, X: null, F: null, error: null, reached: false };
          }
          const X = C.add(P, C.mul(C.sub(pivot, P), 2));
          const next = C.move(s, { type: "point", name: "X", point: X });
          if (!next) return { line: collapsedLine, lineCollapsed: false, X: pt(X), F: null, error: null, reached: false };
          const g = C.compute(next);
          const error = C.dist(g.F, target);
          return {
            line: collapsedLine,
            lineCollapsed: false,
            X: pt(X),
            F: pt(g.F),
            error: sig(error),
            reached: Number.isFinite(error) && error < TOL,
          };
        };
        const viaQ = route(Q, "AF");
        const viaR = route(R, "ER");
        return {
          board: { width: s.width, height: s.height },
          target: pt(target),
          targetOnConic: conic.onConic,
          targetConicResidual: conic.relativeResidual,
          P: pt(P),
          Q_from_AF: pt(Q),
          R_from_ER: pt(R),
          viaQ,
          viaR,
          reached: viaQ.reached || viaR.reached,
          tolerance: TOL,
          note:
            "Both recovered F positions come from feeding a constructed X back through the real " +
            "core, not from the target coordinates. When the target is A the core's intersect " +
            "sees A = F and the AF line collapses; when it is E the ER line collapses instead. " +
            "A target outside the conic has a measurable residual and is not reached.",
        };
      },
    },

    degenerate_conic: {
      describe:
        "The converse of Pascal's theorem also allows a conic that splits into two lines. This action puts A, C, E on one horizontal line and B, D on another (y = 100 and y = 350 by default, both editable), builds F with X free, and fits the conic through the five riders. It reports the fitted coefficients normalised by the y² term, so the pair of lines (y − 100)(y − 350) = 0 appears exactly, and checks that F lands on the lower line.",
      args: '{"upperY":100,"lowerY":350,"X":[450,220]}',
      run: (args) => {
        const C = core();
        const seed = readState(C, {});
        const upperY = readNum(args, "upperY", 100);
        const lowerY = readNum(args, "lowerY", 350);
        if (Math.abs(upperY) > 1000 || Math.abs(lowerY) > 1000 || upperY === lowerY) {
          throw new Error('"upperY" and "lowerY" must differ and lie between -1000 and 1000');
        }
        const X = readPoint(args.X, "X", { x: 450, y: 220 });
        const s: State = {
          ...seed,
          A: { x: 100, y: upperY }, C: { x: 200, y: upperY }, E: { x: 300, y: upperY },
          B: { x: 120, y: lowerY }, D: { x: 260, y: lowerY },
          X,
        };
        const g = C.compute(s);
        const coeff = C.conicThrough([s.A, s.B, s.C, s.D, s.E]);
        if (!coeff || Math.abs(coeff[2]) < 1e-12) {
          throw new Error("the five points do not determine a y² conic here");
        }
        const normalised = coeff.map((v) => v / coeff[2]);
        const expected = [0, 0, 1, 0, -(upperY + lowerY), upperY * lowerY];
        const maxDifference = Math.max(...normalised.map((v, i) => Math.abs(v - expected[i])));
        const lowerLineDistance = C.distanceToLine(g.F, s.B, s.D);
        const r = reading(C, s);
        return {
          board: { width: s.width, height: s.height },
          handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E), X: pt(s.X) },
          equation: `(y - ${r6(upperY)})(y - ${r6(lowerY)}) = 0`,
          coefficients: normalised.map(r6),
          expected: expected.map(r6),
          maxDifference: sig(maxDifference),
          matchesPairOfLines: Number.isFinite(maxDifference) && maxDifference < 1e-8,
          F: pt(g.F),
          F_on_lower_line: sig(lowerLineDistance),
          PQR: r.PQR,
          conicResidual: r.conic.relativeResidual,
          drawn: r.drawn,
          note:
            "Five points on two horizontal lines determine the degenerate conic (y − upperY)" +
            "(y − lowerY) = 0, which the core's conicThrough recovers from the five points " +
            "alone. The same P, Q, R collinearity still holds and F lands on the lower line, " +
            "showing why the page's converse must allow a split conic.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pascal Conics state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    width: s.width,
    height: s.height,
    center: pt(s.center),
    a: r6(s.a),
    b: r6(s.b),
    V: s.V.map(pt),
    showNames: s.showNames,
    moves: s.moves,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E), X: pt(s.X),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the board size, the ellipse's centre and semi-axes, the four dashed " +
        "frame corners, the names flag, the move count and the five riders plus the free X. " +
        "The core rebuilds P = AB∩DE, Q = PX∩CD, R = PX∩BC and F = ER∩AQ, fits the conic " +
        "through A..E and reports F's residual on it. This is an illustration with no win or loss.",
    },
  };
}

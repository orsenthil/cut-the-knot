/*
 * run_game_logic actions and saved-position reader for Para Carpets.
 *
 * The real core is para-carpets/para-carpets-core.js, copied into
 * src/generated/cores/ at build time. ABCD is a parallelogram on the page's
 * 400 x 300 board (y downward); M slides on the diagonal BD and E, F are the
 * perpendicular feet from A and C onto that line. The core's four triangles
 * meet at M: AMB and CMB share base MB, AMD and CMD share base MD, and because
 * AE = CF the members of each pair have the same area. Off the diagonal the
 * pair equalities fail, but the sums of opposite triangles stay at half the
 * parallelogram; dragging A past B makes the applet swap the drawn x of A/B
 * and C/D, which changes which pairs match. Every number below is measured by
 * that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt;
  coef: number;
  showNames: boolean; showHint: boolean;
  moves: number; explored: boolean;
};
type Triangle = { name: string; color: string; pair: string; points: Pt[] };
type Compute = {
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; E: Pt; F: Pt;
  coef: number; inside: boolean; triangles: Triangle[];
};
type Areas = { AMB: number; CMD: number; AMD: number; CMB: number };
type Core = {
  WIDTH: number; HEIGHT: number; HANDLES: string[]; OPTIONS: string[];
  NEAR: number; EPS: number;
  finite(p: Pt | null | undefined): boolean;
  dist(p: Pt, q: Pt): number;
  along(p: Pt, q: Pt, t: number): Pt;
  nearest(p: Pt, a: Pt, b: Pt): Pt;
  inside(p: Pt, a: Pt, b: Pt): boolean;
  triangleArea(a: Pt, b: Pt, c: Pt): number;
  display(s: State): { A: Pt; B: Pt; C: Pt; D: Pt };
  coefficient(s: State, m: Pt): number;
  compute(s: State): Compute;
  areas(s: State): Areas;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["para-carpets"].ParaCarpetsCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const same = (a: number, b: number, tol = TOL): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

const PAIR_NOTE =
  "The diagonal BD cuts the parallelogram into congruent triangles ABD and CBD, so the perpendicular heights from A and C to BD are equal: AE = CF. Triangles AMB and CMB share the base MB, and AMD and CMD share the base MD, so each pair has equal area whatever M does on the diagonal. At the midpoint all four are equal. When A is dragged past B the applet's dcmpg branch exchanges the drawn x of A/B and C/D; M then lies on the drawn diagonal AC, and the matching pairs become AMB/AMD and CMB/CMD.";
const FEET_NOTE =
  "E and F are the core's perpendicular feet from A and C onto the whole line BD (GeoSDoub.NearestPoint). Their distances from BD are reported as residuals; both are zero up to rounding, which is why the two altitudes AE and CF are equal. If B and D are less than NEAR apart the applet's squared-distance short cut leaves the foot at the input point instead of projecting it.";
const INTERIOR_NOTE =
  "Read literally, the page's closing sentence would have the individual pairs match for any M inside the parallelogram, which is false. What does hold for every interior point is that the two sums of opposite triangles are each half the parallelogram's area: bases AB and CD are equal and their heights add to the total height, and likewise for AD and BC. This action measures an off-diagonal point and its on-diagonal counterpart at the same coefficient; moving M past an end of BD makes the core's inside test fail and the page hides the carpets.";
const POSITION_NOTE =
  "Track.state saves the five handles, the board size, the coefficient that placed M on BD (or measured an explicitly dragged M), the two checkbox flags, the move count and the explored flag. The core rebuilds M and the perpendicular feet, measures all four triangle areas and both carpet totals, and says which pairs of triangles currently have equal area.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt, where: string): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where}.${key} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${where}.${key} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where}.${key} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number, where: string): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`${where}.${key} must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean, where: string): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`${where}.${key} must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function intArg(args: Json, key: string, fallback: number, where: string): number {
  const n = numArg(args, key, fallback, where);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${where}.${key} must be a non-negative integer, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** A real core state. Omitted handles and options keep the page's opening picture. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const width = numArg(args, "width", C.WIDTH, where);
  const height = numArg(args, "height", C.HEIGHT, where);
  if (!(width > 0) || !(height > 0)) {
    throw new Error(`${where}.width and ${where}.height must be positive`);
  }
  const opening = C.start({ width, height });
  const options: Json = { width, height };
  for (const name of ["A", "B", "C", "D"] as const) {
    options[name] = pointArg(args, name, opening[name], where);
  }
  // Give either M (an explicitly dragged point, which start() keeps) or coef.
  if (args.M !== undefined && args.M !== null) options.M = pointArg(args, "M", opening.M, where);
  else options.coef = numArg(args, "coef", opening.coef, where);
  for (const flag of ["showNames", "showHint"] as const) {
    options[flag] = boolArg(args, flag, false, where);
  }
  const s = C.start(options);
  // The page only drags corners sideways and keeps AB = DC; a shape with four
  // unrelated corners is not the parallelogram the equal-area claims assume.
  const residual = Math.hypot(
    s.C.x - (s.B.x + s.D.x - s.A.x),
    s.C.y - (s.B.y + s.D.y - s.A.y),
  );
  if (residual > 1e-6 * Math.max(1, width, height)) {
    throw new Error(`${where}: A, B, C, D must be a parallelogram (C = B + D - A); got a residual of ${residual}`);
  }
  s.moves = intArg(args, "moves", 0, where);
  s.explored = boolArg(args, "explored", false, where);
  return s;
}

/** Signed distance from p to the infinite line through a and b. */
function lineDistance(C: Core, p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = C.dist(a, b);
  if (!(len > 0)) return Infinity;
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

/** Offsets of the four pairs of triangles, in the order the page colours them. */
const PAIRS: [keyof Areas, keyof Areas][] = [
  ["AMB", "CMB"], ["AMD", "CMD"], ["AMB", "AMD"], ["CMB", "CMD"],
  ["AMB", "CMD"], ["AMD", "CMB"],
];

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const a = C.areas(s);
  const half = C.triangleArea(g.A, g.B, g.D);
  const red = a.AMB + a.CMD;
  const blue = a.AMD + a.CMB;
  const bd = C.dist(g.B, g.D);
  const toBD = lineDistance(C, g.M, g.B, g.D);
  const toAC = lineDistance(C, g.M, g.A, g.C);
  const footError = bd > 0
    ? Math.max(
        Math.abs((s.A.x - g.E.x) * (s.B.x - s.D.x) + (s.A.y - g.E.y) * (s.B.y - s.D.y)) / bd,
        Math.abs((s.C.x - g.F.x) * (s.B.x - s.D.x) + (s.C.y - g.F.y) * (s.B.y - s.D.y)) / bd,
      )
    : Infinity;
  return {
    board: { width: s.width, height: s.height },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), M: pt(s.M) },
    drawn: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), M: pt(g.M),
      cornersSwapped: g.A.x !== s.A.x || g.C.x !== s.C.x,
    },
    coefficient: { saved: r6(s.coef), measuredFromBD: r6(g.coef) },
    MOnDiagonal: {
      toBD: sig(toBD), toAC: sig(toAC),
      onOneOfThem: toBD < TOL || toAC < TOL,
    },
    feet: {
      E: pt(g.E), F: pt(g.F),
      AE: r6(C.dist(s.A, g.E)), CF: r6(C.dist(s.C, g.F)),
      equalHeights: same(C.dist(s.A, g.E), C.dist(s.C, g.F)),
      distanceFromLineBD: sig(footError),
    },
    areas: {
      AMB: r6(a.AMB), CMD: r6(a.CMD), AMD: r6(a.AMD), CMB: r6(a.CMB),
      matchingPairs: PAIRS.filter(([x, y]) => same(a[x], a[y])).map(([x, y]) => `${x}=${y}`),
    },
    carpets: {
      red: r6(red), blue: r6(blue),
      halfOfParallelogram: r6(half), areaOfParallelogram: r6(2 * half),
      balanced: same(red, half) && same(blue, half),
      drawn: g.inside,
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"A":[84,240],"B":[240,240],"C":[320,60],"D":[164,60],' +
  '"coef":0.6,"showNames":false,"showHint":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    equal_area_pairs: {
      describe:
        "Measure the four triangles made by joining M to the corners of the parallelogram ABCD on the 400 x 300 board. Give the corners as [x, y] or { x, y } (omit to use the saved picture), plus either coef, the fraction of the way from B to D, or M itself; showNames, showHint, moves and explored are optional. The real core projects M onto BD, drops the perpendiculars AE and CF, and reports all four areas, which pairs match and whether the red and blue carpets each cover half the parallelogram. Corners that are not a parallelogram, non-finite points and bad flags are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args, "args")), note: PAIR_NOTE };
      },
    },

    perpendicular_feet: {
      describe:
        "For the same parallelogram (same optional A, B, C, D, coef or M arguments), drop perpendiculars from A and C to the line BD and measure the feet E and F with the core's nearest() method. The action reports AE, CF, the perpendicular residuals and where the feet fall along BD: equal heights are why triangles on the same base MB or MD have equal areas. The applet's NEAR short cut on a very short diagonal is reported too.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const dx = s.D.x - s.B.x, dy = s.D.y - s.B.y;
        const len2 = dx * dx + dy * dy;
        const len = Math.sqrt(len2);
        const parameter = (p: Pt): number | null => {
          if (!(len2 > 0)) return null;
          return r6(((p.x - s.B.x) * dx + (p.y - s.B.y) * dy) / len2);
        };
        const eT = parameter(g.E), fT = parameter(g.F);
        return {
          board: { width: s.width, height: s.height },
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          BD: { from: pt(s.B), to: pt(s.D), length: r6(len), squaredLength: r6(len2) },
          feet: {
            E: pt(g.E), F: pt(g.F),
            AE: r6(C.dist(s.A, g.E)), CF: r6(C.dist(s.C, g.F)),
            equalHeights: same(C.dist(s.A, g.E), C.dist(s.C, g.F)),
            parametersFromB: { E: eT, F: fT },
            betweenBAndD: eT !== null && fT !== null && eT >= 0 && eT <= 1 && fT >= 0 && fT <= 1,
          },
          appletConstants: { NEAR: C.NEAR, EPS: C.EPS, shortCutUsed: len2 < C.NEAR },
          note: FEET_NOTE,
        };
      },
    },

    interior_point_sums: {
      describe:
        "Put M anywhere inside the parallelogram by giving M as [x, y] or { x, y } (the core measures its coefficient from B rather than projecting it), with the same optional corners and flags as equal_area_pairs. The action compares that picture with the on-diagonal point at the same coefficient: off the diagonal the individual pair equalities break, but area(AMB) + area(CMD) and area(AMD) + area(CMB) still both equal half the parallelogram. A point past an end of BD makes the core's inside test fail, which is when the page hides the carpets.",
      args: '{"M":[200,180],"moves":1,"explored":true}',
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const onDiagonal = C.start({
          width: s.width, height: s.height,
          A: s.A, B: s.B, C: s.C, D: s.D, coef: s.coef,
          showNames: s.showNames, showHint: s.showHint,
          moves: s.moves, explored: s.explored,
        });
        const a = C.areas(s);
        const half = C.triangleArea(g.A, g.B, g.D);
        return {
          measuredPoint: reading(C, s),
          sameCoefficientOnDiagonal: reading(C, onDiagonal),
          offDiagonal: {
            distanceToBD: sig(lineDistance(C, g.M, g.B, g.D)),
            onDiagonal: lineDistance(C, g.M, g.B, g.D) < TOL,
            pairEqualitiesBreak: !same(a.AMB, a.CMB) || !same(a.AMD, a.CMD),
            redSum: r6(a.AMB + a.CMD), blueSum: r6(a.AMD + a.CMB),
            halfOfParallelogram: r6(half),
            sumsStillHalf: same(a.AMB + a.CMD, half) && same(a.AMD + a.CMB, half),
            carpetsDrawn: g.inside,
          },
          note: INTERIOR_NOTE,
        };
      },
    },

    swapped_corners: {
      describe:
        "Drag A to the right of B and keep the parallelogram by giving all four corners (the page's sideways drag moves D by the same amount: A = [300,240], B = [240,240], C = [320,60], D = [380,60]). The core's display() then exchanges the drawn x of A/B and C/D, M lies on the drawn diagonal AC, and the equal-area pairs change. This action reports the drawn corners, M's distances to both diagonals, which pairs match and the core's finished mark; only real parallelograms are accepted.",
      args: '{"A":[300,240],"B":[240,240],"C":[320,60],"D":[380,60],"coef":0.6,"moves":1,"explored":true}',
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const reading_ = reading(C, s);
        return {
          ...reading_,
          quirk: {
            crossed: s.A.x >= s.B.x,
            drawnCornersSwapped: reading_.drawn.cornersSwapped === true,
            MIsOnDrawnAC: lineDistance(C, g.M, g.A, g.C) < TOL,
            aTrianglePairs: reading_.areas.matchingPairs,
          },
          note: PAIR_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Para Carpets state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "state");
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), M: pt(s.M),
    coef: r6(s.coef),
    showNames: s.showNames, showHint: s.showHint,
    moves: s.moves, explored: s.explored,
    reading: { ...reading(C, s), note: POSITION_NOTE },
  };
}

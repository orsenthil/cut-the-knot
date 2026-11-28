/*
 * run_game_logic actions and saved-position reader for Prettiest Four Squares.
 *
 * The real core is prettiest-four-squares/prettiest-four-squares-core.js,
 * copied into src/generated/cores/ at build time. Three hinged points A, B, C
 * carry the squares: AB and BC get squares, E and H are the far corners of the
 * square on the diagonal BK, and the far corners of the squares on AE and HC
 * form the fourth square KINS. When A, B and C are level with B between the
 * others, KINS has twice the side and twice the diagonal of BEKH, and four
 * times its area. Coordinates below are board units of the core's 400 x 250
 * canvas, y downward. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  names: boolean; hint: boolean;
  moves: number; explored: boolean;
};
type Geometry = {
  left: Pt; right: Pt; centerAB: Pt; centerBC: Pt; K: Pt;
  E: Pt; H: Pt; I: Pt; S: Pt; N: Pt; X: Pt; Y: Pt;
  W: Pt[]; hint: Record<string, Pt>;
  isOn: boolean; hinged: boolean;
  sideBEKH: number; sideKINS: number; sideKS: number;
  diagBEKH: number; diagKINS: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  START: { A: Pt; B: Pt; C: Pt };
  HANDLES: string[]; OPTION_NAMES: string[]; HINT_NAMES: string[]; POINT_NAMES: string[];
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  clampPoint(p: Pt): Pt | null;
  rotate(p: Pt, q: Pt, angle: number, flag: number): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  getParallelTo(p: Pt, q: Pt, r: Pt): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  cross(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  copy(p: Pt): Pt;
};

const core = (): Core => cores["prettiest-four-squares"].PrettiestFourSquaresCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const dot = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;

/** A handle argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state, including the page's move and explored fields. */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    names: boolArg(args, "names", false),
    hint: boolArg(args, "hint", false),
  });
  s.moves = movesArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  const g = C.compute(s);
  if (!g) throw new Error(`${where}: the core could not build the four squares`);
  return { s, g };
}

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, g: Geometry) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    options: { names: s.names, hint: s.hint, moves: s.moves, explored: s.explored },
    condition: {
      // The applet's lamp: |A.y - B.y| < 1, using handle A, not the left one.
      lampOn: g.isOn,
      // B strictly between the two outer handles: the picture the page draws.
      hinged: g.hinged,
      // The 2-to-1 conclusion only follows when both hold.
      relationFollows: g.isOn && g.hinged,
    },
    result: C.result(s),
  };
}

/** Side, diagonal and area readings of the two squares, from the core. */
function measure(C: Core, g: Geometry) {
  const area = (p: Pt, q: Pt) => Math.abs(C.cross(C.sub(q, g.K), C.sub(p, g.K))) / 2;
  const areaKINS = area(g.I, g.S);
  const areaBEKH = area(g.E, g.H);
  return {
    sideBEKH: r6(g.sideBEKH), sideKINS: r6(g.sideKINS), sideKS: r6(g.sideKS),
    diagonalBEKH: r6(g.diagBEKH), diagonalKINS: r6(g.diagKINS),
    sideRatio: r6(g.sideKINS / g.sideBEKH),
    diagonalRatio: r6(g.diagKINS / g.diagBEKH),
    areaBEKH: r6(areaBEKH), areaKINS: r6(areaKINS),
    areaRatio: r6(areaKINS / areaBEKH),
    kinsIsSquare:
      Math.abs(g.sideKINS - g.sideKS) < TOL * Math.max(1, g.sideKINS) &&
      Math.abs(dot(C.sub(g.I, g.K), C.sub(g.S, g.K))) < TOL * Math.max(1, g.sideKINS * g.sideKS),
    tolerance: TOL,
  };
}

const TWO_TO_ONE_NOTE =
  "On the hinged line (A, B and C level, B between the outer handles) the real core's two squares answer the sangaku: side(KINS) = 2 side(BEKH), diagonal(KINS) = 2 diagonal(BEKH), and the areas are in a 4-to-1 ratio. The applet's hint lamp only tests |A.y - B.y| < 1 using handle A, so when B is dragged outside the span the lamp can light while the 2-to-1 rule fails; relationFollows reports the honest condition.";

const BOTTEMA_NOTE =
  "Bottema's theorem makes ABU, KSU, BCV and IKV right isosceles triangles, where U and V are the centres of the squares on AB and BC and K is the midpoint of UV. The core also gives UV = SI = 2KB. In the 1827 dashed-line solution the hint points show HV = KT = IQ, EU = KR = HT, and KM = KL = SL = IM = KH, with M and L the midpoints of KI and KS; these are reported with their measured residuals.";

const SANGAKU_NOTE =
  "The page's other sangaku gives a length d from two triangles sharing a side b: if X is the cosine of their included angle, the law of cosines makes a² = b² + d² - 2bdX and c² = b² + d² + 2bdX, so 2d² = a² + c² - 2b². The action builds those two triangles with the core's own distance function and recovers d from a, b and c.";

/** Example: handles on the line with B between them, where 2-to-1 holds. */
const HINGED_ARGS =
  '{"A":{"x":100,"y":208.33333333333334},"B":{"x":200,"y":208.33333333333334},' +
  '"C":{"x":320,"y":208.33333333333334},"names":false,"hint":true}';

export function actions(): GameActions {
  return {
    two_to_one_and_area: {
      describe:
        "Rebuild the four hinged squares with the real core and measure both squares' sides, diagonals and areas. Optional A, B and C are { x, y } or [x, y] on the 400 x 250 board (y downward), with names, hint, moves and explored as optional page options; the example puts B on the line between A and C. The action reports the side and diagonal ratios against 2, the area ratio against 4, and whether the applet's hint lamp and B's position actually justify the 2-to-1 conclusion.",
      args: HINGED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g } = readState(C, args, "argument");
        const m = measure(C, g);
        const scale = Math.max(1, g.sideBEKH);
        return {
          ...reading(C, s, g),
          squares: m,
          holdsOnThisPicture:
            reading(C, s, g).condition.relationFollows &&
            Math.abs(m.sideRatio - 2) < TOL &&
            Math.abs(m.diagonalRatio - 2) < TOL &&
            Math.abs(m.areaRatio - 4) < 1e-5 * scale,
          note: TWO_TO_ONE_NOTE,
        };
      },
    },

    bottema_and_1827: {
      describe:
        "Measure Bottema's equalities and the 1827 dashed-line solution with the real core. A, B, C and the page options are optional and validated as in two_to_one_and_area. The action reports each of the four right-isosceles triangles, UV against SI and 2KB, the eight length equalities of the old solution with their residuals, and the right angle LKM and straight line RKT.",
      args: HINGED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g } = readState(C, args, "argument");
        const h = g.hint;
        const U = g.centerAB, V = g.centerBC;
        const scale = Math.max(1, C.dist(s.A, s.B), C.dist(s.B, g.right));
        const triangles = [
          { name: "ABU", apex: "U", p: s.A, centre: U, q: s.B },
          { name: "KSU", apex: "U", p: g.K, centre: U, q: g.S },
          { name: "BCV", apex: "V", p: s.B, centre: V, q: g.right },
          { name: "IKV", apex: "V", p: g.K, centre: V, q: g.I },
        ].map(({ name, apex, p, centre, q }) => {
          const legP = C.dist(p, centre), legQ = C.dist(q, centre);
          const scalar = dot(C.sub(p, centre), C.sub(q, centre));
          return {
            name, apex,
            legs: [r6(legP), r6(legQ)],
            dot: r6(scalar),
            rightIsosceles:
              Math.abs(legP - legQ) < TOL * scale && Math.abs(scalar) < TOL * scale * scale,
          };
        });
        const uv = C.dist(U, V), si = C.dist(g.S, g.I), kb2 = 2 * C.dist(s.B, g.K);
        const pairs: [string, number, number][] = [
          ["HV = KT", C.dist(g.H, h.V), C.dist(g.K, h.T)],
          ["EU = KR", C.dist(g.E, h.U), C.dist(g.K, h.R)],
          ["HV = IQ", C.dist(g.H, h.V), C.dist(g.I, h.Q)],
          ["KR = HT", C.dist(g.K, h.R), C.dist(g.H, h.T)],
          ["KM = KL", C.dist(g.K, h.M), C.dist(g.K, h.L)],
          ["KL = SL", C.dist(g.K, h.L), C.dist(h.L, g.S)],
          ["KM = IM", C.dist(g.K, h.M), C.dist(g.I, h.M)],
          ["KM = KH", C.dist(g.K, h.M), C.dist(g.K, g.H)],
        ];
        return {
          ...reading(C, s, g),
          triangles,
          allRightIsosceles: triangles.every((t) => t.rightIsosceles),
          bottema: {
            UV: r6(uv), SI: r6(si), twoKB: r6(kb2),
            holds: Math.abs(uv - si) < TOL * scale && Math.abs(uv - kb2) < TOL * scale,
          },
          equalities1827: pairs.map(([name, a, b]) => ({
            name, left: r6(a), right: r6(b), residual: r6(Math.abs(a - b)),
            holds: Math.abs(a - b) < TOL * scale,
          })),
          midpointKI: pt(h.M), midpointKS: pt(h.L),
          midpointCheck:
            Math.hypot(h.M.x - (g.K.x + g.I.x) / 2, h.M.y - (g.K.y + g.I.y) / 2) < TOL * scale &&
            Math.hypot(h.L.x - (g.K.x + g.S.x) / 2, h.L.y - (g.K.y + g.S.y) / 2) < TOL * scale,
          rightAngleLKM: Math.abs(dot(C.sub(h.L, g.K), C.sub(h.M, g.K))) < TOL * scale * scale,
          straightRKT: Math.abs(C.cross(C.sub(h.R, g.K), C.sub(h.T, g.K))) < TOL * scale * scale,
          tolerance: TOL,
          note: BOTTEMA_NOTE,
        };
      },
    },

    sangaku_cosine: {
      describe:
        "Check the page's second sangaku: with two triangles on a shared side b and cosine X of their included angle, a² = b² + d² - 2bdX and c² = b² + d² + 2bdX, hence d = sqrt((a² + c² - 2b²)/2). Arguments b and d must be positive and X strictly between -1 and 1; the example uses b = 3, d = 4, X = 0.25. The action builds both triangles with the core's own distance function, reports a and c, and recovers d from the formula together with a small sweep.",
      args: '{"b":3,"d":4,"X":0.25}',
      run: (args) => {
        const C = core();
        const b = numArg(args, "b"), d = numArg(args, "d"), X = numArg(args, "X");
        if (!(b > 0) || !(d > 0)) throw new Error('arguments "b" and "d" must be positive');
        if (!(X > -1 && X < 1)) throw new Error('argument "X" must lie strictly between -1 and 1');
        const sin = Math.sqrt(1 - X * X);
        const Q = { x: b, y: 0 };
        const a = C.dist(Q, { x: d * X, y: d * sin });
        const c = C.dist(Q, { x: -d * X, y: d * sin });
        const recover = (a2: number, c2: number): number =>
          Math.sqrt(Math.max(0, (a2 + c2 - 2 * b * b) / 2));
        const recovered = recover(a * a, c * c);
        const sweep = [-0.9, -0.5, 0, 0.25, 0.6, 0.9].map((cos) => {
          const sn = Math.sqrt(1 - cos * cos);
          const aa = C.dist(Q, { x: d * cos, y: d * sn });
          const cc = C.dist(Q, { x: -d * cos, y: d * sn });
          return { X: cos, recovered: r6(recover(aa * aa, cc * cc)) };
        });
        return {
          inputs: { b: r6(b), d: r6(d), X: r6(X) },
          triangle: { a: r6(a), c: r6(c), aSquared: r6(a * a), cSquared: r6(c * c) },
          formula: {
            recoveredD: r6(recovered),
            cosineCheck: Math.abs((a * a + c * c - 2 * b * b) / 2 - d * d) < TOL * Math.max(1, d * d),
            matchesD: Math.abs(recovered - d) < TOL * Math.max(1, d),
          },
          sweep,
          allSweepValuesMatch: sweep.every((p) => Math.abs(p.recovered - d) < 1e-4 * Math.max(1, d)),
          tolerance: TOL,
          note: SANGAKU_NOTE,
        };
      },
    },
  };
}

function numArg(args: Json, key: string): number {
  const v = args[key];
  if (v === undefined || v === null || typeof v === "boolean" || (Array.isArray(v))) {
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a number, got ${JSON.stringify(v)}`);
  return n;
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Prettiest Four Squares state version ${stateVersion}`);
  }
  const C = core();
  const { s, g } = readState(C, state, "saved state");
  const m = measure(C, g);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    names: s.names, hint: s.hint, moves: s.moves, explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g),
      squares: m,
      bottema: {
        UV: r6(C.dist(g.centerAB, g.centerBC)),
        SI: r6(C.dist(g.S, g.I)),
        twoKB: r6(2 * C.dist(s.B, g.K)),
      },
      equalities1827: {
        KM: r6(C.dist(g.K, g.hint.M)),
        KH: r6(C.dist(g.K, g.H)),
        equal: Math.abs(C.dist(g.K, g.hint.M) - C.dist(g.K, g.H)) < TOL * Math.max(1, g.sideBEKH),
      },
      note:
        "Track.state saves the three hinged handles A, B and C, the names and hint checkboxes and the move and explored counters. The core rebuilds all four squares and re-measures both sides, diagonals and areas; the 2-to-1 result and the area ratio of 4 follow only when the lamp is on and B lies between the outer handles. "
        + `${TWO_TO_ONE_NOTE} ${BOTTEMA_NOTE}`,
    },
  };
}

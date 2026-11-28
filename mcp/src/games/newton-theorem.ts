/*
 * run_game_logic actions and saved-position reader for Newton's Theorem.
 *
 * Four touch points A, B, C, D slide on one circle. The tangents there wrap a
 * quadrilateral V0 V1 V2 V3 around the circle; the two diagonal midpoints
 * E = (V0 + V2)/2 and F = (V1 + V3)/2 determine Newton's line, and the centre O
 * of the inscribed circle always lies on it. From one vertex the two tangent
 * segments are equal, so V0V1 + V2V3 = V1V2 + V3V0 (Pitot); every side is R from
 * O, so multiplying by R/2 turns this into the Anne area balance
 * [OV0V1] + [OV2V3] = [OV1V2] + [OV3V0]. The set of points with that balance is
 * exactly the line EF, which is why O is on it.
 *
 * This is the inscribed-circle / midpoint-line theorem. It is NOT the conic
 * built from two rotating pencils in the separate 'newton-conics' applet, nor
 * the root-finding iteration of 'newtons-method'. The applet starts A, B, C, D
 * at 0, 1.2, 2.9, 4.5 radians: its random angle for D is computed and thrown
 * away, a quirk the port keeps.
 *
 * Every number below is measured by the real core
 * (newton-theorem/newton-theorem-core.js, copied into src/generated/cores/ at
 * build time). Coordinates are board units of the page's 500 x 300 viewBox, y
 * downward; the example arguments are the four points saved by the live page
 * in porting/live-fixtures/newton-theorem.json. See _shared.ts for module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type TouchNames = "A" | "B" | "C" | "D";
type Touches = Record<TouchNames, Pt>;
type Measures = {
  lineError: number;
  pitotError: number;
  areaError: number;
  tangentError: number;
  tol: number;
};
type Claims = {
  centreOnNewton: boolean;
  pitot: boolean;
  areaBalance: boolean;
  tangentCircle: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  center: Pt; radius: number;
  tangents: [Pt, Pt][];
  vertices: Pt[];
  degenerate: boolean;
  duplicate: boolean;
  inscribed: boolean;
  parallelogram: boolean;
  tol: number;
  E: Pt | null;
  F: Pt | null;
  measures: Measures | null;
  claims: Claims;
};
type State = Touches & { center: Pt; radius: number; explored: boolean };
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  CENTER: Pt;
  RADIUS: number;
  START_ANGLES: number[];
  NAMES: string[];
  point(x: number, y: number): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  finite(p: Pt | null | undefined): boolean;
  onCircle(center: Pt, radius: number, angle: number): Pt;
  project(p: Pt, center: Pt, radius: number): Pt | null;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt | null;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  triangleArea(a: Pt, b: Pt, c: Pt): number;
  start(): State;
  reset(s: State): State;
  move(s: State, name: TouchNames, p: Pt): State;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry | null;
  geometry(s: State): Geometry | null;
  result(): null;
  describe(s: State): string;
};

const core = (): Core => cores["newton-theorem"].NewtonTheoremCore as unknown as Core;

const TOUCHES: TouchNames[] = ["A", "B", "C", "D"];
const CLAIM_KEYS: (keyof Claims)[] =
  ["centreOnNewton", "pitot", "areaBalance", "tangentCircle"];
const MEASURE_KEYS: (keyof Measures)[] =
  ["lineError", "pitotError", "areaError", "tangentError", "tol"];

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const rp = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The four touch points saved by the live page (fixture). */
const FIXTURE: Touches = {
  A: { x: 325, y: 150 },
  B: { x: 277.1768315857505, y: 219.90293144754196 },
  C: { x: 177.1781376137807, y: 167.9436996910487 },
  D: { x: 234.1903150426915, y: 76.68524117511772 },
};

/** A point argument, as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** The four touch points; any omitted one falls back to the live page's. */
function readTouches(raw: unknown): Touches {
  if (raw === undefined || raw === null) return readTouches({});
  if (!isPlain(raw)) {
    throw new Error("arguments must be an object with optional touch points A, B, C, D");
  }
  const out = {} as Touches;
  for (const key of TOUCHES) {
    const value = raw[key];
    out[key] = value === undefined || value === null
      ? { x: FIXTURE[key].x, y: FIXTURE[key].y }
      : readPoint(value, key);
  }
  return out;
}

/** A real core state: start(), then project each dot as the page's handle does. */
function buildState(C: Core, touches: Touches, explored: boolean): State {
  const s = C.start();
  for (const key of TOUCHES) {
    const p = C.project(touches[key], s.center, s.radius);
    if (!p) throw new Error(`touch point ${key} cannot be projected onto the circle`);
    s[key] = p;
  }
  s.explored = explored;
  return s;
}

/**
 * The signed Anne balance at a test point X, in area units:
 * S(X) = [X V0 V1] + [X V2 V3] - [X V1 V2] - [X V3 V0], with signed areas.
 * The cross products are affine in X, so S = 0 is a straight line; the core's
 * own cross/sub do the arithmetic.
 */
function signedAreaBalance(C: Core, V: Pt[], X: Pt): number {
  const c = (i: number, j: number) => C.cross(C.sub(V[i], X), C.sub(V[j], X));
  return (c(0, 1) + c(2, 3) - c(1, 2) - c(3, 0)) / 2;
}

/** A point one third of a radius off Newton's line, along its normal. */
function offLinePoint(C: Core, center: Pt, E: Pt, F: Pt, radius: number): Pt | null {
  const d = C.sub(F, E);
  const n = Math.hypot(d.x, d.y);
  if (!Number.isFinite(n) || n < 1e-9) return null;
  return { x: center.x - d.y / n * radius / 3, y: center.y + d.x / n * radius / 3 };
}

const DEGENERATE_NOTE =
  "Opposite touch points give parallel tangents: the applet's line intersection returns no point, so there is no quadrilateral, no E and F, and no measurable Newton line.";

export function actions(): GameActions {
  return {
    newton_line_and_pitot: {
      describe:
        "Given four touch points A, B, C, D ({ x, y } or [x, y] in the 500 x 300 board, each projected onto the circle as dragging does; omit any to use the live page's saved points), draw the four tangents, the outer quadrilateral V0..V3 and the diagonal midpoints E = (V0+V2)/2, F = (V1+V3)/2, then measure how far the circle's centre O is from line EF. Equal tangent lengths give Pitot's side-sum balance V0V1+V2V3 = V1V2+V3V0; multiplying by R/2 gives Léon Anne's area balance [OV0V1]+[OV2V3] = [OV1V2]+[OV3V0], and either one puts O on Newton's line EF — not the conic from two rotating pencils in 'newton-conics'.",
      args: JSON.stringify(FIXTURE),
      run: (args) => {
        const C = core();
        const s = buildState(C, readTouches(args), true);
        const g = C.geometry(s);
        if (!g) {
          throw new Error("A, B, C are collinear or non-finite, so the core cannot draw a circle through them");
        }
        const m = g.measures;
        const note = !m
          ? DEGENERATE_NOTE
          : !g.inscribed
            ? "The touch points are out of order, so the circle is not inside the quadrilateral: the centre still lies on the drawn line EF, but Pitot's and Anne's balances are not claimed for this crossed figure."
            : `O is ${sig(m.lineError)} board units from EF (tolerance ${sig(m.tol)}), the two side sums differ by ${sig(m.pitotError)} and the two area sums by ${sig(m.areaError)}. `
              + "Equal tangents from each vertex give the side-sum equality; since every side is R from O, scaling that equality by R/2 gives the area equality, and Anne's theorem makes its locus the line EF. "
              + "This is Newton's tangent-quadrilateral line, not the conic of 'newton-conics'.";
        return {
          touchPoints: {
            A: rp(g.A), B: rp(g.B), C: rp(g.C), D: rp(g.D),
          },
          circle: { center: rp(g.center), radius: r6(g.radius) },
          vertices: g.degenerate ? null : g.vertices.map(rp),
          diagonalMidpoints: { E: rp(g.E), F: rp(g.F) },
          newtonLine: {
            centreDistance: sig(m ? m.lineError : null),
            tolerance: sig(m ? m.tol : null),
            centreOnNewton: g.claims.centreOnNewton,
          },
          pitot: {
            sideSumError: sig(m ? m.pitotError : null),
            holds: g.claims.pitot,
          },
          anne: {
            areaError: sig(m ? m.areaError : null),
            holds: g.claims.areaBalance,
          },
          tangentCircle: {
            error: sig(m ? m.tangentError : null),
            holds: g.claims.tangentCircle,
          },
          inscribed: g.inscribed,
          degenerate: g.degenerate,
          parallelogram: g.parallelogram,
          describe: C.describe(s),
          note,
        };
      },
    },

    anne_locus_and_start: {
      describe:
        "Using the same optional touch points (or the live page's saved ones), evaluate the signed Anne area balance [X V0 V1]+[X V2 V3]-[X V1 V2]-[X V3 V0] at O, at E, at F and at a point pushed off Newton's line: the balance is affine in X, so its zero set is exactly EF, which is why O lies on it. It also reports the applet's fixed start angles 0, 1.2, 2.9, 4.5 radians and their points — the original computed a random angle for D but discarded it — and this is not the conic of 'newton-conics'.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = buildState(C, readTouches(args), true);
        const g = C.geometry(s);
        if (!g) {
          throw new Error("A, B, C are collinear or non-finite, so the core cannot draw a circle through them");
        }
        const home = C.start();
        const start = {
          angles: C.START_ANGLES.slice(),
          points: TOUCHES.map((key) => rp(home[key])),
        };
        const base = {
          start,
          circle: { center: rp(g.center), radius: r6(g.radius) },
          coreAreaError: sig(g.measures ? g.measures.areaError : null),
          inscribed: g.inscribed,
          degenerate: g.degenerate,
        };
        if (g.degenerate || !g.E || !g.F) {
          return {
            ...base,
            diagonalMidpoints: { E: rp(g.E), F: rp(g.F) },
            balance: null,
            describe: C.describe(s),
            note: DEGENERATE_NOTE
              + " The start angles above are the applet's fixed ones; its unused random angle for D is a harmless quirk.",
          };
        }
        const V = g.vertices;
        const off = offLinePoint(C, g.center, g.E, g.F, g.radius);
        const balance = (X: Pt) => sig(signedAreaBalance(C, V, X));
        const at = {
          centre: balance(g.center),
          E: balance(g.E),
          F: balance(g.F),
          offLine: off ? { point: rp(off), balance: balance(off),
            distanceFromEF: sig(C.distanceToLine(off, g.E, g.F)) } : null,
        };
        const zeroLine = at.centre !== null && at.E !== null && at.F !== null
          && Math.max(Math.abs(at.centre), Math.abs(at.E), Math.abs(at.F)) < 1e-6;
        const offNonZero = at.offLine && at.offLine.balance !== null
          && Math.abs(at.offLine.balance) > 1e-6;
        return {
          ...base,
          diagonalMidpoints: { E: rp(g.E), F: rp(g.F) },
          newtonDirection: rp(C.sub(g.F, g.E)),
          parallelogram: g.parallelogram,
          balance: at,
          zeroSetIsNewtonLine: !!(zeroLine && offNonZero),
          describe: C.describe(s),
          note:
            `The signed balance is ${at.centre}, ${at.E} and ${at.F} area units at O, E and F, but ${at.offLine ? at.offLine.balance : "undefined"} at the off-line point `
            + `(${at.offLine ? at.offLine.distanceFromEF : "no"} units from EF). `
            + "Because each term is a cross product of vectors from X, the balance is affine in X, so its zero set is the whole line EF (unless E = F, a parallelogram); O passes it, hence O is on Newton's line. "
            + "The applet's D always starts at 4.5 radians — it computed a random angle and discarded it — and this tangent-quadrilateral theorem is unrelated to the 'newton-conics' construction.",
        };
      },
    },
  };
}

/** Echo the saved fields, then re-measure that same picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Newton Theorem state version ${stateVersion}`);
  }
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let valid = true;
  try {
    s = buildState(C, readTouches(src), src.explored === true);
  } catch {
    s = buildState(C, readTouches({}), src.explored === true);
    valid = false;
  }
  const g = C.geometry(s);
  const savedClaims = isPlain(src.claims) ? src.claims : null;
  const savedMeasures = isPlain(src.measures) ? src.measures : null;
  const claimsMatch = g && savedClaims
    ? CLAIM_KEYS.every((key) => savedClaims[key] === g.claims[key])
    : null;
  const closeNum = (a: unknown, b: number): boolean =>
    (Number.isFinite(a as number) && Math.abs(Number(a) - b) <= 1e-6)
    || (!Number.isFinite(a as number) && !Number.isFinite(b));
  const measuresMatch = g && g.measures && savedMeasures
    ? MEASURE_KEYS.every((key) => closeNum(savedMeasures[key], g.measures![key]))
    : null;

  return {
    ...src,
    stateVersion,
    valid,
    // The core's reading of the four saved touch points and rebuilt drawing.
    touchPoints: { A: rp(s.A), B: rp(s.B), C: rp(s.C), D: rp(s.D) },
    circle: { center: rp(g ? g.center : s.center), radius: r6(g ? g.radius : s.radius) },
    vertices: g && !g.degenerate ? g.vertices.map(rp) : null,
    diagonalMidpoints: { E: rp(g ? g.E : null), F: rp(g ? g.F : null) },
    degenerate: g ? g.degenerate : null,
    inscribed: g ? g.inscribed : null,
    parallelogram: g ? g.parallelogram : null,
    claims: g ? g.claims : null,
    measures: g && g.measures
      ? {
        lineError: sig(g.measures.lineError),
        pitotError: sig(g.measures.pitotError),
        areaError: sig(g.measures.areaError),
        tangentError: sig(g.measures.tangentError),
        tol: sig(g.measures.tol),
      }
      : null,
    savedClaimsMatch: claimsMatch,
    savedMeasuresMatch: measuresMatch,
    describe: C.describe(s),
    note: !valid
      ? "Some saved touch points could not be read, so the core started from the live page's four points; the reading below comes from that. "
        + (g && g.claims.centreOnNewton
          ? "There the circle's centre lies on the line through the two diagonal midpoints."
          : "There the drawing is degenerate or crossed.")
      : !g
        ? "The saved points make a collinear triple A, B, C, so the core cannot draw their circle."
        : g.degenerate
          ? DEGENERATE_NOTE
          : `Track.state saved the four touch points together with the derived circle, E, F, vertices, claims and measures; the core rebuilds all of them from A, B, C, D alone. `
            + (g.claims.centreOnNewton
              ? `The centre is ${sig(g.measures ? g.measures.lineError : null)} board units from Newton's line EF, `
                + `the Pitot side-sum error is ${sig(g.measures ? g.measures.pitotError : null)} and the Anne area error is ${sig(g.measures ? g.measures.areaError : null)}. `
              : "The centre could not be placed on EF here. ")
            + "This is Newton's tangent-quadrilateral line, not the conic from two rotating pencils in 'newton-conics'.",
  };
}

/*
 * run_game_logic actions and saved-position reader for Orthocenters in Two
 * Triangles, the port of Bogomolny's OrthocentersInTwoTriangles applet.
 *
 * ABC and ABD share the base AB and lie on one circle about O. Writing corners
 * as vectors from O, the orthocenter of an inscribed triangle is the sum of its
 * three corners, so H = A + B + C and K = A + B + D (from O). Hence the segment
 * joining the orthocenters is exactly the segment joining the apexes:
 *
 *     H -> K = K - H = D - C = C -> D,
 *
 * equal and parallel. Also C -> H = A + B = 2 OM, where M is the midpoint of
 * AB, and the same vector takes D to K, so CH = DK = 2 OM. The midpoint Q of
 * CH satisfies CQ = QH = OM and OQ = MH.
 *
 * Every number below is measured by the real core
 * orthocenters-in-two-triangles/orthocenters-in-two-triangles-core.js (copied
 * into src/generated/cores/ at build time). Coordinates are board units of the
 * page's 480 x 360 SVG, y down. This is an illustration with no win or loss;
 * exploring it ends as "done". See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = {
  onePoint: boolean; showNames: boolean; showStatement: boolean;
  showPremise: boolean; showHint: boolean;
};
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; centre: Pt; radius: number;
} & Options & { moves: number; explored: boolean };
type Geometry = {
  valid: boolean; reason: string | null;
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt; radius: number;
  M: Pt; P: Pt; H: Pt; Q: Pt; N: Pt; S: Pt; G: Pt; K: Pt; R: Pt;
  footA: Pt; footB: Pt; footA2: Pt; footB2: Pt; footD: Pt;
  triABC: Pt[]; triABD: Pt[]; medial: Pt[];
  CH: Pt; DK: Pt; HK: Pt; CD: Pt; OM: Pt;
};
type Core = {
  VIEW: { width: number; height: number };
  START: { A: Pt; B: Pt; C: Pt; D: Pt; centre: Pt; radius: number };
  NAMES: string[]; OPTION_KEYS: string[];
  start(options?: Partial<State>): State;
  compute(state: State): Geometry;
  describe(state: State, g?: Geometry): string;
  result(state: State): string | null;
  dist(a: Pt, b: Pt): number;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
};

const core = (): Core =>
  cores["orthocenters-in-two-triangles"].OrthocentersInTwoTrianglesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : v);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(2)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const ZERO: Pt = { x: 0, y: 0 };
const len = (C: Core, v: Pt): number => C.dist(v, ZERO);
const twice = (v: Pt): Pt => ({ x: 2 * v.x, y: 2 * v.y });

/* Absolute vectors A + B + C - 2 O and A + B + D - 2 O, from the proof. */
const cornerSum = (a: Pt, b: Pt, c: Pt, o: Pt): Pt => ({
  x: a.x + b.x + c.x - 2 * o.x,
  y: a.y + b.y + c.y - 2 * o.y,
});

/** A board point, accepted as [x, y] or { x, y } with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isPlain(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** An optional saved point that may be null; malformed values are ignored. */
function maybePoint(raw: unknown): Pt | null {
  if (isPlain(raw) && Number.isFinite(Number(raw.x)) && Number.isFinite(Number(raw.y))) {
    return { x: Number(raw.x), y: Number(raw.y) };
  }
  if (Array.isArray(raw) && raw.length === 2 &&
      Number.isFinite(Number(raw[0])) && Number.isFinite(Number(raw[1]))) {
    return { x: Number(raw[0]), y: Number(raw[1]) };
  }
  return null;
}

const readRadius = (raw: unknown, label: string, fallback: number): number => {
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`"${label}" must be a positive finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
};
const boolOr = (raw: unknown, fallback: boolean): boolean =>
  typeof raw === "boolean" ? raw : fallback;

/** The opening picture moved onto the caller's four handles and circle. */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error("arguments must be an object of A, B, C, D and optional O, radius");
  }
  const home = C.start({});
  const centre = readPoint(args.O ?? args.centre, "O", home.centre);
  return C.start({
    A: readPoint(args.A, "A", home.A),
    B: readPoint(args.B, "B", home.B),
    C: readPoint(args.C, "C", home.C),
    D: readPoint(args.D, "D", home.D),
    centre,
    radius: readRadius(args.radius, "radius", home.radius),
    onePoint: false, // both apexes are needed for these two identities
  });
}

/* The four corners and circumcircle of the live fixture, rounded for the tutor. */
const FIXTURE = {
  A: { x: 162.9646, y: 289.7772 },
  B: { x: 352, y: 240 },
  C: { x: 120, y: 90 },
  D: { x: 232.5745, y: 32.0201 },
  O: { x: 232.5745, y: 170.2981 },
  radius: 138.278,
};
const FIXTURE_ARGS = JSON.stringify(FIXTURE);

export function actions(): GameActions {
  return {
    orthocenter_segment: {
      describe:
        "Take two triangles ABC and ABD on a common circle about O and let H and K be their orthocenters. The core constructs both orthocenters and reports the vectors HK and CD, their lengths, their cross product (zero when parallel) and dot product (positive when pointing the same way), together with the vector identity H = A + B + C - 2O and K = A + B + D - 2O that proves HK = CD. Pass A, B, C, D as [x, y] or { x, y } on the 480 x 360 board and optionally O (the circumcenter) and radius; omitted points keep the opening picture. The example uses the two apexes saved by the live fixture; an ill-posed configuration is reported as invalid.",
      args: FIXTURE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const g = C.compute(s);
        if (!g.valid) {
          return {
            valid: false, reason: g.reason,
            note: "The core cannot construct the orthocenters here (" + g.reason +
              "): move the corners apart and off a degenerate base, then try again.",
          };
        }
        const lenHK = len(C, g.HK), lenCD = len(C, g.CD);
        const crossHKCD = C.cross(g.HK, g.CD);
        const dotHKCD = C.dot(g.HK, g.CD);
        const hkCdGap = C.dist(g.HK, g.CD);
        const hFromCorners = C.dist(g.H, cornerSum(g.A, g.B, g.C, g.O));
        const kFromCorners = C.dist(g.K, cornerSum(g.A, g.B, g.D, g.O));
        const scale = Math.max(1, lenHK * lenCD);
        const TOL = 1e-6;
        return {
          valid: true,
          board: C.VIEW,
          mode: "two apexes on one circle (onePoint = false)",
          points: {
            A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
            O: pt(g.O), M: pt(g.M), H: pt(g.H), K: pt(g.K),
          },
          vectors: {
            HK: pt(g.HK), CD: pt(g.CD), CH: pt(g.CH), DK: pt(g.DK), OM: pt(g.OM),
          },
          lengths: { HK: r6(lenHK), CD: r6(lenCD) },
          crossHKCD: sig(crossHKCD),
          dotHKCD: r6(dotHKCD),
          checks: {
            equalVectors: hkCdGap <= TOL * Math.max(1, lenHK),
            equalLength: Math.abs(lenHK - lenCD) <= TOL * Math.max(1, lenHK),
            parallel: Math.abs(crossHKCD) <= TOL * scale,
            sameDirection: dotHKCD > 0,
            hIsSumOfCorners: hFromCorners <= TOL * Math.max(1, lenHK),
            kIsSumOfCorners: kFromCorners <= TOL * Math.max(1, lenHK),
          },
          residuals: {
            hkMinusCd: sig(hkCdGap),
            hMinusCornerSum: sig(hFromCorners),
            kMinusCornerSum: sig(kFromCorners),
          },
          tolerance: TOL,
          status: C.describe(s, g),
          note:
            "With O as origin the orthocenter of an inscribed triangle is the sum of its three " +
            "corners, so H = A + B + C and K = A + B + D and H -> K = D - C = C -> D: the segment " +
            "joining the orthocenters is equal and parallel to the segment joining the apexes. " +
            "This illustration has no win or loss.",
        };
      },
    },

    ch_dk_twice_om: {
      describe:
        "Measure the homothety identity in the same two-triangle picture: the vector from C to its orthocenter H and the vector from D to its orthocenter K are equal and each is twice the vector OM from the circumcenter to the midpoint M of base AB. The core reports CH, DK and OM as vectors and lengths with the residuals of CH = DK = 2 OM, plus the midpoint Q of CH for which CQ = QH = OM and OQ = MH. Pass A, B, C, D as [x, y] or { x, y } on the 480 x 360 board and optionally O and radius; omitted points keep the opening picture. The example uses the live fixture; an ill-posed configuration is reported as invalid.",
      args: FIXTURE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const g = C.compute(s);
        if (!g.valid) {
          return {
            valid: false, reason: g.reason,
            note: "The core cannot construct the homothety here (" + g.reason +
              "): move the corners apart and off a degenerate base, then try again.",
          };
        }
        const tw = twice(g.OM);
        const chDkGap = C.dist(g.CH, g.DK);
        const ch2omGap = C.dist(g.CH, tw);
        const dk2omGap = C.dist(g.DK, tw);
        const Q = g.Q;
        const cq = C.dist(g.C, Q), qh = C.dist(Q, g.H);
        const oq = C.dist(g.O, Q), mh = C.dist(g.M, g.H);
        const TOL = 1e-6;
        const scale = Math.max(1, len(C, g.CH), 2 * len(C, g.OM));
        return {
          valid: true,
          board: C.VIEW,
          mode: "two apexes on one circle (onePoint = false)",
          points: {
            A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
            O: pt(g.O), M: pt(g.M), H: pt(g.H), K: pt(g.K), Q: pt(Q),
          },
          vectors: { CH: pt(g.CH), DK: pt(g.DK), OM: pt(g.OM), twiceOM: pt(tw) },
          lengths: {
            CH: r6(len(C, g.CH)), DK: r6(len(C, g.DK)),
            OM: r6(len(C, g.OM)), twiceOM: r6(2 * len(C, g.OM)),
          },
          midpointOfCH: {
            CQ: r6(cq), QH: r6(qh), OQ: r6(oq), MH: r6(mh),
            cqEqualsQh: Math.abs(cq - qh) <= TOL * Math.max(1, cq),
            oqEqualsMh: Math.abs(oq - mh) <= TOL * Math.max(1, oq),
          },
          checks: {
            chEqualsDk: chDkGap <= TOL * scale,
            chEqualsTwiceOm: ch2omGap <= TOL * scale,
            dkEqualsTwiceOm: dk2omGap <= TOL * scale,
            lengthsMatchDoubling: Math.abs(len(C, g.CH) - 2 * len(C, g.OM)) <= TOL * scale,
          },
          residuals: {
            chMinusDk: sig(chDkGap),
            chMinusTwiceOm: sig(ch2omGap),
            dkMinusTwiceOm: sig(dk2omGap),
          },
          tolerance: TOL,
          status: C.describe(s, g),
          note:
            "CH = A + B (vectors from O) = 2 OM because M is the midpoint of AB, and the same " +
            "vector sends D to K, so CH and DK are equal and both twice OM. Q is the midpoint of " +
            "CH, hence CQ = QH = OM and OQ = MH. This illustration has no win or loss.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Orthocenters in Two Triangles state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Orthocenters in Two Triangles position must be an object");
  }
  const C = core();
  const home = C.start({});
  const opts = isPlain(state.options) ? state.options : {};
  const centre = readPoint(state.O ?? state.centre, "saved O", home.centre);
  const s = C.start({
    A: readPoint(state.A, "saved A", home.A),
    B: readPoint(state.B, "saved B", home.B),
    C: readPoint(state.C, "saved C", home.C),
    D: readPoint(state.D, "saved D", home.D),
    centre,
    radius: readRadius(state.radius, "saved radius", home.radius),
    onePoint: boolOr(opts.onePoint, home.onePoint),
    showNames: boolOr(opts.showNames, home.showNames),
    showStatement: boolOr(opts.showStatement, home.showStatement),
    showPremise: boolOr(opts.showPremise, home.showPremise),
    showHint: boolOr(opts.showHint, home.showHint),
  });
  const g = C.compute(s);

  /* The page saved its own H, K and M; compare them with the core's rebuild. */
  const savedH = maybePoint(state.H), savedK = maybePoint(state.K), savedM = maybePoint(state.M);
  const drift = !g.valid ? null : {
    H: savedH ? C.dist(savedH, g.H) : null,
    K: savedK ? C.dist(savedK, g.K) : null,
    M: savedM ? C.dist(savedM, g.M) : null,
  };
  const lenHK = g.valid ? len(C, g.HK) : NaN;
  const hkCdGap = g.valid ? C.dist(g.HK, g.CD) : NaN;
  const chDkGap = g.valid ? C.dist(g.CH, g.DK) : NaN;
  const ch2omGap = g.valid ? C.dist(g.CH, twice(g.OM)) : NaN;

  return {
    ...state,
    stateVersion,
    saved: { ...state },
    board: C.VIEW,
    points: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
      O: pt(s.centre), M: pt(g.valid ? g.M : null),
      H: pt(g.valid ? g.H : null), K: pt(g.valid ? g.K : null),
    },
    options: {
      onePoint: s.onePoint, showNames: s.showNames, showStatement: s.showStatement,
      showPremise: s.showPremise, showHint: s.showHint,
    },
    valid: g.valid,
    reason: g.reason,
    geometry: !g.valid ? null : {
      H: pt(g.H), K: pt(g.K), M: pt(g.M), Q: pt(g.Q),
      HK: pt(g.HK), CD: pt(g.CD), CH: pt(g.CH), DK: pt(g.DK), OM: pt(g.OM),
      lengths: {
        HK: r6(lenHK), CD: r6(len(C, g.CD)),
        CH: r6(len(C, g.CH)), DK: r6(len(C, g.DK)),
        OM: r6(len(C, g.OM)), twiceOM: r6(2 * len(C, g.OM)),
      },
    },
    residuals: !g.valid ? null : {
      hkMinusCd: sig(hkCdGap),
      chMinusDk: sig(chDkGap),
      chMinusTwiceOm: sig(ch2omGap),
      hkParallel: Math.abs(C.cross(g.HK, g.CD)) <= 1e-6 * Math.max(1, lenHK * len(C, g.CD)),
    },
    savedOrthocenterDrift: drift,
    status: C.describe(s, g),
    result: C.result(s),
    note:
      "Track.state saved the four draggable corners A, B, C, D, the circumcenter O and radius, " +
      "the orthocenters H and K, the base midpoint M and the five display switches. The core " +
      "rebuilds both orthocenters from the saved corners and checks HK = CD and CH = DK = 2 OM, " +
      "reporting how far its H, K and M sit from the saved ones. This is an illustration with no " +
      "win or loss; the tracker records exploration.",
  };
}

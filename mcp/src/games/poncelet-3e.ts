/*
 * run_game_logic actions and saved-position reader for Poncelet 3E.
 *
 * The real core is poncelet-3e/poncelet-3e-core.js, copied into
 * src/generated/cores/ at build time. A circle O(R) holds a triangle ABC whose
 * sides touch a second circle I(r) placed at distance d from O. The page's
 * equation 1/(d-R) - 1/(d+R) = 1/r is the same as d² = R² + 2Rr, and the core
 * builds r = |(d²-R²)/(2R)|. As A moves round O(R), the extouch triangle KLM
 * changes but its circumcentre I, centroid G, orthocentre H and nine-point
 * centre stay fixed. Every number below is measured by that core; see
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Flags = { names: boolean; altitudes: boolean; medians: boolean };
type State = {
  d: number; angle: number; flags: Flags;
  A: Pt; r: number; small: Circle; big: Circle;
  touches: Pt[] | null; noDraw: boolean; tiny: boolean;
  B: Pt; C: Pt; K: Pt; L: Pt; M: Pt;
  G: Pt; H: Pt | null;
  Hk: Pt; Hl: Pt; Hm: Pt; Mk: Pt; Ml: Pt; Mm: Pt;
  moves: number; explored: boolean;
};
type Residuals = {
  touchError: number; sideError: number; eulerError: number;
  collinearity: number; ninePoint: Pt; circumradius: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; O: Pt; R: number;
  D_MIN: number; D_START: number; D_BAR_MAX: number; D_MAX: number;
  ANGLE_START: number; FLAGS: string[];
  start(options?: Json): State;
  rebuild(input: Json, old?: State | null): State;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  residuals(state: State): Residuals;
  pageFormula(d: number, r: number): number;
  clampDistance(v: number): number;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
};

const core = (): Core => cores["poncelet-3e"].Poncelet3ECore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circle = (c: Circle | null | undefined): { x: number; y: number; r: number } | null =>
  c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r)
    ? { x: r6(c.x), y: r6(c.y), r: r6(c.r) }
    : null;
const gap = (C: Core, a: Pt | null, b: Pt | null): number | null =>
  a && b && pt(a) && pt(b) ? sig(C.dist(a, b)) : null;
const degrees = (a: number): number => r6((a * 180) / Math.PI);

const TOL = 1e-6;

function asPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function asCircle(v: unknown, label: string): Circle {
  const p = asPoint(v, label);
  const r = isPlain(v) ? Number(v.r) : NaN;
  if (!Number.isFinite(r)) throw new Error(`${label} needs a finite radius r`);
  return { ...p, r };
}

function pointArg(args: Json, key: string, fallback: Pt | null): Pt | null {
  const v = args[key];
  return v === undefined || v === null ? (fallback ? { ...fallback } : null) : asPoint(v, `"${key}"`);
}

function circleArg(args: Json, key: string, fallback: Circle): Circle {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : asCircle(v, `"${key}"`);
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a whole number from ${min} to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function flagsArg(args: Json): Flags {
  const v = args.flags;
  if (v !== undefined && v !== null && !isPlain(v)) {
    throw new Error(`argument "flags" must be an object, got ${JSON.stringify(v)}`);
  }
  const f = isPlain(v) ? v : {};
  const out = { names: false, altitudes: false, medians: false };
  for (const name of Object.keys(out) as (keyof Flags)[]) {
    const x = f[name];
    if (x !== undefined && x !== null && typeof x !== "boolean") {
      throw new Error(`argument "flags.${name}" must be true or false`);
    }
    out[name] = x === true;
  }
  return out;
}

/** A real core state from the three inputs the page actually controls. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a plain object");
  return C.start({
    d: numArg(args, "d", C.D_START),
    angle: numArg(args, "angle", C.ANGLE_START),
    flags: flagsArg(args),
  });
}

/** The core's residuals need a finite orthocentre; at some angles H is null. */
function measure(C: Core, s: State): Residuals | null {
  return s.H && Number.isFinite(s.H.x) && Number.isFinite(s.H.y) ? C.residuals(s) : null;
}

function sweep(C: Core, d: number, angle: number, flags: Flags, steps: number): State[] {
  const drawn: State[] = [];
  for (let i = 0; i < steps; i++) {
    // start() rebuilds from scratch: a skipped tangent computation must not
    // inherit the previous triangle, the way the applet's screen does.
    const s = C.start({ d, angle: angle + (2 * Math.PI * i) / steps, flags });
    if (!s.tiny && !s.noDraw && measure(C, s)) drawn.push(s);
  }
  return drawn;
}

/** Everything the actions and position() say about one core figure. */
function reading(C: Core, s: State) {
  const res = measure(C, s);
  const I = s.small;
  const R2 = C.R * C.R;
  const eulerSum = R2 + 2 * C.R * s.r;
  const ninePointFromEuler = res && s.H ? C.midpoint(I, s.H) : null;
  const tolerance = TOL;
  return {
    drawn: !s.tiny && !s.noDraw,
    tiny: s.tiny,
    noDraw: s.noDraw,
    circles: { circumcircle: circle(s.big), excircle: circle(I) },
    radius: r6(s.r),
    pageFormulaResidual: sig(C.pageFormula(s.d, s.r)),
    eulerRelation: {
      R: C.R,
      dSquared: r6(s.d * s.d),
      R2plus2Rr: r6(eulerSum),
      holds: Math.abs(s.d * s.d - eulerSum) < tolerance,
    },
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    extouch: { K: pt(s.K), L: pt(s.L), M: pt(s.M) },
    tangentPoints: s.touches
      ? { fromA: pt(s.touches[0]), other: pt(s.touches[1]) }
      : null,
    centres: {
      I: pt(I),
      circumcentreOfKLM: pt(I),
      G: pt(s.G),
      H: pt(s.H),
      ninePoint: res ? pt(res.ninePoint) : null,
    },
    residuals: res ? {
      touchError: sig(res.touchError),
      sideError: sig(res.sideError),
      eulerError: sig(res.eulerError),
      collinearity: sig(res.collinearity),
    } : null,
    checks: res ? {
      measurable: true,
      feetOnExcircle: res.touchError < tolerance,
      sidesTangent: res.sideError < tolerance,
      eulerLine: res.eulerError < tolerance && res.collinearity < tolerance,
      ninePointMidpoint: gap(C, ninePointFromEuler, res.ninePoint) !== null
        && (gap(C, ninePointFromEuler, res.ninePoint) as number) < tolerance,
    } : {
      measurable: false,
      feetOnExcircle: false, sidesTangent: false, eulerLine: false, ninePointMidpoint: false,
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    tolerance,
  };
}

const CIRCLE_NOTE =
  "The page's 1/(d−R) − 1/(d+R) = 1/r adds to 2R/(d²−R²), so it is the Euler relation d² = R² + 2Rr for two circles with one triangle's sides tangent to the inner one. The core sets r = |(d²−R²)/(2R)|, so its radius is positive for every d but the signed page formula only holds when d > R, the genuine excircle case; the slider is clamped to 5…280 before r is built.";
const CONSTRUCTION_NOTE =
  "With A on O(R) and outside I(r), the two tangents from A to the excircle meet O(R) again at B and C; the perpendicular feet from I to BC, CA and AB are the extouch points K, L, M. The core's residuals measure how far those feet are from I(r) and how far each side is from tangency, and report the applet's own skips: for r ≤ 1 it draws nothing, and when A slips inside the excircle the tangent step is left undone.";
const CONTINUUM_NOTE =
  "This is Poncelet's porism in a small case: once d (hence r) satisfies the circle relation, one tangent triangle gives a whole family as A goes round O(R). B, C and the extouch points K, L, M move, but I is the circumcentre of KLM and G and H obey H = 3G − 2I, so I, G, H and the nine-point centre stay fixed point by point on the Euler line. Angles where the Java skips the tangent step or cannot place the orthocentre are left out of the count rather than guessed.";
const EULER_NOTE =
  "For triangle KLM, I is its circumcentre (all three extouch points lie on I(r)), G its centroid and H its orthocentre, so H = 3G − 2I and I, G, H lie on one Euler line; the nine-point centre is the midpoint of I and H. The core's residuals measure each of those identities, and the sweep shows how little these four points drift as A circles O(R) at each separation.";
const POSITION_NOTE =
  "Track.state saves the three inputs (d, the angle of A, and the display flags) together with the derived figure: A, B, C, the tangent points, extouch points K, L, M, centres G and H, the altitude and midpoint feet, the two circles, the move count and the explored flag. The core rebuilds the figure from d, angle and flags and re-measures the circle relation, the tangencies and the Euler-line identities; savedVsCore is the distance from each saved point to the rebuilt one.";

export function actions(): GameActions {
  return {
    circle_relation: {
      describe:
        "For a separation d between the centres of the big circle O(R), R = 112, and the excircle I(r), rebuild with the real core and check the page's equation 1/(d−R) − 1/(d+R) = 1/r against the core's r = |(d²−R²)/(2R)|; the residual is zero and d² = R² + 2Rr exactly when d > R. The slider clamps d into 5…280; below d = 113 the absolute value flips the page formula's sign and at d = 112 or less the radius is a pixel or less so nothing is drawn.",
      args: '{"d":200}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a plain object");
        const C = core();
        const requested = numArg(args, "d", C.D_START);
        const d = C.clampDistance(requested);
        const s = C.start({ d, angle: C.ANGLE_START, flags: flagsArg(args) });
        const signedRadius = (d * d - C.R * C.R) / (2 * C.R);
        return {
          ...reading(C, s),
          requestedD: r6(requested),
          separationD: d,
          expectedSignedRadius: r6(signedRadius),
          absoluteValueFlipsSign: signedRadius < 0,
          genuineExcircle: d > C.R,
          note: CIRCLE_NOTE,
        };
      },
    },

    excircle_construction: {
      describe:
        "Place the vertex A at an angle in radians on O(R) (y downward) for a centre separation d and read the real core's two tangents from A to I(r), their second meetings B and C with O(R), and the extouch feet K on BC, L on CA and M on AB. It checks that K, L, M lie on the excircle and that all three sides are tangent, and reports the applet's own skips when r ≤ 1 or A lies inside the excircle. Omit d or angle for the page's opening values; the three display flags only affect drawing.",
      args: '{"d":200,"angle":3.7000980142279785}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          inputs: {
            d: s.d,
            angle: r6(s.angle),
            angleDegrees: degrees(s.angle),
            flags: s.flags,
          },
          note: CONSTRUCTION_NOTE,
        };
      },
    },

    continuum_of_triangles: {
      describe:
        "With the two circles fixed by d (and hence r), sweep A around O(R) in equal angle steps and compare triangles with the real core: B, C and the extouch points K, L, M change while I, G, H and the nine-point centre stay put. The result counts distinct drawn triangles and skipped angles, reports the largest drift of each fixed point and the largest excircle and tangency residuals, and confirms H = 3G − 2I throughout. Steps must be a whole number from 3 to 72; angles where the Java draws no triangle or cannot place the orthocentre are skipped, not invented.",
      args: '{"d":200,"steps":12}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a plain object");
        const C = core();
        const d = numArg(args, "d", C.D_START);
        const angle = numArg(args, "angle", C.ANGLE_START);
        const flags = flagsArg(args);
        const steps = intArg(args, "steps", 12, 3, 72);
        const drawn = sweep(C, d, angle, flags, steps);
        if (!drawn.length) {
          throw new Error("no triangle can be drawn at this separation; choose d between 113 and 280");
        }
        const first = drawn[0];
        const last = drawn[drawn.length - 1];
        const resFirst = C.residuals(first);
        const ref = { I: first.small, G: first.G, H: first.H, ninePoint: resFirst.ninePoint };
        const maxDrift = { I: 0, G: 0, H: 0, ninePoint: 0 };
        let maxTouch = 0, maxSide = 0;
        const distinct = new Set<string>();
        for (const s of drawn) {
          const res = C.residuals(s);
          const points = { I: s.small, G: s.G, H: s.H, ninePoint: res.ninePoint };
          for (const k of Object.keys(maxDrift) as (keyof typeof maxDrift)[]) {
            const v = gap(C, points[k], ref[k]);
            if (v !== null) maxDrift[k] = Math.max(maxDrift[k], Math.abs(v));
          }
          maxTouch = Math.max(maxTouch, res.touchError);
          maxSide = Math.max(maxSide, res.sideError);
          distinct.add(`${JSON.stringify(pt(s.B))}|${JSON.stringify(pt(s.C))}`);
        }
        const drift = { I: sig(maxDrift.I), G: sig(maxDrift.G), H: sig(maxDrift.H), ninePoint: sig(maxDrift.ninePoint) };
        return {
          separationD: first.d,
          radius: r6(first.r),
          sweep: {
            steps,
            angleFromDeg: degrees(angle),
            angleToDeg: degrees(angle + (2 * Math.PI * (steps - 1)) / steps),
            drawn: drawn.length,
            skipped: steps - drawn.length,
          },
          firstTriangle: { A: pt(first.A), B: pt(first.B), C: pt(first.C) },
          lastTriangle: { A: pt(last.A), B: pt(last.B), C: pt(last.C) },
          distinctTriangles: distinct.size,
          movingExtouch: {
            K: gap(C, first.K, last.K),
            L: gap(C, first.L, last.L),
            M: gap(C, first.M, last.M),
          },
          fixedPoints: {
            I: pt(ref.I), G: pt(ref.G), H: pt(ref.H), ninePoint: pt(ref.ninePoint),
            maxDrift: drift,
            allFixed: Object.values(drift).every((v) => v !== null && v < TOL),
          },
          residuals: { maxTouchError: sig(maxTouch), maxSideError: sig(maxSide) },
          tolerance: TOL,
          note: CONTINUUM_NOTE,
        };
      },
    },

    fixed_euler_line: {
      describe:
        "For a list of centre separations d (one to eight values, clamped to 5…280), circle A round O(R) in 24 steps at each d with the real core and read I, G, H and the nine-point centre of triangle KLM. It reports each point's largest drift, the core's H = 3G − 2I and I-G-H collinearity residuals, and whether the nine-point centre is the midpoint of I and H, so the Euler line is fixed point by point even though the triangle moves. Defaults to d = 150, 200 and 250; angles without a drawable triangle or a finite orthocentre are skipped, and a separation with none is reported rather than assumed.",
      args: '{"dValues":[150,200,250]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a plain object");
        const C = core();
        const v = args.dValues;
        const values = v === undefined || v === null
          ? [150, 200, 250]
          : Array.isArray(v) ? v : (() => { throw new Error('argument "dValues" must be an array of numbers'); })();
        if (values.length < 1 || values.length > 8) {
          throw new Error('argument "dValues" must hold 1 to 8 separations');
        }
        const separations = values.map((x, i) => {
          const n = Number(x);
          if (!Number.isFinite(n)) throw new Error(`dValues[${i}] is not a number`);
          return C.clampDistance(n);
        });
        const steps = 24;
        const rows = separations.map((d) => {
          const drawn = sweep(C, d, C.ANGLE_START, { names: false, altitudes: false, medians: false }, steps);
          if (!drawn.length) {
            return { d, radius: r6(C.start({ d }).r), drawn: 0, skipped: steps, fixed: null };
          }
          const first = drawn[0];
          const resFirst = C.residuals(first);
          const ref = { I: first.small, G: first.G, H: first.H, ninePoint: resFirst.ninePoint };
          const maxDrift = { I: 0, G: 0, H: 0, ninePoint: 0 };
          let euler = 0, collinear = 0, ninePointError = 0;
          for (const s of drawn) {
            const res = C.residuals(s);
            const points = { I: s.small, G: s.G, H: s.H, ninePoint: res.ninePoint };
            for (const k of Object.keys(maxDrift) as (keyof typeof maxDrift)[]) {
              const dv = gap(C, points[k], ref[k]);
              if (dv !== null) maxDrift[k] = Math.max(maxDrift[k], Math.abs(dv));
            }
            euler = Math.max(euler, res.eulerError);
            collinear = Math.max(collinear, res.collinearity);
            const midpoint = s.H ? C.midpoint(s.small, s.H) : null;
            const ne = gap(C, midpoint, res.ninePoint);
            if (ne !== null) ninePointError = Math.max(ninePointError, Math.abs(ne));
          }
          const drift = { I: sig(maxDrift.I), G: sig(maxDrift.G), H: sig(maxDrift.H), ninePoint: sig(maxDrift.ninePoint) };
          return {
            d,
            radius: r6(first.r),
            drawn: drawn.length,
            skipped: steps - drawn.length,
            centres: {
              I: pt(ref.I), G: pt(ref.G), H: pt(ref.H), ninePoint: pt(ref.ninePoint),
            },
            maxDrift: drift,
            eulerError: sig(euler),
            collinearity: sig(collinear),
            ninePointError: sig(ninePointError),
            checks: {
              allFixed: Object.values(drift).every((x) => x !== null && x < TOL),
              eulerHolds: euler < TOL,
              collinear: collinear < TOL,
              ninePointMidpoint: ninePointError < TOL,
            },
          };
        });
        return {
          stepsPerSeparation: steps,
          rows,
          allHold: rows.every((r) => r.fixed === null || Object.values(r.checks).every(Boolean)),
          tolerance: TOL,
          note: EULER_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poncelet 3E state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("state must be a plain object");
  const C = core();
  const d = numArg(state, "d", C.D_START);
  const angle = numArg(state, "angle", C.ANGLE_START);
  const flags = flagsArg(state);
  const s = C.start({ d, angle, flags });
  s.moves = Math.trunc(numArg(state, "moves", 0));
  s.explored = state.explored === true;

  const saved = {
    d, angle, flags,
    r: numArg(state, "r", s.r),
    A: pointArg(state, "A", s.A) as Pt,
    B: pointArg(state, "B", s.B) as Pt,
    C: pointArg(state, "C", s.C) as Pt,
    K: pointArg(state, "K", s.K) as Pt,
    L: pointArg(state, "L", s.L) as Pt,
    M: pointArg(state, "M", s.M) as Pt,
    G: pointArg(state, "G", s.G) as Pt,
    H: pointArg(state, "H", s.H),
    small: circleArg(state, "small", s.small),
    big: circleArg(state, "big", s.big),
    touches: state.touches === undefined || state.touches === null
      ? s.touches
      : Array.isArray(state.touches)
        ? state.touches.map((p, i) => asPoint(p, `"touches[${i}]"`))
        : (() => { throw new Error('field "touches" must be an array of points'); })(),
    noDraw: state.noDraw === true,
    tiny: state.tiny === true,
  };
  const readingNow = reading(C, s);
  return {
    stateVersion,
    // Fields the page saved with Track.state.
    d: r6(saved.d),
    angle: r6(saved.angle),
    angleDegrees: degrees(saved.angle),
    flags: saved.flags,
    r: r6(saved.r),
    A: pt(saved.A), B: pt(saved.B), C: pt(saved.C),
    K: pt(saved.K), L: pt(saved.L), M: pt(saved.M),
    G: pt(saved.G), H: pt(saved.H),
    I: circle(saved.small),
    big: circle(saved.big),
    touches: saved.touches ? saved.touches.map((p) => pt(p)) : null,
    Hk: pt(pointArg(state, "Hk", s.Hk)),
    Hl: pt(pointArg(state, "Hl", s.Hl)),
    Hm: pt(pointArg(state, "Hm", s.Hm)),
    Mk: pt(pointArg(state, "Mk", s.Mk)),
    Ml: pt(pointArg(state, "Ml", s.Ml)),
    Mm: pt(pointArg(state, "Mm", s.Mm)),
    noDraw: saved.noDraw,
    tiny: saved.tiny,
    moves: s.moves,
    explored: s.explored,
    // What the same core says about that position.
    reading: {
      ...readingNow,
      savedVsCore: {
        A: gap(C, saved.A, s.A), B: gap(C, saved.B, s.B), C: gap(C, saved.C, s.C),
        K: gap(C, saved.K, s.K), L: gap(C, saved.L, s.L), M: gap(C, saved.M, s.M),
        G: gap(C, saved.G, s.G), H: gap(C, saved.H, s.H),
        excircleRadius: sig(saved.r - s.r),
      },
      note: POSITION_NOTE,
    },
  };
}

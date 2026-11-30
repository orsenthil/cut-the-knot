/*
 * run_game_logic actions and saved-position reader for Rhombus in a Cyclic
 * Quadrilateral.
 *
 * The real core is rhombus-in-cyclic-quadri/rhombus-in-cyclic-quadri-core.js,
 * copied into src/generated/cores/ at build time. A, B, C and D glide on one
 * circle. P = AB ∩ CD and Q = AD ∩ BC. The applet's GeoSDoub.FindAngleBisector
 * takes the bisector at Q between QA and QB to meet AB at E, and the one at P
 * between PB and PC to meet BC at F; QE meets CD at G and PF meets AD at H.
 * With the true inner bisectors EFGH is always a rhombus: EP = GP, FQ = HQ,
 * FP ⟂ EG, EQ ⟂ FH and S is the common midpoint of EG and FH. The applet
 * instead picks the rotation direction from a shoelace sign, so in some drags
 * one bisector is the outer one and the four lengths differ. Every number
 * below is measured by the real core (or by the inner bisectors rebuilt from
 * its own primitives), never taken from the page's prose. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C" | "D";
type State = {
  center: Pt; A: Pt; B: Pt; C: Pt; D: Pt;
  showNames: boolean; showRhombus: boolean; moves: number; explored: boolean;
};
type Geom = {
  P: Pt | null; Q: Pt | null; E: Pt | null; F: Pt | null; G: Pt | null; H: Pt | null; S: Pt | null;
  insideQ: boolean; insideP: boolean; rhombus: boolean;
  sides: number[]; sideSpread: number;
  EP: number; GP: number; FQ: number; HQ: number;
  perpFP: number; perpEQ: number; midEG: number; midFH: number;
  bad: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_CENTER: Pt; BASE_RADIUS: number;
  ANGLES: Record<string, number>; HANDLES: string[]; NAMES: string[];
  PARALLEL_EPS: number; RHOMBUS_EPS: number;
  finite(p: Pt | null | undefined): boolean;
  dist(a: Pt, b: Pt): number;
  pointOnCircle(c: Pt, r: number, a: number): Pt;
  angleOf(p: Pt, c: Pt): number;
  cross(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  computeAngle(a: Pt, b: Pt, c: Pt): number;
  findOrientation(a: Pt, b: Pt, c: Pt): number;
  rotate(a: Pt, b: Pt, t: number, i: number): Pt;
  findAngleBisector(a: Pt, b: Pt, c: Pt): Pt;
  insideAngle(v: Pt, p: Pt, q: Pt, point: Pt): boolean;
  geometry(s: State): Geom;
  projectOnCircle(p: Pt, center: Pt, radius: number): Pt | null;
  initialPoints(center: Pt, angles?: Json): Record<string, Pt>;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { RhombusInCyclicQuadriCore: Core }>)["rhombus-in-cyclic-quadri"]
    .RhombusInCyclicQuadriCore;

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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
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

/** A point as { x, y } or [x, y], with finite coordinates; null if omitted. */
function pointArg(args: Json, key: string): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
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

/** Four corner angles in degrees; the opening angles are the default. */
function anglesArg(C: Core, args: Json): number[] {
  const v = args.anglesDeg;
  if (v === undefined || v === null) {
    return C.HANDLES.map((n) => C.ANGLES[n] * 180 / Math.PI);
  }
  if (!Array.isArray(v) || v.length !== 4) {
    throw new Error('argument "anglesDeg" must be an array of four angles in degrees');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`anglesDeg[${i}] is not a finite number`);
    return n;
  });
}

/** A real core state: angles (or explicit saved corners), centre and switches. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, angles and switches");
  const base = C.start();
  const center = pointArg(args, "center") ?? base.center;
  const degrees = anglesArg(C, args);
  let s = C.start({
    center,
    angles: Object.fromEntries(C.HANDLES.map((name, i) => [name, degrees[i] * Math.PI / 180])),
  });
  for (const name of C.HANDLES) {
    const p = pointArg(args, name);
    if (p) s = { ...s, [name]: p };
  }
  s.showNames = boolArg(args, "showNames", base.showNames);
  s.showRhombus = boolArg(args, "showRhombus", base.showRhombus);
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = boolArg(args, "explored", false);
  return s;
}

const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const len = (a: Pt): number => Math.hypot(a.x, a.y);
const dot = (a: Pt, b: Pt): number => a.x * b.x + a.y * b.y;

/** The bisector a proof uses: the sum of the two unit rays from the vertex. */
function innerBisector(C: Core, v: Pt, p: Pt, q: Pt): Pt {
  const u = C.sub(p, v), w = C.sub(q, v);
  const dir = add(mul(u, 1 / len(u)), mul(w, 1 / len(w)));
  return C.intersect(v, add(v, dir), p, q);
}

/**
 * The page's construction with the true inner bisectors, laid out exactly as
 * the core lays out its own (so the two can be compared field by field).
 */
function innerGeometry(C: Core, s: State): Geom | null {
  const P = C.intersect(s.A, s.B, s.C, s.D);
  const Q = C.intersect(s.A, s.D, s.C, s.B);
  if (!C.finite(P) || !C.finite(Q)) return null;
  const E = innerBisector(C, Q, s.A, s.B);
  const F = innerBisector(C, P, s.B, s.C);
  if (!C.finite(E) || !C.finite(F)) return null;
  const G = C.intersect(s.C, s.D, E, Q);
  const H = C.intersect(s.A, s.D, P, F);
  const S = C.intersect(P, F, Q, E);
  if (![G, H, S].every(C.finite)) return null;
  const sides = [C.dist(E, F), C.dist(F, G), C.dist(G, H), C.dist(H, E)];
  const lo = Math.min(...sides), hi = Math.max(...sides);
  const spread = lo > 0 ? hi / lo - 1 : NaN;
  return {
    P, Q, E, F, G, H, S,
    insideQ: true, insideP: true,
    rhombus: Number.isFinite(spread) && spread < C.RHOMBUS_EPS,
    sides, sideSpread: spread,
    EP: C.dist(E, P), GP: C.dist(G, P), FQ: C.dist(F, Q), HQ: C.dist(H, Q),
    perpFP: dot(C.sub(F, P), C.sub(G, E)),
    perpEQ: dot(C.sub(E, Q), C.sub(H, F)),
    midEG: Math.max(Math.abs((E.x + G.x) / 2 - S.x), Math.abs((E.y + G.y) / 2 - S.y)),
    midFH: Math.max(Math.abs((F.x + H.x) / 2 - S.x), Math.abs((F.y + H.y) / 2 - S.y)),
    bad: false,
  };
}

const geomView = (g: Geom | null) => g ? {
  P: pt(g.P), Q: pt(g.Q), E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H), S: pt(g.S),
  insideQ: g.insideQ, insideP: g.insideP, rhombus: g.rhombus,
  sides: g.sides.map(r6), sideSpread: sig(g.sideSpread),
  EP: r6(g.EP), GP: r6(g.GP), FQ: r6(g.FQ), HQ: r6(g.HQ),
  perpFP: sig(g.perpFP), perpEQ: sig(g.perpEQ), midEG: sig(g.midEG), midFH: sig(g.midFH),
} : null;

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const inner = innerGeometry(C, s);
  const bad = C.computeAngle(s.A, s.B, s.D);                 // ∠BAD, at A
  const dcq = g.Q ? C.computeAngle(s.C, s.D, g.Q) : NaN;      // ∠DCQ, at C
  const relation = Number.isFinite(bad) && Number.isFinite(dcq)
    ? (Math.abs(bad - dcq) < 1e-8 ? "equal"
      : Math.abs(bad + dcq - Math.PI) < 1e-8 ? "supplementary" : "other")
    : null;
  const aeq = inner ? C.computeAngle(inner.E!, s.A, inner.Q!) * 180 / Math.PI : null;
  const cgq = inner ? C.computeAngle(inner.G!, s.C, inner.Q!) * 180 / Math.PI : null;
  const thirdDiff = aeq !== null && cgq !== null ? Math.abs(aeq - cgq) : null;
  const radii = C.HANDLES.map((n) => C.dist(s[n as Corner], s.center));
  const maxRadiusDeviation = Math.max(...radii.map((r) => Math.abs(r - C.BASE_RADIUS)));
  // Opposite angles of the convex cyclic quadrilateral, with the cosine rule.
  const badAngle = C.computeAngle(s.A, s.B, s.D), bcdAngle = C.computeAngle(s.C, s.B, s.D);
  const abcAngle = C.computeAngle(s.B, s.A, s.C), adcAngle = C.computeAngle(s.D, s.A, s.C);
  const acResidual = Math.abs(badAngle + bcdAngle - Math.PI);
  const bdResidual = Math.abs(abcAngle + adcAngle - Math.PI);
  const perpTol = 1e-6;
  const midTol = 1e-6;
  return {
    picture: {
      width: C.WIDTH, height: C.HEIGHT,
      center: pt(s.center), radius: r6(C.BASE_RADIUS),
      corners: Object.fromEntries(C.HANDLES.map((n) => [n, pt(s[n as Corner])])),
      anglesDeg: Object.fromEntries(C.HANDLES.map((n) => [n, r6(C.angleOf(s[n as Corner], s.center) * 180 / Math.PI)])),
    },
    crossings: { P: pt(g.P), Q: pt(g.Q) },
    cuts: { E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H), S: pt(g.S) },
    applet: geomView(g),
    inner: geomView(inner),
    isoscelesEG: inner ? {
      EP: r6(inner.EP), GP: r6(inner.GP),
      relativeError: sig(Math.abs(inner.EP - inner.GP) / Math.max(1, inner.EP)),
      holds: Math.abs(inner.EP - inner.GP) < 1e-6 * Math.max(1, inner.EP),
    } : null,
    isoscelesFH: inner ? {
      FQ: r6(inner.FQ), HQ: r6(inner.HQ),
      relativeError: sig(Math.abs(inner.FQ - inner.HQ) / Math.max(1, inner.FQ)),
      holds: Math.abs(inner.FQ - inner.HQ) < 1e-6 * Math.max(1, inner.FQ),
    } : null,
    perpendicular: inner ? {
      dotFPwithEG: sig(inner.perpFP), dotEQwithFH: sig(inner.perpEQ),
      tolerance: perpTol,
      holds: Math.abs(inner.perpFP) < perpTol && Math.abs(inner.perpEQ) < perpTol,
    } : null,
    midpoints: inner ? {
      gapEG: sig(inner.midEG), gapFH: sig(inner.midFH),
      tolerance: midTol,
      holds: inner.midEG < midTol && inner.midFH < midTol,
    } : null,
    angles: {
      BAD: r6(bad * 180 / Math.PI), DCQ: r6(dcq * 180 / Math.PI),
      relation, badPlusDcqMinusPi: sig(bad + dcq - Math.PI),
      AEQ: aeq === null ? null : r6(aeq), CGQ: cgq === null ? null : r6(cgq),
      thirdAngleDiff: thirdDiff === null ? null : r6(thirdDiff),
      thirdAnglesMatch: thirdDiff === null ? null : thirdDiff < 1e-5,
    },
    cyclic: {
      cornerRadii: radii.map(r6), radius: r6(C.BASE_RADIUS),
      maxRadiusDeviation: sig(maxRadiusDeviation), onCircle: maxRadiusDeviation < 1e-6,
      BADPlusBCDMinusPi: sig(badAngle + bcdAngle - Math.PI),
      ABCPlusADCMinusPi: sig(abcAngle + adcAngle - Math.PI),
      oppositeAnglesSupplementary: acResidual < 1e-6 && bdResidual < 1e-6,
    },
    valid: !g.bad && !!inner,
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

const ALWAYS_NOTE =
  "The page says EFGH is always a rhombus. That is false for the applet as written: GeoSDoub.FindOrientation picks the direction of the half-angle rotation from the sign of a shoelace sum, and in some drags QE or PF leaves its angle, so the four lengths differ. The true inner bisectors (the sum of the two unit rays) do give a rhombus in every workable picture. This port adds a Reset button and a dot that turns all four corners, for touch and keyboard players; the applet's about box still calls itself 'Cyclic quadrilateral and incircles' although it draws no incircles.";
const QUIRK_NOTE =
  "The real core matches the applet's bytecode, including its occasional outer bisector. Rebuilding the same cuts from the inner bisectors repairs the rhombus, so the failure is the direction rule, not the circle geometry. Sweeping 16 equally spaced positions of each corner counts all C(16,4) = 1820 ordered quadruples: 1405 have finite crossings P and Q, 870 give an applet rhombus, and 535 fail; the inner bisectors succeed in all 1405.";
const ANGLE_NOTE =
  "Opposite angles of a cyclic quadrilateral add to 180°, so in the usual picture ∠BAD = ∠DCQ because QC points away from QB along the same straight line. When Q lands on the other ray the two angles become supplementary instead; the sweep finds only these two cases, never an unrelated pair. With the inner bisectors, triangles AEQ and CGQ have equal angles at A and C and share the angle at Q, so ∠AEQ = ∠CGQ.";
const PERP_NOTE =
  "The core measures EP = GP and FQ = HQ, putting P on the perpendicular bisector of EG and Q on that of FH: the dot products FP·EG and EQ·FH are zero and the crossing S is the common midpoint of both segments. A half-turn about S therefore swaps E with G and F with H, and the four sides of EFGH come out equal.";
const CYCLIC_NOTE =
  "The applet projects each corner radially onto one circle of radius min(width, height)/6, so all four corner radii equal the core's BASE_RADIUS. Its cosine-rule angles confirm the cyclic condition: ∠BAD + ∠BCD = 180° and ∠ABC + ∠ADC = 180°.";
const MOVE_NOTE =
  "The core applies the applet's CTKMoveableDoub.RestrictToCircle: a drag is projected radially back onto the circle, and a pointer at the centre is refused. Each accepted move counts as exploring; this demonstration has nothing to win or lose, so its only result is 'done'.";

/** Sweep all ordered quadruples from an n-position circle, as the logic test does. */
function sweep(C: Core, steps: number) {
  let configurations = 0, finite = 0, appletRhombus = 0, innerBoth = 0;
  let failedWithInner = 0, failedWithOuter = 0, maxInnerSpread = 0;
  let angleEqual = 0, angleSupplementary = 0, angleOther = 0;
  const examples: number[][] = [];
  for (let ia = 0; ia < steps; ia++) {
    for (let ib = ia + 1; ib < steps; ib++) {
      for (let ic = ib + 1; ic < steps; ic++) {
        for (let id = ic + 1; id < steps; id++) {
          const deg = [ia, ib, ic, id].map((i) => i * 360 / steps);
          const s = C.start({
            angles: Object.fromEntries(C.HANDLES.map((n, k) => [n, deg[k] * Math.PI / 180])),
          });
          const g = C.geometry(s);
          configurations++;
          if (g.bad) continue;
          finite++;
          if (g.rhombus) appletRhombus++;
          if (g.insideQ && g.insideP) innerBoth++;
          if (g.rhombus && !(g.insideQ && g.insideP)) failedWithInner++;
          if (!g.rhombus && !(g.insideQ && g.insideP)) {
            failedWithOuter++;
            if (examples.length < 4) examples.push(deg);
          }
          const inner = innerGeometry(C, s);
          if (inner) maxInnerSpread = Math.max(maxInnerSpread, inner.sideSpread);
          const bad = C.computeAngle(s.A, s.B, s.D);
          const dcq = C.computeAngle(s.C, s.D, g.Q!);
          if (Math.abs(bad - dcq) < 1e-8) angleEqual++;
          else if (Math.abs(bad + dcq - Math.PI) < 1e-8) angleSupplementary++;
          else angleOther++;
        }
      }
    }
  }
  return {
    steps, configurations, finite, appletRhombus, innerBoth,
    failedWithInner, failedWithOuter,
    innerRhombusEverywhere: maxInnerSpread < 1e-8, maxInnerSpread: sig(maxInnerSpread),
    angleEqual, angleSupplementary, angleOther,
    pageClaimFalse: appletRhombus < finite,
    outerBisectorExamples: examples,
  };
}

export function actions(): GameActions {
  return {
    opening_picture: {
      describe:
        "Rebuild the applet's opening picture with the real core: A, B, C and D lie on a circle of radius min(width, height)/6 about (200, 140), P = AB ∩ CD and Q = AD ∩ BC, and the two bisectors cut E, F, G and H from the sides. At the opening angles both the applet's bisectors and the true inner bisectors give a rhombus with four equal sides and S as the midpoint of EG and FH. The page's claim that it is always a rhombus is false for the applet as written; pass center, anglesDeg or explicit corner points to measure another picture.",
      args: '{}',
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          ...r,
          note: `${ALWAYS_NOTE} ${PERP_NOTE}`,
        };
      },
    },

    orientation_quirk: {
      describe:
        "Compare the applet's bisector rule with the proof's inner bisectors. Pass four corner angles in degrees (default 0, 22.5, 45, 90, a counterexample from the logic test): the applet picks the outer bisector at Q, its four lengths differ, yet the inner-bisector construction still gives four equal sides. A default sweep of every ordered quadruple from 16 positions around the circle finds 1405 finite pictures, 870 applet rhombi and 535 failures; pass steps between 4 and 24 to change the sweep resolution.",
      args: '{"anglesDeg":[0,22.5,45,90]}',
      run: (args) => {
        const C = core();
        const anglesDeg = anglesArg(C, { anglesDeg: args.anglesDeg ?? [0, 22.5, 45, 90] });
        const r = reading(C, readState(C, { ...args, anglesDeg }));
        const steps = Math.trunc(numArg(args, "steps", 16));
        if (steps < 4 || steps > 24) throw new Error(`argument "steps" must be between 4 and 24, got ${steps}`);
        const strayed = r.applet && !r.applet.insideQ ? "Q"
          : r.applet && !r.applet.insideP ? "P" : null;
        return {
          anglesDeg: anglesDeg.map(r6),
          crossings: r.crossings, cuts: r.cuts,
          applet: r.applet, inner: r.inner,
          strayedBisector: strayed,
          sweep: sweep(C, steps),
          note: `${QUIRK_NOTE} ${ALWAYS_NOTE}`,
        };
      },
    },

    angle_claims: {
      describe:
        "Measure the page's angle steps with the real core. ∠BAD and ∠DCQ come out equal in the opening picture and supplementary in the counterexample (0°, 22.5°, 45°, 90°), never unrelated; with the inner bisectors ∠AEQ = ∠CGQ. The same reading confirms the cyclic condition: all four corners are one core radius from the centre and ∠BAD + ∠BCD = ∠ABC + ∠ADC = 180°. Pass anglesDeg, center or explicit corners to measure a different picture.",
      args: '{}',
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          angles: r.angles,
          cyclic: r.cyclic,
          crossings: r.crossings,
          note: `${ANGLE_NOTE} ${CYCLIC_NOTE}`,
        };
      },
    },

    perp_bisectors: {
      describe:
        "Check the proof's perpendicular-bisector steps on the inner-bisector picture the core's primitives rebuild: EP = GP, FQ = HQ, FP·EG = EQ·FH = 0 (within the printed tolerance) and S is the common midpoint of EG and FH, so EFGH has four equal sides. Pass anglesDeg or explicit corners to see that these identities survive a drag even where the applet's own bisector choice fails.",
      args: '{}',
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          isoscelesEG: r.isoscelesEG, isoscelesFH: r.isoscelesFH,
          perpendicular: r.perpendicular, midpoints: r.midpoints,
          inner: r.inner, cuts: r.cuts,
          rhombusFromInnerBisectors: r.inner ? r.inner.rhombus : null,
          cyclic: r.cyclic,
          note: `${PERP_NOTE} ${CYCLIC_NOTE}`,
        };
      },
    },

    drag_corner: {
      describe:
        "Make a real core move: drag corner 'name' (A, B, C or D) to the pointer 'point', which the core projects radially back onto the circle; a pointer at the centre is refused. The reading before and after is measured by the core, and a changed picture counts as explored with the single 'done' result of this demonstration. Pass center, corner points, moves and explored to continue from a saved picture.",
      args: '{"drag":{"name":"A","point":[300,140]}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const drag = args.drag;
        if (!isPlain(drag)) throw new Error('argument "drag" must be an object with name and point');
        const name = drag.name;
        if (typeof name !== "string" || !C.HANDLES.includes(name)) {
          throw new Error(`argument "drag.name" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(name)}`);
        }
        const point = pointArg(drag, "point");
        if (!point) throw new Error('argument "drag.point" is required');
        const next = C.move(s, { type: "point", name, point });
        if (!next) throw new Error("the core refused that drag (a pointer at the circle centre has no projection)");
        const before = reading(C, s), after = reading(C, next);
        return {
          dragged: name,
          requestedPoint: pt(point),
          placedAt: pt(next[name as "A" | "B" | "C" | "D"]),
          before: {
            A: before.picture.corners.A, rhombus: before.applet?.rhombus ?? null,
            sides: before.applet?.sides ?? null, moves: before.moves, result: before.result,
          },
          after: {
            ...after,
            note: undefined,
          },
          cornerRadiusAfter: r6(C.dist(next[name as "A" | "B" | "C" | "D"], next.center)),
          movesAdded: after.moves - before.moves,
          note: MOVE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rhombus in a Cyclic Quadrilateral state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved: the centre, four gliders on the circle, the
    // two checkbox states and the move/explored counters.
    center: pt(s.center),
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    showNames: s.showNames, showRhombus: s.showRhombus,
    moves: s.moves, explored: s.explored,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the circle centre, the four corner gliders, both checkbox states and the move counters; the core rebuilds P = AB ∩ CD, Q = AD ∩ BC and the bisector cuts E, F, G, H, S, then re-measures the rhombus, its perpendicular bisectors, the angle claims and the cyclic condition. "
        + `${ALWAYS_NOTE} ${ANGLE_NOTE} ${PERP_NOTE}`,
    },
  };
}

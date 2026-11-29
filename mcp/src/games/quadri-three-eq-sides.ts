/*
 * run_game_logic actions and saved-position reader for Quadri Three Eq Sides.
 *
 * The real core is quadri-three-eq-sides/quadri-three-eq-sides-core.js, copied
 * into src/generated/cores/ at build time. It transcribes the applet's FixCD:
 * dragging A or C throws two circles of radius BC about A and C and keeps the
 * crossing opposite B as the new D; dragging B or D swaps the roles to replace
 * C. E is the applet's intersection of the diagonals, and its one-unit tests
 * decide "finished" (|AE - BE| < 1) and CE != DE.
 *
 * The page saves the four corners together with the whole core geometry report
 * (E, lengths, gaps, angle, claims, options, stopDraw) through Track.state.
 * position() echoes those fields and re-measures them with the same core. The
 * actions build members of the page's two algebraic families with the core's
 * own drags, so every number below comes from the file the page runs.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Options = { names: boolean; premise: boolean };
type Lengths = {
  AB: number; BC: number; CD: number; AD: number;
  AE: number; BE: number; CE: number; DE: number;
};
type Claims = {
  equalSides: boolean;
  aeEqualsBe: boolean;
  ceEqualsDe: boolean;
  ceNeDe: boolean;
  angleAED60: boolean;
  meet60: boolean;
  anglesSum120: boolean;
  parallelSides: boolean;
  equilic: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt;
  lengths: Lengths;
  gapAE: number; gapCE: number;
  finished: boolean; ceNeDe: boolean; stopDraw: boolean;
  angleAED: number; angleDeg: number; meet: number; sumAngles: number;
  claims: Claims;
};
type CoreState = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  stopDraw: boolean; options: Options; explored: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  SIXTY: number; RAD: number; DEG: number;
  point(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  clamp(v: number, lo: number, hi: number): number;
  orientation(a: Pt, b: Pt, c: Pt): number;
  intersectCirclesX(c0: Circle, c1: Circle): Pt[] | null;
  intersectCirclesY(c0: Circle, c1: Circle): Pt[] | null;
  circleIntersections(c0: Circle, c1: Circle): Pt[];
  fix(p1: Pt, p2: Pt, p3: Pt, p4: Pt): { point: Pt; ok: boolean };
  lineIntersection(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt;
  angle(a: Pt, v: Pt, b: Pt): number;
  lineAngle(u: Pt, v: Pt): number;
  start(options?: Partial<Options>): CoreState;
  reset(state: CoreState): CoreState;
  move(state: CoreState, name: string, p: Pt): CoreState;
  setOption(state: CoreState, name: string, on: boolean): CoreState;
  legalMoves(): string[];
  geometry(state: CoreState): Geometry | null;
  compute(state: CoreState): Geometry | null;
  result(state: CoreState): null;
  describe(state: CoreState): string;
};

const core = (): Core =>
  cores["quadri-three-eq-sides"].QuadriThreeEqSidesCore as unknown as Core;

/* The core keeps full precision; only what we hand to the tutor is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const LENGTH_KEYS: readonly (keyof Lengths)[] =
  ["AB", "BC", "CD", "AD", "AE", "BE", "CE", "DE"];
const CLAIM_KEYS: readonly (keyof Claims)[] = [
  "equalSides", "aeEqualsBe", "ceEqualsDe", "ceNeDe",
  "angleAED60", "meet60", "anglesSum120", "parallelSides", "equilic",
];
const CORNER_KEYS: readonly (keyof Pick<CoreState, "A" | "B" | "C" | "D">)[] =
  ["A", "B", "C", "D"];

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer between ${min} and ${max}, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean`);
  return v;
}

/** A point argument as { x, y } or [x, y], y downward on the applet's board. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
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

function optionsArg(v: unknown, fallback: Options): Options {
  if (v === undefined || v === null) return { ...fallback };
  if (!isPlain(v)) throw new Error('field "options" must be an object');
  return { names: boolArg(v, "names", fallback.names), premise: boolArg(v, "premise", fallback.premise) };
}

function lengthsArg(v: unknown): Lengths {
  if (!isPlain(v)) throw new Error('field "lengths" must be an object');
  const out = {} as Lengths;
  for (const key of LENGTH_KEYS) out[key] = numArg(v, key);
  return out;
}

function claimsArg(v: unknown): Claims {
  if (!isPlain(v)) throw new Error('field "claims" must be an object of booleans');
  const out = {} as Claims;
  for (const key of CLAIM_KEYS) {
    const b = v[key];
    if (typeof b !== "boolean") throw new Error(`claims.${key} must be a boolean`);
    out[key] = b;
  }
  return out;
}

const roundLengths = (l: Lengths): Record<keyof Lengths, number> =>
  Object.fromEntries(LENGTH_KEYS.map((k) => [k, r6(l[k])])) as Record<keyof Lengths, number>;

/** A core picture from optional corners and the two checkbox options. */
function pictureFrom(K: Core, args: Json): CoreState {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s0 = K.start();
  return {
    ...s0,
    A: pointArg(args, "A", s0.A),
    B: pointArg(args, "B", s0.B),
    C: pointArg(args, "C", s0.C),
    D: pointArg(args, "D", s0.D),
    options: optionsArg(args.options, s0.options),
  };
}

/**
 * The page's algebraic picture: E at the board centre, A = -a and C = c on
 * one diagonal ray, B and D at distances a and d on the other, 60 degrees
 * apart. With c = a - d the sides BC, CD, AD are equal and AE = BE; CE != DE
 * unless d = a/2, which is the isosceles-trapezoid family instead.
 */
function familyCorners(K: Core, a: number, c: number, d: number, phi: number, rot: number) {
  const centre = { x: K.VIEW.width / 2, y: K.VIEW.height / 2 };
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const T = (p: Pt): Pt => ({
    x: centre.x + cs * p.x - sn * p.y,
    y: centre.y + sn * p.x + cs * p.y,
  });
  return {
    A: T({ x: -a, y: 0 }),
    C: T({ x: c, y: 0 }),
    B: T({ x: a * Math.cos(phi), y: -a * Math.sin(phi) }),
    D: T({ x: -d * Math.cos(phi), y: d * Math.sin(phi) }),
  };
}

/** Place A, B, C with the core's drags; the last drag fixes D via FixCD. */
function fromCorners(K: Core, corners: { A: Pt; B: Pt; C: Pt }): CoreState {
  let s = K.start();
  s = K.move(s, "A", corners.A);
  s = K.move(s, "B", corners.B);
  s = K.move(s, "C", corners.C);
  return s;
}

function familyArgs(args: Json, fallbackA: number, fallbackD: number) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const a = numArg(args, "a", fallbackA);
  const d = numArg(args, "d", fallbackD);
  if (!(a > 0) || !(d > 0) || !(d < a)) {
    throw new Error(`need a > d > 0, got a=${a} and d=${d}`);
  }
  if (Math.abs(a - 2 * d) <= 1) {
    throw new Error(`CE and DE must differ by more than one unit (|a - 2d| > 1), got ${Math.abs(a - 2 * d)}`);
  }
  return { a, d, rot: (numArg(args, "rotDeg", 0) * Math.PI) / 180 };
}

export function actions(): GameActions {
  return {
    equal_sides_drag: {
      describe:
        "Drag one corner of the diagram with the real applet core and check that BC = CD = AD survives. Dragging A or C repositions D, and dragging B or D repositions C, by taking a circle intersection of radius BC on the far side of the diagonal (the core keeps the old fourth corner and sets stopDraw when the circles cannot meet). Give corner as A, B, C or D and to as [x, y] or {x, y}; optional A, B, C, D set the picture to start from.",
      args: '{"corner":"C","to":[220,100]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const name = args.corner;
        if (name !== "A" && name !== "B" && name !== "C" && name !== "D") {
          throw new Error(`argument "corner" must be A, B, C or D, got ${JSON.stringify(name)}`);
        }
        const to = pointArg(args, "to");
        const s0 = pictureFrom(K, args);
        const s1 = K.move(s0, name, to);
        const before = K.geometry(s0);
        const after = K.geometry(s1);
        const fixed = name === "A" || name === "C" ? "D" : "C";
        return {
          corner: name,
          to: pt(to),
          fixedCorner: fixed,
          before: {
            corners: Object.fromEntries(CORNER_KEYS.map((k) => [k, pt(s0[k])])),
            sides: before ? { BC: r6(before.lengths.BC), CD: r6(before.lengths.CD), AD: r6(before.lengths.AD) } : null,
            equalSides: before?.claims.equalSides ?? null,
            explored: s0.explored,
          },
          after: {
            corners: Object.fromEntries(CORNER_KEYS.map((k) => [k, pt(s1[k])])),
            sides: after ? { BC: r6(after.lengths.BC), CD: r6(after.lengths.CD), AD: r6(after.lengths.AD) } : null,
            equalSides: after?.claims.equalSides ?? null,
            claims: after ? { ...after.claims } : null,
            E: after ? pt(after.E) : null,
            gapAE: after ? r6(after.gapAE) : null,
            finished: after?.finished ?? null,
            stopDraw: s1.stopDraw,
            explored: s1.explored,
          },
          status: K.describe(s1),
          note:
            "The two circles of radius BC about the two ends of the diagonal always give the same radius for BC, CD and AD: the drag moves only the fourth corner. One drawing unit of slack is the applet's own tolerance for that equality and for the finished test.",
        };
      },
    },

    sixty_degree_case: {
      describe:
        "Build the page's non-trapezoid example with three equal sides and AE = BE, then measure it with the real core. Put E at the board centre and take a > d > 0 with c = a - d: A and C lie a and c from E on one diagonal, B and D lie a and d on the other at 60 degrees, and the core's drags place the fourth corner. Defaults a = 90, d = 30; the picture is finished (|AE - BE| < 1) with CE != DE, and angle AED, the meeting angle of BC and AD and the two base angles should all confirm the 60-degree claim.",
      args: '{"a":90,"d":30}',
      run: (args) => {
        const K = core();
        const { a, d, rot } = familyArgs(args, 90, 30);
        const c = a - d;
        const s = fromCorners(K, familyCorners(K, a, c, d, K.SIXTY, rot));
        const g = K.geometry(s);
        if (!g) throw new Error("the diagonals are nearly parallel, so the core's intersection is not a point");
        return {
          family: { a: r6(a), c: r6(c), d: r6(d), angleAEDTargetDeg: 60 },
          corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), E: pt(g.E) },
          lengths: roundLengths(g.lengths),
          gapAE: r6(g.gapAE),
          gapCE: r6(g.gapCE),
          angleDeg: r6(g.angleDeg),
          meetDeg: r6(g.meet),
          sumAnglesDeg: r6(g.sumAngles),
          claims: { ...g.claims },
          allPageClaimsHold:
            g.claims.equalSides && g.claims.aeEqualsBe && g.claims.ceNeDe &&
            g.claims.angleAED60 && g.claims.meet60 && g.claims.anglesSum120 &&
            g.claims.equilic && !g.claims.ceEqualsDe && !g.claims.parallelSides,
          status: K.describe(s),
          note:
            "With AE = BE = a, CE = c = a - d and DE = d, the side equations give (a + d)(1 - 2 cos phi) = 0 once d differs from c, so cos phi = 1/2. The trapezoid case d = c is deliberately excluded here and is shown by trapezoid_family.",
        };
      },
    },

    equilic_angles: {
      describe:
        "Check the equilic conclusion angle ABC + angle BAD = 120 degrees, and that BC and AD meet at 60 degrees, across several members of the non-trapezoid family. Each row is built with the real core's drags from a and d = a*i/(members+2), default a = 90 and members = 3; the two angles are measured by the core's ComputeAngle at B and A and compared with its own sum and meeting angle.",
      args: '{"a":90,"members":3}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const a = numArg(args, "a", 90);
        if (!(a > 0)) throw new Error(`argument "a" must be positive, got ${a}`);
        const members = intArg(args, "members", 3, 1, 6);
        const rot = (numArg(args, "rotDeg", 0) * Math.PI) / 180;
        const rows: {
          d: number; ceNeDe: boolean; angleABC: number; angleBAD: number;
          sumDeg: number; coreSumDeg: number; meetDeg: number; equilic: boolean;
        }[] = [];
        for (let i = 1; i <= members; i++) {
          const d = (a * i) / (members + 2);
          if (Math.abs(a - 2 * d) <= 1) continue; // the trapezoid member is not equilic
          const s = fromCorners(K, familyCorners(K, a, a - d, d, K.SIXTY, rot));
          const g = K.geometry(s);
          if (!g) {
            rows.push({ d: r6(d), ceNeDe: false, angleABC: NaN, angleBAD: NaN, sumDeg: NaN, coreSumDeg: NaN, meetDeg: NaN, equilic: false });
            continue;
          }
          const atB = K.angle(g.B, g.A, g.C) * K.DEG;
          const atA = K.angle(g.A, g.B, g.D) * K.DEG;
          rows.push({
            d: r6(d),
            ceNeDe: g.ceNeDe,
            angleABC: r6(atB),
            angleBAD: r6(atA),
            sumDeg: r6(atB + atA),
            coreSumDeg: r6(g.sumAngles),
            meetDeg: r6(g.meet),
            equilic: g.claims.equilic,
          });
        }
        if (!rows.length) throw new Error("no non-trapezoid member was measurable for these arguments");
        const close = (x: number, target: number) => Number.isFinite(x) && Math.abs(x - target) < 1e-3;
        const allHold = rows.every((r) =>
          r.ceNeDe && r.equilic && close(r.sumDeg, 120) && close(r.coreSumDeg, 120) && close(r.meetDeg, 60));
        return {
          a: r6(a),
          rotDeg: r6((rot * 180) / Math.PI),
          members: rows.length,
          rows,
          allHold,
          note:
            "An exterior-angle argument turns angle AED = 60 into angle ABC + angle BAD = 120, so the lines BC and AD meet at 60 degrees: the page's equilic quadrilateral. The rows are separate pictures, not a relabelling of one.",
        };
      },
    },

    trapezoid_family: {
      describe:
        "Build isosceles trapezoids from the page's second family, with CE = DE = c and AE = BE = c(1 + 2 cos phi), and measure each with the real core. Give anglesDeg as a list of target angles at E (default [30, 45, 75], each between 1 and 85 degrees) and an optional c (default 60); every row should be finished, have CE = DE, AB parallel CD, and angle AED equal to its target, which is usually not 60 degrees.",
      args: '{"anglesDeg":[30,45,75]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const raw = args.anglesDeg;
        if (!Array.isArray(raw) || raw.length < 1 || raw.length > 12) {
          throw new Error('argument "anglesDeg" must be an array of 1 to 12 angles');
        }
        const angles = raw.map((v, i) => {
          const deg = numArg({ [`angle${i}`]: v }, `angle${i}`);
          if (deg <= 1 || deg >= 85) {
            throw new Error(`anglesDeg[${i}] must be between 1 and 85 degrees, got ${deg}`);
          }
          return deg;
        });
        const c = numArg(args, "c", 60);
        if (!(c > 0)) throw new Error(`argument "c" must be positive, got ${c}`);
        const rot = (numArg(args, "rotDeg", 0) * Math.PI) / 180;
        const rows = angles.map((angleTargetDeg) => {
          const phi = (angleTargetDeg * Math.PI) / 180;
          const a = c * (1 + 2 * Math.cos(phi));
          const s = fromCorners(K, familyCorners(K, a, c, c, phi, rot));
          const g = K.geometry(s);
          if (!g) throw new Error(`angle ${angleTargetDeg} gives no diagonal intersection`);
          return {
            angleTargetDeg: r6(angleTargetDeg),
            a: r6(a),
            c: r6(c),
            angleMeasuredDeg: r6(g.angleDeg),
            lengths: roundLengths(g.lengths),
            gapAE: r6(g.gapAE),
            gapCE: r6(g.gapCE),
            finished: g.finished,
            ceEqualsDe: g.claims.ceEqualsDe,
            parallelSides: g.claims.parallelSides,
            angleAED60: g.claims.angleAED60,
            equilic: g.claims.equilic,
            status: K.describe(s),
          };
        });
        const allHaveAEequalsBEandCEequalsDE = rows.every((r) =>
          r.finished && r.ceEqualsDe && Math.abs(r.lengths.AE - r.lengths.BE) < 1e-6 &&
          Math.abs(r.lengths.CE - r.lengths.DE) < 1e-6);
        const allParallel = rows.every((r) => r.parallelSides);
        const noneSixty = rows.every((r) => Math.abs(r.angleMeasuredDeg - 60) > 1);
        return {
          rows,
          samples: rows.length,
          allHaveAEequalsBEandCEequalsDE,
          allParallel,
          noneSixty,
          note:
            "Here d = c, so symmetry gives CE = DE as well as AE = BE and AB is parallel to CD. The angle at E can then be chosen freely: the page's 'invariantly 60' claim needs the stated CE != DE condition.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Quadri Three Eq Sides state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("a Quadri Three Eq Sides position must be an object");
  const K = core();
  const corners = Object.fromEntries(
    CORNER_KEYS.map((k) => [k, pointArg(state, k)]),
  ) as Pick<CoreState, "A" | "B" | "C" | "D">;
  const E = pointArg(state, "E");
  const lengths = lengthsArg(state.lengths);
  const gapAE = numArg(state, "gapAE");
  const gapCE = numArg(state, "gapCE");
  const finished = boolArg(state, "finished", false);
  const angleDeg = numArg(state, "angleDeg");
  const claims = claimsArg(state.claims);
  const options = optionsArg(state.options, { names: false, premise: false });
  const stopDraw = boolArg(state, "stopDraw", false);

  const s: CoreState = { ...corners, options, stopDraw, explored: false };
  const g = K.geometry(s);
  const close = (x: number, y: number): boolean =>
    Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y));
  const savedMatchesCore = !!g &&
    close(g.gapAE, gapAE) && close(g.gapCE, gapCE) && close(g.angleDeg, angleDeg) &&
    g.finished === finished && CLAIM_KEYS.every((k) => g.claims[k] === claims[k]) &&
    LENGTH_KEYS.every((k) => close(g.lengths[k], lengths[k])) &&
    close(g.E.x, E.x) && close(g.E.y, E.y);

  return {
    stateVersion,
    // The fields the page passes to Track.state from the core's geometry report.
    corners: Object.fromEntries(CORNER_KEYS.map((k) => [k, pt(corners[k])])),
    E: pt(E),
    lengths: roundLengths(lengths),
    gapAE: r6(gapAE),
    gapCE: r6(gapCE),
    finished,
    angleDeg: r6(angleDeg),
    claims: { ...claims },
    options: { ...options },
    stopDraw,
    savedMatchesCore,
    reading: g ? {
      E: pt(g.E),
      lengths: roundLengths(g.lengths),
      gapAE: r6(g.gapAE),
      gapCE: r6(g.gapCE),
      finished: g.finished,
      ceNeDe: g.ceNeDe,
      angleDeg: r6(g.angleDeg),
      meetDeg: r6(g.meet),
      sumAnglesDeg: r6(g.sumAngles),
      claims: { ...g.claims },
      status: K.describe(s),
      result: K.result(s),
    } : null,
    note:
      "Track.state saves the four corners and the core's own geometry report: E, the eight diagonal and side lengths, the two gaps, the finished flag, the angle at E, the page's claims, the two checkbox options and stopDraw. Everything under reading is re-measured from the saved corners by the same core; savedMatchesCore says whether the saved numbers agree with it.",
  };
}

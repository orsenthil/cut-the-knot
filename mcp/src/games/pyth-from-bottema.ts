/*
 * run_game_logic actions and saved-position reader for Pythagoras from Bottema.
 *
 * The real core is pyth-from-bottema/pyth-from-bottema-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Board coordinates are those of the page's 450 x 368 SVG, y downward. Only C
 * is draggable and it snaps to the circle with diameter AB, so ABC is always
 * right-angled at C. A quarter turn about A takes C to A', the opposite quarter
 * turn about B takes C to B', and their midpoint M is Bottema's fixed apex.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; O: Pt; radius: number; C: Pt;
  names: boolean; extra: boolean; moves: number; explored: boolean; last: string;
};
type Segment = { name: string; a: Pt; b: Pt; cls: string; extra: boolean };
type Geometry = {
  A: Pt; B: Pt; C: Pt; O: Pt; radius: number; sign: number;
  Ap: Pt; Bp: Pt; M: Pt; segments: Segment[]; showNameM: boolean;
  circle: { center: Pt; radius: number };
};
type Facts = {
  AC: number; BC: number; AB: number; OM: number; MA: number; MB: number;
  AAp: number; BBp: number; ApC: number; BpC: number;
  angleC: number; angleACA: number; angleBCB: number;
  angleA: number; angleB: number; angleAMB: number;
  collinear: number; parallelAAp: number; parallelBBp: number;
  rightC: number; rightA: number; rightB: number; rightM: number;
  areaSum: number; twiceAMB: number; areaResidual: number;
  pythResidual: number; OMResidual: number;
  MExpected: Pt; collinearCM: number; showNameM: boolean; sign: number;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  A0: Pt; B0: Pt; O0: Pt; R0: number; C0: Pt;
  HANDLE: string; OPTIONS: string[]; LABEL_GAP: number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
  dist(p: Pt, q: Pt): number;
  triangleArea(a: Pt, b: Pt, c: Pt): number;
  project(p: Pt, state: State): Pt | null;
};

const core = (): Core => cores["pyth-from-bottema"].PythFromBottemaCore as unknown as Core;

/* The core keeps full precision; only what the tutor prints is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const nearZero = (v: number): boolean => Number.isFinite(v) && Math.abs(v) <= TOL;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, Math.abs(scale));

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

function numArg(args: Json, key: string, fallback: number, min = -Infinity, max = Infinity): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback, 0, 1e6);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function strArg(args: Json, key: string, fallback: string): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string") throw new Error(`argument "${key}" must be a string, got ${JSON.stringify(v)}`);
  return v;
}

/** The centre and radius the core derives from A and B: its radius is half the horizontal span. */
function circleOf(C: Core, A: Pt, B: Pt): { O: Pt; radius: number } {
  const radius = (B.x - A.x) / 2;
  if (!(radius > 0)) throw new Error("B.x must be greater than A.x: the circle needs a positive radius");
  return { O: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, radius };
}

/**
 * A real core state. The page constrains A and B to the diameter's ends and
 * snaps C onto the circle; points exactly at the centre cannot be projected.
 */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const A = pointArg(args, "A", C.A0);
  const B = pointArg(args, "B", C.B0);
  const { O, radius } = circleOf(C, A, B);
  const top = { x: O.x, y: O.y - radius };
  const c = pointArg(args, "C", top);
  if (Math.hypot(c.x - O.x, c.y - O.y) <= 1e-12) {
    throw new Error(`${where}: C is at the centre and cannot be projected onto the circle`);
  }
  const s = C.start({ A, B, C: c });
  s.names = boolArg(args, "names", false);
  s.extra = boolArg(args, "extra", false);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  s.last = strArg(args, "last", "start");
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !f) throw new Error(`${where}: the core cannot draw this triangle`);
  return { s, g, f };
}

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, g: Geometry, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C), O: pt(s.O), radius: r6(s.radius),
      a: r6(f.BC), b: r6(f.AC), c: r6(f.AB),
      angleC: r6(f.angleC), rightAtC: close(f.angleC, 90),
      semicircle: g.sign < 0 ? "upper" : "lower",
    },
    construction: {
      Aprime: pt(g.Ap), Bprime: pt(g.Bp), M: pt(g.M),
      expectedM: pt(f.MExpected), showNameM: g.showNameM,
      extraSegments: g.segments.filter((seg) => seg.extra).map((seg) => seg.name),
    },
    options: {
      names: s.names, extra: s.extra, moves: s.moves, explored: s.explored,
      last: s.last, result: C.result(s),
    },
    checks: {
      rightAtC: close(f.angleC, 90), rightAtM: close(f.angleAMB, 90),
      collinearC: nearZero(f.collinear),
      OMIsHalfAB: close(f.OM, f.AB / 2, Math.max(1, f.AB)),
      pythagoras: nearZero(f.pythResidual),
    },
  };
}

const SAVED_ARGS =
  '{"A":{"x":150,"y":184},"B":{"x":300,"y":184},' +
  '"C":{"x":227.99760287616536,"y":109.0599280958658},' +
  '"names":false,"extra":false,"moves":1,"explored":true,"last":"point"}';

const QUARTER_NOTE =
  "The applet turns C about A by sign(C.y - O.y) times 90 degrees to get A', and about B by the opposite turn to get B'. The legs are equal to the radius segments: AA' = AC = b and BB' = BC = a, with right angles at A and B and 45 degrees at C. The quarter turns also make AA' parallel to BC and BB' parallel to AC, which forces C onto the line A'B'. The page's label 'A'C = b' is wrong: A'C is the hypotenuse of the right isosceles triangle AA'C, so A'C/AC = B'C/BC = sqrt 2.";
const APEX_NOTE =
  "M is the midpoint of A'B'. Bottema's theorem makes AMB a right isosceles triangle with apex M, and OM = AB/2: as C travels around one semicircle M stays at that arc's midpoint, then jumps to the other midpoint when C crosses to the other semicircle. The core picks the side by the strict test C.y > O.y, so the two points on the diameter count as upper. Every target is passed through the core's radial projection, the way the page drags C.";
const AREA_NOTE =
  "AA'C and BB'C are right isosceles triangles on legs b and a, so their areas are b^2/2 and a^2/2. Since M is the arc midpoint, AMB is right isosceles with legs c/2 and area c^2/4, hence 2 Area(AMB) = c^2/2. Bui Quang Tuan's area lemma says the two flank areas add to twice the middle area, giving a^2/2 + b^2/2 = c^2/2, that is, a^2 + b^2 = c^2. The argument uses the legs AA' and BB', not the mislabelled hypotenuses A'C and B'C.";

export function actions(): GameActions {
  return {
    quarter_turns: {
      describe:
        "Rebuild A' and B' with the real core's quarter turns and measure the legs, the 45/90 degree angles, the line A'B' through C and the mislabelled segment A'C. Optional A, B and C are { x, y } or [x, y] on the 450 x 368 board (y downward); A and B end the diameter, C is snapped onto its circle, and names, extra, moves, explored and last are optional saved options. The action reports AA' against AC, BB' against BC, A'C/AC against sqrt 2, and the distances showing C on A'B' and the two parallels.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const ratioA = f.ApC / f.AC;
        const ratioB = f.BpC / f.BC;
        return {
          ...reading(C, s, g, f),
          quarterTurns: {
            AAp: r6(f.AAp), AC: r6(f.AC), equalAtA: close(f.AAp, f.AC, Math.max(1, f.AC)),
            BBp: r6(f.BBp), BC: r6(f.BC), equalAtB: close(f.BBp, f.BC, Math.max(1, f.BC)),
            angleACA: r6(f.angleACA), angleBCB: r6(f.angleBCB),
            rightAtA: close(f.angleA, 90), rightAtB: close(f.angleB, 90),
          },
          line: {
            COnAprimeBprime: nearZero(f.collinear), distanceToLine: r6(f.collinear),
            AprimeBprimeThroughM: Number.isFinite(f.collinearCM) && nearZero(f.collinearCM),
            AprimeAParallelBC: nearZero(f.parallelAAp),
            BprimeBParallelAC: nearZero(f.parallelBBp),
          },
          pageLabel: {
            pageClaim: "b = AC = A'C and a = BC = B'C",
            correctClaim: "AA' = AC = b and BB' = BC = a",
            AprimeC: r6(f.ApC), AC: r6(f.AC), AprimeCOverAC: r6(ratioA),
            BprimeC: r6(f.BpC), BC: r6(f.BC), BprimeCOverBC: r6(ratioB),
            sqrt2: r6(Math.SQRT2),
            bothRatiosAreSqrt2: close(ratioA, Math.SQRT2) && close(ratioB, Math.SQRT2),
          },
          note: QUARTER_NOTE,
        };
      },
    },

    fixed_apex: {
      describe:
        "Drag C around the circle through a list of angles and watch Bottema's apex M stay fixed on each semicircle. A and B are optional diameter ends ({ x, y } or [x, y]); angles is an optional array of degrees from 0 to 360 (at most 72, default 90, 135, 180, 225, 270, 315), measured counter-clockwise from B with y downward. Each target goes through the core's own radial projection and move. The action reports every C and M, each semicircle's single apex, the jump between the two apices, and OM against AB/2.",
      args: '{"A":{"x":150,"y":184},"B":{"x":300,"y":184},"angles":[90,135,180,225,270,315]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("argument must be an object of corners and angles");
        const A = pointArg(args, "A", C.A0);
        const B = pointArg(args, "B", C.B0);
        const { O, radius } = circleOf(C, A, B);
        const raw = args.angles;
        const angles: number[] =
          raw === undefined || raw === null ? [90, 135, 180, 225, 270, 315]
            : Array.isArray(raw) ? numArrayArg(raw, "angles", 0, 360) : (() => {
              throw new Error('argument "angles" must be an array of degrees');
            })();
        if (angles.length === 0 || angles.length > 72) {
          throw new Error('argument "angles" must hold between 1 and 72 angles');
        }
        const base = C.start({ A, B, C: { x: O.x, y: O.y - radius } });
        const positions = angles.map((deg, i) => {
          const t = (deg * Math.PI) / 180;
          const target = { x: O.x + radius * Math.cos(t), y: O.y - radius * Math.sin(t) };
          const moved = C.move(base, { type: "point", name: "C", point: target });
          if (!moved) throw new Error(`angles[${i}]: the core refused to drag C to that point`);
          const g = C.compute(moved);
          const f = C.facts(moved);
          if (!g || !f) throw new Error(`angles[${i}]: the core cannot draw this triangle`);
          return {
            angle: deg, C: pt(moved.C), M: pt(g.M), sign: g.sign,
            OM: r6(f.OM), halfAB: r6(f.AB / 2),
            OMIsHalfAB: close(f.OM, f.AB / 2, Math.max(1, f.AB)),
            rightAtM: close(f.angleAMB, 90),
            collinearC: nearZero(f.collinear),
            MIsExpected: C.dist(g.M, f.MExpected) <= TOL * Math.max(1, radius),
          };
        });
        const upper = positions.filter((p) => p.sign < 0);
        const lower = positions.filter((p) => p.sign > 0);
        const fixed = (group: typeof positions) => group.length === 0 ? null : {
          count: group.length, M: group[0].M,
          allAtTheSameM: group.every((p) =>
            close(p.M.x, group[0].M.x, Math.max(1, radius)) &&
            close(p.M.y, group[0].M.y, Math.max(1, radius))),
        };
        const jump = upper.length && lower.length ? C.dist(upper[0].M, lower[0].M) : null;
        return {
          A: pt(A), B: pt(B), O: pt(O), radius: r6(radius),
          positions,
          fixedApex: {
            upper: fixed(upper), lower: fixed(lower),
            jumpAcrossSemicircles: jump === null ? null : r6(jump),
            jumpIsDiameter: jump !== null && close(jump, 2 * radius, Math.max(1, radius)),
          },
          note: APEX_NOTE,
        };
      },
    },

    area_identity: {
      describe:
        "Measure the two flank triangles and the middle triangle with the real core and check Bui Quang Tuan's area lemma and a^2 + b^2 = c^2. A, B, C and the other options are optional and validated as in quarter_turns; the saved example from the page is used by default. The action reports the two flank areas against b^2/2 and a^2/2, their sum against 2 Area(AMB), and the Pythagorean squares; it uses the equal legs, not the mislabelled hypotenuses.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const a = f.BC, b = f.AC, c = f.AB;
        const flankOnAC = C.triangleArea(s.A, g.Ap, s.C);
        const flankOnBC = C.triangleArea(s.B, g.Bp, s.C);
        const middle = C.triangleArea(s.A, g.M, s.B);
        const a2 = a * a, b2 = b * b, c2 = c * c;
        return {
          ...reading(C, s, g, f),
          areas: {
            AAprimeC: r6(flankOnAC), expectedB2Over2: r6(b2 / 2),
            BBprimeC: r6(flankOnBC), expectedA2Over2: r6(a2 / 2),
            flankSum: r6(f.areaSum), twiceAMB: r6(f.twiceAMB),
            twiceMiddleFromCore: r6(2 * middle),
            flanksAreHalfSquares: close(flankOnAC, b2 / 2, Math.max(1, b2)) &&
              close(flankOnBC, a2 / 2, Math.max(1, a2)),
            areaLemmaHolds: nearZero(f.areaResidual) && close(f.areaSum, 2 * middle, Math.max(1, c2)),
          },
          pythagoras: {
            a2: r6(a2), b2: r6(b2), c2: r6(c2),
            a2PlusB2: r6(a2 + b2), holds: nearZero(f.pythResidual) && close(a2 + b2, c2, Math.max(1, c2)),
          },
          note: AREA_NOTE,
        };
      },
    },
  };
}

function numArrayArg(raw: unknown[], key: string, min: number, max: number): number[] {
  return raw.map((v, i) => numArg({ [`${key}[${i}]`]: v }, `${key}[${i}]`, NaN, min, max));
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-from-bottema state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  const savedO = pointArg(state, "O", s.O);
  const savedRadius = numArg(state, "radius", s.radius, 0);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), O: pt(savedO), radius: r6(savedRadius), C: pt(s.C),
    names: s.names, extra: s.extra, moves: s.moves, explored: s.explored, last: s.last,
    result: C.result(s),
    savedCentreMatchesCore: C.dist(savedO, s.O) <= TOL * Math.max(1, s.radius),
    savedRadiusMatchesCore: close(savedRadius, s.radius, Math.max(1, s.radius)),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g, f),
      sides: { BC: r6(f.BC), AC: r6(f.AC), AB: r6(f.AB) },
      lengths: {
        AAprime: r6(f.AAp), BBprime: r6(f.BBp),
        AprimeC: r6(f.ApC), BprimeC: r6(f.BpC),
        AprimeCOverAC: r6(f.ApC / f.AC), BprimeCOverBC: r6(f.BpC / f.BC),
        OM: r6(f.OM), MA: r6(f.MA), MB: r6(f.MB),
      },
      angles: {
        atC: r6(f.angleC), atM: r6(f.angleAMB),
        CbetweenACandAprimeC: r6(f.angleACA), CbetweenBCandBprimeC: r6(f.angleBCB),
      },
      areas: {
        flankSum: r6(f.areaSum), twiceAMB: r6(f.twiceAMB),
        areaResidual: r6(f.areaResidual), pythResidual: r6(f.pythResidual),
      },
      note:
        "Track.state saves the two diameter ends, the centre and radius, the snapped point C, the two checkbox flags and the move count, explored flag and last action. The core rebuilds the quarter turns, checks that C lies on A'B' and that M is the fixed arc midpoint, and measures the two flank areas against twice the area of AMB. "
        + `${QUARTER_NOTE} ${APEX_NOTE} ${AREA_NOTE}`,
    },
  };
}

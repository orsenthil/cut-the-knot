/*
 * run_game_logic actions and saved-position reader for Pompeiu 2, the second
 * cut-the-knot applet on Pompeiu's theorem (pompeiu-2/pompeiu-2-core.js).
 *
 * ABC is the applet's fixed equilateral triangle on its 400 x 250 board; P is
 * the only handle. Through P the core cuts two triangles A'B'C' and A''B''C''
 * with sides PA, PB and PC, turns one 60 degrees about P onto the other, and
 * puts the propeller midpoints at the midpoints of PA, PB and PC. Every number
 * returned here is measured by that core, including its independent residuals
 * for the triangle inequality and the angle identity. See _shared.ts for the
 * module shape and docs/contracts.md section 4 for saved positions.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Show = { names: boolean; first: boolean; second: boolean; propeller: boolean; hint: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  show: Show; moves: number; explored: boolean;
};
type Lengths = { PA: number; PB: number; PC: number; side: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  first: { Ap: Pt; Bp: Pt; Cp: Pt };
  second: { Aq: Pt; Bq: Pt; Cq: Pt };
  mids: { At: Pt; Bt: Pt; Ct: Pt };
  lengths: Lengths;
  circle: { centre: Pt; r: number };
  firstSides: { ApBp: number; BpCp: number; CpAp: number };
  secondSides: { AqBq: number; BqCq: number; CqAq: number };
  slack: number; longestGap: number; scale: number;
  onCircle: boolean; degenerate: boolean;
  angleAtA: number; angleBPC: number;
};
type Residuals = {
  shortestTwo: number; longest: number; inequality: number;
  angleGap: number; angleBPC: number; inside: boolean;
};
type Toggle = { type: "toggle"; name: keyof Show; value: boolean };

interface Core {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  CENTRE: Pt;
  RADIUS: number;
  START: { A: Pt; B: Pt; C: Pt; P: Pt };
  OPTIONS: string[];
  OPTION_LABELS: Record<string, string>;
  FIRST_NAMES: string[];
  SECOND_NAMES: string[];
  MID_NAMES: string[];
  start(options?: Json): State;
  compute(s: State): Geometry;
  residuals(s: State): Residuals;
  move(s: State, m: Toggle): State | null;
  legalMoves(s: State): unknown[];
  result(s: State): string | null;
  rotate(p: Pt, centre: Pt, turn: number): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  angleAt(vertex: Pt, p: Pt, q: Pt): number;
  clampPoint(p: Pt): Pt | null;
}

const core = (): Core => cores["pompeiu-2"].Pompeiu2Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const num = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const deg = (radians: number): number => (radians * 180) / Math.PI;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;        // board units, for measured side and midpoint gaps
const ANGLE_TOL = 1e-8;  // radians, as in the core's angle residuals

const NOTE_TRIANGLE =
  "Pompeiu's triangle: draw through P the parallels to the three sides of the equilateral ABC. The crossings A', B', C' give A'B' = PC, B'C' = PA and C'A' = PB, and the opposite parallels give A''B''C'' with the same three sides. The triangle inequality is strict away from the circumcircle; on it the longest distance equals the sum of the other two.";
const NOTE_PROPELLER =
  "Asymmetric Propeller: a 60-degree turn about P carries A', B', C' onto A'', B'', C'', so PA'A'', PB'B'' and PC'C'' are equilateral. The midpoints At, Bt, Ct of those three turns are the midpoints of PA, PB and PC, so AtBtCt is ABC shrunk by homothety about P with coefficient 1/2. The applet spells its checkbox 'properller'; that spelling is kept as a quirk.";
const NOTE_CIRCLE =
  "On the circumcircle the three distances PA, PB, PC collapse to a straight line: the longest equals the sum of the other two (the equilateral case of Ptolemy / van Schooten). Away from the circle the inequality is strict. The page's 'Put P on the circle' button uses the angle -30 degrees; the default here reproduces that point from the core's centre and radius.";
const NOTE_ANGLE =
  "Shutrick's angle identity: for P inside the equilateral triangle, the angle at A' of Pompeiu's triangle equals angle BPC minus 60 degrees, and the same holds at B' and C' with the matching angle at P. The page states it without restriction, which is wrong: outside the triangle the angle at A' follows 60 degrees minus angle BPC instead. The outside example here is two radii to the right of the centre, one radius beyond A.";

/** A point argument as the page saves it ({ x, y }) or as [x, y], finite only. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** The five display checkboxes, at the top level or nested under show/opts. */
function readShow(args: Json): Show {
  const out: Show = { names: false, first: false, second: false, propeller: false, hint: false };
  const raw = args.show !== undefined ? args.show : args.opts;
  if (raw === undefined || raw === null) return out;
  if (!isPlain(raw)) throw new Error('argument "show" must be an object of booleans');
  for (const key of Object.keys(out) as (keyof Show)[]) {
    const v = raw[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`argument "show.${key}" must be true or false`);
    out[key] = v;
  }
  return out;
}

/** A real core state; omitted corners and P use the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    P: pointArg(args, "P", C.START.P),
    show: readShow(args),
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

const pair = (measured: number, expected: number, label: string) => {
  const error = measured - expected;
  return {
    label,
    measured: num(measured),
    expected: num(expected),
    error: sig(error),
    holds: Number.isFinite(error) && Math.abs(error) < TOL,
  };
};

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const flat = Math.abs(g.longestGap) < TOL && Math.abs(r.inequality) < TOL;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    P: pt(s.P),
    show: { ...s.show },
    lengths: {
      PA: num(g.lengths.PA), PB: num(g.lengths.PB), PC: num(g.lengths.PC),
      side: num(g.lengths.side),
    },
    parallelTriangles: {
      first: { Ap: pt(g.first.Ap), Bp: pt(g.first.Bp), Cp: pt(g.first.Cp) },
      second: { Aq: pt(g.second.Aq), Bq: pt(g.second.Bq), Cq: pt(g.second.Cq) },
      sides: {
        first: {
          "A'B'": num(g.firstSides.ApBp),
          "B'C'": num(g.firstSides.BpCp),
          "C'A'": num(g.firstSides.CpAp),
        },
        second: {
          "A''B''": num(g.secondSides.AqBq),
          "B''C''": num(g.secondSides.BqCq),
          "C''A''": num(g.secondSides.CqAq),
        },
      },
      equalities: {
        first: [
          pair(g.firstSides.ApBp, g.lengths.PC, "A'B' = PC"),
          pair(g.firstSides.BpCp, g.lengths.PA, "B'C' = PA"),
          pair(g.firstSides.CpAp, g.lengths.PB, "C'A' = PB"),
        ],
        second: [
          pair(g.secondSides.AqBq, g.lengths.PC, "A''B'' = PC"),
          pair(g.secondSides.BqCq, g.lengths.PA, "B''C'' = PA"),
          pair(g.secondSides.CqAq, g.lengths.PB, "C''A'' = PB"),
        ],
      },
      allSidesMatch: [...[
        pair(g.firstSides.ApBp, g.lengths.PC, "first"),
        pair(g.firstSides.BpCp, g.lengths.PA, "first"),
        pair(g.firstSides.CpAp, g.lengths.PB, "first"),
        pair(g.secondSides.AqBq, g.lengths.PC, "second"),
        pair(g.secondSides.BqCq, g.lengths.PA, "second"),
        pair(g.secondSides.CqAq, g.lengths.PB, "second"),
      ]].every((e) => e.holds),
    },
    propeller: {
      At: { point: pt(g.mids.At), midpointOf: "PA", error: sig(C.dist(g.mids.At, C.midpoint(s.P, s.A))),
        holds: C.dist(g.mids.At, C.midpoint(s.P, s.A)) < TOL },
      Bt: { point: pt(g.mids.Bt), midpointOf: "PB", error: sig(C.dist(g.mids.Bt, C.midpoint(s.P, s.B))),
        holds: C.dist(g.mids.Bt, C.midpoint(s.P, s.B)) < TOL },
      Ct: { point: pt(g.mids.Ct), midpointOf: "PC", error: sig(C.dist(g.mids.Ct, C.midpoint(s.P, s.C))),
        holds: C.dist(g.mids.Ct, C.midpoint(s.P, s.C)) < TOL },
    },
    triangleInequality: {
      shortestTwo: num(r.shortestTwo),
      longest: num(r.longest),
      inequality: sig(r.inequality),
      slack: num(g.slack),
      longestGap: num(g.longestGap),
      strict: r.inequality < -TOL,
      flat,
    },
    circumcircle: { centre: pt(g.circle.centre), radius: num(g.circle.r), onCircle: g.onCircle },
    inside: r.inside,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** The three Shutrick angle comparisons at a given P, measured by the core. */
function angleChecks(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const rows = [
    { corner: "A'", angleAtP: "∠BPC", triangle: g.angleAtA, atP: g.angleBPC, gap: r.angleGap },
    {
      corner: "B'", angleAtP: "∠CPA",
      triangle: C.angleAt(g.first.Bp, g.first.Cp, g.first.Ap),
      atP: C.angleAt(s.P, s.C, s.A),
      gap: C.angleAt(g.first.Bp, g.first.Cp, g.first.Ap) - C.angleAt(s.P, s.C, s.A) + Math.PI / 3,
    },
    {
      corner: "C'", angleAtP: "∠APB",
      triangle: C.angleAt(g.first.Cp, g.first.Ap, g.first.Bp),
      atP: C.angleAt(s.P, s.A, s.B),
      gap: C.angleAt(g.first.Cp, g.first.Ap, g.first.Bp) - C.angleAt(s.P, s.A, s.B) + Math.PI / 3,
    },
  ];
  return {
    inside: r.inside,
    checks: rows.map((row) => ({
      corner: row.corner,
      comparedWith: row.angleAtP,
      triangleAngleDeg: num(deg(row.triangle)),
      angleAtPDeg: num(deg(row.atP)),
      expectedDeg: num(deg(row.atP - Math.PI / 3)),
      gapRad: sig(row.gap),
      holds: Math.abs(row.gap) < ANGLE_TOL,
    })),
    allHold: rows.every((row) => Math.abs(row.gap) < ANGLE_TOL),
    angleBPCDeg: num(deg(g.angleBPC)),
    angleAtADeg: num(deg(g.angleAtA)),
  };
}

const SAVED_ARGS = '{"P":[223,105],"show":{"first":true,"second":true}}';

export function actions(): GameActions {
  return {
    pompeiu_triangle: {
      describe:
        "For a point P on the applet's 400 x 250 board (as [x, y] or { x, y }; omit it for the opening P), with optional corners A, B, C and the five display flags, draw the two triangles cut out by the parallels to ABC's sides and measure their six sides against PA, PB and PC. The real core also reports the sorted distances, the triangle-inequality gap and whether P is inside ABC. Both parallel triangles match the three distances; corners and P are validated and P is clamped to the board as on the page.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: NOTE_TRIANGLE };
      },
    },

    propeller_rotation: {
      describe:
        "At the same P, use the core's rotation and midpoint routines to check that a 60-degree turn about P carries A', B', C' onto A'', B'', C'', that PA'A'', PB'B'' and PC'C'' are equilateral, and that the propeller midpoints At, Bt, Ct are the midpoints of PA, PB and PC. Each residual is a measured board-unit distance, not an assumed identity; the applet's own checkbox spelling is 'properller'.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const turn = Math.PI / 3;
        const corners = [
          { name: "A", from: g.first.Ap, to: g.second.Aq },
          { name: "B", from: g.first.Bp, to: g.second.Bq },
          { name: "C", from: g.first.Cp, to: g.second.Cq },
        ];
        const rotation = corners.map(({ name, from, to }) => {
          const image = C.rotate(from, s.P, turn);
          const error = C.dist(image, to);
          const triangleSides = [C.dist(s.P, from), C.dist(s.P, to), C.dist(from, to)];
          return {
            corner: name,
            turnedImage: pt(image),
            target: pt(to),
            error: sig(error),
            holds: error < TOL,
            equilateral: {
              sides: triangleSides.map(num),
              error: sig(Math.max(...triangleSides) - Math.min(...triangleSides)),
              holds: Math.max(...triangleSides) - Math.min(...triangleSides) < TOL,
            },
          };
        });
        const mids = reading(C, s).propeller;
        return {
          P: pt(s.P),
          turnDeg: 60,
          rotation,
          midpoints: mids,
          allMidpointsHold: Object.values(mids).every((m) => m.holds),
          asymmetricPropeller: rotation.every((r) => r.holds && r.equilateral.holds)
            && Object.values(mids).every((m) => m.holds),
          note: NOTE_PROPELLER,
        };
      },
    },

    circumcircle_flattening: {
      describe:
        "Place P on ABC's circumcircle, either directly with P or at an angle in degrees around the core's centre and radius (default -30 degrees, the page's button), then measure PA, PB and PC and the gap longest - (other two). On the circle that gap is zero and Pompeiu's triangle flattens to a line; the same action measures a point at the centre for comparison, where the inequality is strict. Non-finite angles or points are rejected.",
      args: '{"angleDeg":-30}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with P or angleDeg");
        const angleDeg = numArg(args, "angleDeg", -30);
        const around = {
          x: C.CENTRE.x + C.RADIUS * Math.cos((angleDeg * Math.PI) / 180),
          y: C.CENTRE.y + C.RADIUS * Math.sin((angleDeg * Math.PI) / 180),
        };
        const s = readState(C, { ...args, P: args.P ?? around });
        const g = C.compute(s);
        const r = C.residuals(s);
        const inner = C.start({ P: C.CENTRE, show: s.show });
        const ri = C.residuals(inner);
        return {
          P: pt(s.P),
          requestedAngleDeg: args.P === undefined || args.P === null ? num(angleDeg) : null,
          circle: { centre: pt(g.circle.centre), radius: num(g.circle.r) },
          distanceFromCircle: num(C.dist(s.P, g.circle.centre) - g.circle.r),
          lengths: {
            PA: num(g.lengths.PA), PB: num(g.lengths.PB), PC: num(g.lengths.PC),
          },
          longestGap: num(g.longestGap),
          inequality: sig(r.inequality),
          flat: Math.abs(g.longestGap) < TOL && Math.abs(r.inequality) < TOL,
          onCircle: g.onCircle,
          inside: r.inside,
          interiorComparison: {
            P: pt(inner.P),
            inequality: sig(ri.inequality),
            strict: ri.inequality < -TOL,
          },
          note: NOTE_CIRCLE,
        };
      },
    },

    shutrick_angle_identity: {
      describe:
        "Measure the angle at each corner of Pompeiu's triangle at a chosen P and compare it with the matching angle at P minus 60 degrees, using the core's angleAt routine. For P inside ABC all three identities hold to 1e-8 radians; the action also measures a point two radii to the right of the centre, where the angle at A' instead follows 60 degrees minus angle BPC, as a check on the page's unrestricted claim.",
      args: '{"P":[223,105]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const outside = C.start({
          P: { x: C.CENTRE.x + 2 * C.RADIUS, y: C.CENTRE.y },
          show: s.show,
        });
        const go = C.compute(outside);
        const atOutside = angleChecks(C, outside);
        return {
          P: pt(s.P),
          angles: angleChecks(C, s),
          outsideExample: {
            P: pt(outside.P),
            ...atOutside,
            alternativeAtA: {
              description: "angle at A' = 60 degrees - angle BPC",
              expectedDeg: num(deg(Math.PI / 3 - go.angleBPC)),
              gapRad: sig(go.angleAtA - (Math.PI / 3 - go.angleBPC)),
              holds: Math.abs(go.angleAtA - (Math.PI / 3 - go.angleBPC)) < ANGLE_TOL,
            },
          },
          identityHoldsOnlyInside: true,
          note: NOTE_ANGLE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pompeiu 2 state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The page saves the fixed corners, the draggable P, five display flags,
    // the move count and the explored marker.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    show: { ...s.show },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three fixed corners, the dragged point P, the five display flags, the move count and the explored marker. The core rebuilds the parallel-line triangles, their sides PA/PB/PC, the propeller midpoints and the circumcircle gap from those points. "
        + NOTE_TRIANGLE,
    },
  };
}

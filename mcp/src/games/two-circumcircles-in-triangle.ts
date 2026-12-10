/*
 * run_game_logic actions and saved-position reader for Two Circumcircles
 * in a Triangle, Bogomolny's "Two Circumcircles in Triangle".
 *
 * The real core is two-circumcircles-in-triangle/
 * two-circumcircles-in-triangle-core.js, copied into src/generated/cores/
 * at build time; every number below is computed by it. Coordinates are
 * board units of the page's 400 x 300 SVG, with y down.
 *
 * Triangle ABC has a point P on AB, at fraction t from A to B. Circle A
 * is the circumcircle of APC (centre O) and circle B is the circumcircle
 * of BPC (centre O'). The line AO' meets circle A again at M, and CM
 * meets circle B again at D. O lies on AC exactly when O' lies on BC:
 * both happen exactly when angle APC is a right angle, i.e. when P is
 * the foot of the altitude from C. There M is the midpoint of CD
 * (CM = DM) and angles AMC, CMO' and CDB are right angles. MO' is
 * parallel to BD (as line directions) in every position, not only the
 * special one. The page recognises the special position generously:
 * the sum of the distances from O and O' to the midpoints of AC and BC
 * is less than 2 board units.
 *
 * This is an illustration (a demo), so there is no win or loss. The page
 * saves A, B, C, P and t and, when the circles are drawn, also O, Op, M,
 * D, both circles, finished and the options; when they are not drawn it
 * saves the core state itself (with explored). The position reader
 * rebuilds everything derived from A, B, C and t with the core.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; hint: boolean };
type State = { A: Pt; B: Pt; C: Pt; P: Pt; t: number; options: Options; explored: boolean };
type Circle = { c: Pt; r: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  O: Pt; Op: Pt; M: Pt; D: Pt;
  circleA: Circle; circleB: Circle;
  finished: boolean; finishErr: number;
  distOToMidAC: number; distOpToMidBC: number;
  bd: { p: Pt; q: Pt; tangent: boolean };
  lengths: { CM: number; DM: number; BM: number; CD: number; AM: number };
  angles: { APC: number; BPC: number; AMC: number; CMOp: number; CDB: number };
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  HOME_T: number;
  END_TOL: number;
  FINISH_TOL: number;
  start(options?: { names?: boolean; hint?: boolean }): State;
  move(state: State, name: string, p: Pt): State;
  setOption(state: State, name: string, on: boolean): State;
  geometry(state: State): Geometry | null;
  describe(state: State): string;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  angle(v: Pt, p: Pt, q: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  pointAt(a: Pt, b: Pt, t: number): Pt;
  fractionAlong(a: Pt, b: Pt, p: Pt): number;
  pointOnSegmentAB(a: Pt, b: Pt, p: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
};

const core = (): Core =>
  cores["two-circumcircles-in-triangle"].TwoCircumcirclesInTriangleCore as unknown as Core;

const NO_GAME =
  "This is an illustration, so there is no win or loss; the tracker records it as done once explored.";

const round = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Number(p.x.toFixed(6)), y: Number(p.y.toFixed(6)) }
    : null;
const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. Required. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A fraction along AB: finite, not boolean/null/object, between 0 and 1. */
function readFraction(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1) {
    throw new Error(`${label} must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readTs(raw: unknown): number[] {
  if (!Array.isArray(raw)) {
    throw new Error(`argument "ts" must be an array of fractions between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  if (raw.length < 1 || raw.length > 25) {
    throw new Error(`argument "ts" must contain between 1 and 25 fractions, got ${raw.length} values`);
  }
  return raw.map((v, i) => readFraction(v, `argument "ts"[${i}]`));
}

function checkArgs(args: Json, allowed: string[]): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      `arguments must be an object; allowed arguments are ${allowed.join(", ")}`,
    );
  }
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) {
      throw new Error(`unknown argument "${k}"; allowed: ${allowed.join(", ")}`);
    }
  }
  return args;
}

function readOption(args: Json, key: "names" | "hint", current: boolean): boolean {
  const v = args[key];
  if (v === undefined) return current;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * Start at the page's opening picture and move the corners that are given
 * with the core's own move (which clamps A, B and C to the 400 x 300 board,
 * exactly as dragging does), then place P by t or by a point projected
 * onto AB, then apply the names/hint options. Give either t or P, not both.
 */
function buildState(K: Core, args: Json, allowed: string[]): State {
  checkArgs(args, allowed);
  let s = K.start({});
  for (const name of ["A", "B", "C"] as const) {
    if (args[name] !== undefined) {
      s = K.move(s, name, readPoint(args[name], `argument "${name}"`));
    }
  }
  if (args.P !== undefined && args.t !== undefined) {
    throw new Error('give either "t" (P\'s fraction along AB) or "P", not both');
  }
  if (args.t !== undefined) {
    const t = readFraction(args.t, 'argument "t"');
    s = K.move(s, "P", K.pointAt(s.A, s.B, t));
  } else if (args.P !== undefined) {
    s = K.move(s, "P", readPoint(args.P, 'argument "P"'));
  }
  for (const key of ["names", "hint"] as const) {
    if (args[key] !== undefined) {
      s = K.setOption(s, key, readOption(args, key, s.options[key]));
    }
  }
  return s;
}

type Reading = ReturnType<typeof reading>;

/** One geometry() call, shaped for the model; nulls where the core draws nothing. */
function reading(K: Core, s: State) {
  const g = K.geometry(s);
  const midAC = K.midpoint(s.A, s.C);
  const midBC = K.midpoint(s.B, s.C);

  let parallel: boolean | null = null;
  let parallelSin: number | null = null;
  let parallelAngle: number | null = null;
  let midCD: Pt | null = null;
  if (g) {
    midCD = K.midpoint(g.C, g.D);
    // MO' against the drawn hint line: segment BD, or the tangent at D
    // the core substitutes when D is essentially B itself.
    const u = K.sub(g.M, g.Op);
    const v = K.sub(g.bd.q, g.bd.p);
    const lenU = K.dist(g.M, g.Op);
    const lenV = K.dist(g.bd.p, g.bd.q);
    if (lenU > 1e-12 && lenV > 1e-12) {
      const sinAbs = Math.abs(K.cross(u, v)) / (lenU * lenV);
      const cosAbs = Math.min(1, Math.max(-1, Math.abs(K.dot(u, v)) / (lenU * lenV)));
      parallelSin = sig(sinAbs);
      parallelAngle = round(degrees(Math.acos(cosAbs)));
      parallel = sinAbs < 1e-7;
    }
  }

  return {
    drawn: g !== null,
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    t: round(s.t, 9),
    P: pt(g ? g.P : s.P),
    points: {
      O: g ? pt(g.O) : null,
      Op: g ? pt(g.Op) : null,
      M: g ? pt(g.M) : null,
      D: g ? pt(g.D) : null,
    },
    circles: {
      A: { centre: g ? pt(g.circleA.c) : null, radius: g ? round(g.circleA.r) : null },
      B: { centre: g ? pt(g.circleB.c) : null, radius: g ? round(g.circleB.r) : null },
    },
    options: { names: s.options.names, hint: s.options.hint },
    finished: g ? g.finished : false,
    finishTol: K.FINISH_TOL,
    finishErr: g ? round(g.finishErr) : null,
    distOToMidAC: g ? round(g.distOToMidAC) : null,
    distOpToMidBC: g ? round(g.distOpToMidBC) : null,
    midpointAC: pt(midAC),
    midpointBC: pt(midBC),
    centreDistanceToOwnSide: {
      O_to_AC: g ? round(K.distanceToLine(g.O, s.A, s.C)) : null,
      Op_to_BC: g ? round(K.distanceToLine(g.Op, s.B, s.C)) : null,
    },
    anglesDegrees: {
      APC: g ? round(degrees(g.angles.APC)) : null,
      BPC: g ? round(degrees(g.angles.BPC)) : null,
      AMC: g ? round(degrees(g.angles.AMC)) : null,
      CMOp: g ? round(degrees(g.angles.CMOp)) : null,
      CDB: g ? round(degrees(g.angles.CDB)) : null,
    },
    lengths: {
      CM: g ? round(g.lengths.CM) : null,
      DM: g ? round(g.lengths.DM) : null,
      BM: g ? round(g.lengths.BM) : null,
      CD: g ? round(g.lengths.CD) : null,
      AM: g ? round(g.lengths.AM) : null,
      CMminusDM: g ? sig(g.lengths.CM - g.lengths.DM) : null,
    },
    midpointOfCD: {
      point: pt(midCD),
      distanceFromM: g && midCD ? round(K.dist(g.M, midCD)) : null,
    },
    parallelMOprimeToBD: {
      parallel,
      sinAngle: parallelSin,
      smallerAngleDegrees: parallelAngle,
      basedOnHintLine: g ? (g.bd.tangent ? "tangent at D (D is essentially B)" : "segment BD") : null,
    },
    bd: {
      from: g ? pt(g.bd.p) : null,
      to: g ? pt(g.bd.q) : null,
      tangent: g ? g.bd.tangent : null,
    },
    status: K.describe(s),
    result: K.result(s),
  };
}

function diagramNote(r: Reading): string {
  return (
    `Circle A (through A, P, C) has centre O = (${r.points.O!.x}, ${r.points.O!.y}) ` +
    `and radius ${r.circles.A.radius}; circle B (through B, P, C) has centre ` +
    `O' = (${r.points.Op!.x}, ${r.points.Op!.y}) and radius ${r.circles.B.radius}. ` +
    `AO' meets circle A again at M = (${r.points.M!.x}, ${r.points.M!.y}) and CM meets ` +
    `circle B again at D = (${r.points.D!.x}, ${r.points.D!.y}), at t = ${r.t} along AB ` +
    `(angle APC = ${r.anglesDegrees.APC} degrees, BPC = ${r.anglesDegrees.BPC} degrees). ` +
    `The page's finished test adds the distances from O and O' to the midpoints of AC ` +
    `and BC: ${r.distOToMidAC} + ${r.distOpToMidBC} = finishErr ${r.finishErr}, ` +
    `against the tolerance ${r.finishTol}, so finished = ${r.finished} ` +
    `(O is ${r.centreDistanceToOwnSide.O_to_AC} from line AC and O' is ` +
    `${r.centreDistanceToOwnSide.Op_to_BC} from line BC). ` +
    `CM = ${r.lengths.CM} and DM = ${r.lengths.DM} (difference ${r.lengths.CMminusDM}; ` +
    `M is ${r.midpointOfCD.distanceFromM} from the midpoint of CD). ` +
    `MO' against the hint line BD: sin of the angle is ${r.parallelMOprimeToBD.sinAngle}, ` +
    `smaller angle ${r.parallelMOprimeToBD.smallerAngleDegrees} degrees, ` +
    `parallel = ${r.parallelMOprimeToBD.parallel}. ` +
    "The two centres reach their sides together only at the foot of the altitude " +
    "from C (see special_position), where CM = DM; the parallel holds everywhere. " +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    diagram: {
      describe:
        "For triangle ABC with P on AB (corners as [x, y] or { x, y } in the page's 400 x 300 board, y down; omit a corner for the opening picture; give P either as t, its fraction from A to B between 0 and 1, or as a point projected onto AB; optional names/hint booleans for the status wording), run the real core and report the circumcircles of APC and BPC (centres O and O', radii), the constructed points M and D, angles APC/BPC/AMC/CMO'/CDB in degrees, lengths CM/DM/BM/CD/AM, the two centre-to-midpoint distances and their sum against the page's tolerance of 2, and whether MO' is parallel to the hint line BD. A position the core does not draw (P within 2 units of A or B, or a degenerate triangle) is refused with the core's own status text.",
      args: '{"A":[65,240],"B":[340,240],"C":[180,60],"t":0.3}',
      run: (args) => {
        const K = core();
        const s = buildState(K, args, ["A", "B", "C", "P", "t", "names", "hint"]);
        const r = reading(K, s);
        if (!r.drawn) {
          throw new Error(
            `the core draws no circumcircles here: ${r.status} ` +
              "Slide P away from the ends of AB, or move A, B and C so they form a proper, non-collinear triangle.",
          );
        }
        return { ...r, note: diagramNote(r) };
      },
    },

    special_position: {
      describe:
        "For triangle ABC (corners as in diagram; omit a corner for the opening picture; optional names/hint booleans), find where P must stand for both centres to land on their sides at once: the foot of the perpendicular from C to AB, computed with the core's own vector helpers, reported as a fraction t along AB with whether it falls on the segment (only when angles at A and B are acute), the triangle's angles at A, B and C, and a full core reading at the foot when it is strictly inside AB — centres on AC and BC, right angles, CM against DM and M against the midpoint of CD, and the MO' parallel check. When the foot falls outside the segment there is no interior P with both centres exactly on their sides, and atFoot is null.",
      args: '{"A":[60,240],"B":[340,240],"C":[180,60]}',
      run: (args) => {
        const K = core();
        const s0 = buildState(K, args, ["A", "B", "C", "names", "hint"]);
        const A = s0.A, B = s0.B, cPt = s0.C;
        const ab = K.sub(B, A);
        const den = K.dot(ab, ab);
        if (den < 1e-12) {
          throw new Error("A and B coincide, so AB has no direction for P to slide along; move B apart from A.");
        }
        if (Math.abs(K.cross(ab, K.sub(cPt, A))) < 1e-9) {
          throw new Error("A, B and C are collinear or coincident, so they do not form a triangle; move C off the line AB.");
        }
        const tFoot = K.dot(K.sub(cPt, A), ab) / den;
        const footPoint = K.pointAt(A, B, tFoot);
        const onSegment = tFoot >= 0 && tFoot <= 1;
        const strictlyInside = tFoot > 0 && tFoot < 1;
        const angles = {
          atA: round(degrees(K.angle(A, B, cPt))),
          atB: round(degrees(K.angle(B, A, cPt))),
          atC: round(degrees(K.angle(cPt, A, B))),
        };

        let atFoot: Reading | null = null;
        if (strictlyInside) {
          atFoot = reading(K, K.move(s0, "P", footPoint));
        }

        const note = strictlyInside
          ? atFoot && atFoot.drawn
            ? `The foot of the altitude from C is at t = ${round(tFoot, 9)} along AB, ` +
              `P = (${pt(footPoint)!.x}, ${pt(footPoint)!.y}), inside the segment because angles ` +
              `at A (${angles.atA} degrees) and B (${angles.atB} degrees) are acute. There angle ` +
              `APC = ${atFoot.anglesDegrees.APC} degrees and BPC = ${atFoot.anglesDegrees.BPC} degrees, ` +
              `so both centres are on their sides together: O is ${atFoot.centreDistanceToOwnSide.O_to_AC} ` +
              `from line AC and O' is ${atFoot.centreDistanceToOwnSide.Op_to_BC} from line BC, the midpoint ` +
              `distances are ${atFoot.distOToMidAC} and ${atFoot.distOpToMidBC} (finishErr ` +
              `${atFoot.finishErr} against the page tolerance ${atFoot.finishTol}, finished = ${atFoot.finished}). ` +
              `Angles AMC, CMO' and CDB are ${atFoot.anglesDegrees.AMC}, ${atFoot.anglesDegrees.CMOp} and ` +
              `${atFoot.anglesDegrees.CDB} degrees, CM = ${atFoot.lengths.CM} equals DM = ${atFoot.lengths.DM} ` +
              `(difference ${atFoot.lengths.CMminusDM}; M is ${atFoot.midpointOfCD.distanceFromM} from the ` +
              `midpoint of CD, so M is the midpoint), and MO' is parallel to BD ` +
              `(sin of angle ${atFoot.parallelMOprimeToBD.sinAngle}). BM = ${atFoot.lengths.BM} need not equal DM. ${NO_GAME}`
            : `The foot is at t = ${round(tFoot, 9)}, inside the segment, but the core draws nothing there ` +
              `(${atFoot ? atFoot.status : "no reading"}), because the foot is within ${K.END_TOL} board units ` +
              "of an end of AB. " +
              NO_GAME
          : `The foot of the altitude from C is at t = ${round(tFoot, 9)} along the line AB, outside the ` +
              `segment itself (clamped to t = ${round(K.fractionAlong(A, B, cPt), 9)} on the segment), so no P ` +
              `inside AB is the foot and no interior position puts both centres exactly on their sides: ` +
              `angles at A and B are ${angles.atA} and ${angles.atB} degrees, and the foot falls inside the ` +
              "segment only when both are acute. Use slide_p to sample the finish error along AB. " +
              NO_GAME;

        return {
          triangle: { A: pt(A), B: pt(B), C: pt(cPt) },
          foot: {
            tAlongAB: round(tFoot, 9),
            point: pt(footPoint),
            onSegment: onSegment,
            strictlyInsideSegment: strictlyInside,
            clampedTOnSegment: round(K.fractionAlong(A, B, cPt), 9),
            clampedPointOnSegment: pt(K.pointOnSegmentAB(A, B, cPt)),
          },
          triangleAnglesDegrees: angles,
          atFoot,
          note,
        };
      },
    },

    slide_p: {
      describe:
        "For triangle ABC (corners as in diagram; omit a corner for the opening picture) and an array ts of 1 to 25 fractions along AB, run the real core at each sampled P (projected onto AB) and report, per sample, whether the circles are drawn, the finished flag and finishErr, both centre-to-midpoint distances, angles APC and BPC in degrees, CM and DM with their difference, M's distance from the midpoint of CD, and the MO'-to-BD parallel check (sin of the angle); it also names the sampled t with the least finishErr. The exact foot is special_position's job — this samples it, so the least sampled error is at the sample nearest the foot, while the parallel check holds at every drawn sample.",
      args: '{"A":[60,240],"B":[340,240],"C":[200,60],"ts":[0.1,0.3,0.5,0.7,0.9]}',
      run: (args) => {
        const K = core();
        const s0 = buildState(K, args, ["A", "B", "C", "ts", "names", "hint"]);
        const ts = readTs(args.ts);
        const rows = ts.map((t) => {
          const r = reading(K, K.move(s0, "P", K.pointAt(s0.A, s0.B, t)));
          return {
            t: r.t,
            P: r.P,
            drawn: r.drawn,
            finished: r.finished,
            finishErr: r.finishErr,
            distOToMidAC: r.distOToMidAC,
            distOpToMidBC: r.distOpToMidBC,
            angleAPCDegrees: r.anglesDegrees.APC,
            angleBPCDegrees: r.anglesDegrees.BPC,
            CM: r.lengths.CM,
            DM: r.lengths.DM,
            CMminusDM: r.lengths.CMminusDM,
            distanceMToMidpointCD: r.midpointOfCD.distanceFromM,
            parallelMOprimeToBD: r.parallelMOprimeToBD,
            status: r.status,
          };
        });
        const drawnRows = rows.filter(
          (r): r is typeof r & { finishErr: number } => r.drawn && r.finishErr !== null,
        );
        const least = drawnRows.length
          ? drawnRows.reduce((best, r) => (r.finishErr < (best.finishErr as number) ? r : best))
          : null;
        const allParallel =
          drawnRows.length > 0 && drawnRows.every((r) => r.parallelMOprimeToBD.parallel === true);
        const note =
          `Sampled ${rows.length} position${rows.length === 1 ? "" : "s"} of P along AB ` +
          `(${drawnRows.length} drawn). ` +
          (least
            ? `The least finishErr among the samples is ${least.finishErr} at t = ${least.t}, the sample ` +
              "nearest the foot of the altitude from C, where (and only where) both centre-to-midpoint " +
              "distances vanish together and CM = DM. "
            : "No sampled position is drawn by the core. ") +
          `MO' is parallel to the hint line BD at every drawn sample: ${allParallel} ` +
          `(compare the sinAngle values, all near 0). Away from the foot CM and DM differ ` +
          `(CMminusDM away from 0) and the angles AMC/CMO'/CDB are not all right angles. ${NO_GAME}`;
        return {
          triangle: { A: pt(s0.A), B: pt(s0.B), C: pt(s0.C) },
          rows,
          sampledLeastFinishError: least
            ? { t: least.t, finishErr: least.finishErr, finished: least.finished }
            : null,
          parallelAtEveryDrawnSample: drawnRows.length > 0 ? allParallel : null,
          note,
        };
      },
    },
  };
}

/** Echo the saved fields, then rebuild the derived reading with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Two Circumcircles In Triangle state version ${stateVersion}; this reader handles version 1`,
    );
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `malformed saved position: state must be an object with A, B, C and t or P, got ${JSON.stringify(state)}`,
    );
  }
  const K = core();
  const A = readPoint(state.A, "saved A");
  const B = readPoint(state.B, "saved B");
  const cPt = readPoint(state.C, "saved C");

  // t is authoritative (the core's geometry derives P from it); a saved P
  // alone is projected onto AB with the core's own fractionAlong. A saved
  // P, when present at all, must still be a readable point.
  const savedP = state.P !== undefined ? readPoint(state.P, "saved P") : null;
  let tUsed: number;
  if (state.t !== undefined) {
    tUsed = readFraction(state.t, 'saved "t"');
  } else if (savedP) {
    tUsed = K.fractionAlong(A, B, savedP);
  } else {
    throw new Error('malformed saved position: neither "t" nor "P" is saved, so P\'s place on AB is unknown');
  }

  let names = true;
  let hint = false;
  if (state.options !== undefined) {
    if (!state.options || typeof state.options !== "object" || Array.isArray(state.options)) {
      throw new Error(
        `malformed saved position: "options" must be an object with names/hint booleans, got ${JSON.stringify(state.options)}`,
      );
    }
    const o = state.options as Json;
    names = readOption({ names: o.names }, "names", names);
    hint = readOption({ hint: o.hint }, "hint", hint);
  }
  let explored = false;
  if (state.explored !== undefined) {
    if (typeof state.explored !== "boolean") {
      throw new Error(
        `malformed saved position: "explored" must be true or false, got ${JSON.stringify(state.explored)}`,
      );
    }
    explored = state.explored;
  }

  const rebuilt: State = {
    A, B, C: cPt,
    P: K.pointAt(A, B, tUsed),
    t: tUsed,
    options: { names, hint },
    explored,
  };
  const r = reading(K, rebuilt);
  const saved = {
    A: pt(A),
    B: pt(B),
    C: pt(cPt),
    P: pt(savedP ?? rebuilt.P),
    t: round(tUsed, 9),
    options: { names, hint },
    explored: state.explored !== undefined ? explored : null,
  };

  if (!r.drawn) {
    return {
      ...state,
      stateVersion,
      savedReadable: true,
      saved,
      valid: false,
      drawn: false,
      triangle: r.triangle,
      t: r.t,
      P: r.P,
      finished: false,
      finishErr: null,
      status: r.status,
      result: r.result,
      note:
        "Track.state saved A, B, C, P and t (plus the core's explored flag when nothing is drawn). " +
        `Rebuilt from A, B, C and t with the core, P falls within the core's end tolerance or the ` +
        `triangle is degenerate, so the core draws no circumcircles here: ${r.status} ` +
        NO_GAME,
    };
  }

  const note =
    "Track.state saved A, B, C, P and t and, when the circles are drawn, the derived O, O', M, D, " +
    "both circles, finished and options (the explored flag is only saved on the not-drawn branch, " +
    "so result here follows the saved flag when there is one). Everything derived was rebuilt from " +
    `A, B, C and t alone with the core's geometry (P = pointAt(A, B, t)); the saved derived points ` +
    `were not trusted. At t = ${r.t} the core gives finished = ${r.finished}: finishErr = ` +
    `${r.finishErr} is the sum of the centre-to-midpoint distances ${r.distOToMidAC} (O to the ` +
    `midpoint of AC) and ${r.distOpToMidBC} (O' to the midpoint of BC), against the page tolerance ` +
    `${r.finishTol}; O is ${r.centreDistanceToOwnSide.O_to_AC} from line AC and O' is ` +
    `${r.centreDistanceToOwnSide.Op_to_BC} from line BC. Angles APC and BPC are ` +
    `${r.anglesDegrees.APC} and ${r.anglesDegrees.BPC} degrees (both 90 only at the foot of the ` +
    `altitude from C, the one place both centres land on their sides together); CM = ` +
    `${r.lengths.CM}, DM = ${r.lengths.DM} (difference ${r.lengths.CMminusDM}; M is ` +
    `${r.midpointOfCD.distanceFromM} from the midpoint of CD, so CM = DM exactly only at that foot). ` +
    `MO' is parallel to the hint line BD here too: sin of the angle is ` +
    `${r.parallelMOprimeToBD.sinAngle}, parallel = ${r.parallelMOprimeToBD.parallel}, and that parallel ` +
    `holds at every position of P. ${NO_GAME}`;

  return {
    ...state,
    stateVersion,
    savedReadable: true,
    saved,
    valid: true,
    drawn: true,
    triangle: r.triangle,
    t: r.t,
    P: r.P,
    points: r.points,
    circles: r.circles,
    finished: r.finished,
    finishErr: r.finishErr,
    finishTol: r.finishTol,
    distOToMidAC: r.distOToMidAC,
    distOpToMidBC: r.distOpToMidBC,
    midpointAC: r.midpointAC,
    midpointBC: r.midpointBC,
    centreDistanceToOwnSide: r.centreDistanceToOwnSide,
    anglesDegrees: r.anglesDegrees,
    lengths: r.lengths,
    midpointOfCD: r.midpointOfCD,
    parallelMOprimeToBD: r.parallelMOprimeToBD,
    bd: r.bd,
    options: r.options,
    status: r.status,
    result: r.result,
    note,
  };
}

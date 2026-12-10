/*
 * run_game_logic actions and saved-position reader for Two Equilateral Bumps,
 * Bogomolny's illustration of a problem suggested by Bui Quang Tuan.
 *
 * A and C are fixed (70, 255) and (350, 255) on the page's 440 x 290 board;
 * B slides along AC, 10 units short of each end. On AB and BC sit the
 * equilateral triangles XAB and YBC, and ten named points — B, M = AY ∩ CX,
 * the midpoints Q of AC, L of CX, K of AY, N of BX and P of BY, the centre U
 * of triangle ACD (D = AX ∩ CY), and V = S′Q ∩ SP, W = T′Q ∩ TN — all lie on
 * one circle, the circle through B, K and P whose centre is the midpoint of
 * BU. This is an illustration, so there is no win or loss.
 *
 * The real core is two-equilateral-bumps/two-equilateral-bumps-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it (start/move for the page's clamping of B, geometry/compute
 * for the points and circles, describe for the status line). See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Options = { names: boolean; premises: boolean; hint1: boolean; hint2: boolean; hint3: boolean };
type State = { A: Pt; B: Pt; C: Pt; options: Options; explored: boolean };
type Geom = {
  A: Pt; B: Pt; C: Pt; X: Pt; Y: Pt; K: Pt; L: Pt; M: Pt; N: Pt; P: Pt; Q: Pt;
  S: Pt; T: Pt; U: Pt; V: Pt; W: Pt; Sp: Pt; Tp: Pt; D: Pt; Xp: Pt; Yp: Pt;
  circle: Circle; circleABX: Circle; circleBCY: Circle; ten: Pt[];
};
type Core = {
  A_HOME: Pt; C_HOME: Pt; END_GAP: number;
  start(options?: Partial<Options>): State;
  move(state: State, name: string, p: Pt): State;
  setOption(state: State, name: string, on: boolean): State;
  clampB(p: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  angleDeg(v: Pt, p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  geometry(state: State): Geom | null;
  compute(a: Pt, b: Pt, c: Pt): Geom | null;
  describe(state: State): string;
  result(state: State): null;
};

const core = (): Core =>
  // Cast through a record: the generated cores map gains this slug only when
  // the parent adds it to CORE_GLOBALS and rebuilds, and the cast keeps this
  // file typechecking before and after that rebuild.
  (cores as unknown as Record<string, { TwoEquilateralBumpsCore: Core }>)["two-equilateral-bumps"]
    .TwoEquilateralBumpsCore;

const NO_GAME = "This is an illustration, so there is no win or loss; the tracker records exploration once B has been dragged or a box ticked.";
const TEN_NAMES = ["B", "M", "Q", "L", "K", "N", "P", "U", "V", "W"] as const;
const POINT_NAMES = [
  "A", "B", "C", "X", "Y", "K", "L", "M", "N", "P", "Q", "S", "T", "U", "V", "W", "Sp", "Tp", "D", "Xp", "Yp",
] as const;
const OPTION_NAMES = ["names", "premises", "hint1", "hint2", "hint3"] as const;

const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** B given as a bare x on AC or as a point; the core's move() puts it on AC. */
function readB(raw: unknown, label: string, y: number): Pt {
  if (typeof raw === "number" || (typeof raw === "string" && raw.trim() !== "" && Number.isFinite(Number(raw)))) {
    return { x: coord(raw, label), y };
  }
  return readPoint(raw, label);
}

function readStateOptions(C: Core, raw: unknown, label: string): Options {
  const base = C.start({}).options;
  if (raw === undefined || raw === null) return { ...base };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label} must be an object with boolean values for ${OPTION_NAMES.join(", ")}`);
  }
  const o = raw as Json;
  const out = { ...base };
  for (const name of OPTION_NAMES) {
    if (o[name] !== undefined) {
      if (typeof o[name] !== "boolean") {
        throw new Error(`${label}."${name}" must be true or false, got ${JSON.stringify(o[name])}`);
      }
      out[name] = o[name] as boolean;
    }
  }
  return out;
}

function applyOptionsArg(C: Core, state: State, raw: unknown): State {
  if (raw === undefined || raw === null) return state;
  const opts = readStateOptions(C, raw, 'argument "options"');
  let s = state;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    for (const name of OPTION_NAMES) {
      if ((raw as Json)[name] !== undefined) s = C.setOption(s, name, opts[name]);
    }
  }
  return s;
}

/**
 * Start at the page's opening picture and put B where it is asked to go:
 * "b" (an x coordinate on AC, or a point), "B" (a point), or "t" (the
 * fraction of the way from A to C). The core's move() clamps B onto the
 * page segment, 10 units short of A and of C, as the page does.
 */
function buildState(C: Core, args: Json) {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object giving B as "b", "B" or "t", with optional "options"');
  }
  let s = applyOptionsArg(C, C.start({}), args.options);
  const given = (["b", "B", "t"] as const).filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length > 1) {
    throw new Error(`give only one of "b", "B" and "t", got ${given.map((k) => `"${k}"`).join(", ")}`);
  }
  let requestedB: Pt | null = null;
  let requestedT: number | null = null;
  if (args.t !== undefined && args.t !== null) {
    if (typeof args.t === "boolean" || typeof args.t === "object") {
      throw new Error(`argument "t" must be a fraction between 0 and 1, got ${JSON.stringify(args.t)}`);
    }
    const t = Number(args.t);
    if (!Number.isFinite(t) || t < 0 || t > 1) {
      throw new Error(`argument "t" must be a fraction between 0 and 1 along AC, got ${JSON.stringify(args.t)}`);
    }
    requestedT = t;
    requestedB = { x: s.A.x + t * (s.C.x - s.A.x), y: s.A.y };
  } else if (args.b !== undefined && args.b !== null) {
    requestedB = readB(args.b, 'argument "b"', s.A.y);
  } else if (args.B !== undefined && args.B !== null) {
    requestedB = readB(args.B, 'argument "B"', s.A.y);
  }
  let bWasClamped = false;
  if (requestedB) {
    const moved = C.move(s, "B", requestedB);
    bWasClamped = C.dist(moved.B, requestedB) > 1e-9;
    s = moved;
  }
  return { state: s, requestedB, requestedT, bWasClamped };
}

type Reading = ReturnType<typeof reading>;

/** One geometry() call, shaped for the model: every claim re-measured. */
function reading(C: Core, state: State) {
  const g = C.geometry(state);
  if (!g) {
    throw new Error(
      "the Two Equilateral Bumps core cannot build this picture (a needed line is parallel to another, " +
      "or a circle is degenerate); A, B and C as saved do not give the page's configuration with B on AC",
    );
  }
  const d = (p: Pt, q: Pt): number => C.dist(p, q);
  const lineDist = (p: Pt, a: Pt, b: Pt): number => {
    const v = C.sub(b, a);
    const n = Math.hypot(v.x, v.y);
    return n ? Math.abs(C.cross(C.sub(p, a), v)) / n : d(p, a);
  };
  const parallel = (p: Pt, q: Pt, r: Pt, s2: Pt): boolean => {
    const u = C.sub(q, p), v = C.sub(s2, r);
    const den = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    return den > 0 && Math.abs(C.cross(u, v)) / den < 1e-9;
  };
  /** Angle at a vertex, or null when a point has merged into the vertex. */
  const angle = (v: Pt, p: Pt, q: Pt): number | null =>
    d(v, p) < 1e-9 || d(v, q) < 1e-9 ? null : round(C.angleDeg(v, p, q));
  const sideSpread = (p: Pt, q: Pt, r: Pt): number => {
    const sides = [d(p, q), d(q, r), d(r, p)];
    return Math.max(...sides) - Math.min(...sides);
  };
  const circleInfo = (circ: Circle) => ({ centre: pt(circ.c), radius: round(circ.r) });

  const tenPoints = Object.fromEntries(TEN_NAMES.map((name) => [name, pt(g[name])]));
  const residuals = Object.fromEntries(
    TEN_NAMES.map((name) => [name, sig(d(g[name], g.circle.c) - g.circle.r)]),
  );
  const residualValues = TEN_NAMES.map((name) => Math.abs(d(g[name], g.circle.c) - g.circle.r));
  const maxAbsTenResidual = Math.max(...residualValues);
  const mergedTenPairs: Array<{ pair: [string, string]; distance: number }> = [];
  for (let i = 0; i < TEN_NAMES.length; i++) {
    for (let j = i + 1; j < TEN_NAMES.length; j++) {
      const dist = d(g[TEN_NAMES[i]], g[TEN_NAMES[j]]);
      if (dist <= 1e-6) mergedTenPairs.push({ pair: [TEN_NAMES[i], TEN_NAMES[j]], distance: sig(dist) as number });
    }
  }
  const distinctTen = new Set(g.ten.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`)).size;
  const ac = C.sub(g.C, g.A);
  const acLen2 = ac.x * ac.x + ac.y * ac.y;
  const ab = C.sub(g.B, g.A);
  const fractionAlongAC = acLen2 > 0 ? round((ab.x * ac.x + ab.y * ac.y) / acLen2, 9) : null;
  const distFromLineAC = lineDist(g.B, g.A, g.C);
  const midpointBU = C.midpoint(g.B, g.U);
  const xpYpMid = C.midpoint(g.Xp, g.Yp);
  const vXp = C.sub(g.Xp, g.A);
  const perpDotXp = (() => {
    const den = Math.hypot(vXp.x, vXp.y) * Math.hypot(ac.x, ac.y);
    return den > 0 ? sig(Math.abs(vXp.x * ac.x + vXp.y * ac.y) / den) : null;
  })();
  const vYp = C.sub(g.Yp, g.C);
  const perpDotYp = (() => {
    const den = Math.hypot(vYp.x, vYp.y) * Math.hypot(ac.x, ac.y);
    return den > 0 ? sig(Math.abs(vYp.x * ac.x + vYp.y * ac.y) / den) : null;
  })();
  const spreadXAB = sideSpread(g.A, g.B, g.X);
  const spreadYBC = sideSpread(g.B, g.C, g.Y);
  const spreadACD = sideSpread(g.A, g.C, g.D);

  return {
    A: pt(g.A), B: pt(g.B), C: pt(g.C),
    bPosition: {
      B: pt(g.B),
      distanceFromA: round(d(g.B, g.A)),
      distanceToC: round(d(g.B, g.C)),
      fractionAlongAC,
      distanceFromLineAC: sig(distFromLineAC),
      onSegmentAC:
        fractionAlongAC !== null && fractionAlongAC >= -1e-9 && fractionAlongAC <= 1 + 1e-9 && distFromLineAC < 1e-6,
      sideOfMidpoint:
        fractionAlongAC === null ? null
          : fractionAlongAC < 0.5 - 1e-9 ? "A side of Q"
            : fractionAlongAC > 0.5 + 1e-9 ? "C side of Q" : "at Q, the midpoint of AC",
    },
    bumps: {
      XAB: { AB: round(d(g.A, g.B)), AX: round(d(g.A, g.X)), BX: round(d(g.B, g.X)), sideSpread: round(spreadXAB) },
      YBC: { BC: round(d(g.B, g.C)), BY: round(d(g.B, g.Y)), CY: round(d(g.C, g.Y)), sideSpread: round(spreadYBC) },
      equilateral: spreadXAB < 1e-6 && spreadYBC < 1e-6,
    },
    ayVsXc: {
      AY: round(d(g.A, g.Y)), XC: round(d(g.X, g.C)),
      difference: sig(d(g.A, g.Y) - d(g.X, g.C)),
      equal: Math.abs(d(g.A, g.Y) - d(g.X, g.C)) < 1e-6,
    },
    points: Object.fromEntries(POINT_NAMES.map((name) => [name, pt(g[name])])),
    tenPoints,
    mainCircle: circleInfo(g.circle),
    residuals,
    maxAbsTenResidual: sig(maxAbsTenResidual),
    allTenOnCircle: maxAbsTenResidual <= 1e-6,
    distinctTen,
    mergedTenPairs,
    centreCheck: {
      midpointOfBU: pt(midpointBU),
      centreToMidpointOfBU: sig(d(g.circle.c, midpointBU)),
      centreIsMidpointOfBU: d(g.circle.c, midpointBU) < 1e-6,
    },
    angles: {
      AMX: angle(g.M, g.A, g.X),
      KQL: angle(g.Q, g.K, g.L),
      PVQ: angle(g.V, g.P, g.Q),
      QWN: angle(g.W, g.Q, g.N),
      NBP: angle(g.B, g.N, g.P),
      LPK: angle(g.P, g.L, g.K),
      NKP: angle(g.K, g.N, g.P),
      KML: angle(g.M, g.K, g.L),
      BNU: angle(g.N, g.B, g.U),
      BPU: angle(g.P, g.B, g.U),
    },
    midlines: {
      parallels: {
        LQparallelAX: parallel(g.L, g.Q, g.A, g.X),
        KQparallelCY: parallel(g.K, g.Q, g.C, g.Y),
        NLparallelAC: parallel(g.N, g.L, g.A, g.C),
        KPparallelAB: parallel(g.K, g.P, g.A, g.B),
        SprimeQparallelXC: parallel(g.Sp, g.Q, g.X, g.C),
        SPparallelAY: parallel(g.S, g.P, g.A, g.Y),
        TprimeQparallelAY: parallel(g.Tp, g.Q, g.A, g.Y),
        TNparallelXC: parallel(g.T, g.N, g.X, g.C),
      },
      collinearityDistances: {
        S_fromLineKN: sig(lineDist(g.S, g.K, g.N)),
        T_fromLineLP: sig(lineDist(g.T, g.L, g.P)),
        M_fromLineXpYp: sig(lineDist(g.M, g.Xp, g.Yp)),
        N_fromLineAU: sig(lineDist(g.N, g.A, g.U)),
        P_fromLineCU: sig(lineDist(g.P, g.C, g.U)),
      },
      trapezoidKNLP: {
        NLparallelKP: parallel(g.N, g.L, g.K, g.P),
        KN: round(d(g.K, g.N)),
        LP: round(d(g.L, g.P)),
        legsEqual: Math.abs(d(g.K, g.N) - d(g.L, g.P)) < 1e-6,
      },
    },
    hintCircles: {
      circleABX: { ...circleInfo(g.circleABX), mMinusRadius: sig(d(g.M, g.circleABX.c) - g.circleABX.r), xpMinusRadius: sig(d(g.Xp, g.circleABX.c) - g.circleABX.r) },
      circleBCY: { ...circleInfo(g.circleBCY), mMinusRadius: sig(d(g.M, g.circleBCY.c) - g.circleBCY.r), ypMinusRadius: sig(d(g.Yp, g.circleBCY.c) - g.circleBCY.r) },
      mOnBothCircles: Math.abs(d(g.M, g.circleABX.c) - g.circleABX.r) < 1e-6 && Math.abs(d(g.M, g.circleBCY.c) - g.circleBCY.r) < 1e-6,
      xpDotWithAC_perpendicularAtA: perpDotXp,
      ypDotWithAC_perpendicularAtC: perpDotYp,
    },
    xpYpLine: {
      midpointOfXpYp: pt(xpYpMid),
      midpointToU: sig(d(xpYpMid, g.U)),
      uIsMidpointOfXpYp: d(xpYpMid, g.U) < 1e-6,
    },
    du: {
      D: pt(g.D),
      U: pt(g.U),
      triangleACD: { AC: round(d(g.A, g.C)), AD: round(d(g.A, g.D)), CD: round(d(g.C, g.D)), sideSpread: round(spreadACD) },
      uDistances: { toA: round(d(g.U, g.A)), toC: round(d(g.U, g.C)), toD: round(d(g.U, g.D)) },
      uIsCentreOfACD: spreadACD < 1e-6 && Math.abs(d(g.U, g.A) - d(g.U, g.D)) < 1e-6 && Math.abs(d(g.U, g.C) - d(g.U, g.D)) < 1e-6,
    },
    status: C.describe(state),
    options: { ...state.options },
    explored: state.explored,
    result: C.result(state),
  };
}

function mainNote(r: Reading): string {
  const merges = r.mergedTenPairs.length
    ? ` Some of the ten names coincide here (${r.mergedTenPairs.map((m) => m.pair.join("=")).join(", ")}), leaving ${r.distinctTen} distinct points; angles at merged points are reported as null.`
    : " The ten names are ten distinct points here.";
  return (
    `With B at (${r.bPosition.B!.x}, ${r.bPosition.B!.y}), fraction ${r.bPosition.fractionAlongAC} along AC ` +
    `(${r.bPosition.sideOfMidpoint}), the core's red circle has centre (${r.mainCircle.centre!.x}, ${r.mainCircle.centre!.y}) ` +
    `and radius ${r.mainCircle.radius}. Every one of B, M, Q, L, K, N, P, U, V, W is that far from the centre ` +
    `up to a residual of at most ${r.maxAbsTenResidual}, so allTenOnCircle=${r.allTenOnCircle}; the centre is the ` +
    `midpoint of BU to within ${r.centreCheck.centreToMidpointOfBU}. The bumps are equilateral ` +
    `(side spreads ${r.bumps.XAB.sideSpread} and ${r.bumps.YBC.sideSpread}), AY = ${r.ayVsXc.AY} equals ` +
    `XC = ${r.ayVsXc.XC}, and the crossing angle AMX is ${r.angles.AMX} degrees.` + merges +
    ` Status line: "${r.status}". ` + NO_GAME
  );
}

function hintsNote(r: Reading): string {
  return (
    `Hint 2: the circumcircle of ABX and the circumcircle of BCY meet again at M besides B ` +
    `(mOnBothCircles=${r.hintCircles.mOnBothCircles}, residuals ${r.hintCircles.circleABX.mMinusRadius} and ` +
    `${r.hintCircles.circleBCY.mMinusRadius}); the lines AY and CX cross at AMX=${r.angles.AMX} degrees, and ` +
    `AY=${r.ayVsXc.AY} equals XC=${r.ayVsXc.XC} by the 60-degree rotation about B. ` +
    `Hint 1: K, N, S are collinear (S is ${r.midlines.collinearityDistances.S_fromLineKN} off line KN) and ` +
    `L, P, T are collinear (T is ${r.midlines.collinearityDistances.T_fromLineLP} off line LP); KNLP is a ` +
    `trapezoid with NL parallel KP=${r.midlines.trapezoidKNLP.NLparallelKP} and legs KN=${r.midlines.trapezoidKNLP.KN}, ` +
    `LP=${r.midlines.trapezoidKNLP.LP}. Hint 3: D is the apex of the equilateral triangle on AC ` +
    `(AC=${r.du.triangleACD.AC}, AD=${r.du.triangleACD.AD}, CD=${r.du.triangleACD.CD}), U is its centre, ` +
    `N lies on AU and P on CU, and angles BNU and BPU are ${r.angles.BNU} and ${r.angles.BPU} degrees, so BU is ` +
    `a diameter of the red circle. X′ lies on the perpendicular to AC at A (dot with AC-direction ` +
    `${r.hintCircles.xpDotWithAC_perpendicularAtA}), Y′ on the perpendicular at C (${r.hintCircles.ypDotWithAC_perpendicularAtC}), ` +
    `X′, M and Y′ are collinear (M is ${r.midlines.collinearityDistances.M_fromLineXpYp} off line X′Y′), and U is the ` +
    `midpoint of X′Y′ to within ${r.xpYpLine.midpointToU}. All ten points are on the red circle: ` +
    `max residual ${r.maxAbsTenResidual}. Status line: "${r.status}". ` + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    ten_on_circle: {
      describe:
        "Place B on AC — give \"b\" as its x coordinate on the page (A is at x=70, C at x=350, y=255) or as an [x, y] point, \"B\" as a point, or \"t\" as the fraction of the way from A to C, with optional boolean \"options\" (names, premises, hint1, hint2, hint3) — and run the real core, which clamps B onto AC 10 units short of each end. It builds the equilateral bumps XAB and YBC and reports all ten named points (B, M, Q, L, K, N, P, U, V, W), the red circle through B, K and P, each point's distance-from-centre minus radius residual, the largest residual, how many of the ten are distinct and which coincide, the centre checked against the midpoint of BU, the equilateral side spreads, AY against XC, key angles (null where points merge), B's fraction along AC and side of the midpoint, and the core's status line.",
      args: '{"b":271}',
      run: (args) => {
        const C = core();
        const { state, requestedB, requestedT, bWasClamped } = buildState(C, args);
        const r = reading(C, state);
        return {
          ...r,
          requestedB: pt(requestedB),
          requestedT,
          bWasClamped,
          note: mainNote(r),
        };
      },
    },

    hints_and_circles: {
      describe:
        "For the same placement of B as ten_on_circle (\"b\", \"B\" or \"t\", plus optional \"options\"), report the three hints measured by the real core: the circumcircles of ABX and BCY meeting again at M besides B (Hint 2), with X′ and Y′ as the second meetings of the perpendiculars to AC at A and C; the midline parallels and the collinearities K-N-S and L-P-T and the trapezoid KNLP (Hint 1); and D, the apex of the equilateral triangle on AC, with its centre U, N on AU, P on CU, right angles BNU and BPU, and X′-M-Y′ collinear with U the midpoint of X′Y′ (Hint 3). Also echoes the ten-on-a-circle residuals and the status line for the options chosen.",
      args: '{"b":271,"options":{"hint2":true,"hint3":true}}',
      run: (args) => {
        const C = core();
        const { state, requestedB, requestedT, bWasClamped } = buildState(C, args);
        const r = reading(C, state);
        return {
          B: r.B,
          bPosition: r.bPosition,
          requestedB: pt(requestedB),
          requestedT,
          bWasClamped,
          bumps: r.bumps,
          ayVsXc: r.ayVsXc,
          angles: r.angles,
          midlines: r.midlines,
          hintCircles: r.hintCircles,
          xpYpLine: r.xpYpLine,
          du: r.du,
          mainCircle: r.mainCircle,
          allTenOnCircle: r.allTenOnCircle,
          maxAbsTenResidual: r.maxAbsTenResidual,
          distinctTen: r.distinctTen,
          options: r.options,
          status: r.status,
          note: hintsNote(r),
        };
      },
    },

    sweep_b: {
      describe:
        "Slide B through several positions in one call: give \"positions\" as an array of B x-coordinates (or points) on the page's AC, or \"ts\" as fractions along AC, omitting both for a default sweep. For each position the real core is run and reports the (clamped) B actually used, its fraction along AC, whether all ten named points lie on the red circle and the largest residual, how many of the ten are distinct and which name pairs coincide (the merges at B=Q and where M meets K or L), the circle centre and radius, and the fixed points D and U. The summary checks the ten-on-a-circle claim at every position and that D and U never move.",
      args: '{"positions":[120,210,271,340]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with "positions" or "ts"');
        }
        const hasPositions = args.positions !== undefined && args.positions !== null;
        const hasTs = args.ts !== undefined && args.ts !== null;
        if (hasPositions && hasTs) throw new Error('give only one of "positions" and "ts"');
        let requested: Pt[];
        if (hasTs) {
          if (!Array.isArray(args.ts) || args.ts.length === 0) throw new Error('argument "ts" must be a non-empty array of fractions between 0 and 1');
          if (args.ts.length > 50) throw new Error('argument "ts" has too many entries (at most 50)');
          requested = (args.ts as unknown[]).map((raw, i) => {
            if (typeof raw === "boolean" || typeof raw === "object" || raw === null) {
              throw new Error(`argument "ts"[${i}] must be a fraction between 0 and 1, got ${JSON.stringify(raw)}`);
            }
            const t = Number(raw);
            if (!Number.isFinite(t) || t < 0 || t > 1) {
              throw new Error(`argument "ts"[${i}] must be a fraction between 0 and 1, got ${JSON.stringify(raw)}`);
            }
            return { x: C.A_HOME.x + t * (C.C_HOME.x - C.A_HOME.x), y: C.A_HOME.y };
          });
        } else {
          const list = hasPositions ? args.positions : [120, 210, 271, 340];
          if (!Array.isArray(list) || list.length === 0) throw new Error('argument "positions" must be a non-empty array of B x-coordinates or points');
          if (list.length > 50) throw new Error('argument "positions" has too many entries (at most 50)');
          requested = list.map((raw, i) => readB(raw, `argument "positions"[${i}]`, C.A_HOME.y));
        }
        const summaries = requested.map((req) => {
          const state = C.move(C.start({}), "B", req);
          const r = reading(C, state);
          return {
            requestedB: pt(req),
            bWasClamped: C.dist(state.B, req) > 1e-9,
            B: r.B,
            fractionAlongAC: r.bPosition.fractionAlongAC,
            onSegmentAC: r.bPosition.onSegmentAC,
            allTenOnCircle: r.allTenOnCircle,
            maxAbsTenResidual: r.maxAbsTenResidual,
            distinctTen: r.distinctTen,
            mergedTenPairs: r.mergedTenPairs,
            mainCircle: r.mainCircle,
            centreIsMidpointOfBU: r.centreCheck.centreIsMidpointOfBU,
            angleKML: r.angles.KML,
            D: r.du.D,
            U: r.du.U,
          };
        });
        const first = summaries[0];
        const fixed = (key: "D" | "U"): boolean =>
          summaries.every((s) => s[key] && first[key] && C.dist(s[key] as Pt, first[key] as Pt) <= 1e-6);
        const uAndDFixed = fixed("U") && fixed("D");
        return {
          count: summaries.length,
          positions: summaries,
          allTenOnCircleEverywhere: summaries.every((s) => s.allTenOnCircle),
          uAndDFixedAcrossSweep: uAndDFixed,
          note:
            `At every swept position the ten named points lie on the red circle (allTenOnCircleEverywhere=${summaries.every((s) => s.allTenOnCircle)}), ` +
            `and D and U do not move (uAndDFixedAcrossSweep=${uAndDFixed}): D is the apex of the equilateral triangle on the fixed AC and U its centre. ` +
            "Watch distinctTen drop where names merge — at B=Q (x=210 on the page, fraction 0.5) and at the two positions where M coincides with K or L. " +
            NO_GAME,
        };
      },
    },
  };
}

/**
 * Echo the saved fields, then rebuild the picture from the saved A, B and C
 * with the core and re-measure it. The page saves the computed points and
 * circles as well as A, B, C and the options; only A, B and C (and options)
 * are needed to rebuild, and the reading below is recomputed, not trusted
 * from the saved derived points.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Equilateral Bumps state version ${stateVersion}; expected 1`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `saved Two Equilateral Bumps position must be an object with A, B and C points, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const A = readPoint(state.A, "saved A");
  const B = readPoint(state.B, "saved B");
  const Cc = readPoint(state.C, "saved C");
  const options = readStateOptions(C, state.options, "saved options");
  const built: State = { A, B, C: Cc, options, explored: state.explored === true };
  const r = reading(C, built);
  return {
    ...state,
    stateVersion,
    saved: { A: pt(A), B: pt(B), C: pt(Cc) },
    valid: true,
    options,
    explored: built.explored,
    bPosition: r.bPosition,
    points: r.points,
    tenPoints: r.tenPoints,
    mainCircle: r.mainCircle,
    residuals: r.residuals,
    maxAbsTenResidual: r.maxAbsTenResidual,
    allTenOnCircle: r.allTenOnCircle,
    distinctTen: r.distinctTen,
    mergedTenPairs: r.mergedTenPairs,
    centreCheck: r.centreCheck,
    bumps: r.bumps,
    ayVsXc: r.ayVsXc,
    angles: r.angles,
    midlines: r.midlines,
    hintCircles: r.hintCircles,
    xpYpLine: r.xpYpLine,
    du: r.du,
    status: r.status,
    result: r.result,
    note:
      "Track.state saved the computed points and circles of the page's picture; the reading below rebuilds them from the saved A, B and C alone with the real core. " +
      mainNote(r),
  };
}

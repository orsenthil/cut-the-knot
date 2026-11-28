/*
 * run_game_logic actions and saved-position reader for Para And Sim Try.
 *
 * The real core is para-and-sim-try/para-and-sim-try-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 450 x 380 SVG, y downward.
 *
 * The applet draws parallelogram ABCD and two similar triangles PAB and BCQ,
 * then constructs P by copying the two angles of BCQ onto AB. The third
 * triangle PDQ turns out similar to both: with B as the origin, D = A + C, so
 * the midpoint triangle KLM is a half-scale copy as well. The page states its
 * claim for P and Q "positioned as shown" — outside AB and beyond BC — so the
 * reader also reports whether the current picture is in that arrangement.
 * This is an illustration with no win or loss. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Triple = [Pt, Pt, Pt];
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; Q: Pt;
  moves: number;
  explored: boolean;
  show: Record<string, boolean>;
};
type Compute = {
  alpha: number; beta: number;
  turnedA: Pt; turnedB: Pt; P: Pt; K: Pt; L: Pt; M: Pt;
  nan: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  HANDLES: string[]; OPTIONS: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  angleAt(a: Pt, b: Pt, c: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  start(options?: Json): State;
  compute(s: State): Compute;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["para-and-sim-try"].ParaAndSimTryCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const deg = (v: number): number => (Number.isFinite(v) ? r6(v * (180 / Math.PI)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-7;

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

/**
 * A real core state. A, B, C and Q may be supplied; D is forced by the
 * parallelogram (D = A + C - B), and points off the board are clamped by the
 * core just as dragging does. Checkbox flags, moves and explored are optional.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const opening = C.start({});
  const options: Json = {};
  for (const name of ["A", "B", "C", "Q"]) {
    options[name] = pointArg(args, name, opening[name as keyof State] as Pt);
  }
  if (args.show !== undefined && args.show !== null) {
    if (!isPlain(args.show)) throw new Error(`${where}.show must be an object of booleans`);
    const show: Json = {};
    for (const key of C.OPTIONS) {
      const value = args.show[key];
      if (value === undefined || value === null) continue;
      if (typeof value !== "boolean") {
        throw new Error(`${where}.show.${key} must be true or false, got ${JSON.stringify(value)}`);
      }
      show[key] = value;
    }
    options.show = show;
  }
  const s = C.start(options);
  if (args.moves !== undefined && args.moves !== null) {
    const moves = num(args, "moves");
    if (!Number.isInteger(moves) || moves < 0) {
      throw new Error(`${where}.moves must be a non-negative integer`);
    }
    s.moves = moves;
  }
  if (args.explored !== undefined && args.explored !== null) {
    if (typeof args.explored !== "boolean") throw new Error(`${where}.explored must be true or false`);
    s.explored = args.explored;
  }
  return s;
}

/** Relative spread of corresponding side ratios, as in the port's logic test. */
function spread(values: number[]): number {
  const scale = Math.max(1, ...values.map(Math.abs));
  return (Math.max(...values) - Math.min(...values)) / scale;
}

/**
 * Compare two triangles under the given vertex correspondence: three side
 * ratios and the three unsigned angles at corresponding vertices. The core's
 * angleAt(a, b, c) measures the angle at a.
 */
function similar(C: Core, first: Triple, second: Triple, pairs: [Triple, Triple][]) {
  const sides = (t: Triple): [number, number, number] =>
    [C.dist(t[0], t[1]), C.dist(t[1], t[2]), C.dist(t[0], t[2])];
  const a = sides(first), b = sides(second);
  const ratios = a.map((v, i) => v / b[i]);
  const errors = pairs.map(([p, q]) =>
    C.angleAt(p[0], p[1], p[2]) - C.angleAt(q[0], q[1], q[2]));
  const ratioSpread = spread(ratios);
  const maxAngleError = Math.max(...errors.map(Math.abs));
  const allSides = [...a, ...b];
  const finite = allSides.every(Number.isFinite) && Math.min(...allSides) > 1e-6
    && ratios.every(Number.isFinite) && errors.every(Number.isFinite);
  return {
    sidesOfFirst: a.map(r6),
    sidesOfSecond: b.map(r6),
    sideRatios: ratios.map(r6),
    ratioSpread: sig(ratioSpread),
    angleErrorsDeg: errors.map((e) => sig(e * (180 / Math.PI))),
    maxAngleErrorDeg: sig(maxAngleError * (180 / Math.PI)),
    holds: finite && ratioSpread < TOL && maxAngleError < TOL,
  };
}

const SIMILARITY_NOTE =
  "The applet copies alpha = angle BCQ and beta = angle CQB onto AB to construct P, so PAB ~ BCQ by construction. Because opposite sides of the parallelogram are equal, SAS then gives PAD ~ DCQ and finally PDQ ~ PAB, the page's conclusion. Each comparison below gives the three corresponding side ratios (which should all agree), the angles at corresponding vertices, and their errors; KLM is the midpoint triangle of Proof 2, a half-scale copy with sides parallel to PD, PQ and DQ.";

const PLACEMENT_NOTE =
  "The page states the angle equalities for P beyond AB and Q beyond BC. Those are the 'asShown' signs below, using the core's cross products. Outside that arrangement the side ratios still hold but unsigned angle matches can become supplementary, so 'pageClaimVerified' requires the shown placement as well as all the residuals.";

const DRAG_NOTE =
  "UpgradePoints from the applet: dragging A or C re-places D, dragging B or D re-places C, and dragging Q moves no other handle. In every case A + C = B + D is restored and the picture counts as explored; the three triangles are then re-measured.";

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const handles = { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), Q: pt(s.Q) };
  const base = {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
  if (g.nan || ![s.A, s.B, s.C, s.D, s.Q, g.P, g.K, g.L, g.M].every((p) => C.finite(p))) {
    return {
      ...base,
      finite: false,
      construction: { alphaDeg: deg(g.alpha), betaDeg: deg(g.beta), P: null, nan: g.nan },
      note: "The two construction lines meet at the applet's point at infinity here: keep A and B apart, and keep the copied angles from making the lines parallel.",
    };
  }

  const { A, B, C: Cc, D, Q } = s;
  const P = g.P;
  const side = (u: Pt, v: Pt, p: Pt): number => C.cross(C.sub(v, u), C.sub(p, u));
  const asShown = side(A, B, P) * side(A, B, D) < 0
    && side(A, D, P) * side(A, D, s.B) > 0
    && side(B, Cc, Q) * side(B, Cc, A) < 0;

  const pabBcq = similar(C,
    [P, A, B], [B, Cc, Q],
    [[[P, A, B], [B, Cc, Q]], [[A, P, B], [Cc, B, Q]], [[B, P, A], [Q, B, Cc]]]);
  const padDcq = similar(C,
    [P, A, D], [D, Cc, Q],
    [[[P, A, D], [D, Cc, Q]], [[A, P, D], [Cc, D, Q]], [[D, P, A], [Q, D, Cc]]]);
  const pdqPab = similar(C,
    [P, D, Q], [P, A, B],
    [[[P, D, Q], [P, A, B]], [[D, P, Q], [A, P, B]], [[Q, P, D], [B, P, A]]]);
  const klmApb = similar(C,
    [g.K, g.L, g.M], [A, P, B],
    [[[g.K, g.L, g.M], [A, P, B]], [[g.L, g.K, g.M], [P, A, B]], [[g.M, g.K, g.L], [B, A, P]]]);

  /* Signed sines of the angles between each midpoint side and its parallel. */
  const parallel = (u: Pt, v: Pt, w: Pt, z: Pt): number =>
    C.cross(C.sub(v, u), C.sub(w, z)) / (C.dist(u, v) * C.dist(z, w));
  const parallelSines = {
    KL_DP: sig(parallel(g.K, g.L, P, D)),
    ML_QP: sig(parallel(g.M, g.L, Q, P)),
    KM_DQ: sig(parallel(g.K, g.M, D, Q)),
  };
  const midpointParallel = Object.values(parallelSines).every((v) => Math.abs(v) < 1e-9);

  const alpha = C.angleAt(Cc, B, Q);       // the core's alpha, angle BCQ
  const anglePDQ = C.angleAt(D, P, Q);
  const anglePAB = C.angleAt(A, P, B);
  const fourAngles = [anglePAB, C.angleAt(A, B, D), C.angleAt(P, A, D), C.angleAt(D, A, P)];
  const angleSum = fourAngles.reduce((a, b) => a + b, 0);

  const allSimilar = pabBcq.holds && padDcq.holds && pdqPab.holds && klmApb.holds;
  const anglesAgree = Math.abs(alpha - anglePDQ) < TOL
    && Math.abs(angleSum - Math.PI) < TOL;
  return {
    ...base,
    finite: true,
    asShown,
    construction: {
      alphaDeg: deg(alpha),
      betaDeg: deg(C.angleAt(Q, Cc, B)),
      turnedA: pt(g.turnedA),
      turnedB: pt(g.turnedB),
      P: pt(P),
      nan: g.nan,
    },
    midpoints: { K: pt(g.K), L: pt(g.L), M: pt(g.M) },
    similarities: {
      PAB_BCQ: pabBcq,
      PAD_DCQ: padDcq,
      PDQ_PAB: pdqPab,
      KLM_APB: klmApb,
    },
    angles: {
      anglePABDeg: deg(anglePAB),
      anglePDQDeg: deg(anglePDQ),
      anglePDQMinusAlphaDeg: sig((anglePDQ - alpha) * (180 / Math.PI)),
      fourAnglesDeg: fourAngles.map(deg),
      fourAngleSumDeg: deg(angleSum),
      fourAngleSumErrorDeg: sig((angleSum - Math.PI) * (180 / Math.PI)),
      anglesAgree,
    },
    midpointParallelSines: parallelSines,
    midpointParallel,
    tolerance: TOL,
    allSimilar,
    pageClaimVerified: asShown && allSimilar && anglesAgree && midpointParallel,
    note: `${SIMILARITY_NOTE} ${PLACEMENT_NOTE}`,
  };
}

/** Example: the saved position from porting/live-fixtures/para-and-sim-try.json. */
const SAVED_ARGS =
  '{"A":[183,95],"B":[360,95],"C":[270,285],"Q":[415,133],' +
  '"show":{"names":true,"hint2":true},"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    measure_similarities: {
      describe:
        "Build the parallelogram-and-triangles picture with the real core and measure the page's claim. Give A, B, C and Q as [x, y] or { x, y } in the page's 450 x 380 board (y downward), omitting any to use the saved position; D is forced by the parallelogram and off-board points are clamped. The action reports the constructed P, the three similar-triangle comparisons (PAB~BCQ, PAD~DCQ, PDQ~PAB), the midpoint triangle KLM, the angle sum and whether P and Q sit as the page's picture shows.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...reading(C, s), note: `${SIMILARITY_NOTE} ${PLACEMENT_NOTE}` };
      },
    },

    drag_and_invariant: {
      describe:
        "Apply one real core drag: name a handle ('A', 'B', 'C', 'D' or 'Q') and a target [x, y] or { x, y }, starting from the optional A, B, C, Q, show and moves arguments. The action returns the five handles before and after, the parallelogram residual A + C - B - D, the new move count and result, and re-measures the three triangles and midpoint parallels; dragging A or C re-places D, dragging B or D re-places C, and dragging Q moves nothing else.",
      args: '{"A":[183,95],"B":[360,95],"C":[270,285],"Q":[415,133],"handle":"A","target":[150,70]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const handle = args.handle;
        if (typeof handle !== "string" || !C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(handle)}`);
        }
        if (args.target === undefined || args.target === null) {
          throw new Error('missing required argument "target" (the drag destination)');
        }
        const target = pointArg(args, "target", s[handle as keyof State] as Pt);
        const next = C.move(s, { type: "point", name: handle, point: target });
        if (!next) throw new Error("the core refused that drag; check the handle and target");
        const before = C.sub(C.add(s.A, s.C), C.add(s.B, s.D));
        const after = C.sub(C.add(next.A, next.C), C.add(next.B, next.D));
        return {
          handle,
          target: pt(target),
          before: {
            handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), Q: pt(s.Q) },
            parallelogramResidual: { x: r6(before.x), y: r6(before.y) },
          },
          after: {
            handles: { A: pt(next.A), B: pt(next.B), C: pt(next.C), D: pt(next.D), Q: pt(next.Q) },
            parallelogramResidual: { x: r6(after.x), y: r6(after.y) },
            moves: next.moves,
            explored: next.explored,
            result: C.result(next),
          },
          reading: reading(C, next),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Para And Sim Try state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    moves: s.moves,
    explored: s.explored,
    show: { ...s.show },
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), Q: pt(s.Q),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the five handles, the five Show checkboxes, the move count and the explored flag; D is derived from A, B and C. The core rebuilds P by copying the two angles of BCQ onto AB and computes the midpoints K, L, M, then measures the side ratios, angles and parallels behind the claimed similarity. "
        + `${SIMILARITY_NOTE} ${PLACEMENT_NOTE}`,
    },
  };
}

/*
 * run_game_logic actions and saved-position reader for Radical Axes In Triangle.
 *
 * The real core is radical-axes-in-triangle/radical-axes-in-triangle-core.js,
 * copied into src/generated/cores/ at build time. P rides on side AB; the
 * circle through A and P touches AC at A, the one through B and P touches BC
 * at B, and their second crossing Q lies on the circumcircle of ABC. The line
 * PQ always passes through the same second point X of that circle, the one
 * where CX is parallel to AB. Every number below is measured by that core:
 * the circle centres, Q, X, the angles and the two fallback lines. The core
 * keeps the applet's habits — P within two pixels of an endpoint draws
 * nothing, a crossing is "other" only if it is a pixel away, P and Q within a
 * pixel draw the perpendicular to PA, and X within a pixel of C draws the
 * tangent there. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  coefP: number;
  showNames: boolean; showHint: boolean; moves: number;
};
type Compute = {
  noDraw?: boolean;
  circleA?: Circle; circleB?: Circle; circleQ?: Circle;
  Q?: Pt; X?: Pt; line?: Pt[]; cx?: Pt[];
  fallbackPQ?: boolean; fallbackCX?: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; START_COEF: number; HANDLES: string[];
  start(): State;
  compute(s: State): Compute;
  move(s: State, m: Json): State | null;
  legalMoves(): string[];
  result(s: State): string | null;
  clampPoint(p: Pt): Pt | null;
  coefficient(a: Pt, b: Pt, p: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  inside(p: Pt, a: Pt, b: Pt): boolean;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  perp(p: Pt, q: Pt): Pt;
  lerp(a: Pt, b: Pt, t: number): Pt;
  tangentCircle(p: Pt, q: Pt, r: Pt): Circle;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectCircles(a: Circle, b: Circle): Pt[] | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle;
  intersectLineCircle(p: Pt, q: Pt, circle: Circle): Pt[] | null;
  other(points: Pt[] | null, ref: Pt): Pt;
  tangentPoint(p: Pt, circle: Circle): Pt | null;
};

const core = (): Core => cores["radical-axes-in-triangle"].RadicalAxesInTriangleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const cross = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;

const ANGLE_TOLERANCE = 1e-8; // degrees
const GEOM_TOLERANCE = 1e-6;  // pixels, for scaled cross products and circle gaps

const THEOREM_NOTE =
  "Two circles on side AB: the one through A and P is tangent to AC at A, the one through B and P is tangent to BC at B. Their common chord PQ is their radical axis. Q lies on the circumcircle of ABC, and the line through P and Q always passes through the same second point X of that circle, the one where CX is parallel to AB. xFixed counts how many different X positions a sweep of P produced; collinearity is the scaled cross product of PQ with PX, and parallelResidual the scaled cross product of CX with AB.";
const ANGLE_NOTE =
  "The tangent-and-chord angles give angle AQP = angle CAP and angle BQP = angle CBP; adding them gives angle AQB + angle ACB = 180 degrees, so A, C, B and Q are cyclic. An inscribed angle then gives angle AQX = angle BAC. All four residuals are in degrees and use only points the core constructed.";
const QUIRK_NOTE =
  "The applet substitutes two lines when points land within one pixel: if P and Q are closer than a pixel it draws the perpendicular to PA instead of PQ, so X jumps and is no longer the fixed point; if X is within a pixel of C it draws the tangent at C instead of CX. A P within two pixels of A or B, or dragged off side AB, draws nothing at all. Both substitutions are reproduced by the core and reported here rather than hidden.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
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

/** An angle at a vertex, measured with the core's own vector helpers. */
function angleDeg(C: Core, vertex: Pt, p: Pt, q: Pt): number {
  const denom = C.dist(p, vertex) * C.dist(q, vertex);
  if (!(denom > 0)) return NaN;
  const c = C.dot(C.sub(p, vertex), C.sub(q, vertex)) / denom;
  return Math.acos(clamp(c, -1, 1)) * 180 / Math.PI;
}

type Angles = {
  AQP: number; CAP: number; BQP: number; CBP: number;
  AQB: number; ACB: number; AQX: number; BAC: number;
};
type Reading = {
  drawn: boolean;
  fallbackPQ: boolean;
  fallbackCX: boolean;
  Q: { x: number; y: number } | null;
  X: { x: number; y: number } | null;
  circles: {
    atA: { centre: { x: number; y: number }; radius: number } | null;
    atB: { centre: { x: number; y: number }; radius: number } | null;
    throughABQ: { centre: { x: number; y: number }; radius: number } | null;
  };
  line: { from: { x: number; y: number }; to: { x: number; y: number }; perpendicularToPA: boolean } | null;
  cx: { from: { x: number; y: number }; to: { x: number; y: number }; tangentAtC: boolean } | null;
  cOnCircleABQ: { residual: number | null; holds: boolean };
  collinearPQX: { residual: number | null; holds: boolean };
  cxParallelAB: { residual: number | null; holds: boolean };
  angles: Angles | null;
  angleClaims: { tangentAtA: boolean; tangentAtB: boolean; cyclic: boolean; inscribed: boolean };
  result: string | null;
};

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State): Reading {
  const g = C.compute(s);
  const ready = g.noDraw !== true && !!g.Q && !!g.X && !!g.circleA && !!g.circleB && !!g.circleQ && !!g.line && !!g.cx;
  const base: Reading = {
    drawn: ready,
    fallbackPQ: g.fallbackPQ === true,
    fallbackCX: g.fallbackCX === true,
    Q: pt(g.Q), X: pt(g.X),
    circles: { atA: null, atB: null, throughABQ: null },
    line: null, cx: null,
    cOnCircleABQ: { residual: null, holds: false },
    collinearPQX: { residual: null, holds: false },
    cxParallelAB: { residual: null, holds: false },
    angles: null,
    angleClaims: { tangentAtA: false, tangentAtB: false, cyclic: false, inscribed: false },
    result: C.result(s),
  };
  if (!ready || !g.Q || !g.X || !g.circleA || !g.circleB || !g.circleQ || !g.line || !g.cx) return base;

  const pq = C.dist(s.P, g.Q);
  const ab = C.dist(s.A, s.B);
  const cGap = C.dist(s.C, g.circleQ.c) - g.circleQ.r;
  const collinear = C.sub(g.Q, s.P);
  const toX = C.sub(g.X, s.P);
  const colGap = pq > 0 ? cross(collinear, toX) / pq : NaN;
  const parGap = ab > 0 ? cross(C.sub(g.X, s.C), C.sub(s.B, s.A)) / ab : NaN;
  const angles: Angles = {
    AQP: r6(angleDeg(C, g.Q, s.A, s.P)),
    CAP: r6(angleDeg(C, s.A, s.C, s.P)),
    BQP: r6(angleDeg(C, g.Q, s.B, s.P)),
    CBP: r6(angleDeg(C, s.B, s.C, s.P)),
    AQB: r6(angleDeg(C, g.Q, s.A, s.B)),
    ACB: r6(angleDeg(C, s.C, s.A, s.B)),
    AQX: r6(angleDeg(C, g.Q, s.A, g.X)),
    BAC: r6(angleDeg(C, s.A, s.B, s.C)),
  };
  const dTangentA = angleDeg(C, g.Q, s.A, s.P) - angleDeg(C, s.A, s.C, s.P);
  const dTangentB = angleDeg(C, g.Q, s.B, s.P) - angleDeg(C, s.B, s.C, s.P);
  const dCyclic = angleDeg(C, g.Q, s.A, s.B) + angleDeg(C, s.C, s.A, s.B) - 180;
  const dInscribed = angleDeg(C, g.Q, s.A, g.X) - angleDeg(C, s.A, s.B, s.C);
  return {
    ...base,
    circles: {
      atA: { centre: pt(g.circleA.c)!, radius: r6(g.circleA.r) },
      atB: { centre: pt(g.circleB.c)!, radius: r6(g.circleB.r) },
      throughABQ: { centre: pt(g.circleQ.c)!, radius: r6(g.circleQ.r) },
    },
    line: {
      from: pt(g.line[0])!, to: pt(g.line[1])!,
      perpendicularToPA: g.fallbackPQ === true,
    },
    cx: {
      from: pt(g.cx[0])!, to: pt(g.cx[1])!,
      tangentAtC: g.fallbackCX === true,
    },
    cOnCircleABQ: { residual: sig(cGap), holds: Math.abs(cGap) < GEOM_TOLERANCE },
    collinearPQX: { residual: sig(colGap), holds: Math.abs(colGap) < GEOM_TOLERANCE },
    cxParallelAB: { residual: sig(parGap), holds: Math.abs(parGap) < GEOM_TOLERANCE },
    angles,
    angleClaims: {
      tangentAtA: Math.abs(dTangentA) < ANGLE_TOLERANCE,
      tangentAtB: Math.abs(dTangentB) < ANGLE_TOLERANCE,
      cyclic: Math.abs(dCyclic) < ANGLE_TOLERANCE,
      inscribed: Math.abs(dInscribed) < ANGLE_TOLERANCE,
    },
  };
}

/** An action's picture: omitted handles keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and a parameter");
  let s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    if (args[name] === undefined || args[name] === null) continue;
    const next = C.move(s, { type: "point", name, point: pointArg(args, name, s[name]) });
    if (!next) throw new Error(`could not place handle "${name}" on the board`);
    s = next;
  }
  if (args.P !== undefined && args.P !== null) {
    const next = C.move(s, { type: "point", name: "P", point: pointArg(args, "P", s.P) });
    if (!next) throw new Error("could not place P on side AB");
    s = next;
  }
  // coefP wins over P when both are given; it is the applet's own parameter.
  if (args.coefP !== undefined && args.coefP !== null) {
    const t = numArg(args, "coefP", s.coefP);
    if (t <= 0 || t >= 1) throw new Error(`argument "coefP" must lie strictly between 0 and 1, got ${t}`);
    const next = C.move(s, { type: "point", name: "P", point: C.lerp(s.A, s.B, t) });
    if (!next) throw new Error(`coefP ${t} puts P too close to an endpoint to draw the circles`);
    s = next;
  }
  s.moves = Math.trunc(numArg(args, "moves", s.moves));
  if (args.showNames !== undefined && args.showNames !== null) s.showNames = args.showNames === true;
  if (args.showHint !== undefined && args.showHint !== null) s.showHint = args.showHint === true;
  return s;
}

/** Track.state's own fields, checked before the core re-measures them. */
function savedState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const fresh = C.start();
  const s: State = {
    A: pointArg(state, "A", fresh.A),
    B: pointArg(state, "B", fresh.B),
    C: pointArg(state, "C", fresh.C),
    P: pointArg(state, "P", fresh.P),
    coefP: numArg(state, "coefP", fresh.coefP),
    showNames: state.showNames === true,
    showHint: state.showHint === true,
    moves: Math.trunc(numArg(state, "moves", 0)),
  };
  if (s.coefP <= 0 || s.coefP >= 1) {
    throw new Error(`saved coefP ${s.coefP} is not strictly between 0 and 1`);
  }
  return s;
}

/** The independent second crossing of the line through C parallel to AB. */
function parallelX(C: Core, s: State, circle: Circle): Pt {
  const dir = C.sub(s.B, s.A);
  const beyond = { x: s.C.x + dir.x, y: s.C.y + dir.y };
  return C.other(C.intersectLineCircle(s.C, beyond, circle), s.C);
}

const OPEN_ARGS = '{}';

export function actions(): GameActions {
  return {
    fixed_point_x: {
      describe:
        "With A, B, C on the page's 450 x 378 board (omit them for the opening triangle), slide P along side AB through the given coefficients, each a number strictly between 0 and 1, and measure Q and X with the real core. It reports whether every sampled P gives the same X, whether P, Q and X are collinear and whether C lies on the circle through A, B, Q. Coefficients within two pixels of A or B draw nothing and are reported as such; coefP overrides an explicit P.",
      args: '{"samples":[0.9,0.7,0.5,0.3,0.1]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const raw = args.samples === undefined || args.samples === null ? [0.9, 0.7, 0.5, 0.3, 0.1] : args.samples;
        if (!Array.isArray(raw) || raw.length === 0) {
          throw new Error('argument "samples" must be a non-empty array of coefficients between 0 and 1');
        }
        const samples = raw.map((v, i) => {
          const t = Number(v);
          if (!Number.isFinite(t) || t <= 0 || t >= 1) {
            throw new Error(`samples[${i}] must lie strictly between 0 and 1, got ${JSON.stringify(v)}`);
          }
          return t;
        });
        const rows = samples.map((t) => {
          const next = C.move(s, { type: "point", name: "P", point: C.lerp(s.A, s.B, t) });
          if (!next) throw new Error(`samples coefficient ${t} puts P outside the board`);
          const r = reading(C, next);
          return {
            coefP: r6(t), P: pt(next.P), drawn: r.drawn,
            fallbackPQ: r.fallbackPQ, fallbackCX: r.fallbackCX,
            Q: r.Q, X: r.X,
            cOnCircleABQ: r.cOnCircleABQ, collinearPQX: r.collinearPQX,
          };
        });
        const drawn = rows.filter((row) => row.drawn);
        if (drawn.length === 0) {
          throw new Error("none of those coefficients draws the circles; move a handle apart or pick coefficients away from the endpoints");
        }
        const xs = drawn.map((row) => row.X);
        const xFixed = xs.every((x) => xs.every((y) => x !== null && y !== null && C.dist(x, y) < GEOM_TOLERANCE));
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          samples: rows,
          drawnSamples: drawn.length,
          distinctXPositions: new Set(xs.map((x) => x ? `${x.x},${x.y}` : "none")).size,
          xFixed,
          x: xs[0],
          note: `${THEOREM_NOTE} ${QUIRK_NOTE}`,
        };
      },
    },

    angle_equalities: {
      describe:
        "From the same optional handles and P (or coefP), measure the tangent-and-chord angles at A and B, the supplementary angles that put Q on the circumcircle, and the inscribed angle that identifies X, all in degrees. Each claim is checked against the core's own points rather than assumed; a position where the applet draws nothing is rejected.",
      args: OPEN_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        if (!r.drawn || !r.Q || !r.X || !r.angles) {
          throw new Error("the construction is not drawn here; put P strictly inside side AB and away from both endpoints");
        }
        const a = r.angles;
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          P: pt(s.P), Q: r.Q, X: r.X,
          anglesDegrees: a,
          residualsDegrees: {
            tangentAtA: r6(a.AQP - a.CAP),
            tangentAtB: r6(a.BQP - a.CBP),
            cyclicSum: r6(a.AQB + a.ACB - 180),
            inscribed: r6(a.AQX - a.BAC),
          },
          toleranceDegrees: ANGLE_TOLERANCE,
          claims: r.angleClaims,
          allHold: Object.values(r.angleClaims).every(Boolean),
          cOnCircleABQ: r.cOnCircleABQ,
          note: `${ANGLE_NOTE} ${THEOREM_NOTE}`,
        };
      },
    },

    cx_parallel_ab: {
      describe:
        "Locate X independently: take the circle the core draws through A, B and Q, cut it with the line through C parallel to AB, and take the crossing that is not C. Compare that point with the X the core found on PQ, and measure how far each is from being parallel; agreement confirms the page's claim that the fixed point is the second intersection where CX runs parallel to AB.",
      args: OPEN_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const r = reading(C, s);
        if (g.noDraw || !g.X || !g.Q || !g.circleQ || !r.X) {
          throw new Error("the construction is not drawn here; put P strictly inside side AB and away from both endpoints");
        }
        const fromParallel = parallelX(C, s, g.circleQ);
        const delta = C.dist(fromParallel, r.X);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          P: pt(s.P), Q: r.Q,
          fixedXFromPQ: r.X,
          fixedXFromParallel: pt(fromParallel),
          distanceBetweenThem: sig(delta),
          agree: delta < GEOM_TOLERANCE,
          cxParallelAB: r.cxParallelAB,
          cOnCircleABQ: r.cOnCircleABQ,
          drawnCX: r.cx,
          note: `${THEOREM_NOTE} The independent line is built with the core's intersectLineCircle and other helpers, so its crossing at C itself is discarded.`,
        };
      },
    },

    pixel_fallbacks: {
      describe:
        "Show the applet's two one-pixel substitutions with concrete positions. example 'pq' uses A=(100,60), B=(200,60), C=(260,200) and P=(198,60): Q is under a pixel from P, so the drawn line is the perpendicular to PA and X jumps away from the fixed point. example 'cx' uses A=(100,300), B=(300,300), C=(200,100) and the midpoint P: X lands on C, so the drawn line is the tangent at C. 'both' (the default) reports both.",
      args: '{"example":"both"}',
      run: (args) => {
        const C = core();
        const example = args.example === undefined || args.example === null ? "both" : String(args.example);
        if (!["both", "pq", "cx"].includes(example)) {
          throw new Error(`argument "example" must be "pq", "cx" or "both", got ${JSON.stringify(args.example)}`);
        }
        const out: Record<string, unknown> = { example };
        if (example === "both" || example === "pq") {
          const s = readState(C, { A: [100, 60], B: [200, 60], C: [260, 200], coefP: 0.02 });
          const g = C.compute(s);
          if (g.noDraw || !g.Q || !g.X || !g.line) throw new Error("the near-endpoint example did not draw; the core changed");
          const lineDir = C.sub(g.line[1], g.line[0]);
          const pa = C.sub(s.A, s.P);
          const denom = C.dist(g.line[1], g.line[0]) * C.dist(s.A, s.P);
          const perpResidual = denom > 0 ? Math.abs(C.dot(lineDir, pa)) / denom : NaN;
          const steady = readState(C, { A: [100, 60], B: [200, 60], C: [260, 200], coefP: 0.5 });
          const steadyX = reading(C, steady).X;
          out.pq = {
            P: pt(s.P), Q: pt(g.Q), X: pt(g.X),
            distancePQ: sig(C.dist(s.P, g.Q)),
            fallbackPQ: g.fallbackPQ === true,
            drawnLine: { from: pt(g.line[0]), to: pt(g.line[1]) },
            perpendicularToPAResidual: sig(perpResidual),
            fixedXFromMidpoint: steadyX,
            jumpFromFixedX: steadyX ? sig(C.dist(g.X, steadyX)) : null,
          };
        }
        if (example === "both" || example === "cx") {
          const s = readState(C, { A: [100, 300], B: [300, 300], C: [200, 100], coefP: 0.5 });
          const g = C.compute(s);
          const q = g.Q, x = g.X, cx = g.cx, circleQ = g.circleQ;
          if (g.noDraw || !q || !x || !cx || !circleQ) throw new Error("the tangent example did not draw; the core changed");
          const tangent = C.tangentPoint(s.C, circleQ);
          out.cx = {
            P: pt(s.P), Q: pt(q), X: pt(x), C: pt(s.C),
            distanceCX: sig(C.dist(s.C, x)),
            fallbackCX: g.fallbackCX === true,
            drawnCX: { from: pt(cx[0]), to: pt(cx[1]) },
            tangentMatchesCore: tangent !== null && C.dist(tangent, cx[1]) < GEOM_TOLERANCE,
          };
        }
        return { ...out, note: QUIRK_NOTE };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Radical Axes In Triangle state version ${stateVersion}`);
  const C = core();
  const s = savedState(C, state);
  return {
    stateVersion,
    // The fields the page's Track.state call saved.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    coefP: r6(s.coefP),
    showNames: s.showNames, showHint: s.showHint,
    moves: s.moves,
    // The core's reading of that same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four handles, the coefficient that places P on AB, the two display flags and the move count; the core rebuilds the two tangent circles, their second crossing Q, the circumcircle through A, B, Q and the fixed point X from them. "
        + `${THEOREM_NOTE} ${ANGLE_NOTE} ${QUIRK_NOTE}`,
    },
  };
}

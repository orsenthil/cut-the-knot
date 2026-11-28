/*
 * run_game_logic actions and saved-position reader for Poncelet in Ellipse.
 *
 * The real core is poncelet-in-ellipse/poncelet-in-ellipse-core.js, copied into
 * src/generated/cores/ at build time. Its outer ellipse Γ comes from four
 * corners V of a rectangle; the inner ellipse γ has semi-axes |A|−Λ and |B|−Λ
 * for the gap Λ, so the essay's talk of foci and an extra point is not how the
 * applet builds γ. A tangent from a vertex p on Γ to γ, chosen by the applet's
 * FindOrientation test, meets Γ again at the next vertex; the chain closes at
 * Λ≈57.081545 (triangle) and Λ≈33.577798 (quadrilateral), and Poncelet's
 * porism then closes it from every start. Every number below is measured by
 * that core, including its closure gaps and its coincident circle foci.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ellipse = { center: Pt; inf: Pt; A: number; B: number };
type State = {
  view: { width: number; height: number };
  V: Pt[];
  T: Pt;
  lambda: number;
  P: Pt[];
  explored: boolean;
  moves: number;
};
type Geometry = {
  B: Ellipse;
  S: Ellipse;
  innerV: Pt[];
  foci: Pt[] | null;
  nested: boolean;
  noTangents: boolean;
  vertices: Pt[];
  touch: Pt[];
  sides: number;
  closed: boolean;
  closure: number;
};
type Claims = {
  geometry: Geometry;
  tol: number;
  verticesOnOuter: boolean;
  tangentsTouchInner: boolean;
  nested: boolean;
  closed: boolean;
  closure: number;
  porism: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  LAMBDA: { min: number; max: number; start: number };
  START_ANGLE: number;
  CORNER_NAMES: string[];
  ACTIONS: string[];
  start(options?: Json): State;
  geometry(state: State): Geometry;
  claims(state: State): Claims;
  move(state: State, name: string, arg?: unknown): State | null;
  recompute(state: State): Pt[];
  ellipseFrom(V: Pt[]): Ellipse;
  pointAt(e: Ellipse, t: number): Pt;
  innerRectangle(e: Ellipse, lambda: number): Pt[];
  nextVertex(B: Ellipse, S: Ellipse, p: Pt): Pt | null;
  describe(state: State): string;
  result(state: State): string | null;
};

const core = (): Core => cores["poncelet-in-ellipse"].PonceletInEllipseCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? (v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(3)) : r6(v)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const PORISM_NOTE =
  "Poncelet's porism: if one traverse closes after n sides, the same n sides close from every starting point on the outer ellipse. The core picks each tangent by the applet's FindOrientation == 1 rule, cuts Γ with it and keeps the crossing that is not the current vertex; closureGap is the distance from the last vertex back to the solid start T.";
const GAP_NOTE =
  "The inner ellipse is not defined by the essay's foci-and-point construction here: the code takes γ's bounding rectangle from Γ's bounding box with Λ shaved off every side, so its semi-axes are |A|−Λ and |B|−Λ. Γ's foci still satisfy c² = max(A,B)² − min(A,B)² and lie on the longer axis; for concentric circles A = B, so the two foci coincide at the centre.";

function numArg(args: Json, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as { x, y } or [x, y], with finite board coordinates. */
function pointValue(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const raw = args[key];
  return raw === undefined || raw === null ? { ...fallback } : pointValue(raw, `argument "${key}"`);
}

/** The applet's picture, with any caller-supplied board, corners, start and gap. */
function startState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of board, corners, start and gap");
  const width = numArg(args, "width", C.VIEW.width);
  const height = numArg(args, "height", C.VIEW.height);
  if (!(width > 0) || width > 4000 || !(height > 0) || height > 4000) {
    throw new Error("arguments \"width\" and \"height\" must be positive board sizes below 4000");
  }
  let V: Pt[] | undefined;
  const rawV = args.V;
  if (rawV !== undefined && rawV !== null) {
    if (!Array.isArray(rawV) || rawV.length !== 4) {
      throw new Error('argument "V" must be four corners [V0, V1, V2, V3]');
    }
    V = rawV.map((raw, i) => pointValue(raw, `V[${i}]`));
  }
  const base = C.start(V ? { width, height, V } : { width, height });
  const T = pointArg(args, "T", base.T);
  return C.start({ width, height, V: base.V, T, lambda: numArg(args, "lambda", base.lambda) });
}

/** Press Add tangent `n` times; the page's chain is capped at 24 sides. */
function addSides(C: Core, s: State, n: number): State {
  const added = Math.trunc(n);
  if (!Number.isFinite(added) || added < 0 || added > 24) {
    throw new Error(`argument "sides" must be an integer from 0 to 24, got ${n}`);
  }
  let next = s;
  for (let i = 0; i < added; i++) {
    const moved = C.move(next, "add");
    if (!moved) break;                       // TangentFrom or Intersect refused
    next = moved;
  }
  return next;
}

/** Everything the core can say about one picture, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const c = C.claims(s);
  return {
    board: { width: s.view.width, height: s.view.height },
    corners: s.V.map(pt),
    startPoint: pt(s.T),
    lambda: r6(s.lambda),
    outer: {
      centre: pt(g.B.center),
      semiAxes: { A: r6(Math.abs(g.B.A)), B: r6(Math.abs(g.B.B)) },
      foci: g.foci ? g.foci.map(pt) : null,
    },
    inner: {
      centre: pt(g.S.center),
      semiAxes: { A: r6(Math.abs(g.S.A)), B: r6(Math.abs(g.S.B)) },
      corners: g.innerV.map(pt),
    },
    chain: {
      vertices: g.vertices.map(pt),
      touch: g.touch.map(pt),
      sides: g.sides,
      closed: g.closed,
      closureGap: sig(g.closure),
      status: C.describe(s),
    },
    checks: {
      verticesOnOuter: c.verticesOnOuter,
      tangentsTouchInner: c.tangentsTouchInner,
      nested: g.nested,
      noTangents: g.noTangents,
      porism: c.porism,
      tolerance: sig(c.tol),
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** The applet's signed number of turns after n tangents, used to locate Λ. */
function turn(C: Core, B: Ellipse, S: Ellipse, p0: Pt, n: number): number {
  const angle = (p: Pt): number => Math.atan2((p.y - B.center.y) / B.B, (p.x - B.center.x) / B.A);
  let p = p0;
  let total = 0;
  for (let k = 0; k < n; k++) {
    const q = C.nextVertex(B, S, p);
    if (!q) return NaN;
    let d = angle(q) - angle(p);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    total += d;
    p = q;
  }
  return total / (2 * Math.PI);
}

/** Bisect the core's own turn count for the gap where an n-gon closes. */
function closingLambda(C: Core, base: State, n: number): number {
  const B = C.ellipseFrom(base.V);
  const inner = (lambda: number): Ellipse => C.ellipseFrom(C.innerRectangle(B, lambda));
  const T = C.pointAt(B, C.START_ANGLE);
  const f = (lambda: number): number => turn(C, B, inner(lambda), T, n) - 1;
  // Stop short of Λ = 100: there γ's B semi-axis is zero and the core's
  // tangentFrom refuses to draw, so the turn is not defined at the endpoint.
  let lo = C.LAMBDA.min, hi = 90;
  if (!Number.isFinite(f(lo)) || !Number.isFinite(f(hi)) || f(lo) * f(hi) > 0) {
    throw new Error(`the core cannot bracket a closing gap for ${n} sides in [${lo}, ${hi}]`);
  }
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

/** Run the core from equally spaced starts and report the largest return gap. */
function porismSweep(C: Core, base: State, n: number, lambda: number, starts: number) {
  const B = C.ellipseFrom(base.V);
  let worst = 0;
  let closes = 0;
  const samples: Json[] = [];
  for (let i = 0; i < starts; i++) {
    const t = -Math.PI + (2 * Math.PI * i) / starts;
    const T = C.pointAt(B, t);
    let s = C.start({
      width: base.view.width, height: base.view.height,
      V: base.V, T, lambda,
    });
    s = addSides(C, s, n);
    const gap = C.geometry(s).closure;
    if (!Number.isFinite(gap)) throw new Error("the core returned a non-finite closure gap");
    worst = Math.max(worst, gap);
    if (gap < 1e-6) closes++;
    if (samples.length < 3) {
      samples.push({
        startAngleDegrees: r6((t * 180) / Math.PI),
        from: pt(T),
        closureGap: sig(gap),
        closes: gap < 1e-6,
      });
    }
  }
  return {
    starts,
    closes,
    allClose: closes === starts,
    largestClosureGap: sig(worst),
    firstStarts: samples,
  };
}

export function actions(): GameActions {
  return {
    tangent_traverse: {
      describe:
        "Press Add tangent `sides` times (0 to 24, default 3) from a start T on the outer ellipse, with the gap Lambda (default 40), corners V and optional board size; each step takes the tangent from the last vertex to the inner ellipse chosen by the applet's orientation test, cuts the outer ellipse again and keeps the other crossing. The answer lists the vertices, touch points, number of sides, closure gap back to T and the core's geometry checks; Lambda 57.0815 closes a triangle in 3 sides and Lambda 33.5778 a quadrilateral in 4, while the opening gap 40 does not close.",
      args: '{"lambda":57.0815,"sides":3}',
      run: (args) => {
        const C = core();
        const base = startState(C, args);
        const s = addSides(C, base, numArg(args, "sides", 3));
        return {
          ...reading(C, s),
          note: `${PORISM_NOTE} ${GAP_NOTE} This is a demo: the tracker records exploration, not a win or a loss.`,
        };
      },
    },

    closing_gap_and_porism: {
      describe:
        "For n = 3 or 4, find the gap Lambda at which the core's n tangents close on the applet's outer ellipse (by bisecting its own signed turn count), then rebuild the chain with the real core from `starts` equally spaced starting points, including the solid point T. At the closing gaps every start returns to itself within 1e-6; each sample reports its start angle and closure gap and the answer also reads the exact closing picture at the original T.",
      args: '{"n":3,"starts":12}',
      run: (args) => {
        const C = core();
        const base = startState(C, args);
        const n = Math.trunc(numArg(args, "n", 3));
        if (n !== 3 && n !== 4) throw new Error(`argument "n" must be 3 or 4, got ${n}`);
        const starts = Math.trunc(numArg(args, "starts", 12));
        if (starts < 1 || starts > 48) {
          throw new Error(`argument "starts" must be an integer from 1 to 48, got ${starts}`);
        }
        const lambda = closingLambda(C, base, n);
        const exact = addSides(C, C.start({
          width: base.view.width, height: base.view.height,
          V: base.V, T: base.T, lambda,
        }), n);
        const sweep = porismSweep(C, base, n, lambda, starts);
        return {
          sides: n,
          name: n === 3 ? "triangle" : "quadrilateral",
          closingLambda: r6(lambda),
          innerSemiAxes: reading(C, exact).inner.semiAxes,
          atTheSolidPoint: reading(C, exact).chain,
          sweep,
          note:
            `The core locates Lambda = ${r6(lambda)} for a ${n === 3 ? "triangle" : "quadrilateral"}; ` +
            `at that gap ${sweep.closes} of ${sweep.starts} starts return to themselves ` +
            `(largest gap ${sweep.largestClosureGap}). ${PORISM_NOTE} ${GAP_NOTE}`,
        };
      },
    },

    concentric_circle_cases: {
      describe:
        "Take two concentric circles as a rectangle's box with half-width R (default 100). The core's gap Lambda = R/2 gives an inner radius R/2 (R/r = 2, triangle in 3 sides) and Lambda = R(1 − 1/sqrt(2)) gives R/r = sqrt(2) (square in 4); run both chains with the real core from `starts` starts (default 12, at most 48) and compare the drawn inner semi-axes and the two coincident foci with the essay's foci-and-a-point wording.",
      args: '{"radius":100,"starts":12}',
      run: (args) => {
        const C = core();
        const seed = C.start();
        const R = numArg(args, "radius", 100);
        if (!(R >= 1) || R > 1000) throw new Error(`argument "radius" must be from 1 to 1000, got ${R}`);
        const starts = Math.trunc(numArg(args, "starts", 12));
        if (starts < 1 || starts > 48) {
          throw new Error(`argument "starts" must be an integer from 1 to 48, got ${starts}`);
        }
        const cx = Math.trunc(seed.view.width / 2), cy = Math.trunc(seed.view.height / 2);
        const V: Pt[] = [
          { x: cx - R, y: cy + R }, { x: cx + R, y: cy + R },
          { x: cx + R, y: cy - R }, { x: cx - R, y: cy - R },
        ];
        const cases = [
          { n: 3, shape: "triangle", lambda: R / 2, ratio: 2 },
          { n: 4, shape: "square", lambda: R * (1 - 1 / Math.SQRT2), ratio: Math.SQRT2 },
        ].map(({ n, shape, lambda, ratio }) => {
          const base = C.start({ width: seed.view.width, height: seed.view.height, V, lambda });
          const chainState = addSides(C, base, n);
          const r = reading(C, chainState);
          const sweep = porismSweep(C, base, n, lambda, starts);
          const g = C.geometry(chainState);
          const foci = g.foci ?? [];
          const radiusRatio = R / Math.abs(g.S.A);
          return {
            n, shape,
            lambda: r6(lambda),
            innerSemiAxes: r.inner.semiAxes,
            radiusRatio: r6(radiusRatio),
            radiusRatioMatchesClaim: Math.abs(radiusRatio - ratio) < 1e-9,
            focusPair: foci,
            fociCoincide: foci.length === 2 && dist(foci[0], foci[1]) < 1e-9,
            atTheSolidPoint: r.chain,
            sweep,
          };
        });
        return {
          radius: r6(R),
          centre: { x: cx, y: cy },
          starts,
          cases,
          note:
            `Both concentric-circle gaps close from every sampled start: ` +
            cases.map((c) => `${c.shape} ${c.sweep.closes}/${c.sweep.starts}, gap ${c.sweep.largestClosureGap}`).join("; ") +
            `. ${GAP_NOTE} ${PORISM_NOTE}`,
        };
      },
    },
  };
}

function savedPoints(raw: unknown, label: string, min: number, max: number, fallback: Pt[]): Pt[] {
  if (raw === undefined || raw === null) return fallback.map((p) => ({ ...p }));
  if (!Array.isArray(raw) || raw.length < min || raw.length > max) {
    throw new Error(`${label} must be an array of ${min} to ${max} points`);
  }
  return raw.map((p, i) => pointValue(p, `${label}[${i}]`));
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Poncelet in Ellipse state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Poncelet in Ellipse position must be an object");
  const C = core();
  const seed = C.start();
  const savedView = state.view === undefined ? seed.view : state.view;
  if (!isPlain(savedView)) throw new Error('saved field "view" must be { width, height }');
  const width = numArg(savedView, "width", seed.view.width);
  const height = numArg(savedView, "height", seed.view.height);
  const V = savedPoints(state.V, '"V"', 4, 4, seed.V);
  const T = state.T === undefined || state.T === null ? seed.T : pointValue(state.T, '"T"');
  const P = savedPoints(state.P, '"P"', 1, 25, [T]);
  const moves = Math.trunc(numArg(state, "moves", 0));
  if (!(moves >= 0)) throw new Error(`saved field "moves" must be non-negative, got ${moves}`);
  const lambda = numArg(state, "lambda", seed.lambda);
  const s: State = {
    ...C.start({ width, height, V, T, lambda }),
    P,
    moves,
    explored: state.explored === true,
  };
  const rebuilt = C.recompute(s);
  const savedVerticesMatchCore = rebuilt.length === s.P.length &&
    rebuilt.every((p, i) => dist(p, s.P[i]) < 1e-6);
  return {
    stateVersion,
    view: { width: s.view.width, height: s.view.height },
    V: s.V.map(pt),
    T: pt(T),
    lambda: r6(s.lambda),
    P: s.P.map(pt),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    savedVerticesMatchCore,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the core's own board: the view, four box corners V, the solid start T, " +
        "the gap Lambda, the chain vertices P, the move count and the explored flag. The core " +
        "rebuilds both ellipses and re-measures the chain from those fields. " +
        `${PORISM_NOTE} ${GAP_NOTE}`,
    },
  };
}

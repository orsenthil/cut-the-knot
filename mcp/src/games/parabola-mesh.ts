/*
 * run_game_logic actions and saved-position reader for Parabola Mesh.
 *
 * The real core is parabola-mesh/parabola-mesh-core.js, copied into
 * src/generated/cores/ at build time. It draws the applet's mesh: for each
 * neighbouring pair of stacked points P,Q, line k (k = 0..n-1) joins the
 * (k+1)/n point on ray S->P to the (n-k)/n point on ray S->Q, with the
 * endpoints rounded to whole pixels as the Java applet draws them. In affine
 * coordinates (u,v) along those two rays the intercepts add to c = (n+1)/n,
 * so every line is tangent to sqrt(u) + sqrt(v) = sqrt(c): a parabola. The
 * applet's page says the curve touches the rays at A and B, but that is the
 * limit n -> infinity; at finite n the touch points are c*A and c*B, a
 * fraction 1/n beyond the drawn points. Every number below comes from the
 * core; see _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Affine = { u: number; v: number };
type State = {
  n: number;
  O: Pt;
  points: Pt[];
  alternate1: boolean;
  alternate2: boolean;
  moves: number;
  explored: boolean;
};
type Pair = { first: number; second: number };
type MeshLine = { k: number; from: Pt; to: Pt; color: string; pair?: number };
type Geometry = { lines: MeshLine[]; pairs: Pair[]; spokes: { a: Pt; b: Pt }[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  START: { O: Pt; A: Pt; B: Pt };
  start(options?: Json): State;
  result(s: State): string | null;
  pairs(s: State): Pair[];
  meshLines(s: State, pairIndex: number, round?: boolean): MeshLine[];
  compute(s: State): Geometry;
  pointName(i: number): string;
  affine(s: State, pairIndex: number, p: Pt): Affine | null;
  fromAffine(s: State, pairIndex: number, uv: Affine): Pt | null;
  intercepts(s: State, k: number): Affine;
  interceptSum(s: State): number;
  tangentAffine(s: State, k: number): Affine & { t: number };
  crossingAffine(s: State, k: number): Affine;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core => cores["parabola-mesh"].ParabolaMeshCore as unknown as Core;

/* The core is exact up to floating point; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const distance = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const ENVELOPE_NOTE =
  "In coordinates u = SP/SA and v = SQ/SB, line k (numbered from 1 on the page, k = 0 here) joins u = (k+1)/n to v = (n-k)/n, so u/(k+1)/n + v/(n-k)/n = 1 and both intercepts sum to c = (n+1)/n. All n lines therefore touch the one curve sqrt(u) + sqrt(v) = sqrt(c) at u = c*t², v = c*(1-t)² with t = (k+1)/(n+1); that is an affine image of a parabola, so the tangent scan is a check of the drawing, not a separate curve fitted to it.";
const LIMIT_NOTE =
  "The page says the emerging curve touches the two segments at A and B. That is the limit: the finite-n envelope touches the rays at c*A and c*B, a fraction 1/n past the drawn points, so the overshoot shrinks as n grows. What passes exactly through B and A are the first and last drawn lines; crossings of neighbouring lines approach A and B from inside the finite-n envelope.";
const CONSTRUCTION_NOTE =
  "The core draws all consecutive pairs of the stack plus the wrap-around pair, but with exactly two points it draws only one mesh. Each mesh gets n lines whose whole-pixel endpoints are Math.round of the centre plus the two affine fractions, and the sample below reads those fractions back with the core's own affine inverse. A collinear centre and two points have no affine frame, which is reported rather than turned into a NaN.";

/** A point argument as { x, y } or [x, y], in the page's 600 x 500 board. */
function asPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isPlain(raw)) {
    if (raw.x === undefined || raw.y === undefined) {
      throw new Error(`argument "${label}" must have numeric x and y`);
    }
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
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

function nArg(C: Core, args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${JSON.stringify(args[key])}`);
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "${key}" must be between ${C.MIN_N} and ${C.MAX_N}, got ${n}`);
  }
  return n;
}

/** Points omitted from an action keep the applet's opening A and B. */
function pointListArg(C: Core, args: Json, key: string): Pt[] {
  const v = args[key];
  if (v === undefined || v === null) return [{ ...C.START.A }, { ...C.START.B }];
  if (!Array.isArray(v) || v.length < 2) {
    throw new Error(`argument "${key}" must be an array of at least two points`);
  }
  return v.map((p, i) => asPoint(p, `${key}[${i}]`));
}

/** A real core state; omitted centre, points and options keep the opening ones. */
function makeState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of numbers, points and options");
  return C.start({
    n: nArg(C, args, "n", C.DEFAULT_N),
    O: asPoint(args.O ?? C.START.O, "O"),
    points: pointListArg(C, args, "points"),
    alternate1: args.alternate1 === true,
    alternate2: args.alternate2 === true,
  });
}

/** The picture the core draws, and what its affine coordinates say about it. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const c = C.interceptSum(s);
  const A = s.points[0], B = s.points[1];
  const touchA = C.fromAffine(s, 0, { u: c, v: 0 });
  const touchB = C.fromAffine(s, 0, { u: 0, v: c });
  const overA = touchA && A ? distance(touchA, A) : null;
  const overB = touchB && B ? distance(touchB, B) : null;
  const rayA = distance(A, s.O);
  return {
    n: s.n,
    board: { width: C.WIDTH, height: C.HEIGHT },
    centre: pt(s.O),
    points: s.points.map((p, i) => ({ name: C.pointName(i), at: pt(p) })),
    meshes: g.pairs.map((pair, i) => ({
      mesh: i,
      from: C.pointName(pair.first),
      to: C.pointName(pair.second),
      affineFrame: C.affine(s, i, s.points[pair.first]) !== null,
    })),
    meshCount: g.pairs.length,
    lineCount: g.lines.length,
    interceptSum: r6(c),
    envelope: {
      equation: `sqrt(u) + sqrt(v) = sqrt(${r6(c)})`,
      touchesFirstRayAt: pt(touchA),
      touchesSecondRayAt: pt(touchB),
      overshootBeyondA: overA === null ? null : r6(overA),
      overshootBeyondB: overB === null ? null : r6(overB),
      overshootFraction: rayA > 0 && overA !== null ? r6(overA / rayA) : null,
    },
    colours: { alternateLinesGreen: s.alternate1, meshesSwapColours: s.alternate2 },
    result: C.result(s),
    moves: s.moves,
    explored: s.explored,
  };
}

const SAVED_ARGS = '{"n":5,"O":[303,250],"points":[[200,125],[400,125]]}';
const LIMIT_ARGS = '{"ns":[2,5,20,100],"O":[303,250],"points":[[200,125],[400,125]]}';
const LINES_ARGS = '{"n":5,"O":[303,250],"points":[[200,125],[400,125]],"alternate1":true,"alternate2":true}';

export function actions(): GameActions {
  return {
    envelope_equation: {
      describe:
        "With n lines per mesh (2 to 100, default 5), an optional centre O and at least two stack points (each [x, y] or { x, y } on the 600 x 500 board), run the real core and report the common intercept sum c = (n+1)/n and the parabola sqrt(u) + sqrt(v) = sqrt(c) it envelopes. The sample lines show the core's intercepts and tangency points with line, curve and slope residuals scanned over all n lines; the missing touches land at c*A and c*B, not at A and B, at finite n.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = makeState(C, args);
        const c = C.interceptSum(s);
        let worstLine = 0, worstCurve = 0, worstSlope = 0;
        for (let k = 0; k < s.n; k++) {
          const a = C.intercepts(s, k);
          const uv = C.tangentAffine(s, k);
          worstLine = Math.max(worstLine, Math.abs(uv.u / a.u + uv.v / a.v - 1));
          worstCurve = Math.max(worstCurve, Math.abs(Math.sqrt(uv.u) + Math.sqrt(uv.v) - Math.sqrt(c)));
          worstSlope = Math.max(worstSlope, Math.abs(-a.v / a.u + (1 - uv.t) / uv.t));
        }
        const ks = [0, Math.floor((s.n - 1) / 2), s.n - 1];
        const samples = ks.map((k) => {
          const a = C.intercepts(s, k);
          const uv = C.tangentAffine(s, k);
          return {
            lineNumber: k + 1,
            intercepts: { u: r6(a.u), v: r6(a.v) },
            touchAffine: { u: r6(uv.u), v: r6(uv.v), t: r6(uv.t) },
            touchPoint: pt(C.fromAffine(s, 0, uv)),
            residuals: {
              line: sig(uv.u / a.u + uv.v / a.v - 1),
              curve: sig(Math.sqrt(uv.u) + Math.sqrt(uv.v) - Math.sqrt(c)),
              slope: sig(-a.v / a.u + (1 - uv.t) / uv.t),
            },
          };
        });
        return {
          focus: "envelope equation",
          ...reading(C, s),
          tangents: {
            count: s.n,
            samples,
            worstResiduals: {
              line: sig(worstLine), curve: sig(worstCurve), slope: sig(worstSlope),
            },
            allTangent: Math.max(worstLine, worstCurve, worstSlope) < 1e-9,
          },
          note: ENVELOPE_NOTE + " " + LIMIT_NOTE,
        };
      },
    },

    finite_vs_limit: {
      describe:
        "For each requested n (the ns array, whole numbers 2 to 100, default [2, 5, 20, 100]) compare the finite drawing with the page's claim that the curve touches the rays at A and B: report c = (n+1)/n, the core's envelope touch points c*A and c*B, their pixel overshoot beyond A and B, and how close the first crossings of neighbouring lines get to B and A. It also checks that the first and last drawn lines still pass through B and A exactly, so the claim is shown to hold only as n grows.",
      args: LIMIT_ARGS,
      run: (args) => {
        const C = core();
        const base = makeState(C, { ...args });
        const raw = args.ns;
        const ns = raw === undefined || raw === null
          ? [2, 5, 20, 100]
          : Array.isArray(raw) ? raw.map((v) => Number(v)) : [];
        if (ns.length === 0 || ns.length > 10) {
          throw new Error('argument "ns" must be an array of 1 to 10 whole numbers between 2 and 100');
        }
        for (const n of ns) {
          if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
            throw new Error(`argument "ns" must have whole numbers between ${C.MIN_N} and ${C.MAX_N}, got ${n}`);
          }
        }
        const scales = ns.map((n) => {
          const s = C.start({ n, O: base.O, points: base.points,
            alternate1: base.alternate1, alternate2: base.alternate2 });
          const c = C.interceptSum(s);
          const A = s.points[0], B = s.points[1];
          const touchA = C.fromAffine(s, 0, { u: c, v: 0 });
          const touchB = C.fromAffine(s, 0, { u: 0, v: c });
          const first = C.fromAffine(s, 0, C.crossingAffine(s, 0));
          const last = C.fromAffine(s, 0, C.crossingAffine(s, n - 2));
          const lines = C.meshLines(s, 0, false);
          const rayA = distance(A, s.O);
          return {
            n,
            interceptSum: r6(c),
            overshootFraction: r6(c - 1),
            envelopeTouches: { onFirstRay: pt(touchA), onSecondRay: pt(touchB) },
            overshootPixels: {
              beyondA: touchA ? r6(distance(touchA, A)) : null,
              beyondB: touchB ? r6(distance(touchB, B)) : null,
              relativeToSA: rayA > 0 && touchA ? r6(distance(touchA, A) / rayA) : null,
            },
            firstCrossingNearB: { at: pt(first), distanceToB: first ? r6(distance(first, B)) : null },
            lastCrossingNearA: { at: pt(last), distanceToA: last ? r6(distance(last, A)) : null },
            drawnLinesThroughEnds: {
              firstThroughB: sig(C.distanceToLine(B, lines[0].from, lines[0].to)),
              lastThroughA: sig(C.distanceToLine(A, lines[n - 1].from, lines[n - 1].to)),
            },
          };
        });
        return {
          focus: "finite n versus the limit",
          centre: pt(base.O),
          openingPoints: base.points.map(pt),
          scales,
          overshootShrinksWithN: scales.every((row, i) =>
            i === 0 || (row.overshootPixels.relativeToSA ?? Infinity) < (scales[i - 1].overshootPixels.relativeToSA ?? 0)),
          note: LIMIT_NOTE + " " + ENVELOPE_NOTE,
        };
      },
    },

    line_construction: {
      describe:
        "With n, O, the stack of points and the two colour switches, rebuild the applet's mesh and read back how every sampled line was constructed: its page line number, whole-pixel endpoints, intercept fractions (k+1)/n and (n-k)/n, and the residual from inverting those endpoints through the core's affine frame. It reports every consecutive mesh (including the wrap-around pair when three or more points are stacked), the ray count, and whether the affine frame is degenerate.",
      args: LINES_ARGS,
      run: (args) => {
        const C = core();
        const s = makeState(C, args);
        const g = C.compute(s);
        const ks = [0, Math.floor((s.n - 1) / 2), s.n - 1];
        const meshes = g.pairs.map((pair, i) => {
          const raw = C.meshLines(s, i, false);
          const drawn = g.lines.slice(i * s.n, (i + 1) * s.n);
          return {
            mesh: i,
            from: C.pointName(pair.first),
            to: C.pointName(pair.second),
            affineFrame: C.affine(s, i, s.points[pair.first]) !== null,
            lines: raw.length,
            sample: ks.map((k) => {
              const a = C.intercepts(s, k);
              const startAff = C.affine(s, i, raw[k].from);
              const endAff = C.affine(s, i, raw[k].to);
              return {
                lineNumber: k + 1,
                drawn: drawn[k] ? { from: pt(drawn[k].from), to: pt(drawn[k].to), color: drawn[k].color } : null,
                unrounded: { from: pt(raw[k].from), to: pt(raw[k].to) },
                intercepts: { u: r6(a.u), v: r6(a.v) },
                endpointResiduals: {
                  from: startAff ? sig(Math.hypot(startAff.u - a.u, startAff.v)) : null,
                  to: endAff ? sig(Math.hypot(endAff.u, endAff.v - a.v)) : null,
                },
              };
            }),
          };
        });
        return {
          focus: "line construction",
          ...reading(C, s),
          meshesWithSamples: meshes,
          rays: g.spokes.length,
          totalDrawnLines: g.lines.length,
          note: CONSTRUCTION_NOTE + " " + ENVELOPE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parabola Mesh state version ${stateVersion}`);
  const C = core();
  const s = makeState(C, state);
  const savedMoves = numArg(state, "moves", 0);
  if (!Number.isFinite(savedMoves) || savedMoves < 0 || !Number.isInteger(savedMoves)) {
    throw new Error('saved field "moves" must be a nonnegative whole number');
  }
  s.moves = savedMoves;
  s.explored = state.explored === true;
  return {
    stateVersion,
    // Exactly the fields the page passes to Track.state(state).
    n: s.n,
    O: pt(s.O),
    points: s.points.map(pt),
    alternate1: s.alternate1,
    alternate2: s.alternate2,
    moves: savedMoves,
    explored: state.explored === true,
    // The core's reading of the same picture.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saved the line count n, the centre O, the stack of draggable points, the two colour switches, the move count and the explored flag; the core rebuilds the rounded mesh from those same numbers and measures its intercept sum and envelope. "
        + ENVELOPE_NOTE + " " + LIMIT_NOTE,
    },
  };
}

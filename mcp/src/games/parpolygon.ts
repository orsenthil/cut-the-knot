/*
 * run_game_logic actions and saved-position reader for Parpolygon.
 *
 * The real core is parpolygon/parpolygon-core.js, copied into
 * src/generated/cores/ at build time. A six-sided parpolygon has opposite
 * sides parallel; join corners 0,2,4 and 1,3,5 and the two yellow triangles
 * have the same area, namely (hexagon + small triangle)/2. With Hint on, the
 * applet draws the longest side of each little triangle Q[i] T[i] T[i+4],
 * cutting each yellow triangle into three parallelograms plus one small
 * triangle whose sides are the differences of opposite side lengths. Every
 * number below is measured by that core, including its |det| < 1 NaN cut-off.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  P: Pt[];
  jitters: number[];
  hint: boolean;
  moves: number;
  explored: boolean;
};
type Triangle = { name: string; vertices: Pt[] };
type Geometry = {
  P: Pt[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  dx: number; up: number; down: number;
  Qu: Pt[]; Qd: Pt[]; dir: Pt[]; T: Pt[];
  hintLines: { a: Pt; b: Pt }[];
  triangles: Triangle[];
};
type Claims = {
  polygon: number; small: number; even: number; odd: number; average: number;
  smallSides: number[]; oppositeDifferences: number[];
  parallel: number; scale: number;
  evenError: number; oddError: number; equalityError: number; sideError: number;
};
type Core = {
  N: number; WIDTH: number; HEIGHT: number; EDGE: number;
  PARALLEL_EPS: number; EXTENT: number; MIDDLE: number[]; OPENING: number[];
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  compute(s: State): Geometry;
  claims(s: State): Claims;
  result(s: State): string | null;
  convex(P: Pt[]): boolean;
  parallelResidual(P: Pt[]): number;
  dist(p: Pt, q: Pt): number;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mod(i: number): number;
  getParallelTo(a: Pt, b: Pt, c: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  finite(p: Pt | null | undefined): boolean;
};

const core = (): Core => cores["parpolygon"].ParpolygonCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const AREA_NOTE =
  "The page's area claim: each yellow triangle (corners 0,2,4 and corners 1,3,5 of the shifted copies) has area (area of the hexagon + area of the small dissection triangle)/2, so the two are equal. evenError, oddError and equalityError are the core's residuals divided by the picture's scale; below tolerance they confirm the claim. The equality needs a convex parpolygon: a violent drag that folds the hexagon can break it, and the core reports the residual rather than hiding it.";
const SSS_NOTE =
  "For a convex parpolygon the three opposite edge-vector sums u = e0+e3, v = e1+e4 and w = e2+e5 close up (u+v+w = 0), so they are the sides of a small triangle. Their lengths are the absolute differences of the opposite side lengths; the core measures both and the scaled sideError. Two such triangles are congruent by side-side-side, which is the page's SSS step. closureResidual is |u+v+w| in picture units.";
const HINT_NOTE =
  "For each corner Q[i] the applet takes the intersection T[i] of the line through Q[i] parallel to side i+1 with the line through Q[i+2] parallel to side i+3, then draws the longest side of the triangle Q[i] T[i] T[i+4] (the core's insideTest dot-product rule). Those six cuts split each yellow triangle into three parallelograms plus one copy of the small triangle. A cut whose intersection is dropped by the |det| < 1 cut-off is simply not drawn; Hint changes only which lines the page draws, not the geometry.";
const QUIRK_NOTE =
  "Two faithful applet quirks: GetParallelTo steps 100 side-lengths along a parallel (EXTENT), and Intersect returns NaN when |determinant| < 1 in the picture's pixel coordinates (PARALLEL_EPS). Here the near-parallel pair has a determinant below that cut-off, so the applet's intersection is not drawn even though the exact intersection exists far away; make the slopes differ more and the two routines agree.";

/** An example a client can paste; these are the fixture's opening wedge angles. */
const SAVED_ARGS = '{"jitters":[0.1,0.6,0.35,0.85,0.2,0.9],"hint":true}';

function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return readPoint(v, `argument "${key}"`);
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function jitterArg(C: Core, args: Json): number[] | undefined {
  if (args.jitters === undefined || args.jitters === null) return undefined;
  const a = numArray(args, "jitters");
  if (a.length !== C.N) throw new Error(`argument "jitters" must have ${C.N} numbers`);
  if (!a.every((u) => u >= 0 && u <= 1)) {
    throw new Error('argument "jitters" must be six wedge fractions between 0 and 1');
  }
  return a;
}

/** A real core state; omitted fields keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const jitters = jitterArg(C, args);
  const s = C.start(jitters ? { jitters } : {});
  if (args.P !== undefined && args.P !== null) {
    if (!Array.isArray(args.P) || args.P.length !== C.N) {
      throw new Error(`argument "P" must be an array of ${C.N} points`);
    }
    s.P = args.P.map((v, i) => readPoint(v, `P[${i}]`));
  }
  s.hint = boolArg(args, "hint", s.hint);
  const moves = num(args, "moves", s.moves);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(args.moves)}`);
  }
  s.moves = moves;
  s.explored = boolArg(args, "explored", s.explored);
  return s;
}

function measure(C: Core, s: State) {
  return {
    claims: C.claims(s),
    geom: C.compute(s),
    convex: C.convex(s.P),
    parallelSine: C.parallelResidual(s.P),
  };
}

function areaView(c: Claims) {
  return {
    hexagon: r6(c.polygon),
    smallTriangle: r6(c.small),
    evenTriangle: r6(c.even),
    oddTriangle: r6(c.odd),
    predictedAverage: r6(c.average),
  };
}

function errorView(c: Claims) {
  return {
    even: sig(c.evenError),
    odd: sig(c.oddError),
    equality: sig(c.equalityError),
  };
}

function equalAreas(c: Claims): boolean {
  return c.evenError < TOLERANCE && c.oddError < TOLERANCE && c.equalityError < TOLERANCE;
}

function sameEnds(a: Pt, b: Pt, pair: Pt[]): boolean {
  const close = (p: Pt, q: Pt): boolean => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;
  return (close(a, pair[0]) && close(b, pair[1])) || (close(a, pair[1]) && close(b, pair[0]));
}

export function actions(): GameActions {
  return {
    equal_area_triangles: {
      describe:
        "Measure the two yellow triangles on a six-sided parpolygon (opposite sides parallel). Pass six wedge angles as jitters in [0, 1], or six corners as P ([x, y] or {x, y}); an optional drag {index, point} applies the applet's corner drag and slides the other corners to keep the parallel pairs. The core reports the hexagon area, the small dissection triangle, both yellow areas, the predicted (hexagon + small)/2 and the scaled residuals, so it tells you whether the page's equal-area claim holds for this particular picture, including a folded one.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        let s = readState(C, args);
        if (args.drag !== undefined && args.drag !== null) {
          if (!isPlain(args.drag)) throw new Error('argument "drag" must be an object with index and point');
          const index = num(args.drag, "index");
          if (!Number.isInteger(index) || index < 0 || index >= C.N) {
            throw new Error(`argument "drag.index" must be an integer from 0 to ${C.N - 1}`);
          }
          const moved = C.move(s, { type: "point", index, point: pointArg(args.drag, "point") });
          if (!moved) throw new Error("the core rejected that drag");
          s = moved;
        }
        const m = measure(C, s);
        return {
          corners: s.P.map((p) => pt(p)),
          convex: m.convex,
          parallelSine: sig(m.parallelSine),
          areas: areaView(m.claims),
          scaledErrors: errorView(m.claims),
          tolerance: TOLERANCE,
          equalAreas: equalAreas(m.claims),
          hint: s.hint,
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: AREA_NOTE,
        };
      },
    },

    side_difference_triangle: {
      describe:
        "Check the side-side-side step behind the equal areas: in a convex parpolygon the three sums of opposite edge vectors close up and their lengths are exactly the absolute differences of the lengths of opposite sides. Give the same jitters or six corners as equal_area_triangles; the core measures the small triangle's sides against those differences and reports the closure residual and the scaled side error, so you can see when a folded hexagon breaks the claim.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        const edges = s.P.map((p, i) => C.sub(s.P[C.mod(i + 1)], p));
        const u = C.add(edges[0], edges[3]);
        const v = C.add(edges[1], edges[4]);
        const w = C.add(edges[2], edges[5]);
        const closure = Math.hypot(u.x + v.x + w.x, u.y + v.y + w.y);
        return {
          corners: s.P.map((p) => pt(p)),
          oppositeEdgeSums: { u: pt(u), v: pt(v), w: pt(w) },
          closureResidual: sig(closure),
          smallTriangleSides: m.claims.smallSides.map(r6),
          oppositeSideDifferences: m.claims.oppositeDifferences.map(r6),
          scaledSideError: sig(m.claims.sideError),
          tolerance: TOLERANCE,
          sssHolds: m.claims.sideError < TOLERANCE && closure < TOLERANCE,
          note: SSS_NOTE,
        };
      },
    },

    hint_dissection: {
      describe:
        "Show one dashed Hint cut and the little triangle it belongs to. Give the same jitters or six corners plus an optional corner index 0 to 5 (default 0); the core copies the hexagon into the even or odd band, intersects the two parallels for T[i] and T[i+4], measures the three sides of Q[i] T[i] T[i+4], and draws the longest of them. The drawn endpoints, their lengths, the yellow triangle's vertices and the small triangle's area all come from that core, including a cut it cannot draw because of its |det| < 1 test.",
      args: '{"jitters":[0.1,0.6,0.35,0.85,0.2,0.9],"corner":0}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const i = Math.trunc(num(args, "corner", 0));
        if (!Number.isInteger(i) || i < 0 || i >= C.N) {
          throw new Error(`argument "corner" must be an integer from 0 to ${C.N - 1}`);
        }
        const m = measure(C, s);
        const g = m.geom;
        const k = C.mod(i + 4);
        const copy = i % 2 === 0 ? g.Qu : g.Qd;
        const q = copy[i];
        const ti = g.T[i];
        const tk = g.T[k];
        const drawable = C.finite(ti) && C.finite(tk);
        const raw = drawable ? [C.dist(q, ti), C.dist(q, tk), C.dist(ti, tk)] : null;
        const longest = raw ? raw.indexOf(Math.max(...raw)) : null;
        const pair = longest === 0 ? [q, ti] : longest === 1 ? [q, tk] : longest === 2 ? [ti, tk] : null;
        return {
          corner: i,
          hintOn: true,
          yellowCopy: i % 2 === 0 ? "even" : "odd",
          yellowTriangle: g.triangles[i % 2 === 0 ? 0 : 1].vertices.map((p) => pt(p)),
          little: {
            Q: pt(q),
            T_i: pt(ti),
            T_i4: pt(tk),
            sideLengths: raw ? raw.map(r6) : [null, null, null],
            longestSideIndex: longest,
          },
          drawnCut: { from: pt(g.hintLines[i].a), to: pt(g.hintLines[i].b) },
          usesLongestSide: pair ? sameEnds(g.hintLines[i].a, g.hintLines[i].b, pair) : false,
          allCutsDrawn: g.T.every((p) => C.finite(p)),
          smallTriangleArea: r6(m.claims.small),
          note: HINT_NOTE,
        };
      },
    },

    intersection_nan_quirk: {
      describe:
        "Reproduce the applet's near-parallel cut-off on two lines you supply as lines: [[[x1,y1],[x2,y2]], [[x3,y3],[x4,y4]]], or omit them for a nearly parallel pair. The core computes the same determinant as GeoSDoub.Intersect, reports whether that routine draws a point, and compares it with an exact intersection; a determinant below the core's pixel-scale epsilon gives NaN even though the lines do cross. Widen the slope gap and the two routines agree.",
      args: '{}',
      run: (args) => {
        const C = core();
        const fallback = [
          [{ x: 0, y: 0 }, { x: 100, y: 0.005 }],
          [{ x: 0, y: 10 }, { x: 100, y: 10.004 }],
        ];
        let lines: Pt[][];
        if (args.lines === undefined || args.lines === null) {
          lines = fallback;
        } else {
          if (!Array.isArray(args.lines) || args.lines.length !== 2) {
            throw new Error('argument "lines" must be two lines of two points each');
          }
          lines = args.lines.map((line, i) => {
            if (!Array.isArray(line) || line.length !== 2) {
              throw new Error(`argument "lines[${i}]" must be two points`);
            }
            return [readPoint(line[0], `lines[${i}][0]`), readPoint(line[1], `lines[${i}][1]`)];
          });
        }
        const [A, B] = lines[0];
        const [D, E] = lines[1];
        const a1 = A.y - B.y, b1 = B.x - A.x, c1 = A.x * B.y - A.y * B.x;
        const a2 = D.y - E.y, b2 = E.x - D.x, c2 = D.x * E.y - D.y * E.x;
        const det = a1 * b2 - a2 * b1;
        const drawn = C.intersect(A, B, D, E);
        const exact = C.intersectExact(A, B, D, E);
        return {
          lines: { first: lines[0].map((p) => pt(p)), second: lines[1].map((p) => pt(p)) },
          determinant: r6(det),
          parallelEpsilon: C.PARALLEL_EPS,
          extent: C.EXTENT,
          drawnIntersection: { point: pt(drawn), drawn: C.finite(drawn) },
          exactIntersection: { point: pt(exact), exists: exact !== null },
          agrees: C.finite(drawn) && exact !== null && C.dist(drawn, exact) < 1e-6,
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parpolygon state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const m = measure(C, s);
  const c = m.claims;
  return {
    stateVersion,
    // The fields the page saved.
    P: s.P.map((p) => pt(p)),
    jitters: s.jitters.map(r6),
    hint: s.hint,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      corners: s.P.map((p) => pt(p)),
      convex: m.convex,
      parallelSine: sig(m.parallelSine),
      areas: areaView(c),
      scaledErrors: errorView(c),
      tolerance: TOLERANCE,
      equalAreas: equalAreas(c),
      sides: {
        smallTriangle: c.smallSides.map(r6),
        oppositeDifferences: c.oppositeDifferences.map(r6),
        scaledSideError: sig(c.sideError),
        sssHolds: c.sideError < TOLERANCE,
      },
      triangles: m.geom.triangles.map((t) => ({ name: t.name, vertices: t.vertices.map((p) => pt(p)) })),
      cutsDrawn: m.geom.T.filter((p) => C.finite(p)).length,
      result: C.result(s),
      note:
        "Track.state saves the six corners, the six wedge angles, the Hint flag, the move count and the explored flag; the core rebuilds the two shifted copies, the yellow triangles and the dissection from those corners and re-measures the area and side-difference claims. "
        + `${AREA_NOTE} ${SSS_NOTE}`,
    },
  };
}

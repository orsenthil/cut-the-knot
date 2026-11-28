/*
 * run_game_logic actions and saved-position reader for Polygon To Triangle.
 *
 * The real core is polygon-to-triangle/polygon-to-triangle-core.js, copied into
 * src/generated/cores/ at build time. Grab a corner b with neighbours a and c,
 * slide it along the line through b parallel to ac (a shear), and the ear abc
 * keeps its area; when the slide puts b on the extension of the side next to a
 * or c, that neighbour can be dropped, one corner fewer and the same shoelace
 * area. Repeat to reach a triangle. Every number below is measured by that
 * core, including its |cross| < 50 collinearity tolerance. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Removed = { point: Pt; coef: number; side: string; a: Pt; b: Pt };
type Drag = { index: number; base: Pt; dir: Pt };
type State = {
  n: number;
  points: Pt[];
  removed: Removed[];
  drag: Drag | null;
  moves: number;
  explored: boolean;
  last?: Json;
};
type EarTarget = { side: string; point: Pt | null };
type Core = {
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  COLLINEAR_TOLERANCE: number;
  PARALLEL_FACTOR: number;
  start(options?: Json): State;
  grab(state: State, j: number): State | null;
  dragTo(state: State, target: Pt): State | null;
  finishDrag(state: State): State;
  shear(state: State, j: number, target: Pt): State | null;
  earTargets(state: State, j: number): EarTarget[];
  parallelPoint(p: Pt, a: Pt, b: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  cross(p: Pt, q: Pt): number;
  coefficient(p: Pt, q: Pt, r: Pt): number;
  signedArea(points: Pt[]): number;
  area(state: State): number;
  earArea(a: Pt, b: Pt, c: Pt): number;
  isCollinear(p: Pt, q: Pt, r: Pt): boolean;
  isConvex(points: Pt[]): boolean;
  isTriangle(state: State): boolean;
  result(state: State): string | null;
  clampN(n: number): number;
};

const core = (): Core => cores["polygon-to-triangle"].PolygonToTriangleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The page's saved opening position, copied from its live fixture. */
const SAVED_FIELDS =
  '"points":[' +
  '{"x":293.7626751481021,"y":215.1602122246073},' +
  '{"x":239.9200399846031,"y":286.20551262899426},' +
  '{"x":146.52057708050444,"y":278.51720400140175},' +
  '{"x":106.14994287283301,"y":214.73657956336854},' +
  '{"x":127.02547502401438,"y":139.17468697549307},' +
  '{"x":213.00290428793787,"y":105.89407840056649},' +
  '{"x":259.68392489760674,"y":126.08904608370393}],' +
  '"n":7';
const SAVED_ARGS = `{${SAVED_FIELDS}}`;

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointArg(v: unknown, key: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = num(v, "x");
    y = num(v, "y");
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** An optional whole polygon; when absent the core's seeded Reset points are used. */
function pointsArg(args: Json): Pt[] | null {
  const v = args.points;
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length < 3) {
    throw new Error('argument "points" must be an array of at least three finite points');
  }
  return v.map((p, i) => pointArg(p, `points[${i}]`));
}

function removedArg(v: unknown): Removed[] {
  if (!Array.isArray(v)) throw new Error('argument "removed" must be an array of dropped corners');
  return v.map((item, i) => {
    if (!isPlain(item)) throw new Error(`removed[${i}] must be an object`);
    return {
      point: pointArg(item.point, `removed[${i}].point`),
      coef: num(item, "coef"),
      side: String(item.side),
      a: pointArg(item.a, `removed[${i}].a`),
      b: pointArg(item.b, `removed[${i}].b`),
    };
  });
}

function dragArg(v: unknown): Drag | null {
  if (v === undefined || v === null) return null;
  if (!isPlain(v)) throw new Error('argument "drag" must be an object or null');
  return {
    index: Math.trunc(num(v, "index")),
    base: pointArg(v.base, "drag.base"),
    dir: pointArg(v.dir, "drag.dir"),
  };
}

/** A real core state; omitted fields keep the core's opening values. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of polygon fields and options");
  const pts = pointsArg(args);
  let s: State;
  if (pts) {
    if (pts.length > C.MAX_N) {
      throw new Error(`argument "points" has ${pts.length} corners, more than the page's ${C.MAX_N}`);
    }
    s = C.start({ n: pts.length, points: pts });
  } else {
    let n = C.DEFAULT_N;
    if (args.n !== undefined && args.n !== null) {
      const given = num(args, "n");
      if (given < C.MIN_N || given > C.MAX_N) {
        throw new Error(`argument "n" must be from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args.n)}`);
      }
      n = C.clampN(given);
    }
    s = C.start({ n, seed: num(args, "seed", 1) });
  }
  // Track.state keeps the spinner's original n even after corners drop off.
  if (args.n !== undefined && args.n !== null) s.n = C.clampN(num(args, "n"));
  if (args.removed !== undefined && args.removed !== null) s.removed = removedArg(args.removed);
  if (args.drag !== undefined && args.drag !== null) s.drag = dragArg(args.drag);
  if (args.moves !== undefined && args.moves !== null) s.moves = Math.trunc(num(args, "moves"));
  if (args.explored === true) s.explored = true;
  if (isPlain(args.last)) s.last = args.last;
  return s;
}

function indexArg(args: Json, key: string, fallback: number, length: number): number {
  const v = args[key];
  const j = v === undefined || v === null ? fallback : Math.trunc(num(args, key));
  if (!Number.isInteger(j) || j < 0 || j >= length) {
    throw new Error(`argument "${key}" must be a corner from 0 to ${length - 1}, got ${JSON.stringify(v)}`);
  }
  return j;
}

/** What every action and position() say about one polygon, measured by the core. */
function reading(C: Core, s: State) {
  const area = C.area(s);
  return {
    corners: s.points.length,
    n: s.n,
    area: r6(area),
    signedArea: r6(C.signedArea(s.points)),
    convex: C.isConvex(s.points),
    triangle: C.isTriangle(s),
    removedCount: s.removed.length,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SHEAR_NOTE =
  "Sliding corner b parallel to the diagonal ac is a shear: its distance from ac is fixed, so the ear's area base*height/2 and the polygon's shoelace area stay fixed. The exact targets are where b must land for the neighbour two corners away to fall on the new side; the core's |cross| < 50 test decides the drop.";
const TWO_EARS_NOTE =
  "Every corner of a convex polygon offers two ears, one on each side: the two exact slide targets drop the previous or the next neighbour. The core performs each shear to check which targets really remove a corner and that the area survives; the two ears theorem is what guarantees at least two removable corners for any simple polygon with four or more corners.";
const REDUCTION_NOTE =
  "Each shear drops one corner lying on a straight side; inserting or removing a point in the middle of a side adds two cancelling shoelace terms, so the area does not change. Repeatedly taking an exact ear target takes any convex polygon to a triangle of the same area.";
const CUTOFF_NOTE =
  "The applet calls three points collinear when |cross(Q-P, R-P)| < 50 board units squared, so a shear just inside that cutoff still snaps the watched neighbour onto the new side. The snapped point is put at the core's projected coefficient, so a boundary snap changes the area by |cross|/2; outside the cutoff the move is only a shear and the area is exactly preserved.";

/** Cross-product samples for the cutoff demo, kept finite and few. */
function crossesArg(args: Json, C: Core): number[] {
  const v = args.crosses;
  if (v === undefined || v === null) {
    return [0, C.COLLINEAR_TOLERANCE - 1, C.COLLINEAR_TOLERANCE, C.COLLINEAR_TOLERANCE + 10];
  }
  if (!Array.isArray(v) || v.length < 1 || v.length > 12) {
    throw new Error('argument "crosses" must be an array of 1 to 12 finite cross products');
  }
  return v.map((x, i) => {
    const k = Number(x);
    if (!Number.isFinite(k)) throw new Error(`crosses[${i}] must be a finite number`);
    return k;
  });
}

export function actions(): GameActions {
  return {
    ear_shear: {
      describe:
        "For a polygon given as points ([x, y] or { x, y }; omit to use the core's seeded n-gon with optional n and seed), slide corner 'index' (default 0) parallel to the diagonal joining its neighbours; with no 'to' target the core's exact ear target is used so a neighbour drops, and with 'to' you choose your own slide point. Reports the ear's area before and after against the same two neighbours, the whole polygon's shoelace area, the slide line, whether a neighbour was removed with its coefficient, and core-measured convexity.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const j = indexArg(args, "index", 0, s.points.length);
        const targets = C.earTargets(s, j);
        const exact = targets.find((t) => t.point !== null)?.point;
        const target = args.to === undefined || args.to === null ? exact : pointArg(args.to, "to");
        if (!target) throw new Error(`no finite ear target for corner ${j}; try another corner or a 'to' point`);
        const n = s.points.length;
        const prev = (j + n - 1) % n, next = (j + 1) % n;
        const grabbed = C.grab(s, j);
        if (!grabbed || !grabbed.drag) throw new Error(`corner ${j} cannot be grabbed in this state`);
        const moved = C.dragTo(grabbed, target);
        if (!moved) throw new Error("the target could not be projected onto the slide line");
        const after = C.finishDrag(moved);
        const landed = moved.points[j];
        const earBefore = C.earArea(s.points[prev], s.points[j], s.points[next]);
        const earAfter = C.earArea(s.points[prev], landed, s.points[next]);
        const areaBefore = C.area(s), areaAfter = C.area(after);
        const last = after.last;
        return {
          index: j,
          neighbours: { a: pt(s.points[prev]), b: pt(s.points[j]), c: pt(s.points[next]) },
          slideLine: {
            from: pt(grabbed.drag.base),
            to: pt(C.parallelPoint(grabbed.drag.base, s.points[prev], s.points[next])),
          },
          target: pt(target),
          landed: pt(landed),
          earArea: {
            before: r6(earBefore),
            afterSameNeighbours: r6(earAfter),
            unchanged: Math.abs(earAfter - earBefore) < 1e-8,
          },
          area: {
            before: r6(areaBefore),
            after: r6(areaAfter),
            unchanged: Math.abs(areaAfter - areaBefore) < 1e-8,
          },
          exactEarTargets: targets.map((t) => ({ side: t.side, point: pt(t.point) })),
          outcome: last && last.type === "remove"
            ? { type: "remove", index: last.index, side: last.side, coef: r6(num(last, "coef")) }
            : { type: "shear" },
          corners: { before: n, after: after.points.length },
          convexAfter: C.isConvex(after.points),
          result: C.result(after),
          note: SHEAR_NOTE,
        };
      },
    },

    two_ears: {
      describe:
        "For the same polygon, take both exact ear targets at every corner and actually perform each shear with the real core, so the list says which neighbours are genuinely dropped (the core's collinearity test decides). Counts distinct removable corners and checks the two ears theorem, and reports the area and convexity after each candidate move; needs at least four corners.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        if (s.points.length < 4) {
          throw new Error("the two ears theorem needs at least four corners; use a polygon with 4 or more");
        }
        const startArea = C.area(s);
        const ears = [];
        for (let j = 0; j < s.points.length; j++) {
          for (const t of C.earTargets(s, j)) {
            if (!t.point) continue;
            const after = C.shear(s, j, t.point);
            const last = after?.last;
            const removed = !!last && last.type === "remove";
            ears.push({
              index: j,
              side: t.side,
              target: pt(t.point),
              removed,
              removedIndex: removed && last ? last.index : null,
              cornersAfter: after ? after.points.length : null,
              areaAfter: after ? r6(C.area(after)) : null,
              areaKept: after ? Math.abs(C.area(after) - startArea) < 1e-6 : false,
              convexAfter: after ? C.isConvex(after.points) : null,
            });
          }
        }
        const all = ears.filter((e) => e.removed);
        const corners = new Set(all.map((e) => e.index)).size;
        return {
          corners: s.points.length,
          convex: C.isConvex(s.points),
          area: r6(startArea),
          ears,
          targetsThatRemove: all.length,
          removableCorners: corners,
          atLeastTwoEars: corners >= 2,
          note: TWO_EARS_NOTE,
        };
      },
    },

    reduce_to_triangle: {
      describe:
        "Starting from the given polygon, repeatedly shear at the first exact ear target the core offers until three corners remain, recording each dropped neighbour and the shoelace area at every step. Reports whether the final triangle has the original area and the core's result; a polygon with no usable ear stops early and is reported as stuck.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        let s = readState(C, args);
        const startArea = C.area(s), startCorners = s.points.length;
        const steps = [];
        let guard = 0;
        while (!C.isTriangle(s) && guard++ <= C.MAX_N) {
          let next: State | null = null;
          let used: { index: number; side: string; removedIndex: unknown } | null = null;
          for (let j = 0; j < s.points.length && !next; j++) {
            for (const t of C.earTargets(s, j)) {
              if (!t.point) continue;
              const attempt = C.shear(s, j, t.point);
              const last = attempt?.last;
              if (attempt && last && last.type === "remove") {
                next = attempt;
                used = { index: j, side: t.side, removedIndex: last.index };
                break;
              }
            }
          }
          if (!next || !used) break;
          steps.push({
            corner: used.index,
            side: used.side,
            removedIndex: used.removedIndex,
            cornersAfter: next.points.length,
            areaAfter: r6(C.area(next)),
          });
          s = next;
        }
        const finalArea = C.area(s);
        return {
          startCorners,
          finalCorners: s.points.length,
          steps,
          startArea: r6(startArea),
          finalArea: r6(finalArea),
          areaDifference: r6(finalArea - startArea),
          areaPreserved: Math.abs(finalArea - startArea) < 1e-6,
          reachedTriangle: C.isTriangle(s),
          convex: C.isConvex(s.points),
          result: C.result(s),
          note: REDUCTION_NOTE,
        };
      },
    },

    collinearity_cutoff: {
      describe:
        "For corner 'index' (default 0), slide it to points on its shear line whose cross product with the watched neighbour is each value in 'crosses' (default 0, 49, 50, 60), then let the core apply its |cross| < 50 collinearity test and finish each shear. Shows the exact cutoff where a neighbour stops being dropped, the coefficient of the snapped dot, and the resulting area.",
      args: `{${SAVED_FIELDS},"index":0,"crosses":[0,49,50,60]}`,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const j = indexArg(args, "index", 0, s.points.length);
        const crosses = crossesArg(args, C);
        const n = s.points.length;
        const prev = (j + n - 1) % n, next = (j + 1) % n;
        // The same watched triple the core builds for a previous-side removal.
        const P = s.points[(j + n - 2) % n], R = s.points[prev], base = s.points[j];
        const dir = C.sub(s.points[prev], s.points[next]);
        const crossAtBase = C.cross(C.sub(base, P), C.sub(R, P));
        const crossPerUnit = C.cross(dir, C.sub(R, P));
        if (Math.abs(crossPerUnit) < 1e-12) {
          throw new Error("this corner's slide line is parallel to the watched side; choose another corner");
        }
        const samples = crosses.map((k) => {
          const target = C.add(base, C.mul(dir, (k - crossAtBase) / crossPerUnit));
          const measured = C.cross(C.sub(target, P), C.sub(R, P));
          const after = C.shear(s, j, target);
          const last = after?.last;
          const removed = !!last && last.type === "remove";
          return {
            cross: r6(k),
            measuredCross: r6(measured),
            collinear: C.isCollinear(P, target, R),
            removed,
            side: removed && last ? last.side : null,
            coefficient: removed && last ? r6(num(last, "coef")) : null,
            area: after ? r6(C.area(after)) : null,
          };
        });
        return {
          index: j,
          tolerance: C.COLLINEAR_TOLERANCE,
          watched: { P: pt(P), Q: pt(base), R: pt(R) },
          samples,
          note: CUTOFF_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that polygon with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Polygon To Triangle state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved position must be an object");
  if (state.points === undefined || state.points === null) {
    throw new Error('saved Polygon To Triangle position is missing "points"');
  }
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    n: s.n,
    points: s.points.map(pt),
    removed: s.removed.map((r) => ({
      point: pt(r.point), coef: r6(r.coef), side: r.side, a: pt(r.a), b: pt(r.b),
    })),
    drag: s.drag
      ? { index: s.drag.index, base: pt(s.drag.base), dir: pt(s.drag.dir) }
      : null,
    moves: s.moves,
    explored: s.explored,
    last: isPlain(state.last) ? state.last : null,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the original corner count, the current corners, the dropped corners with their coefficients, any drag in progress, the move count, the explored flag and the last event; the core rebuilds the polygon from those corners and re-measures its shoelace area, convexity and result. "
        + `${SHEAR_NOTE} ${CUTOFF_NOTE}`,
    },
  };
}

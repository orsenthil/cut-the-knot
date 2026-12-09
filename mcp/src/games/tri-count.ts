/*
 * run_game_logic actions and saved-position reader for Tri Count.
 *
 * Bogomolny's applet draws an N-gon with M extra points inside it, and the
 * player joins points with straight segments that never cross and are never a
 * polygon side. A full picture is a triangulation. The real core is
 * tri-count/tri-count-core.js, copied into src/generated/cores/ at build time;
 * every count, verdict and legal move below comes from it.
 *
 * The page's maths is the invariant this reader demonstrates: with N corners
 * and M inside dots a finished picture always has K = N - 2 + 2M triangles and
 * S = N - 3 + 3M drawn segments, however the player chooses the order. Counting
 * angles gives 180K = 180(N - 2) + 360M; counting the triangles' sides gives
 * 3K = N + 2S. This is a demo with no win or loss: a board is finished ("done")
 * when S segments have been drawn. See _shared.ts for the module shape.
 *
 * Points keep the core's 0-based indices: 0..N-1 are the polygon corners and
 * N..N+M-1 are the inside dots. The page labels them 1-based (Point 1, and so
 * on); the labelled points in the actions below give both.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Seg = [number, number];
type State = { n: number; m: number; seed: number; points: Pt[]; segments: Seg[] };
type Verdict = "ok" | "same" | "crosses" | "side" | "finished" | "missing";
type Core = {
  MIN_N: number;
  MAX_N: number;
  MIN_M: number;
  MAX_M: number;
  DEFAULT_N: number;
  DEFAULT_M: number;
  MESSAGES: {
    same: string;
    crosses: string;
    side: string;
    finished: string;
    count(k: number): string;
    total(k: number, t: number): string;
  };
  start(options?: { n?: number; m?: number; seed?: number }): State;
  maxSegments(n: number, m: number): number;
  triangleCount(n: number, m: number): number;
  segmentFromTriangles(n: number, m: number): number;
  classify(state: State, a: number, b: number): Verdict;
  add(state: State, a: number, b: number): State | null;
  legalMoves(state: State): Seg[];
  result(state: State): "done" | null;
  counts(state: State): { segments: number; maxSegments: number; triangles: number };
};

const core = (): Core =>
  (cores as unknown as Record<string, { TriCountCore: Core }>)["tri-count"].TriCountCore;

/** A finite integer argument: numbers and numeric strings pass, booleans,
 *  objects, blanks, fractions and infinities do not. */
function intValue(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be an integer, got ${JSON.stringify(raw)}`);
  }
  if (typeof raw === "string" && raw.trim() === "") {
    throw new Error(`${label} must be an integer, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`${label} must be an integer, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function rangedInt(raw: unknown, label: string, lo: number, hi: number): number {
  const n = intValue(raw, label);
  if (n < lo || n > hi) {
    throw new Error(`${label} must be between ${lo} and ${hi}, got ${n}`);
  }
  return n;
}

function optRangedInt(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const raw = args[key];
  return raw === undefined || raw === null ? fallback : rangedInt(raw, `argument "${key}"`, lo, hi);
}

function optSeed(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  return intValue(raw, 'argument "seed"') >>> 0;
}

function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  if (typeof raw === "string" && raw.trim() === "") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** Segments may arrive as [a, b] pairs (the saved shape) or as { a, b }. */
function readSegments(raw: unknown, label: string): Seg[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`${label} must be an array of [a, b] segment pairs`);
  }
  return raw.map((seg, i) => {
    if (Array.isArray(seg)) {
      if (seg.length !== 2) throw new Error(`${label}[${i}] must be a [a, b] pair`);
      return [intValue(seg[0], `${label}[${i}][0]`), intValue(seg[1], `${label}[${i}][1]`)] as Seg;
    }
    if (seg && typeof seg === "object") {
      const o = seg as Json;
      return [intValue(o.a, `${label}[${i}].a`), intValue(o.b, `${label}[${i}].b`)] as Seg;
    }
    throw new Error(`${label}[${i}] must be a [a, b] pair or an { a, b } object`);
  });
}

/** The page's wording for a refusal. A missing point gets the same
 *  "should not cross" line the page shows, as in tri-count.js. */
function refusalMessage(C: Core, verdict: Verdict): string {
  switch (verdict) {
    case "same":
      return C.MESSAGES.same;
    case "side":
      return C.MESSAGES.side;
    case "finished":
      return C.MESSAGES.finished;
    case "crosses":
    case "missing":
      return C.MESSAGES.crosses;
    case "ok":
      return "";
  }
}

function labelledPoints(state: State) {
  return state.points.map((p, i) =>
    i < state.n
      ? { index: i, point: i + 1, kind: "corner" as const, x: p.x, y: p.y }
      : { index: i, point: i + 1, kind: "inside dot" as const, inside: i - state.n + 1, x: p.x, y: p.y },
  );
}

/** Start a seeded board exactly as the page does (its seed is random unless
 *  one is supplied, in which case the same layout is rebuilt). */
function boardFromArgs(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional "n", "m", "seed" and "segments"');
  }
  const n = optRangedInt(args, "n", C.DEFAULT_N, C.MIN_N, C.MAX_N);
  const m = optRangedInt(args, "m", C.DEFAULT_M, C.MIN_M, C.MAX_M);
  const seed = optSeed(args.seed);
  return seed === undefined ? C.start({ n, m }) : C.start({ n, m, seed });
}

/** Replay drawn segments through the core, refusing any the page would refuse. */
function replay(C: Core, state: State, rawSegments: unknown, label = "segments"): State {
  const segments = readSegments(rawSegments, label);
  let cur = state;
  segments.forEach(([a, b], i) => {
    const verdict = C.classify(cur, a, b);
    if (verdict !== "ok") {
      throw new Error(
        `${label}[${i}] [${a}, ${b}] cannot be drawn here (${verdict}: ${refusalMessage(C, verdict)}). ` +
        "Fix or drop that segment before asking about the rest of the board.",
      );
    }
    const next = C.add(cur, a, b);
    if (!next) throw new Error(`${label}[${i}] [${a}, ${b}] cannot be drawn here (${verdict}).`);
    cur = next;
  });
  return cur;
}

/** What the core says about a position: its counts, its formula checks and a
 *  sample of the segments that could still be drawn. */
function reading(C: Core, state: State) {
  const counts = C.counts(state);
  const legal = C.legalMoves(state);
  const result = C.result(state);
  const fromTriangles = C.segmentFromTriangles(state.n, state.m);
  const triangleAngles = 180 * counts.triangles;
  const cornerAndInsideAngles = 180 * (state.n - 2) + 360 * state.m;
  const triangleSides = 3 * counts.triangles;
  const boundaryPlusTwiceSegments = state.n + 2 * counts.maxSegments;
  return {
    n: state.n,
    m: state.m,
    seed: state.seed,
    totalPoints: state.points.length,
    cornerIndices: Array.from({ length: state.n }, (_, i) => i),
    insideIndices: Array.from({ length: state.m }, (_, i) => state.n + i),
    segments: state.segments.map(([a, b]) => [a, b] as Seg),
    segmentsDrawn: counts.segments,
    segmentsNeeded: counts.maxSegments,
    segmentsRemaining: Math.max(0, counts.maxSegments - counts.segments),
    trianglesWhenFull: counts.triangles,
    finished: result === "done",
    result,
    legalMoveCount: legal.length,
    exampleLegalMoves: legal.slice(0, 12),
    formula: {
      triangles: `K = N - 2 + 2M = ${state.n} - 2 + 2*${state.m} = ${counts.triangles}`,
      segments: `S = N - 3 + 3M = ${state.n} - 3 + 3*${state.m} = ${counts.maxSegments}`,
      segmentFromTriangles: fromTriangles,
      segmentFormulaMatches: fromTriangles === counts.maxSegments,
      angleSumCheck: {
        triangleAngles,
        cornerAndInsideAngles,
        holds: triangleAngles === cornerAndInsideAngles,
      },
      sideCountCheck: {
        triangleSides,
        boundaryPlusTwiceSegments,
        holds: triangleSides === boundaryPlusTwiceSegments,
      },
    },
  };
}

type Reading = ReturnType<typeof reading>;

function countsNote(r: Reading): string {
  return (
    `The finished totals are fixed whatever order the remaining segments are drawn in: ` +
    `${r.formula.triangles} and ${r.formula.segments}. Counting angles: the triangles' angles add to ` +
    `${r.formula.angleSumCheck.triangleAngles} degrees, the same as ${r.formula.angleSumCheck.cornerAndInsideAngles}. ` +
    `Counting sides: 3 triangles' sides = ${r.formula.sideCountCheck.triangleSides} = ` +
    `${r.n} polygon sides counted once plus the ${r.segmentsNeeded} drawn segments counted twice.`
  );
}

export function actions(): GameActions {
  return {
    predict_counts: {
      describe:
        "Predict a finished Tri Count board before drawing: for an N-gon (n, 4 to 40 corners) with M inside dots (m, 0 to 20), run the core's formulas and report the segments needed S = N - 3 + 3M and the triangles K = N - 2 + 2M, checked by counting angles (180K = 180(N-2) + 360M) and triangle sides (3K = N + 2S). Also reports the no-inside-dots diagonal count N - 3 and what one more corner or one more inside dot adds. Each inside dot adds exactly 3 segments and 2 triangles; the order of drawing cannot change the totals.",
      args: '{"n":5,"m":2}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object like {"n":5,"m":2}');
        }
        const n = optRangedInt(args, "n", C.DEFAULT_N, C.MIN_N, C.MAX_N);
        const m = optRangedInt(args, "m", C.DEFAULT_M, C.MIN_M, C.MAX_M);
        const segmentsNeeded = C.maxSegments(n, m);
        const trianglesWhenFull = C.triangleCount(n, m);
        const fromTriangles = C.segmentFromTriangles(n, m);
        const triangleAngles = 180 * trianglesWhenFull;
        const cornerAndInsideAngles = 180 * (n - 2) + 360 * m;
        const withOneMoreDot = m < C.MAX_M
          ? {
              segmentsNeeded: C.maxSegments(n, m + 1),
              trianglesWhenFull: C.triangleCount(n, m + 1),
              addedSegments: C.maxSegments(n, m + 1) - segmentsNeeded,
              addedTriangles: C.triangleCount(n, m + 1) - trianglesWhenFull,
            }
          : null;
        const withOneMoreCorner = n < C.MAX_N
          ? {
              segmentsNeeded: C.maxSegments(n + 1, m),
              trianglesWhenFull: C.triangleCount(n + 1, m),
              addedSegments: C.maxSegments(n + 1, m) - segmentsNeeded,
              addedTriangles: C.triangleCount(n + 1, m) - trianglesWhenFull,
            }
          : null;
        return {
          n,
          m,
          totalPoints: n + m,
          segmentsNeeded,
          trianglesWhenFull,
          segmentFromTriangles: fromTriangles,
          segmentFormulaMatches: fromTriangles === segmentsNeeded,
          angleSumCheck: {
            triangleAngles,
            cornerAndInsideAngles,
            holds: triangleAngles === cornerAndInsideAngles,
          },
          sideCountCheck: {
            triangleSides: 3 * trianglesWhenFull,
            boundaryPlusTwiceSegments: n + 2 * segmentsNeeded,
            holds: 3 * trianglesWhenFull === n + 2 * segmentsNeeded,
          },
          withNoInsideDots: {
            segmentsNeeded: C.maxSegments(n, 0),
            trianglesWhenFull: C.triangleCount(n, 0),
            note: "With M = 0 the segments are the polygon's diagonals, N - 3 of them.",
          },
          withOneMoreInsideDot: withOneMoreDot,
          withOneMoreCorner: withOneMoreCorner,
          ranges: { n: [C.MIN_N, C.MAX_N], m: [C.MIN_M, C.MAX_M] },
          note:
            `A finished board with N = ${n} corners and M = ${m} inside dot(s) has ` +
            `K = N - 2 + 2M = ${trianglesWhenFull} triangles and needs S = N - 3 + 3M = ${segmentsNeeded} segments, ` +
            `whichever order they are drawn in. Counting angles: 180*${trianglesWhenFull} = ${triangleAngles} = ` +
            `180*(${n}-2) + 360*${m}. Counting triangle sides: 3*${trianglesWhenFull} = ${3 * trianglesWhenFull} = ` +
            `${n} boundary sides counted once plus ${segmentsNeeded} drawn segments counted twice. ` +
            (withOneMoreDot
              ? `One more inside dot would add ${withOneMoreDot.addedSegments} segments and ${withOneMoreDot.addedTriangles} triangles. `
              : "This already uses the most inside dots the page allows. ") +
            "This is a demo with no win or loss; a finished board is recorded as done.",
        };
      },
    },

    classify_segment: {
      describe:
        "Build a seeded Tri Count board (n, m and seed as on the page; omit seed for a fresh random layout, whose seed and points are returned), replay any segments already drawn (segments, as [a, b] 0-based point pairs, indices 0..n-1 for corners and n.. for inside dots), then ask the core whether segment [a, b] may be drawn next. Reports the verdict (ok, same, crosses, side, finished or missing), the page's refusal wording, and the segment and triangle counts before and after. A side is an edge of the polygon, a crossing segment and a repeated segment are both refused as crossing, and two copies of one segment are not a way to finish sooner. Supplied segments that are themselves illegal are refused with an error.",
      args: '{"n":5,"m":2,"seed":527362053,"segments":[[0,2],[2,5]],"a":4,"b":5}',
      run: (args) => {
        const C = core();
        const base = boardFromArgs(C, args);
        const state = replay(C, base, args.segments);
        const a = intValue(args.a, 'argument "a"');
        const b = intValue(args.b, 'argument "b"');
        const before = reading(C, state);
        const verdict = C.classify(state, a, b);
        const allowed = verdict === "ok";
        const afterState = allowed ? C.add(state, a, b) : null;
        if (allowed && !afterState) {
          throw new Error(`segment [${a}, ${b}] was classified ok but the core would not draw it`);
        }
        const after = afterState ? reading(C, afterState) : before;
        const message = allowed
          ? after.finished
            ? C.MESSAGES.total(after.segmentsDrawn, after.trianglesWhenFull)
            : C.MESSAGES.count(after.segmentsDrawn)
          : refusalMessage(C, verdict);
        return {
          ...before,
          points: labelledPoints(state),
          proposedSegment: [a, b] as Seg,
          verdict,
          allowed,
          message,
          countsBefore: {
            segmentsDrawn: before.segmentsDrawn,
            segmentsNeeded: before.segmentsNeeded,
            segmentsRemaining: before.segmentsRemaining,
            trianglesWhenFull: before.trianglesWhenFull,
            finished: before.finished,
            result: before.result,
            legalMoveCount: before.legalMoveCount,
          },
          countsAfter: {
            segmentsDrawn: after.segmentsDrawn,
            segmentsNeeded: after.segmentsNeeded,
            segmentsRemaining: after.segmentsRemaining,
            trianglesWhenFull: after.trianglesWhenFull,
            finished: after.finished,
            result: after.result,
            legalMoveCount: after.legalMoveCount,
          },
          segmentsAfter: after.segments,
          note: allowed
            ? after.finished
              ? `Segment [${a}, ${b}] can be drawn and finishes the board: ${message}. ` +
                `The picture is cut into ${after.trianglesWhenFull} triangles by ${after.segmentsNeeded} segments, as predicted.`
              : `Segment [${a}, ${b}] can be drawn (${verdict}); ${after.segmentsDrawn} of ${after.segmentsNeeded} segments are now drawn, ` +
                `${after.segmentsRemaining} still to go however the rest is ordered. Point indices are 0-based: 0..${after.n - 1} are corners, ${after.n}.. are inside dots.`
            : `Segment [${a}, ${b}] is refused (${verdict}: ${message}). ` +
              (verdict === "side"
                ? "A polygon side is already there; drawn segments are the extra cuts inside it."
                : verdict === "crosses"
                  ? "It crosses a segment already drawn, or repeats one — the applet refuses both with this message."
                  : verdict === "same"
                    ? "A segment needs two different points."
                    : verdict === "finished"
                      ? "The triangulation is already complete; reset or take a segment back to continue."
                      : "At least one point index is outside this board."),
        };
      },
    },

    finish_board: {
      describe:
        "Finish a seeded Tri Count board greedily: starting from any segments already drawn (segments, [a, b] 0-based pairs), repeatedly draw the first legal segment the core offers until the board is done. Reports every added segment and the final counts, showing that even this mechanical order ends at exactly S = N - 3 + 3M segments and K = N - 2 + 2M triangles. Any maximal drawing ends at the same totals, because a face with four or more corners would still admit one more segment.",
      args: '{"n":5,"m":2,"seed":527362053,"segments":[[0,2]]}',
      run: (args) => {
        const C = core();
        const base = boardFromArgs(C, args);
        let state = replay(C, base, args.segments);
        const startingSegments = state.segments.map(([a, b]) => [a, b] as Seg);
        const added: Seg[] = [];
        const limit = C.maxSegments(state.n, state.m) + 1;
        while (C.result(state) !== "done") {
          if (added.length > limit) {
            throw new Error("the core did not finish the board within the predicted segment count");
          }
          const moves = C.legalMoves(state);
          if (!moves.length) {
            throw new Error(
              `no legal segment remains after ${state.segments.length} segments, short of the predicted ${C.maxSegments(state.n, state.m)}`,
            );
          }
          const [a, b] = moves[0];
          const next = C.add(state, a, b);
          if (!next) throw new Error(`the core offered segment [${a}, ${b}] but would not draw it`);
          added.push([a, b]);
          state = next;
        }
        const done = reading(C, state);
        const completionMessage = C.MESSAGES.total(done.segmentsDrawn, done.trianglesWhenFull);
        return {
          ...done,
          points: labelledPoints(state),
          startingSegments,
          addedSegments: added,
          completionMessage,
          note:
            `Always taking the first legal segment finishes this N = ${done.n}, M = ${done.m} board after ` +
            `${added.length} more segment(s): ${completionMessage}. Every maximal drawing must end here, ` +
            `because a face with four or more corners would still leave room for one more non-crossing segment, ` +
            `so a board that cannot be extended has only triangular faces — ${done.trianglesWhenFull} of them. ` +
            "That is why the order cannot matter, and why there is no way to get stuck early.",
        };
      },
    },
  };
}

/** Echo the saved position, then rebuild it segment by segment with the core
 *  and say what the core says about it. Malformed saved data is an error, not
 *  a guess: the page only ever saves plain { n, m, seed, points, segments }. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Tri Count state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("Tri Count saved position must be an object with n, m, seed, points and segments");
  }
  const C = core();
  const n = rangedInt(state.n, "saved n", C.MIN_N, C.MAX_N);
  const m = rangedInt(state.m, "saved m", C.MIN_M, C.MAX_M);
  const seed = state.seed === undefined || state.seed === null
    ? null
    : intValue(state.seed, "saved seed") >>> 0;

  if (!Array.isArray(state.points)) {
    throw new Error("Tri Count saved position needs a points array of { x, y } board coordinates");
  }
  if (state.points.length !== n + m) {
    throw new Error(
      `Tri Count saved position has ${state.points.length} points, but n + m = ${n} + ${m} = ${n + m}`,
    );
  }
  const points: Pt[] = state.points.map((p, i) => {
    if (!p || typeof p !== "object" || Array.isArray(p)) {
      throw new Error(`saved points[${i}] must be an { x, y } object, got ${JSON.stringify(p)}`);
    }
    const o = p as Json;
    return { x: coord(o.x, `saved points[${i}]`), y: coord(o.y, `saved points[${i}]`) };
  });
  const seen = new Set<string>();
  for (const [i, p] of points.entries()) {
    const key = `${p.x},${p.y}`;
    if (seen.has(key)) throw new Error(`saved points[${i}] duplicates another point at (${p.x}, ${p.y})`);
    seen.add(key);
  }

  if (!Array.isArray(state.segments)) {
    throw new Error("Tri Count saved position needs a segments array of [a, b] pairs (possibly empty)");
  }
  const savedState: State = { n, m, seed: seed ?? 0, points, segments: [] };
  let rebuilt: State = savedState;
  readSegments(state.segments, "saved segments").forEach(([a, b], i) => {
    const verdict = C.classify(rebuilt, a, b);
    if (verdict !== "ok") {
      throw new Error(
        `saved segment ${i} [${a}, ${b}] is not legal in this position (${verdict}: ${refusalMessage(C, verdict)}); ` +
        "the page could not have saved it in this order",
      );
    }
    const next = C.add(rebuilt, a, b);
    if (!next) throw new Error(`saved segment ${i} [${a}, ${b}] could not be rebuilt with the core`);
    rebuilt = next;
  });

  const r = reading(C, rebuilt);
  const seedMatchesSavedPoints = seed === null
    ? null
    : C.start({ n, m, seed }).points.every((p, i) => p.x === points[i].x && p.y === points[i].y);
  return {
    ...state,
    stateVersion,
    n,
    m,
    seed,
    seedMatchesSavedPoints,
    points,
    labelledPoints: labelledPoints(rebuilt),
    segments: r.segments,
    totalPoints: r.totalPoints,
    cornerIndices: r.cornerIndices,
    insideIndices: r.insideIndices,
    segmentsDrawn: r.segmentsDrawn,
    segmentsNeeded: r.segmentsNeeded,
    segmentsRemaining: r.segmentsRemaining,
    trianglesWhenFull: r.trianglesWhenFull,
    finished: r.finished,
    result: r.result,
    legalMoveCount: r.legalMoveCount,
    exampleLegalMoves: r.exampleLegalMoves,
    formula: r.formula,
    note:
      `Track.state saved the core position itself: a ${n}-corner polygon (${r.totalPoints} points: corners ` +
      `${r.cornerIndices.join(", ")}, inside dots ${r.insideIndices.length ? r.insideIndices.join(", ") : "none"}) ` +
      `with ${r.segmentsDrawn} of ${r.segmentsNeeded} segments drawn${seedMatchesSavedPoints === false ? "; the saved points do not match the layout regenerated from the saved seed, so the reading uses the saved points exactly" : ""}. ` +
      (r.finished
        ? `The board is finished and cut into ${r.trianglesWhenFull} triangles. `
        : `${r.segmentsRemaining} segment(s) remain, and any order of drawing them ends at the same ${r.trianglesWhenFull} triangles. `) +
      countsNote(r),
  };
}

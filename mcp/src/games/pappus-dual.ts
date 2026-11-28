/*
 * run_game_logic actions and saved-position reader for Pappus Dual.
 *
 * The real core is pappus-dual/pappus-dual-core.js, copied into
 * src/generated/cores/ at build time. Three upright lines at xs[0..2] and
 * three sideways lines at ys[0..2] make a 3 by 3 grid of crossings named
 * A B C / D E F / G H I (row 0 at the top). The applet always draws six
 * joins, three red and three blue, each triple meeting in a single point no
 * matter where the lines are. Every number below is measured by that core:
 * its points, joins, gridLines, intersect and meet. The two triples the
 * page prints are checked against the same core, and the "more of such
 * concurrencies" claim is enumerated from all joins of the nine points.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type GridPoint = Pt & { name: string; row: number; col: number };
type Line = { a: Pt; b: Pt; name?: string; group?: string };
type Meet = { point: Pt; residual: number } | null;
type State = {
  xs: number[];
  ys: number[];
  mode: string;
  moves: number;
  explored: boolean;
};
type Compute = {
  points: GridPoint[];
  gridLines: { upright: Line[]; sideways: Line[] };
  joins: Line[];
  meets: { red: Meet; blue: Meet };
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  MODES: string[];
  GROUPS: string[];
  GRID: { name: string; row: number; col: number }[];
  JOINS: {
    group: string;
    name: string;
    row: number;
    col: number;
    otherRow: number;
    otherCol: number;
  }[];
  start(options?: Json): State;
  points(s: State): GridPoint[];
  joins(s: State): Line[];
  gridLines(s: State): { upright: Line[]; sideways: Line[] };
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  meet(s: State, group: string): Meet;
  compute(s: State): Compute;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["pappus-dual"].PappusDualCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const THEOREM_NOTE =
  "Pappus Dual: the three upright lines and the three sideways lines are two pencils through points at infinity. Joins of corresponding crossings of two pencils concur, and incidence survives any projective change of view, so the grid picture proves the slanted one too. Here concurrence is measured directly: meet() intersects the three joins pairwise, and residual is the largest gap between those three pairwise crossings (scaled by the size of the grid). Zero means the three joins share one point.";
const MISPRINT_NOTE =
  "The page prints Aa·Cb, Ba·Cc, Ca·Bb and Ab·Ba, Aa·Cc, Bc·Cb. Under its own convention (capitals name upright lines, lower case names sideways lines) these are the point-pairs AH, DI, GE and BD, AI, FH on the opening grid. Unlike the two coloured triples the applet draws, neither printed triple is concurrent there: their pairwise crossings are tens or hundreds of board units apart. The naming sweep tries all 36 assignments of A, B, C and a, b, c to the columns and rows on several grids and counts a naming only when it concurs on every one: under two namings the second printed pattern does concur on the opening grid, but it fails on the other grids, so no naming makes it a theorem for all grids.";
const SIX_NOTE =
  "The page's 'more of such concurrencies' is true. Taking every triple of the 36 joins of the nine crossings, checking that its three pairwise intersections agree on several different grids, and discarding the trivial triples that meet at one of the nine dots leaves exactly six non-trivial concurrent triples. The two the applet draws are among them: the red AE|CH|FG and the blue AI|BF|DH on the opening grid.";

/** Three coordinates accepted as [x, y, z] or an array of three numbers, with finite values. */
function tripleArg(args: Json, key: string, fallback: number[]): number[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.slice();
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error(`argument "${key}" must be an array of three numbers`);
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`${key}[${i}] must be a finite number, got ${JSON.stringify(x)}`);
    return n;
  });
}

/** A real core state; omitted coordinates, view and counters keep the applet's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of grid coordinates and a view");
  const mode = args.mode === undefined || args.mode === null ? C.MODES[0] : String(args.mode);
  if (!C.MODES.includes(mode)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(args.mode)}`);
  }
  if (args.explored !== undefined && args.explored !== null && typeof args.explored !== "boolean") {
    throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(args.explored)}`);
  }
  const opening = C.start({ mode });
  const s = C.start({
    xs: tripleArg(args, "xs", opening.xs),
    ys: tripleArg(args, "ys", opening.ys),
    mode,
  });
  const moves = args.moves === undefined || args.moves === null ? 0 : Number(args.moves);
  if (!Number.isFinite(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative number, got ${JSON.stringify(args.moves)}`);
  }
  s.moves = Math.trunc(moves);
  s.explored = args.explored === true;
  return s;
}

/** Where three lines cross pairwise, and the largest gap between those crossings. */
function tripleReading(C: Core, lines: Line[]) {
  const ab = C.intersect(lines[0].a, lines[0].b, lines[1].a, lines[1].b);
  const ac = C.intersect(lines[0].a, lines[0].b, lines[2].a, lines[2].b);
  const bc = C.intersect(lines[1].a, lines[1].b, lines[2].a, lines[2].b);
  const gap = ab && ac && bc
    ? Math.max(
      Math.hypot(ab.x - ac.x, ab.y - ac.y),
      Math.hypot(ab.x - bc.x, ab.y - bc.y),
      Math.hypot(ac.x - bc.x, ac.y - bc.y),
    )
    : NaN;
  const finite = Number.isFinite(gap);
  return {
    crossings: [pt(ab), pt(ac), pt(bc)],
    gap: finite ? gap : null,
    residual: finite ? sig(gap) : null,
    concurrent: finite && gap < TOLERANCE,
  };
}

/** Lines through named crossings (two letters each, e.g. "AH"). */
function linesFromNames(C: Core, s: State, pairs: string[]): Line[] {
  const byName = Object.fromEntries(C.points(s).map((p) => [p.name, p]));
  return pairs.map((pair) => {
    const p = byName[pair[0]];
    const q = byName[pair[1]];
    if (!p || !q) throw new Error(`unknown point pair "${pair}"`);
    return { name: pair, a: { x: p.x, y: p.y }, b: { x: q.x, y: q.y } };
  });
}

/** The two colourful triples exactly as the applet's m_Line2 draws them. */
function drawnReading(C: Core, s: State) {
  const g = C.compute(s);
  const scale = Math.max(1, ...s.xs.map(Math.abs), ...s.ys.map(Math.abs));
  const drawn: Record<string, {
    joins: { name?: string; endpoints: (Pt | null)[] }[];
    meet: Pt | null;
    gapBoardUnits: number | null;
    residual: number | null;
    drawn: boolean;
    concurrent: boolean;
  }> = {};
  for (const group of ["red", "blue"] as const) {
    const m = g.meets[group];
    drawn[group] = {
      joins: g.joins.filter((l) => l.group === group).map((l) => ({
        name: l.name,
        endpoints: [pt(l.a), pt(l.b)],
      })),
      meet: m ? pt(m.point) : null,
      gapBoardUnits: m && Number.isFinite(m.residual) ? r6(m.residual) : null,
      residual: sig(m ? m.residual / scale : null),
      drawn: m !== null,
      concurrent: m !== null && Number.isFinite(m.residual) && m.residual / scale < TOLERANCE,
    };
  }
  return {
    view: s.mode,
    uprightLinesAt: s.xs.map(r6),
    sidewaysLinesAt: s.ys.map(r6),
    points: g.points.map((p) => ({ name: p.name, row: p.row, col: p.col, point: pt(p) })),
    drawn,
    scale: r6(scale),
    tolerance: TOLERANCE,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const permutations = (a: number[]): number[][] => a.length < 2 ? [a]
  : a.flatMap((v, i) => permutations(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [v, ...p]));

/** A printed triple, with A/B/C assigned to columns and a/b/c to rows. */
function pageLines(C: Core, s: State, up: number[], low: number[], which: 1 | 2): Line[] {
  const pairAt = (u: string, l: string): Pt => {
    const q = C.points(s).find((p) => p.col === up["ABC".indexOf(u)] && p.row === low["abc".indexOf(l)]);
    if (!q) throw new Error(`the grid has no crossing for ${u}${l}`);
    return { x: q.x, y: q.y };
  };
  const spells = which === 1
    ? [["A", "a", "C", "b"], ["B", "a", "C", "c"], ["C", "a", "B", "b"]]
    : [["A", "b", "B", "a"], ["A", "a", "C", "c"], ["B", "c", "C", "b"]];
  return spells.map(([u1, l1, u2, l2]) => ({
    name: `${u1}${l1}·${u2}${l2}`,
    a: pairAt(u1, l1),
    b: pairAt(u2, l2),
  }));
}

const SAVED_ARGS =
  '{"xs":[84,160,320],"ys":[220,180,60],"mode":"points"}';

export function actions(): GameActions {
  return {
    drawn_triples: {
      describe:
        "For three upright lines at x = xs[0..2] and three sideways lines at y = ys[0..2] (y downward, on the page's 400 by 300 board; omit them for the applet's opening 80,160,320 and 220,180,60), draw the nine named crossings A B C / D E F / G H I and the six joins the applet always draws: red Ac·Cb, Aa·Bb, Bc·Ca and blue Ab·Bc, Aa·Cc, Ba·Cb. The real core intersects each coloured triple pairwise and reports both meeting points and the largest gap between their pairwise crossings; a gap below tolerance means the three joins really share one point, whatever the grid. An invalid view, coordinate or counter is rejected, and a coincident pair of grid lines may leave a meet undrawn.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...drawnReading(C, s),
          note: `${THEOREM_NOTE} The two colours are m_Line2[0] (red) and m_Line2[1] (blue) in the applet's drawing order.`,
        };
      },
    },

    misprinted_triples: {
      describe:
        "Measure the two triples the page prints but the applet does not draw — Aa·Cb, Ba·Cc, Ca·Bb and Ab·Ba, Aa·Cc, Bc·Cb — on the same grid of three upright and three sideways lines, showing their three pairwise crossings and the gap between them against the two drawn triples. Under the page's convention those are the point-pairs AH, DI, GE and BD, AI, FH on the opening grid; the core's intersections show they do not concur, and the sweep repeats the test with all 36 assignments of the letters A, B, C and a, b, c to the columns and rows on three different grids, counting only namings that concur on every grid. Use this to explain that the page's printed triples are typos, not extra theorems, even though one of them happens to concur on the opening grid under two namings.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const up = [0, 1, 2], low = [0, 1, 2];
        const pointNameAt = (p: Pt): string =>
          C.points(s).find((q) => q.x === p.x && q.y === p.y)?.name ?? "?";
        const printed = ([1, 2] as const).map((which) => {
          const lines = pageLines(C, s, up, low, which);
          const r = tripleReading(C, lines);
          return {
            joins: lines.map((l) => l.name),
            pointPairs: lines.map((l) => pointNameAt(l.a) + pointNameAt(l.b)),
            ...r,
          };
        });
        const drawn = drawnReading(C, s).drawn;
        const testGrids = [
          s,
          C.start({ xs: [10, 75, 390], ys: [280, 110, 25] }),
          C.start({ xs: [30, 200, 260], ys: [270, 150, 40] }),
        ];
        const limit = 1e-6 * C.WIDTH;
        const sweep = ([1, 2] as const).map((which) => {
          let smallestWorstGap: number | null = null;
          let concurrentNamings = 0;
          for (const u of permutations(up)) {
            for (const l of permutations(low)) {
              let worst = 0;
              let usable = true;
              for (const grid of testGrids) {
                const r = tripleReading(C, pageLines(C, grid, u, l, which));
                if (r.gap === null) { usable = false; break; }
                worst = Math.max(worst, r.gap);
              }
              if (!usable) continue;
              if (smallestWorstGap === null || worst < smallestWorstGap) smallestWorstGap = worst;
              if (worst < limit) concurrentNamings++;
            }
          }
          return {
            smallestWorstGapOverThreeGrids: r6small(smallestWorstGap),
            concurrentNamings,
            concurrentUnderAnyNaming: concurrentNamings > 0,
          };
        });
        return {
          view: s.mode,
          uprightLinesAt: s.xs.map(r6),
          sidewaysLinesAt: s.ys.map(r6),
          printed,
          drawnForComparison: {
            red: { meet: drawn.red.meet, residual: drawn.red.residual },
            blue: { meet: drawn.blue.meet, residual: drawn.blue.residual },
          },
          acrossAllNamings: { labellings: 36, gridsTested: 3, first: sweep[0], second: sweep[1] },
          tolerance: TOLERANCE,
          note: `${MISPRINT_NOTE} Gaps are in board units (y downward); a naming is counted only if it concurs on all three grids.`,
        };
      },
    },

    six_concurrent_triples: {
      describe:
        "Search all joins of the nine crossings of a grid of three upright and three sideways lines and report every non-trivial triple of joins whose three pairwise intersections agree: there are six, and the red and blue triples the applet draws are two of them. The core's intersect() and the nine points are used to test all 7140 triples on this grid and two other grids, discarding triples that meet at one of the dots; each result names its three joins (two letters per join) and gives its common crossing. Use this to answer the page's claim that there are more such concurrencies than the two drawn.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const grids = [
          s,
          C.start({ xs: [10, 75, 390], ys: [280, 110, 25] }),
          C.start({ xs: [30, 200, 260], ys: [270, 150, 40] }),
        ];
        const allJoins = (state: State): Line[] => {
          const p = C.points(state);
          const out: Line[] = [];
          for (let i = 0; i < 9; i++) {
            for (let j = i + 1; j < 9; j++) {
              out.push({
                name: p[i].name + p[j].name,
                a: { x: p[i].x, y: p[i].y },
                b: { x: p[j].x, y: p[j].y },
              });
            }
          }
          return out;
        };
        const sets = grids.map(allJoins);
        const sine = (l: Line, m: Line): number => {
          const rx = l.b.x - l.a.x, ry = l.b.y - l.a.y;
          const sx = m.b.x - m.a.x, sy = m.b.y - m.a.y;
          const den = Math.hypot(rx, ry) * Math.hypot(sx, sy);
          return den ? Math.abs(rx * sy - ry * sx) / den : 0;
        };
        const wellConditioned = (lines: Line[]): boolean =>
          Math.min(sine(lines[0], lines[1]), sine(lines[0], lines[2]), sine(lines[1], lines[2])) > 1e-8;
        const found = new Map<string, { names: string[]; gap: number; point: Pt }>();
        let triplesExamined = 0;
        for (let i = 0; i < 36; i++) {
          for (let j = i + 1; j < 36; j++) {
            for (let k = j + 1; k < 36; k++) {
              triplesExamined++;
              const triple = (n: number): Line[] => [sets[n][i], sets[n][j], sets[n][k]];
              if (grids.some((_, n) => {
                if (!wellConditioned(triple(n))) return true;
                const gap = tripleReading(C, triple(n)).gap;
                return gap !== null && gap > 1e-6 * C.WIDTH;
              })) continue;
              const one = triple(0);
              const p = C.intersect(one[0].a, one[0].b, one[1].a, one[1].b);
              if (!p || C.points(grids[0]).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-4)) continue;
              const names = [one[0].name ?? "?", one[1].name ?? "?", one[2].name ?? "?"].sort();
              const gap = tripleReading(C, one).gap;
              if (gap !== null) found.set(names.join("|"), { names, gap, point: p });
            }
          }
        }
        const nameAt = (q: Pt): string =>
          C.points(s).find((p) => p.x === q.x && p.y === q.y)?.name ?? "?";
        const drawnTriples = (["red", "blue"] as const).map((group) =>
          C.joins(s).filter((l) => l.group === group)
            .map((l) => [nameAt(l.a), nameAt(l.b)].sort().join(""))
            .sort().join("|"));
        return {
          view: s.mode,
          uprightLinesAt: s.xs.map(r6),
          sidewaysLinesAt: s.ys.map(r6),
          joinsOfNineDots: 36,
          triplesExamined,
          gridsTested: grids.map((g) => ({ upright: g.xs.map(r6), sideways: g.ys.map(r6) })),
          count: found.size,
          triples: [...found.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, v]) => ({
            name,
            joins: v.names,
            meet: pt(v.point),
            residual: sig(v.gap / C.WIDTH),
          })),
          drawnTriples,
          drawnAmongThem: drawnTriples.every((key) => found.has(key)),
          note: `${SIX_NOTE} ${THEOREM_NOTE}`,
        };
      },
    },
  };
}

/** A gap too large to measure is reported as null, never printed as NaN. */
function r6small(v: number | null): number | null {
  return v !== null && Number.isFinite(v) ? r6(v) : null;
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pappus Dual state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const reading = drawnReading(C, s);
  return {
    stateVersion,
    // The fields the page saves with Track.state: three x's, three y's, view,
    // move count and whether the picture has been explored.
    xs: s.xs.map(r6),
    ys: s.ys.map(r6),
    mode: s.mode,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    meets: { red: reading.drawn.red.meet, blue: reading.drawn.blue.meet },
    reading: {
      ...reading,
      note:
        "Track.state saves the three column x's, the three row y's, the chosen name view, the move count and the explored flag; the core rebuilds the nine crossings and the six joins from those lines and meets each coloured triple pairwise. "
        + `${THEOREM_NOTE} ${MISPRINT_NOTE}`,
    },
  };
}

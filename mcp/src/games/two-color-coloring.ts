/*
 * run_game_logic actions and saved-position reader for Two Color Coloring.
 *
 * The real core is two-color-coloring/two-color-coloring-core.js, copied into
 * src/generated/cores/ at build time; every colour and region below is
 * measured by it. Coordinates are board units of the page's 500 x 450 SVG
 * board, with y down.
 *
 * Every line is directed from p1 to p2, and its chosen side is the side where
 * the cross product (x2 - x1)(y - y1) - (y2 - y1)(x - x1) is positive. A
 * point's colour is the parity of the number of chosen sides containing it:
 * even is the first colour (core colour 0) and odd is the second (1).
 * Crossing one line changes exactly one count, so neighbours sharing a side
 * always differ -- the induction step of adding one line and swapping the
 * colours on its chosen side. The one exception is a geometric line drawn an
 * even number of times: crossing it flips the count an even number of times,
 * so the regions across it share a colour on this page.
 *
 * This is a demo with no win or loss: the tracker records it as done once a
 * line has been moved and an option changed. The adjacency and coincident
 * readings below are taken from the core's own cells and lines (the page
 * warns about a doubled line the same way); the colouring itself is never
 * recomputed here beyond the core's colorAt parity check at cell centres.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p1: Pt; p2: Pt };
type Bounds = { x: number; y: number; width: number; height: number };
type Cell = { polygon: Pt[]; colour: number; area: number };
type State = {
  n: number;
  lines: Line[];
  showNames: boolean;
  selected: number;
  slide: boolean;
  moves: number;
  explored: { lines: boolean; options: boolean };
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MIN_LINES: number;
  MAX_LINES: number;
  BOUNDS: Bounds;
  HIT_RADIUS: number;
  sideValue(line: Line, p: Pt): number;
  orientation(a: Pt, b: Pt, p: Pt): number;
  contains(line: Line, p: Pt): boolean;
  colorAt(lines: Line[], p: Pt): number;
  cells(lines: Line[], bounds?: Bounds): Cell[];
  clippedSegment(line: Line, bounds?: Bounds): [Pt, Pt] | null;
  start(options?: { n?: number; showNames?: boolean }): State;
  hitMotion(line: Line, p: Pt): "rotate1" | "rotate2" | "translate" | null;
  moveEnd(state: State, index: number, which: "p1" | "p2", p: Pt, bounds?: Bounds): State;
  translate(state: State, index: number, dx: number, dy: number, bounds?: Bounds): State;
  dragAt(state: State, index: number, p: Pt): State | null;
  result(state: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoColorColoringCore: Core }>)[
    "two-color-coloring"
  ].TwoColorColoringCore;

const NO_GAME =
  "This is a demo, so there is no win or loss; the tracker records it as done once a line has been moved and an option has changed.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) + 0 : NaN;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const colourName = (colour: number): string =>
  colour === 0 ? "first (even)" : "second (odd)";
const cloneLine = (line: Line): Line => ({ p1: { ...line.p1 }, p2: { ...line.p2 } });
const centreOf = (b: Bounds): Pt => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({ x, y }) or as a short [x, y] argument. */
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

function readLines(C: Core, raw: unknown, label: string): Line[] {
  if (!Array.isArray(raw)) {
    throw new Error(`${label} must be an array of lines, each { p1, p2 } with points as [x, y] or { x, y }`);
  }
  if (raw.length > C.MAX_LINES) {
    throw new Error(`${label} has ${raw.length} lines; the page allows at most ${C.MAX_LINES}`);
  }
  return raw.map((entry, i) => {
    const at = `${label}[${i}]`;
    if (Array.isArray(entry)) {
      if (entry.length !== 2) throw new Error(`${at} must be [p1, p2] or { p1, p2 }`);
      return { p1: readPoint(entry[0], `${at} first end`), p2: readPoint(entry[1], `${at} second end`) };
    }
    if (entry && typeof entry === "object") {
      const o = entry as Json;
      if (o.p1 === undefined || o.p2 === undefined) {
        throw new Error(`${at} needs both endpoints p1 and p2`);
      }
      return { p1: readPoint(o.p1, `${at} p1`), p2: readPoint(o.p2, `${at} p2`) };
    }
    throw new Error(`${at} must be [p1, p2] or { p1, p2 }, got ${JSON.stringify(entry)}`);
  });
}

function readPoints(raw: unknown, label: string): Pt[] {
  if (!Array.isArray(raw)) throw new Error(`${label} must be an array of points as [x, y] or { x, y }`);
  if (raw.length === 0) throw new Error(`${label} must contain at least one point`);
  if (raw.length > 100) throw new Error(`${label} has ${raw.length} points; at most 100 at a time`);
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/** A 1-based line number, as the page numbers lines when names are shown. */
function readLineNumber(args: Json, C: Core, count: number): number {
  const raw = args.line;
  if (raw === undefined || raw === null) {
    throw new Error(`argument "line" (the 1-based line number, 1 to ${count}) is required`);
  }
  if (typeof raw === "boolean") throw new Error(`argument "line" must be a line number, got ${JSON.stringify(raw)}`);
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`argument "line" must be an integer line number, got ${JSON.stringify(raw)}`);
  }
  if (n < 1 || n > count) {
    throw new Error(`argument "line" must be between 1 and ${count}, got ${n} (board has ${C.WIDTH} x ${C.HEIGHT} units and ${count === 1 ? "one line" : `${count} lines`})`);
  }
  return n;
}

const lineLength = (line: Line): number =>
  Math.hypot(line.p2.x - line.p1.x, line.p2.y - line.p1.y);
const isDegenerate = (line: Line): boolean => lineLength(line) <= 1e-9;

/** Same tolerance as the page's doubled-line warning, on core.sideValue. */
function sameInfiniteLine(C: Core, a: Line, b: Line): boolean {
  const onLine = (line: Line, p: Pt): boolean =>
    Math.abs(C.sideValue(line, p)) < 1e-7 * (lineLength(line) || 1);
  return onLine(a, b.p1) && onLine(a, b.p2) && onLine(b, a.p1) && onLine(b, a.p2);
}

function coincidentInfo(C: Core, lines: Line[]) {
  const degenerateLines: number[] = [];
  const groups: number[][] = [];
  lines.forEach((line, i) => {
    if (isDegenerate(line)) {
      degenerateLines.push(i + 1);
      return;
    }
    const group = groups.find((g) => sameInfiniteLine(C, lines[g[0]], line));
    if (group) group.push(i);
    else groups.push([i]);
  });
  const repeated = groups
    .filter((g) => g.length > 1)
    .map((g) => ({
      lines: g.map((i) => i + 1),
      count: g.length,
      multiplicityParity: g.length % 2 === 0 ? "even" : "odd",
      regionsAcrossThisLineShareAColour: g.length % 2 === 0,
    }));
  return {
    groups: repeated,
    hasEvenMultiplicityLine: repeated.some((g) => g.count % 2 === 0),
    degenerateLines,
  };
}

/** Length of the overlap of segments a-b and c-d when they are collinear. */
function segOverlap(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len <= 1e-9) return 0;
  const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
  const dc = Math.abs((c.x - a.x) * uy - (c.y - a.y) * ux);
  const dd = Math.abs((d.x - a.x) * uy - (d.y - a.y) * ux);
  if (dc > 1e-4 || dd > 1e-4) return 0;
  const tc = (c.x - a.x) * ux + (c.y - a.y) * uy;
  const td = (d.x - a.x) * ux + (d.y - a.y) * uy;
  return Math.max(0, Math.min(len, Math.max(tc, td)) - Math.max(0, Math.min(tc, td)));
}

/** Neighbours sharing a side of positive length, read off the core's cells. */
function neighboursOfCells(cells: Cell[]) {
  const boxes = cells.map((cell) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of cell.polygon) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
  });
  const adj: number[][] = cells.map(() => []);
  let pairs = 0, properPairs = 0;
  const improperExamples: { regions: [number, number] }[] = [];
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.maxX < b.minX - 1e-9 || b.maxX < a.minX - 1e-9 ||
          a.maxY < b.minY - 1e-9 || b.maxY < a.minY - 1e-9) continue;
      let shared = 0;
      const pi = cells[i].polygon, pj = cells[j].polygon;
      for (let e = 0; e < pi.length; e++) {
        const p0 = pi[e], p1 = pi[(e + 1) % pi.length];
        for (let f = 0; f < pj.length; f++) {
          shared = Math.max(shared, segOverlap(p0, p1, pj[f], pj[(f + 1) % pj.length]));
        }
      }
      if (shared > 1e-6) {
        pairs++;
        adj[i].push(j); adj[j].push(i);
        if (cells[i].colour !== cells[j].colour) properPairs++;
        else if (improperExamples.length < 5) improperExamples.push({ regions: [i + 1, j + 1] });
      }
    }
  }
  let components = 0;
  const seen = new Array<boolean>(cells.length).fill(false);
  for (let i = 0; i < cells.length; i++) {
    if (seen[i]) continue;
    components++;
    const stack = [i];
    seen[i] = true;
    while (stack.length) {
      const u = stack.pop() as number;
      for (const v of adj[u]) if (!seen[v]) { seen[v] = true; stack.push(v); }
    }
  }
  return {
    pairs,
    properPairs,
    improperPairs: pairs - properPairs,
    improperExamples,
    allDiffer: properPairs === pairs,
    components,
    connected: cells.length > 0 && components === 1,
  };
}

function lineDetails(C: Core, lines: Line[], bounds: Bounds) {
  const centre = centreOf(bounds);
  return lines.map((line, i) => {
    const seg = C.clippedSegment(line, bounds);
    return {
      line: i + 1,
      p1: pt(line.p1),
      p2: pt(line.p2),
      length: round(lineLength(line)),
      degenerate: isDegenerate(line),
      clippedSegment: seg ? [pt(seg[0]), pt(seg[1])] : null,
      sideValueAtBoardCentre: round(C.sideValue(line, centre), 3),
      boardCentreOnChosenSide: C.contains(line, centre),
    };
  });
}

/** One cells() call, summarised: counts, tiling, parity at centres, neighbours. */
function analyse(C: Core, lines: Line[], bounds: Bounds) {
  const cells = C.cells(lines, bounds);
  let first = 0, firstArea = 0, secondArea = 0, totalArea = 0;
  let parityChecked = 0, parityMatching = 0;
  for (const cell of cells) {
    totalArea += cell.area;
    if (cell.colour === 0) { first++; firstArea += cell.area; }
    else secondArea += cell.area;
    if (cell.polygon.length) {
      const cx = cell.polygon.reduce((s, p) => s + p.x, 0) / cell.polygon.length;
      const cy = cell.polygon.reduce((s, p) => s + p.y, 0) / cell.polygon.length;
      parityChecked++;
      if (C.colorAt(lines, { x: cx, y: cy }) === cell.colour) parityMatching++;
    }
  }
  const boardArea = bounds.width * bounds.height;
  const coincident = coincidentInfo(C, lines);
  return {
    board: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, area: round(boardArea, 3) },
    lineCount: lines.length,
    lines: lineDetails(C, lines, bounds),
    coincident,
    hasDoubledLine: coincident.hasEvenMultiplicityLine,
    degenerateLines: coincident.degenerateLines,
    regionCount: cells.length,
    colourCounts: { first, second: cells.length - first },
    areaByColour: { first: round(firstArea, 3), second: round(secondArea, 3) },
    totalArea: round(totalArea, 3),
    boardArea: round(boardArea, 3),
    tilesBoard: Math.abs(totalArea - boardArea) < 1e-3,
    areaResidual: sig(totalArea - boardArea),
    colourPattern: cells.map((c) => c.colour).join(""),
    parityCheck: {
      checked: parityChecked,
      matching: parityMatching,
      allMatch: parityChecked === parityMatching,
    },
    neighbours: neighboursOfCells(cells),
    cells,
  };
}

type Analysis = ReturnType<typeof analyse>;

const summaryOf = (a: Analysis) => ({
  regionCount: a.regionCount,
  colourCounts: a.colourCounts,
  areaByColour: a.areaByColour,
  totalArea: a.totalArea,
  tilesBoard: a.tilesBoard,
  colourPattern: a.colourPattern,
  neighbours: a.neighbours,
  hasDoubledLine: a.hasDoubledLine,
  coincident: a.coincident,
});

function regionsNote(a: Analysis): string {
  const head =
    `${a.lineCount === 1 ? "One line" : `${a.lineCount} lines`} cut the ${a.board.width} x ${a.board.height} board into ` +
    `${a.regionCount} regions: ${a.colourCounts.first} in the first (even) colour and ${a.colourCounts.second} in the second (odd), ` +
    `with areas totalling ${a.totalArea} against a board area of ${a.boardArea} (residual ${a.areaResidual}), so the cells tile the board. ` +
    `At the centre of every cell the core's parity count gives the cell's colour (${a.parityCheck.matching} of ${a.parityCheck.checked} cells match). `;
  const tail = a.hasDoubledLine
    ? "But neighbours do NOT all differ: the improper pairs are across a line drawn an even number of times, because crossing it flips the parity count an even number of times and so leaves the colour unchanged. Treat that geometric line as one line and a proper two-colouring exists again. "
    : a.neighbours.allDiffer
      ? `Neighbouring regions sharing a side always differ (${a.neighbours.properPairs} of ${a.neighbours.pairs} neighbour pairs), and the adjacency graph has ${a.neighbours.components} component${a.neighbours.components === 1 ? "" : "s"}, so this parity painting is one of exactly two proper two-colourings (the other swaps the colours). `
      : "";
  const deg = a.degenerateLines.length
    ? `Line${a.degenerateLines.length === 1 ? "" : "s"} ${a.degenerateLines.join(", ")} ha${a.degenerateLines.length === 1 ? "s" : "ve"} coincident ends, so ${a.degenerateLines.length === 1 ? "it" : "they"} cut${a.degenerateLines.length === 1 ? "s" : ""} nothing and toggle${a.degenerateLines.length === 1 ? "s" : ""} no colour. `
    : "";
  return head + deg + tail +
    "Induction picture: adding a new line toggles the colours on its chosen side only, which keeps old neighbours different and makes the two halves of each cut region different. Colour 0 is an even number of chosen sides, colour 1 is odd. " +
    NO_GAME;
}

export function actions(): GameActions {
  return {
    regions: {
      describe:
        "For lines [{p1, p2}] with points as [x, y] or { x, y } in the page's 500 x 450 board (y down; 0 to 40 lines), cut the board with the real core and return every convex region (polygon, colour 0 for even/first or 1 for odd/second, area), the counts and areas by colour, whether the areas tile the board, the parity-check at each cell centre, neighbouring pairs sharing a side and whether they all differ, and coincident lines grouped by multiplicity. An even multiplicity is the page's exception: neighbours across that line share a colour, while otherwise the connected adjacency graph gives exactly two proper two-colourings.",
      args: '{"lines":[{"p1":[0,90],"p2":[500,360]},{"p1":[100,0],"p2":[300,450]}]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('argument "lines" is required: an array of lines { p1, p2 }');
        }
        const lines = readLines(C, args.lines, 'argument "lines"');
        const a = analyse(C, lines, C.BOUNDS);
        return {
          board: a.board,
          lineCount: a.lineCount,
          lines: a.lines,
          coincident: a.coincident,
          hasDoubledLine: a.hasDoubledLine,
          degenerateLines: a.degenerateLines,
          regionCount: a.regionCount,
          colourCounts: a.colourCounts,
          areaByColour: a.areaByColour,
          totalArea: a.totalArea,
          boardArea: a.boardArea,
          tilesBoard: a.tilesBoard,
          areaResidual: a.areaResidual,
          colourPattern: a.colourPattern,
          parityCheck: a.parityCheck,
          neighbours: a.neighbours,
          regions: a.cells.map((cell, i) => ({
            region: i + 1,
            colour: cell.colour,
            colourName: colourName(cell.colour),
            area: round(cell.area, 3),
            polygon: cell.polygon.map(pt),
          })),
          note: regionsNote(a),
        };
      },
    },

    color_at_points: {
      describe:
        "For lines [{p1, p2}] and query points ([x, y] or { x, y }) in the 500 x 450 board, use the core's sideValue and contains to report for each point the chosen sides containing it (sideValue > 0 for the direction p1 to p2), their count and parity, and the colour from core.colorAt: 0 for even/first, 1 for odd/second. It also flags points on a line or off the board, because stepping across any one line flips exactly one count and therefore the colour.",
      args: '{"lines":[{"p1":[0,90],"p2":[500,360]},{"p1":[100,0],"p2":[300,450]}],"points":[[10,10],[490,10],[490,440]]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments "lines" and "points" are required');
        }
        const lines = readLines(C, args.lines, 'argument "lines"');
        const points = readPoints(args.points, 'argument "points"');
        const b = C.BOUNDS;
        const readings = points.map((p) => {
          const chosen: number[] = [];
          const onLine: number[] = [];
          const sideValues: number[] = [];
          lines.forEach((line, i) => {
            const v = C.sideValue(line, p);
            sideValues.push(round(v, 3));
            if (C.contains(line, p)) chosen.push(i + 1);
            const len = lineLength(line);
            if (len > 0 && Math.abs(v) / len < 1e-7) onLine.push(i + 1);
          });
          const colour = C.colorAt(lines, p);
          return {
            point: pt(p),
            onBoard: p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height,
            onLine,
            chosenSideLines: chosen,
            chosenSideCount: chosen.length,
            parity: chosen.length % 2 === 0 ? "even" : "odd",
            colour,
            colourName: colourName(colour),
            sideValues,
          };
        });
        const crossed = readings.filter((r) => r.onLine.length > 0).length;
        return {
          board: { x: b.x, y: b.y, width: C.WIDTH, height: C.HEIGHT },
          lineCount: lines.length,
          points: readings,
          note:
            `Colour at a point is the parity of its ${lines.length === 1 ? "chosen side" : "chosen sides"}: even gives the first colour (0), odd the second (1). ` +
            `Stepping across any single line changes exactly one count, so the colour flips; points on a line itself are on neither side (sideValue 0, contains false). ` +
            (crossed ? `${crossed} queried point${crossed === 1 ? " lies" : "s lie"} exactly on a line, so its colour follows the core's convention for the boundary. ` : "") +
            NO_GAME,
        };
      },
    },

    move_line: {
      describe:
        "Move one line of a configuration, either by swinging an end (\"which\": \"p1\" or \"p2\", plus \"point\": [x, y]) with the core's moveEnd or by sliding it (\"dx\" and \"dy\") with the core's translate, where \"line\" is the 1-based line number and points are in the 500 x 450 board. It returns the new lines with ends squeezed to the border, whether the board centre stays on the same chosen side, and the region summary before and after from the core's cells. Swinging and sliding keep the line's chosen-side definition, so the parity colouring is rebuilt for the new position rather than patched.",
      args: '{"lines":[{"p1":[0,90],"p2":[500,360]},{"p1":[100,0],"p2":[300,450]}],"line":2,"which":"p2","point":[260,450]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('argument "lines" is required: an array of lines { p1, p2 }');
        }
        const lines = readLines(C, args.lines, 'argument "lines"');
        if (lines.length === 0) throw new Error('argument "lines" must contain at least one line to move');
        const lineNo = readLineNumber(args, C, lines.length);
        const idx = lineNo - 1;
        const swinging = args.which !== undefined || args.point !== undefined;
        const sliding = args.dx !== undefined || args.dy !== undefined;
        if (swinging && sliding) {
          throw new Error('give either a swing ("which" and "point") or a slide ("dx" and "dy"), not both');
        }
        if (!swinging && !sliding) {
          throw new Error('give a swing with "which" ("p1" or "p2") and "point" [x, y], or a slide with "dx" and "dy"');
        }
        const base = C.start({ n: lines.length });
        const state: State = {
          ...base,
          lines: lines.map(cloneLine),
          selected: idx,
          moves: 0,
          explored: { lines: false, options: false },
        };
        let afterState: State;
        let mode: string;
        let moveDetail: Record<string, unknown>;
        if (swinging) {
          if (args.which !== "p1" && args.which !== "p2") {
            throw new Error(`argument "which" must be "p1" or "p2", got ${JSON.stringify(args.which)}`);
          }
          if (args.point === undefined || args.point === null) {
            throw new Error('a swing needs "point" [x, y] to move that end to');
          }
          const point = readPoint(args.point, 'argument "point"');
          afterState = C.moveEnd(state, idx, args.which, point);
          mode = "swing";
          moveDetail = { which: args.which, point: pt(point) };
        } else {
          if (args.dx === undefined || args.dy === undefined) {
            throw new Error('a slide needs both "dx" and "dy"');
          }
          const dx = coord(args.dx, 'argument "dx"');
          const dy = coord(args.dy, 'argument "dy"');
          afterState = C.translate(state, idx, dx, dy);
          mode = "slide";
          moveDetail = { dx: round(dx), dy: round(dy) };
        }
        const before = analyse(C, lines, C.BOUNDS);
        const after = analyse(C, afterState.lines, C.BOUNDS);
        const centre = centreOf(C.BOUNDS);
        const beforeSide = C.sideValue(lines[idx], centre);
        const centrePreserved =
          Math.abs(beforeSide) <= 1e-9 * (lineLength(lines[idx]) || 1)
            ? null
            : C.orientation(lines[idx].p1, lines[idx].p2, centre) ===
              C.orientation(afterState.lines[idx].p1, afterState.lines[idx].p2, centre);
        return {
          mode,
          movedLine: lineNo,
          ...moveDetail,
          board: after.board,
          lines: afterState.lines.map((l) => ({ p1: pt(l.p1), p2: pt(l.p2) })),
          movedLineAfter: after.lines[idx],
          chosenSidePreservedAtBoardCentre: centrePreserved,
          before: summaryOf(before),
          after: summaryOf(after),
          note:
            `The core ${mode === "swing" ? "swings that end and squeezes both ends back to the border" : "slides the line parallel to itself and squeezes both ends back to the border"}. ` +
            `At the board centre the chosen side is ${centrePreserved === null ? "undefined, because the centre was on the line before the move" : centrePreserved ? "unchanged by the move" : "changed by the move, which carried the line past the centre (squeeze only preserves the side relative to the already-moved line)"}. ` +
            `Regions go from ${before.regionCount} (${before.colourCounts.first} first, ${before.colourCounts.second} second) to ${after.regionCount} (${after.colourCounts.first} first, ${after.colourCounts.second} second)` +
            `${after.hasDoubledLine ? "; after the move a line is doubled evenly, so neighbours across it now share a colour" : after.neighbours.allDiffer ? ", and neighbours sharing a side still all differ" : ""}. ` +
            NO_GAME,
        };
      },
    },

    drag_at: {
      describe:
        "Classify a grab exactly as the page does, for a configuration's \"line\" (1-based, default 1) at \"point\" [x, y] in the 500 x 450 board, using the core's hitMotion: rotate1 near p1, rotate2 near p2, translate in the middle, or null when the point is at least 5 units from the line or the line is degenerate. It also reports the point's position along the segment and its perpendicular distance, and applies the core's one-shot dragAt so you can see the squeezed line a swing produces (a middle grab only squeezes here, because the page follows the pointer delta to slide).",
      args: '{"lines":[{"p1":[100,0],"p2":[400,450]}],"line":1,"point":[115,23]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments "lines" and "point" are required');
        }
        const lines = readLines(C, args.lines, 'argument "lines"');
        if (lines.length === 0) throw new Error('argument "lines" must contain at least one line to grab');
        const lineNo = args.line === undefined || args.line === null ? 1 : readLineNumber(args, C, lines.length);
        if (args.point === undefined || args.point === null) {
          throw new Error('argument "point" [x, y] is required: where the grab lands');
        }
        const point = readPoint(args.point, 'argument "point"');
        const idx = lineNo - 1;
        const line = lines[idx];
        const motion = C.hitMotion(line, point);
        const len = lineLength(line);
        const t = len > 0
          ? ((point.x - line.p1.x) * (line.p2.x - line.p1.x) +
              (point.y - line.p1.y) * (line.p2.y - line.p1.y)) / (len * len)
          : null;
        const distance = len > 0 ? Math.abs(C.sideValue(line, point)) / len : null;
        const base = C.start({ n: lines.length });
        const state: State = {
          ...base,
          lines: lines.map(cloneLine),
          selected: idx,
          moves: 0,
          explored: { lines: false, options: false },
        };
        const dragged = C.dragAt(state, idx, point);
        const what =
          motion === "rotate1"
            ? `within the first tenth of the segment and under ${C.HIT_RADIUS} units away, so dragging swings end 1 about end 2`
            : motion === "rotate2"
              ? `within the last tenth of the segment and under ${C.HIT_RADIUS} units away, so dragging swings end 2 about end 1`
              : motion === "translate"
                ? `in the middle of the segment and under ${C.HIT_RADIUS} units away, so dragging slides the line parallel to itself`
                : `the grab takes hold of nothing: it is at least ${C.HIT_RADIUS} units from the line, or the line is degenerate`;
        return {
          line: lineNo,
          point: pt(point),
          motion,
          alongSegment: t === null ? null : round(t),
          distanceFromLine: distance === null ? null : round(distance),
          withinFirstTenth: t !== null && t >= 0 && t < 0.1,
          withinLastTenth: t !== null && t > 0.9,
          lineAfterDragAt: dragged ? { p1: pt(dragged.lines[idx].p1), p2: pt(dragged.lines[idx].p2) } : null,
          note:
            `The core classifies this grab as ${motion === null ? "null" : motion}: ${what}. ` +
            (motion === "translate"
              ? "This one-shot dragAt applies a zero slide (and squeezes the ends to the border); on the page the pointer's movement supplies the slide delta. "
              : dragged
                ? "dragAt has applied the swing and squeezed the ends to the border, keeping the chosen side. "
                : "") +
            NO_GAME,
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page: the lines as saved,
 * the regions they cut with their colours and areas, whether neighbouring
 * regions differ, any doubled line, and whether the demo counts as explored.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Color Coloring state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("malformed Two Color Coloring position: the saved state must be an object with n and lines");
  }
  const C = core();
  const nRaw = state.n;
  if (typeof nRaw === "boolean" || nRaw === undefined || nRaw === null || !Number.isFinite(Number(nRaw)) || !Number.isInteger(Number(nRaw))) {
    throw new Error(`malformed Two Color Coloring position: "n" must be an integer number of lines, got ${JSON.stringify(nRaw)}`);
  }
  const n = Number(nRaw);
  if (n < C.MIN_LINES || n > C.MAX_LINES) {
    throw new Error(`malformed Two Color Coloring position: "n" must be between ${C.MIN_LINES} and ${C.MAX_LINES}, got ${n}`);
  }
  if (!Array.isArray(state.lines) || state.lines.length !== n) {
    throw new Error(
      `malformed Two Color Coloring position: "lines" must be an array of ${n} line${n === 1 ? "" : "s"} matching n, ` +
        `got ${Array.isArray(state.lines) ? `${state.lines.length} entries` : JSON.stringify(state.lines)}`,
    );
  }
  let lines: Line[];
  try {
    lines = readLines(C, state.lines, "saved lines");
  } catch (err) {
    throw new Error(`malformed Two Color Coloring position: ${(err as Error).message}`);
  }

  const readBool = (key: string, fallback: boolean): boolean => {
    const v = state[key];
    if (v === undefined || v === null) return fallback;
    if (typeof v !== "boolean") {
      throw new Error(`malformed Two Color Coloring position: "${key}" must be a boolean, got ${JSON.stringify(v)}`);
    }
    return v;
  };
  const readCount = (key: string, fallback: number): number => {
    const v = state[key];
    if (v === undefined || v === null) return fallback;
    if (typeof v === "boolean" || !Number.isFinite(Number(v)) || !Number.isInteger(Number(v)) || Number(v) < 0) {
      throw new Error(`malformed Two Color Coloring position: "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
    }
    return Number(v);
  };

  const selectedRaw = state.selected;
  let selected = 0;
  if (selectedRaw !== undefined && selectedRaw !== null) {
    if (typeof selectedRaw === "boolean" || !Number.isFinite(Number(selectedRaw)) || !Number.isInteger(Number(selectedRaw))) {
      throw new Error(`malformed Two Color Coloring position: "selected" must be an integer line index, got ${JSON.stringify(selectedRaw)}`);
    }
    selected = Number(selectedRaw);
    if (selected < 0 || selected >= n) {
      throw new Error(`malformed Two Color Coloring position: "selected" must be between 0 and ${n - 1} for ${n} line${n === 1 ? "" : "s"}, got ${selected}`);
    }
  }

  let explored = { lines: false, options: false };
  if (state.explored !== undefined && state.explored !== null) {
    if (typeof state.explored !== "object" || Array.isArray(state.explored)) {
      throw new Error(`malformed Two Color Coloring position: "explored" must be an object { lines, options }, got ${JSON.stringify(state.explored)}`);
    }
    const ex = state.explored as Json;
    for (const key of ["lines", "options"] as const) {
      const v = ex[key];
      if (v === undefined || v === null) continue;
      if (typeof v !== "boolean") {
        throw new Error(`malformed Two Color Coloring position: "explored.${key}" must be a boolean, got ${JSON.stringify(v)}`);
      }
      explored[key] = v;
    }
  }

  const saved: State = {
    n,
    lines,
    showNames: readBool("showNames", false),
    selected,
    slide: readBool("slide", false),
    moves: readCount("moves", 0),
    explored,
  };

  const a = analyse(C, lines, C.BOUNDS);
  const result = C.result(saved);
  return {
    ...state,
    stateVersion,
    board: a.board,
    valid: true,
    lineCount: n,
    movesSoFar: saved.moves,
    selectedLine: selected + 1,
    showNames: saved.showNames,
    slideMode: saved.slide,
    explored: saved.explored,
    result,
    finished: result === "done",
    lineDetails: a.lines,
    coincident: a.coincident,
    hasDoubledLine: a.hasDoubledLine,
    degenerateLines: a.degenerateLines,
    regionCount: a.regionCount,
    colourCounts: a.colourCounts,
    areaByColour: a.areaByColour,
    totalArea: a.totalArea,
    boardArea: a.boardArea,
    tilesBoard: a.tilesBoard,
    areaResidual: a.areaResidual,
    colourPattern: a.colourPattern,
    parityCheck: a.parityCheck,
    neighbours: a.neighbours,
    allNeighboursDiffer: a.neighbours.allDiffer,
    neighbourPairs: a.neighbours.pairs,
    note:
      `Track.state saved ${n} directed line${n === 1 ? "" : "s"} on the ${C.WIDTH} x ${C.HEIGHT} board (${saved.moves} move${saved.moves === 1 ? "" : "s"} so far, line ${selected + 1} selected, ` +
      `explored lines=${saved.explored.lines} and options=${saved.explored.options}, so the demo result is ${result === null ? "not yet done" : result}). ` +
      (a.hasDoubledLine
        ? "As the page's status line warns, nudge one copy of the doubled line to fix the doubled crossing. "
        : "") +
      regionsNote(a),
  };
}

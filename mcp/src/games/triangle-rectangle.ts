/*
 * run_game_logic actions and saved-position reader for Triangle Rectangle.
 *
 * The real core is triangle-rectangle/triangle-rectangle-core.js (global
 * TriangleRectangleCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * A triangle is cut into three pieces that move (half turns and slides) to
 * fill a rectangle on the base, as long as the base and half as high as the
 * triangle. The core relabels the corners (as the applet's Compute does) and
 * picks one of three plans; for some obtuse triangles that choice fails and a
 * piece sticks out, which `summary().tiles` reports honestly.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; colorful: boolean; hint: boolean };
type Piece = {
  from: Pt[];
  to: Pt[];
  how: "stay" | "turn" | "slide";
  center?: Pt;
  vector?: Pt;
};
type Computed = {
  A: Pt;
  B: Pt;
  C: Pt;
  Ma: Pt;
  Mb: Pt;
  H: Pt;
  Ha: Pt;
  Hb: Pt;
  P: Pt | null;
  plan: number;
  noDraw: boolean;
};
type Summary = {
  plan: number;
  tiles: boolean;
  triangleArea: number;
  rectangleArea: number;
  base: number;
  height: number;
};
type Core = {
  BOARD: { width: number; height: number; margin: number };
  start(): State;
  compute(state: State): Computed;
  pieces(state: State): Piece[] | null;
  summary(state: State): Summary | null;
  area(pts: Pt[]): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TriangleRectangleCore: Core }>)["triangle-rectangle"]
    .TriangleRectangleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : (null as unknown as number));
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const m = C.BOARD.margin;
  const xMax = C.BOARD.width - m;
  const yMax = C.BOARD.height - m;
  if (typeof x !== "number" || !Number.isFinite(x) || x < m || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${m}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < m || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${m}..${yMax}`);
  }
  return { x, y };
}

function readState(C: Core, source: unknown, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["A", "B", "C", "colorful", "hint"], label);
  if (typeof source.colorful !== "boolean") throw new Error(`${label} colorful must be true or false`);
  if (typeof source.hint !== "boolean") throw new Error(`${label} hint must be true or false`);
  return {
    A: pointValue(C, source.A, `${label} A`),
    B: pointValue(C, source.B, `${label} B`),
    C: pointValue(C, source.C, `${label} C`),
    colorful: source.colorful,
    hint: source.hint,
  };
}

/** Tool arguments: any of A, B, C ({x, y}); anything omitted keeps the opening corner. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["A", "B", "C", ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const s = C.start();
  for (const k of ["A", "B", "C"] as const) {
    if (k in args && args[k] !== undefined && args[k] !== null) s[k] = pointValue(C, args[k], `argument "${k}"`);
  }
  return s;
}

function intArg(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be an integer in ${lo}..${hi}`);
  }
  return v;
}

const sq = (p: Pt, q: Pt): number => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

/** True when some angle of the triangle exceeds a right angle. */
function isObtuse(a: Pt, b: Pt, c: Pt): boolean {
  const s = [sq(a, b), sq(b, c), sq(c, a)].sort((x, y) => x - y);
  return s[0] + s[1] < s[2] - 1e-9;
}

const relabelled = (s: State, g: Computed): boolean =>
  g.A.x !== s.A.x || g.A.y !== s.A.y || g.B.x !== s.B.x || g.B.y !== s.B.y;

const PLAN_WORDS: Record<number, string> = {
  0: "nothing to draw (the corners are collinear or coincide)",
  1: "the foot H of the apex lies between the other two feet, so the cap is cut along C-H and its halves turn about Ma and Mb",
  2: "H lies beyond Hb, so the cap stays whole and turns about Ma while a small right triangle slides by the vector from B to A",
  3: "H lies beyond Ha, so the cap stays whole and turns about Mb while a small right triangle slides by the vector from A to B",
};

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const sm = C.summary(s);
  const ps = C.pieces(s);
  return {
    plan: g.plan,
    planMeaning: PLAN_WORDS[g.plan],
    drawable: g.plan !== 0,
    cornersRelabelled: relabelled(s, g),
    saved: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    midline: { Ma: pt(g.Ma), Mb: pt(g.Mb) },
    feet: { H: pt(g.H), Ha: pt(g.Ha), Hb: pt(g.Hb) },
    extraPoint: pt(g.P),
    obtuse: isObtuse(s.A, s.B, s.C),
    measures: sm === null
      ? null
      : {
          base: r6(sm.base),
          height: r6(sm.height),
          triangleArea: r6(sm.triangleArea),
          rectangleArea: r6(sm.rectangleArea),
          areaGap: r6(sm.triangleArea - sm.rectangleArea),
          tiles: sm.tiles,
        },
    pieces: ps === null
      ? null
      : ps.map((p, i) => ({
          index: i + 1,
          how: p.how,
          fromArea: r6(C.area(p.from)),
          toArea: r6(C.area(p.to)),
          center: p.center ? pt(p.center) : undefined,
          vector: p.vector ? pt(p.vector) : undefined,
        })),
  };
}

/** Check each piece's move is exactly the half turn or slide it claims, and that areas are kept. */
function pieceCheck(C: Core, s: State) {
  const g = C.compute(s);
  const ps = C.pieces(s);
  if (ps === null) {
    return { drawable: false, note: "Nothing to draw for these corners (collinear or coincident); try a proper triangle." };
  }
  const rows = ps.map((p, i) => {
    let maxError = 0;
    p.from.forEach((q, k) => {
      let img: Pt;
      if (p.how === "turn") img = { x: 2 * p.center!.x - q.x, y: 2 * p.center!.y - q.y };
      else if (p.how === "slide") img = { x: q.x + p.vector!.x, y: q.y + p.vector!.y };
      else img = q;
      maxError = Math.max(maxError, Math.hypot(img.x - p.to[k].x, img.y - p.to[k].y));
    });
    const fromArea = C.area(p.from);
    const toArea = C.area(p.to);
    return {
      index: i + 1,
      how: p.how,
      vertices: p.from.length,
      fromArea: r6(fromArea),
      toArea: r6(toArea),
      moveMatchesDestination: maxError < 1e-6,
      moveError: r6(maxError),
      areaKept: Math.abs(fromArea - toArea) < 1e-6 * (1 + fromArea),
    };
  });
  const sm = C.summary(s);
  return {
    drawable: true,
    plan: g.plan,
    pieces: rows,
    everyMoveExact: rows.every((r) => r.moveMatchesDestination),
    everyAreaKept: rows.every((r) => r.areaKept),
    piecesAreaSum: r6(rows.reduce((t, r) => t + r.fromArea, 0)),
    triangleArea: sm ? r6(sm.triangleArea) : null,
    piecesFillRectangle: sm ? sm.tiles : null,
    note:
      "A half turn about a point c sends p to 2c - p and a slide adds a vector; both are rigid, so each piece keeps its area. Whether the images also lie inside the rectangle is what `piecesFillRectangle` reports.",
  };
}

/** Triangle area against rectangle area (base times half the altitude). */
function areaCheck(C: Core, s: State) {
  const sm = C.summary(s);
  if (sm === null) {
    return { drawable: false, note: "The corners are collinear, coincident or give nothing to draw, so there is no rectangle to compare." };
  }
  const g = C.compute(s);
  const tri = C.area([g.A, g.B, g.C]);
  const rect = C.area([g.A, g.Ha, g.Hb, g.B]);
  return {
    drawable: true,
    plan: sm.plan,
    base: r6(sm.base),
    altitude: r6(sm.height),
    halfAltitude: r6(sm.height / 2),
    rectangleSides: { along: r6(Math.hypot(g.Hb.x - g.Ha.x, g.Hb.y - g.Ha.y)), across: r6(Math.hypot(g.A.x - g.Ha.x, g.A.y - g.Ha.y)) },
    triangleArea: r6(tri),
    rectangleArea: r6(rect),
    baseTimesHalfAltitude: r6(sm.base * (sm.height / 2)),
    areasEqual: Math.abs(tri - rect) < 1e-6 * (1 + tri),
    rectangleAsLongAsBase: Math.abs(Math.hypot(g.Hb.x - g.Ha.x, g.Hb.y - g.Ha.y) - sm.base) < 1e-6 * (1 + sm.base),
    piecesTile: sm.tiles,
    obtuse: isObtuse(s.A, s.B, s.C),
  };
}

/** Slide the apex C across the board at its height and report which plan the applet picks. */
function planSweep(C: Core, s: State, step: number) {
  const m = C.BOARD.margin;
  const hi = C.BOARD.width - m;
  const rows: { x: number; plan: number; tiles: boolean | null; relabelled: boolean }[] = [];
  for (let x = m; x <= hi; x += step) {
    const t: State = { ...s, C: { x, y: s.C.y } };
    const g = C.compute(t);
    const sm = C.summary(t);
    rows.push({ x, plan: g.plan, tiles: sm ? sm.tiles : null, relabelled: relabelled(t, g) });
  }
  const changes: { fromX: number; toX: number; fromPlan: number; toPlan: number }[] = [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].plan !== rows[i - 1].plan) {
      changes.push({ fromX: rows[i - 1].x, toX: rows[i].x, fromPlan: rows[i - 1].plan, toPlan: rows[i].plan });
    }
  }
  return {
    A: pt(s.A),
    B: pt(s.B),
    apexHeight: r6(s.C.y),
    step,
    rows,
    plansSeen: [...new Set(rows.map((r) => r.plan))].sort(),
    planChanges: changes,
    failedTilings: rows.filter((r) => r.tiles === false).map((r) => r.x),
    note:
      "Each row is the whole pipeline (relabel, plan, summary) run by the core for an apex at that x. Plan changes are where one piece stops being cut and starts to slide.",
  };
}

/** Pseudo-random triangles (fixed seed) tested for an exact tiling. */
function scanTilings(C: Core, count: number, seed: number) {
  let st = (seed >>> 0) || 1;
  const rnd = () => {
    st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
    return st / 4294967296;
  };
  const m = C.BOARD.margin;
  const W = C.BOARD.width - 2 * m;
  const Hh = C.BOARD.height - 2 * m;
  const rp = (): Pt => ({ x: Math.round(m + rnd() * W), y: Math.round(m + rnd() * Hh) });
  let tested = 0;
  let tiled = 0;
  let acute = 0;
  let acuteTiled = 0;
  const plans = [0, 0, 0, 0];
  let failures = 0;
  let failuresObtuse = 0;
  let failuresLongestBase = 0;
  let longestBase = 0;
  let longestBaseTiled = 0;
  for (let i = 0; i < count; i++) {
    const s: State = { A: rp(), B: rp(), C: rp(), colorful: false, hint: false };
    const sm = C.summary(s);
    if (sm === null) continue;
    tested++;
    plans[sm.plan]++;
    const g = C.compute(s);
    const sides = { ab: sq(g.A, g.B), bc: sq(g.B, g.C), ca: sq(g.C, g.A) };
    const baseIsLongest = sides.ab >= sides.bc && sides.ab >= sides.ca;
    const obtuse = isObtuse(s.A, s.B, s.C);
    if (sm.tiles) tiled++;
    if (!obtuse) {
      acute++;
      if (sm.tiles) acuteTiled++;
    }
    if (baseIsLongest) {
      longestBase++;
      if (sm.tiles) longestBaseTiled++;
    }
    if (!sm.tiles) {
      failures++;
      if (obtuse) failuresObtuse++;
      if (baseIsLongest) failuresLongestBase++;
    }
  }
  return {
    seed,
    requested: count,
    tested,
    tiled,
    failures,
    failureShare: tested ? r6(failures / tested) : null,
    planCounts: { plan1: plans[1], plan2: plans[2], plan3: plans[3] },
    nonObtuse: { tested: acute, tiled: acuteTiled, allTiled: acute === acuteTiled },
    longestSideIsBase: { tested: longestBase, tiled: longestBaseTiled, allTiled: longestBase === longestBaseTiled },
    failuresAllObtuse: failures === failuresObtuse,
    failuresWithLongestSideAsBase: failuresLongestBase,
    note:
      "Random integer-cornered triangles on the board, each run through the core's relabel, plan and tiling test. The page says the cut always works when the relabelled base is the longest side, and that it fails only for some obtuse triangles.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Run the applet's relabel and plan choice on a triangle: which corners are called A, B, C, the midline Ma-Mb, the feet H, Ha, Hb, the plan (1, 2 or 3), and the three pieces with how each moves. Optional A, B, C as { x, y } inside 6..394 by 6..294 (y down); omitted corners keep the opening triangle.",
      args: '{ "A": { "x": 104, "y": 250 }, "B": { "x": 300, "y": 250 }, "C": { "x": 250, "y": 50 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    area_check: {
      describe:
        "Compare the triangle's area with the rectangle A-Ha-Hb-B the pieces fill: base, altitude, the rectangle's sides, both areas and base times half the altitude. Optional A, B, C.",
      args: '{ "C": { "x": 180, "y": 40 } }',
      run: (args) => {
        const C = core();
        return areaCheck(C, stateFromArgs(C, args));
      },
    },
    piece_check: {
      describe:
        "Check that each of the three pieces really goes to its destination by the half turn or slide the core names, and that every piece keeps its area. Optional A, B, C.",
      args: "{}",
      run: (args) => {
        const C = core();
        return pieceCheck(C, stateFromArgs(C, args));
      },
    },
    plan_sweep: {
      describe:
        "Slide the apex C along a horizontal line (its y stays as given) in steps of `step` board units and report the plan the applet picks at each x, where the plan changes and any x where the pieces fail to tile. Optional A, B, C (C.y sets the height) and step (integer 2..100, default 20).",
      args: '{ "A": { "x": 104, "y": 250 }, "B": { "x": 300, "y": 250 }, "C": { "x": 250, "y": 50 }, "step": 20 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["step"]);
        return planSweep(C, s, intArg(args, "step", 2, 100, 20));
      },
    },
    scan_tilings: {
      describe:
        "Test many seeded pseudo-random triangles for an exact tiling of the rectangle: how many tile, whether every failure is obtuse, and whether triangles whose relabelled base is the longest side always tile. Optional count (integer 1..5000, default 1000) and seed (integer 1..1000000, default 1).",
      args: '{ "count": 1000, "seed": 1 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        for (const k of Object.keys(args)) {
          if (k !== "count" && k !== "seed") throw new Error(`unknown argument "${k}"`);
        }
        return scanTilings(C, intArg(args, "count", 1, 5000, 1000), intArg(args, "seed", 1, 1000000, 1));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangle Rectangle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Triangle Rectangle position");
  const opening = C.start();
  const same = (p: Pt, q: Pt) => Math.abs(p.x - q.x) < 1e-12 && Math.abs(p.y - q.y) < 1e-12;
  const openingPicture = same(s.A, opening.A) && same(s.B, opening.B) && same(s.C, opening.C);
  const rep = report(C, s);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    colorful: s.colorful,
    hintShown: s.hint,
    ...rep,
    pieceCheck: pieceCheck(C, s),
    description:
      rep.plan === 0
        ? "The three corners do not make a triangle, so the page draws no cut."
        : `The triangle is cut into three pieces by plan ${rep.plan}: ${rep.planMeaning}. ` +
          (rep.measures
            ? `The status line compares the triangle's area (${rep.measures.triangleArea}) with the rectangle's (${rep.measures.rectangleArea}); ` +
              (rep.measures.tiles ? "the pieces do fill the rectangle." : "for this lopsided obtuse triangle the pieces stick out and do not fill it.")
            : ""),
    askLearner: [
      "Before you turn the pieces, what do you notice about the rectangle's length compared with the triangle's base?",
      "How high is the rectangle compared with the triangle, and why does the midline matter?",
      "Drag the apex sideways: when does the plan change, and which piece stops being cut?",
    ],
    note:
      "An interactive geometry demo with no win or loss. The corners are rebuilt with the same core the page draws with; the numbers above are measured, not assumed.",
  };
}

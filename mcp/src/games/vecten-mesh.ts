/*
 * run_game_logic actions and saved-position reader for Vecten Mesh,
 * Bogomolny's VectenMesh applet.
 *
 * The real core is vecten-mesh/vecten-mesh-core.js (global VectenMeshCore),
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it (start/move/geometry/describe). Coordinates are board
 * units of the page's 400 x 300 SVG, with y down: A, B and C are the
 * draggable corners of the starting triangle, a square is built outward
 * on each side by a quarter turn, and each later layer builds squares on
 * the joins between neighbouring squares. The page saves the core state
 * itself with Track.state: A, B, C, layers, the five guide ticks,
 * explored and moves.
 *
 * The claims the picture shows, all checked from the core's geometry:
 * each flank triangle between two first-layer squares has exactly the
 * area of ABC; the three trapezoids in a later wreath have equal areas,
 * 5, 24, 115, ... times the area of ABC, while the three squares of a
 * wreath are in general neither equal to each other nor to the
 * trapezoids; the midline triangle of a layer is homothetic to ABC in
 * odd layers (for a symmetric triangle like an equilateral, even layers
 * can match too, as the computed reading shows); and with at least two
 * layers the three van Lamoen lines joining opposite square centres in
 * the last two layers meet at one point. This is a demonstration
 * (data-kind="demo"), so there is no win or loss. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "A" | "B" | "C";
type GuideKey =
  | "showMedians"
  | "showQDiagonals"
  | "showSDiagonals"
  | "showLDiagonals"
  | "showMidlines";
interface State {
  A: Pt;
  B: Pt;
  C: Pt;
  layers: number;
  showMedians: boolean;
  showQDiagonals: boolean;
  showSDiagonals: boolean;
  showLDiagonals: boolean;
  showMidlines: boolean;
  explored: boolean;
  moves: number;
}
type Square = {
  base: Pt[]; farAtSecond: Pt; farAtFirst: Pt; centre: Pt; points: Pt[];
};
type Seg = { from: Pt; to: Pt };
type Trapezoid = { layer: number; index: number; points: Pt[]; area: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  layers: Square[][]; medians: Seg[]; midlines: Seg[][];
  outerSegments: Seg[]; flanks: Pt[][]; trapezoids: Trapezoid[];
  qDiagonals: Array<{ layer: number; index: number; from: Pt; to: Pt }>;
  lPoints: { last: Pt[]; previous: Pt[] }; lSegments: Seg[];
  wellFormed: boolean; areaABC: number; squareAreas: number[][];
};
type Describe = {
  layers: number; areaABC: number; flankAreas: number[];
  trapezoidAreas: number[]; trapezoidRatio: number | null;
  squareAreas: number[][]; wellFormed: boolean;
};
type MoveAction =
  | { type: "reset" }
  | { type: "vertex"; name: Name; point: Pt }
  | { type: "triangle"; A: Pt; B: Pt; C: Pt }
  | { type: "translate"; dx: number; dy: number }
  | { type: "layers"; value: number }
  | { type: "option"; key: GuideKey; value: boolean };
type Core = {
  WIDTH: number; HEIGHT: number;
  LAYERS_MIN: number; LAYERS_MAX: number;
  NAMES: string[]; OPTION_KEYS: string[];
  start(options?: Partial<State>): State;
  snapshot(state: State): State;
  move(state: State, action: MoveAction): State | null;
  geometry(state: State): Geometry;
  describe(state: State): Describe;
  optionEnabled(state: State, key: string): boolean;
  clampLayers(value: unknown): number;
  dist(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
  cross(a: Pt, b: Pt): number;
  finite(p: Pt): boolean;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  result(state: State): string | null;
};

const core = (): Core => {
  const entry = (cores as unknown as Record<string, { VectenMeshCore?: Core } | undefined>)[
    "vecten-mesh"
  ]?.VectenMeshCore;
  if (!entry) {
    throw new Error(
      'VectenMeshCore is not in the generated cores yet (add "vecten-mesh/vecten-mesh-core.js": ["VectenMeshCore"] to CORE_GLOBALS and rebuild)',
    );
  }
  return entry;
};

const NAMES: Name[] = ["A", "B", "C"];
const GUIDE_KEYS: GuideKey[] = [
  "showMedians",
  "showQDiagonals",
  "showSDiagonals",
  "showLDiagonals",
  "showMidlines",
];
/** Layers a guide needs before the page will let it stay on. */
const GUIDE_MIN_LAYERS: Record<GuideKey, number> = {
  showMedians: 0,
  showQDiagonals: 2,
  showSDiagonals: 1,
  showLDiagonals: 2,
  showMidlines: 1,
};

const NO_GAME =
  "This is an illustration to explore (a demo), so there is no win or loss; " +
  "the tracker records it as done once anything has been dragged or changed.";

const r6 = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(6));
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(4));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x) as number, y: r6(p.y) as number } : null;
const seg = (s: Seg) => ({ from: pt(s.from), to: pt(s.to) });
const close = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const len = (v: Pt): number => Math.hypot(v.x, v.y);

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function finiteNumber(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: finiteNumber(raw[0], label), y: finiteNumber(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: finiteNumber(o.x, label), y: finiteNumber(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** The core clamps dragged points to 6..WIDTH-6 and 6..HEIGHT-6; arguments outside are refused. */
function readBoardPoint(C: Core, raw: unknown, label: string): Pt {
  const p = readPoint(raw, label);
  if (p.x < 6 || p.x > C.WIDTH - 6 || p.y < 6 || p.y > C.HEIGHT - 6) {
    throw new Error(
      `${label} must be a point on the ${C.WIDTH} by ${C.HEIGHT} board ` +
      `(x between 6 and ${C.WIDTH - 6}, y between 6 and ${C.HEIGHT - 6}), got (${p.x}, ${p.y})`,
    );
  }
  return p;
}

function readLayers(C: Core, raw: unknown, label: string): number {
  const n = finiteNumber(raw, label);
  if (!Number.isInteger(n) || n < C.LAYERS_MIN || n > C.LAYERS_MAX) {
    throw new Error(
      `${label} must be a whole number of layers between ${C.LAYERS_MIN} and ${C.LAYERS_MAX}, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

function readGuideBool(raw: unknown, label: string): boolean {
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * Build a starting picture the way the page does: the opening triangle,
 * then (through the core's own move rules) any supplied corners, the
 * supplied layer count, and the supplied guide ticks.
 */
function buildState(C: Core, args: Json, extraAllowed: readonly string[]) {
  if (!isPlain(args)) {
    throw new Error(
      'arguments must be an object with optional points "A", "B", "C" as [x, y] or { x, y }, ' +
      '"layers" and the guide booleans showMedians, showQDiagonals, showSDiagonals, showLDiagonals, showMidlines',
    );
  }
  const allowed: readonly string[] = ["A", "B", "C", "layers", ...GUIDE_KEYS, ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const opening = C.start({});
  const points: Record<Name, Pt> = { A: opening.A, B: opening.B, C: opening.C };
  let suppliedPoints = false;
  for (const name of NAMES) {
    if (name in args) {
      points[name] = readBoardPoint(C, args[name], `argument "${name}"`);
      suppliedPoints = true;
    }
  }
  let s = opening;
  if (suppliedPoints) {
    const next = C.move(s, { type: "triangle", A: points.A, B: points.B, C: points.C });
    if (!next) throw new Error("the core refused the supplied triangle ABC");
    s = next;
  }
  let requestedLayers: number | null = null;
  if ("layers" in args) {
    requestedLayers = readLayers(C, args.layers, 'argument "layers"');
    if (requestedLayers !== s.layers) {
      const next = C.move(s, { type: "layers", value: requestedLayers });
      if (!next) throw new Error(`the core refused layers = ${requestedLayers}`);
      s = next;
    }
  }
  const requestedGuides = {} as Partial<Record<GuideKey, boolean>>;
  for (const key of GUIDE_KEYS) {
    if (!(key in args)) continue;
    const value = readGuideBool(args[key], `argument "${key}"`);
    requestedGuides[key] = value;
    const next = C.move(s, { type: "option", key, value });
    if (!next) throw new Error(`the core refused guide "${key}" = ${value}`);
    s = next;
  }
  const forcedOffGuides = GUIDE_KEYS.filter((k) => requestedGuides[k] === true && !s[k]);
  return { state: s, requestedLayers, requestedGuides, forcedOffGuides };
}

type Reading = ReturnType<typeof reading>;

/** One geometry()/describe() pair, shaped for the model, with the page's claims checked. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const d = C.describe(s);

  const byLayer = new Map<number, Trapezoid[]>();
  for (const t of g.trapezoids) {
    const list = byLayer.get(t.layer) ?? [];
    list.push(t);
    byLayer.set(t.layer, list);
  }
  const trapezoidWreaths = [...byLayer.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([layerIndex, ts]) => ({
      layer: layerIndex + 1,
      areas: ts.map((t) => r6(t.area)),
      ratioToABC: g.areaABC > 0 ? r6(ts[0].area / g.areaABC) : null,
      allThreeEqual: ts.every((t) => close(t.area, ts[0].area)),
    }));

  const flanksMatchABC =
    s.layers >= 1 && d.areaABC > 0 ? d.flankAreas.every((a) => close(a, d.areaABC)) : null;

  const squaresEqualByLayer = g.squareAreas.map((layer) =>
    layer.every((a) => close(a, layer[0])));

  // Van Lamoen lines: the meeting point of the first two, checked against the third.
  let meetingPoint: Pt | null = null;
  let concurrent: boolean | null = null;
  let thirdLineDistance: number | null = null;
  if (g.lSegments.length === 3) {
    const [s0, s1, s2] = g.lSegments;
    const meet = C.intersect(s0.from, s0.to, s1.from, s1.to);
    if (C.finite(meet)) {
      meetingPoint = pt(meet);
      const u = C.sub(s2.to, s2.from);
      const ulen = len(u);
      if (ulen > 0) {
        const dist = Math.abs(C.cross(u, C.sub(meet, s2.from))) / ulen;
        thirdLineDistance = sig(dist);
        concurrent = dist <= 1e-6 * Math.max(1, ulen);
      }
    }
  }

  // Midline triangles: intersect each layer's three midlines, then ask
  // whether its sides are parallel to the sides of ABC at one scale.
  const abcDirs = [C.sub(g.B, g.A), C.sub(g.C, g.B), C.sub(g.A, g.C)];
  const midlineTriangles = g.midlines.map((lines, idx) => {
    const raw = [
      C.intersect(lines[1].from, lines[1].to, lines[2].from, lines[2].to),
      C.intersect(lines[2].from, lines[2].to, lines[0].from, lines[0].to),
      C.intersect(lines[0].from, lines[0].to, lines[1].from, lines[1].to),
    ];
    if (!raw.every((p) => C.finite(p))) {
      return {
        layer: idx + 1,
        points: [null, null, null] as (Pt | null)[],
        sideLengths: null as number[] | null,
        scaleRatiosToABC: null as number[] | null,
        homotheticToABC: null as boolean | null,
      };
    }
    const tDirs = [C.sub(raw[1], raw[0]), C.sub(raw[2], raw[1]), C.sub(raw[0], raw[2])];
    const used = new Set<number>();
    const ratios: number[] = [];
    let ok = true;
    for (const v of tDirs) {
      let hit = -1;
      for (let j = 0; j < abcDirs.length; j++) {
        if (used.has(j)) continue;
        const a = abcDirs[j];
        if (Math.abs(C.cross(v, a)) <= 1e-6 * Math.max(1, len(v) * len(a))) { hit = j; break; }
      }
      if (hit < 0) { ok = false; break; }
      used.add(hit);
      ratios.push(len(v) / len(abcDirs[hit]));
    }
    const homotheticToABC = ok && ratios.every((r) => close(r, ratios[0]));
    return {
      layer: idx + 1,
      points: raw.map((p) => pt(p)),
      sideLengths: tDirs.map((v) => r6(len(v))),
      scaleRatiosToABC: ok ? ratios.map((r) => r6(r)) : null,
      homotheticToABC,
    };
  });

  const guidesEnabled = {} as Record<GuideKey, boolean>;
  for (const key of GUIDE_KEYS) guidesEnabled[key] = C.optionEnabled(s, key);

  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    sides: {
      AB: r6(C.dist(s.A, s.B)),
      BC: r6(C.dist(s.B, s.C)),
      CA: r6(C.dist(s.C, s.A)),
    },
    areaABC: r6(d.areaABC),
    layers: s.layers,
    layerRange: { min: C.LAYERS_MIN, max: C.LAYERS_MAX },
    guides: {
      showMedians: s.showMedians,
      showQDiagonals: s.showQDiagonals,
      showSDiagonals: s.showSDiagonals,
      showLDiagonals: s.showLDiagonals,
      showMidlines: s.showMidlines,
    },
    guidesEnabled,
    squareCount: s.layers * 3,
    trapezoidCount: g.trapezoids.length,
    squareAreas: d.squareAreas.map((layer) => layer.map((a) => r6(a))),
    squareCentres: g.layers.map((layer) => layer.map((sq) => pt(sq.centre))),
    squaresEqualByLayer,
    outerJoins: g.outerSegments.map(seg),
    medians: g.medians.map(seg),
    flankAreas: d.flankAreas.map((a) => r6(a)),
    flanksMatchABC,
    trapezoidWreaths,
    trapezoidRatio: r6(d.trapezoidRatio),
    vanLamoen: {
      segments: g.lSegments.map(seg),
      concurrent,
      meetingPoint,
      thirdLineDistance,
    },
    midlineTriangles,
    wellFormed: g.wellFormed,
    degenerate: !g.wellFormed || !(d.areaABC > 0),
    explored: s.explored,
    moves: s.moves,
    result: C.result(s),
  };
}

function measureNote(r: Reading): string {
  const parts: string[] = [];
  if (r.degenerate) {
    parts.push(
      "A, B and C are coincident or collinear, so the figure is degenerate: " +
      "some square centres are missing and the area readings are not meaningful. Drag the corners apart.",
    );
  } else if (r.layers === 0) {
    parts.push(
      `With 0 layers only triangle ABC is drawn: area ${r.areaABC}, sides ` +
      `AB ${r.sides.AB}, BC ${r.sides.BC} and CA ${r.sides.CA}. Add a layer to build a square on each side.`,
    );
  } else {
    parts.push(
      `Triangle ABC has area ${r.areaABC} (sides AB ${r.sides.AB}, BC ${r.sides.BC}, CA ${r.sides.CA}). ` +
      (r.flanksMatchABC
        ? `Each of the three flank triangles between the first-layer squares has exactly the same area, ${r.flankAreas[0]}. `
        : `The flank areas are ${r.flankAreas.join(", ")}, to compare with the area of ABC. `),
    );
    if (r.trapezoidWreaths.length > 0) {
      const ratios = r.trapezoidWreaths.map((w) => `${w.layer}: ${w.ratioToABC}`).join(", ");
      parts.push(
        `The trapezoids in each wreath have equal areas (allThreeEqual = ${r.trapezoidWreaths.every((w) => w.allThreeEqual)}), ` +
        `at ${ratios} times the area of ABC for the wreath ending at that layer — the sequence 5, 24, 115, ... — ` +
        `while the squares of a wreath are not generally equal to each other (squaresEqualByLayer = ${r.squaresEqualByLayer.join(", ")}) ` +
        `and do not match the trapezoids either. `,
      );
    }
    if (r.layers >= 2 && r.vanLamoen.concurrent && r.vanLamoen.meetingPoint) {
      parts.push(
        `The three van Lamoen lines meet at (${r.vanLamoen.meetingPoint.x}, ${r.vanLamoen.meetingPoint.y}). `,
      );
    }
    const homotheticLayers = r.midlineTriangles
      .filter((m) => m.homotheticToABC === true)
      .map((m) => m.layer);
    parts.push(
      homotheticLayers.length > 0
        ? `The midline triangle is homothetic to ABC in layer(s) ${homotheticLayers.join(", ")} for this triangle. `
        : "No midline triangle here is homothetic to ABC. ",
    );
  }
  return parts.join("") + NO_GAME;
}

function summary(r: Reading) {
  return {
    points: r.points,
    layers: r.layers,
    areaABC: r.areaABC,
    flanksMatchABC: r.flanksMatchABC,
    trapezoidRatio: r.trapezoidRatio,
    trapezoidWreaths: r.trapezoidWreaths.map((w) => ({
      layer: w.layer,
      ratioToABC: w.ratioToABC,
      allThreeEqual: w.allThreeEqual,
    })),
    squaresEqualByLayer: r.squaresEqualByLayer,
    degenerate: r.degenerate,
    wellFormed: r.wellFormed,
    result: r.result,
  };
}

type DragMove =
  | { kind: "vertex"; point: Name; to: Pt }
  | { kind: "translate"; dx: number; dy: number }
  | { kind: "layers"; value: number }
  | { kind: "reset" };

function readMoves(C: Core, args: Json): DragMove[] {
  const raw = args.moves;
  if (raw === undefined || raw === null) {
    throw new Error(
      'drag_point needs "moves": a non-empty list of {"point": "A", "to": [x, y]}, ' +
      '{"translate": [dx, dy]}, {"layers": n} or {"reset": true}',
    );
  }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 12) {
    throw new Error(
      `argument "moves" must be an array of 1 to 12 moves, got ${JSON.stringify(raw)}`,
    );
  }
  const exactKeys = (m: Json, wanted: readonly string[], label: string) => {
    for (const k of Object.keys(m)) {
      if (!wanted.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
    }
    for (const k of wanted) {
      if (!(k in m)) throw new Error(`${label} is missing "${k}"`);
    }
  };
  return raw.map((entry, i) => {
    const label = `moves[${i}]`;
    if (!isPlain(entry)) {
      throw new Error(
        `${label} must be one of {"point": "A", "to": [x, y]}, {"translate": [dx, dy]}, {"layers": n} or {"reset": true}, got ${JSON.stringify(entry)}`,
      );
    }
    if ("point" in entry || "to" in entry) {
      exactKeys(entry, ["point", "to"], label);
      const name = typeof entry.point === "string" ? entry.point.trim().toUpperCase() : "";
      if (!(NAMES as string[]).includes(name)) {
        throw new Error(`${label} "point" must be "A", "B" or "C", got ${JSON.stringify(entry.point)}`);
      }
      return {
        kind: "vertex" as const,
        point: name as Name,
        to: readBoardPoint(C, entry.to, `${label} "to"`),
      };
    }
    if ("translate" in entry) {
      exactKeys(entry, ["translate"], label);
      const p = readPoint(entry.translate, `${label} "translate"`);
      return { kind: "translate" as const, dx: p.x, dy: p.y };
    }
    if ("layers" in entry) {
      exactKeys(entry, ["layers"], label);
      return { kind: "layers" as const, value: readLayers(C, entry.layers, `${label} "layers"`) };
    }
    if ("reset" in entry) {
      exactKeys(entry, ["reset"], label);
      if (entry.reset !== true) {
        throw new Error(`${label} "reset" must be true, got ${JSON.stringify(entry.reset)}`);
      }
      return { kind: "reset" as const };
    }
    throw new Error(
      `${label} must be one of {"point": "A", "to": [x, y]}, {"translate": [dx, dy]}, {"layers": n} or {"reset": true}, got ${JSON.stringify(entry)}`,
    );
  });
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Measure a Vecten Mesh picture built by the real core: give points A, B and C as [x, y] or { x, y } in board units (400 by 300, y down; omitted points use the opening triangle), layers as a whole number from 0 to 8 (default 1), and optional guide booleans showMedians, showQDiagonals, showSDiagonals, showLDiagonals and showMidlines (guides that need more layers than given are forced off and listed in forcedOffGuides). It reports the side lengths and the area of ABC, the three flank areas, the trapezoid wreaths with their ratios to ABC, every square's area and centre, the outer joins and medians, the van Lamoen meeting point when there are at least two layers, and whether each layer's midline triangle is homothetic to ABC. The flanks each equal ABC, the trapezoids of a wreath equal each other at 5, 24, 115, ... times ABC, and the squares of a wreath in general match neither each other nor the trapezoids.",
      args: '{"A":[100,200],"B":[260,180],"C":[170,90],"layers":3,"showMidlines":true,"showLDiagonals":true}',
      run: (args) => {
        const C = core();
        const built = buildState(C, args, []);
        const r = reading(C, built.state);
        return {
          ...r,
          requestedLayers: built.requestedLayers,
          requestedGuides: built.requestedGuides,
          forcedOffGuides: built.forcedOffGuides,
          note: measureNote(r),
        };
      },
    },

    drag_point: {
      describe:
        "Drag the picture through the core's own move rules, starting from optional points A, B and C, layers and guide booleans as in measure (opening triangle, 1 layer by default): give moves, a list of 1 to 12 moves applied in order, each {\"point\": \"A\", \"to\": [x, y]} (point names A, B or C; the target must lie on the board, x 6..394 and y 6..294), {\"translate\": [dx, dy]} to move the whole triangle, {\"layers\": n} to change the layer count, or {\"reset\": true}. It reports a summary of the starting reading, each move with its resulting point or points, and the full measure reading afterwards, so the flanks staying equal to ABC and the trapezoid ratios staying at 5, 24, ... while ABC itself changes area show what a drag preserves.",
      args: '{"A":[100,200],"B":[260,180],"C":[170,90],"layers":2,"moves":[{"point":"A","to":[120,210]},{"layers":3}]}',
      run: (args) => {
        const C = core();
        const built = buildState(C, args, ["moves"]);
        const moves = readMoves(C, args);
        const before = reading(C, built.state);
        let s = built.state;
        const movesApplied = moves.map((m, i) => {
          if (m.kind === "vertex") {
            const next = C.move(s, { type: "vertex", name: m.point, point: m.to });
            if (!next) throw new Error(`the core refused moves[${i}] (drag ${m.point})`);
            s = next;
            return { point: m.point, to: pt(m.to), resultingPoint: pt(s[m.point]) };
          }
          if (m.kind === "translate") {
            const next = C.move(s, { type: "translate", dx: m.dx, dy: m.dy });
            if (!next) throw new Error(`the core refused moves[${i}] (translate)`);
            s = next;
            return {
              translate: [r6(m.dx), r6(m.dy)],
              points: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
            };
          }
          if (m.kind === "layers") {
            const next = C.move(s, { type: "layers", value: m.value });
            if (!next) throw new Error(`the core refused moves[${i}] (layers = ${m.value})`);
            s = next;
            return { layers: m.value };
          }
          const next = C.move(s, { type: "reset" });
          if (!next) throw new Error(`the core refused moves[${i}] (reset)`);
          s = next;
          return { reset: true };
        });
        const r = reading(C, s);
        return {
          ...r,
          before: summary(before),
          movesApplied,
          forcedOffGuides: built.forcedOffGuides,
          note:
            `Starting from the opening reading (areaABC ${before.areaABC}, layers ${before.layers}, ` +
            `flanksMatchABC = ${before.flanksMatchABC}, trapezoidRatio = ${before.trapezoidRatio}), ` +
            `the core applied ${movesApplied.length} move(s); afterwards ABC has area ${r.areaABC} at ` +
            `${r.layers} layer(s), the flanks still match ABC (flanksMatchABC = ${r.flanksMatchABC}) ` +
            `and the trapezoid ratio is ${r.trapezoidRatio}. ` +
            measureNote(r),
        };
      },
    },
  };
}

const SAVED_FIELDS: readonly string[] = [
  "A", "B", "C", "layers", ...GUIDE_KEYS, "explored", "moves",
];

/**
 * Validate the page's saved position strictly, then rebuild it with the
 * core. Track.state saves the core's whole state: the three corners
 * (already clamped to the board by the page), the layer count, the five
 * guide ticks, whether anything has been explored and the move count.
 */
function readSavedState(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error(
      `saved Vecten Mesh position must be an object with A, B, C, layers, ${GUIDE_KEYS.join(", ")}, explored and moves, got ${JSON.stringify(state)}`,
    );
  }
  for (const k of Object.keys(state)) {
    if (!SAVED_FIELDS.includes(k)) {
      throw new Error(`saved Vecten Mesh position has an unknown field "${k}"`);
    }
  }
  for (const k of SAVED_FIELDS) {
    if (!(k in state)) throw new Error(`saved Vecten Mesh position is missing "${k}"`);
  }

  const points = {} as Record<Name, Pt>;
  for (const name of NAMES) {
    const raw = state[name];
    if (!isPlain(raw)) {
      throw new Error(`saved ${name} must be an {x, y} point, got ${JSON.stringify(raw)}`);
    }
    for (const k of Object.keys(raw)) {
      if (k !== "x" && k !== "y") throw new Error(`saved ${name} has an unknown field "${k}"`);
    }
    if (!("x" in raw) || !("y" in raw)) {
      throw new Error(`saved ${name} must have both x and y, got ${JSON.stringify(raw)}`);
    }
    const x = raw.x;
    const y = raw.y;
    if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
      throw new Error(`saved ${name} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
    }
    if (x < 6 || x > C.WIDTH - 6 || y < 6 || y > C.HEIGHT - 6) {
      throw new Error(
        `saved ${name} = (${x}, ${y}) is outside the board (x 6..${C.WIDTH - 6}, y 6..${C.HEIGHT - 6}); the page only saves points already clamped to the board`,
      );
    }
    points[name] = { x, y };
  }

  const layers = state.layers;
  if (typeof layers !== "number" || !Number.isInteger(layers) || layers < C.LAYERS_MIN || layers > C.LAYERS_MAX) {
    throw new Error(
      `saved layers must be a whole number between ${C.LAYERS_MIN} and ${C.LAYERS_MAX}, got ${JSON.stringify(layers)}`,
    );
  }

  const guides = {} as Record<GuideKey, boolean>;
  for (const key of GUIDE_KEYS) {
    if (typeof state[key] !== "boolean") {
      throw new Error(`saved ${key} must be true or false, got ${JSON.stringify(state[key])}`);
    }
    guides[key] = state[key] as boolean;
  }
  for (const key of GUIDE_KEYS) {
    const need = GUIDE_MIN_LAYERS[key];
    if (guides[key] && layers < need) {
      throw new Error(
        `saved Vecten Mesh position has ${key} on with ${layers} layer(s), but that guide only becomes available at ${need} layer(s); the page cannot save that`,
      );
    }
  }

  if (typeof state.explored !== "boolean") {
    throw new Error(`saved explored must be true or false, got ${JSON.stringify(state.explored)}`);
  }
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved moves must be a non-negative integer, got ${JSON.stringify(moves)}`);
  }

  const rebuilt = C.start({
    A: points.A, B: points.B, C: points.C, layers, ...guides,
  });
  rebuilt.moves = moves;
  rebuilt.explored = state.explored as boolean;
  return rebuilt;
}

/** Echo the saved fields, then rebuild and measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Vecten Mesh state version ${stateVersion}`);
  }
  const C = core();
  const s = readSavedState(C, state);
  const r = reading(C, s);
  return {
    ...state,
    stateVersion,
    ...r,
    note:
      "Track.state saved A, B and C in board units, the layer count, the five guide ticks, explored and moves; " +
      "the core rebuilds the squares, flanks, trapezoids, van Lamoen lines and midline triangles from those fields and measures them. " +
      measureNote(r),
  };
}

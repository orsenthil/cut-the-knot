/*
 * run_game_logic actions and saved-position reader for Revolving Circles.
 *
 * The real core is revolving-circles/revolving-circles-core.js, copied into
 * src/generated/cores/ at build time. On the 400 by 300 board it rebuilds the
 * applet's Reset(): a small rhombus with half-diagonals A/4 and A*sqrt(3)/4
 * (A = 12), and a two-tone rhombus with (A + ShadeW)/4 and
 * (A + ShadeW)*sqrt(3)/4, copied by rotations of 2*pi*i/N about the centre.
 * The inner ring sits at R + DR - DF and the outer at R + DR with
 * R = floor(min(width, height)*7/20) = 105. Every number below is measured by
 * that core; the perceptual rotation illusion itself is not a code-verifiable
 * claim. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  niShapes: number; neShapes: number; shadeW: number; dr: number; df: number;
  showI: boolean; internal: boolean; showE: boolean; external: boolean;
  center: Pt; explored: boolean;
};
type Sizes = { smallU: number; smallV: number; bigU: number; bigV: number; R: number };
type Geometry = { R: number; innerRadius: number; outerRadius: number; sizes: Sizes };
type Shape = {
  ring: "inner" | "outer"; index: number; count: number; angle: number;
  halves: [Pt[], Pt[]]; core: Pt[]; light: boolean;
};
type Scrollbar = { minimum: number; maximum: number; visible: number; value: number };
type Core = {
  WIDTH: number; HEIGHT: number; A: number; APPLET_INFO: string;
  SCROLLBARS: Record<string, { value: number; visible: number; minimum: number; maximum: number }>;
  RANGES: Record<string, { min: number; max: number }>;
  NUMBERS: string[]; FLAGS: string[];
  CENTER_LIMIT: { minX: number; maxX: number; minY: number; maxY: number };
  DEFAULTS: Json;
  scrollbarRange(key: string): Scrollbar;
  clampOption(key: string, value: unknown): number;
  clampCenter(p: Pt): Pt;
  start(options?: Json): State;
  radius(state: State): number;
  sizes(state: State): Sizes;
  baseRhombus(state: State, ring: "inner" | "outer", big: boolean): Pt[];
  rotate(points: Pt[], cos: number, sin: number): Pt[];
  rotateBy(points: Pt[], angle: number): Pt[];
  shapes(state: State): Shape[];
  pixel(points: Pt[], center: Pt): Pt[];
  drawList(state: State): { ring: string; index: number; halves: [Pt[], Pt[]]; core: Pt[]; light: boolean }[];
  centerDot(state: State): { x: number; y: number; size: number };
  enabled(state: State): { internal: boolean; external: boolean };
  geometry(state: State): Geometry;
  setOption(state: State, key: string, value: number): State | null;
  toggle(state: State, key: string): State | null;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  status(state: State): string;
};

const core = (): Core => {
  const entry = (cores as unknown as Record<string, Record<string, unknown>>)["revolving-circles"];
  if (!entry || !entry.RevolvingCirclesCore) {
    throw new Error("RevolvingCirclesCore is missing from the generated core index");
  }
  return entry.RevolvingCirclesCore as unknown as Core;
};

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => Number.isFinite(v) ? (Math.round(v * 1e6) / 1e6 || 0) : NaN;
const r6n = (v: number): number | null => Number.isFinite(v) ? r6(v) : null;
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const poly = (points: Pt[]): Pt[] => points.map((p) => pt(p)!);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

const RING_NOTE =
  "The canvas is 400 by 300, so Reset's base radius is R = min(width, height)*7/20 = 105, using Java integer division. The small ring is centred at radius R + DR - DF and the larger two-tone ring at R + DR, so their gap is exactly DF; a 10-by-10 dark dot marks the centre. The small tile has half-diagonals A/4 and A*sqrt(3)/4 with A = 12, and the two-tone tile uses (A + ShadeW)/4 and (A + ShadeW)*sqrt(3)/4.";
const TILE_NOTE =
  "DrawIShape and DrawEShape copy each rhombus by a rotation of 2*pi*i/N about the centre, with N from 20 to 45 inside and 20 to 65 outside; every tile's centre lies on its ring and each tile is a true rotation of the first one in its ring. The small tiles lean opposite ways about their local centres: that opposite slant is the Pinna-Brelstaff pattern. Whether a viewer sees the circles turn while watching the dot is a claim about vision, not something this core can verify.";
const HISTORY_NOTE =
  "The cut-the-knot page misspells the collaborator's name as Grelstaff; it is Brelstaff (Gavin J. Brelstaff), with the effect attributed to Pinna and Brelstaff in 1999 and published in Vision Research in 2000. The draggable centre and ring handles, the optional guide circles and the Reset button are presentation additions for exploration; the original applet had only scrollbars, checkboxes and a fixed middle dot. The two independent Inner/Outer switches really do allow either ring to stand alone, but the illusion surviving with one ring remains a perceptual question.";
const SLIDER_NOTE =
  "The five sliders keep the applet's java.awt.Scrollbar settings (value, visible, minimum, maximum); the usable top value is maximum - visible, giving 20-45 inner tiles, 20-65 outer tiles, shade 4-11, offset 0-38 and gap 30-75. The core's scrollbarRange reproduces those ranges, while clampOption reproduces setValues and restores the opening value for a non-numeric input.";
const VERTEX_NOTE =
  "Reset stores four vertices for each of the small and two-tone templates in each ring; their midpoints are the ring centres, and the two rings' templates lean in opposite directions. The applet divides A + ShadeW by 4 as integers before multiplying by sqrt(3)/4, so the two-tone tile is a true rhombus only when 4 divides A + ShadeW: for ShadeW 5, 6 or 7 it is a parallelogram, and ShadeW 4 through 7 all use the same outer half-width. The port keeps that quirk.";
const MOVES_NOTE =
  "Every applied change counts as exploring this illustration: it has no win or loss, only the 'done' status. Option moves clamp to the scrollbar range, the two 'light' boxes follow their Inner/Outer boxes and are disabled while a ring is hidden, the centre handle stays on the board at whole-board coordinates, and dragging a ring handle rewrites DR or DF so the requested radius is reached. Reset restores the opening options but keeps the picture explored, and refused moves leave the picture alone.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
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

/** A real core state; omitted fields keep the applet's opening picture. */
function readState(C: Core, args: Json): { s: State; requested: Pt; clamped: Record<string, boolean> } {
  if (!isPlain(args)) throw new Error("arguments must be an object of slider values, switches and a centre");
  const opts: Json = {};
  for (const key of C.NUMBERS) {
    opts[key] = numArg(args, key, Number((C.DEFAULTS as Record<string, unknown>)[key]));
  }
  for (const key of C.FLAGS) {
    opts[key] = boolArg(args, key, (C.DEFAULTS as Record<string, unknown>)[key] === true);
  }
  const requested = pointArg(args, "center", { x: C.WIDTH / 2, y: C.HEIGHT / 2 });
  opts.center = requested;
  const s = C.start(opts);
  s.explored = boolArg(args, "explored", false);
  const clamped: Record<string, boolean> = {};
  const got = s as unknown as Record<string, unknown>;
  for (const key of C.NUMBERS) clamped[key] = got[key] !== opts[key];
  for (const key of C.FLAGS) clamped[key] = got[key] !== opts[key];
  clamped.center = s.center.x !== requested.x || s.center.y !== requested.y;
  return { s, requested, clamped };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const list = C.shapes(s);
  const inner = list.filter((shape) => shape.ring === "inner").length;
  return {
    canvas: { width: C.WIDTH, height: C.HEIGHT, side: C.A },
    centre: pt(s.center),
    radii: {
      R: g.R, dr: s.dr, df: s.df,
      inner: g.innerRadius, outer: g.outerRadius,
      gap: r6(g.outerRadius - g.innerRadius),
    },
    tile: { smallU: g.sizes.smallU, smallV: r6(g.sizes.smallV), bigU: g.sizes.bigU, bigV: r6(g.sizes.bigV) },
    counts: { inner, outer: list.length - inner, total: list.length },
    centreDot: C.centerDot(s),
    switches: { showI: s.showI, internal: s.internal, showE: s.showE, external: s.external },
    lightBoxesEnabled: C.enabled(s),
    result: C.result(s),
    status: C.status(s),
  };
}

/** Four side lengths and the diagonal dot product of one rhombus template. */
function template(C: Core, s: State, ring: "inner" | "outer", big: boolean) {
  const v = C.baseRhombus(s, ring, big);
  const sideLengths = [0, 1, 2, 3].map((i) => Math.hypot(v[i].x - v[(i + 1) % 4].x, v[i].y - v[(i + 1) % 4].y));
  const d1 = { x: v[2].x - v[0].x, y: v[2].y - v[0].y };
  const d2 = { x: v[3].x - v[1].x, y: v[3].y - v[1].y };
  const mid = {
    x: v.reduce((sum, p) => sum + p.x / 4, 0),
    y: v.reduce((sum, p) => sum + p.y / 4, 0),
  };
  return {
    ring,
    tile: big ? "two-tone" : "small",
    vertices: poly(v),
    sides: sideLengths.map(r6),
    expectedSide: big ? C.A + s.shadeW : C.A,
    allSidesEqual: sideLengths.every((side) => close(side, sideLengths[0])),
    isRhombus: sideLengths.every((side) => close(side, C.A + (big ? s.shadeW : 0))),
    diagonalDot: sig(d1.x * d2.x + d1.y * d2.y),
    midpoint: pt(mid),
    midpointRadius: r6(Math.hypot(mid.x, mid.y)),
    ringRadius: ring === "inner" ? C.geometry(s).innerRadius : C.geometry(s).outerRadius,
  };
}

export function actions(): GameActions {
  return {
    ring_geometry: {
      describe:
        "Measure the two concentric rings on the 400 by 300 board: R = floor(min(width, height)*7/20) = 105, the inner tiles sit at radius R + DR - DF and the outer two-tone tiles at R + DR, so their separation is always DF. The core also builds the small and two-tone tile half-diagonals from A = 12 and ShadeW and draws the 10-by-10 centre dot; pass slider values, switches, a centre or explored to measure another picture, and out-of-range numbers clamp as the old scrollbars did.",
      args: '{"dr":20,"df":40,"shadeW":4}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        const g = C.geometry(s);
        return {
          ...reading(C, s),
          formulas: {
            R: "floor(min(width, height) * 7 / 20)",
            inner: "R + DR - DF",
            outer: "R + DR",
            gap: "DF",
          },
          measured: {
            R: g.R, inner: g.innerRadius, outer: g.outerRadius,
            gap: r6(g.outerRadius - g.innerRadius), df: s.df,
          },
          clamped,
          note: RING_NOTE,
        };
      },
    },

    tile_copies: {
      describe:
        "Ask the core for every tile in paint order (all inner copies first, then all outer ones) and check that each is the first tile of its ring rotated by 2*pi*i/N and centred on that ring's circle, with the two rings leaning in opposite directions. Hiding a ring leaves the other standalone, and the two 'light' switches swap the tile shades; whether the still picture seems to rotate when you move your head is a perceptual claim this logic cannot settle.",
      args: '{"niShapes":20,"neShapes":20}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        const g = C.geometry(s);
        const list = C.shapes(s);
        const first: Record<string, Shape> = {};
        let maxRotationResidual = 0;
        let offRingCount = 0;
        for (const shape of list) {
          if (!first[shape.ring]) first[shape.ring] = shape;
          const rot = C.rotateBy(first[shape.ring].halves[0], shape.angle - first[shape.ring].angle);
          for (let j = 0; j < 3; j++) {
            maxRotationResidual = Math.max(maxRotationResidual,
              Math.abs(rot[j].x - shape.halves[0][j].x), Math.abs(rot[j].y - shape.halves[0][j].y));
          }
          const mid = shape.core.reduce((acc, p) => ({ x: acc.x + p.x / 4, y: acc.y + p.y / 4 }), { x: 0, y: 0 });
          const want = shape.ring === "inner" ? g.innerRadius : g.outerRadius;
          if (!close(Math.hypot(mid.x, mid.y), want, 1e-8)) offRingCount++;
        }
        const innerSlant = C.baseRhombus(s, "inner", false)[0].y > g.innerRadius;
        const outerSlant = C.baseRhombus(s, "outer", false)[0].y < g.outerRadius;
        const painted = C.drawList(s);
        const rasterMatches = painted.every((entry, i) => {
          const shape = list[i];
          return JSON.stringify(entry) === JSON.stringify({
            ring: shape.ring, index: shape.index,
            halves: [C.pixel(shape.halves[0], s.center), C.pixel(shape.halves[1], s.center)],
            core: C.pixel(shape.core, s.center), light: shape.light,
          });
        });
        return {
          counts: { inner: s.showI ? s.niShapes : 0, outer: s.showE ? s.neShapes : 0, total: list.length },
          angles: {
            innerStep: s.niShapes > 0 && s.showI ? r6(2 * Math.PI / s.niShapes) : null,
            outerStep: s.neShapes > 0 && s.showE ? r6(2 * Math.PI / s.neShapes) : null,
            innerLast: first.inner ? r6(first.inner.count === 1 ? 0 : 2 * Math.PI * (first.inner.count - 1) / first.inner.count) : null,
            outerLast: first.outer ? r6(first.outer.count === 1 ? 0 : 2 * Math.PI * (first.outer.count - 1) / first.outer.count) : null,
          },
          radii: { inner: g.innerRadius, outer: g.outerRadius },
          checks: {
            allTrueRotations: maxRotationResidual < 1e-8,
            maxRotationResidual: sig(maxRotationResidual),
            allCentresOnTheirRing: offRingCount === 0,
            offRingCount,
            oppositeSlants: innerSlant && outerSlant,
            slants: { inner: innerSlant, outer: outerSlant },
            paintOrderInnerFirst: list.every((shape, i) => i === 0 || list[i - 1].ring !== "outer" || shape.ring === "outer"),
            rasterMatchesCore: rasterMatches,
          },
          firstPainted: painted[0] ?? null,
          switches: { showI: s.showI, showE: s.showE, internal: s.internal, external: s.external },
          lightBoxesEnabled: C.enabled(s),
          result: C.result(s),
          status: C.status(s),
          clamped,
          note: `${TILE_NOTE} ${HISTORY_NOTE}`,
        };
      },
    },

    slider_ranges: {
      describe:
        "Re-measure the five applet sliders from java.awt.Scrollbar(value, visible, minimum, maximum): the usable top is maximum minus visible, which gives 20-45 inner tiles, 20-65 outer tiles, shade 4-11, offset 0-38 and gap 30-75. The core also reproduces setValues' clamping at both ends and restoring the opening value for a non-numeric value; pass anything here and it is ignored beyond checking that the arguments are an object.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const bars = C.NUMBERS.map((key) => {
          const raw = C.SCROLLBARS[key];
          const usable = C.scrollbarRange(key);
          return {
            key,
            raw: { ...raw },
            usable: { minimum: usable.minimum, maximum: usable.maximum, visible: usable.visible, value: usable.value },
            range: { min: C.RANGES[key].min, max: C.RANGES[key].max },
            defaultInsideRange: C.RANGES[key].min <= raw.value && raw.value <= C.RANGES[key].max,
            nonNumericRestoresDefault: C.clampOption(key, Number.NaN) === raw.value,
            clampedLow: C.clampOption(key, C.RANGES[key].min - 3),
            clampedHigh: C.clampOption(key, C.RANGES[key].max + 3),
          };
        });
        const moved = C.move(C.start(), { type: "option", key: "neShapes", value: 1000 });
        return {
          bars,
          allRangesFollowSetValues: bars.every((b) =>
            b.usable.minimum === b.raw.minimum &&
            b.usable.maximum === b.raw.maximum - b.raw.visible &&
            b.usable.value === b.raw.value && b.defaultInsideRange && b.nonNumericRestoresDefault &&
            b.clampedLow === b.range.min && b.clampedHigh === b.range.max),
          optionMoveClamps: { requested: 1000, neShapes: moved?.neShapes ?? null, result: moved ? C.result(moved) : null },
          note: SLIDER_NOTE,
        };
      },
    },

    tile_vertices: {
      describe:
        "Rebuild Reset's four rhombus templates (small and two-tone, inner and outer) and report their vertices, side lengths, perpendicular diagonals, ring midpoints and opposite slants. Because (A + ShadeW)/4 is integer division before the sqrt(3) factor, the two-tone tile is a true rhombus only when 4 divides A + ShadeW; for ShadeW 5, 6 or 7 it is a parallelogram and ShadeW 4 through 7 share the same outer half-width.",
      args: '{"shadeW":5,"dr":20,"df":40}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        const sizes = C.sizes(s);
        const shadeValues = Array.from(
          { length: C.RANGES.shadeW.max - C.RANGES.shadeW.min + 1 },
          (_, i) => C.RANGES.shadeW.min + i,
        );
        const uValues = shadeValues.map((w) => C.sizes(C.start({ shadeW: w })).bigU);
        const vValues = shadeValues.map((w) => r6(C.sizes(C.start({ shadeW: w })).bigV));
        return {
          shadeW: s.shadeW,
          sizes: { smallU: sizes.smallU, smallV: r6(sizes.smallV), bigU: sizes.bigU, bigV: r6(sizes.bigV), R: sizes.R },
          templates: [
            template(C, s, "inner", false), template(C, s, "inner", true),
            template(C, s, "outer", false), template(C, s, "outer", true),
          ],
          shadeQuirk: {
            shadeValues,
            bigU: uValues,
            bigV: vValues,
            sameBigUFourThroughSeven: uValues.slice(0, 4).every((u) => u === uValues[0]),
            sideQuirkVisible: uValues.slice(0, 4).every((u) => u === uValues[0]) &&
              [5, 6, 7].every((w) => (C.A + w) % 4 !== 0),
          },
          clamped,
          note: VERTEX_NOTE,
        };
      },
    },

    moves_and_status: {
      describe:
        "Apply moves through the real core to show how the illustration is controlled: a slider value clamps to its scrollbar range, a checkbox toggle hides a ring and disables its light box, the centre handle stays inside the board at whole pixels, and a ring-handle drag rewrites DR or DF to reach a requested radius. Reset restores the opening options but keeps the picture explored; this demonstration has no win or loss, and refused moves are rejected.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const base = C.start();
        const option = C.move(base, { type: "option", key: "neShapes", value: 1000 });
        const toggle = C.move(base, { type: "toggle", key: "showI" });
        const centre = C.move(base, { type: "center", point: { x: 999, y: -999 } });
        const inner = C.move(base, { type: "radius", ring: "inner", radius: 95 });
        const outer = C.move(base, { type: "radius", ring: "outer", radius: 150 });
        const changed = C.move(base, { type: "option", key: "neShapes", value: 20 });
        const reset = changed ? C.move(changed, { type: "reset" }) : null;
        const refused = {
          unknownMove: C.move(base, { type: "nonsense" }),
          unknownCheckbox: C.move(base, { type: "toggle", key: "nonsense" }),
          unknownRing: C.move(base, { type: "radius", ring: "middle", radius: 80 }),
        };
        return {
          opening: { state: base, geometry: C.geometry(base), result: C.result(base), status: C.status(base) },
          optionMove: {
            key: "neShapes", requested: 1000, value: option?.neShapes ?? null,
            explored: option ? C.result(option) === "done" : false,
          },
          toggleMove: {
            key: "showI", showI: toggle?.showI ?? null,
            lightBoxesEnabled: toggle ? C.enabled(toggle) : null,
            tiles: toggle ? C.shapes(toggle).length : null,
            status: toggle ? C.status(toggle) : null,
          },
          centreMove: {
            requested: { x: 999, y: -999 }, centre: pt(centre?.center),
            dot: centre ? C.centerDot(centre) : null,
            limit: { ...C.CENTER_LIMIT },
          },
          ringHandleMoves: {
            innerRequestedRadius: 95,
            resultingDf: inner?.df ?? null,
            innerAfter: inner ? C.geometry(inner).innerRadius : null,
            outerRequestedRadius: 150,
            resultingDr: outer?.dr ?? null,
            outerAfter: outer ? C.geometry(outer).outerRadius : null,
          },
          resetMove: {
            neShapesAfterChange: changed?.neShapes ?? null,
            neShapesAfterReset: reset?.neShapes ?? null,
            centreAfterReset: pt(reset?.center),
            exploredKept: reset ? C.result(reset) === "done" : false,
          },
          refusedMoves: { ...refused, allRefused: Object.values(refused).every((v) => v === null) },
          note: MOVES_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Revolving Circles state version ${stateVersion}`);
  const C = core();
  const { s, requested, clamped } = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved: five slider values, four switches, the centre
    // and whether the illustration was explored.
    niShapes: s.niShapes, neShapes: s.neShapes, shadeW: s.shadeW, dr: s.dr, df: s.df,
    showI: s.showI, internal: s.internal, showE: s.showE, external: s.external,
    center: pt(s.center),
    explored: s.explored,
    reading: {
      ...reading(C, s),
      savedCentre: pt(requested),
      clampedByCore: clamped,
      note:
        "Track.state saves the five slider values, the four checkbox states, the centre and the explored flag; the core rebuilds R = 105, the radii R + DR - DF and R + DR, the tile templates, every rotated copy, the light-box enable rule and the status line from them. "
        + `${RING_NOTE} ${TILE_NOTE} ${HISTORY_NOTE}`,
    },
  };
}

/*
 * run_game_logic actions and saved-position reader for Two Altitudes One
 * Midpoint (Bogomolny's applet TwoAltitudesOneMidpoint).
 *
 * The real core is two-altitudes-one-midpoint/two-altitudes-one-midpoint-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 360 x 240 SVG,
 * with y down.
 *
 * In triangle ABC, E is the foot from A onto BC (the applet's Ha) and D is
 * the foot from B onto AC (its Hb). Both triangles ABE and ABD are therefore
 * right-angled, so by Thales' theorem E and D lie on the circle with diameter
 * AB. Its centre is the midpoint M of AB and its radius is AB/2, hence
 * MD = ME = AB/2. This holds for acute, right and obtuse triangles (in the
 * obtuse case a foot lands on the extension of a side, not the segment), and
 * the core still computes it for collinear corners; only coincident corners
 * are degenerate. This is a demo illustration, so there is no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C";
type OptionKey = "showStatement" | "showPremises" | "showHint" | "showNames";
type State = {
  A: Pt; B: Pt; C: Pt;
  showStatement: boolean; showPremises: boolean; showHint: boolean; showNames: boolean;
  moves: number; explored: boolean;
};
type StartOptions = Partial<Record<Corner, Pt>> & Partial<Record<OptionKey, boolean>>;
type Compute = {
  degenerate: false;
  M: Pt; E: Pt; D: Pt; Ha: Pt; Hb: Pt; radius: number;
  circle: { center: Pt; radius: number };
};
type ComputeResult = { degenerate: true } | Compute;
type Residuals = {
  altitude: number; feetOnSideLines: number; rightAngles: number; midpoint: number;
  radiusHalfAB: number; radiusToA: number; radiusToB: number; onCircle: number; equalMDME: number;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  NAMES: string[]; OPTION_KEYS: string[];
  start(options?: StartOptions): State;
  compute(state: State): ComputeResult;
  residuals(state: State, g: Compute): Residuals | null;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  twiceArea(a: Pt, b: Pt, c: Pt): number;
  move(state: State, m: { type: string; name?: string; point?: Pt; key?: string; value?: boolean }): State | null;
  result(state: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoAltitudesOneMidpointCore: Core }>)[
    "two-altitudes-one-midpoint"
  ].TwoAltitudesOneMidpointCore;

const CORNERS: Corner[] = ["A", "B", "C"];
const OPTION_KEYS: OptionKey[] = ["showStatement", "showPremises", "showHint", "showNames"];
const NO_GAME = "This is a demo illustration, so there is no win or loss; the tracker records it as done once explored.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readFlag(raw: unknown, label: string): boolean | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * Start at the applet's opening picture and move the corners that are given.
 * The core's start() clamps every corner onto the 360 x 240 board exactly as
 * the page does, and accepts the four display switches.
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with optional A, B, C points and showStatement/showPremises/showHint/showNames flags");
  }
  const seed = C.start({});
  const opts: StartOptions = {};
  for (const name of CORNERS) {
    const v = args[name];
    if (v !== undefined && v !== null) opts[name] = readPoint(v, `argument "${name}"`, seed[name]);
  }
  for (const key of OPTION_KEYS) {
    const v = readFlag(args[key], `argument "${key}"`);
    if (v !== undefined) opts[key] = v;
  }
  return C.start(opts);
}

type Reading = ReturnType<typeof measure>;

/** One compute() and one residuals() call, shaped for the model. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate) return null;
  const res = C.residuals(s, g);
  if (!res) return null;
  const A = s.A, B = s.B, Cpt = s.C;
  const AB = C.dist(A, B);
  const onSegment = (p: Pt, x: Pt, y: Pt): boolean =>
    C.dist(x, p) + C.dist(p, y) <= C.dist(x, y) + 1e-6;
  const atCorner = (p: Pt, names: Corner[]): Corner | null => {
    for (const n of names) if (C.dist(p, s[n]) < 1e-6) return n;
    return null;
  };
  const angleAt = (v: Pt, p: Pt, q: Pt): number => {
    const u = C.sub(p, v), w = C.sub(q, v);
    const den = C.dist(v, p) * C.dist(v, q);
    if (den <= 0) return NaN;
    const cos = Math.min(1, Math.max(-1, C.dot(u, w) / den));
    return round(Math.acos(cos) * 180 / Math.PI);
  };
  const cosAt = (v: Pt, p: Pt, q: Pt): number => {
    const den = C.dist(v, p) * C.dist(v, q);
    return den <= 0 ? NaN : C.dot(C.sub(p, v), C.sub(q, v)) / den;
  };
  const twice = C.twiceArea(A, B, Cpt);
  const collinear = Math.abs(twice) < 1e-9;
  const cosines = [cosAt(A, B, Cpt), cosAt(B, A, Cpt), cosAt(Cpt, A, B)];
  const kind = collinear
    ? "collinear"
    : cosines.some((c) => Math.abs(c) < 1e-9)
      ? "right"
      : cosines.some((c) => c < 0)
        ? "obtuse"
        : "acute";
  const claims = {
    altitudesPerpendicular: res.altitude < 1e-6,
    feetOnSideLines: res.feetOnSideLines < 1e-6,
    rightAnglesAtFeet: res.rightAngles < 1e-6,
    midpointIsCentre: res.midpoint < 1e-9 && res.radiusToA < 1e-9 && res.radiusToB < 1e-9,
    radiusIsHalfAB: res.radiusHalfAB < 1e-9,
    feetOnDiameterCircle: res.onCircle < 1e-6,
    mdEqualsMe: res.equalMDME < 1e-6,
    all: false,
  };
  claims.all =
    claims.altitudesPerpendicular && claims.feetOnSideLines && claims.rightAnglesAtFeet &&
    claims.midpointIsCentre && claims.radiusIsHalfAB && claims.feetOnDiameterCircle && claims.mdEqualsMe;
  return {
    valid: true,
    degenerate: false,
    triangle: { A: pt(A), B: pt(B), C: pt(Cpt) },
    triangleKind: kind,
    collinear,
    twiceArea: round(twice),
    anglesDegrees: { A: angleAt(A, B, Cpt), B: angleAt(B, A, Cpt), C: angleAt(Cpt, A, B) },
    midpoint: pt(g.M),
    feet: {
      D: pt(g.D),
      E: pt(g.E),
    },
    feetAtCorners: { D: atCorner(g.D, ["A", "C"]), E: atCorner(g.E, ["B", "C"]) },
    feetOnSegments: {
      D_onSegmentAC: onSegment(g.D, A, Cpt),
      E_onSegmentBC: onSegment(g.E, B, Cpt),
    },
    circle: { center: pt(g.circle.center), radius: round(g.circle.radius) },
    lengths: {
      AB: round(AB),
      halfAB: round(AB / 2),
      MA: round(C.dist(g.M, A)),
      MB: round(C.dist(g.M, B)),
      MD: round(C.dist(g.M, g.D)),
      ME: round(C.dist(g.M, g.E)),
    },
    residuals: {
      altitude: sig(res.altitude),
      feetOnSideLines: sig(res.feetOnSideLines),
      rightAngles: sig(res.rightAngles),
      midpoint: sig(res.midpoint),
      radiusHalfAB: sig(res.radiusHalfAB),
      radiusToA: sig(res.radiusToA),
      radiusToB: sig(res.radiusToB),
      onCircle: sig(res.onCircle),
      equalMDME: sig(res.equalMDME),
    },
    claims,
  };
}

function optionsOf(s: State) {
  return {
    showStatement: s.showStatement,
    showPremises: s.showPremises,
    showHint: s.showHint,
    showNames: s.showNames,
  };
}

/** Require a triangle the core can actually draw (distinct corners). */
function live(C: Core, args: Json): { s: State; r: NonNullable<Reading> } {
  const s = buildState(C, args);
  const r = measure(C, s);
  if (!r) {
    throw new Error(
      "A, B and C must be distinct corners on the page's 360 x 240 board: the core reports this position degenerate (two corners coincide, after the core clamps points onto the board), so the altitude feet and the diameter circle are undefined. Move a corner apart.",
    );
  }
  return { s, r };
}

function diagramNote(r: NonNullable<Reading>): string {
  const feetNote =
    r.feetOnSegments.D_onSegmentAC && r.feetOnSegments.E_onSegmentBC
      ? "Both feet lie on their sides. "
      : "At least one foot lies on the extension of its side beyond the segment — that happens when the triangle is obtuse or right-angled at A or B — but it is still on the side's line and on the circle. ";
  const atCorner =
    r.feetAtCorners.D || r.feetAtCorners.E
      ? `A foot has landed on a corner (${r.feetAtCorners.D ? `D = ${r.feetAtCorners.D}` : ""}${r.feetAtCorners.D && r.feetAtCorners.E ? ", " : ""}${r.feetAtCorners.E ? `E = ${r.feetAtCorners.E}` : ""}), as happens for a right-angled triangle, and the equality still holds. `
      : "";
  return (
    `M is the midpoint of AB at (${r.midpoint!.x}, ${r.midpoint!.y}). The altitude from A meets line BC at ` +
    `E = (${r.feet.E!.x}, ${r.feet.E!.y}) and the altitude from B meets line AC at D = (${r.feet.D!.x}, ${r.feet.D!.y}). ` +
    `Triangles ABE and ABD are right-angled at E and D, so both feet lie on the circle with diameter AB: centre M, radius AB/2 = ${r.lengths.halfAB}. ` +
    `The core measures MD = ${r.lengths.MD} and ME = ${r.lengths.ME} (MA = MB = ${r.lengths.MA}), so MD = ME = AB/2, with residual |MD − ME| = ${r.residuals.equalMDME}. ` +
    feetNote + atCorner +
    `This triangle is ${r.triangleKind}${r.collinear ? " (the corners are in a line, so there is no proper triangle, yet the feet are still the projections and MD = ME = AB/2 holds)" : ""}. ` +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    diagram: {
      describe:
        "For triangle ABC on the page's 360 x 240 board (corners A, B, C as [x, y] or { x, y }; omit a corner for the opening picture, and the core clamps points onto the board), run the real core and report M, the midpoint of AB, the altitude feet E (from A onto BC) and D (from B onto AC), the diameter circle centred at M with radius AB/2, and the lengths MD, ME, MA, MB and AB. Both right-angled triangles ABE and ABD put their feet on that circle, so MD = ME = AB/2 for acute, right, obtuse and even collinear corners, with feet possibly on side extensions or on corners; coincident corners are refused. This is a demo with no win or loss.",
      args: '{"A":[180,48],"B":[70,190],"C":[300,190]}',
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        return {
          ...r,
          MD: r.lengths.MD,
          ME: r.lengths.ME,
          halfAB: r.lengths.halfAB,
          equalMDME: r.claims.mdEqualsMe,
          options: optionsOf(s),
          movesSoFar: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: diagramNote(r),
        };
      },
    },

    check_claims: {
      describe:
        "For the same triangle (arguments as in diagram), report the core's residuals and boolean verdicts separately for each premise — altitudes perpendicular, feet on the side lines, right angles at the feet, M as centre, radius AB/2, feet on the diameter circle — and for the conclusion MD = ME. Residuals are near zero (shown to three significant figures) when a claim holds; the triangle kind and whether each foot is on its segment, on its line's extension, or on a corner are included. This is a demo with no win or loss.",
      args: '{"A":[180,48],"B":[70,190],"C":[300,190]}',
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        return {
          triangle: r.triangle,
          triangleKind: r.triangleKind,
          collinear: r.collinear,
          anglesDegrees: r.anglesDegrees,
          lengths: r.lengths,
          residuals: r.residuals,
          claims: r.claims,
          feetOnSegments: r.feetOnSegments,
          feetAtCorners: r.feetAtCorners,
          options: optionsOf(s),
          note: diagramNote(r),
        };
      },
    },

    drag_corner: {
      describe:
        "Drag one corner through the core's own move(), exactly as the page's handles do: give corner (\"A\", \"B\" or \"C\") and point ([x, y] or { x, y}), plus optional starting A, B, C corners. It returns the reading before and after the drag, the clamped point actually applied, and the move counters; the core refuses a drag that lands within 12 board units of another corner, which is reported as an error. Dragging C changes D and E but, because MD = ME = AB/2 is an identity, the after reading still has MD = ME (with a new AB only if A or B moved). This is a demo with no win or loss.",
      args: '{"A":[180,48],"B":[70,190],"C":[300,190],"corner":"C","point":[180,95]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with "corner" and "point", plus optional starting A, B and C corners');
        }
        const cornerRaw = args.corner;
        if (cornerRaw !== "A" && cornerRaw !== "B" && cornerRaw !== "C") {
          throw new Error(`argument "corner" must be "A", "B" or "C", got ${JSON.stringify(cornerRaw)}`);
        }
        const corner = cornerRaw as Corner;
        if (args.point === undefined || args.point === null) {
          throw new Error('argument "point" is required: give the new corner position as [x, y] or { x, y }');
        }
        const point = readPoint(args.point, 'argument "point"', { x: 0, y: 0 });
        const s = buildState(C, args);
        const before = measure(C, s);
        if (!before) {
          throw new Error(
            "The starting corners coincide (after the core clamps points onto the 360 x 240 board), so there is no diagram to drag from. Move a starting corner apart.",
          );
        }
        const next = C.move(s, { type: "point", name: corner, point });
        if (!next) {
          throw new Error(
            `core.move refused dragging corner ${corner} to (${point.x}, ${point.y}): after clamping to the 360 x 240 board it would land within 12 board units of another corner. Choose a point further from A, B and C.`,
          );
        }
        const after = measure(C, next);
        if (!after) {
          throw new Error("The drag left coincident corners, so the core reports the new position degenerate.");
        }
        return {
          move: { corner, requested: pt(point), applied: pt(next[corner]) },
          before,
          after,
          MD: after.lengths.MD,
          ME: after.lengths.ME,
          halfAB: after.lengths.halfAB,
          equalMDME: after.claims.mdEqualsMe,
          movesSoFar: next.moves,
          explored: next.explored,
          result: C.result(next),
          note:
            `Dragging ${corner} to (${next[corner].x}, ${next[corner].y}): AB is ${before.lengths.AB} before and ${after.lengths.AB} after. ` +
            `Before: MD = ${before.lengths.MD}, ME = ${before.lengths.ME}. After: MD = ${after.lengths.MD}, ME = ${after.lengths.ME}, AB/2 = ${after.lengths.halfAB}, so MD = ME still holds (${after.claims.mdEqualsMe}). ` +
            NO_GAME,
        };
      },
    },
  };
}

/** Echo the saved core state, then re-measure the diagram with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Altitudes One Midpoint state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `saved Two Altitudes One Midpoint state must be an object with A, B and C points as Track.state saved it, got ${JSON.stringify(state)}`,
    );
  }
  const src = state;
  const C = core();
  const pts = {} as Record<Corner, Pt>;
  for (const name of CORNERS) {
    if (src[name] === undefined || src[name] === null) {
      throw new Error(`saved Two Altitudes One Midpoint state is missing corner "${name}": Track.state saves A, B and C as { x, y } points`);
    }
    pts[name] = readPoint(src[name], `saved ${name}`, { x: 0, y: 0 });
  }
  const opts: StartOptions = { A: pts.A, B: pts.B, C: pts.C };
  for (const key of OPTION_KEYS) {
    const v = readFlag(src[key], `saved "${key}"`);
    if (v !== undefined) opts[key] = v;
  }
  let moves = 0;
  if (src.moves !== undefined && src.moves !== null) {
    moves = Math.max(0, Math.floor(coord(src.moves, 'saved "moves"')));
  }
  const exploredFlag = readFlag(src.explored, 'saved "explored"');
  const s: State = { ...C.start(opts), moves, explored: exploredFlag ?? false };
  const saved = { A: pt(s.A), B: pt(s.B), C: pt(s.C) };
  const result = C.result(s);
  const r = measure(C, s);
  if (!r) {
    return {
      ...src,
      stateVersion,
      saved,
      valid: false,
      degenerate: true,
      options: optionsOf(s),
      movesSoFar: moves,
      explored: s.explored,
      finished: result !== null,
      result,
      note:
        "Track.state saved the whole core state (the three corners, the four display switches, moves and explored). Here two corners coincide, so the core reports the position degenerate and cannot draw the altitude feet or the diameter circle. " +
        NO_GAME,
    };
  }
  return {
    ...src,
    stateVersion,
    saved,
    valid: true,
    degenerate: false,
    options: optionsOf(s),
    movesSoFar: moves,
    explored: s.explored,
    finished: result !== null,
    result,
    triangle: r.triangle,
    triangleKind: r.triangleKind,
    collinear: r.collinear,
    twiceArea: r.twiceArea,
    anglesDegrees: r.anglesDegrees,
    midpoint: r.midpoint,
    feet: r.feet,
    feetAtCorners: r.feetAtCorners,
    feetOnSegments: r.feetOnSegments,
    circle: r.circle,
    lengths: r.lengths,
    MD: r.lengths.MD,
    ME: r.lengths.ME,
    halfAB: r.lengths.halfAB,
    equalMDME: r.claims.mdEqualsMe,
    residuals: r.residuals,
    claims: r.claims,
    note:
      "Track.state saved the whole core state (A, B, C, the four display switches, moves and explored); the core rebuilds the diagram from the three corners. " +
      `The real core puts M at (${r.midpoint!.x}, ${r.midpoint!.y}), E at (${r.feet.E!.x}, ${r.feet.E!.y}) and D at (${r.feet.D!.x}, ${r.feet.D!.y}): MD = ${r.lengths.MD}, ME = ${r.lengths.ME} and AB/2 = ${r.lengths.halfAB}, with |MD − ME| residual ${r.residuals.equalMDME} and all claims holding = ${r.claims.all}. ` +
      NO_GAME,
  };
}

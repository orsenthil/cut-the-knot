/*
 * run_game_logic actions and saved-position reader for Three Tangents and
 * Three Chords in an Ellipse (Bogomolny's TTTSinEllipse).
 *
 * Three touch points T1..T3 slide on an ellipse. The tangents there meet in
 * pairs at the corners of a circumscribed triangle (screen labels A1, A2, A3,
 * opposite T1, T2, T3). Each side of that triangle is the tangent at the
 * remaining touch point, so each crossing — chord TiTj against the opposite
 * side — is also that chord against the remaining tangent. The core measures
 * those three crossings (its M[0..2], screen labels M1..M3) and the result
 * line through them; Pascal's theorem, with a hexagon squeezed until each
 * pair of vertices coalesces at a Ti, says they are always collinear. The
 * cevians AiTi pairwise meet and their barycentre is the point the core calls
 * S and the page labels G.
 *
 * The real core is ttts-in-ellipse/ttts-in-ellipse-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it,
 * including its |det| < 1 intersection guard, which sets noDraw and hides the
 * crossings rather than failing the theorem when a chord is (nearly) parallel
 * to the remaining tangent or touch points coincide. This is a demo
 * illustration: there is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p: Pt; q: Pt };
type Ellipse = { center: Pt; inf: Pt; A: number; B: number };
type State = {
  view: { width: number; height: number };
  V: Pt[];
  T: Pt[];
  explored: boolean;
  names: boolean;
};
type Geometry = {
  ellipse: Ellipse;
  tangents: (Line | null)[];
  vertices: Pt[];
  sides: Line[];
  cevians: Line[];
  meetings: Pt[];
  S: Pt | null;
  M: (Pt | null)[];
  line: Line | null;
  noDraw: boolean;
};
type Claims = {
  tangentsTouch: boolean;
  verticesOnTangents: boolean;
  concurrent: boolean;
  collinear: boolean;
  cornerLinesAreTangents: boolean;
  verticesFinite: boolean;
  meetingsFinite: boolean;
  tangentsFinite: boolean;
  crossingsFinite: boolean;
  S: Pt | null;
  M: (Pt | null)[];
  geometry: Geometry;
};
type Core = {
  VIEW: { width: number; height: number };
  POINT_NAMES: string[];
  START_ANGLES: number[];
  ellipseFrom(V: Pt[]): Ellipse;
  pointAt(e: Ellipse, t: number): Pt;
  keepOnEllipse(e: Ellipse, p: Pt): Pt;
  keepAllOnEllipse(e: Ellipse, points: Pt[]): Pt[];
  distToLine(p: Pt, a: Pt, b: Pt): number;
  start(options?: {
    width?: number; height?: number; V?: Pt[]; T?: Pt[];
    explored?: boolean; names?: boolean;
  }): State;
  clamp(p: Pt, state: State): Pt;
  clampCorner(p: Pt, state: State): Pt;
  move(state: State, name: string, p: Pt): State;
  legalMoves(): string[];
  compute(state: State): Geometry;
  claims(state: State): Claims;
  describe(state: State): string;
  result(state: State): null;
};

const core = (): Core =>
  cores["ttts-in-ellipse"].TttsInEllipseCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? (v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(3)) : r6(v)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const finitePt = (p: Pt | null | undefined): boolean =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const VERTEX_DEF = ["t2 ∩ t3", "t3 ∩ t1", "t1 ∩ t2"];
const CROSS_DEF = [
  "chord T1T2 ∩ side A1A2 (the tangent at T3)",
  "chord T2T3 ∩ side A2A3 (the tangent at T1)",
  "chord T3T1 ∩ side A3A1 (the tangent at T2)",
];
const MEETING_DEF = ["A1T1 ∩ A2T2", "A2T2 ∩ A3T3", "A3T3 ∩ A1T1"];

const GUARD_NOTE =
  "Finite-plane qualification: if a chord is (nearly) parallel to the remaining tangent, or touch points coincide, the core's intersection guard returns NaN or a null tangent, compute sets noDraw and the crossings are null. Projectively that crossing is a point at infinity and collinearity still makes sense, but the applet simply has no finite crossing to draw — a null crossing is not a counterexample.";
const NO_GAME =
  "This is a demo illustration, so there is no win or loss; the page records done once the theorem has been checked (explored).";
const DRAG_NOTE =
  "Dragging on the page: a touch point is clamped to the board, then the core's keepOnEllipse snaps it onto the ellipse, so a requested point off the ellipse lands at the snapped point reported here. A frame corner is clamped by the core's clampCorner (on the board and at least 11 units from each centre line), the other corners mirror about the fixed centre, and all touch points are resnapped onto the reshaped ellipse.";
const STRETCH_NOTE =
  "An ellipse is a stretched circle, and an axis stretch preserves incidences: the stretched picture's crossings and G are the circle picture's carried by the same stretch. Pascal's collinearity therefore holds on the circle and on every ellipse got from it in this axis-aligned way.";
const POSITION_NOTE =
  "Track.state saves the core's own position(): the four frame corners V and three touch points T, plus the derived ellipse, S (screen G), crossings M and result line and the explored/names flags — but no view, because the page's board is fixed at 400 x 300. The reader rebuilds the state with the real core from V and T and compares the saved derived points against the rebuilt ones.";

/** One finite coordinate: a number (or numeric string), never null/boolean/object. */
function coordValue(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as [x, y] (action arguments) or { x, y } (saved state). */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coordValue(raw[0], label); y = coordValue(raw[1], label);
  } else if (isPlain(raw)) {
    x = coordValue(raw.x, label); y = coordValue(raw.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readPoints(raw: unknown, count: number, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== count) {
    throw new Error(`${label} must be an array of exactly ${count} points as [x, y] or { x, y }`);
  }
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

function numArg(args: Json, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * The picture the caller describes. The core's start() only honours a supplied
 * frame when both V and T are given, so always pass both: V defaults to the
 * applet's opening corners, T to the opening touches, to the touch points at
 * `angles` (radians on the ellipse from V), or — when only V is given — to the
 * opening touches resnapped onto that ellipse, as a frame drag does.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with V, T or angles");
  const width = numArg(args, "width", C.VIEW.width);
  const height = numArg(args, "height", C.VIEW.height);
  if (!(width > 0) || width > 5000 || !(height > 0) || height > 5000) {
    throw new Error('arguments "width" and "height" must be positive board sizes at most 5000');
  }
  const seed = C.start({ width, height });
  const V = args.V === undefined || args.V === null ? seed.V : readPoints(args.V, 4, 'argument "V"');
  let T: Pt[];
  if (args.T !== undefined && args.T !== null) {
    T = readPoints(args.T, 3, 'argument "T"');
  } else if (args.angles !== undefined && args.angles !== null) {
    if (!Array.isArray(args.angles) || args.angles.length !== 3) {
      throw new Error('argument "angles" must be an array of exactly 3 finite numbers (radians)');
    }
    const e = C.ellipseFrom(V);
    T = args.angles.map((raw, i) => C.pointAt(e, coordValue(raw, `angles[${i}]`)));
  } else if (args.V !== undefined && args.V !== null) {
    T = C.keepAllOnEllipse(C.ellipseFrom(V), seed.T);
  } else {
    T = seed.T;
  }
  return C.start({
    width, height, V, T,
    explored: boolArg(args, "explored", false),
    names: boolArg(args, "names", true),
  });
}

type Reading = ReturnType<typeof reading>;

/** Everything the core can say about one picture, in tutor-friendly shape. */
function reading(C: Core, s: State) {
  const c = C.claims(s);
  const g = c.geometry;
  const line = g.line && finitePt(g.line.p) && finitePt(g.line.q) ? g.line : null;
  const distances = [0, 1, 2].map((i) => {
    const p = g.M[i];
    return p && line && finitePt(p) ? C.distToLine(p, line.p, line.q) : null;
  });
  const finiteDistances = distances.filter((d): d is number => d !== null && Number.isFinite(d));
  return {
    view: { width: s.view.width, height: s.view.height },
    ellipse: {
      center: pt(g.ellipse.center),
      A: r6(g.ellipse.A),
      B: r6(g.ellipse.B),
    },
    frameCorners: s.V.map((p, i) => ({ name: `V${i}`, at: pt(p) })),
    touchPoints: s.T.map((p, i) => ({ name: C.POINT_NAMES[i], at: pt(p) })),
    tangents: [0, 1, 2].map((i) => {
      const t = g.tangents[i];
      return {
        name: `t${i + 1}`, touchPoint: C.POINT_NAMES[i],
        from: pt(t?.p), to: pt(t?.q),
      };
    }),
    chords: [0, 1, 2].map((i) => {
      const l = g.sides[i];
      return {
        name: `${C.POINT_NAMES[i]}${C.POINT_NAMES[(i + 1) % 3]}`,
        from: pt(l?.p), to: pt(l?.q),
      };
    }),
    tangentTriangle: [0, 1, 2].map((i) => ({
      screenLabel: `A${i + 1}`,
      oppositeTouchPoint: C.POINT_NAMES[i],
      definition: VERTEX_DEF[i],
      at: pt(g.vertices[i]),
    })),
    cevians: [0, 1, 2].map((i) => {
      const l = g.cevians[i];
      return {
        name: `A${i + 1}${C.POINT_NAMES[i]}`,
        from: pt(l?.p), to: pt(l?.q),
      };
    }),
    cevianMeetings: [0, 1, 2].map((i) => ({
      definition: MEETING_DEF[i],
      at: pt(g.meetings[i]),
    })),
    G: { screenLabel: "G", coreName: "S", at: pt(c.S) },
    crossings: [0, 1, 2].map((i) => ({
      coreIndex: i,
      screenLabel: `M${i + 1}`,
      definition: CROSS_DEF[i],
      at: pt(g.M[i]),
      distanceToResultLine: distances[i] === null ? null : sig(distances[i]!),
    })),
    resultLine: line ? { from: pt(line.p), to: pt(line.q) } : null,
    largestCrossingDistanceToResultLine:
      finiteDistances.length ? sig(Math.max(...finiteDistances)) : null,
    claims: {
      tangentsTouch: c.tangentsTouch,
      verticesOnTangents: c.verticesOnTangents,
      concurrent: c.concurrent,
      collinear: c.collinear,
      cornerLinesAreTangents: c.cornerLinesAreTangents,
      verticesFinite: c.verticesFinite,
      meetingsFinite: c.meetingsFinite,
      tangentsFinite: c.tangentsFinite,
      crossingsFinite: c.crossingsFinite,
    },
    noDraw: g.noDraw,
    explored: s.explored,
    names: s.names,
    status: C.describe(s),
    result: C.result(s),
  };
}

function theoremNote(r: Reading): string {
  if (r.noDraw || !r.claims.crossingsFinite) {
    return `The core sets noDraw here and reports: "${r.status}" ${GUARD_NOTE} ${NO_GAME}`;
  }
  return (
    `The core measures the three crossings ${r.crossings.map((m) => m.screenLabel).join(", ")} at ` +
    `${r.crossings.map((m) => JSON.stringify(m.at)).join(", ")}; the largest distance from a crossing to the result line is ` +
    `${r.largestCrossingDistanceToResultLine}, and collinear=${r.claims.collinear}. The cevians A1T1, A2T2, A3T3 meet pairwise and ` +
    `their barycentre G (the core's S) is at ${JSON.stringify(r.G.at)}, lying on all three cevians (concurrent=${r.claims.concurrent}). ` +
    "Each side AiAj of the tangent triangle is the tangent at the remaining touch point, so each crossing is also a chord against that " +
    "remaining tangent: Pascal's theorem with the hexagon squeezed until each pair of vertices coalesces at a touch point. " +
    `${GUARD_NOTE} ${NO_GAME}`
  );
}

export function actions(): GameActions {
  return {
    three_crossings: {
      describe:
        "Build touch points T1..T3 on the ellipse fixed by frame corners V0..V3 (400 x 300 board units by default; pass width/height to change it): give V plus T (three [x, y] or { x, y } points), or V plus angles (three radians on that ellipse), or omit everything for the applet's opening picture. The real core draws the three tangents, their triangle A1A2A3, the chords, the cevians AiTi and their meeting point G, and the three crossings M1..M3 (chord against opposite tangent-triangle side, i.e. against the remaining tangent), reporting each crossing's distance to the result line and whether the crossings are collinear and the cevians concurrent. If a touch point is off the ellipse, points coincide, or a chord is nearly parallel to the remaining tangent, the core's guard hides the crossings (null, noDraw) instead of failing the theorem.",
      args: '{"V":[[177,175],[223,175],[223,125],[177,125]],"T":[[222.77751816172562,153.46885044810358],[205.74614721575685,125.79277318497108],[187.42931606615093,170.93563774934324]],"explored":true}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return { ...r, note: theoremNote(r) };
      },
    },

    drag_handle: {
      describe:
        "Drag one handle — a frame corner V0..V3 or a touch point T1..T3 — to `to` ([x, y] or { x, y }), starting from the picture chosen as in three_crossings, and compare the readings before and after with the real core. A corner is clamped to the board and at least 11 units from the centre lines, mirrors the other corners about the fixed centre and resnaps all touch points onto the reshaped ellipse; a touch point is clamped to the board and snapped onto the ellipse, so the snapped point can differ from `to`. The report gives the clamp shift, the snapped touch point or centre shift, and both full readings.",
      args: '{"handle":"T1","to":[240,140]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "T1" : String(args.handle);
        const legal = C.legalMoves();
        if (!legal.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${legal.join(", ")}, got ${JSON.stringify(handle)}`);
        }
        const to = readPoint(args.to, 'argument "to"');
        const target = handle[0] === "V" ? C.clampCorner(to, s) : C.clamp(to, s);
        const moved = C.move(s, handle, target);
        const before = reading(C, s);
        const after = reading(C, moved);
        const isTouch = handle[0] !== "V";
        const touchIndex = C.POINT_NAMES.indexOf(handle);
        const snapped = isTouch ? moved.T[touchIndex] : null;
        const centreBefore = C.ellipseFrom(s.V).center;
        const centreAfter = C.ellipseFrom(moved.V).center;
        return {
          handle,
          cornerDrag: !isTouch,
          requested: pt(to),
          appliedTarget: pt(target),
          clampShift: sig(dist(to, target)),
          snappedTouchPoint: isTouch ? pt(snapped) : null,
          snapShift: isTouch && snapped ? sig(dist(target, snapped)) : null,
          centreBefore: pt(centreBefore),
          centreAfter: pt(centreAfter),
          centreShift: sig(dist(centreBefore, centreAfter)),
          before,
          after,
          note: `${DRAG_NOTE} ${theoremNote(after)}`,
        };
      },
    },

    stretched_ellipse: {
      describe:
        "Start with three touch points at `angles` (radians, the applet's three starting angles by default) on a circle of radius `r` about (cx, cy), then stretch the whole picture about that centre by (sx, sy) to an ellipse and rebuild it with the real core's ellipseFrom/pointAt. Report the circle and stretched readings, and how far the stretched core's G and crossings are from the circle's points carried by the same stretch (both should be collinear; a null crossing means the core's parallel/coincident guard fired, not that Pascal failed).",
      args: '{"cx":200,"cy":150,"radius":80,"sx":1.5,"sy":0.625}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with cx, cy, radius, sx and sy");
        const cx = numArg(args, "cx", 200);
        const cy = numArg(args, "cy", 150);
        const radius = numArg(args, "radius", 80);
        const sx = numArg(args, "sx", 1.5);
        const sy = numArg(args, "sy", 0.625);
        if (!(radius > 0) || radius > 1000) {
          throw new Error(`argument "radius" must be from 0 (exclusive) to 1000, got ${radius}`);
        }
        if (!(sx > 0) || sx > 10 || !(sy > 0) || sy > 10) {
          throw new Error(`arguments "sx" and "sy" must be positive stretches at most 10, got sx=${sx}, sy=${sy}`);
        }
        let angles: number[];
        if (args.angles === undefined || args.angles === null) {
          angles = C.START_ANGLES.slice();
        } else {
          if (!Array.isArray(args.angles) || args.angles.length !== 3) {
            throw new Error('argument "angles" must be an array of exactly 3 finite numbers (radians)');
          }
          angles = args.angles.map((raw, i) => coordValue(raw, `angles[${i}]`));
        }
        const circleV: Pt[] = [
          { x: cx - radius, y: cy + radius }, { x: cx + radius, y: cy + radius },
          { x: cx + radius, y: cy - radius }, { x: cx - radius, y: cy - radius },
        ];
        const mapPt = (p: Pt): Pt => ({ x: cx + sx * (p.x - cx), y: cy + sy * (p.y - cy) });
        const circleE = C.ellipseFrom(circleV);
        const circleT = angles.map((t) => C.pointAt(circleE, t));
        const circleState = C.start({
          width: C.VIEW.width, height: C.VIEW.height, V: circleV, T: circleT,
        });
        const stretchedV = circleV.map(mapPt);
        const stretchedE = C.ellipseFrom(stretchedV);
        const stretchedT = angles.map((t) => C.pointAt(stretchedE, t));
        const stretchedState = C.start({
          width: C.VIEW.width, height: C.VIEW.height, V: stretchedV, T: stretchedT,
        });
        const circleClaims = C.claims(circleState);
        const stretchedClaims = C.claims(stretchedState);
        const before = reading(C, circleState);
        const after = reading(C, stretchedState);
        const mappedG = circleClaims.S ? mapPt(circleClaims.S) : null;
        const gError = mappedG && stretchedClaims.S
          ? dist(mappedG, stretchedClaims.S)
          : null;
        const crossingErrors = [0, 1, 2].map((i) => {
          const from = circleClaims.M[i];
          const to = stretchedClaims.M[i];
          return from && to && finitePt(from) && finitePt(to) ? dist(mapPt(from), to) : null;
        });
        const finiteErrors = crossingErrors.filter((e): e is number => e !== null && Number.isFinite(e));
        return {
          centre: { x: r6(cx), y: r6(cy) },
          radius: r6(radius),
          stretch: { sx: r6(sx), sy: r6(sy) },
          angles: angles.map(r6),
          circle: {
            ellipse: before.ellipse, G: before.G, crossings: before.crossings,
            resultLine: before.resultLine, collinear: before.claims.collinear,
            concurrent: before.claims.concurrent, status: before.status,
          },
          stretched: {
            ellipse: after.ellipse, G: after.G, crossings: after.crossings,
            resultLine: after.resultLine, collinear: after.claims.collinear,
            concurrent: after.claims.concurrent, status: after.status,
          },
          mappedG: pt(mappedG),
          gMapError: gError === null ? null : sig(gError),
          gMapsToStretchedG: gError !== null && gError < 1e-6,
          largestCrossingMapError: finiteErrors.length ? sig(Math.max(...finiteErrors)) : null,
          note:
            `On the circle the crossings are collinear=${before.claims.collinear} with G at ${JSON.stringify(before.G.at)}; ` +
            `after stretching by (${r6(sx)}, ${r6(sy)}) to semi-axes A=${after.ellipse.A}, B=${after.ellipse.B} they are ` +
            `collinear=${after.claims.collinear}, and the stretched G is the mapped circle G (error ${gError === null ? null : sig(gError)}). ` +
            `${STRETCH_NOTE} ${NO_GAME}`,
        };
      },
    },
  };
}

/** A saved point, or null when the saved field is absent or unreadable. */
function savedPt(raw: unknown): Pt | null {
  if (raw === undefined || raw === null) return null;
  try {
    return readPoint(raw, "saved point");
  } catch {
    return null;
  }
}

function numOrNull(raw: unknown): number | null {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

const pointsAgree = (a: Pt | null, b: Pt | null): boolean =>
  a === null && b === null ? true : a !== null && b !== null && dist(a, b) < 1e-6;

/** Echo the saved position, then rebuild it with the core and compare derived points. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Three Tangents and Three Chords in Ellipse state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Three Tangents and Three Chords in Ellipse position must be an object with V and T");
  }
  const C = core();
  const V = readPoints(state.V, 4, 'saved field "V"');
  const T = readPoints(state.T, 3, 'saved field "T"');
  const explored = boolArg(state, "explored", false);
  const names = boolArg(state, "names", true);
  /* The page's board is fixed at 400 x 300 and Track.state saves no view. */
  const s = C.start({ width: C.VIEW.width, height: C.VIEW.height, V, T, explored, names });
  const r = reading(C, s);
  const raw = C.claims(s);
  const g = raw.geometry;

  const savedEllipseRaw = isPlain(state.ellipse) ? state.ellipse : null;
  const savedEllipse = savedEllipseRaw
    ? {
        center: savedPt(savedEllipseRaw.center),
        A: numOrNull(savedEllipseRaw.A),
        B: numOrNull(savedEllipseRaw.B),
      }
    : null;
  const savedS = savedPt(state.S);
  const savedM = Array.isArray(state.M) ? state.M.map((p) => savedPt(p)) : null;
  const savedLineRaw = isPlain(state.line)
    ? { p: savedPt(state.line.p), q: savedPt(state.line.q) }
    : null;

  const ellipseMatches = savedEllipse && savedEllipse.center && savedEllipse.A !== null && savedEllipse.B !== null
    ? pointsAgree(savedEllipse.center, g.ellipse.center) &&
      Math.abs(savedEllipse.A - g.ellipse.A) < 1e-6 &&
      Math.abs(savedEllipse.B - g.ellipse.B) < 1e-6
    : null;
  const crossingsMatch = savedM && savedM.length === 3
    ? savedM.every((p, i) => pointsAgree(p, g.M[i] ?? null))
    : null;
  const lineMatches = savedLineRaw && g.line
    ? pointsAgree(savedLineRaw.p, g.line.p) && pointsAgree(savedLineRaw.q, g.line.q)
    : savedLineRaw === null && g.line === null
      ? true
      : null;

  return {
    stateVersion,
    valid: true,
    V: s.V.map((p) => pt(p)),
    T: s.T.map((p) => pt(p)),
    ellipse: r.ellipse,
    touchPoints: r.touchPoints,
    tangentTriangle: r.tangentTriangle,
    crossings: r.crossings,
    G: r.G,
    resultLine: r.resultLine,
    largestCrossingDistanceToResultLine: r.largestCrossingDistanceToResultLine,
    collinear: r.claims.collinear,
    concurrent: r.claims.concurrent,
    claims: r.claims,
    noDraw: r.noDraw,
    explored: s.explored,
    names: s.names,
    status: r.status,
    result: r.result,
    savedDerived: {
      ellipse: savedEllipse,
      S: pt(savedS),
      M: savedM ? savedM.map((p) => pt(p)) : null,
      line: savedLineRaw ? { p: pt(savedLineRaw.p), q: pt(savedLineRaw.q) } : null,
    },
    savedMatchesCore: {
      ellipse: ellipseMatches,
      G: pointsAgree(savedS, finitePt(raw.S) ? raw.S : null),
      crossings: crossingsMatch,
      line: lineMatches,
    },
    note: `${POSITION_NOTE} ${theoremNote(r)}`,
  };
}

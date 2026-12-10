/*
 * run_game_logic actions and saved-position reader for Angle Bisectors in
 * Ellipse 2.
 *
 * A and B sit on an ellipse with foci E and F. The tangents at A and B meet
 * in S, and angle ASE equals angle BSF (the other crosswise pair, ASF and
 * BSE, matches too). The hint is a second, confocal ellipse through S: its
 * tangent at S reflects line SA to SB and line SE to SF, so equal angles go
 * to equal angles. Every number below comes from the real core
 * (angle-bisectors-in-ellpse-2/angle-bisectors-in-ellpse-2-core.js), copied
 * into src/generated/cores/ at build time. See _shared.ts for the module
 * shape. Coordinates are board units in the page's 400 x 300 viewBox, y down.
 *
 * The page saves its core state with Track.state(state): view, the four
 * rectangle corners V, the points P (A and B), and the names / statement /
 * hint / explored flags. position() rebuilds that state with the core and
 * re-derives S, the foci, the outer ellipse and every marked angle.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["angle-bisectors-in-ellpse-2"].AngleBisectorsInEllpse2Core as any;

type Pt = { x: number; y: number };

const maybe = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
/** A core point, rounded for JSON; a NaN point from the parallel-tangent guard becomes null. */
const pt = (p: any): Pt | null => {
  const x = p ? maybe(p.x) : null;
  const y = p ? maybe(p.y) : null;
  return x === null || y === null ? null : { x, y };
};
const deg = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? maybe((v * 180) / Math.PI) : null;
const diffDeg = (a: any, b: any): number | null =>
  typeof a === "number" && Number.isFinite(a) && typeof b === "number" && Number.isFinite(b)
    ? maybe(((a - b) * 180) / Math.PI)
    : null;

/** Accept a point as [x, y] or { "x": ..., "y": ... }, as the page and the tutor each use one form. */
function readPoint(value: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = Number(value[0]);
    y = Number(value[1]);
  } else if (value && typeof value === "object") {
    const o = value as Json;
    x = Number(o.x);
    y = Number(o.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

function readPoints(value: unknown, count: number, label: string): Pt[] {
  if (!Array.isArray(value) || value.length !== count) {
    throw new Error(`"${label}" must be exactly ${count} points`);
  }
  return value.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/**
 * Rebuild the page's state (view, V, P and the four flags) from tutor args
 * or from a saved position. Either give the page's own V and P, or a centre
 * with semi-axes a, b and A/B as parametric angles in degrees
 * (angleADegrees / angleBDegrees) or as points (A / B, snapped onto the
 * ellipse). Omitted fields fall back to the illustration's opening picture.
 */
function readState(args: Json): any {
  const C = core();
  const view = args.view && typeof args.view === "object" && !Array.isArray(args.view)
    ? (args.view as Json)
    : {};
  const width = num(args, "width", num(view, "width", C.VIEW.width));
  const height = num(args, "height", num(view, "height", C.VIEW.height));
  if (!(width > 0 && height > 0)) throw new Error('"width" and "height" must be positive');
  const fresh = C.start({ width, height });
  const flag = (key: string, fallback: boolean): boolean =>
    args[key] === undefined || args[key] === null ? fallback : !!args[key];
  const flags = {
    names: flag("names", fresh.names),
    statement: flag("statement", fresh.statement),
    hint: flag("hint", fresh.hint),
    explored: flag("explored", fresh.explored),
  };

  const hasV = args.V !== undefined && args.V !== null;
  const hasP = args.P !== undefined && args.P !== null;
  if (hasV || hasP) {
    if (!hasV || !hasP) {
      throw new Error('give both "V" (the four rectangle corners) and "P" (points A and B), or give "a"/"b" with angles instead');
    }
    const V = readPoints(args.V, 4, "V");
    const P = readPoints(args.P, 2, "P");
    const e = C.ellipseFrom(V);
    if (!Number.isFinite(e.A) || !Number.isFinite(e.B) || Math.abs(e.A) < C.EPS || Math.abs(e.B) < C.EPS) {
      throw new Error('"V" must be the four corners of a non-degenerate ellipse (both semi-axes non-zero)');
    }
    return { ...C.start({ width, height, V, P, ...flags }), explored: flags.explored };
  }

  const freshEllipse = C.ellipseFrom(fresh.V);
  const a = num(args, "a", Math.abs(freshEllipse.A));
  const b = num(args, "b", Math.abs(freshEllipse.B));
  if (!(a > 0 && b > 0)) throw new Error('"a" and "b" must be positive semi-axes');
  const center = args.center !== undefined && args.center !== null
    ? readPoint(args.center, "center")
    : freshEllipse.center;
  const V = C.rectCorners(center, a, b);
  const e = C.ellipseFrom(V);

  const pointAtAngle = (pointKey: string, angleKey: string, startAngle: number): Pt => {
    const hasPoint = args[pointKey] !== undefined && args[pointKey] !== null;
    const hasAngle = args[angleKey] !== undefined && args[angleKey] !== null;
    if (hasPoint && hasAngle) {
      throw new Error(`give either "${pointKey}" or "${angleKey}", not both`);
    }
    if (hasPoint) return C.keepOnEllipse(e, readPoint(args[pointKey], pointKey));
    const degrees = hasAngle ? num(args, angleKey) : (startAngle * 180) / Math.PI;
    return C.pointAt(e, (degrees * Math.PI) / 180);
  };
  const P = [
    pointAtAngle("A", "angleADegrees", C.START_ANGLES[0]),
    pointAtAngle("B", "angleBDegrees", C.START_ANGLES[1]),
  ];
  return { ...C.start({ width, height, V, P, ...flags }), explored: flags.explored };
}

/** The whole picture, measured by the core on one state, in tutor-friendly units. */
function reading(C: any, state: any) {
  const claims = C.claims(state);
  const g = claims.geometry;
  const angles = g.angles;
  const hasMeetingPoint = pt(g.S) !== null;
  const ellipseView = (e: any) =>
    e ? { center: pt(e.center), a: maybe(Math.abs(e.A)), b: maybe(Math.abs(e.B)) } : null;
  return {
    ellipse: ellipseView(g.ellipse),
    A: pt(g.A),
    B: pt(g.B),
    S: pt(g.S),
    E: pt(g.E),
    F: pt(g.F),
    fociSwapped: g.swapped === true,
    outerEllipse: ellipseView(g.outer),
    outerSemiMajorS: maybe(g.s),
    anglesDegrees: {
      ASE: deg(angles.ASE),
      BSF: deg(angles.BSF),
      ASF: deg(angles.ASF),
      BSE: deg(angles.BSE),
      hintA: deg(angles.hintA),
      hintB: deg(angles.hintB),
      tangentSA: deg(angles.tangentSA),
      tangentSB: deg(angles.tangentSB),
      tangentSE: deg(angles.tangentSE),
      tangentSF: deg(angles.tangentSF),
    },
    angleDifferencesDegrees: {
      ASEminusBSF: diffDeg(angles.ASE, angles.BSF),
      ASFminusBSE: diffDeg(angles.ASF, angles.BSE),
    },
    claims: {
      valid: claims.valid === true,
      tangentsTouch: claims.tangentsTouch === true,
      onInnerEllipse: claims.onInnerEllipse === true,
      sOnBothTangents: claims.sOnBothTangents === true,
      statementEqual: claims.statementEqual === true,
      swappedPairEqual: claims.swappedPairEqual === true,
      hintEqual: claims.hintEqual === true,
      tangentToTangentsEqual: claims.tangentToTangentsEqual === true,
      tangentToFociEqual: claims.tangentToFociEqual === true,
      outerThroughS: claims.outerThroughS === true,
      outerConfocal: claims.outerConfocal === true,
      outerSemiMajorIsS: claims.outerSemiMajorIsS === true,
      hintOrOuter: claims.hintOrOuter === true,
    },
    hasMeetingPoint,
    status: C.describe(state) as string,
    note: hasMeetingPoint
      ? "The tangents at A and B meet in S, and angle ASE equals angle BSF (the swapped pair ASF and BSE matches too). The outer ellipse through S is confocal with the inner one, and its tangent at S reflects SA to SB and SE to SF, which is why the angles are equal."
      : "The tangents at A and B are parallel (or coincide), so there is no meeting point S and no angles at S to compare. Drag A or B away from the antipodal position and S comes back.",
  };
}

export function actions(): GameActions {
  return {
    inspect: {
      describe:
        "Build the ellipse picture from semi-axes a and b about center (default 80 by 60 at (200, 150)), with A and B given by parametric angles angleADegrees/angleBDegrees, by points A/B snapped onto the ellipse, or by the page's own V and P, and report where the tangents meet (S), the foci E and F, the confocal outer ellipse through S, and the angles ASE, BSF, ASF and BSE in degrees. The two crosswise angle pairs are equal whenever S exists; when the tangents are parallel, S and the angles are null.",
      args: '{ "a": 80, "b": 60, "angleADegrees": -135, "angleBDegrees": -81.81818181818183 }',
      run: (args) => {
        const C = core();
        return reading(C, readState(args));
      },
    },
    drag_point: {
      describe:
        "Drag A or B to a target point (the core snaps it back onto the ellipse) or drag a rectangle corner V0-V3 to resize the ellipse (the centre stays fixed), then recompute S, the foci and the angles ASE and BSF. The equalities survive the drag, unless A and B land antipodal and their tangents turn parallel so S disappears.",
      args: '{ "a": 80, "b": 60, "angleADegrees": -135, "angleBDegrees": -81.81818181818183, "point": "A", "to": [280, 150] }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const point = args.point;
        const handles = ["A", "B", "V0", "V1", "V2", "V3"];
        if (typeof point !== "string" || !handles.includes(point)) {
          throw new Error(`"point" must be one of ${handles.map((h) => `"${h}"`).join(", ")}`);
        }
        if (args.to === undefined || args.to === null) {
          throw new Error('"to" is required: give the drag target as [x, y] or { "x": ..., "y": ... }');
        }
        const to = readPoint(args.to, "to");
        const moved = C.move(state, point, to);
        const movedPoint = point === "A" || point === "B"
          ? pt(moved.P[point === "A" ? 0 : 1])
          : pt(moved.V[Number(point.slice(1))]);
        const r = reading(C, moved);
        return {
          point,
          to: pt(to),
          movedPoint,
          centreBefore: pt(C.ellipseFrom(state.V).center),
          centreAfter: pt(C.ellipseFrom(moved.V).center),
          reading: r,
          note: point[0] === "V"
            ? `Dragging corner ${point} mirrored the other corners, so the centre stayed fixed and only the semi-axes changed. ${r.note}`
            : `The drag target was snapped back onto the ellipse, landing at the moved point. ${r.note}`,
        };
      },
    },
  };
}

/** The page's saved state, plus what the core derives from it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Angle Bisectors In Ellipse 2 state version ${stateVersion}: expected 1`);
  }
  if (state.V === undefined || state.V === null || state.P === undefined || state.P === null) {
    throw new Error(
      `saved position must carry "V" (the four rectangle corners) and "P" (points A and B); got keys ${JSON.stringify(Object.keys(state))}`,
    );
  }
  const C = core();
  const here = readState(state);
  return {
    stateVersion,
    view: here.view,
    V: (here.V as Pt[]).map((p) => pt(p)),
    P: (here.P as Pt[]).map((p) => pt(p)),
    names: here.names === true,
    statement: here.statement === true,
    hint: here.hint === true,
    explored: here.explored === true,
    reading: reading(C, here),
  };
}

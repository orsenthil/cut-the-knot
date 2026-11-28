/*
 * run_game_logic actions and saved-position reader for Parabola Mirror.
 *
 * The real core is parabola-mirror/parabola-mirror-core.js, copied into
 * src/generated/cores/ at build time. It works in the applet's 450 x 360
 * board: A = 50, vertex (225, 300), focus (225, 250), directrix y = 350.
 * A slider sets an integer t in [-250, 260] and P rides the parabola with
 * horizontal offset t from the axis. Every number below is measured by that
 * core (its integer-rounded drawn curve and its exact-curve focalCheck),
 * including its GeoSDoub cosine-rule angles. This is an illustration, so it
 * has no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  t: number;
  showAxes: boolean;
  showTangent: boolean;
  moves: number;
  explored: boolean;
};
type Geometry = {
  t: number;
  focus: Pt;
  vertex: Pt;
  directrixY: number;
  axisX: number;
  P: Pt;
  PT: Pt;
  foot: Pt;
  axisCross: Pt;
  outgoing: Pt;
  angleDeg: number | null;
  orientation: number;
  arcs: { name: string }[];
  curve: Pt[];
};
type FocalCheck = {
  point: Pt;
  toFocus: number;
  toDirectrix: number;
  focalError: number;
  reflection: Pt;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  A: number;
  T_MIN: number;
  T_MAX: number;
  T_START: number;
  CENTER_X: number;
  DIRECTRIX_Y: number;
  VERTEX_Y: number;
  FOCUS: Pt;
  clampT(value: number): number | null;
  start(options?: Json): State;
  geometry(state: State): Geometry;
  focalCheck(t: number): FocalCheck;
  computeAngle(a: Pt, b: Pt, c: Pt): number;
  pointReal(t: number): Pt;
  foot(t: number): Pt;
  result(state: State): string | null;
};

const core = () => cores["parabola-mirror"].ParabolaMirrorCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** Tiny residuals are printed in scientific notation rather than as 0. */
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const pt = (p: Pt): { x: number; y: number } => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** Below this the applet's rounding is invisible (its own claims use ~1e-13). */
const TOL = 1e-8;

const FOCAL_NOTE =
  "A parabola is the set of points equidistant from the focus and the directrix: the core measures both distances at the exact curve point P=(225+t, 300-t²/(4A)) with A=50, and their difference is the focalError. Reflecting the focus in the tangent lands it on (225+t, 350), the point straight below P on the directrix; drawnRoundingGap is how far the applet's integer-divided, rasterised point sits from the exact curve. The focal claim is about the exact curve, not that rounding.";
const ANGLE_NOTE =
  "The tangent at P makes equal angles with the incoming ray from the focus and the outgoing reflected ray. incidenceDeg and reflectionDeg are measured by the core's cosine-rule angle routine using the exact curve and the tangent direction (1, -t/(2A)); differenceDeg is their gap. The tangent also cuts the axis at (225+t/2, 300), the target of one of the core's angle arcs; at t=0 that point is P itself, so the arcs are hidden even though the two angles are still equal right angles.";
const RAY_NOTE =
  "Because reflecting the focus in the tangent gives the directrix foot directly beneath P, the ray from the focus bounces off the mirror and leaves parallel to the axis. outgoingDirection is the vector from that reflected image to P: its x-component is zero (up to floating-point rounding) for every slider setting, so parallelToAxis is true. The core's drawn outgoing point is the half-turn of the foot about P.";

/** The slider t: a finite number, rounded and clamped by the core as the applet does. */
function sliderT(C: Core, args: Json, fallback: number): number {
  const v = args.t;
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "t" must be a finite number, got ${JSON.stringify(v)}`);
  const t = C.clampT(n);
  if (t === null) throw new Error(`argument "t" must be a finite number, got ${JSON.stringify(v)}`);
  return t;
}

/** A real core state; omitted flags keep the applet's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a JSON object");
  const s = C.start({
    t: sliderT(C, args, C.T_START),
    showAxes: args.showAxes === true,
    showTangent: args.showTangent === true,
  });
  s.moves = args.moves === undefined || args.moves === null ? 0 : Math.trunc(Number(args.moves));
  s.explored = args.explored === true;
  return s;
}

/** The two tangent angles on the exact curve, through the core's own routine. */
function angles(C: Core, t: number) {
  const p = C.pointReal(t);
  const foot = C.foot(t);
  const focus = C.FOCUS;
  // The tangent's direction has slope -t/(2A) in the board's y-down coordinates.
  const tangentSlope = -t / (2 * C.A);
  // computeAngle(a,b,c) is the angle at a between a->b and a->c, so aim each
  // ray away from P in its direction of travel.
  const incoming = { x: 2 * p.x - focus.x, y: 2 * p.y - focus.y };
  const outgoing = { x: 2 * p.x - foot.x, y: 2 * p.y - foot.y };
  const alongTangent = { x: p.x + 1, y: p.y + tangentSlope };
  const inc = C.computeAngle(p, incoming, alongTangent);
  const out = C.computeAngle(p, outgoing, alongTangent);
  return {
    tangentSlope,
    incidenceDeg: (inc * 180) / Math.PI,
    reflectionDeg: (out * 180) / Math.PI,
    differenceDeg: (Math.abs(inc - out) * 180) / Math.PI,
    equal: Math.abs(inc - out) < TOL,
  };
}

/** Everything the three actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const f = C.focalCheck(s.t);
  const a = angles(C, s.t);
  const exact = f.point;
  const drawnGap = Math.hypot(g.P.x - exact.x, g.P.y - exact.y);
  const reflectionGap = Math.hypot(f.reflection.x - g.foot.x, f.reflection.y - g.foot.y);
  // The reflected focus sits below P, so the ray travels from it up through P.
  const outX = exact.x - f.reflection.x;
  const outY = exact.y - f.reflection.y;
  return {
    slider: { t: s.t, min: C.T_MIN, max: C.T_MAX, focalLength: C.A },
    fixedGeometry: {
      focus: pt(C.FOCUS),
      vertex: pt(g.vertex),
      axisX: r6(g.axisX),
      directrixY: r6(g.directrixY),
    },
    pointOnExactCurve: pt(exact),
    drawnP: pt(g.P),
    drawnRoundingGap: r6(drawnGap),
    tangent: { from: pt(g.P), through: pt(g.PT), slope: r6(a.tangentSlope) },
    tangentAxisCrossing: pt(g.axisCross),
    focal: {
      toFocus: r6(f.toFocus),
      toDirectrix: r6(f.toDirectrix),
      focalError: sig(f.focalError),
      equalDistances: f.focalError < TOL,
      reflectionOfFocus: pt(f.reflection),
      directrixFoot: pt(g.foot),
      reflectionIsFoot: reflectionGap < TOL,
    },
    angles: {
      incidenceDeg: r6(a.incidenceDeg),
      reflectionDeg: r6(a.reflectionDeg),
      differenceDeg: sig(a.differenceDeg),
      equal: a.equal,
      drawnAngleDeg: g.angleDeg,
      arcCount: g.arcs.length,
    },
    reflectedRay: {
      outgoingDirection: { x: sig(outX), y: r6(outY) },
      drawnOutgoingPoint: pt(g.outgoing),
      parallelToAxis: Math.abs(outX) < TOL,
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const FOCAL_ARGS = '{"t": 120}';
const ANGLE_ARGS = '{"t": 122}';
const RAY_ARGS = '{"t": -140}';

export function actions(): GameActions {
  return {
    focal_definition: {
      describe:
        "For a slider setting t (an integer from -250 to 260, default 120) on a parabola with focal length A = 50, vertex (225, 300), focus (225, 250) and directrix y = 350, measure from the exact point P the distance to the focus and down to the directrix: they agree, which is the focal definition. The core also reflects the focus in the tangent at P, landing that image straight below P on the directrix, and reports how far the applet's rounded, drawn point sits from the exact curve.",
      args: FOCAL_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args)), note: FOCAL_NOTE };
      },
    },

    tangent_angle_equality: {
      describe:
        "At the same slider setting, use the core's cosine-rule angle routine to measure the angle the tangent makes with the incoming ray from the focus and with the outgoing reflected ray; on the exact curve the two agree, which is why the tangent splits the angle. The drawing's own angle and its three arcs are reported too; at t = 0 the tangent meets the axis at P, so those arcs are hidden even though the two angles are still equal right angles.",
      args: ANGLE_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args)), note: ANGLE_NOTE };
      },
    },

    reflected_ray_parallel: {
      describe:
        "For any slider setting, reflecting the focus in the tangent gives the directrix foot directly beneath P, so a ray from the focus bounces off the mirror and leaves parallel to the axis. The core reports the outgoing direction from that image to P (its horizontal component is zero up to rounding), the outgoing point it draws, and the reflected-foot check.",
      args: RAY_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args)), note: RAY_NOTE };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parabola Mirror state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Parabola Mirror position must be a JSON object");
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    t: s.t,
    showAxes: s.showAxes,
    showTangent: s.showTangent,
    moves: s.moves,
    explored: s.explored,
    // The core's fresh reading of the same picture.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the slider t, the two checkbox flags, the move count and the explored flag; the core rebuilds the point, tangent, focus and directrix from that integer t. "
        + `${FOCAL_NOTE} ${ANGLE_NOTE} ${RAY_NOTE}`,
    },
  };
}

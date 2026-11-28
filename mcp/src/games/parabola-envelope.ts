/*
 * run_game_logic actions and saved-position reader for Parabola Envelope.
 *
 * The real core is parabola-envelope/parabola-envelope-core.js, copied into
 * src/generated/cores/ at build time. It holds the applet's geometry in plain
 * board units (400 x 300, y downward): the given line is at y = h − A − Dh,
 * the focus F is A units above it and the directrix A units below it. For each
 * equally spaced foot T on the given line the applet draws the line through T
 * perpendicular to FT; those lines touch the parabola y = axisY − u²/(4A)
 * once each, at u = 2t. Every number below is measured with that core; only
 * the numbers we print are rounded. See _shared.ts for the module shape.
 * This is a demo, so there is no win or loss.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Bounds = { x: number; y: number; width: number; height: number };
type State = {
  w: number; h: number; A: number; Dh: number; N: number;
  focal: boolean; t: number; moves: number; explored: boolean;
};
type Tangent = { foot: Pt; end: Pt; touch: Pt };
type FocalSegment = { a: Pt; b: Pt };
type Compute = {
  w: number; h: number; axisY: number; focus: Pt; directrixY: number; apex: Pt;
  step: number; tangents: Tangent[]; focalSegments: FocalSegment[];
  current: Tangent; currentFocal: FocalSegment;
};
interface Core {
  WIDTH: number; HEIGHT: number;
  A_START: number; DH_START: number; N_START: number;
  N_MIN: number; N_MAX: number; A_MIN: number; A_MAX: number;
  T_MIN: number; T_MAX: number;
  distance(p: Pt, q: Pt): number;
  axisY(s: State): number;
  focus(s: State): Pt;
  directrixY(s: State): number;
  step(s: State): number;
  offsets(s: State): number[];
  tangent(s: State, offset: number): Tangent;
  parabolaPoint(s: State, u: number): Pt;
  clipLine(p: Pt, q: Pt, bounds?: Bounds): Pt[];
  compute(s: State): Compute;
  start(options?: Partial<State>): State;
  result(s: State): string | null;
}

const core = (): Core =>
  cores["parabola-envelope"].ParabolaEnvelopeCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null => (Number.isFinite(v) ? Number(v.toFixed(6)) : null);
const sig = (v: number | null): number | null =>
  v !== null && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Number(p.x.toFixed(6)), y: Number(p.y.toFixed(6)) }
    : null;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const norm = (p: Pt): number => Math.hypot(p.x, p.y);
const unit = (p: Pt): Pt | null =>
  norm(p) > 0 ? { x: p.x / norm(p), y: p.y / norm(p) } : null;

/** Reflect p in the infinite line through a and b (the applet's paper fold). */
function reflect(p: Pt, a: Pt, b: Pt): Pt {
  const d = sub(b, a);
  const n = { x: -d.y, y: d.x };
  const k = (2 * dot(n, sub(p, a))) / dot(n, n);
  return { x: p.x - k * n.x, y: p.y - k * n.y };
}

const TOLERANCE = 1e-8;

const ENVELOPE_NOTE =
  "In coordinates with the origin at the point of the given line below F and y upward, a foot is T = (t, 0), F = (0, A) and the line through T perpendicular to FT is y = (t/A)(x − t). Setting its derivative in t to zero gives t = x/2 and y = x²/(4A): the drawn parabola is the envelope of those lines, and each touches it once at u = 2t. The core reports the perpendicularity of FT to each drawn line, the double root of the line/curve intersection, the foot of the perpendicular from F (the pedal claim), and the touch point against its own parabolaPoint. The applet rounds the feet and the line clipping to whole pixels; the geometry is measured on those drawn points.";
const CONTROLS_NOTE =
  "The applet passes new Scrollbar(0, 5, 10, 1, 41), with its minimum and maximum in the wrong order; the port uses the intended N = 1..10 with the opening value 5. The core clamps A to 16..200, N to whole numbers in 1..10 and t to −180..180, and its clipLine copies DoubLine.Draw's three branches and Math.round calls.";
const FOCAL_NOTE =
  "With A' the point of the directrix under the touch point P, the triangle FPA' is isosceles: A' is the mirror of F in the tangent, the given line through T is the perpendicular bisector of FA', so T is the midpoint of FA', and the tangent bisects the angle at P. The focus/directrix definition also gives PF equal to P's distance from the directrix. All of these are measured from the core's own focus, touch and tangent points, in board units.";
const FOLD_NOTE =
  "Folding F across a drawn tangent lands on the directrix point under the touch point, which is why the creases envelope the drawn parabola. The cut-the-knot page's last paragraph says only that F falls onto 'a point and a line'; read literally as the given line, those folds instead envelope y = x²/(2A) + A/2 in upward coordinates — a parabola whose apex is A/2 above the given line, halfway between F and that line, not the curve on screen. This report measures both envelopes and records the difference.";
const CLIP_NOTE =
  "DoubLine.Draw clips an infinite line to the canvas: if |dx| < 0.1 it draws a vertical full-height line at round(p.x); otherwise slope 0.9... (|m| < 1) clips at the left and right edges, and a steeper slope at the top and bottom, rounding the crossing coordinate. clipLine's default bounds are the applet's 400 x 300 board even when the state's w and h differ.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v) && v.length === 2) {
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isObj(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boundsArg(args: Json, key: string, fallback: Bounds): Bounds {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  if (!isObj(v)) throw new Error(`argument "${key}" must be { x, y, width, height }`);
  const b: Bounds = {
    x: numArg(v, "x", fallback.x),
    y: numArg(v, "y", fallback.y),
    width: numArg(v, "width", fallback.width),
    height: numArg(v, "height", fallback.height),
  };
  if (b.width <= 0 || b.height <= 0) {
    throw new Error(`argument "${key}" needs positive width and height`);
  }
  return b;
}

/** A real core state; omitted fields keep the applet's opening values. */
function readState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object of optional picture fields");
  const home = C.start();
  const w = numArg(args, "w", home.w);
  const h = numArg(args, "h", home.h);
  if (w <= 0 || h <= 0) throw new Error('arguments "w" and "h" must be positive');
  const n = numArg(args, "N", home.N);
  if (!Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw new Error(`argument "N" must be a whole number from ${C.N_MIN} to ${C.N_MAX}`);
  }
  const moves = numArg(args, "moves", 0);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error('argument "moves" must be a nonnegative whole number');
  }
  const s = C.start({
    w, h,
    A: numArg(args, "A", home.A),
    Dh: numArg(args, "Dh", home.Dh),
    N: n,
    t: numArg(args, "t", home.t),
    focal: boolArg(args, "focal", home.focal),
  });
  s.moves = moves;
  s.explored = boolArg(args, "explored", home.explored);
  return s;
}

/** Every geometric residual of one drawn tangent, from the core's points. */
function tangentCheck(C: Core, s: State, offset: number, line: Tangent) {
  const F = C.focus(s);
  const d = sub(line.end, line.foot);
  const ft = sub(line.foot, F);
  const denom = norm(ft) * norm(d);
  const slope = (line.end.y - line.foot.y) / (line.end.x - line.foot.x);
  const lineY = line.foot.y + slope * (line.touch.x - line.foot.x);
  const idealTouch = C.parabolaPoint(s, 2 * offset);
  const k = dot(sub(F, line.foot), d) / dot(d, d);
  const pedalFoot = { x: line.foot.x + k * d.x, y: line.foot.y + k * d.y };
  // Substituting y = axisY − u²/(4A) into the line gives u² − 4tu + 4t² = 0.
  const discriminant = (-4 * offset) * (-4 * offset) - 4 * 4 * offset * offset;
  return {
    offset: r6(offset),
    foot: pt(line.foot),
    end: pt(line.end),
    touch: pt(line.touch),
    slope: r6(slope),
    perpendicularError: sig(denom > 0 ? Math.abs(dot(ft, d)) / denom : null),
    touchOnLineError: sig(Math.abs(lineY - line.touch.y)),
    touchVsParabolaError: sig(C.distance(line.touch, idealTouch)),
    pedalError: sig(C.distance(pedalFoot, line.foot)),
    doubleRootDiscriminant: r6(discriminant),
  };
}

/** The whole picture at one position, as the core draws it. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const offs = C.offsets(s);
  const tangents = g.tangents.map((line, i) => tangentCheck(C, s, offs[i], line));
  const current = tangentCheck(C, s, s.t, g.current);
  const worst = (key: "perpendicularError" | "touchOnLineError" | "touchVsParabolaError" | "pedalError") => {
    const vals = [...tangents, current]
      .map((t) => t[key])
      .filter((v): v is number => v !== null);
    return sig(vals.length ? Math.max(...vals) : null);
  };
  return {
    picture: {
      board: { w: g.w, h: g.h },
      givenLineY: r6(g.axisY),
      focus: pt(g.focus),
      directrixY: r6(g.directrixY),
      apex: pt(g.apex),
      step: r6(g.step),
      offsets: offs.map((o) => r6(o)),
      tangentCount: g.tangents.length,
      focalSegmentCount: g.focalSegments.length,
      currentFocal: { from: pt(g.currentFocal.a), to: pt(g.currentFocal.b) },
    },
    tangents,
    current,
    worst: {
      perpendicularError: worst("perpendicularError"),
      touchOnLineError: worst("touchOnLineError"),
      touchVsParabolaError: worst("touchVsParabolaError"),
      pedalError: worst("pedalError"),
    },
    allTouchOnce: [...tangents, current].every(
      (t) => t.perpendicularError !== null && t.perpendicularError < TOLERANCE
        && t.touchOnLineError !== null && t.touchOnLineError < TOLERANCE
        && t.touchVsParabolaError !== null && t.touchVsParabolaError < TOLERANCE
        && t.doubleRootDiscriminant === 0,
    ),
    result: C.result(s),
  };
}

/** The saved numbers, echoed before the core's fresh reading of them. */
function savedFields(s: State) {
  return {
    w: s.w, h: s.h, A: s.A, Dh: s.Dh, N: s.N, focal: s.focal,
    t: s.t, moves: s.moves, explored: s.explored,
  };
}

const SAVED_ARGS =
  '{"w":400,"h":300,"A":50,"Dh":-10,"N":5,"focal":false,"t":54,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    tangent_envelope: {
      describe:
        "Optional picture fields w, h, A, Dh, N (1..10), focal and t (−180..180); the example is the position saved by the page. The core draws the equally spaced feet T = round(k·w/(3N)) and the lines through them perpendicular to FT, then measures each line's touch point against its own parabolaPoint and the double root of the line/curve intersection. It also checks that the foot of the perpendicular from F is T (the pedal claim). A, N and t are clamped exactly as the core clamps them; the report gives every tangent and the worst residual.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          focus: "tangents and envelope",
          ...savedFields(s),
          ...reading(C, s),
          note: `${ENVELOPE_NOTE} ${CONTROLS_NOTE}`,
        };
      },
    },

    focal_property: {
      describe:
        "With the same optional picture fields, measure the highlighted tangent through the foot T. For its touch point P the core's focus and directrix give PF, the distance to the directrix, the midpoint of F and the directrix point A' under P, the reflection of F in the tangent, and the bisector of the angle at P; the report gives each residual in board units. At t = 0 the two unit vectors from P to F and A' cancel, so the angle-bisector residual is reported as null while the other claims still hold.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const F = g.focus;
        const T = g.current.foot;
        const P = g.current.touch;
        const Aprime = { x: P.x, y: g.directrixY };
        const focusDistance = C.distance(P, F);
        const directrixDistance = g.directrixY - P.y;
        const midpoint = { x: (F.x + Aprime.x) / 2, y: (F.y + Aprime.y) / 2 };
        const foldImage = reflect(F, T, g.current.end);
        const toF = unit(sub(F, P));
        const toAprime = unit(sub(Aprime, P));
        const along = unit(sub(g.current.end, T));
        let bisectorResidual: number | null = null;
        if (toF && toAprime && along) {
          const sum = unit({ x: toF.x + toAprime.x, y: toF.y + toAprime.y });
          if (sum) bisectorResidual = sig(1 - Math.abs(dot(along, sum)));
        }
        const focalError = Math.abs(focusDistance - directrixDistance);
        const midpointError = C.distance(midpoint, T);
        const foldError = C.distance(foldImage, Aprime);
        return {
          topic: "focal property",
          ...savedFields(s),
          givenLineY: r6(g.axisY),
          focus: pt(F),
          directrixY: r6(g.directrixY),
          current: {
            foot: pt(T), touch: pt(P), end: pt(g.current.end),
            directrixPoint: pt(Aprime),
          },
          focusDistance: r6(focusDistance),
          directrixDistance: r6(directrixDistance),
          focalDefinitionError: sig(focalError),
          midpoint: pt(midpoint),
          midpointError: sig(midpointError),
          foldImage: pt(foldImage),
          foldError: sig(foldError),
          bisectorResidual,
          claims: {
            equalDistances: focalError < TOLERANCE,
            TIsMidpoint: midpointError < TOLERANCE,
            foldLandsOnDirectrix: foldError < TOLERANCE,
            tangentBisectsAngle: bisectorResidual === null ? null : bisectorResidual < TOLERANCE,
          },
          note: FOCAL_NOTE,
        };
      },
    },

    paperfolding_wording: {
      describe:
        "Measure the page's paperfolding sentence at the same optional picture position. The core gives the drawn parabola's apex and focus; the report compares that apex with the one from folding F onto the given line (A/2 above it), checks the focus/line definition at a probe point, and reflects F in the highlighted tangent to see where that real crease lands. It also prints both curve heights at the same horizontal offset, so the loose wording on the cut-the-knot page can be seen to give a different parabola.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const foldApexY = g.axisY - s.A / 2;
        const u = Math.abs(s.t) > 0 ? 2 * Math.abs(s.t) : s.A;
        const drawnPoint = C.parabolaPoint(s, u);
        const foldPoint = {
          x: drawnPoint.x,
          y: g.axisY - s.A / 2 - (u * u) / (2 * s.A),
        };
        const probe = { x: g.focus.x, y: foldApexY };
        const probeFocusDistance = C.distance(probe, g.focus);
        const probeLineDistance = Math.abs(probe.y - g.axisY);
        const foldImage = reflect(g.focus, g.current.foot, g.current.end);
        const foldTarget = { x: g.current.foot.x + s.t, y: g.directrixY };
        const foldError = C.distance(foldImage, foldTarget);
        const probeError = Math.abs(probeFocusDistance - probeLineDistance);
        return {
          focus: "paperfolding wording",
          ...savedFields(s),
          givenLineY: r6(g.axisY),
          drawn: {
            apex: pt(g.apex), focus: pt(g.focus), directrixY: r6(g.directrixY),
            apexIsMidwayBetweenFocusAndDirectrix:
              Math.abs(g.apex.y - (g.focus.y + g.directrixY) / 2) < TOLERANCE,
          },
          foldToGivenLine: {
            apex: pt(probe),
            focusDistance: r6(probeFocusDistance),
            distanceToGivenLine: r6(probeLineDistance),
            focusLineDefinitionError: sig(probeError),
            satisfiesFocusLineDefinition: probeError < TOLERANCE,
            differentApex: Math.abs(foldApexY - g.apex.y) > TOLERANCE,
          },
          heightsAtSameOffset: {
            u: r6(u),
            drawnParabola: pt(drawnPoint),
            foldToGivenLine: pt(foldPoint),
            gap: r6(drawnPoint.y - foldPoint.y),
          },
          realCrease: {
            imageOfFocus: pt(foldImage),
            targetOnDirectrix: pt(foldTarget),
            error: sig(foldError),
            foldsFocusToDirectrix: foldError < TOLERANCE,
          },
          note: FOLD_NOTE,
        };
      },
    },

    clip_details: {
      describe:
        "Optional line endpoints p and q ({x,y} or [x,y]) and bounds {x,y,width,height}, defaulting to the highlighted tangent and the applet's 400 x 300 board. The core clips that line by DoubLine.Draw's three branches, rounding to whole pixels, and the report names the branch and prints both clipped endpoints together with the core's clipped highlighted tangent. It also lists, for every allowed N, how many equally spaced feet DrawLines makes and their step w/(3N).",
      args: '{"p":[150,260],"q":[100,314],"bounds":{"x":0,"y":0,"width":400,"height":300}}',
      run: (args) => {
        const C = core();
        if (!isObj(args)) throw new Error("arguments must be an object with optional p, q and bounds");
        const s = readState(C, args);
        const g = C.compute(s);
        const p = pointArg(args, "p", g.current.foot);
        const q = pointArg(args, "q", g.current.end);
        const b = boundsArg(args, "bounds", { x: 0, y: 0, width: C.WIDTH, height: C.HEIGHT });
        const dx = Math.abs(p.x - q.x);
        const slope = dx > 0 ? (q.y - p.y) / (q.x - p.x) : null;
        const branch = dx < 0.1
          ? "vertical"
          : slope !== null && Math.abs(slope) < 1 ? "shallow: left and right edges" : "steep: top and bottom edges";
        const clipped = C.clipLine(p, q, b);
        const byN = Array.from({ length: C.N_MAX - C.N_MIN + 1 }, (_, i) => {
          const n = C.N_MIN + i;
          const offs = C.offsets(C.start({ N: n }));
          return {
            N: n,
            feet: offs.length,
            step: r6(C.step(C.start({ N: n }))),
            firstOffset: r6(offs[0]),
            lastOffset: r6(offs[offs.length - 1]),
          };
        });
        return {
          focus: "line clipping",
          ...savedFields(s),
          input: { p: pt(p), q: pt(q), bounds: b, branch },
          clipped: clipped.map((v) => pt(v)),
          clippedHighlightedTangent: C.clipLine(g.current.foot, g.current.end).map((v) => pt(v)),
          offsetsByN: byN,
          note: `${CLIP_NOTE} ${CONTROLS_NOTE}`,
        };
      },
    },
  };
}

/** Echo Track's saved fields, then re-measure the same picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parabola Envelope state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    ...savedFields(s),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saved the board size w and h, the focus distance A, the offset Dh that locates the given line, the number of feet N, the show-focal-lines flag, the highlighted foot t and the move/explored counters; the core rebuilds the focus, given line, directrix, tangents and touch points from those fields and measures the envelope, pedal and tangency residuals. "
        + `${ENVELOPE_NOTE} ${FOCAL_NOTE}`,
    },
  };
}

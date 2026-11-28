/*
 * run_game_logic actions and saved-position reader for Poncelet 3H.
 *
 * The real core is poncelet-3h/poncelet-3h-core.js, copied into
 * src/generated/cores/ at build time. It follows the applet's numbers: a
 * 500 x 450 board with O = (250, 225) and R = floor(min(500, 450) / 3) = 150,
 * a slider d in 0..142, and an inner circle I = (250 + d, 225) whose radius
 * r = (R^2 - d^2)/(2R), equivalently 1/(R-d) + 1/(R+d) = 1/r (Euler's formula
 * for two circles in Poncelet's porism). From a point A on O the two tangents
 * to I meet O again at B and C; the three touch points K, L, M of the intouch
 * triangle stay on I, and its centroid G, orthocenter H = 3G - 2I and the
 * nine-point centre halfway between I and H do not move as A slides. At
 * d = 0 the circles are concentric and G = H = I, so there is no Euler line.
 * Every number printed below is measured by that core, including its
 * independent tangent and intersection readings in residuals(); only the
 * printing is rounded. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = {
  A: Pt;
  d: number;
  names: boolean;
  altitudes: boolean;
  medians: boolean;
  moves: number;
  explored: boolean;
};
type Geometry = {
  outer: Circle; inner: Circle; I: Pt; r: number; d: number;
  A: Pt; B: Pt; C: Pt; K: Pt; L: Pt; M: Pt;
  Hk: Pt; Hl: Pt; Hm: Pt; altitudes: Pt[];
  H: Pt; G: Pt; Mk: Pt; Ml: Pt; Mm: Pt; midpoints: Pt[];
  ninePoint: Pt; tangents: Pt[]; ok: boolean;
};
type Residuals = {
  B: Pt; C: Pt; tangentPoints: Pt[]; scale: number;
  circumError: number; tangencyError: number; sideError: number;
  onCircleError: number; altitudeSpread: number;
  eulerError: number; nineError: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; CX: number; CY: number; R: number;
  D_MIN: number; D_MAX: number; D_START: number; DEFAULT_ANGLE: number;
  FLAGS: string[];
  clampD(d: number): number;
  innerRadius(d: number): number;
  start(options?: Json): State;
  compute(s: State): Geometry;
  residuals(s: State): Residuals;
  dist(p: Pt, q: Pt): number;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  describe(s: State): string;
};

const core = (): Core => cores["poncelet-3h"].Poncelet3HCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6 }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const TOL = 1e-8;
const PIXEL_TOL = 1e-6;

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point as { x, y } or [x, y] in the board's pixel coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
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

function flagArg(args: Json, key: string): boolean {
  const v = args[key];
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a JSON object");
  const d = numArg(args, "d", C.D_START);
  const flags = {
    names: flagArg(args, "names"),
    altitudes: flagArg(args, "altitudes"),
    medians: flagArg(args, "medians"),
  };
  let s: State;
  if (args.A === undefined || args.A === null) {
    s = C.start({ angle: numArg(args, "angle", C.DEFAULT_ANGLE), d, ...flags });
  } else {
    const A = pointArg(args, "A");
    s = C.start({ Ax: A.x, Ay: A.y, d, ...flags });
  }
  s.moves = Math.max(0, Math.trunc(numArg(args, "moves", 0)));
  s.explored = args.explored === true;
  return s;
}

/** The angles to sample: an explicit list, or 32 equally spaced positions. */
function anglesFor(C: Core, s: State, args: Json): number[] {
  const v = args.angles;
  if (v === undefined || v === null) {
    const count = 32;
    const base = args.A === undefined || args.A === null
      ? 0 : Math.atan2(s.A.y - C.CY, s.A.x - C.CX);
    return Array.from({ length: count }, (_, i) => base + (2 * Math.PI * i) / count);
  }
  if (!Array.isArray(v) || v.length < 1 || v.length > 64) {
    throw new Error('argument "angles" must be an array of 1 to 64 finite numbers');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`angles[${i}] must be a finite number`);
    return n;
  });
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const q = C.residuals(s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, outerRadius: r6(g.outer.r), outerCentre: pt(g.outer) },
    d: { requested: r6(s.d), used: C.clampD(s.d), sliderMin: C.D_MIN, sliderMax: C.D_MAX },
    inner: { radius: r6(g.r), centre: pt(g.I) },
    vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    intouch: { K: pt(g.K), L: pt(g.L), M: pt(g.M) },
    altitudeCrossings: g.altitudes.map(pt),
    altitudeFeet: { fromK: pt(g.Hk), fromL: pt(g.Hl), fromM: pt(g.Hm) },
    centres: {
      I: pt(g.I), G: pt(g.G), H: pt(g.H), ninePoint: pt(g.ninePoint),
      sideMidpoints: g.midpoints.map(pt),
    },
    errors: {
      circumcircle: sig(q.circumError),
      tangency: sig(q.tangencyError),
      sides: sig(q.sideError),
      onCircle: sig(q.onCircleError),
      altitudeSpread: sig(q.altitudeSpread),
      eulerLine: sig(q.eulerError),
      ninePointCentre: sig(q.nineError),
    },
    constructionOk: g.ok,
    result: C.result(s),
    status: C.describe(s),
  };
}

const CIRCLE_NOTE =
  "Euler's formula for two circles in Poncelet's porism: r = (R^2 - d^2)/(2R) is the same as 1/(R-d) + 1/(R+d) = 1/r. R = 150 comes from the applet's floor(min(500, 450)/3); d is the slider's integer value in 0..142 and the core truncates and clamps anything outside it before computing r.";
const CONTINUUM_NOTE =
  "Poncelet's porism here: for any A on the outer circle the two tangents to I meet the outer circle again at B and C, so ABC is inscribed in O and each of its three sides touches I. Errors are the core's own independent measurements, divided by the board's scale of R pixels; sideError checks the three drawn sides against I and onCircleError checks A, B and C against O.";
const CENTRES_NOTE =
  "The intouch triangle KLM has circumcentre I because its corners lie on I. Its centroid is G = (K+L+M)/3 and its orthocenter is H, and the core's residuals check H = 3G - 2I: the line through I, G and H is fixed for a fixed pair of circles. The nine-point centre is the midpoint of I and H, and the core's three side midpoints and three altitude feet all lie at distance r/2 from it. At d = 0 the circles are concentric, KLM is equilateral and G = H = I, so there is no single Euler line; a few nearly symmetric positions also leave H undefined because the applet declares lines parallel below one pixel.";
const DRAG_NOTE =
  "The page's draggable A is CTKMoveableDoub.UpdateLocation: the pointer is projected back onto O(R), so the saved A is always on the big circle. A drag counts as one move and marks the exploration done; the slider and checkboxes are moves too, but only the slider changes the two circles. The centres stay fixed while A slides because they depend on d, not on A.";

export function actions(): GameActions {
  return {
    circle_relation: {
      describe:
        "Check Euler's circle relation for one slider distance d (0 to 142, outside values are clamped): the core sets the inner radius to r = (R^2 - d^2)/(2R) with R = 150, and the action verifies the equivalent page identity 1/(R-d) + 1/(R+d) = 1/r together with the same identity at every slider position. Bad non-numeric arguments are rejected; nothing here depends on where A sits.",
      args: '{"d":40}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be a JSON object");
        const requested = numArg(args, "d", C.D_START);
        const d = C.clampD(requested);
        const R = C.R;
        const r = C.innerRadius(d);
        const left = 1 / (R - d) + 1 / (R + d);
        const right = 1 / r;
        let maxError = 0;
        let failures = 0;
        for (let v = C.D_MIN; v <= C.D_MAX; v++) {
          const err = Math.abs(1 / (R - v) + 1 / (R + v) - 1 / C.innerRadius(v));
          if (!Number.isFinite(err) || err > 1e-12) failures++;
          if (Number.isFinite(err)) maxError = Math.max(maxError, err);
        }
        const formula = (R * R - d * d) / (2 * R);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT, outerRadius: R, outerCentre: pt({ x: C.CX, y: C.CY }) },
          distance: {
            requested: r6(requested), used: d,
            clamped: d !== requested, min: C.D_MIN, max: C.D_MAX,
            innerCentre: pt({ x: C.CX + d, y: C.CY }),
          },
          innerRadius: r6(r),
          identity: {
            "1/(R-d) + 1/(R+d)": sig(left),
            "1/r": sig(right),
            difference: sig(Math.abs(left - right)),
            holds: Math.abs(left - right) < 1e-12,
          },
          incircleFormula: {
            "(R²-d²)/(2R)": r6(formula),
            matchesCore: Math.abs(formula - r) < 1e-12,
          },
          everySliderPosition: {
            checked: C.D_MAX - C.D_MIN + 1,
            maxIdentityError: sig(maxError),
            failures,
          },
          note: CIRCLE_NOTE,
        };
      },
    },

    porism_continuum: {
      describe:
        "At a slider distance d, build the triangle ABC from each sampled position of A on the big circle (an optional array of 1 to 64 angles, otherwise 32 equally spaced ones) and measure with the real core whether B and C return to O and all three sides just touch the inner circle I. The sample lists B, C and the three touch points K, L, M, plus the core's scaled errors; a non-finite d, angle or point is rejected.",
      args: '{"d":40,"angles":[0,0.7853981633974483,1.5,3,4.5]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const angles = anglesFor(C, s, args);
        const rows = angles.map((angle) => {
          const t = C.start({ angle, d: s.d });
          const g = C.compute(t);
          const q = C.residuals(t);
          return {
            angle: r6(angle),
            A: pt(g.A), B: pt(g.B), C: pt(g.C),
            tangencyPoints: q.tangentPoints.map(pt),
            exactB: pt(q.B), exactC: pt(q.C),
            errors: {
              sides: sig(q.sideError), onCircle: sig(q.onCircleError),
              tangency: sig(q.tangencyError), circumcircle: sig(q.circumError),
            },
            constructionOk: g.ok,
          };
        });
        const worst = (key: "sideError" | "onCircleError" | "tangencyError" | "circumError") =>
          Math.max(...angles.map((angle) => {
            const q = C.residuals(C.start({ angle, d: s.d }));
            return q[key];
          }));
        const maxSide = worst("sideError");
        const maxOnCircle = worst("onCircleError");
        const maxTangency = worst("tangencyError");
        return {
          distance: s.d,
          innerRadius: r6(C.innerRadius(s.d)),
          innerCentre: pt({ x: C.CX + s.d, y: C.CY }),
          trianglesBuilt: rows.length,
          samples: rows.slice(0, 8),
          maxima: {
            sideError: sig(maxSide), onCircleError: sig(maxOnCircle), tangencyError: sig(maxTangency),
          },
          everySideTouchesInnerCircle: Number.isFinite(maxSide) && maxSide < TOL,
          everyVertexOnOuterCircle: Number.isFinite(maxOnCircle) && maxOnCircle < TOL,
          everyTouchPointOnInnerCircle: Number.isFinite(maxTangency) && maxTangency < TOL,
          scale: r6(C.R),
          note: CONTINUUM_NOTE,
        };
      },
    },

    fixed_intouch_centres: {
      describe:
        "For one slider distance d, slide A around the big circle through the same sampled angles and report the intouch triangle's centroid G, orthocenter H and nine-point centre, all measured by the core. It checks that they do not drift, that H = 3G - 2I on a fixed Euler line, and that the six side midpoints and altitude feet lie on the nine-point circle of radius r/2; at d = 0 it says plainly that G = H = I and no Euler line is determined.",
      args: '{"d":40,"angles":[0,0.7853981633974483,1.5,3,4.5]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const angles = anglesFor(C, s, args);
        const rows = angles.map((angle) => {
          const g = C.compute(C.start({ angle, d: s.d }));
          const q = C.residuals(C.start({ angle, d: s.d }));
          const nineR = [g.Mk, g.Ml, g.Mm, g.Hk, g.Hl, g.Hm].map((p) => C.dist(p, g.ninePoint));
          return {
            angle: r6(angle),
            G: pt(g.G), H: pt(g.H), ninePoint: pt(g.ninePoint),
            eulerError: sig(q.eulerError), nineError: sig(q.nineError),
            altitudeSpread: sig(q.altitudeSpread),
            radiiFromNinePoint: nineR.map(r6),
            raw: { G: g.G, H: g.H, ninePoint: g.ninePoint, nineR, eulerError: q.eulerError },
          };
        });
        const first = rows[0];
        const drift = (key: "G" | "H" | "ninePoint") =>
          Math.max(...rows.map((row) => C.dist(row.raw[key], first.raw[key])));
        const maxG = drift("G");
        const maxH = drift("H");
        const maxN = drift("ninePoint");
        const r = C.innerRadius(s.d);
        const radiusError = Math.max(...rows.flatMap((row) => row.raw.nineR.map((v) => Math.abs(v - r / 2))));
        const maxEulerError = Math.max(...rows.map((row) => row.raw.eulerError));
        const concentric = s.d === 0;
        const g0 = C.compute(C.start({ angle: angles[0], d: s.d }));
        return {
          distance: s.d,
          innerRadius: r6(r),
          centres: { I: pt(g0.I), G: first.G, H: first.H, ninePoint: first.ninePoint },
          eulerLine: {
            identity: "H = 3G - 2I",
            holds: maxEulerError < PIXEL_TOL,
            maxError: sig(maxEulerError),
            uniqueLine: !concentric,
            note: concentric
              ? "At d = 0 the circles are concentric, KLM is equilateral and G = H = I, so no single Euler line is determined (the page's claim needs this correction)."
              : "For d > 0 the line through the fixed points I, G and H does not move as A slides.",
          },
          ninePointCircle: {
            radius: r6(r / 2),
            radiiFromSixPoints: first.radiiFromNinePoint,
            maxRadiusError: sig(radiusError),
            allSixOnCircle: Number.isFinite(radiusError) && radiusError < PIXEL_TOL,
          },
          driftAcrossAngles: { G: sig(maxG), H: sig(maxH), ninePoint: sig(maxN) },
          centresStayFixed: Math.max(maxG, maxH, maxN) < PIXEL_TOL,
          sampled: rows.slice(0, 8).map(({ raw, ...row }) => row),
          note: CENTRES_NOTE,
        };
      },
    },

    drag_a: {
      describe:
        "Drag A to a pointer position on the 500 x 450 board (and optionally set the slider with sliderD and tick one of names, altitudes or medians), using the real core's move routine. The pointer is projected back onto the outer circle; the action reports the projected A, the rebuilt triangle's centres, the new r and d, the move count and the core's status line, and it rejects a non-finite pointer, flag or slider value.",
      args: '{"d":40,"angle":0.7853981633974483,"to":[400,100],"sliderD":70,"toggle":"names"}',
      run: (args) => {
        const C = core();
        const before = readState(C, args);
        const to = pointArg(args, "to", { x: C.CX + C.R, y: C.CY });
        const dragged = C.move(before, { type: "point", name: "A", point: to });
        if (!dragged) throw new Error("the core cannot project that pointer onto the outer circle");
        let s = dragged;
        let slider: { requested: number | null; used: number | null; innerRadius: number | null } | null = null;
        if (args.sliderD !== undefined && args.sliderD !== null) {
          const value = numArg(args, "sliderD", C.D_START);
          const next = C.move(s, { type: "d", value });
          if (!next) throw new Error("the core rejected the slider move");
          slider = { requested: r6(value), used: r6(next.d), innerRadius: r6(C.innerRadius(next.d)) };
          s = next;
        }
        let toggle: { flag: string; value: boolean } | null = null;
        if (args.toggle !== undefined && args.toggle !== null) {
          const flag = String(args.toggle);
          if (!C.FLAGS.includes(flag)) {
            throw new Error(`argument "toggle" must be one of ${C.FLAGS.join(", ")}, got ${JSON.stringify(args.toggle)}`);
          }
          const next = C.move(s, { type: "toggle", flag, value: !(s as unknown as Record<string, boolean>)[flag] });
          if (!next) throw new Error("the core rejected the checkbox move");
          toggle = { flag, value: (next as unknown as Record<string, boolean>)[flag] };
          s = next;
        }
        const b = reading(C, before);
        const a = reading(C, s);
        const justDragged = reading(C, dragged);
        const centreDrift = Math.max(
          C.dist(C.compute(before).G, C.compute(dragged).G),
          C.dist(C.compute(before).H, C.compute(dragged).H),
          C.dist(C.compute(before).ninePoint, C.compute(dragged).ninePoint),
        );
        return {
          pointer: pt(to),
          before: {
            A: b.vertices.A, d: b.d.used, innerRadius: b.inner.radius,
            B: b.vertices.B, C: b.vertices.C,
            G: b.centres.G, H: b.centres.H, ninePoint: b.centres.ninePoint,
          },
          after: {
            A: a.vertices.A, d: a.d.used, innerRadius: a.inner.radius,
            B: a.vertices.B, C: a.vertices.C,
            G: a.centres.G, H: a.centres.H, ninePoint: a.centres.ninePoint,
          },
          afterDrag: {
            A: justDragged.vertices.A, G: justDragged.centres.G,
            H: justDragged.centres.H, ninePoint: justDragged.centres.ninePoint,
          },
          AOnOuterCircle: C.residuals(s).onCircleError < TOL,
          centresUnchangedAfterDrag: centreDrift < PIXEL_TOL,
          slider,
          toggle,
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          status: C.describe(s),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poncelet 3H state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A),
    d: s.d,
    names: s.names,
    altitudes: s.altitudes,
    medians: s.medians,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of that same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the projected point A, the slider distance d, the three display flags, the move count and the explored flag; the core rebuilds the two circles, the touching triangle ABC, its intouch triangle KLM and the fixed centres from them. "
        + `${CIRCLE_NOTE} ${CONTINUUM_NOTE} ${CENTRES_NOTE}`,
    },
  };
}

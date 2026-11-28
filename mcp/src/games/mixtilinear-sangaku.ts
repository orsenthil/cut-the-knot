/*
 * run_game_logic actions and saved-position reader for Mixtilinear Sangaku.
 *
 * BC is a diameter, so the angle at A is right, and the mixtilinear circle
 * touches AB, AC and the big circle from inside. The page's two tablets ask
 * for r1 = 2r (r the true incircle radius) and r1 = AB + AC − BC; the more
 * general rule is r = r1 cos²(alpha/2), which holds for any triangle. The core
 * constructs the circle the applet's Compute drew: the line through the
 * incenter I perpendicular to IA cuts the sides at the contact points D and E,
 * and perpendiculars there meet at the circle's centre K.
 *
 * Two honest quirks are reported here. The written page relabels BC as AB and
 * puts the circle at C touching CA and CB; this port keeps the applet's
 * letters. And GetIncircle averages the distances to IA, BC and CA, of which
 * the first is zero, so the blue circle the applet draws has radius 2r/3,
 * not r (the construction still uses the true incenter). Unlike
 * MixtilinearSangaku3 there is one circle at one vertex, not three circles
 * whose diameters feed a recipe for the outer diameter.
 *
 * Every number below comes from the real core
 * (mixtilinear-sangaku/mixtilinear-sangaku-core.js, copied into
 * src/generated/cores/ at build time). Coordinates are the page's board units
 * with y down. This is a droodle: there is no win or loss. See _shared.ts for
 * the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  showNames: boolean; showHint: boolean;
};
type Figure = {
  circle: Circle;
  circumcircle: Circle | null;
  incenter: Pt | null;
  inradius: number | null;
  drawnIncircle: Circle | null;
  alpha: number;
  legs: number;
  D: Pt | null;
  E: Pt | null;
  mixtilinear: Circle | null;
  valid: boolean;
  ratio?: number;
  legsMinusDiameter?: number;
  tangentGap?: number;
  circleGap?: number;
};
type Core = {
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  figure(s: State): Figure;
  result(s: State): null;
  position(s: State): Json;
  diameterCircle(s: State): Circle;
  projectA(s: State, q: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
  distToLine(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core =>
  cores["mixtilinear-sangaku"].MixtilinearSangakuCore as unknown as Core;

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
/** Keep the sign and size of a near-zero residual rather than printing 0. */
const sig = (v: number): number =>
  !Number.isFinite(v) ? NaN
    : v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(2))
      : round(v, 9);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;
const circ = (c: Circle | null | undefined): { center: Pt; radius: number } | null =>
  c && Number.isFinite(c.radius) && pt(c.center)
    ? { center: pt(c.center) as Pt, radius: round(c.radius) }
    : null;
const close = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-7 * Math.max(1, scale, Math.abs(a), Math.abs(b));

/** A point from the tutor's [x, y] or from the page's { x, y }. */
function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** Put A on the diameter circle: the page's one draggable handle. */
function fromAngle(C: Core, args: Json): State {
  const width = num(args, "width", 500);
  const height = num(args, "height", 400);
  if (!(width >= 10) || !(height >= 10)) {
    throw new Error("width and height must be at least 10 board units so BC has a positive radius");
  }
  const angle = num(args, "angle", Math.PI / 2);
  if (!(angle > 0 && angle < Math.PI)) {
    throw new Error('"angle" must be strictly between 0 and PI radians: A cannot sit on B or C');
  }
  return C.start({
    width, height, angle,
    showNames: args.showNames === true,
    showHint: args.showHint === true,
  });
}

/** Run the same construction on a completely general triangle. */
function fromPoints(C: Core, args: Json): State {
  const raw = args.points !== undefined ? args.points : args;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error('"points" must be an object { A, B, C } of points on the board');
  }
  const p = raw as Json;
  const A = readPoint(p.A, "A");
  const B = readPoint(p.B, "B");
  const Cpt = readPoint(p.C, "C");
  return C.start({
    points: { A, B, C: Cpt },
    showNames: args.showNames === true,
    showHint: args.showHint === true,
  });
}

/** All measurements are taken from the core's own figure for these points. */
function reading(C: Core, s: State) {
  const f = C.figure(s);
  if (!f.valid || !f.mixtilinear || f.inradius === null || !f.circumcircle || !f.incenter) {
    throw new Error(
      "the three points are collinear or collapsed, so the core cannot build the mixtilinear circle; " +
      "choose three non-collinear points with A away from D and E.",
    );
  }
  const r = f.inradius;
  const r1 = f.mixtilinear.radius;
  const K = f.mixtilinear.center;
  if (!(r > 0) || !(r1 > 0)) throw new Error("the incircle or mixtilinear circle has a non-positive radius");

  const alpha = f.alpha;
  const cos2 = Math.cos(alpha / 2) ** 2;
  const diameter = C.dist(s.B, s.C);
  const legsMinusDiameter = f.legsMinusDiameter ?? NaN;
  const blue = f.drawnIncircle;
  const chordThroughI = f.D && f.E ? C.distToLine(f.incenter, f.D, f.E) : NaN;
  const sideDistances = { AB: C.distToLine(K, s.A, s.B), AC: C.distToLine(K, s.A, s.C) };
  const circumGap = C.dist(K, f.circumcircle.center) + r1 - f.circumcircle.radius;
  // The core's `circle` is BC's diameter circle; it is the true circumcircle
  // only when BC really is a diameter.
  const diameterLike =
    close(f.circumcircle.radius, diameter / 2, diameter) &&
    close(f.circumcircle.center.x, (s.B.x + s.C.x) / 2, diameter) &&
    close(f.circumcircle.center.y, (s.B.y + s.C.y) / 2, diameter);

  return {
    points: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      I: pt(f.incenter), K: pt(K), D: pt(f.D), E: pt(f.E),
    },
    radiusRatio: round(r1 / r, 9),
    angle: {
      alpha: round(alpha, 9),
      alphaDegrees: round(alpha * 180 / Math.PI, 3),
      cosSquaredHalf: round(cos2, 9),
      rightAngle: close(alpha, Math.PI / 2, 1),
    },
    circles: {
      diameterCircle: circ(f.circle),
      circumcircle: circ(f.circumcircle),
      incircle: { center: pt(f.incenter), radius: round(r) },
      mixtilinear: { center: pt(K), radius: round(r1) },
    },
    lengths: {
      AB: round(C.dist(s.A, s.B)),
      AC: round(C.dist(s.A, s.C)),
      BC: round(diameter),
      legs: round(f.legs),
      legsMinusDiameter: round(legsMinusDiameter),
    },
    identities: {
      twiceR: {
        statement: "r1 = 2r (the 1842 tablet, with BC a diameter)",
        value: round(2 * r), r1: round(r1),
        residual: sig(r1 - 2 * r), holds: close(r1, 2 * r, r1),
      },
      legsMinusDiameter: {
        statement: "r1 = AB + AC − BC (the 1893 tablet)",
        value: round(legsMinusDiameter), r1: round(r1),
        residual: sig(r1 - legsMinusDiameter), holds: close(r1, legsMinusDiameter, r1),
      },
      general: {
        statement: "r = r1 cos²(alpha/2) (any triangle)",
        value: round(r1 * cos2), r: round(r),
        residual: sig(r - r1 * cos2), holds: close(r, r1 * cos2, r1),
      },
    },
    quirk: {
      drawnBlueRadius: blue ? round(blue.radius) : null,
      twoThirdsOfTrueR: round(2 * r / 3),
      ratioToTrueR: blue ? round(blue.radius / r, 9) : NaN,
      matchesTwoThirds: !!blue && close(blue.radius, 2 * r / 3, r),
      statement: "GetIncircle draws 2r/3, not r: it averages distances to IA (zero), BC and CA.",
    },
    construction: {
      touchesSides: close(sideDistances.AB, r1, r1) && close(sideDistances.AC, r1, r1),
      distanceFromAB: round(sideDistances.AB),
      distanceFromAC: round(sideDistances.AC),
      touchesCircumcircle: close(circumGap, 0, r1),
      circumcircleGap: sig(circumGap),
      diameterCircleGap: sig(f.tangentGap ?? NaN),
      contactChordThroughI: close(chordThroughI, 0, r1),
      chordDistanceFromI: sig(chordThroughI),
      BCIsTheDiameter: diameterLike,
    },
  };
}

export function actions(): GameActions {
  return {
    sangaku_radii: {
      describe:
        "Put A at `angle` radians on the circle whose diameter is BC (default pi/2, a symmetric triangle; optional `width`, `height` set the board) and run the real core. Reports the true incircle radius r, the mixtilinear radius r1, the contact points D and E, and checks the two tablets r1 = 2r and r1 = AB + AC − BC together with r = r1 cos²(alpha/2). Also reports the applet's drawn blue circle of radius 2r/3: one circle at the right-angle vertex, not MixtilinearSangaku3's three-diameter rule. `angle` must be strictly between 0 and pi; the core projects A onto the arc.",
      args: '{ "angle": 1.0 }',
      run: (args) => {
        const C = core();
        const s = fromAngle(C, args);
        const m = reading(C, s);
        return {
          ...m,
          arcAngle: round(num(args, "angle", Math.PI / 2), 9),
          note: `At ${m.angle.alphaDegrees} degrees the core gives r1 = ${m.circles.mixtilinear.radius} and r = ${m.circles.incircle.radius}, so r1/r = ${m.radiusRatio}. AB + AC − BC = ${m.lengths.legsMinusDiameter}, and r = r1 cos²(alpha/2) = ${m.identities.general.value} (residual ${m.identities.general.residual}). The blue circle is drawn at ${m.quirk.drawnBlueRadius} = 2r/3, not r.`,
        };
      },
    },
    general_triangle: {
      describe:
        "Run the same Sawayama construction on an arbitrary triangle given as `points` = { A, B, C }, each [x, y] or { x, y } (or give A, B, C at the top level). Reports r, r1, alpha and the contact geometry, checks r = r1 cos²(alpha/2), and shows why the diameter-only claims r1 = 2r and r1 = AB + AC − BC fail when angle A is not right. It also reports the drawn blue circle's 2r/3 quirk and the relabelled-diameter difference between the written page and the applet. The three points must be finite and non-collinear.",
      args: '{ "points": { "A": [200, 60], "B": [80, 260], "C": [320, 260] } }',
      run: (args) => {
        const C = core();
        const s = fromPoints(C, args);
        const m = reading(C, s);
        return {
          ...m,
          note: `With alpha = ${m.angle.alphaDegrees} degrees the core gives r1 = ${m.circles.mixtilinear.radius} from r = ${m.circles.incircle.radius}, and r = r1 cos²(alpha/2) = ${m.identities.general.value} (residual ${m.identities.general.residual}). ${m.angle.rightAngle ? "Here alpha is right, so r1 = 2r also happens to hold." : `Since alpha is not right, r1/r = ${m.radiusRatio} rather than 2, and AB + AC − BC = ${m.lengths.legsMinusDiameter} is not r1.`} ${m.construction.BCIsTheDiameter ? "BC is a diameter here." : "BC is not a diameter here: the mixtilinear circle touches the true circumcircle, not the BC diameter circle."} The page's AB-diameter wording is the same picture with the letters moved.`,
        };
      },
    },
  };
}

/** Echo Track.state's saved fields and re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Mixtilinear Sangaku state version ${stateVersion}`);
  }
  const C = core();
  const seed = C.start();
  const src = state && typeof state === "object" && !Array.isArray(state) ? state : {};

  let savedReadable = true;
  const savedPoint = (key: string): Pt => {
    try { return readPoint(src[key], `saved ${key}`); }
    catch { savedReadable = false; return { ...seed[key as "A" | "B" | "C"] }; }
  };
  const A = savedPoint("A");
  const B = savedPoint("B");
  const Cp = savedPoint("C");
  const showNames = src.showNames === true;
  const showHint = src.showHint === true;

  const s = C.start({ points: { A, B, C: Cp }, showNames, showHint });
  const saved = {
    A: pt(A), B: pt(B), C: pt(Cp),
    showNames, showHint,
    canonical: C.position(s),
  };

  let m: ReturnType<typeof reading>;
  try {
    m = reading(C, s);
  } catch (err) {
    return {
      stateVersion,
      ...saved,
      savedReadable,
      valid: false,
      result: C.result(s),
      note: !savedReadable
        ? "Some saved points could not be read, so the core's opening triangle was used, and that triangle cannot be measured here."
        : err instanceof Error ? err.message : String(err),
    };
  }

  return {
    stateVersion,
    // The fields Track.state saved, echoed as written (rounded for display).
    ...saved,
    savedReadable,
    result: C.result(s), // a droodle: always null
    // What the real core constructs at exactly the saved points.
    reading: m,
    note: `Track.state saved A, B, C and the two display flags, but not the circles. The core rebuilds them from the saved points: r = ${m.circles.incircle.radius}, r1 = ${m.circles.mixtilinear.radius}, r1/r = ${m.radiusRatio}. At ${m.angle.alphaDegrees} degrees, r1 = 2r holds ${m.identities.twiceR.holds ? "here" : "only if the angle is right"}; r = r1 cos²(alpha/2) = ${m.identities.general.value} always holds. The blue circle is drawn at ${m.quirk.drawnBlueRadius} = 2r/3. This is an illustration, so there is no win or loss.`,
  };
}

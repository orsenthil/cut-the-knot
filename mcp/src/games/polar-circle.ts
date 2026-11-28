/*
 * run_game_logic actions and saved-position reader for Polar Circle.
 *
 * The real core is polar-circle/polar-circle-core.js, copied into
 * src/generated/cores/ at build time. The player drags A, B and C and slides a
 * circle Cr centred at the orthocenter H. Its compute() drops the altitude
 * feet Ha, Hb, Hc, finds H, the circumcircle Ci (the average of three radii)
 * and the nine-point circle C9 through the midpoints of HA, HB, HC, then
 * inverts both circles in Cr. Every number below comes from that core; this
 * file only rounds what it prints. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type Inverse = { kind: "circle" | "line"; circle?: Circle; p: Pt; q?: Pt; power: number };
type Diameter = { name: string; center: Pt; r: number };
type State = {
  A: Pt; B: Pt; C: Pt; radius: number; showNames: boolean;
  explored: boolean; moves: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; Ha: Pt; Hb: Pt; Hc: Pt; H: Pt;
  Ci: Circle; C9: Circle; Cr: Circle;
  ILi: Inverse; IL9: Inverse; shownIli: Inverse; shownIl9: Inverse;
  matched: boolean; inside: boolean;
  pA: number; pB: number; pC: number; polarR: number;
  diameters: Diameter[];
};
type Core = {
  WIDTH: number; HEIGHT: number;
  RADIUS_MIN: number; RADIUS_MAX: number; RADIUS_START: number;
  HANDLES: string[]; START: Record<string, Pt>;
  start(options?: Json): State;
  compute(s: State): Geometry;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  power(p: Pt, c: Circle): number;
  invertPoint(c: Circle, p: Pt): Pt;
  invertCircle(inv: Circle, c: Circle): Inverse;
  coincide(a: Circle, b: Circle): boolean;
  circleIntersections(a: Circle, b: Circle): Pt[];
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  clampRadius(r: number): number;
};

const core = (): Core => cores["polar-circle"].PolarCircleCore as unknown as Core;

/* Keep full precision inside the core; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circ = (c: Circle | null | undefined): { x: number; y: number; r: number } | null =>
  c && Number.isFinite(c.center?.x) && Number.isFinite(c.center?.y) && Number.isFinite(c.r)
    ? { x: r6(c.center.x), y: r6(c.center.y), r: r6(c.r) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const POWER_NOTE =
  "The altitude feet Ha, Hb and Hc make H the radical centre of the three circles drawn on BC, CA and AB as diameters, so the signed products HA×HHa, HB×HHb and HC×HHc agree. The core's pA, pB and pC are dot products of the two collinear vectors at each foot; its power(H, diameter circle) is the same number. For an obtuse triangle that shared power is positive and its square root is the polar radius; for an acute one it is negative and there is no real radius.";
const INVERSION_NOTE =
  "At the polar radius the core's inversion in the green circle sends each corner to its own altitude foot, so the inverse of the red circumcircle lands on the magenta nine-point circle and vice versa; within three pixels the applet copies each original over its inverse and lights its three eye markers. A circle whose power in Cr is within 100 is drawn as a tangent line instead (the applet's InvertCinC fallback), which is why either inverse may report kind 'line' at other radii.";
const RADII_NOTE =
  "Two different radii are behind the page's claims. At the polar radius, R² = HA×HHa, inversion swaps the circumcircle and the nine-point circle, and Cr meets each side's diameter circle at a right angle. At the larger radius R² = power(H, Ci) = 2×HA×HHa, the circumcircle is its own inverse and is orthogonal to Cr; the right-angle residual is (P−H)·(P−O) at each crossing of the two circles. Both powers come straight from the core; only the printed numbers are rounded.";
const POLAR_NOTE =
  "With the polar circle, the polar of A is the line through Ha perpendicular to HA, which is the side BC; likewise B↔CA and C↔AB. The core checks the dot-product form (A−H)·(X−H) = R² for X the matching altitude foot, together with the foot lying on the opposite side and the altitude being perpendicular to it. A triangle whose sides are the polars of the opposite corners is self-conjugate, so this holds for every triangle with a real polar circle.";

/** A point argument as { x, y } or [x, y], in the page's 400 x 300 board. */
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A real core state; omitted corners keep the opening triangle and the core clamps the radius. */
function readState(C: Core, args: Json, radiusFallback = C.RADIUS_START): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, radius and options");
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    radius: numArg(args, "radius", radiusFallback),
    showNames: args.showNames === true,
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

function inverseInfo(inv: Inverse) {
  if (inv.kind === "circle" && inv.circle) {
    return { kind: "circle", center: pt(inv.circle.center), r: r6(inv.circle.r), power: r6(inv.power) };
  }
  return { kind: "line", through: pt(inv.p), power: r6(inv.power) };
}

/** The three signed products at the altitude feet, and the core's own check. */
function equalPowers(C: Core, g: Geometry) {
  const products = {
    "HA x HHa": r6(g.pA),
    "HB x HHb": r6(g.pB),
    "HC x HHc": r6(g.pC),
  };
  const spread = Math.max(g.pA, g.pB, g.pC) - Math.min(g.pA, g.pB, g.pC);
  const scale = Math.abs(g.pA) || 1;
  return {
    products,
    equal: Number.isFinite(spread) && spread < 1e-6 * scale,
    relativeSpread: sig(spread / scale),
    diameterPowers: g.diameters.map((d) => ({ side: d.name, power: r6(C.power(g.H, d)) })),
  };
}

export function actions(): GameActions {
  return {
    equal_powers: {
      describe:
        "For a triangle with corners A, B, C (each {x, y} or [x, y] on the page's 400 x 300 board; omit any to use the opening triangle), build the three altitude feet and orthocenter with the real core and measure the signed products HA×HHa, HB×HHb and HC×HHc, comparing them with H's power in each side's diameter circle. When that common power is positive, report the polar circle's radius; with an acute triangle the radius is null. Points are clamped to the board and non-finite coordinates are rejected.",
      args: '{"A":[103,210],"B":[300,210],"C":[255,136.69872981077808]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const powers = equalPowers(C, g);
        const r2 = g.polarR * g.polarR;
        return {
          handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          orthocenter: pt(g.H),
          feet: { Ha: pt(g.Ha), Hb: pt(g.Hb), Hc: pt(g.Hc) },
          ...powers,
          polarRadius: Number.isFinite(g.polarR) ? r6(g.polarR) : null,
          orthocenterInside: g.inside,
          polarCircleVsDiameters: Number.isFinite(r2)
            ? g.diameters.map((d) => ({
                side: d.name,
                "d² − R² − r²": sig(C.dist(g.H, d.center) ** 2 - r2 - d.r * d.r),
              }))
            : null,
          note: `${POWER_NOTE} ${RADII_NOTE}`,
        };
      },
    },

    inversion_swaps_circles: {
      describe:
        "Invert the circumcircle and the nine-point circle in the green circle centred at H, using the real core's InvertCinC. The radius defaults to the polar radius that makes the two inverses cross-match (the integer the slider can actually show); pass radius explicitly to try another setting. It reports each inverse, the cross-matches behind the eye markers, how far each corner's image is from its altitude foot, and the applet's tangent-line fallback when it occurs.",
      args: '{"A":[103,210],"B":[300,210],"C":[255,136.69872981077808],"radius":43}',
      run: (args) => {
        const C = core();
        const probe = C.compute(readState(C, args));
        const polarRadius = probe.polarR;
        const fallback = Number.isFinite(polarRadius) ? C.clampRadius(polarRadius) : C.RADIUS_START;
        const s = readState(C, args, fallback);
        const g = C.compute(s);
        const image = (p: Pt, foot: Pt) => {
          const q = C.invertPoint(g.Cr, p);
          return { image: pt(q), foot: pt(foot), error: r6(C.dist(q, foot)) };
        };
        return {
          radius: s.radius,
          polarRadius: Number.isFinite(polarRadius) ? r6(polarRadius) : null,
          atPolarRadius: Number.isFinite(polarRadius) && s.radius === C.clampRadius(polarRadius),
          powersAtH: { circumcircle: r6(g.ILi.power), ninePoint: r6(g.IL9.power) },
          inverseOfCircumcircle: inverseInfo(g.ILi),
          inverseOfNinePoint: inverseInfo(g.IL9),
          crossMatches: {
            "C9 = inverse(Ci)": g.ILi.kind === "circle" && !!g.ILi.circle && C.coincide(g.C9, g.ILi.circle),
            "Ci = inverse(C9)": g.IL9.kind === "circle" && !!g.IL9.circle && C.coincide(g.Ci, g.IL9.circle),
          },
          matched: g.matched,
          verticesToFeet: { A: image(s.A, g.Ha), B: image(s.B, g.Hb), C: image(s.C, g.Hc) },
          note: INVERSION_NOTE,
        };
      },
    },

    two_radii: {
      describe:
        "Compare the two different green radii in the page's math section: the polar radius R² = HA×HHa, where the core's inversion swaps the circumcircle and nine-point circle, and the larger radius R² = power(H, circumcircle) = 2×HA×HHa, where the circumcircle is its own inverse and meets the green circle at a right angle. Both an exact radius and the nearest integer slider setting are measured through the core, including the right-angle residual at the circles' crossings.",
      args: '{"A":[103,210],"B":[300,210],"C":[255,136.69872981077808]}',
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const g = C.compute(base);
        const power = C.power(g.H, g.Ci);
        const polar = g.polarR;
        const orthogonal = Number.isFinite(power) && power > 0 ? Math.sqrt(power) : NaN;
        const sliderPolar = Number.isFinite(polar) ? C.clampRadius(polar) : null;
        const sliderOrth = Number.isFinite(orthogonal) ? C.clampRadius(orthogonal) : null;
        const swapsAt = (r: number | null): boolean => r !== null
          && C.compute(C.start({ A: base.A, B: base.B, C: base.C, radius: r, showNames: base.showNames })).matched;
        const selfInverse = (r: number | null) => {
          if (r === null || !Number.isFinite(r)) return null;
          const inv = { center: g.H, r };
          const back = C.invertCircle(inv, g.Ci);
          return {
            radius: r6(r),
            inverseKind: back.kind,
            selfInverse: back.kind === "circle" && !!back.circle && C.coincide(g.Ci, back.circle),
            crossings: C.circleIntersections(inv, g.Ci).map(pt),
            rightAngleResiduals: C.circleIntersections(inv, g.Ci).map((p) =>
              sig(C.dot(C.sub(p, inv.center), C.sub(p, g.Ci.center)))),
          };
        };
        return {
          polar: {
            exactRadius: Number.isFinite(polar) ? r6(polar) : null,
            sliderRadius: sliderPolar,
            swapsCircles: swapsAt(sliderPolar),
          },
          orthogonal: {
            exactRadius: Number.isFinite(orthogonal) ? r6(orthogonal) : null,
            squaredRadius: Number.isFinite(orthogonal) ? r6(orthogonal * orthogonal) : null,
            powerOfHInCircumcircle: r6(power),
            twicePolarSquared: r6(2 * g.pA),
            exact: selfInverse(Number.isFinite(orthogonal) ? orthogonal : null),
            slider: selfInverse(sliderOrth),
          },
          note: RADII_NOTE,
        };
      },
    },

    sides_as_polars: {
      describe:
        "Check the page's closing claim with the real core: in a triangle with a real polar circle, the polar of each corner is the opposite side, so the triangle is self-conjugate. It reports (vertex−H)·(foot−H) against R² for all three altitudes, the foot's residual on the opposite side, and the altitude's perpendicularity to that side; an acute triangle has no real polar circle and is reported as not self-conjugate.",
      args: '{"A":[103,210],"B":[300,210],"C":[255,136.69872981077808]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const triples = [
          { vertex: "A", side: "BC", footName: "Ha", corner: s.A, foot: g.Ha, ends: [s.B, s.C] },
          { vertex: "B", side: "CA", footName: "Hb", corner: s.B, foot: g.Hb, ends: [s.C, s.A] },
          { vertex: "C", side: "AB", footName: "Hc", corner: s.C, foot: g.Hc, ends: [s.A, s.B] },
        ];
        const sides = triples.map((t) => {
          const along = C.sub(t.ends[0], t.ends[1]);
          const dot = C.dot(C.sub(t.corner, g.H), C.sub(t.foot, g.H));
          return {
            vertex: t.vertex,
            polarLine: t.side,
            foot: t.footName,
            footPoint: pt(t.foot),
            dotWithFoot: r6(dot),
            equalsPolarR2: Number.isFinite(g.polarR) && Math.abs(dot - g.polarR * g.polarR) < 1e-6,
            footOnSide: sig(C.cross(along, C.sub(t.foot, t.ends[1]))),
            altitudePerpendicularToSide: sig(C.dot(C.sub(t.corner, t.foot), along)),
          };
        });
        return {
          polarRadius: Number.isFinite(g.polarR) ? r6(g.polarR) : null,
          orthocenter: pt(g.H),
          sides,
          selfConjugate: Number.isFinite(g.polarR) && sides.every((s2) =>
            s2.equalsPolarR2 && Math.abs(s2.footOnSide ?? 0) < 1e-6
            && Math.abs(s2.altitudePerpendicularToSide ?? 0) < 1e-6),
          note: POLAR_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Polar Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("Polar Circle state must be a plain object");
  const C = core();
  const s = readState(C, state);
  const g = C.compute(s);
  const powers = equalPowers(C, g);
  return {
    stateVersion,
    // The exact fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    radius: s.radius,
    showNames: s.showNames,
    moves: s.moves,
    explored: s.explored,
    // What the core says about that same picture.
    reading: {
      orthocenter: pt(g.H),
      feet: { Ha: pt(g.Ha), Hb: pt(g.Hb), Hc: pt(g.Hc) },
      ...powers,
      polarRadius: Number.isFinite(g.polarR) ? r6(g.polarR) : null,
      orthocenterInside: g.inside,
      circles: { circumcircle: circ(g.Ci), ninePoint: circ(g.C9), polar: circ(g.Cr) },
      inversion: {
        matched: g.matched,
        inverseOfCircumcircle: inverseInfo(g.ILi),
        inverseOfNinePoint: inverseInfo(g.IL9),
      },
      result: C.result(s),
      note:
        "Track.state saves the three draggable corners, the green radius, the names checkbox and the move/explored flags; the core rebuilds the feet, orthocenter, both circles and their inverses from them. "
        + `${POWER_NOTE} ${INVERSION_NOTE}`,
    },
  };
}

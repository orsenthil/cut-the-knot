/*
 * run_game_logic actions and saved-position reader for Product In Ellipse.
 *
 * The real core is product-in-ellipse/product-in-ellipse-core.js, copied into
 * src/generated/cores/ at build time. It keeps a rectangle whose four corners
 * define an ellipse, drags a point T along it, and builds the two parallel
 * tangents with CTKEllipse.TangentAt's radius-1000 circle trick. The feet of
 * the perpendiculars from the foci to a tangent lie on the major circle; the
 * core measures |F1P1|, |F2P2|, |F2P'| and their products, the hint chord and
 * the applet's own collapsed U intersections. Every number below is measured
 * by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ellipse = { center: Pt; a: number; b: number };
type Line = { a: Pt; b: Pt };
type Circle = { center: Pt; radius: number };
type Move = { type: string; name?: string; point?: Pt; value?: boolean };
type State = {
  center: Pt;
  V: Pt[];
  T: Pt;
  showNames: boolean;
  showHint: boolean;
  showCircle: boolean;
  moves: number;
};
type Geometry = {
  nan: boolean;
  ellipse: Ellipse;
  center: Pt;
  a: number;
  b: number;
  major: number;
  minor: number;
  focal: number;
  horizontal: boolean;
  F: Pt[];
  T: Pt;
  S: Pt;
  P: Pt[];
  M: Pt;
  circle: Circle;
  tangent: Line;
  secondTangent: Line;
  Uapplet: Pt[] | null;
  hint: Pt[];
  d1: number;
  d2: number;
  dp: number;
  product: number;
  product2: number;
  footRadius: number[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CIRCLE_R: number;
  CENTRE_GUARD: number;
  START_ANGLE: number;
  CORNERS: string[];
  TOGGLES: string[];
  HANDLES: string[];
  start(options?: Json): State;
  legalMoves(state: State): Move[];
  move(state: State, move: Move): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry;
  handlePoint(state: State, name: string): Pt | null;
  ellipseFromCorners(V: Pt[]): Ellipse;
  ellipseAt(e: Ellipse, angle: number): Pt;
  signedAngle(e: Ellipse, p: Pt): number;
  keepOnEllipse(e: Ellipse, p: Pt): Pt | null;
  maintainRect(V: Pt[], which: number, point: Pt, center: Pt): Pt[];
  tangentAt(e: Ellipse, p: Pt): Line | null;
  foot(p: Pt, a: Pt, b: Pt): Pt;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  lineCircleIntersections(p: Pt, q: Pt, center: Pt, radius: number): Pt[] | null;
  dist(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  finite(p: Pt | null | undefined): boolean;
  copy(p: Pt): Pt;
  clampPoint(p: Pt): Pt | null;
};

const core = (): Core => cores["product-in-ellipse"].ProductInEllipseCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOL = 1e-6;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? (v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(3)) : r6(v)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const PRODUCT_NOTE =
  "The core computes the ellipse from the rectangle's corners, places the foci on the longer axis (c² = a² − b²), builds the tangent at T from its radius-1000 auxiliary circle and applies GeoSDoub.Dist from each focus to that line. It then multiplies the two distances at T and at the opposite point; both products are b², the square of the short half-axis. The sweep uses the core's own ellipseAt for each angle and reports the largest residual after subtracting b². A tall ellipse's major axis is vertical, so b is the short half-axis in either orientation.";
const FEET_NOTE =
  "The core drops perpendiculars with GeoSDoub.NearestPoint: P1 and P2 are the feet from F1 and F2 to the tangent at T, and P' is the foot from F2 to the parallel tangent at the opposite point. Their distances from the ellipse centre should all equal the major half-axis. P2 and P' are ends of a diameter of the little circle the core builds around their midpoint M, so the power of F2 in that circle is −b² and |F2P2| × |F2P'| = b². The sweep checks those two claims at equally spaced angles rather than trusting one picture.";
const CHORD_NOTE =
  "The page's hint is the chord of the diameter circle through F2, perpendicular to P2P'. The core builds its endpoints at F2 ± b along the tangent direction, so the chord has length 2b and meets F2 at its midpoint. The original applet instead rotates the tangent direction to build its own chord line, which runs along the diameter: both of its U intersections land back on P2 or P' when it draws them at all, and the hint strokes collapse. The core still computes those applet intersections; this action reports how near they are to the two feet alongside the perpendicular chord the page draws, and counts the angles where its line-circle routine returns null separately.";
const MOVE_NOTE =
  "These are the page's own moves run through the real core. PointIsGood refuses a corner within 10 px of the board's middle (the guard compares with WIDTH/2 and HEIGHT/2, not the ellipse centre), MaintainRect mirrors the other three corners about a centre that never moves, and KeepOnEllipse projects a dragged T back onto the ellipse. A toggle flips one of the three guide flags, Reset rebuilds the opening picture while keeping those flags, and result() marks any picture after the first change as done. The two products are re-measured after the drag.";

function numArg(args: Json, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(raw)}`);
  return raw;
}

function pointValue(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const raw = args[key];
  return raw === undefined || raw === null ? { ...fallback } : pointValue(raw, `argument "${key}"`);
}

function cornersArg(args: Json, key: string, fallback: Pt[]): Pt[] {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback.map((p) => ({ ...p }));
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`argument "${key}" must be four corners [V0, V1, V2, V3]`);
  }
  return raw.map((p, i) => pointValue(p, `${key}[${i}]`));
}

type Picture = { s: State; e: Ellipse };

/** The applet's picture, with any caller-supplied rectangle, axes and point T. */
function picture(C: Core, args: Json): Picture {
  if (!isPlain(args)) throw new Error("arguments must be an object of ellipse and point fields");
  const opening = C.start({});
  const initial = C.ellipseFromCorners(opening.V);
  let center = pointArg(args, "center", initial.center);
  let a = numArg(args, "a", initial.a);
  let b = numArg(args, "b", initial.b);
  let V: Pt[];
  if (args.V !== undefined && args.V !== null) {
    // Four corners carry their own centre and half-axes.
    V = cornersArg(args, "V", opening.V);
    const e = C.ellipseFromCorners(V);
    center = e.center;
    a = Math.abs(e.a);
    b = Math.abs(e.b);
  } else {
    if (!(a > 0) || !(b > 0)) {
      throw new Error(`arguments "a" and "b" must be positive half-axes, got ${a} and ${b}`);
    }
    V = C.start({ center, a, b }).V;
  }
  const e = C.ellipseFromCorners(V);
  if (!(Math.abs(e.a) > 0) || !(Math.abs(e.b) > 0)) {
    throw new Error("the rectangle has collapsed, so the core cannot draw a tangent");
  }
  let T: Pt;
  if (args.angleDegrees !== undefined && args.angleDegrees !== null) {
    T = C.ellipseAt(e, (numArg(args, "angleDegrees", 0) * Math.PI) / 180);
  } else if (args.T !== undefined && args.T !== null) {
    const wanted = pointValue(args.T, 'argument "T"');
    const kept = C.keepOnEllipse(e, wanted);
    if (!kept) throw new Error('argument "T" could not be projected onto the ellipse');
    T = kept;
  } else {
    T = C.start({ center, a, b, V }).T;
  }
  const s = C.start({
    center, a, b, V, T,
    showNames: boolArg(args, "showNames", opening.showNames),
    showHint: boolArg(args, "showHint", opening.showHint),
    showCircle: boolArg(args, "showCircle", opening.showCircle),
  });
  return { s, e };
}

/** Compute a picture, refusing the collapsed case the page reports as a hint. */
function measure(C: Core, s: State): Geometry {
  const g = C.compute(s);
  if (g.nan || !g.P || g.P.length !== 3 || !g.hint || g.hint.length !== 2) {
    throw new Error("the ellipse or its tangents have collapsed; drag a corner out and try again");
  }
  return g;
}

/** Everything the core can say about one non-collapsed picture. */
function reading(C: Core, s: State, g: Geometry) {
  const b2 = g.minor * g.minor;
  const footRadii = g.footRadius.slice(2);
  const footErrors = footRadii.map((r) => Math.abs(r - g.major));
  const maxFootError = Math.max(...footErrors);
  const power = C.sqDist(g.F[1], g.M) - g.circle.radius ** 2;
  const chordLength = C.dist(g.hint[0], g.hint[1]);
  const chordError = Math.abs(chordLength - 2 * g.minor);
  const chordVec = { x: g.hint[0].x - g.hint[1].x, y: g.hint[0].y - g.hint[1].y };
  const diamVec = { x: g.P[1].x - g.P[2].x, y: g.P[1].y - g.P[2].y };
  const chordLen = Math.hypot(chordVec.x, chordVec.y);
  const diamLen = Math.hypot(diamVec.x, diamVec.y);
  const dotCos = chordLen && diamLen
    ? Math.abs(chordVec.x * diamVec.x + chordVec.y * diamVec.y) / (chordLen * diamLen)
    : NaN;
  const uError = g.Uapplet
    ? Math.max(...g.Uapplet.map((u) => Math.min(C.dist(u, g.P[1]), C.dist(u, g.P[2]))))
    : NaN;
  const chordMid = C.midpoint(g.hint[0], g.hint[1]);
  return {
    ellipse: {
      centre: pt(g.center),
      halfAxes: { a: r6(g.a), b: r6(g.b) },
      major: r6(g.major), minor: r6(g.minor), focal: r6(g.focal),
      orientation: g.horizontal ? "horizontal" : "vertical",
      foci: g.F.map(pt),
    },
    pointT: pt(g.T),
    oppositePoint: pt(g.S),
    tangent: { through: pt(g.tangent.a), secondPoint: pt(g.tangent.b) },
    distances: {
      F1P1: r6(g.d1), F2P2: r6(g.d2), F2Pprime: r6(g.dp),
      product: r6(g.product), product2: r6(g.product2), bSquared: r6(b2),
    },
    products: {
      errorFirst: sig(g.product - b2),
      errorSecond: sig(g.product2 - b2),
      hold: Math.abs(g.product - b2) < TOL && Math.abs(g.product2 - b2) < TOL,
    },
    feet: {
      P1: pt(g.P[0]), P2: pt(g.P[1]), Pprime: pt(g.P[2]),
      radiiFromCentre: footRadii.map(r6),
      majorRadius: r6(g.major),
      maxRadiusError: sig(maxFootError),
      onMajorCircle: maxFootError < TOL,
    },
    diameterCircle: {
      centre: pt(g.M), radius: r6(g.circle.radius),
      powerOfF2: r6(power), absolutePower: r6(Math.abs(power)),
      powerError: sig(Math.abs(power) - b2),
      powerMatchesBSquared: Math.abs(Math.abs(power) - b2) < TOL,
      chordProduct: r6(C.dist(g.F[1], g.P[1]) * C.dist(g.F[1], g.P[2])),
      chordProductError: sig(C.dist(g.F[1], g.P[1]) * C.dist(g.F[1], g.P[2]) - b2),
    },
    hintChord: {
      U: pt(g.hint[0]), V: pt(g.hint[1]),
      length: r6(chordLength), expected: r6(2 * g.minor), lengthError: sig(chordError),
      midpoint: pt(chordMid), focusF2: pt(g.F[1]),
      midpointAtFocus: C.dist(chordMid, g.F[1]) < TOL,
      perpendicularToDiameter: dotCos < TOL,
      cosineToDiameter: sig(dotCos),
      appletU: g.Uapplet ? g.Uapplet.map(pt) : null,
      appletUMaxDistanceToFeet: sig(uError),
      appletUCollapses: Number.isFinite(uError) && uError < TOL,
    },
    moves: s.moves,
    result: C.result(s),
    tolerance: TOL,
  };
}

/** Equally spaced angles on the core's ellipse, each measured through compute(). */
function sweep(C: Core, p: Picture, n: number) {
  const rows: Json[] = [];
  let maxProductError = 0;
  let maxFootError = 0;
  let maxChordError = 0;
  let collapses = 0;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI + (2 * Math.PI * i) / n;
    const T = C.ellipseAt(p.e, angle);
    const s = C.start({ center: p.s.center, a: Math.abs(p.e.a), b: Math.abs(p.e.b), V: p.s.V, T });
    const g = measure(C, s);
    const b2 = g.minor * g.minor;
    const productError = Math.max(Math.abs(g.product - b2), Math.abs(g.product2 - b2));
    const radiusError = Math.max(...g.footRadius.slice(2).map((r) => Math.abs(r - g.major)));
    const chordError = Math.abs(C.dist(g.hint[0], g.hint[1]) - 2 * g.minor);
    maxProductError = Math.max(maxProductError, productError);
    maxFootError = Math.max(maxFootError, radiusError);
    maxChordError = Math.max(maxChordError, chordError);
    const uError = g.Uapplet
      ? Math.max(...g.Uapplet.map((u) => Math.min(C.dist(u, g.P[1]), C.dist(u, g.P[2]))))
      : NaN;
    if (g.Uapplet) drawn++;
    if (Number.isFinite(uError) && uError < TOL) collapses++;
    rows.push({
      angleDegrees: r6((angle * 180) / Math.PI),
      T: pt(T),
      product: r6(g.product),
      expected: r6(b2),
      productError: sig(productError),
      feetRadiusError: sig(radiusError),
      chordError: sig(chordError),
    });
  }
  return {
    rows,
    count: n,
    maxProductError: sig(maxProductError),
    maxFootRadiusError: sig(maxFootError),
    maxChordLengthError: sig(maxChordError),
    productsHold: maxProductError < TOL,
    feetOnMajorCircle: maxFootError < TOL,
    chordHasLength2b: maxChordError < TOL,
    appletUDrawn: drawn,
    appletUCollapsesWhenDrawn: drawn > 0 && collapses === drawn,
  };
}

export function actions(): GameActions {
  return {
    focal_tangent_products: {
      describe:
        "Measure the constant product of focal distances to a tangent: for an ellipse with centre [x, y] and half-axes a, b (defaults 250,225 and 122,56), the core derives the foci, builds the tangent at T and measures |F1P1| and |F2P2|, then repeats at the opposite point. Give angleDegrees (or T as [x, y] or {x, y}, projected onto the ellipse) to pick the picture, and samples (1 to 72, default 12) for equally spaced angles; both products should equal b², the square of the short half-axis, including for a tall ellipse. Four corners V override the centre and axes; rounds every displayed number.",
      args: '{"center":[250,225],"a":122,"b":56,"samples":12}',
      run: (args) => {
        const C = core();
        const p = picture(C, args);
        const g = measure(C, p.s);
        const r = reading(C, p.s, g);
        const n = intArg(args, "samples", 12, 1, 72);
        return {
          picture: {
            ellipse: r.ellipse, pointT: r.pointT, tangent: r.tangent,
            distances: r.distances, products: r.products,
          },
          sweep: sweep(C, p, n),
          note: PRODUCT_NOTE,
        };
      },
    },

    feet_on_major_circle: {
      describe:
        "Check the feet of the perpendiculars from the foci. The core drops perpendiculars from F1 and F2 to the tangent at T and from F2 to the parallel tangent at the opposite point; all three feet should lie on the major circle, and |F2P2| × |F2P'| and the power of F2 in the circle on diameter P2P' should have magnitude b². Optional center, a, b, V, angleDegrees or T set the picture; samples (1 to 72, default 8) sweeps equally spaced angles and reports the largest residual of each claim.",
      args: '{"center":[250,225],"a":122,"b":56,"angleDegrees":-42,"samples":8}',
      run: (args) => {
        const C = core();
        const p = picture(C, args);
        const g = measure(C, p.s);
        const r = reading(C, p.s, g);
        const n = intArg(args, "samples", 8, 1, 72);
        return {
          picture: {
            ellipse: r.ellipse, pointT: r.pointT,
            feet: r.feet, diameterCircle: r.diameterCircle,
          },
          sweep: sweep(C, p, n),
          note: FEET_NOTE,
        };
      },
    },

    perpendicular_chord: {
      describe:
        "Compare the page's hint chord with the original applet's collapsed U construction. The core puts the chord through F2 along the tangent direction, so its length is 2b and it is perpendicular to the diameter P2P'; its midpoint should be F2. The applet's own line-circle intersections instead land on P2 and P', and the core reports how far they are from those feet. Optional center, a, b, V, angleDegrees or T set the picture; samples (1 to 72, default 8) checks the length and the applet collapse around the ellipse.",
      args: '{"center":[250,225],"a":122,"b":56,"samples":8}',
      run: (args) => {
        const C = core();
        const p = picture(C, args);
        const g = measure(C, p.s);
        const r = reading(C, p.s, g);
        const n = intArg(args, "samples", 8, 1, 72);
        return {
          picture: {
            ellipse: r.ellipse, pointT: r.pointT,
            feet: r.feet, hintChord: r.hintChord,
          },
          sweep: sweep(C, p, n),
          note: CHORD_NOTE,
        };
      },
    },

    drag_and_toggles: {
      describe:
        "Run the page's own gestures through the core: a corner drag within 10 px of the board's middle is refused, a further drag mirrors the other corners about a centre that never moves, a dragged T is projected back onto the ellipse, a toggle flips a guide flag and Reset keeps those flags. Choose corner (V0 to V3, default V0), cornerPoint, dragT and toggle (names, hint or circle); the core re-measures both focal products after the drag and result() reports done because the picture changed.",
      args: '{"corner":"V0","cornerPoint":[100,300],"dragT":[390,190],"toggle":"hint"}',
      run: (args) => {
        const C = core();
        const p = picture(C, args);
        const start = p.s;
        const before = measure(C, start);
        const name = args.corner === undefined || args.corner === null ? "V0" : args.corner;
        if (typeof name !== "string" || !C.CORNERS.includes(name)) {
          throw new Error(`argument "corner" must be one of ${C.CORNERS.join(", ")}, got ${JSON.stringify(name)}`);
        }
        const index = C.CORNERS.indexOf(name);
        const near = { x: C.WIDTH / 2 + 1, y: C.HEIGHT / 2 + 1 };
        const refused = C.move(start, { type: "corner", name, point: near });
        const corner = start.V[index];
        const outward = {
          x: corner.x + Math.sign(corner.x - start.center.x) * 20,
          y: corner.y + Math.sign(corner.y - start.center.y) * 20,
        };
        const target = pointArg(args, "cornerPoint", outward);
        const movedCorner = C.move(start, { type: "corner", name, point: target });
        if (!movedCorner) throw new Error("the core refused that corner drag; choose a point away from the middle");
        const movedEllipse = C.ellipseFromCorners(movedCorner.V);
        const wantedT = pointArg(args, "dragT", C.ellipseAt(movedEllipse, C.START_ANGLE + 0.6));
        const projected = C.keepOnEllipse(movedEllipse, wantedT);
        if (!projected) throw new Error('argument "dragT" could not be projected onto the ellipse');
        const movedT = C.move(movedCorner, { type: "point", name: "T", point: wantedT });
        if (!movedT) throw new Error("the core refused the drag of T");
        const toggle = args.toggle === undefined || args.toggle === null ? "hint" : args.toggle;
        if (typeof toggle !== "string" || !C.TOGGLES.includes(toggle)) {
          throw new Error(`argument "toggle" must be one of ${C.TOGGLES.join(", ")}, got ${JSON.stringify(toggle)}`);
        }
        const key = toggle === "names" ? "showNames" : toggle === "hint" ? "showHint" : "showCircle";
        const toggled = C.move(movedT, { type: "toggle", name: toggle });
        if (!toggled) throw new Error("the core refused that toggle");
        const reset = C.move(toggled, { type: "reset" });
        if (!reset) throw new Error("the core refused Reset");
        const after = measure(C, toggled);
        return {
          guard: {
            guard: C.CENTRE_GUARD, boardMiddle: { x: C.WIDTH / 2, y: C.HEIGHT / 2 },
            requestedPoint: pt(near), refused: refused === null,
          },
          corner: {
            handle: name, from: pt(corner), requestedPoint: pt(target),
            accepted: true, to: pt(movedCorner.V[index]),
            centreBefore: pt(start.center), centreAfter: pt(movedCorner.center),
            centreFixed: C.dist(start.center, movedCorner.center) < TOL,
            halfAxesBefore: { a: r6(Math.abs(p.e.a)), b: r6(Math.abs(p.e.b)) },
            halfAxesAfter: { a: r6(Math.abs(movedEllipse.a)), b: r6(Math.abs(movedEllipse.b)) },
          },
          point: {
            requestedPoint: pt(wantedT), projectedPoint: pt(movedT.T),
            onEllipse: C.dist(movedT.T, projected) < TOL,
          },
          toggle: {
            name: toggle, from: movedT[key], to: toggled[key],
            moves: toggled.moves,
          },
          reset: {
            centre: pt(reset.center), corners: reset.V.map(pt), pointT: pt(reset.T),
            flagsKept: reset.showNames === toggled.showNames &&
              reset.showHint === toggled.showHint && reset.showCircle === toggled.showCircle,
            moves: reset.moves,
          },
          products: {
            before: reading(C, start, before).distances,
            after: reading(C, toggled, after).distances,
            bothHold: reading(C, toggled, after).products.hold,
          },
          result: C.result(toggled),
          note: MOVE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Product In Ellipse state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("missing saved Product In Ellipse state");
  const C = core();
  const opening = C.start({});
  const centre = pointArg(state, "center", opening.center);
  const V = cornersArg(state, "V", opening.V);
  const T = pointArg(state, "T", opening.T);
  const showNames = boolArg(state, "showNames", opening.showNames);
  const showHint = boolArg(state, "showHint", opening.showHint);
  const showCircle = boolArg(state, "showCircle", opening.showCircle);
  const moves = intArg(state, "moves", 0, 0, 1e9);

  const s = C.start({ center: centre, V, T, showNames, showHint, showCircle });
  s.moves = moves;
  const e = C.ellipseFromCorners(V);
  // The applet's KeepOnEllipse moves a point by its *screen* polar angle, so
  // applying it to T would move a point already on the ellipse. Check the
  // ellipse equation itself instead; the core builds the tangent from T.
  const ellipseResidual = ((T.x - e.center.x) / e.a) ** 2 + ((T.y - e.center.y) / e.b) ** 2 - 1;
  const echoed = {
    stateVersion,
    center: pt(centre), V: V.map(pt), T: pt(T),
    showNames, showHint, showCircle, moves,
    agreement: {
      centreMatchesCorners: C.dist(centre, e.center) < 1e-4,
      TOnEllipse: Number.isFinite(ellipseResidual) && Math.abs(ellipseResidual) < 1e-6,
      ellipseEquationResidual: sig(ellipseResidual),
    },
  };

  const g = C.compute(s);
  if (g.nan || !g.P || !g.hint) {
    return {
      ...echoed,
      collapsed: true,
      reading: null,
      note:
        "Track.state saves the centre, the four rectangle corners, the point T, the three guide flags and the move count. The core rebuilds the rectangle from its corners and finds that it has collapsed, so no tangent can be drawn; the page shows a hint asking for a corner to be dragged out.",
    };
  }
  return {
    ...echoed,
    collapsed: false,
    reading: reading(C, s, g),
    note:
      "Track.state saves the centre, the four rectangle corners, the point T, the three guide flags and the move count. The core rebuilds the picture from those fields, re-derives the foci and tangents and re-measures the two focal-distance products, the feet on the major circle and the hint chord. " +
      `${PRODUCT_NOTE} ${FEET_NOTE}`,
  };
}

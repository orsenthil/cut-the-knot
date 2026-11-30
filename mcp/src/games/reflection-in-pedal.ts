/*
 * run_game_logic actions and saved-position reader for Reflection In Pedal.
 *
 * The real core is reflection-in-pedal/reflection-in-pedal-core.js, copied into
 * src/generated/cores/ at build time. A triangle ABC and a point P are
 * draggable; the feet Pa, Pb, Pc of the perpendiculars from P form its pedal
 * triangle. The circle through A and the images of B in Pc and C in Pb has
 * centre A + P - O and radius OP, because it is the mirror, in the midpoint of
 * AP, of the circle centred at the circumcenter O through P; the same holds at
 * B and C. Reflecting Pa in the midpoint Ma of BC gives Ap, and P, Pa, Ap,
 * X = P + Ap - Pa form a rectangle whose midline passes through O, with X on
 * that circle. Every number below comes from the real core; the logic test
 * found no false claim on the cut-the-knot page. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number; valid?: boolean };
type Cache = { A: Circle | null; B: Circle | null; C: Circle | null };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  showNames: boolean; showMidpoints: boolean;
  showCircumcircles: boolean; showRectangles: boolean;
  moves: number; explored: boolean; cache: Cache | null;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  circle: Circle; circleP: Circle; O: Pt; OP: number;
  Pa: Pt; Pb: Pt; Pc: Pt;
  Ab: Pt; Ac: Pt; Ba: Pt; Bc: Pt; Ca: Pt; Cb: Pt;
  Am: Pt; Bm: Pt; Cm: Pt; Ma: Pt; Mb: Pt; Mc: Pt;
  Ap: Pt; Bp: Pt; Cp: Pt; X: Pt; Y: Pt; Z: Pt;
  CircleA: Circle | null; CircleB: Circle | null; CircleC: Circle | null;
  made: { A: boolean; B: boolean; C: boolean };
  candidate: { A: Circle | null; B: Circle | null; C: Circle | null };
};
type Core = {
  WIDTH: number; HEIGHT: number; HIT_RADIUS: number; PAD: number;
  HANDLES: string[]; OPTION_KEYS: string[]; DEFAULTS: Record<string, boolean>;
  dist(a: Pt, b: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  sub(a: Pt, b: Pt): Pt;
  add(a: Pt, b: Pt): Pt;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  midpoint(a: Pt, b: Pt): Pt;
  reflectPointInPoint(p: Pt, c: Pt): Pt;
  foot(p: Pt, a: Pt, b: Pt): Pt;
  initialPoints(): { A: Pt; B: Pt; C: Pt; P: Pt };
  clampPoint(p: Pt): Pt;
  geometry(s: State): Geometry;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

/* The bracket cast keeps the reader type-safe before the generated index has
 * picked up this core; once it has, the key resolves to the same module. */
const core = (): Core =>
  (cores as unknown as Record<string, Record<string, unknown>>)["reflection-in-pedal"]
    .ReflectionInPedalCore as unknown as Core;

/* Only printed values are rounded; every test uses the core's full precision. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const r6n = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? r6(v) : null;
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-8): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;
const near = (p: Pt, q: Pt, tol = 1e-8): boolean =>
  close(p.x, q.x, tol) && close(p.y, q.y, tol);

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point as { x, y } or [x, y]; omitted points keep the opening value. */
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

function requirePoint(args: Json, key: string): Pt {
  if (args[key] === undefined || args[key] === null) throw new Error(`missing required argument "${key}"`);
  return pointArg(args, key, { x: NaN, y: NaN });
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** One cached circle: null is allowed, a real one needs a centre and radius. */
function circleArg(v: unknown, label: string): Circle | null {
  if (v === undefined || v === null) return null;
  if (!isPlain(v)) throw new Error(`argument "cache.${label}" must be a circle or null`);
  const center = pointArg(v, "center", { x: NaN, y: NaN });
  const radius = Number(v.radius);
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new Error(`argument "cache.${label}" needs a positive finite radius`);
  }
  return { center, radius, valid: v.valid === true };
}

function cacheArg(args: Json, key: string, fallback: Cache | null): Cache | null {
  const v = args[key];
  if (v === undefined) return fallback;
  if (v === null) return null;
  if (!isPlain(v)) throw new Error(`argument "${key}" must be a cache object or null`);
  return { A: circleArg(v.A, "A"), B: circleArg(v.B, "B"), C: circleArg(v.C, "C") };
}

/** The circle as the saved/printed form, or null when it has no real centre. */
function circleView(c: Circle | null | undefined): { center: Pt | null; radius: number | null; valid: boolean } | null {
  if (!c || !Number.isFinite(c.radius) || !c.center || !Number.isFinite(c.center.x) || !Number.isFinite(c.center.y)) {
    return null;
  }
  return { center: pt(c.center), radius: r6(c.radius), valid: c.valid === true };
}

/** A real core state; omitted handles take the applet's opening positions. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, switches and a cache");
  const base = C.start();
  const opening = C.initialPoints();
  return {
    A: pointArg(args, "A", opening.A),
    B: pointArg(args, "B", opening.B),
    C: pointArg(args, "C", opening.C),
    P: pointArg(args, "P", opening.P),
    showNames: boolArg(args, "showNames", base.showNames),
    showMidpoints: boolArg(args, "showMidpoints", base.showMidpoints),
    showCircumcircles: boolArg(args, "showCircumcircles", base.showCircumcircles),
    showRectangles: boolArg(args, "showRectangles", base.showRectangles),
    moves: Math.trunc(numArg(args, "moves", 0)),
    explored: boolArg(args, "explored", false),
    cache: cacheArg(args, "cache", base.cache),
  };
}

/** Mirror a point in the *line* through a and b, using the core's own foot. */
const mirrorLine = (C: Core, p: Pt, a: Pt, b: Pt): Pt =>
  C.reflectPointInPoint(p, C.foot(p, a, b));

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const O = g.O, OP = g.OP;
  const circleA = g.CircleA, circleB = g.CircleB, circleC = g.CircleC;
  const radius = (c: Circle | null) => c && Number.isFinite(c.radius) ? c.radius : NaN;
  const radii = { A: radius(circleA), B: radius(circleB), C: radius(circleC) };
  const mirrors = {
    A: { x: s.A.x + s.P.x - O.x, y: s.A.y + s.P.y - O.y },
    B: { x: s.B.x + s.P.x - O.x, y: s.B.y + s.P.y - O.y },
    C: { x: s.C.x + s.P.x - O.x, y: s.C.y + s.P.y - O.y },
  };
  const defined = g.made.A && g.made.B && g.made.C;
  const radiusError = (c: Circle | null) =>
    c && defined ? Math.abs(c.radius - OP) / Math.max(1, OP) : NaN;
  const centreError = (c: Circle | null, m: Pt) =>
    c && defined ? C.dist(c.center, m) / Math.max(1, OP) : NaN;

  const footResidual = {
    Pa: Math.abs(C.dot(C.sub(g.Pa, s.P), C.sub(s.C, s.B))) / Math.max(1, C.dist(s.B, s.C)),
    Pb: Math.abs(C.dot(C.sub(g.Pb, s.P), C.sub(s.A, s.C))) / Math.max(1, C.dist(s.C, s.A)),
    Pc: Math.abs(C.dot(C.sub(g.Pc, s.P), C.sub(s.B, s.A))) / Math.max(1, C.dist(s.A, s.B)),
  };
  const max = (v: number[]) => Math.max(...v.filter(Number.isFinite));

  const triples = [
    { key: "A", f: g.Pa, r: g.Ap, x: g.X, m: g.Ma },
    { key: "B", f: g.Pb, r: g.Bp, x: g.Y, m: g.Mb },
    { key: "C", f: g.Pc, r: g.Cp, x: g.Z, m: g.Mc },
  ];
  const rectangles: Record<string, unknown> = {};
  for (const t of triples) {
    const reflected = mirrorLine(C, s.P, O, t.m);
    rectangles[t.key] = {
      foot: pt(t.f), image: pt(t.r), corner: pt(t.x),
      parallelogramResidual: sig(C.dist(C.add(s.P, t.r), C.add(t.f, t.x)) / Math.max(1, OP)),
      rightAngleResidual: sig(Math.abs(C.dot(C.sub(t.f, s.P), C.sub(t.r, t.f))) / Math.max(1, OP * OP)),
      onCircleResidual: sig((C.dist(O, t.x) - OP) / Math.max(1, OP)),
      midlineResidual: sig(Math.abs(C.cross(C.sub(C.midpoint(s.P, t.x), O), C.sub(C.midpoint(t.f, t.r), O))) / Math.max(1, OP * OP)),
      reflectedCorner: pt(reflected),
      reflectionResidual: sig(C.dist(t.x, reflected) / Math.max(1, OP)),
    };
  }
  const rect = (key: string, field: string): number => {
    const row = rectangles[key] as Record<string, number | null>;
    return row[field] ?? NaN;
  };
  const maxFoot = max(Object.values(footResidual));

  return {
    board: { width: C.WIDTH, height: C.HEIGHT, pad: C.PAD, hitRadius: C.HIT_RADIUS },
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    switches: {
      showNames: s.showNames, showMidpoints: s.showMidpoints,
      showCircumcircles: s.showCircumcircles, showRectangles: s.showRectangles,
    },
    circumcircle: { center: pt(O), radius: r6(g.circle.radius), valid: g.circle.valid },
    circleThroughP: { center: pt(g.circleP.center), radius: r6(g.circleP.radius) },
    OP: r6(OP),
    circles: { A: circleView(circleA), B: circleView(circleB), C: circleView(circleC) },
    radii: { A: r6n(radii.A), B: r6n(radii.B), C: r6n(radii.C) },
    mirrorCentres: { A: pt(mirrors.A), B: pt(mirrors.B), C: pt(mirrors.C) },
    made: { ...g.made },
    claims: {
      allThreeCirclesDefined: defined,
      radiiEqualOP: defined && [radii.A, radii.B, radii.C].every((r) => close(r, OP)),
      centresAreMirrors: defined && [circleA, circleB, circleC].every((c, i) =>
        !!c && near(c.center, [mirrors.A, mirrors.B, mirrors.C][i])),
      maxRadiusError: sig(max([radiusError(circleA), radiusError(circleB), radiusError(circleC)])),
      maxCentreError: sig(max([
        centreError(circleA, mirrors.A), centreError(circleB, mirrors.B), centreError(circleC, mirrors.C),
      ])),
      pedalFeetPerpendicular: maxFoot < 1e-8,
      maxFootResidual: sig(maxFoot),
      rectanglesValid: ["A", "B", "C"].every((k) =>
        Math.abs(rect(k, "parallelogramResidual")) < 1e-8 && Math.abs(rect(k, "rightAngleResidual")) < 1e-8),
      cornersOnCircleP: ["A", "B", "C"].every((k) => Math.abs(rect(k, "onCircleResidual")) < 1e-8),
      midlinesThroughO: ["A", "B", "C"].every((k) => Math.abs(rect(k, "midlineResidual")) < 1e-8),
      cornersAreReflections: ["A", "B", "C"].every((k) => Math.abs(rect(k, "reflectionResidual")) < 1e-8),
    },
    pedal: {
      feet: { Pa: pt(g.Pa), Pb: pt(g.Pb), Pc: pt(g.Pc) },
      images: {
        Ab: pt(g.Ab), Ac: pt(g.Ac), Ba: pt(g.Ba),
        Bc: pt(g.Bc), Ca: pt(g.Ca), Cb: pt(g.Cb),
      },
      midpoints: { Ma: pt(g.Ma), Mb: pt(g.Mb), Mc: pt(g.Mc) },
    },
    rectangles,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const CIRCLE_NOTE =
  "Drop perpendiculars from P to BC, CA and AB; their feet Pa, Pb, Pc form the pedal triangle. Reflect B in Pc and C in Pb: the circle through A and those two images is (Oa). Its centre is A + P - O, the mirror of the circumcircle O(P) in the midpoint of AP, so its radius is OP; the circles at B and C are the same construction at their midpoints. The logic test measured all three radii equal to OP at 798 positions and found no false claim on the page. Faithful applet limits: a defining point within one pixel keeps the previous circle, and a foot is dropped on the side line, not only the segment.";
const RECTANGLE_NOTE =
  "Ap is the reflection of Pa in the midpoint Ma of BC, so P, Pa, Ap and X = P + Ap - Pa are the corners of a rectangle: opposite corners share a midpoint and the angle at Pa is right. Since OMa is perpendicular to BC, O lies on the rectangle's midline, X lies on the circle centred at O through P, and X is the mirror of P in the line OM_a; the same holds for Y and Z. The logic test confirmed all three at 805 positions, including P outside the triangle.";
const INCENTER_NOTE =
  "For the incenter I, reflecting B in the line IC and then in the line IA lands on the same point as reflecting B once in the line through I and its pedal point Ic on AB: the two angle-bisector mirrors combine into one. The logic test checked this identity on 249 computed triangles; no claim on the cut-the-knot page failed.";
const MOVE_NOTE =
  "A point move {type:'point', name:'A'|'B'|'C'|'P', point:{x,y}} is clamped to the 12-pixel frame, a toggle flips one of the four checkbox fields, and Reset restores the opening points. Reset is a presentation addition - the applet has none - and keeps the four checkbox states just as the other illustrated ports do. The 5-pixel hit radius and the one-pixel circle guards are kept from the applet; the port draws larger SVG handles and only the letters that carry the argument so the picture stays readable on a phone.";
const PRESENTATION_NOTE =
  "No claim on the cut-the-knot page was false. The port adds a Reset button, clamps dragged handles inside the board and drops most auxiliary letters for phone readability, while keeping all dots and lines.";

export function actions(): GameActions {
  return {
    three_circles: {
      describe:
        "Rebuild the applet's opening picture (or pass A, B, C and P as {x,y} or [x,y]) and measure the three circles through a vertex and the two reflected images. Each radius equals OP and each centre equals the vertex plus P minus O, the mirror of O in the midpoint of that vertex-P segment, which is why the circles are congruent; the reading also reports the one-pixel guards, any stale circle kept from a supplied cache and honest notes on the presentation. No point, flag or cache argument is taken on trust: bad values are rejected.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: `${CIRCLE_NOTE} ${PRESENTATION_NOTE}` };
      },
    },

    pedal_rectangles: {
      describe:
        "Measure the pedal feet of P, the images Ap, Bp, Cp reflected in the side midpoints, and the three rectangle corners X = P + Ap - Pa (and siblings). The core confirms that P, foot, image and corner form a rectangle, that the corner lies on the circle centred at O through P, that O lies on the rectangle's midline, and that the corner is the mirror of P in the line through O and the side midpoint. Pass different A, B, C, P points to check any picture; residuals are scaled by OP and only rounded when printed.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: `${RECTANGLE_NOTE} ${PRESENTATION_NOTE}` };
      },
    },

    incenter_identity: {
      describe:
        "Put P at the incenter I of triangle ABC (override the vertices with A, B, C points if wanted), take Ic as the perpendicular foot from I to AB, then use the core's own foot and point-reflection helpers to mirror B first in the line IC then in the line IA. That two-step image equals a single reflection of B in the line I-Ic; the reading reports both points and the scaled residual. This is the page's angle-bisector remark, verified on 249 triangles with no counterexample.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const A = s.A, B = s.B, cVert = s.C;
        const a = C.dist(B, cVert), b = C.dist(cVert, A), c = C.dist(A, B);
        const perimeter = a + b + c;
        const area = Math.abs(C.cross(C.sub(B, A), C.sub(cVert, A)));
        if (!Number.isFinite(perimeter) || perimeter <= 0 || area < 1e-9) {
          throw new Error("the three vertices must form a non-degenerate triangle");
        }
        const I = {
          x: (a * A.x + b * B.x + c * cVert.x) / perimeter,
          y: (a * A.y + b * B.y + c * cVert.y) / perimeter,
        };
        if (!C.finite(I)) throw new Error("the incenter is not finite for these vertices");
        const Ic = C.foot(I, A, B);
        const twice = mirrorLine(C, mirrorLine(C, B, I, cVert), I, A);
        const once = mirrorLine(C, B, I, Ic);
        return {
          triangle: { A: pt(A), B: pt(B), C: pt(cVert) },
          incenter: pt(I),
          pedalPointOnAB: pt(Ic),
          afterTwoLineReflections: pt(twice),
          afterOneReflectionInIIc: pt(once),
          identityHolds: C.dist(twice, once) / Math.max(1, c) < 1e-8,
          scaledResidual: sig(C.dist(twice, once) / Math.max(1, c)),
          note: `${INCENTER_NOTE} ${PRESENTATION_NOTE}`,
        };
      },
    },

    move_picture: {
      describe:
        "Make one real core move from a stated picture and compare before with after. Use {type:'point', name:'P', point:[150,90]} to drag a handle (clamped to the board), {type:'toggle', key:'rectangles'} to flip a display switch, or {type:'reset'} for the port's Reset, which restores the opening points but keeps the four checkbox states; a bad type, handle, key or non-finite point is rejected. The reading checks that the three radii still equal OP after the move and that the play counts as done.",
      args: '{"type":"point","name":"P","point":[150,90]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const type = args.type === undefined || args.type === null ? "point" : args.type;
        if (type !== "point" && type !== "toggle" && type !== "reset") {
          throw new Error(`argument "type" must be "point", "toggle" or "reset", got ${JSON.stringify(type)}`);
        }
        let spec: Json;
        let requested: Pt | null = null;
        let clamped = false;
        if (type === "point") {
          const name = args.name;
          if (typeof name !== "string" || !C.HANDLES.includes(name)) {
            throw new Error(`argument "name" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(name)}`);
          }
          requested = requirePoint(args, "point");
          clamped = !near(C.clampPoint(requested), requested);
          spec = { type, name, point: requested };
        } else if (type === "toggle") {
          const key = args.key;
          if (typeof key !== "string" || !C.OPTION_KEYS.includes(key)) {
            throw new Error(`argument "key" must be one of ${C.OPTION_KEYS.join(", ")}, got ${JSON.stringify(key)}`);
          }
          spec = { type, key };
        } else {
          spec = { type };
        }
        const next = C.move(s, spec);
        if (!next) throw new Error("the core refused that move");
        const before = reading(C, s), after = reading(C, next);
        return {
          move: spec,
          clamped,
          requestedPoint: pt(requested),
          legalMoves: C.legalMoves(s).map((m) =>
            m.type === "point" ? `point:${m.name}` : m.type === "toggle" ? `toggle:${m.key}` : "reset"),
          before: { points: before.points, circles: before.circles, switches: before.switches, result: before.result },
          after: {
            points: after.points, circles: after.circles, switches: after.switches,
            radiiEqualOP: after.claims.radiiEqualOP,
            moves: after.moves, result: after.result,
          },
          note: MOVE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Reflection In Pedal state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const cache = s.cache;
  return {
    stateVersion,
    // The fields the page saves: four handles, four checkboxes, the counters
    // and the three circles the applet kept.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    showNames: s.showNames, showMidpoints: s.showMidpoints,
    showCircumcircles: s.showCircumcircles, showRectangles: s.showRectangles,
    moves: s.moves, explored: s.explored,
    cache: cache
      ? { A: circleView(cache.A), B: circleView(cache.B), C: circleView(cache.C) }
      : null,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four handles, the four checkbox flags, the counters and the three kept circles; the core rebuilds the pedal feet, the mirror centres and the three circles, then re-measures every claim. "
        + `${CIRCLE_NOTE} ${RECTANGLE_NOTE} ${PRESENTATION_NOTE}`,
    },
  };
}

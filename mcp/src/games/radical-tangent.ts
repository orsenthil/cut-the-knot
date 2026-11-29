/*
 * run_game_logic actions and saved-position reader for Radical Tangent.
 *
 * The real core is radical-tangent/radical-tangent-core.js, copied into
 * src/generated/cores/ at build time. P, Q, R and S ride on one circle, J is
 * PQ ∩ RS, and T is the free fifth point. Circles PQT and RST touch exactly
 * when T lies on the circle centred at J with radius √(JP·JQ) = √(JR·JS);
 * their common tangent at T then passes through J. The core's opening T sits
 * 20 applet pixels right of the base centre (scaled to board units), which is
 * not yet a touching point. Every length, flag and point below is measured by
 * that core; the page's inside/outside rule for the touch kind is checked
 * against the core's side-of-JT criterion. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number; valid?: boolean };
type State = {
  P: Pt; Q: Pt; R: Pt; S: Pt; T: Pt; center: Pt;
  showNames: boolean; showHint: boolean; moves: number; explored: boolean;
  pqCache: Circle | null; rsCache: Circle | null;
};
type Geometry = {
  base: { center: Pt; radius: number };
  j: Pt | null; jOK: boolean;
  pq: Circle | null; rs: Circle | null; locus: Circle | null;
  power: number; radius: number;
  centersDist: number; sum: number; difference: number;
  touch: boolean; external: boolean; internal: boolean;
  kind: "external" | "internal" | null;
  name: "I" | "T";
  tInside: boolean; JT2: number; JRJS: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_RADIUS: number; APPLET_RADIUS: number;
  SCALE: number; T_OFFSET: number; BASE_CENTER: Pt;
  HANDLES: string[]; TANGENCY_EPS: number; MAX_RADIUS: number; PARALLEL_EPS: number;
  dist(a: Pt, b: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  sub(a: Pt, b: Pt): Pt;
  cross(a: Pt, b: Pt): number;
  intersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  geometry(s: State): Geometry;
  start(options?: Json): State;
  legalMoves(s: State): unknown[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["radical-tangent"].RadicalTangentCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN;
const r6n = (v: number): number | null => Number.isFinite(v) ? r6(v) : null;
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleView = (c: Circle | null | undefined): { center: Pt | null; radius: number | null; valid: boolean } | null =>
  c && Number.isFinite(c.radius) && Number.isFinite(c.center.x) && Number.isFinite(c.center.y)
    ? { center: pt(c.center), radius: r6(c.radius), valid: c.valid === true }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** Dot of the radius to T with the direction of the tangent through J. */
const dot = (a: Pt, b: Pt): number => a.x * b.x + a.y * b.y;

const LOCUS_NOTE =
  "The radical axes of the base circle and the two new circles are PQ and RS, so they meet at J; the third radical axis (of the two new circles) must also pass through J. When the circles touch at T that axis is their common tangent, so JT² = JP·JQ = JR·JS. The right-hand side is fixed by P, Q, R and S, so the touching points form one circle centred at J with radius √(JP·JQ). Tangency here means the two centre distances agree with the sum or difference of the radii within the applet's scaled half-pixel tolerance.";
const KIND_NOTE =
  "The cut-the-knot page's last sentence is wrong: it says a touching point inside the base circle gives external touch and one outside gives internal touch. All four inside/outside × external/internal combinations occur. The real criterion is the side of line JT occupied by the chords: P and R on opposite sides of JT give external touch, on the same side give internal touch (the core's cross-product signs). Three faithful quirks: 'I' is only named when the circles are within half a pixel of touching, the opening T is not yet touching, and the picture has no applet Reset (the page's one keeps your checkbox choices).";
const OPENING_NOTE =
  "The applet's opening T is 20 canvas pixels right of the base-circle centre. The core scales that offset by its board radius over the applet's roughly 103.5-pixel radius, so T begins inside the base circle but off the locus: the two circles are not touching until T is dragged onto the circle around J. The hint box adds that guide circle and, on the next drag, slides T onto it.";
const HINT_NOTE =
  "The hint box is the applet's restriction of T to the locus: a drag is projected radially onto the circle centred at J with radius √(JP·JQ), so the circles touch and the common tangent goes through J. Without the hint the same requested point is accepted as-is and usually gives no touching circles. A changed picture marks the play explored; the game has no win or loss.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** Saved circles: null when the applet had no usable circle, else a real one. */
function cacheArg(args: Json, key: string, fallback: Circle | null): Circle | null {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (!isPlain(v)) throw new Error(`argument "${key}" must be a circle object or null`);
  const center = pointArg(v, "center", { x: NaN, y: NaN });
  const radius = Number(v.radius);
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(radius) || radius <= 0) {
    throw new Error(`argument "${key}" needs a finite centre and a positive radius`);
  }
  return { center, radius, valid: v.valid === true };
}

/** A real core state; omitted handles keep the page's opening positions. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, angles and switches");
  const base = C.start();
  const opening: Record<string, Pt> = { P: base.P, Q: base.Q, R: base.R, S: base.S, T: base.T };
  const opts: Json = {
    center: pointArg(args, "center", base.center),
    showNames: boolArg(args, "showNames", false),
    showHint: boolArg(args, "showHint", false),
  };
  for (const name of C.HANDLES) opts[name] = pointArg(args, name, opening[name]);
  const s = C.start(opts);
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = boolArg(args, "explored", false);
  s.pqCache = cacheArg(args, "pqCache", s.pqCache);
  s.rsCache = cacheArg(args, "rsCache", s.rsCache);
  return s;
}

/** Ask the real core to drag T onto the locus at an angle in degrees around J. */
function placeOnLocus(C: Core, s: State, angleDeg: number): State {
  if (!Number.isFinite(angleDeg)) throw new Error('argument "angleDeg" must be a finite number of degrees');
  const g = C.geometry(s);
  if (!g.jOK || !g.j || !g.locus) {
    throw new Error("PQ and RS are parallel, or the power is not positive, so there is no locus circle to place T on");
  }
  const rad = angleDeg * Math.PI / 180;
  const target = {
    x: g.j.x + g.locus.radius * Math.cos(rad),
    y: g.j.y + g.locus.radius * Math.sin(rad),
  };
  const next = C.move(s, { type: "point", name: "T", point: target });
  if (!next) throw new Error("the core refused to place T at that angle");
  return next;
}

function anglesArg(args: Json): number[] {
  const v = args.anglesDeg;
  if (v === undefined || v === null) return Array.from({ length: 36 }, (_, i) => i * 10);
  if (!Array.isArray(v) || v.length === 0 || v.length > 72) {
    throw new Error('argument "anglesDeg" must be an array of 1 to 72 angles in degrees');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`anglesDeg[${i}] is not a finite number`);
    return n;
  });
}

/** Everything the core can say about one picture, with only printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const j = g.jOK && g.j ? g.j : null;
  const v = j ? C.sub(s.T, j) : null;
  const cp = v && j ? C.cross(v, C.sub(s.P, j)) : NaN;
  const cr = v && j ? C.cross(v, C.sub(s.R, j)) : NaN;
  const sidesKnown = Math.abs(cp) > 1e-9 && Math.abs(cr) > 1e-9;
  const oppositeSides = sidesKnown ? cp * cr < 0 : null;
  const criterionKind = sidesKnown ? (oppositeSides ? "external" : "internal") : null;
  const dotPQ = g.touch && j && g.pq ? dot(C.sub(s.T, g.pq.center), C.sub(s.T, j)) : NaN;
  const dotRS = g.touch && j && g.rs ? dot(C.sub(s.T, g.rs.center), C.sub(s.T, j)) : NaN;
  const tangentThroughJ = g.touch && Math.abs(dotPQ) < 1e-6 && Math.abs(dotRS) < 1e-6;
  const pageClaimKind = g.touch ? (g.tInside ? "external" : "internal") : null;
  const pageClaimAgrees = pageClaimKind !== null && g.kind !== null ? pageClaimKind === g.kind : null;
  return {
    picture: {
      width: C.WIDTH, height: C.HEIGHT,
      base: { center: pt(s.center), radius: r6(C.BASE_RADIUS) },
      J: pt(j), jOK: g.jOK,
    },
    points: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R), S: pt(s.S), T: pt(s.T) },
    switches: { showNames: s.showNames, showHint: s.showHint },
    locus: {
      center: g.locus ? pt(g.locus.center) : null,
      radius: g.locus ? r6(g.locus.radius) : null,
      // Zero means T is on the circle of possible touching points.
      tDistanceMinusRadius: g.locus ? sig(C.dist(s.T, g.locus.center) - g.locus.radius) : null,
    },
    powers: {
      JPtimesJQ: r6n(g.power),
      JRtimesJS: r6n(g.JRJS),
      JT2: r6n(g.JT2),
      JT2MinusPower: sig(g.JT2 - g.power),
      JRJSminusJPJQ: sig(g.JRJS - g.power),
    },
    circles: {
      pq: circleView(g.pq), rs: circleView(g.rs),
      centersDist: r6n(g.centersDist),
      sum: r6n(g.sum), difference: r6n(g.difference),
      externalWithinEps: g.external, internalWithinEps: g.internal,
      tangencyEpsilon: r6(C.TANGENCY_EPS),
    },
    tangency: {
      touches: g.touch,
      name: g.name,
      kind: g.kind,
      insideBaseCircle: g.tInside,
      tangentThroughJ,
      radiusDotPQ: sig(dotPQ), radiusDotRS: sig(dotRS),
    },
    sides: {
      crossJP: sig(cp), crossJR: sig(cr),
      oppositeSides,
      criterionKind,
      criterionMatchesCore: g.kind !== null && criterionKind !== null ? criterionKind === g.kind : null,
    },
    pageClaim: { predictedKind: pageClaimKind, agreesWithCore: pageClaimAgrees },
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    opening_picture: {
      describe:
        "Rebuild the applet's opening picture with the real core and report J = PQ ∩ RS, the equal powers JP·JQ = JR·JS, the locus circle centred at J with radius √power, and where T begins. The opening T is 20 applet pixels right of the base-circle centre scaled by the core's board factor, so it sits inside the base circle but off the locus and the two circles do not touch; pass points or switches to measure a different picture.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s);
        return {
          ...reading(C, s),
          openingOffset: {
            appletPixels: r6(C.T_OFFSET / C.SCALE),
            scale: r6(C.SCALE),
            boardUnits: r6(C.T_OFFSET),
            measuredFromCentre: r6(C.dist(s.T, s.center)),
            baseRadius: r6(C.BASE_RADIUS),
            locusRadius: g.locus ? r6(g.locus.radius) : null,
          },
          note: `${OPENING_NOTE} ${LOCUS_NOTE}`,
        };
      },
    },

    tangent_circle: {
      describe:
        "Place T at 'angleDeg' degrees around J on the circle of radius √(JP·JQ) (default 170°, one of the page's own examples) using the core's own point move, then measure the picture. JT² = JP·JQ = JR·JS, the two circles touch at T, each circle's radius is perpendicular to JT so the common tangent goes through J, and the core names the point I; the reading also compares the page's inside/outside rule with the side-of-JT criterion. Handles and the two switches may be passed instead of the opening positions.",
      args: '{"angleDeg":170}',
      run: (args) => {
        const C = core();
        const angleDeg = numArg(args, "angleDeg", 170);
        const s = placeOnLocus(C, readState(C, args), angleDeg);
        return {
          ...reading(C, s),
          placement: { angleDeg: r6(angleDeg), via: "core.move of T onto the locus around J" },
          note: `${LOCUS_NOTE} ${KIND_NOTE}`,
        };
      },
    },

    touch_kind: {
      describe:
        "Sweep T around the locus circle (default every 10 degrees, or pass 'anglesDeg') and cross-tabulate whether T lies inside the base circle against the core's external/internal touch kind. All four combinations occur, so the page's claim that inside means external touch is false; the core's criterion — P and R on opposite sides of JT for external touch, on the same side for internal — holds at every touching position. Each row reports the core's kind, the page's predicted kind and the cross-product signs.",
      args: '{}',
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const angles = anglesArg(args);
        const rows = angles.map((deg) => {
          const r = reading(C, placeOnLocus(C, base, deg));
          return {
            angleDeg: r6(deg),
            T: r.points.T,
            insideBaseCircle: r.tangency.insideBaseCircle,
            kind: r.tangency.kind,
            pageClaimKind: r.pageClaim.predictedKind,
            pageClaimAgrees: r.pageClaim.agreesWithCore,
            crossJP: r.sides.crossJP,
            crossJR: r.sides.crossJR,
            criterionMatchesCore: r.sides.criterionMatchesCore,
          };
        });
        const combinations: Record<string, number> = {};
        for (const row of rows) {
          const key = `${row.insideBaseCircle ? "inside" : "outside"}/${row.kind ?? "none"}`;
          combinations[key] = (combinations[key] ?? 0) + 1;
        }
        const touching = rows.filter((row) => row.kind !== null);
        const counterexamples = rows.filter((row) => row.pageClaimAgrees === false);
        const sideExceptions = touching.filter((row) => row.criterionMatchesCore !== true);
        return {
          sampled: rows.length,
          touching: touching.length,
          combinations,
          fourCombinationsOccur: ["inside/external", "inside/internal", "outside/external", "outside/internal"]
            .every((key) => (combinations[key] ?? 0) > 0),
          pageClaimCounterexamples: counterexamples,
          pageClaimFailures: counterexamples.length,
          sideCriterionExceptions: sideExceptions.length,
          rows,
          note: KIND_NOTE,
        };
      },
    },

    hint_drag: {
      describe:
        "Ask the core to move T toward 'point' with the hint box on (pass 'showHint': false for an unrestricted drag) and report the position it actually takes. With the hint on the core slides T radially onto the circle centred at J with radius √(JP·JQ), so JT² equals the power and the circles touch; without it T takes the requested point and usually does not touch. A changed picture counts as explored; this demonstration has no win or loss.",
      args: '{"showHint":true,"point":[220,200]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const point = requirePoint(args, "point");
        const next = C.move(s, { type: "point", name: "T", point });
        if (!next) throw new Error("the core refused that drag of T");
        const before = reading(C, s);
        const after = reading(C, next);
        return {
          showHint: s.showHint,
          requestedPoint: pt(point),
          before: {
            T: before.points.T,
            distanceMinusLocusRadius: before.locus.tDistanceMinusRadius,
            touches: before.tangency.touches,
          },
          after: {
            T: after.points.T,
            distanceMinusLocusRadius: after.locus.tDistanceMinusRadius,
            touches: after.tangency.touches,
            kind: after.tangency.kind,
            powers: after.powers,
            moves: after.moves,
            result: after.result,
          },
          snappedToLocus: s.showHint && after.locus.tDistanceMinusRadius !== null &&
            Math.abs(after.locus.tDistanceMinusRadius) < 1e-6,
          note: HINT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Radical Tangent state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saves: five handles, base centre, two checkboxes,
    // the move and explored counters, and the two kept circle caches.
    P: pt(s.P), Q: pt(s.Q), R: pt(s.R), S: pt(s.S), T: pt(s.T),
    center: pt(s.center),
    showNames: s.showNames, showHint: s.showHint,
    moves: s.moves, explored: s.explored,
    pqCache: circleView(s.pqCache), rsCache: circleView(s.rsCache),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the five handles, the base centre, both checkbox flags, the counters and the two circle caches; the core rebuilds J = PQ ∩ RS, the locus circle around J with radius √(JP·JQ), and the circles PQT and RST, then re-measures the powers, tangency, common tangent and touch kind. "
        + `${LOCUS_NOTE} ${KIND_NOTE}`,
    },
  };
}

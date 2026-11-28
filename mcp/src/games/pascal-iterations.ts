/*
 * run_game_logic actions and saved-position reader for Pascal Iterations.
 *
 * The real core is pascal-iterations/pascal-iterations-core.js, copied into
 * src/generated/cores/ at build time. Starting from A (the core's X) on the
 * circle, six chords hop around it through P, Q, R, P, Q, R, giving
 * A, B', C, A', B, C', X. The page asks when X comes back to A: in exact
 * geometry exactly when P, Q, R lie on one line (Pascal's theorem and its
 * converse), and at the applet's two-pixel tolerance approximately. Every
 * number below is measured by that core, including its one-pixel Other()
 * rule and two-pixel Finished() rule. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  center: Pt;
  radius: number;
  P: Pt;
  Q: Pt;
  R: Pt;
  X: Pt;
  angle: number;
  showNames: boolean;
  explored: boolean;
};
type Compute = { points: Pt[]; finished: boolean; collinear: boolean; cross: number };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CENTER: Pt;
  RADIUS: number;
  P_CENTER: Pt;
  P_RADIUS: number;
  OPEN_ANGLES: number[];
  OPEN_A_ANGLE: number;
  HANDLES: string[];
  NAMES: string[];
  OTHER_EPS: number;
  COINCIDE_EPS: number;
  MARGIN: number;
  copy(p: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  clamp(v: number, lo: number, hi: number): number;
  finite(p: Pt | null | undefined): boolean;
  pointOnCircle(c: Pt, r: number, angle: number): Pt;
  clampPoint(p: Pt, name: string): Pt | null;
  fromPoints(o: Partial<State>): State;
  start(options?: Json): State;
  intersections(s: State, Y: Pt, S: Pt): Pt[];
  other(I: Pt[], Y: Pt): Pt;
  chain(s: State): Pt[];
  cross(P: Pt, Q: Pt, R: Pt): number;
  collinear(s: State): boolean;
  coincide(a: Pt, b: Pt): boolean;
  compute(s: State): Compute;
  legalMoves(): { handles: string[]; toggles: string[] };
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  describe(s: State): string;
};

const core = (): Core => cores["pascal-iterations"].PascalIterationsCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const CONSTRUCTION_NOTE =
  "The six hops use handle index (points.length + 2) mod 3 of [P, Q, R], so the order is P, Q, R, P, Q, R; each new point is the other meeting of that line with the circle. The page calls the starting point A, which is the core's X field; the closing point is also called X.";
const THEOREM_NOTE =
  "X = A iff P, Q, R are collinear, in exact geometry: for the hexagon A, B', C, A', B, C' the crossings of AB' with A'B (P), B'C with BC' (Q) and CA' with C'A (R') lie on a line by Pascal's theorem. If X = A then R' = R, so P, Q, R are collinear; conversely collinearity forces R' = R and then X = A. The core's signedDoubleArea is the doubled area of PQR (zero on one line), exactlyCollinear uses its own tolerance, and finishedWithin2px is the applet's draw-time test.";
const PIXEL_NOTE =
  "Two applet pixel rules survive in the core: Other() picks intersections[1] only when intersections[0] is within OTHER_EPS (1 pixel) of the current point, and Finished() accepts A = X at under COINCIDE_EPS (2 pixels). A nearly collinear P, Q, R can therefore light up as finished, and an exactly collinear set can leave X about a pixel short; the page's claim is exact in geometry and approximate on screen.";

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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state; omitted fields keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const opening = C.start({});
  const radius = numArg(args, "radius", opening.radius);
  if (!(radius > 0)) throw new Error(`argument "radius" must be positive, got ${JSON.stringify(args.radius)}`);
  const showNames = args.showNames === undefined || args.showNames === null
    ? opening.showNames : !!args.showNames;
  const explored = args.explored === undefined || args.explored === null
    ? opening.explored : !!args.explored;
  return C.fromPoints({
    center: pointArg(args, "center", opening.center),
    radius,
    P: pointArg(args, "P", opening.P),
    Q: pointArg(args, "Q", opening.Q),
    R: pointArg(args, "R", opening.R),
    X: pointArg(args, "X", opening.X),
    angle: numArg(args, "angle", opening.angle),
    showNames,
    explored,
  });
}

/** The handle used by hop k, straight from the core's (length + 2) mod 3 rule. */
const viaAt = (C: Core, k: number): string => C.HANDLES[(k + 3) % 3];

/** Everything the chord and closure actions say about one picture. */
function reading(C: Core, s: State) {
  const out = C.compute(s);
  const distanceAtoX = C.dist(out.points[0], out.points[6]);
  return {
    circle: { center: pt(s.center), radius: r6(s.radius) },
    handles: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R), A: pt(s.X) },
    steps: C.NAMES.slice(0, 6).map((name, k) => ({
      step: k + 1, from: name, via: viaAt(C, k), to: C.NAMES[k + 1],
    })),
    points: C.NAMES.map((name, i) => ({
      name,
      point: pt(out.points[i]),
      onCircle: Math.abs(C.dist(out.points[i], s.center) - s.radius) < 1e-6,
    })),
    distanceAtoX: r6(distanceAtoX),
    coincideEpsilon: C.COINCIDE_EPS,
    finished: out.finished,
    collinear: out.collinear,
    signedDoubleArea: sig(out.cross),
    result: C.result(s),
    description: C.describe(s),
  };
}

/** The closure tests used by closes_iff_collinear, all measured by the core. */
function closure(C: Core, s: State) {
  const out = C.compute(s);
  return {
    R: pt(s.R),
    signedDoubleArea: sig(out.cross),
    exactlyCollinear: out.collinear,
    distanceAtoX: r6(C.dist(out.points[0], out.points[6])),
    finishedWithin2px: out.finished,
  };
}

/** SAVED_ARGS is the position the real page wrote to porting/live-fixtures/. */
const SAVED_ARGS =
  '{"center":{"x":300,"y":275},"radius":183.33333333333334,' +
  '"P":{"x":335.54761904761904,"y":318.51609679618224},' +
  '"Q":{"x":215.49354509504607,"y":298.0526323372082},' +
  '"R":{"x":331.547619047619,"y":159.74477276903514},' +
  '"X":{"x":391.22135878014996,"y":434.0275913589031},' +
  '"angle":1.05,"showNames":true,"explored":true}';

export function actions(): GameActions {
  return {
    six_chords: {
      describe:
        "Take the picture saved by the page (or supply center/radius, the points P, Q, R and X, angle, showNames and explored) and run the real Pascal Iterations core's six chord hops from A = X through P, Q, R, P, Q, R to B', C, A', B, C' and back to X. It reports every point, whether it lies on the circle, the A-to-X distance and the core's finished, collinear and doubled-area readings, so a tutor can show the exact construction the page draws. Omitted points use the page's opening positions; a nonpositive radius or a non-finite point is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: `${CONSTRUCTION_NOTE} ${THEOREM_NOTE} ${PIXEL_NOTE}`,
        };
      },
    },

    closes_iff_collinear: {
      describe:
        "Test the page's 'X = A iff P, Q, R are collinear' with the real core: read the saved or supplied picture, then move R to the midpoint of PQ (exactly on the line) and half a pixel perpendicular off that line. Compare the core's signed doubled area, exact collinearity, A-to-X distance and two-pixel finished flag in all three cases, which shows both Pascal's theorem and the pixel blur at the page's threshold. P and Q must be distinct, otherwise the line PQ is undefined.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const mid = { x: (s.P.x + s.Q.x) / 2, y: (s.P.y + s.Q.y) / 2 };
        const dx = s.Q.x - s.P.x, dy = s.Q.y - s.P.y;
        const length = Math.hypot(dx, dy);
        if (!(length > 0)) {
          throw new Error("P and Q coincide, so the line PQ (and its perpendicular) is undefined");
        }
        const onLine = C.move(s, { type: "point", name: "R", point: mid });
        const offLine = C.move(s, {
          type: "point", name: "R",
          point: { x: mid.x - (0.5 * dy) / length, y: mid.y + (0.5 * dx) / length },
        });
        if (!onLine || !offLine) throw new Error("the core refused to move R onto the line PQ");
        return {
          given: closure(C, s),
          rAtMidpointOfPQ: closure(C, onLine),
          rHalfPixelOffPQ: closure(C, offLine),
          offsetPixels: 0.5,
          coincideEpsilon: C.COINCIDE_EPS,
          note: `${THEOREM_NOTE} ${PIXEL_NOTE}`,
        };
      },
    },

    pixel_thresholds: {
      describe:
        "Inspect the applet's one-pixel and two-pixel rules on the real core: for each of the six chords it reports both circle intersections, which root Other() actually takes and how far each root is from the current point, then compares the final A-to-X distance with Finished()'s 2-pixel limit. It also checks that the reconstructed hops match the core's own chain, so the tutor can explain why a nearly tangent chord can stall and why a near miss still reads as closed. Points and options may be supplied as in six_chords; omitted fields use the saved page picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const out = C.compute(s);
        let Y = s.X;
        let chainMatchesCore = true;
        const steps = [];
        for (let k = 0; k < 6; k++) {
          const via = viaAt(C, k) as "P" | "Q" | "R";
          const I = C.intersections(s, Y, s[via]);
          const next = C.other(I, Y);
          if (C.dist(next, out.points[k + 1]) > 1e-9) chainMatchesCore = false;
          steps.push({
            step: k + 1,
            from: C.NAMES[k],
            via,
            to: C.NAMES[k + 1],
            firstRoot: pt(I[0]),
            secondRoot: pt(I[1]),
            firstRootDistance: r6(C.dist(I[0], Y)),
            secondRootDistance: r6(C.dist(I[1], Y)),
            rootTaken: C.dist(next, I[0]) < 1e-9 ? "first" : "second",
            otherRuleTriggered: C.dist(I[0], Y) < C.OTHER_EPS,
            newPoint: pt(next),
          });
          Y = next;
        }
        return {
          otherEpsilon: C.OTHER_EPS,
          coincideEpsilon: C.COINCIDE_EPS,
          steps,
          chainMatchesCore,
          a: pt(out.points[0]),
          x: pt(out.points[6]),
          distanceAtoX: r6(C.dist(out.points[0], out.points[6])),
          finished: out.finished,
          note: `${CONSTRUCTION_NOTE} ${PIXEL_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pascal Iterations state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The whole position the page saved; the page calls the core's X point A.
    center: pt(s.center),
    radius: r6(s.radius),
    P: pt(s.P),
    Q: pt(s.Q),
    R: pt(s.R),
    X: pt(s.X),
    angle: r6(s.angle),
    showNames: s.showNames,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the whole core position: the circle's centre and radius, the three draggable points P, Q, R, the starting point X (called A on the page), the opening angle, the Show names flag and the explored flag. The core rebuilds the six chords, checks that all seven points lie on the circle, and measures the A-to-X distance, the doubled area of PQR and the applet's finished flag. "
        + `${CONSTRUCTION_NOTE} ${THEOREM_NOTE} ${PIXEL_NOTE}`,
    },
  };
}

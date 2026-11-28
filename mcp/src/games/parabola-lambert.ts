/*
 * run_game_logic actions and saved-position reader for Two Tangents to Parabola.
 *
 * The real core is parabola-lambert/parabola-lambert-core.js, copied into
 * src/generated/cores/ at build time. Two sliders put A and B on a parabola
 * (a = 60, vertex (280, 340) in a 560 x 500 board); their tangents meet at S,
 * F is the focus, A' and B' are the feet on the directrix y = 400. `compute`
 * is the pixel-rounded applet picture, `ideal` the exact curve and `measures`
 * the residuals of the page's five claims. Every number here comes from those
 * core functions; only the printing is rounded. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Tangent = { p: Pt; q: Pt };
type State = {
  t1: number; t2: number;
  showNames: boolean; showAngles: boolean; showCircle: boolean;
  moves: number; explored: boolean;
};
type Compute = {
  t1: number; t2: number; A: Pt; B: Pt; AT: Pt; BT: Pt;
  tangentA: Tangent; tangentB: Tangent;
  F: Pt; AP: Pt; BP: Pt; S: Pt; circle: Circle;
  directrixY: number; vertex: Pt;
};
type Ideal = { A: Pt; B: Pt; AP: Pt; BP: Pt; F: Pt; S: Pt; circle: Circle };
type Measures = {
  circumradiusSpread: number; angle1Spread: number; angle2Spread: number;
  triangleSpread: number; fOnAB: number; sOnAprimeBprime: number;
  tangentDot: number; asb: number; tangentBisect: number;
  centralAngleGap: number; ideal: Ideal;
};
type Core = {
  WIDTH: number; HEIGHT: number; A: number; DH: number; DT: number;
  T_MIN: number; T_MAX: number; STEP: number;
  FLAGS: string[]; DEFAULTS: State;
  start(options?: Json): State;
  compute(s: State): Compute;
  ideal(s: State): Ideal;
  measures(s: State): Measures;
  angle(p: Pt, v: Pt, q: Pt): number;
  tangentAt(t: number): Tangent;
  clampT(t: number): number;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["parabola-lambert"].ParabolaLambertCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null =>
  Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt): { x: number | null; y: number | null } => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const distance = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

const EXACT_TOL = 1e-8;
const CONDITION_TOL = 1e-7;

const LAMBERT_NOTE =
  "Lambert's claims, measured on the exact parabola: S is the circumcentre of A'B'F, so SF = SA' = SB'; angle FAS = angle FA'B' = angle FSB and angle FBS = angle FB'A' = angle FSA; triangles BFS, SFA and B'FA' are similar. The core reports the spread (largest minus smallest) of each equal-length or equal-angle triple, and of the three triangles' side ratios; all vanish to floating-point precision off the degenerate case where A and B coincide. The proof's tangent at A is the perpendicular bisector of FA', and the central angle FSB' is twice the inscribed angle FA'B' (allowing a reflex central angle); both residuals come from the core. On the applet's pixel-rounded drawing S can sit a little away from the drawn circumcentre when A and B are close — that is rounding, not a failure of the claim.";
const CROSSING_NOTE =
  "The tangents at slider values t and u have slopes -t/(2a) and -u/(2a), with a = 60, and meet at ((t+u)/2, 340 - t*u/240). The core's compute() intersects the pixel-rounded tangent segments actually drawn, while ideal() gives the smooth-curve crossing; both crossings and their distances from the directrix y = 400 are reported. The three checkboxes only change what is painted and never change a measurement. When the two slider values are equal the tangents coincide, so the core reports no finite crossing and that case is rejected.";
const ORTHOPTIC_NOTE =
  "The orthoptic property: the focus F lies on the chord AB exactly when S lies on the directrix, and then the tangents are perpendicular and angle ASB = 90 degrees. Both conditions reduce to t*u = -4a^2 = -14400, which the applet's 10-unit slider lattice meets in 14 ordered pairs. The core measures the signed distance from F to AB and the excess height of S over the directrix (both divided by the picture's scale), the cosine of the angle between the tangent directions, and the angle ASB at each pair; the scan also checks that no other pair passes those tests. The drawn crossing can miss the directrix by a fraction of a pixel because the point heights are rounded to whole pixels.";
const RANGE_NOTE =
  "Both sliders are integers from -250 to 260 starting at 180 and -130. A supplied value is snapped to the 10-unit lattice and clamped into that range; non-numeric values and non-boolean checkboxes are rejected.";

/** The page's own core state; omitted fields keep its opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with slider values t1 and t2");
  const s = C.start({
    t1: C.clampT(num(args, "t1", C.DEFAULTS.t1)),
    t2: C.clampT(num(args, "t2", C.DEFAULTS.t2)),
  });
  const switches = s as unknown as Json;
  for (const name of C.FLAGS) {
    const v = args[name];
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`argument "${name}" must be a boolean, got ${JSON.stringify(v)}`);
    }
    if (typeof v === "boolean") switches[name] = v;
  }
  s.moves = Math.trunc(num(args, "moves", 0));
  s.explored = args.explored === true;
  if (s.t1 === s.t2) {
    throw new Error("the two tangents coincide at equal slider values; choose different t1 and t2");
  }
  return s;
}

/** The three named angles of each claim, as the core's angle() measures them. */
function angleTriples(C: Core, m: Measures) {
  const { A, B, AP, BP, F, S } = m.ideal;
  return {
    first: [C.angle(F, A, S), C.angle(F, AP, BP), C.angle(F, S, B)],
    second: [C.angle(F, B, S), C.angle(F, BP, AP), C.angle(F, S, A)],
    asb: C.angle(A, S, B),
  };
}

const SAVED_ARGS =
  '{"t1":190,"t2":-130,"showNames":false,"showAngles":false,"showCircle":false,' +
  '"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    lambert_claims: {
      describe:
        "At slider values t1 and t2 (integers from -250 to 260 on a 10-unit lattice, defaults 180 and -130; other fields are the page's three checkboxes, move count and explored flag), measure Lambert's claims with the real core: S is the circumcentre of A'B'F, the two triples of equal angles, the similar triangles BFS, SFA, B'FA', the tangent bisecting FA' and the doubled central angle. Reports the exact radii, angles and residuals alongside the pixel-rounded crossing and circumcentre from the drawn picture, so a small drawn offset can be told apart from a real failure. Equal slider values are rejected because the tangents then coincide.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const m = C.measures(s);
        const i = m.ideal;
        const angles = angleTriples(C, m);
        const radii = [distance(i.S, i.F), distance(i.S, i.AP), distance(i.S, i.BP)];
        const spread = (xs: number[]): number => Math.max(...xs) - Math.min(...xs);
        return {
          sliders: { t1: s.t1, t2: s.t2 },
          switches: { showNames: s.showNames, showAngles: s.showAngles, showCircle: s.showCircle },
          drawn: {
            A: pt(g.A), B: pt(g.B), crossingS: pt(g.S),
            circumcentre: pt(g.circle.center), radius: r6(g.circle.radius),
            crossingMinusCentre: r6(distance(g.S, g.circle.center)),
            directrixY: r6(g.directrixY),
          },
          exact: {
            A: pt(i.A), B: pt(i.B), F: pt(i.F), footA: pt(i.AP), footB: pt(i.BP),
            crossingS: pt(i.S), circumcentre: pt(i.circle.center), radius: r6(i.circle.radius),
            distancesFromS: { toF: r6(radii[0]), toFootA: r6(radii[1]), toFootB: r6(radii[2]) },
            angleFAS_FApBp_FSB: angles.first.map(r6),
            angleFBS_FBpAp_FSA: angles.second.map(r6),
          },
          residuals: {
            radiusSpread: sig(m.circumradiusSpread),
            firstAngleSpreadDeg: sig(m.angle1Spread),
            secondAngleSpreadDeg: sig(m.angle2Spread),
            triangleRatioSpread: sig(m.triangleSpread),
            tangentBisectorError: sig(m.tangentBisect),
            doubledAngleGapDeg: sig(m.centralAngleGap),
          },
          exactTolerance: EXACT_TOL,
          claims: {
            circumcentre: m.circumradiusSpread < EXACT_TOL,
            equalAngles:
              m.angle1Spread < EXACT_TOL && m.angle2Spread < EXACT_TOL &&
              spread(angles.first) < EXACT_TOL && spread(angles.second) < EXACT_TOL,
            similarTriangles: m.triangleSpread < EXACT_TOL,
            tangentBisectsFAprime: m.tangentBisect < EXACT_TOL,
            centralAngleIsDouble: m.centralAngleGap < EXACT_TOL,
          },
          result: C.result(s),
          note: `${LAMBERT_NOTE} ${RANGE_NOTE}`,
        };
      },
    },

    orthoptic_pairs: {
      describe:
        "Scan every ordered pair of the two sliders' 10-unit lattice (-250 to 260) with the real core and find where F lies on AB and S lies on the directrix — the orthoptic pairs where the tangents meet at a right angle. Reports each pair's measured signed distances, tangent-direction dot product and angle ASB, and checks the 'exactly when' by confirming no other pair passes the tests. The condition t*u = -4a^2 = -14400 is the page's equation; the numbers printed are measured by the core, not assumed from it.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object (no arguments needed)");
        const C = core();
        const product = -4 * C.A * C.A;
        const directrixY = C.compute(C.start()).directrixY;
        const pairs: Json[] = [];
        let equivalence = true;
        let allRightAngles = true;
        for (let t1 = C.T_MIN; t1 <= C.T_MAX; t1 += C.STEP) {
          for (let t2 = C.T_MIN; t2 <= C.T_MAX; t2 += C.STEP) {
            const s = C.start({ t1, t2 });
            const m = C.measures(s);
            const byEquation = t1 * t2 === product;
            const byMeasurement =
              Math.abs(m.fOnAB) < CONDITION_TOL && Math.abs(m.sOnAprimeBprime) < CONDITION_TOL;
            if (byEquation !== byMeasurement) equivalence = false;
            if (!byMeasurement) continue;
            const drawn = C.compute(s);
            if (Math.abs(m.asb - 90) > CONDITION_TOL) allRightAngles = false;
            pairs.push({
              t1, t2,
              focusOnAB: sig(m.fOnAB),
              crossingAboveDirectrix: sig(m.sOnAprimeBprime),
              tangentDirectionDot: sig(m.tangentDot),
              angleASBDeg: r6(m.asb),
              exactCrossing: pt(m.ideal.S),
              drawnCrossing: pt(drawn.S),
              drawnCrossingAboveDirectrix: r6(drawn.S.y - directrixY),
            });
          }
        }
        return {
          focalParameter: C.A,
          conditionProduct: product,
          sliderRange: { min: C.T_MIN, max: C.T_MAX, step: C.STEP },
          directrixY: r6(directrixY),
          tolerance: CONDITION_TOL,
          pairs,
          count: pairs.length,
          conditionsMatchEquation: equivalence,
          allRightAngles,
          note: `${ORTHOPTIC_NOTE} ${RANGE_NOTE}`,
        };
      },
    },

    tangent_crossing: {
      describe:
        "For slider values t1 and t2 (defaults 180 and -80, the page's right-angle example), report where the two tangents meet: the drawn crossing from intersecting the applet's tangent segments, the exact smooth-curve crossing, both distances from the directrix, the two tangent slopes and their product, the angle ASB, and the core's measurements of whether F lies on AB and S on the directrix. A product of slopes near -1 and a right angle mark the orthoptic case; the pixel-rounded drawn crossing can miss the directrix by a fraction of a pixel there.",
      args: '{"t1":180,"t2":-80}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const m = C.measures(s);
        const ta = C.tangentAt(s.t1);
        const tb = C.tangentAt(s.t2);
        const slopeA = (ta.q.y - ta.p.y) / (ta.q.x - ta.p.x);
        const slopeB = (tb.q.y - tb.p.y) / (tb.q.x - tb.p.x);
        const onDirectrix = Math.abs(m.sOnAprimeBprime) < CONDITION_TOL;
        const focusOnAB = Math.abs(m.fOnAB) < CONDITION_TOL;
        return {
          sliders: { t1: s.t1, t2: s.t2 },
          switches: { showNames: s.showNames, showAngles: s.showAngles, showCircle: s.showCircle },
          focus: pt(g.F), footA: pt(g.AP), footB: pt(g.BP),
          directrixY: r6(g.directrixY), vertex: pt(g.vertex),
          tangents: {
            A: { onCurve: pt(ta.p), along: pt(ta.q), slope: r6(slopeA) },
            B: { onCurve: pt(tb.p), along: pt(tb.q), slope: r6(slopeB) },
            slopeProduct: r6(slopeA * slopeB),
            directionDot: sig(m.tangentDot),
          },
          drawn: {
            crossing: pt(g.S),
            distanceFromDirectrix: r6(g.S.y - g.directrixY),
          },
          exact: {
            crossing: pt(m.ideal.S),
            distanceFromDirectrix: r6(m.ideal.S.y - g.directrixY),
            angleASBDeg: r6(m.asb),
            focusOnAB: sig(m.fOnAB),
            crossingAboveDirectrix: sig(m.sOnAprimeBprime),
          },
          onDirectrix,
          orthoptic: onDirectrix && focusOnAB,
          result: C.result(s),
          note: `${CROSSING_NOTE} ${ORTHOPTIC_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parabola Lambert state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("a Parabola Lambert position must be an object");
  const C = core();
  const s = readState(C, state);
  const g = C.compute(s);
  const m = C.measures(s);
  const i = m.ideal;
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    t1: s.t1, t2: s.t2,
    showNames: s.showNames, showAngles: s.showAngles, showCircle: s.showCircle,
    moves: s.moves, explored: s.explored,
    // The core's reading of the same position.
    reading: {
      sliderRange: { min: C.T_MIN, max: C.T_MAX, step: C.STEP },
      drawn: {
        A: pt(g.A), B: pt(g.B), crossingS: pt(g.S),
        circumcentre: pt(g.circle.center), radius: r6(g.circle.radius),
        directrixY: r6(g.directrixY), vertex: pt(g.vertex),
      },
      exact: {
        A: pt(i.A), B: pt(i.B), focus: pt(i.F), footA: pt(i.AP), footB: pt(i.BP),
        crossingS: pt(i.S), circumcentre: pt(i.circle.center), radius: r6(i.circle.radius),
      },
      residuals: {
        radiusSpread: sig(m.circumradiusSpread),
        firstAngleSpreadDeg: sig(m.angle1Spread),
        secondAngleSpreadDeg: sig(m.angle2Spread),
        triangleRatioSpread: sig(m.triangleSpread),
        tangentBisectorError: sig(m.tangentBisect),
        doubledAngleGapDeg: sig(m.centralAngleGap),
        focusOnAB: sig(m.fOnAB),
        crossingAboveDirectrix: sig(m.sOnAprimeBprime),
      },
      angleASBDeg: r6(m.asb),
      orthoptic:
        Math.abs(m.fOnAB) < CONDITION_TOL && Math.abs(m.sOnAprimeBprime) < CONDITION_TOL,
      result: C.result(s),
      note:
        "Track.state saves the two slider values, the three checkbox flags, the move count and the explored flag; the checkboxes only decide what is painted. The core rebuilds both the pixel-rounded picture and the exact curve at those slider values and measures the circumcentre, equal angles, similar triangles and orthoptic conditions of the saved figure. "
        + `${LAMBERT_NOTE} ${CROSSING_NOTE} ${ORTHOPTIC_NOTE}`,
    },
  };
}

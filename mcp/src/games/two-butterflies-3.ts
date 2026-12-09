/*
 * run_game_logic actions and saved-position reader for Two Butterflies 3.
 *
 * The real core is two-butterflies-3/two-butterflies-3-core.js, copied into
 * src/generated/cores/ at build time. Two butterflies live on two different
 * circles: blue points P1..P4 on the blue circle, red points Q1..Q4 on the
 * red circle, joined in the applet's order P1P2, P2P4, P4P3, P3P1 (and the
 * same for red). Each side, extended, meets the black line — the radical
 * axis of the two circles — in a blue dot PP[k] or a red dot QQ[k]. The
 * theorem is that if the first three corresponding dots coincide, the
 * fourth pair coincides too, even when the circles never meet. Finished()
 * in the applet checks only those first three pairs, each blue dot within
 * 1.3 board units of a distinct red dot; every number below is measured by
 * the core's compute()/claims()/result(). See _shared.ts for the module
 * shape and docs/contracts.md section 4 for saved positions.
 *
 * Quirks the core reproduces faithfully: the centres and rim points slide
 * only left-right along the middle row, so this picture's black line is
 * always vertical; AreTheyTouching() draws the vertical line through a
 * near-common diameter endpoint (within 0.1) instead of the true radical
 * axis, exact only at tangency; concentric circles have no black line at
 * all; and a side parallel to the black line (|det| < 1 in the applet's
 * Intersect) has no dot. This is a demo exploration, so the core's result
 * is "done", never a win or a loss.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Radical = { p: Pt; q: Pt; kind: string };
type RowHandle = "CP" | "BP" | "CQ" | "BQ";
type State = {
  width: number;
  height: number;
  rowY: number;
  CP: Pt;
  BP: Pt;
  CQ: Pt;
  BQ: Pt;
  P: Pt[];
  Q: Pt[];
  explored: boolean;
};
type Compute = {
  circleP: Circle;
  circleQ: Circle;
  radical: Radical | null;
  radicalKind: string | null;
  PP: (Pt | null)[];
  QQ: (Pt | null)[];
  gaps: number[];
  defined: boolean;
  finished: boolean;
  firstThreeMatched: number;
  fourthGap: number;
  allCorresponding: boolean;
};
type Claims = {
  defined: boolean;
  finished: boolean;
  fourthGap: number;
  gaps: number[];
  done: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  ROW: number;
  P_ANGLES: number[];
  Q_ANGLES: number[];
  PAIRS: [number, number][];
  MATCH_TOL: number;
  TOUCH_TOL: number;
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  compute(s: State): Compute;
  claims(s: State): Claims;
  result(s: State): string | null;
  circleOf(s: State, side: string): Circle;
  projectOnCircle(p: Pt, circle: Circle): Pt;
  onCircleAt(center: Pt, radius: number, degrees: number): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): p is Pt;
};

const core = (): Core =>
  cores["two-butterflies-3"].TwoButterflies3Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** JSON cannot carry NaN: an undefined dot or gap is reported as null. */
const safe = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const RADICAL_NOTE =
  "The black line is the radical axis of the two circles: the points whose powers |X-Cblue|^2 - Rblue^2 and |X-Cred|^2 - Rred^2 are equal, so it is perpendicular to the line of centres (vertical here, because both centres sit on the middle row). When the circles meet it is the chord through their crossings; when they do not meet — separate, or one inside the other — the same power line is drawn instead, which is the point of this third butterfly.";
const THEOREM_NOTE =
  "Why three dots force the fourth: write a coordinate s along the black line. On that line each circle's equation, written through the four side lines of its butterfly, restricts to a quadratic in s built from its four dots, and on the radical axis the two circles' equations agree, so the two quadratics are the same polynomial. If the first three dots match, comparing the expressions forces the constants to match, and then the last factor forces the fourth dot to match as well — pure polynomial algebra, indifferent to whether the circles actually meet.";
const TOUCHING_NOTE =
  "One applet quirk: when an end of one horizontal diameter is within 0.1 of an end of the other, AreTheyTouching() draws the vertical line through that x. At exact tangency that vertical common tangent is the true radical axis, but merely near tangency the drawn line can sit off the true axis, so gaps measured against it need not show the theorem's exact fourth match.";
const DEMO_NOTE =
  "This is an exploration (a demo), not a win/loss game: the core's result is \"done\" once the first three pairs overlay (or the player has finished once), and Finished() really does check only the first three blue dots, each within 1.3 units of a distinct red dot — the fourth pair is guaranteed by the theorem in an exact picture, not checked.";

/** One finite numeric coordinate; booleans and null never slip through as 1 or 0. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as [x, y] or { x, y }. */
function pointValue(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (isPlain(raw)) {
    return { x: coord(raw.x, label), y: coord(raw.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A point argument, falling back to the opening figure when omitted. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  return pointValue(v, `argument "${key}"`);
}

/** Exactly four points, as the page saves them. */
function pointsValue(raw: unknown, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`${label} must be an array of exactly four [x, y] or { x, y } points`);
  }
  return raw.map((p, i) => pointValue(p, `${label}[${i}]`));
}

/** Exactly four finite angles in degrees from east, y down. */
function anglesValue(raw: unknown, label: string): number[] {
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`${label} must be an array of exactly four angle numbers (degrees)`);
  }
  return raw.map((v, i) => coord(v, `${label}[${i}]`));
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  return coord(v, `argument "${key}"`);
}

/**
 * A real core state from tool arguments. The row handles CP/BP/CQ/BQ and the
 * eight butterfly points may each be given as [x, y] or { x, y }; butterfly
 * points may instead be given by pAngles/qAngles (degrees from east). The
 * core's start() snaps the row handles onto the middle row and projects the
 * butterfly points onto their circles, exactly as the page does.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object describing one picture");
  const opening = C.start();
  const options: Json = {};
  for (const key of ["CP", "BP", "CQ", "BQ"] as RowHandle[]) {
    if (args[key] !== undefined && args[key] !== null) {
      options[key] = pointArg(args, key, opening[key]);
    }
  }
  if (args.P !== undefined && args.P !== null && args.pAngles !== undefined && args.pAngles !== null) {
    throw new Error('give either "P" (four points) or "pAngles" (four angles), not both');
  }
  if (args.P !== undefined && args.P !== null) options.P = pointsValue(args.P, 'argument "P"');
  else if (args.pAngles !== undefined && args.pAngles !== null) {
    options.pAngles = anglesValue(args.pAngles, 'argument "pAngles"');
  }
  if (args.Q !== undefined && args.Q !== null && args.qAngles !== undefined && args.qAngles !== null) {
    throw new Error('give either "Q" (four points) or "qAngles" (four angles), not both');
  }
  if (args.Q !== undefined && args.Q !== null) options.Q = pointsValue(args.Q, 'argument "Q"');
  else if (args.qAngles !== undefined && args.qAngles !== null) {
    options.qAngles = anglesValue(args.qAngles, 'argument "qAngles"');
  }
  if (args.explored !== undefined && args.explored !== null) {
    if (typeof args.explored !== "boolean") {
      throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(args.explored)}`);
    }
    options.explored = args.explored;
  }
  const s = C.start(options);
  for (const side of ["P", "Q"] as const) {
    const circ = C.circleOf(s, side);
    if (!Number.isFinite(circ.radius) || circ.radius <= 1e-9) {
      const cName = side === "P" ? "CP" : "CQ";
      const bName = side === "P" ? "BP" : "BQ";
      throw new Error(
        `${cName} and ${bName} must be distinct points on the middle row: with radius ${r6(circ.radius)} ` +
        `there is no ${side === "P" ? "blue" : "red"} circle for the butterfly to ride on`,
      );
    }
  }
  return s;
}

/** Power of a point with respect to a circle: |X-C|^2 - R^2. */
const power = (p: Pt, circle: Circle): number =>
  (p.x - circle.center.x) ** 2 + (p.y - circle.center.y) ** 2 - circle.radius ** 2;

/** How the two circles stand to each other, from the core's own circles. */
function circleRelation(C: Core, blue: Circle, red: Circle): string {
  const d = C.dist(blue.center, red.center);
  const rp = blue.radius;
  const rq = red.radius;
  if (!(d > 1e-9)) return "concentric";
  if (Math.abs(d - (rp + rq)) < 1e-6 || Math.abs(d - Math.abs(rp - rq)) < 1e-6) return "tangent";
  if (d + Math.min(rp, rq) < Math.max(rp, rq)) return "one-inside-the-other";
  if (d > rp + rq) return "separate";
  return "intersecting";
}

/** Polar angles of points around a centre, in degrees from east, y down. */
function polarAngles(points: Pt[], center: Pt): number[] {
  return points.map((p) => {
    const deg = Math.atan2(p.y - center.y, p.x - center.x) * 180 / Math.PI;
    return r6(deg < 0 ? deg + 360 : deg);
  });
}

type Reading = ReturnType<typeof reading>;

/** Everything the core can say about one picture, shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const cl = C.claims(s);
  const centerDistance = C.dist(g.circleP.center, g.circleQ.center);
  const pairs = C.PAIRS.map(([i, j], k) => ({
    pair: k + 1,
    blueSide: `P${i + 1}P${j + 1}`,
    redSide: `Q${i + 1}Q${j + 1}`,
    blueDot: pt(g.PP[k]),
    redDot: pt(g.QQ[k]),
    gap: safe(g.gaps[k]),
    correspondingWithinTolerance:
      Number.isFinite(g.gaps[k]) && g.gaps[k] < C.MATCH_TOL,
  }));
  return {
    board: { width: s.width, height: s.height, rowY: s.rowY },
    circles: {
      blue: { center: pt(g.circleP.center), radius: r6(g.circleP.radius) },
      red: { center: pt(g.circleQ.center), radius: r6(g.circleQ.radius) },
      centerDistance: r6(centerDistance),
      relation: circleRelation(C, g.circleP, g.circleQ),
    },
    rowHandles: { CP: pt(s.CP), BP: pt(s.BP), CQ: pt(s.CQ), BQ: pt(s.BQ) },
    butterflies: {
      blue: s.P.map((p) => pt(p)),
      red: s.Q.map((p) => pt(p)),
      bluePolarAnglesDegrees: polarAngles(s.P, g.circleP.center),
      redPolarAnglesDegrees: polarAngles(s.Q, g.circleQ.center),
    },
    radicalAxis: g.radical
      ? {
          from: pt(g.radical.p),
          to: pt(g.radical.q),
          kind: g.radicalKind,
          powerDifferenceAtEnds: {
            atFrom: safe(power(g.radical.p, g.circleP) - power(g.radical.p, g.circleQ)),
            atTo: safe(power(g.radical.q, g.circleP) - power(g.radical.q, g.circleQ)),
          },
        }
      : null,
    radicalKind: g.radicalKind,
    dots: { blue: g.PP.map((p) => pt(p)), red: g.QQ.map((p) => pt(p)) },
    pairs,
    gaps: g.gaps.map((gap) => safe(gap)),
    defined: g.defined,
    finished: g.finished,
    firstThreeMatched: g.firstThreeMatched,
    fourthGap: safe(g.fourthGap),
    allCorresponding: g.allCorresponding,
    matchTolerance: C.MATCH_TOL,
    claims: {
      defined: cl.defined,
      finished: cl.finished,
      fourthGap: safe(cl.fourthGap),
      gaps: cl.gaps.map((gap) => safe(gap)),
      done: cl.done,
    },
    result: C.result(s),
    explored: s.explored,
  };
}

/** A short, honest reading of one picture's gaps and line. */
function pictureNote(r: Reading): string {
  if (!r.radicalAxis) {
    return (
      "The two centres coincide, so RadicalAxis.GetIt returns nothing and the applet draws no black line and no dots. " +
      "Slide a centre C left or right along the middle row to separate the circles. " + DEMO_NOTE
    );
  }
  const tail =
    (r.radicalAxis.kind === "touching" ? TOUCHING_NOTE + " " : "") + DEMO_NOTE;
  if (!r.defined) {
    return (
      `The black line here is the ${r.radicalAxis.kind} kind through (${r.radicalAxis.from!.x}, ${r.radicalAxis.from!.y}) for ` +
      `${r.circles.relation} circles, but some side runs parallel to it (the applet's |det| < 1 test), so its dot is missing ` +
      `and the corresponding gap is null. Gaps so far: [${r.gaps.join(", ")}], firstThreeMatched=${r.firstThreeMatched}. ` +
      RADICAL_NOTE + " " + tail
    );
  }
  return (
    `The black line is the ${r.radicalAxis.kind} kind for ${r.circles.relation} circles, and the powers of its two ends ` +
    `agree to ${r.radicalAxis.powerDifferenceAtEnds.atFrom} and ${r.radicalAxis.powerDifferenceAtEnds.atTo}, so blue and red ` +
    `dots really do sit on one radical axis. Corresponding gaps are [${r.gaps.join(", ")}] board units against a match ` +
    `tolerance of ${r.matchTolerance}: firstThreeMatched=${r.firstThreeMatched}, finished=${r.finished} (the applet's ` +
    `first-three, distinct-red-dot test), fourthGap=${r.fourthGap}, allCorresponding=${r.allCorresponding}. ` +
    RADICAL_NOTE + " " + tail
  );
}

/**
 * The other crossing of the line through a point p on a circle with the
 * circle itself — the page tip's chaining step, solved from the core's
 * circle. p is on the circle, so one root is p and the other is the new
 * red point whose side to p passes through the chosen blue dot.
 */
function otherCrossing(p: Pt, through: Pt, circle: Circle): Pt | null {
  const dir = { x: through.x - p.x, y: through.y - p.y };
  const f = { x: p.x - circle.center.x, y: p.y - circle.center.y };
  const a = dir.x * dir.x + dir.y * dir.y;
  if (!(a > 1e-12) || !Number.isFinite(a)) return null;
  const b = 2 * (f.x * dir.x + f.y * dir.y);
  const c = f.x * f.x + f.y * f.y - circle.radius * circle.radius;
  const disc = b * b - 4 * a * c;
  if (!Number.isFinite(disc) || disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b + sq) / (2 * a);
  const t2 = (-b - sq) / (2 * a);
  const t = Math.abs(t1) > Math.abs(t2) ? t1 : t2;
  if (!Number.isFinite(t) || Math.abs(t) < 1e-9) return null;
  const q = { x: p.x + t * dir.x, y: p.y + t * dir.y };
  return Number.isFinite(q.x) && Number.isFinite(q.y) ? q : null;
}

/**
 * Build the red butterfly whose first three sides pass through the first
 * three blue dots, starting from Q1 at q0Angle degrees on the red circle.
 * Returns the chained Q1..Q4 points (in the array order Q[0..3]).
 */
function chainRed(C: Core, s: State, q0Angle: number): Pt[] {
  const g = C.compute(s);
  if (!g.radical) {
    throw new Error(
      "there is no black line to chain through: the two centres coincide, so the core draws no radical axis. " +
      "Slide a centre C apart along the middle row first",
    );
  }
  for (let k = 0; k < 3; k++) {
    if (!C.finite(g.PP[k])) {
      const [i, j] = C.PAIRS[k];
      throw new Error(
        `blue dot ${k + 1} does not exist: side P${i + 1}P${j + 1} runs parallel to the black line ` +
        "(or the applet's |det| < 1 test rejects it). Drag a blue point a little and try again",
      );
    }
    if (!C.finite(g.PP[3])) {
      const [i, j] = C.PAIRS[3];
      throw new Error(
        `blue dot 4 does not exist: side P${i + 1}P${j + 1} runs parallel to the black line, ` +
        "so the fourth pair cannot be checked. Drag a blue point a little and try again",
      );
    }
  }
  const circleQ = g.circleQ;
  const mustOther = (p: Pt, through: Pt, label: string): Pt => {
    const q = otherCrossing(p, through, circleQ);
    if (!q) throw new Error(`${label}: the line does not cut the red circle again — choose another q0Angle`);
    return q;
  };
  const q0 = C.onCircleAt(circleQ.center, circleQ.radius, q0Angle);
  const q1 = mustOther(q0, g.PP[0] as Pt, "Q2 (line Q1 through blue dot 1)");
  const q3 = mustOther(q1, g.PP[1] as Pt, "Q4 (line Q2 through blue dot 2)");
  const q2 = mustOther(q3, g.PP[2] as Pt, "Q3 (line Q4 through blue dot 3)");
  const Q = [q0, q1, q2, q3];
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (C.dist(Q[i], Q[j]) < 1e-6) {
        throw new Error(
          `the chained red points Q${i + 1} and Q${j + 1} coincide, so a side is undefined — choose another q0Angle`,
        );
      }
    }
  }
  return Q;
}

/** The theorem's verdict on a chained picture. */
function theoremNote(r: Reading): string {
  const fourth = r.fourthGap;
  const forced = fourth !== null && fourth < r.matchTolerance;
  const head =
    `The red butterfly was chained so its first three sides pass through blue dots 1, 2 and 3, ` +
    `and the core measures the fourth pair at ${fourth} board units` +
    (forced ? ` — inside the ${r.matchTolerance} tolerance without ever being aimed at a dot` : "") +
    `. Gaps are [${r.gaps.join(", ")}] with ${r.circles.relation} circles and a ${r.radicalKind} black line. `;
  const tail =
    (r.radicalKind === "touching" ? TOUCHING_NOTE + " " : "") + THEOREM_NOTE + " " + DEMO_NOTE;
  return head + tail;
}

const POINT_HANDLES = ["P1", "P2", "P3", "P4", "Q1", "Q2", "Q3", "Q4"] as const;
const ROW_HANDLES: RowHandle[] = ["CP", "BP", "CQ", "BQ"];

function placedPoint(s: State, handle: string): Pt {
  if ((POINT_HANDLES as readonly string[]).includes(handle)) {
    const side = handle[0] as "P" | "Q";
    return s[side][Number(handle[1]) - 1];
  }
  return s[handle as RowHandle];
}

export function actions(): GameActions {
  return {
    dots_and_gaps: {
      describe:
        "Measure one Two Butterflies 3 picture on the 400 x 300 board: give the blue points as P (four [x, y] or { x, y } points, projected onto the blue circle) or pAngles (four degrees), the red points as Q or qAngles, and optionally the row handles CP/BP/CQ/BQ to move or resize a circle, with anything omitted keeping the opening picture. The core returns both circles and how they stand, the black radical axis, the eight side-to-axis dots in the order P1P2, P2P4, P4P3, P3P1 and likewise red, the four corresponding gaps, and the applet's first-three-pairs finished verdict.",
      args: '{"pAngles":[31,101,220,317],"qAngles":[43,111,259,329]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return { ...r, note: pictureNote(r) };
      },
    },

    three_force_four: {
      describe:
        "Show the theorem the page's tip describes: starting from any blue picture (same P/pAngles and CP/BP/CQ/BQ arguments as dots_and_gaps; its red points are replaced), chain a red butterfly through the first three blue dots — Q1 at q0Angle degrees (default 20) on the red circle, then Q2 as the other red-circle crossing of the line Q1 through blue dot 1, Q4 through blue dot 2, and Q3 through blue dot 3 — applying each point with the core's own move. The core then measures all four corresponding gaps, and the fourth pair, never aimed at, lands on its blue dot within the 1.3 tolerance whenever the first three do — for intersecting, separate or contained circles, and at exact tangency.",
      args: '{"q0Angle":20}',
      run: (args) => {
        const C = core();
        const s0 = readState(C, args);
        const q0Angle = numArg(args, "q0Angle", 20);
        const chained = chainRed(C, s0, q0Angle);
        let s = s0;
        for (let i = 0; i < 4; i++) {
          const next = C.move(s, { type: "point", name: `Q${i + 1}`, point: chained[i] });
          if (!next) throw new Error(`the core refused the chained red point Q${i + 1}`);
          s = next;
        }
        const before = reading(C, s0);
        const after = reading(C, s);
        return {
          construction: {
            q0Angle,
            chainedRed: chained.map((p) => pt(p)),
            steps: [
              "Q1 at q0Angle on the red circle",
              "Q2 = other red-circle crossing of line Q1 through blue dot 1",
              "Q4 = other red-circle crossing of line Q2 through blue dot 2",
              "Q3 = other red-circle crossing of line Q4 through blue dot 3",
              "side Q3Q1 (pair 4) is never aimed: its red dot is the prediction",
            ],
          },
          before: {
            circles: before.circles,
            radicalAxis: before.radicalAxis,
            blueDots: before.dots.blue,
          },
          after,
          firstThreeGaps: after.gaps.slice(0, 3),
          fourthGap: after.fourthGap,
          fourthForcedWithinTolerance:
            after.fourthGap !== null && after.fourthGap < C.MATCH_TOL,
          allCorresponding: after.allCorresponding,
          note: theoremNote(after),
        };
      },
    },

    drag_and_slide: {
      describe:
        "Apply one real core move to a picture (starting arguments as in dots_and_gaps): handle is a butterfly point P1-P4 or Q1-Q4, or a circle handle BP/CP/BQ/CQ, and target is the [x, y] or { x, y } place to drag it to. A butterfly point is projected back onto its circle, while a row handle is snapped to the middle row and its circle is rebuilt with the four points carried round at the same polar angles; the answer gives the placed point, the before-and-after dots and gaps, and for a row handle the side's polar angles before and after.",
      args: '{"handle":"Q1","target":[320,150]}',
      run: (args) => {
        const C = core();
        const s0 = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "Q1" : String(args.handle);
        const isPoint = (POINT_HANDLES as readonly string[]).includes(handle);
        const isRow = (ROW_HANDLES as string[]).includes(handle);
        if (!isPoint && !isRow) {
          throw new Error(
            `argument "handle" must be one of P1-P4, Q1-Q4, BP, CP, BQ or CQ, got ${JSON.stringify(args.handle)}`,
          );
        }
        if (args.target === undefined || args.target === null) {
          throw new Error('argument "target" is required: give the [x, y] place to drag the handle to');
        }
        const target = pointArg(args, "target", { x: 0, y: 0 });
        const beforePlaced = placedPoint(s0, handle);
        const s1 = C.move(s0, { type: isPoint ? "point" : "handle", name: handle, point: target });
        if (!s1) throw new Error(`the core refused dragging ${handle} to ${JSON.stringify(target)}`);
        const afterPlaced = placedPoint(s1, handle);
        const before = reading(C, s0);
        const after = reading(C, s1);
        let sidePolarAnglesDegrees: { side: string; before: number[]; after: number[] } | null = null;
        if (isRow) {
          const side = handle[1];
          const key = side === "P" ? "P" : "Q";
          sidePolarAnglesDegrees = {
            side: side === "P" ? "blue" : "red",
            before: polarAngles(s0[key], C.circleOf(s0, side).center),
            after: polarAngles(s1[key], C.circleOf(s1, side).center),
          };
        }
        const note = isPoint
          ? `Dragging ${handle} projects the target onto its circle: it lands at (${r6(afterPlaced.x)}, ${r6(afterPlaced.y)}), ` +
            `${r6(C.dist(target, afterPlaced))} from the target. Gaps move from [${before.gaps.join(", ")}] to ` +
            `[${after.gaps.join(", ")}] (finished=${after.finished}, fourthGap=${after.fourthGap}). ${DEMO_NOTE}`
          : `Sliding ${handle} snaps it to the middle row (y=${s1.rowY}) and rebuilds the ${sidePolarAnglesDegrees!.side} circle ` +
            `with centre (${r6(after.circles[sidePolarAnglesDegrees!.side as "blue" | "red"].center!.x)}, ${r6(after.circles[sidePolarAnglesDegrees!.side as "blue" | "red"].center!.y)}) ` +
            `and radius ${r6(after.circles[sidePolarAnglesDegrees!.side as "blue" | "red"].radius)}; its four points keep the same polar angles ` +
            `[${sidePolarAnglesDegrees!.before.join(", ")}]. Gaps move from [${before.gaps.join(", ")}] to [${after.gaps.join(", ")}]. ${DEMO_NOTE}`;
        return {
          handle,
          moveType: isPoint ? "point" : "handle",
          target: pt(target),
          placedBefore: pt(beforePlaced),
          placedAfter: pt(afterPlaced),
          targetToPlacedDistance: r6(C.dist(target, afterPlaced)),
          placedDistance: r6(C.dist(beforePlaced, afterPlaced)),
          sidePolarAnglesDegrees,
          before,
          after,
          note,
        };
      },
    },
  };
}

/** A point the page saved, required: a missing or malformed one is an error. */
function requiredPoint(state: Json, key: string): Pt {
  const v = state[key];
  if (v === undefined || v === null) {
    throw new Error(
      `malformed Two Butterflies 3 position: saved "${key}" is missing — the page saves CP, BP, CQ, BQ, P and Q`,
    );
  }
  return pointValue(v, `saved "${key}"`);
}

/**
 * Echo the fields Track.state saved, then rebuild the same picture with the
 * core (start() applies the page's own row snap and circle projection) and
 * return everything the core can say about it.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Butterflies 3 state version ${stateVersion}: this reader reads version 1`);
  }
  if (!isPlain(state)) {
    throw new Error(
      "malformed Two Butterflies 3 position: expected an object saved by Track.state with CP, BP, CQ, BQ, P and Q",
    );
  }
  const C = core();
  const boardExpectations: [string, number][] = [
    ["width", C.WIDTH],
    ["height", C.HEIGHT],
    ["rowY", C.ROW],
  ];
  for (const [key, expected] of boardExpectations) {
    const v = state[key];
    if (v === undefined || v === null) continue;
    const n = typeof v === "boolean" || typeof v === "object" ? NaN : Number(v);
    if (!Number.isFinite(n) || n !== expected) {
      throw new Error(
        `malformed Two Butterflies 3 position: saved "${key}" must be ${expected} on the page's board, got ${JSON.stringify(v)}`,
      );
    }
  }
  const CP = requiredPoint(state, "CP");
  const BP = requiredPoint(state, "BP");
  const CQ = requiredPoint(state, "CQ");
  const BQ = requiredPoint(state, "BQ");
  if (state.P === undefined || state.P === null) {
    throw new Error('malformed Two Butterflies 3 position: saved "P" is missing — the page saves four blue points');
  }
  if (state.Q === undefined || state.Q === null) {
    throw new Error('malformed Two Butterflies 3 position: saved "Q" is missing — the page saves four red points');
  }
  const P = pointsValue(state.P, 'saved "P"');
  const Q = pointsValue(state.Q, 'saved "Q"');
  let explored = false;
  if (state.explored !== undefined && state.explored !== null) {
    if (typeof state.explored !== "boolean") {
      throw new Error(
        `malformed Two Butterflies 3 position: saved "explored" must be a boolean, got ${JSON.stringify(state.explored)}`,
      );
    }
    explored = state.explored;
  }
  const s = C.start({ CP, BP, CQ, BQ, P, Q, explored });
  for (const side of ["P", "Q"] as const) {
    const circ = C.circleOf(s, side);
    if (!Number.isFinite(circ.radius) || circ.radius <= 1e-9) {
      throw new Error(
        `malformed Two Butterflies 3 position: ${side === "P" ? "CP and BP" : "CQ and BQ"} coincide, ` +
        "so there is no circle for the saved butterfly points to lie on",
      );
    }
  }
  const r = reading(C, s);
  return {
    stateVersion,
    // Exactly what the page saved with Track.state(state), rebuilt through the core.
    width: s.width,
    height: s.height,
    rowY: s.rowY,
    CP: pt(s.CP),
    BP: pt(s.BP),
    CQ: pt(s.CQ),
    BQ: pt(s.BQ),
    P: s.P.map((p) => pt(p)),
    Q: s.Q.map((p) => pt(p)),
    explored: s.explored,
    // What the core adds for this exact picture.
    circles: r.circles,
    radicalAxis: r.radicalAxis,
    radicalKind: r.radicalKind,
    dots: r.dots,
    pairs: r.pairs,
    gaps: r.gaps,
    defined: r.defined,
    finished: r.finished,
    firstThreeMatched: r.firstThreeMatched,
    fourthGap: r.fourthGap,
    allCorresponding: r.allCorresponding,
    claims: r.claims,
    result: r.result,
    note:
      "Track.state saved the whole plain-data picture: board size and middle row, the two centres and rim points, " +
      "the four blue and four red points, and the explored marker; the core rebuilds the two circles and the black " +
      "radical axis from the handles and re-measures all eight dots and gaps. " +
      pictureNote(r),
  };
}

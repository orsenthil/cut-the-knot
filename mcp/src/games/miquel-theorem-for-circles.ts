/*
 * run_game_logic actions and saved-position reader for Miquel Theorem For Circles.
 *
 * Six freely dragged points A0,A1,A2 and B0,B1,B2 make two triples of circles:
 * the red circles A_i B_(i+1) B_(i+2) and the purple circles B_i A_(i+1) A_(i+2)
 * (indices mod 3). The page's claim is conditional: if the three red circles
 * share a point V that is none of the six, the three purple circles share a
 * point W. Inversion at V takes the red circles to the sides of a triangle B′,
 * with A′ on the sides — the ordinary triangle Miquel picture — so the inverse
 * of its Miquel point is W. This is NOT the separate "miquel" applet, which
 * starts from a given triangle with one point on each side.
 *
 * Every number below is measured by the real core
 * (miquel-theorem-for-circles/miquel-theorem-for-circles-core.js, copied into
 * src/generated/cores/ at build time). Coordinates are board units of the
 * page's 500 x 500 viewBox, y downward. The example arguments are built with
 * the core itself, and the position reader uses the fields saved by the live
 * page in porting/live-fixtures/miquel-theorem-for-circles.json.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Concur = { point: Pt; gap: number };
type Geometry = {
  A: Pt[];
  B: Pt[];
  circlesA: (Circle | null)[];
  circlesB: (Circle | null)[];
  V: Pt | null;
  W: Pt | null;
  concurA: Concur | null;
  concurB: Concur | null;
};
type State = { A: Pt[]; B: Pt[]; explored: boolean };
type Core = {
  VIEW: { width: number; height: number };
  CROSS_TOL: number;
  HOME: { A: Pt[]; B: Pt[] };
  start(o?: { A?: Pt[]; B?: Pt[]; explored?: boolean }): State;
  makeConcur(s: State): State;
  geometry(s: State): Geometry | null;
  describe(s: State): string;
  dist(p: Pt, q: Pt): number;
  isConcyclic(p: Pt, c: Circle): boolean;
  intersectCircles(a: Circle, b: Circle): Pt[] | null;
  crossCircles(circles: Circle[]): Pt | null;
};

const core = (): Core => cores["miquel-theorem-for-circles"].MiquelTheoremForCirclesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const rp = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const rc = (c: Circle | null | undefined): { c: { x: number; y: number }; r: number } | null =>
  c ? { c: { x: r6(c.c.x), y: r6(c.c.y) }, r: r6(c.r) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The six points saved by the live page (the starting drawing, slightly dragged). */
const FIXTURE = {
  A: [
    { x: 401.83333333333337, y: 250 },
    { x: 177.08333333333337, y: 376.2953713852306 },
    { x: 177.08333333333326, y: 123.70462861476939 },
  ],
  B: [
    { x: 313.1476856926153, y: 286.4583333333333 },
    { x: 186.8523143073847, y: 286.45833333333337 },
    { x: 250, y: 177.08333333333331 },
  ],
};

/* A genuine concurrency found with the same construction as the logic test:
 * the red circles share V, but the applet's yellow dot is at B2 instead. */
const QUIRK = {
  A: [
    { x: 403.1843721227747, y: 381.3554755931419 },
    { x: 275.82857928382646, y: 383.9844848803012 },
    { x: 404.5806800740277, y: 305.4148690469824 },
  ],
  B: [
    { x: 317.0314013392518, y: 306.79892226970566 },
    { x: 382.0288281987191, y: 345.9420451914405 },
    { x: 315.63117593530615, y: 382.6599065714928 },
  ],
};

/** 1e-4 board units: the tolerance the logic test uses for a true concurrence. */
const CONCUR_TOL = 1e-4;

/** A point argument, as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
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

/** Exactly three points; the core silently restarts on a wrong length, so check here. */
function readTriple(raw: unknown, label: string, fallback: Pt[]): Pt[] {
  if (raw === undefined || raw === null) return fallback.map((p) => ({ x: p.x, y: p.y }));
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error(`argument "${label}" must be an array of three points`);
  }
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/** Build the real core state, filling an omitted triple from the live page. */
function buildState(C: Core, args: Json, fallback: { A: Pt[]; B: Pt[] }): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional A and B point triples");
  return C.start({
    A: readTriple(args.A, "A", fallback.A),
    B: readTriple(args.B, "B", fallback.B),
    explored: true,
  });
}

/** Largest distance of a point from the circumference of any of the circles. */
function gap(C: Core, p: Pt, circles: Circle[]): number {
  return Math.max.apply(null, circles.map((c) => Math.abs(C.dist(p, c.c) - c.r)));
}

/** All six circles must be drawable; the core returns null for degenerate triples. */
function circlesOf(g: Geometry): { red: Circle[]; purple: Circle[] } {
  if (g.circlesA.some((c) => !c) || g.circlesB.some((c) => !c)) {
    throw new Error("the six circles cannot be drawn here: move the points apart");
  }
  return { red: g.circlesA as Circle[], purple: g.circlesB as Circle[] };
}

/** Signed distances from a candidate common point to each circle, in board units. */
function residuals(C: Core, p: Pt, circles: Circle[]): number[] {
  return circles.map((c) => C.dist(p, c.c) - c.r);
}

/** Saved circles, when present, compared with the circles the core rebuilds. */
function savedCircleDifference(raw: unknown, coreCircles: Circle[]): number | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  let worst = 0;
  for (let i = 0; i < 3; i++) {
    const item: unknown = raw[i];
    if (!isPlain(item) || !isPlain(item.c)) return null;
    const x = Number((item.c as Json).x), y = Number((item.c as Json).y), r = Number(item.r);
    if (![x, y, r].every(Number.isFinite)) return null;
    worst = Math.max(worst, Math.hypot(x - coreCircles[i].c.x, y - coreCircles[i].c.y),
      Math.abs(r - coreCircles[i].r));
  }
  return worst;
}

export function actions(): GameActions {
  return {
    six_circle_theorem: {
      describe:
        "Draw the six circles from triples A and B (each three { x, y } or [x, y] points in the 500 x 500 board, y down) and check the page's conditional claim: when the three red circles A_i B_(i+1) B_(i+2) share a point V away from the six dots, the three purple circles B_i A_(i+1) A_(i+2) share a point W. Omit both triples to use the core's makeConcur configuration, where the claim applies; if only one triple is given the other comes from the live page's saved picture. The result reports both triples of circles, the applet's V and W dots, the true common points with their residuals, and the inversion-at-V reason: the red circles become the sides of a triangle with A′ on them, so the ordinary Miquel point inverts to W. This is the six-circle theorem, not the triangle-and-side-points applet 'miquel'.",
      args: "{}",
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with optional A and B point triples");
        const anyGiven = (args.A !== undefined && args.A !== null)
          || (args.B !== undefined && args.B !== null);
        const s = anyGiven
          ? buildState(C, args, { A: FIXTURE.A, B: FIXTURE.B })
          : C.makeConcur(C.start({}));
        const g = C.geometry(s);
        if (!g) throw new Error("the core could not build a drawing from those points");
        const { red, purple } = circlesOf(g);
        if (!g.concurA || !g.concurB) throw new Error("the first two circles do not cross");
        const ca = g.concurA, cb = g.concurB;
        const redRes = residuals(C, ca.point, red);
        const purpleRes = residuals(C, cb.point, purple);
        const redConcur = ca.gap < CONCUR_TOL;
        const purpleConcur = cb.gap < CONCUR_TOL;
        const vRight = !!g.V && C.dist(g.V, ca.point) < C.CROSS_TOL;
        const wRight = !!g.W && C.dist(g.W, cb.point) < C.CROSS_TOL;
        const vAwayFromSix = s.A.concat(s.B).every((p) => C.dist(p, ca.point) > C.CROSS_TOL);
        const wAwayFromV = C.dist(cb.point, ca.point) > C.CROSS_TOL;
        return {
          A: s.A.map(rp),
          B: s.B.map(rp),
          redCircles: red.map(rc),     // A_i B_(i+1) B_(i+2)
          purpleCircles: purple.map(rc), // B_i A_(i+1) A_(i+2)
          V: rp(g.V),                  // the applet's yellow dot (CrossCircles)
          W: rp(g.W),
          trueRedCommonPoint: { point: rp(ca.point), largestGap: sig(ca.gap) },
          truePurpleCommonPoint: { point: rp(cb.point), largestGap: sig(cb.gap) },
          redResiduals: redRes.map(sig),
          purpleResiduals: purpleRes.map(sig),
          redCirclesConcurrent: redConcur,
          purpleCirclesConcurrent: purpleConcur,
          appletDotsMatchTruePoints: { V: vRight, W: wRight },
          VIsNotOneOfTheSix: vAwayFromSix,
          WIsDistinctFromV: wAwayFromV,
          describe: C.describe(s),
          note:
            `The three red circles meet at V = ${JSON.stringify(rp(ca.point))} (largest residual ${sig(ca.gap)} board units) and the three purple circles meet at W = ${JSON.stringify(rp(cb.point))} (largest residual ${sig(cb.gap)}). `
            + (redConcur && purpleConcur
              ? "Both triples concur, as the page claims. "
              : "At least one triple does not concur here, so the page's conditional claim does not apply. ")
            + "Invert about V: each red circle through V becomes a line, the three lines form triangle B′, and A′₀, A′₁, A′₂ lie on its opposite sides. That is the ordinary triangle Miquel picture, whose pivot circles meet again at W′; inverting back gives W. "
            + "The separate 'miquel' applet instead starts with a fixed triangle and one marked point on each side — no such triangle is given here; it appears only after inversion. "
            + "Yellow dots come from the applet's CrossCircles test and can pick the wrong crossing (see cross_circles_quirk); the residuals above are the honest test.",
        };
      },
    },

    cross_circles_quirk: {
      describe:
        "Replay the applet's CrossCircles test on the three red circles, for triples A and B as in six_circle_theorem; omit both to use a recorded configuration where the quirk happens. The first two circles have two crossings; the core lists both with their largest distance from the third circle. CrossCircles returns crossing 0 whenever either crossing is on the third circle, so when only crossing 1 is the true common point the yellow V dot is wrong. The result reports the crossings, the honest common point, the applet's dot, its residual and whether the quirk fired; the theorem and the purple circles are unaffected.",
      args: JSON.stringify(QUIRK),
      run: (args) => {
        const C = core();
        const s = buildState(C, args, { A: QUIRK.A, B: QUIRK.B });
        const g = C.geometry(s);
        if (!g) throw new Error("the core could not build a drawing from those points");
        const { red } = circlesOf(g);
        const pair = C.intersectCircles(red[0], red[1]);
        if (!pair) throw new Error("the first two red circles do not cross here; give another A and B");
        const crossings = pair.map((p, i) => ({
          index: i,
          point: rp(p),
          largestGapToThirdRedCircle: sig(gap(C, p, red)),
          onThirdCircleWithinOneUnit: C.isConcyclic(p, red[2]),
        }));
        const dot = g.V;
        const truth = g.concurA;
        const dotGap = dot ? gap(C, dot, red) : null;
        const correct = !!dot && !!truth && C.dist(dot, truth.point) < 1e-6;
        const chosen = dot ? pair.findIndex((p) => C.dist(p, dot) < 1e-6) : -1;
        const secondOnly = !crossings[0].onThirdCircleWithinOneUnit
          && crossings[1].onThirdCircleWithinOneUnit;
        const quirk = secondOnly && !correct && dotGap !== null && dotGap > C.CROSS_TOL;
        return {
          A: s.A.map(rp),
          B: s.B.map(rp),
          redCircles: red.map(rc),
          crossings,
          appletVDot: rp(dot),
          chosenCrossingIndex: chosen,
          appletDotLargestGap: sig(dotGap),
          honestCommonPoint: truth
            ? { point: rp(truth.point), largestGap: sig(truth.gap) }
            : null,
          dotIsHonestCommonPoint: correct,
          firstRootQuirk: quirk,
          purpleCommonPoint: g.concurB
            ? { point: rp(g.concurB.point), largestGap: sig(g.concurB.gap) }
            : null,
          describe: C.describe(s),
          note:
            `Crossing 0 is ${JSON.stringify(crossings[0].point)} (gap ${crossings[0].largestGapToThirdRedCircle}) and crossing 1 is ${JSON.stringify(crossings[1].point)} (gap ${crossings[1].largestGapToThirdRedCircle}), in board units. `
            + (quirk
              ? `Only crossing 1 lies on the third red circle, but the applet returns crossing 0, so the yellow dot is ${sig(dotGap)} units off the true common point. `
              : correct
                ? "The applet's dot lands on the true common point here. "
                : "There is no genuine triple concurrence here, so the CrossCircles test finds nothing to mark. ")
            + "The first-root choice is a quirk of the bytecode's CrossCircles, kept in the port; it moves the yellow dot only, not the theorem — the three purple circles still share the other point.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Miquel Theorem For Circles state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let valid = true;
  try {
    s = C.start({
      A: readTriple(src.A, "A", FIXTURE.A),
      B: readTriple(src.B, "B", FIXTURE.B),
      explored: src.explored === true,
    });
  } catch {
    s = C.start({ A: FIXTURE.A, B: FIXTURE.B, explored: src.explored === true });
    valid = false;
  }
  const g = C.geometry(s);
  const saved = { stateVersion, explored: s.explored, showNames: src.showNames === true };
  if (!g || g.circlesA.some((c) => !c) || g.circlesB.some((c) => !c)) {
    return {
      ...src,
      ...saved,
      valid,
      drawn: false,
      note: "The saved six points do not give six drawable circles; the core cannot measure this picture.",
    };
  }
  const red = g.circlesA as Circle[], purple = g.circlesB as Circle[];
  const ca = g.concurA, cb = g.concurB;
  const safeSavedPoint = (raw: unknown): Pt | null => {
    if (!isPlain(raw)) return null;
    try { return readPoint(raw, "saved dot"); } catch { return null; }
  };
  const savedV = safeSavedPoint(src.V);
  const savedW = safeSavedPoint(src.W);
  const redDiff = savedCircleDifference(src.circlesA, red);
  const purpleDiff = savedCircleDifference(src.circlesB, purple);
  const redConcur = !!ca && ca.gap < CONCUR_TOL;
  const purpleConcur = !!cb && cb.gap < CONCUR_TOL;
  const nearestSix = ca ? Math.min.apply(null, s.A.concat(s.B).map((p) => C.dist(ca.point, p))) : null;
  const claimApplies = redConcur && nearestSix !== null && nearestSix > C.CROSS_TOL;
  return {
    ...src,
    ...saved,
    valid,
    drawn: true,
    // The core's reading of the saved six points.
    redCircles: red.map(rc),      // circlesA, A_i B_(i+1) B_(i+2)
    purpleCircles: purple.map(rc), // circlesB, B_i A_(i+1) A_(i+2)
    V: rp(g.V),
    W: rp(g.W),
    savedVDotMatchesCore: savedV && g.V ? C.dist(savedV, g.V) < 1e-6 : g.V === null && savedV === null,
    savedWDotMatchesCore: savedW && g.W ? C.dist(savedW, g.W) < 1e-6 : g.W === null && savedW === null,
    savedCirclesMatchCore: redDiff !== null && purpleDiff !== null
      ? Math.max(redDiff, purpleDiff) < 1e-6
      : null,
    largestSavedCircleDifference: sig(redDiff !== null && purpleDiff !== null
      ? Math.max(redDiff, purpleDiff) : null),
    trueRedCommonPoint: ca ? { point: rp(ca.point), largestGap: sig(ca.gap) } : null,
    truePurpleCommonPoint: cb ? { point: rp(cb.point), largestGap: sig(cb.gap) } : null,
    redCirclesConcurrent: redConcur,
    purpleCirclesConcurrent: purpleConcur,
    claimApplies,
    distanceFromVToNearestPoint: sig(nearestSix),
    describe: C.describe(s),
    note: !valid
      ? "Some saved fields could not be read, so the core was started from the live page's six points and the reading below comes from that."
      : !g.V || !g.W
        ? `Track.state saved the six draggable points, the two triples of circles and the two yellow dots. The core rebuilds the same circles; here the three red circles miss a common point by ${sig(ca ? ca.gap : null)} board units, so no V dot is drawn and the page's claim says nothing about the purple ones.`
        : `Track.state saved the six draggable points and the two yellow dots. The red circles share V = ${JSON.stringify(rp(g.V))} and the purple circles share W = ${JSON.stringify(rp(g.W))}; inversion at V turns the first triple into the sides of a triangle and the triangle Miquel theorem supplies W. The yellow dots use CrossCircles, which keeps the applet's first-root quirk.`,
  };
}

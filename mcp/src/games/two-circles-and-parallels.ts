/*
 * run_game_logic actions and saved-position reader for Two Circles And
 * Parallels (Bogomolny's Mathematical Droodle: problem 3 of the 34th USAMO,
 * 2005).
 *
 * P and Q lie on side AB of triangle ABC. CircleA is the circumcircle of
 * APC and CircleB the circumcircle of BPC. Through Q the parallel to AC
 * meets CircleB again at A', and the parallel to BC meets CircleA again at
 * B'. Two conclusions always hold on the segment AB: A', C and B' are
 * collinear, and P, Q, A' and B' are concyclic. The applet's choice of
 * intersection matters: if Q is inside a circle, take the hit on C's side
 * of AB; if Q is outside (or on) it, take the farther hit from Q. In the
 * opening drawing Q is outside CircleA and both BC-parallel hits lie on
 * C's side of AB, but only the farther one, B', makes the theorem true.
 *
 * Every number below is measured by the real core, copied into
 * src/generated/cores/ at build time; nothing is re-derived here except
 * rounding, distances between core results and the page's own tolerances.
 * The core keeps P and Q on the segment AB as the page states, clamped
 * there rather than allowed onto the whole line as the applet allowed.
 * This is an illustration (kind "demo"), so there is no win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { numArray, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = Pt & { r: number };
type Tri = { A: Pt; B: Pt; C: Pt };
type State = Tri & {
  P: Pt; Q: Pt; coefP: number; coefQ: number;
  showNames: boolean; showHint: boolean; moves: number; explored: boolean;
};
type HintAngle = { group: number; vertex: Pt; p: Pt; q: Pt; value: number };
type Computed = {
  A: Pt; B: Pt; C: Pt; P: Pt; Q: Pt;
  Ap: Pt | null; Bp: Pt | null;
  circleA: Circle | null; circleB: Circle | null; circleP: Circle | null;
  collinearDist: number | null; cyclicErr: number | null;
  parallelSinA: number | null; parallelSinB: number | null;
  sameSideA: boolean | null; sameSideB: boolean | null;
  qInsideA: boolean | null; qInsideB: boolean | null;
  hintAngles: HintAngle[];
  degenerate: boolean; noDraw: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  COEF_P: number; COEF_Q: number; NEAR: number; MIN_SIDE: number; MIN_AREA: number;
  start(options?: { A?: Pt; B?: Pt; C?: Pt; P?: Pt; Q?: Pt; coefP?: number; coefQ?: number }): State;
  compute(s: State): Computed;
  describe(s: State): string;
  result(s: State): null;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt, r: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  projectionCoef(A: Pt, B: Pt, p: Pt): number;
  along(A: Pt, B: Pt, coef: number): Pt;
  lineCircle(Q: Pt, towards: Pt, C: Pt, circle: Circle): Pt[];
  insideCircle(Q: Pt, circle: Circle): boolean;
  angleAt(vertex: Pt, p: Pt, q: Pt): number;
};

const core = (): Core =>
  cores["two-circles-and-parallels"].TwoCirclesAndParallelsCore as unknown as Core;

const NO_GAME = "This is an illustration (USAMO 2005, problem 3), so there is no win or loss; the tracker records exploration.";

const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x) as number, y: r6(p.y) as number } : null;
const circleView = (c: Circle | null | undefined) =>
  c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r)
    ? { center: { x: r6(c.x), y: r6(c.y) }, radius: r6(c.r) }
    : null;
const degrees = (rad: number): number | null =>
  Number.isFinite(rad) ? r6((rad * 180) / Math.PI) : null;

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPointValue(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

function savedPoint(value: unknown): Pt | null {
  try {
    return readPointValue(value, "saved point");
  } catch {
    return null;
  }
}

function savedCircle(value: unknown): Circle | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const o = value as Json;
  try {
    return { x: coord(o.x, "saved circle"), y: coord(o.y, "saved circle"), r: coord(o.r, "saved circle") };
  } catch {
    return null;
  }
}

/** A coefficient along AB in the core's convention: coef*A + (1-coef)*B, so 0 is B and 1 is A. */
function readCoef(raw: unknown, label: string, fallback: number, strict: boolean): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a number between 0 and 1 (0 = B, 1 = A), got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  if (strict ? !(n > 0 && n < 1) : n < 0 || n > 1) {
    throw new Error(
      `${label} must be ${strict ? "strictly " : ""}between 0 and 1 (0 = B, 1 = A), got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

type Mode = "action" | "saved";

/** The triangle: opening corners for omitted action arguments, required ones for a saved position. */
function readTriangle(C: Core, args: Json, mode: Mode): Tri {
  const d = C.start({});
  const prefix = mode === "saved" ? "saved" : "argument";
  const get = (key: "A" | "B" | "C"): Pt => {
    const v = args[key];
    if (v === undefined || v === null) {
      if (mode === "saved") {
        throw new Error(
          `saved Two Circles And Parallels position needs "${key}" as [x, y] or { "x": ..., "y": ... }, got ${JSON.stringify(v)}`,
        );
      }
      return { ...d[key] };
    }
    return readPointValue(v, `${prefix} "${key}"`);
  };
  const tri = { A: get("A"), B: get("B"), C: get("C") };
  for (const [name, p] of Object.entries(tri) as Array<[string, Pt]>) {
    if (p.x < C.MARGIN - 1e-6 || p.x > C.WIDTH - C.MARGIN + 1e-6 ||
        p.y < C.MARGIN - 1e-6 || p.y > C.HEIGHT - C.MARGIN + 1e-6) {
      throw new Error(`${prefix} "${name}" is outside the ${C.WIDTH} by ${C.HEIGHT} board (margin ${C.MARGIN})`);
    }
  }
  if (C.dist(tri.A, tri.B) < C.MIN_SIDE) {
    throw new Error("A and B must be at least 20 board units apart to draw the two circles");
  }
  if (Math.abs(C.cross(tri.A, tri.B, tri.C)) < C.MIN_AREA) {
    throw new Error("A, B and C are nearly in a line: the triangle has collapsed");
  }
  return tri;
}

function stateFrom(C: Core, tri: Tri, coefP: number, coefQ: number, mode: Mode): State {
  const s = C.start({ A: tri.A, B: tri.B, C: tri.C, coefP, coefQ });
  if (mode === "action" && (C.dist(s.P, tri.A) <= C.NEAR || C.dist(s.P, tri.B) <= C.NEAR)) {
    throw new Error("P is within 1 unit of A or B: the page stops drawing the circles there, so move coefP away from 0 and 1");
  }
  return s;
}

/**
 * Rebuild a drawing: triangle corners, then coefP/coefQ fractions along AB
 * (0 = B, 1 = A), each overridden by a P/Q point projected onto AB exactly
 * as the page snaps dragged points onto the segment. Omitted fractions take
 * the opening coefP 0.7 / coefQ 0.4.
 */
function buildState(C: Core, args: Json, mode: Mode): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(`${mode === "saved" ? "saved position" : "arguments"} must be an object with A, B and C`);
  }
  const prefix = mode === "saved" ? "saved" : "argument";
  const strict = mode === "action";
  const tri = readTriangle(C, args, mode);
  let coefP = readCoef(args.coefP, `${prefix} "coefP"`, C.COEF_P, strict);
  let coefQ = readCoef(args.coefQ, `${prefix} "coefQ"`, C.COEF_Q, strict);
  if (args.P !== undefined && args.P !== null) {
    const p = readPointValue(args.P, `${prefix} "P"`);
    coefP = readCoef(C.projectionCoef(tri.A, tri.B, p), `${prefix} "P" (its fraction along AB)`, coefP, strict);
  }
  if (args.Q !== undefined && args.Q !== null) {
    const q = readPointValue(args.Q, `${prefix} "Q"`);
    coefQ = readCoef(C.projectionCoef(tri.A, tri.B, q), `${prefix} "Q" (its fraction along AB)`, coefQ, strict);
  }
  return stateFrom(C, tri, coefP, coefQ, mode);
}

/** Which of the line-circle intersections the core's SelectPoint rule chose for one prime point. */
function selectionFor(
  C: Core,
  s: State,
  circle: Circle | null,
  towards: Pt,
  parallelTo: string,
  circleName: string,
  prime: Pt | null,
) {
  const hits = circle && C.finite(circle) && Number.isFinite(circle.r)
    ? C.lineCircle(s.Q, towards, s.C, circle)
    : [];
  const side = Math.sign(C.cross(s.A, s.B, s.C));
  const hitsView = hits.map((h) => ({
    point: pt(h),
    distanceFromQ: r6(C.dist(s.Q, h)),
    sameSideAsC: side !== 0 && Math.sign(C.cross(s.A, s.B, h)) === side,
    chosen: !!prime && C.finite(prime) && C.dist(h, prime) <= 1e-6 * Math.max(1, C.dist(s.A, s.B)),
  }));
  const inside = circle && C.finite(circle) && Number.isFinite(circle.r) ? C.insideCircle(s.Q, circle) : null;
  const chosenHit = hitsView.find((h) => h.chosen) ?? null;
  const otherHit = hitsView.find((h) => !h.chosen) ?? null;
  return {
    parallelThroughQTo: parallelTo,
    circle: circleName,
    qInsideCircle: inside,
    rule: inside
      ? "Q is inside this circle, so the core takes the intersection on the same side of AB as C"
      : "Q is outside or on this circle, so the core takes the farther intersection from Q",
    hits: hitsView,
    chosen: pt(prime),
    chosenIsFarther: chosenHit && otherHit
      ? (chosenHit.distanceFromQ ?? -Infinity) >= (otherHit.distanceFromQ ?? Infinity)
      : null,
    bothHitsSameSideAsC: hitsView.length === 2 && hitsView.every((h) => h.sameSideAsC),
  };
}

/** Everything the core measures about one drawing, shaped for the model. */
function picture(C: Core, s: State) {
  const g = C.compute(s);
  const ab = C.dist(s.A, s.B);
  const tol = 1e-7 * Math.max(1, ab);
  const near0 = (v: number | null) => v !== null && Number.isFinite(v) && Math.abs(v) <= tol;
  const collinear = near0(g.collinearDist);
  const cyclic = near0(g.cyclicErr);
  const parallels = g.parallelSinA !== null && g.parallelSinB !== null &&
    Math.abs(g.parallelSinA) < 1e-7 && Math.abs(g.parallelSinB) < 1e-7;
  const apOnB = g.circleB && g.Ap && C.finite(g.Ap)
    ? sig(C.dist(g.circleB, g.Ap) - g.circleB.r) : null;
  const bpOnA = g.circleA && g.Bp && C.finite(g.Bp)
    ? sig(C.dist(g.circleA, g.Bp) - g.circleA.r) : null;
  const targets = [
    { group: 1, equals: "angle B", value: C.angleAt(s.B, s.A, s.C) },
    { group: 2, equals: "angle A", value: C.angleAt(s.A, s.C, s.B) },
    { group: 3, equals: "angle C", value: C.angleAt(s.C, s.A, s.B) },
  ];
  const hintAngleFamilies = targets.map(({ group, equals, value }) => {
    const values = g.hintAngles.filter((h) => h.group === group).map((h) => h.value);
    const spread = values.length && values.every(Number.isFinite) ? Math.max(...values) - Math.min(...values) : NaN;
    return {
      group,
      equals,
      targetDegrees: degrees(value),
      valuesDegrees: values.map(degrees),
      spreadDegrees: degrees(spread),
      holds: values.length === 3 && values.every((v) => Number.isFinite(v) && Math.abs(v - value) < 1e-7),
    };
  });
  const selection = {
    Ap: selectionFor(C, s, g.circleB, s.A, "AC", "circumcircle of BPC", g.Ap),
    Bp: selectionFor(C, s, g.circleA, s.B, "BC", "circumcircle of APC", g.Bp),
  };
  return {
    g,
    P: pt(s.P),
    Q: pt(s.Q),
    coefP: r6(s.coefP),
    coefQ: r6(s.coefQ),
    points: { Ap: pt(g.Ap), Bp: pt(g.Bp) },
    circles: {
      APC: circleView(g.circleA),
      BPC: circleView(g.circleB),
      PQAprimeBprime: circleView(g.circleP),
    },
    qInside: { circleA: g.qInsideA, circleB: g.qInsideB },
    sameSideAsC: { Ap: g.sameSideA, Bp: g.sameSideB },
    selection,
    checks: {
      collinear: {
        signedDistanceFromCToLineApBp: sig(g.collinearDist),
        tolerance: r6(tol),
        holds: collinear,
        meaning: "distance from C to the line A'B'; 0 means A', C and B' are on one straight line",
      },
      cyclic: {
        error: sig(g.cyclicErr),
        tolerance: r6(tol),
        holds: cyclic,
        meaning: "distance from Q to the circle through P, A' and B' minus its radius; 0 means P, Q, A' and B' are concyclic",
      },
      parallels: {
        sinBetweenQAprimeAndAC: sig(g.parallelSinA),
        sinBetweenQBprimeAndBC: sig(g.parallelSinB),
        holds: parallels,
      },
      onCircles: {
        ApOnCircumcircleOfBPC: { error: apOnB, holds: apOnB !== null && Math.abs(apOnB) <= tol },
        BpOnCircumcircleOfAPC: { error: bpOnA, holds: bpOnA !== null && Math.abs(bpOnA) <= tol },
      },
    },
    collinear,
    cyclic,
    parallelsHold: parallels,
    hintAngleFamilies,
    degenerate: g.degenerate === true,
    noDraw: g.noDraw === true,
    status: C.describe(s),
    result: C.result(s),
  };
}

type Picture = ReturnType<typeof picture>;

function constructionNote(v: Picture): string {
  if (v.noDraw) {
    return "P is within 1 unit of A or B, so the page draws no circles there; move P away from the ends of AB. " + NO_GAME;
  }
  if (v.degenerate || !v.points.Ap || !v.points.Bp) {
    return "The parallels do not meet the circles in a drawable drawing here; move the points so both circles and the primes can be drawn. " + NO_GAME;
  }
  const bpSel = v.selection.Bp;
  const selectionNote = bpSel.bothHitsSameSideAsC && bpSel.qInsideCircle === false
    ? " Both intersections of the BC-parallel with the circle of APC lie on C's side of AB in this drawing, and only the farther hit, B', makes A', C and B' collinear; that farther-hit rule is the core's SelectPoint choice when Q is outside a circle."
    : "";
  return (
    `Through Q the parallel to AC meets the circumcircle of BPC again at A' = (${v.points.Ap.x}, ${v.points.Ap.y}), ` +
    `and the parallel to BC meets the circumcircle of APC again at B' = (${v.points.Bp.x}, ${v.points.Bp.y}). ` +
    `C's signed distance to the line A'B' is ${v.checks.collinear.signedDistanceFromCToLineApBp} (holds: ${v.collinear}), ` +
    `and Q's error on the circle through P, A' and B' is ${v.checks.cyclic.error} (holds: ${v.cyclic}), ` +
    `while the sines between the parallels and AC/BC are ${v.checks.parallels.sinBetweenQAprimeAndAC} and ` +
    `${v.checks.parallels.sinBetweenQBprimeAndBC}.${selectionNote} ` +
    "The hint's nine angles fall into three families equal to angles B, A and C respectively. " + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    construction_and_claims: {
      describe:
        "For triangle ABC with P and Q on side AB (corners and P/Q as [x, y] or {x, y} on the page's 450 x 400 board, y down, or fractions coefP/coefQ along AB with 0 = B and 1 = A; omitted values take the opening picture and P/Q points are projected onto AB as the page snaps them), run the real core to get the circumcircles of APC and BPC, the primes A' and B' where the parallels through Q to AC and BC meet them again, and check both page claims: A', C and B' collinear (C's signed distance to line A'B') and P, Q, A', B' concyclic (Q's error on their circle), with the parallel sines, which intersections were available and chosen, and the hint's three equal-angle families. This is USAMO 2005 problem 3 as an illustration, with no win or loss, and P and Q stay on the segment AB.",
      args: '{"A":[80,300],"B":[375,300],"C":[225,120],"coefP":0.7,"coefQ":0.4}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args, "action");
        const v = picture(C, s);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          P: v.P,
          Q: v.Q,
          coefP: v.coefP,
          coefQ: v.coefQ,
          points: v.points,
          circles: v.circles,
          qInside: v.qInside,
          sameSideAsC: v.sameSideAsC,
          selection: v.selection,
          checks: v.checks,
          collinear: v.collinear,
          cyclic: v.cyclic,
          hintAngleFamilies: v.hintAngleFamilies,
          degenerate: v.degenerate,
          noDraw: v.noDraw,
          status: v.status,
          result: v.result,
          note: constructionNote(v),
        };
      },
    },

    slide_q: {
      describe:
        "Keep triangle ABC and P (coefP, default 0.7) fixed and slide Q along AB through a list of coefQ fractions (0 = B, 1 = A; 3 to 12 fractions strictly between 0 and 1), reporting A' and B' and both claim checks at each position, including where Q passes P and coincides with it. The primes move, but A', C and B' stay collinear and P, Q, A', B' stay concyclic at every position on the segment.",
      args: '{"A":[80,300],"B":[375,300],"C":[225,120],"coefP":0.7,"coefQ":[0.9,0.7,0.45,0.2]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with A, B, C, coefP and a coefQ list');
        }
        const tri = readTriangle(C, args, "action");
        const coefP = args.P !== undefined && args.P !== null
          ? readCoef(
              C.projectionCoef(tri.A, tri.B, readPointValue(args.P, 'argument "P"')),
              'argument "P" (its fraction along AB)',
              C.COEF_P,
              true,
            )
          : readCoef(args.coefP, 'argument "coefP"', C.COEF_P, true);
        const coefs = args.coefQ === undefined ? [0.9, 0.7, 0.45, 0.2] : numArray(args, "coefQ");
        if (coefs.length < 3 || coefs.length > 12) {
          throw new Error('"coefQ" must list between 3 and 12 fractions along AB');
        }
        const samples = coefs.map((coefQ, i) => {
          const checked = readCoef(coefQ, `"coefQ"[${i}]`, coefQ, true);
          const s = stateFrom(C, tri, coefP, checked, "action");
          const v = picture(C, s);
          const order = Math.abs(checked - coefP) < 1e-12
            ? "Q coincides with P"
            : checked > coefP
              ? "Q is between A and P along AB"
              : "P is between A and Q along AB";
          return {
            coefP: v.coefP,
            coefQ: v.coefQ,
            P: v.P,
            Q: v.Q,
            order,
            Ap: v.points.Ap,
            Bp: v.points.Bp,
            qInside: v.qInside,
            collinearDist: v.checks.collinear.signedDistanceFromCToLineApBp,
            cyclicErr: v.checks.cyclic.error,
            collinear: v.collinear,
            cyclic: v.cyclic,
            parallelsHold: v.parallelsHold,
            degenerate: v.degenerate,
            noDraw: v.noDraw,
          };
        });
        const usable = samples.filter((sample) => !sample.degenerate && !sample.noDraw && sample.Ap && sample.Bp);
        const maxCollinear = usable.length
          ? sig(Math.max(...usable.map((sample) => Math.abs(sample.collinearDist as number))))
          : null;
        const maxCyclic = usable.length
          ? sig(Math.max(...usable.map((sample) => Math.abs(sample.cyclicErr as number))))
          : null;
        return {
          triangle: { A: pt(tri.A), B: pt(tri.B), C: pt(tri.C) },
          coefP: r6(coefP),
          P: pt(C.along(tri.A, tri.B, coefP)),
          samples,
          invariants: {
            positionsTested: samples.length,
            usablePositions: usable.length,
            allCollinear: usable.length > 0 && usable.every((sample) => sample.collinear),
            allCyclic: usable.length > 0 && usable.every((sample) => sample.cyclic),
            allParallels: usable.length > 0 && usable.every((sample) => sample.parallelsHold),
            maxAbsCollinearDist: maxCollinear,
            maxAbsCyclicErr: maxCyclic,
          },
          note:
            "Sliding Q along AB, even past P so their order swaps and through the coincidence Q = P, moves " +
            `A' and B' but leaves both conclusions standing across ${usable.length} usable positions: ` +
            `A', C and B' miss collinearity by at most ${maxCollinear} units and P, Q, A', B' miss their common ` +
            `circle by at most ${maxCyclic} units. ${NO_GAME}`,
        };
      },
    },
  };
}

function savedNumber(state: Json, key: string, fallback: number | null): number | null {
  const raw = state[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`saved "${key}" must be a number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`saved "${key}" must be a number, got ${JSON.stringify(raw)}`);
  return n;
}

/** Echo the saved fields, then rebuild the drawing with the core and compare. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Circles And Parallels state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Circles And Parallels position must be an object with A, B and C points");
  }
  const C = core();
  const s = buildState(C, state, "saved");
  const v = picture(C, s);
  const g = v.g;

  const savedAp = savedPoint(state.Ap);
  const savedBp = savedPoint(state.Bp);
  const savedCircleA = savedCircle(state.circleA);
  const savedCircleB = savedCircle(state.circleB);
  const savedCircleP = savedCircle(state.circleP);
  const savedCollinearDist = savedNumber(state, "collinearDist", g.collinearDist);
  const savedCyclicErr = savedNumber(state, "cyclicErr", g.cyclicErr);
  const savedParallelSinA = savedNumber(state, "parallelSinA", g.parallelSinA);
  const savedParallelSinB = savedNumber(state, "parallelSinB", g.parallelSinB);

  const pointGap = (saved: Pt | null, recomputed: Pt | null): number | null =>
    saved && recomputed && C.finite(saved) && C.finite(recomputed) ? r6(C.dist(saved, recomputed)) : null;
  const circleGap = (saved: Circle | null, recomputed: Circle | null): number | null =>
    saved && recomputed && C.finite(saved) && C.finite(recomputed) && Number.isFinite(saved.r) && Number.isFinite(recomputed.r)
      ? r6(Math.max(C.dist(saved, recomputed), Math.abs(saved.r - recomputed.r)))
      : null;
  const numberGap = (saved: number | null, recomputed: number | null): number | null =>
    saved !== null && recomputed !== null && Number.isFinite(saved) && Number.isFinite(recomputed)
      ? r6(Math.abs(saved - recomputed))
      : null;

  const compared: Array<[string, number | null]> = [];
  const gaps = {
    Ap: pointGap(savedAp, g.Ap),
    Bp: pointGap(savedBp, g.Bp),
    circleA: circleGap(savedCircleA, g.circleA),
    circleB: circleGap(savedCircleB, g.circleB),
    circleP: circleGap(savedCircleP, g.circleP),
    collinearDist: numberGap(savedCollinearDist, g.collinearDist),
    cyclicErr: numberGap(savedCyclicErr, g.cyclicErr),
    parallelSinA: numberGap(savedParallelSinA, g.parallelSinA),
    parallelSinB: numberGap(savedParallelSinB, g.parallelSinB),
  };
  for (const key of ["Ap", "Bp", "circleA", "circleB", "circleP", "collinearDist", "cyclicErr", "parallelSinA", "parallelSinB"] as const) {
    if (state[key] !== undefined && state[key] !== null) compared.push([key, gaps[key]]);
  }
  const matchesSaved = compared.length
    ? compared.every(([, gap]) => gap !== null && gap < 1e-3)
    : null;

  const claimsHold = v.collinear && v.cyclic && v.parallelsHold &&
    v.checks.onCircles.ApOnCircumcircleOfBPC.holds && v.checks.onCircles.BpOnCircumcircleOfAPC.holds;

  return {
    stateVersion,
    // The fields the page saved with Track.state, as plain board-unit views.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    P: pt(s.P),
    Q: pt(s.Q),
    Ap: pt(savedAp),
    Bp: pt(savedBp),
    coefP: r6(s.coefP),
    coefQ: r6(s.coefQ),
    circleA: circleView(savedCircleA),
    circleB: circleView(savedCircleB),
    circleP: circleView(savedCircleP),
    collinearDist: sig(savedCollinearDist),
    cyclicErr: sig(savedCyclicErr),
    parallelSinA: sig(savedParallelSinA),
    parallelSinB: sig(savedParallelSinB),
    qInsideA: typeof state.qInsideA === "boolean" ? state.qInsideA : g.qInsideA,
    qInsideB: typeof state.qInsideB === "boolean" ? state.qInsideB : g.qInsideB,
    noDraw: v.noDraw,
    degenerate: v.degenerate,
    // What the core says about the rebuilt drawing.
    collinear: v.collinear,
    cyclic: v.cyclic,
    parallelsHold: v.parallelsHold,
    claimsHold,
    reading: {
      P: v.P,
      Q: v.Q,
      coefP: v.coefP,
      coefQ: v.coefQ,
      points: v.points,
      circles: v.circles,
      qInside: v.qInside,
      sameSideAsC: v.sameSideAsC,
      selection: v.selection,
      checks: v.checks,
      collinear: v.collinear,
      cyclic: v.cyclic,
      hintAngleFamilies: v.hintAngleFamilies,
      degenerate: v.degenerate,
      noDraw: v.noDraw,
      status: v.status,
      result: v.result,
      note: constructionNote(v),
    },
    agreement: {
      gaps,
      fieldsCompared: compared.map(([key]) => key),
      matchesSaved,
    },
    note:
      (matchesSaved === null
        ? "Track.state saved the five draggable points but no derived primes or circles to compare against; "
        : matchesSaved
          ? "The core rebuild reproduces the saved primes and circles. "
          : `The core rebuild differs from the saved derived fields (see agreement.gaps); the reading below is recomputed from A, B, C, P and Q. `) +
      `A', C and B' are collinear=${v.collinear} and P, Q, A', B' are concyclic=${v.cyclic} in the rebuilt drawing. ` +
      constructionNote(v),
  };
}

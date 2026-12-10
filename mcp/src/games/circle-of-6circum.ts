/*
 * run_game_logic actions and saved-position reader for Circle of Six
 * Circumcenters.
 *
 * A triangle ABC is cut by its three medians into six small triangles, all
 * having the centroid G as a vertex. On the medians sit MA, MB and MC with
 * one common slide value,
 *
 *   Mk = G + u (G - Vk)        (V = A, B, C),
 *
 * so u = 1/2 puts the Mk at the side midpoints, and every u gives a
 * homothetic copy of the starting M triangle about G. The six
 * circumcenters of the small triangles (the core's PO and QO triples)
 * always lie on one circle: opposite sides of their hexagon are parallel
 * and the three trapezoids are isosceles. At u = 1 the circle is centred
 * at G and the trapezoids are rectangles; at u = -1 the six points merge
 * in pairs into the corners of the fixed perpendicular-bisector triangle
 * S; at u = 0 all three Mk sit on G and there is nothing to take a
 * circumcenter of.
 *
 * Every number below comes from the game's real core
 * (circle-of-6circum/), copied into src/generated/cores/ at build time.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["circle-of-6circum"].
 */
const core = (): any => {
  const entry = (cores as unknown as Record<string, { CircleOf6circumCore: any } | undefined>)[
    "circle-of-6circum"
  ];
  if (!entry?.CircleOf6circumCore) {
    throw new Error(
      'the circle-of-6circum core is not available in the generated cores; add "circle-of-6circum/circle-of-6circum-core.js": ["CircleOf6circumCore"] to CORE_GLOBALS in scripts/build-index.mjs and rebuild',
    );
  }
  return entry.CircleOf6circumCore;
};

type Pt = { x: number; y: number };

const round6 = (v: number): number => Number(v.toFixed(6));
const ptOut = (p: any): Pt | null => (p ? { x: round6(p.x), y: round6(p.y) } : null);
const circleOut = (c: any): { centre: Pt | null; radius: number } | null =>
  c ? { centre: ptOut(c.centre), radius: round6(c.radius) } : null;

/** A point may be {x, y} or [x, y]; missing or non-finite coordinates are rejected. */
function readPoint(value: unknown, label: string): Pt {
  if (value === undefined || value === null) {
    throw new Error(`missing argument "${label}": give { "x": ..., "y": ... } in board coordinates`);
  }
  let xv: unknown, yv: unknown;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${label}" must be [x, y]`);
    [xv, yv] = value;
  } else if (typeof value === "object") {
    const o = value as Json;
    xv = o.x;
    yv = o.y;
  } else {
    throw new Error(`argument "${label}" must be {x, y} or [x, y], got ${JSON.stringify(value)}`);
  }
  if (xv === undefined || xv === null || yv === undefined || yv === null) {
    throw new Error(`argument "${label}" needs both x and y, got ${JSON.stringify(value)}`);
  }
  const x = Number(xv);
  const y = Number(yv);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

/** The triangle from "points" {A, B, C}, or from top-level A, B, C. */
function readTriangle(args: Json): { A: Pt; B: Pt; C: Pt } {
  if (args.points !== undefined && args.points !== null) {
    const raw = args.points;
    if (typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error('argument "points" must be an object with A, B and C, each {x, y}');
    }
    const p = raw as Json;
    return {
      A: readPoint(p.A, "points.A"),
      B: readPoint(p.B, "points.B"),
      C: readPoint(p.C, "points.C"),
    };
  }
  return {
    A: readPoint(args.A, "A"),
    B: readPoint(args.B, "B"),
    C: readPoint(args.C, "C"),
  };
}

/** The common slide u, defaulting to 1/2 (the side midpoints). */
function readU(C: any, args: Json): number {
  if (args.u === undefined || args.u === null) return 0.5;
  const u = num(args, "u");
  if (u < C.U_MIN || u > C.U_MAX) {
    throw new Error(
      `argument "u" must be between ${C.U_MIN} and ${C.U_MAX} (the page's slide range), got ${u}`,
    );
  }
  return u;
}

/** The highlighted trapezoid pair, 0 to 3 as on the page. */
function readPair(args: Json): number {
  if (args.pair === undefined || args.pair === null) return 0;
  const pair = num(args, "pair");
  if (!Number.isInteger(pair) || pair < 0 || pair > 3) {
    throw new Error(`argument "pair" must be an integer from 0 to 3, got ${pair}`);
  }
  return pair;
}

/** Display options, each a boolean; unknown names are rejected. */
function readOptions(C: any, args: Json): Record<string, boolean> | undefined {
  const raw = args.options;
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error('argument "options" must be an object whose values are true or false');
  }
  const o = raw as Json;
  for (const key of Object.keys(o)) {
    if (!C.OPTION_NAMES.includes(key)) throw new Error(`unknown option "${key}" in "options"`);
  }
  const out: Record<string, boolean> = {};
  for (const name of C.OPTION_NAMES) {
    if (o[name] !== undefined) {
      if (typeof o[name] !== "boolean") {
        throw new Error(`option "${name}" must be true or false, got ${JSON.stringify(o[name])}`);
      }
      out[name] = o[name] as boolean;
    }
  }
  return out;
}

/** Rebuild the core state from an action's arguments or a saved position. */
function buildState(C: any, args: Json) {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      'arguments must be an object with A, B and C (or "points": {A, B, C}), each {x, y} in board coordinates, and optionally u',
    );
  }
  const triangle = readTriangle(args);
  const u = readU(C, args);
  const pair = readPair(args);
  const options = readOptions(C, args);
  // C.start clamps the corners onto the 400 by 300 board, exactly as the
  // page does when a corner is dragged off it.
  const state = C.start({ A: triangle.A, B: triangle.B, C: triangle.C, u, pair, options });
  const clampedToBoard = (["A", "B", "C"] as const).some(
    (k) => state[k].x !== triangle[k].x || state[k].y !== triangle[k].y,
  );
  return { state, triangle, clampedToBoard };
}

/** The six circumcenters, their circle, and the checks behind the claim. */
function reading(C: any, state: any, built: { triangle: { A: Pt; B: Pt; C: Pt }; clampedToBoard: boolean }) {
  const g = C.geometry(state);
  const centre = g.sixCircle?.centre ?? null;

  // Distances of the six circumcenters from the six-circle's centre: the
  // claim is that all six equal its radius.
  const distances = g.six.map((p: any) =>
    p && centre ? round6(C.dist(p, centre)) : null,
  ) as (number | null)[];
  const rawDistances = g.six.map((p: any) => (p && centre ? C.dist(p, centre) : null)) as (number | null)[];
  const haveAll =
    Boolean(g.valid) && Boolean(centre) && g.six.every(Boolean) && rawDistances.every((d) => d !== null);
  const radiusSpread = haveAll
    ? Math.max(...(rawDistances as number[])) - Math.min(...(rawDistances as number[]))
    : null;
  const relativeRadiusSpread =
    radiusSpread !== null && g.sixCircle.radius > 0 ? radiusSpread / g.sixCircle.radius : null;
  const concyclic = relativeRadiusSpread !== null ? relativeRadiusSpread <= 1e-6 : false;

  const centreDistanceFromG = centre ? C.dist(centre, g.G) : null;
  const atSideMidpoints = g.M.every((m: any, i: number) => C.dist(m, g.sideMid[i]) <= 1e-6);

  // The three trapezoids made from opposite sides of the hexagon are
  // isosceles: their legs (the matching PO/QO sides) are equal.
  let maxRelativeTrapezoidLegDifference: number | null = null;
  if (g.trapezoids?.length === 3 && g.trapezoids.every((q: any) => q.every(Boolean))) {
    let worst = 0;
    for (const q of g.trapezoids) {
      const leg1 = C.dist(q[1], q[2]);
      const leg2 = C.dist(q[3], q[0]);
      worst = Math.max(worst, Math.abs(leg1 - leg2) / Math.max(1, leg1, leg2));
    }
    maxRelativeTrapezoidLegDifference = worst;
  }

  // Opposite sides of the hexagon are parallel (each pair is perpendicular
  // to the same median), measured by the normalised cross product.
  let maxOppositeSideCross: number | null = null;
  if (g.hexagon.every(Boolean)) {
    let worst = 0;
    let ok = true;
    for (let i = 0; i < 3; i++) {
      const a = g.hexagon[i];
      const b = g.hexagon[(i + 1) % 6];
      const c = g.hexagon[(i + 3) % 6];
      const d = g.hexagon[(i + 4) % 6];
      const len1 = C.dist(a, b);
      const len2 = C.dist(c, d);
      if (!len1 || !len2) {
        ok = false;
        break;
      }
      const cross = Math.abs((b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)) / (len1 * len2);
      worst = Math.max(worst, cross);
    }
    if (ok) maxOppositeSideCross = worst;
  }

  let exceptionalKind: string | null = null;
  if (g.exceptional) {
    exceptionalKind =
      g.u > 0
        ? "the positive exceptional slide (u = 1 on the page): GMA = AG and likewise for B and C, the six small triangles are congruent, the trapezoids are rectangles and the six-circle is centred at G"
        : g.u < 0
          ? "the negative exceptional slide (u = -1 on the page): each Mk sits on its own vertex Vk, and the six circumcenters merge in pairs into the three corners of triangle S, each corner twice"
          : "an exceptional slide value";
  }

  let note: string;
  if (!g.valid) {
    note =
      Math.abs(g.u) < 1e-9
        ? "u = 0 puts all three M points on top of G, so the six small triangles collapse to segments and have no circumcenters. Slide the M points away from G (u = 1/2 is the side-midpoint picture)."
        : "A, B and C do not form a genuine triangle here, so the six circumcenters cannot be drawn. Move a corner off the line.";
  } else if (g.exceptional && g.u > 0) {
    note =
      "Exceptional case: GMA = AG, and the other two match as well, so the six small triangles are congruent, the trapezoids are rectangles and the circle through the six circumcenters is centred at G itself.";
  } else if (g.exceptional && g.u < 0) {
    note =
      "The M points sit on A, B and C, so the six circumcenters fall into the three corners of triangle S, each corner twice. The circle shown is the circumcircle of S.";
  } else {
    note =
      "The six circumcenters lie on one circle: opposite sides of their hexagon are parallel and the three trapezoids are isosceles, which is what makes a hexagon cyclic. " +
      (atSideMidpoints
        ? "Here u = 1/2, so MA, MB and MC are the side midpoints."
        : "Here the M points have slid together along their medians with the common value u, and the six points have glided along the sides of the fixed triangle S while staying on the circle.");
  }

  const namedTriangles: [string, string, any][] = [
    ["PO", "G B MC", g.PO[0]],
    ["PO", "G C MA", g.PO[1]],
    ["PO", "G A MB", g.PO[2]],
    ["QO", "G C MB", g.QO[0]],
    ["QO", "G A MC", g.QO[1]],
    ["QO", "G B MA", g.QO[2]],
  ];

  return {
    valid: Boolean(g.valid),
    inputTriangle: {
      A: ptOut(built.triangle.A),
      B: ptOut(built.triangle.B),
      C: ptOut(built.triangle.C),
    },
    clampedToBoard: built.clampedToBoard,
    triangle: { A: ptOut(state.A), B: ptOut(state.B), C: ptOut(state.C) },
    u: round6(g.u),
    pair: state.pair,
    options: { ...state.options },
    G: ptOut(g.G),
    centroid: ptOut(g.G),
    M: { MA: ptOut(g.M[0]), MB: ptOut(g.M[1]), MC: ptOut(g.M[2]) },
    sideMidpoints: {
      MA: ptOut(g.sideMid[0]),
      MB: ptOut(g.sideMid[1]),
      MC: ptOut(g.sideMid[2]),
    },
    atSideMidpoints,
    circumcenters: {
      PO: g.PO.map((p: any) => ptOut(p)),
      QO: g.QO.map((p: any) => ptOut(p)),
      smallTriangles: namedTriangles.map(([group, triangle, p]) => ({
        group,
        triangle,
        circumcenter: ptOut(p),
      })),
    },
    sixCircumcenters: g.six.map((p: any) => ptOut(p)),
    sixCircle: circleOut(g.sixCircle),
    distancesFromSixCircleCentre: distances,
    radiusSpread: radiusSpread !== null ? round6(radiusSpread) : null,
    relativeRadiusSpread: relativeRadiusSpread !== null ? round6(relativeRadiusSpread) : null,
    concyclic,
    exceptional: Boolean(g.exceptional),
    exceptionalKind,
    centreDistanceFromG: centreDistanceFromG !== null ? round6(centreDistanceFromG) : null,
    centreIsG: centreDistanceFromG !== null ? centreDistanceFromG <= 1e-6 : null,
    circleThroughPO: g.osPO ? { centre: ptOut(g.osPO), radius: round6(g.rPO) } : null,
    circleThroughQO: g.odQO ? { centre: ptOut(g.odQO), radius: round6(g.rQO) } : null,
    trapezoidLegsEqual:
      maxRelativeTrapezoidLegDifference !== null ? maxRelativeTrapezoidLegDifference <= 1e-6 : null,
    maxRelativeTrapezoidLegDifference:
      maxRelativeTrapezoidLegDifference !== null ? round6(maxRelativeTrapezoidLegDifference) : null,
    hexagonOppositeSidesParallel:
      maxOppositeSideCross !== null ? maxOppositeSideCross <= 1e-6 : null,
    maxOppositeSideCross: maxOppositeSideCross !== null ? round6(maxOppositeSideCross) : null,
    note,
  };
}

/** The bisector triangles S and D, the Lemoine point, and the fixed pivots. */
function bisectorReading(C: any, state: any, built: { triangle: { A: Pt; B: Pt; C: Pt }; clampedToBoard: boolean }) {
  const g = C.geometry(state);
  const r = reading(C, state, built);

  // D is the image of S under the homothety with centre G and factor -u.
  let homothetyMaxRelativeError: number | null = null;
  if (g.S.every(Boolean) && g.D.every(Boolean)) {
    const image = g.S.map((q: any) => ({
      x: g.G.x + g.u * (g.G.x - q.x),
      y: g.G.y + g.u * (g.G.y - q.y),
    }));
    let worst = 0;
    for (const p of g.D) {
      const nearest = Math.min(...image.map((q: any) => C.dist(p, q)));
      worst = Math.max(worst, nearest / Math.max(1, C.dist(p, g.G)));
    }
    homothetyMaxRelativeError = worst;
  }

  const lemoine = C.lemoinePoint(g.S);
  const distanceGToLemoine = lemoine ? C.dist(g.G, lemoine) : null;
  const lemoineScale = g.oS ? Math.max(1, C.dist(g.oS, g.G)) : 1;
  const centroidIsLemoinePointOfS =
    distanceGToLemoine !== null ? distanceGToLemoine <= 1e-6 * lemoineScale : null;

  const brocard = C.brocardPoints(g.S) as any[] | null;

  // The two pivots from the six extra circles, rechecked at other slides:
  // they are the same points however the M points slide.
  const slideValues = [-0.5, 0.25, 0.5, 1, 1.5];
  const slidesTested = slideValues.map((u) => {
    const gg = C.geometry(C.setU(state, u));
    return { u: round6(u), pivotP: ptOut(gg.pivotP), pivotQ: ptOut(gg.pivotQ), _p: gg.pivotP, _q: gg.pivotQ };
  });
  const foundP = slidesTested.map((s) => s._p).filter(Boolean);
  const foundQ = slidesTested.map((s) => s._q).filter(Boolean);
  const spreadOf = (pts: any[]) =>
    pts.length < 2 ? null : Math.max(...pts.map((p: any) => C.dist(p, pts[0])));
  const maxPivotMoveP = spreadOf(foundP);
  const maxPivotMoveQ = spreadOf(foundQ);
  const pivotsFixedWhileSliding =
    foundP.length >= 2 && foundQ.length >= 2
      ? (maxPivotMoveP ?? Infinity) <= 1e-6 && (maxPivotMoveQ ?? Infinity) <= 1e-6
      : null;

  const pivotP = g.pivotP ?? foundP[0] ?? null;
  const pivotQ = g.pivotQ ?? foundQ[0] ?? null;
  const nearestBrocard = (p: any): number | null =>
    p && brocard ? Math.min(...brocard.map((b: any) => C.dist(p, b))) : null;
  const pivotPToNearestBrocard = nearestBrocard(pivotP);
  const pivotQToNearestBrocard = nearestBrocard(pivotQ);
  const brocardScale = Math.max(
    1,
    pivotP ? C.dist(pivotP, g.G) : 0,
    pivotQ ? C.dist(pivotQ, g.G) : 0,
  );
  const pivotsAreBrocardPointsOfS =
    pivotPToNearestBrocard !== null && pivotQToNearestBrocard !== null
      ? pivotPToNearestBrocard <= 1e-6 * brocardScale &&
        pivotQToNearestBrocard <= 1e-6 * brocardScale
      : null;

  // The centre of the six-circle travels on the line through G and the
  // centre of S (at u = 1 that centre is G itself, so there is no line).
  let centreOnCentreLine: boolean | null = null;
  if (g.sixCircle && g.oS) {
    if (C.dist(g.sixCircle.centre, g.G) <= 1e-6 * Math.max(1, C.dist(g.oS, g.G))) {
      centreOnCentreLine = true;
    } else {
      const ax = g.oS.x - g.G.x;
      const ay = g.oS.y - g.G.y;
      const bx = g.sixCircle.centre.x - g.G.x;
      const by = g.sixCircle.centre.y - g.G.y;
      const denom = Math.hypot(ax, ay) * Math.hypot(bx, by);
      centreOnCentreLine = denom ? Math.abs(ax * by - ay * bx) / denom <= 1e-6 : null;
    }
  }

  return {
    ...r,
    bisectorTriangles: {
      S: g.S.map((p: any) => ptOut(p)),
      D: g.D.map((p: any) => ptOut(p)),
    },
    circumcenterOfS: ptOut(g.oS),
    circumcenterOfD: ptOut(g.oD),
    appletBisectorCenters: { OS: ptOut(g.oSbis), OD: ptOut(g.oDbis) },
    homothety: {
      centre: ptOut(g.G),
      factor: round6(-g.u),
      maxRelativeError: homothetyMaxRelativeError !== null ? round6(homothetyMaxRelativeError) : null,
      holds: homothetyMaxRelativeError !== null ? homothetyMaxRelativeError <= 1e-6 : null,
      detail: "D is S scaled about G by -u, so D grows in proportion to |u| as the M points slide.",
    },
    lemoinePointOfS: ptOut(lemoine),
    distanceFromGToLemoinePointOfS:
      distanceGToLemoine !== null ? round6(distanceGToLemoine) : null,
    centroidIsLemoinePointOfS,
    brocardPointsOfS: brocard ? brocard.map((p: any) => ptOut(p)) : null,
    pivots: { P: ptOut(pivotP), Q: ptOut(pivotQ) },
    pivotP: ptOut(pivotP),
    pivotQ: ptOut(pivotQ),
    pivotsAreBrocardPointsOfS,
    pivotToNearestBrocardDistance: {
      P: pivotPToNearestBrocard !== null ? round6(pivotPToNearestBrocard) : null,
      Q: pivotQToNearestBrocard !== null ? round6(pivotQToNearestBrocard) : null,
    },
    pivotsFixedWhileSliding,
    pivotSlideCheck: {
      slidesTested: slidesTested.map(({ u, pivotP: p, pivotQ: q }) => ({ u, pivotP: p, pivotQ: q })),
      maxPivotMoveP: maxPivotMoveP !== null ? round6(maxPivotMoveP) : null,
      maxPivotMoveQ: maxPivotMoveQ !== null ? round6(maxPivotMoveQ) : null,
    },
    sixCircleCentreOnLineThroughGAndCentreOfS: centreOnCentreLine,
    note: !g.valid
      ? "This picture is degenerate (a flat triangle, or u = 0 with every M point on G), so some of the bisector triangles, pivots and Brocard points below are null. At an ordinary slide they are all present."
      : "S is fixed however the M points slide, and D is its homothetic copy about G with factor -u; G is the Lemoine (symmedian) point of S, and the two pivots that the six extra circles share are exactly the two Brocard points of S — they do not move as u varies, as the slide check shows.",
  };
}

const EXAMPLE_ARGS =
  '{ "A": { "x": 70, "y": 235 }, "B": { "x": 330, "y": 235 }, "C": { "x": 200, "y": 55 }, "u": 0.5 }';

export function actions(): GameActions {
  return {
    six_circumcenters: {
      describe:
        "For triangle ABC in the page's 400 by 300 board coordinates and a common slide u (default 1/2, where MA, MB and MC are the side midpoints), put Mk = G + u(G - Vk) about the centroid G, compute the six circumcenters of the median triangles and the circle through them, and check how equal their distances from that circle's centre are. The exceptional slide u = 1 (circle centred at G) and the degenerate u = 0 (every Mk on G) are reported, not hidden.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const built = buildState(C, args);
        return reading(C, built.state, built);
      },
    },
    bisectors_and_pivots: {
      describe:
        "For triangle ABC and slide u, report the fixed perpendicular-bisector triangle S and its moving homothetic copy D (factor -u about G), check that G is the Lemoine point of S, and identify the two fixed pivot points from the six extra circles as the Brocard points of S, rechecking the pivots at several other slides to show they do not move. It also checks that the six-circle's centre lies on the line through G and the centre of S.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const built = buildState(C, args);
        return bisectorReading(C, built.state, built);
      },
    },
  };
}

/** A point saved by the page, or null when absent or unreadable. */
function savedPoint(value: unknown): Pt | null {
  if (value === undefined || value === null) return null;
  try {
    return readPoint(value, "saved point");
  } catch {
    return null;
  }
}

const closePt = (a: Pt | null, b: Pt | null): boolean | null =>
  a === null || b === null ? null : Math.abs(a.x - b.x) <= 1e-6 && Math.abs(a.y - b.y) <= 1e-6;

/**
 * What the core says about the picture saved by the page: Track.state saved
 * A, B, C, M, G, u, pair, options and sixCircle; the picture is rebuilt
 * from A, B, C, u, pair and options alone, and M, G, the six circumcenters,
 * the six-circle and the special cases are recomputed with the same core.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported circle-of-6circum state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved circle-of-6circum position must be an object with A, B, C, u, pair and options");
  }
  const C = core();
  const built = buildState(C, state);
  const r = reading(C, built.state, built);

  const savedG = savedPoint(state.G);
  const savedSixCentre =
    state.sixCircle && typeof state.sixCircle === "object" && !Array.isArray(state.sixCircle)
      ? savedPoint((state.sixCircle as Json).centre)
      : null;
  const savedSixRadius =
    state.sixCircle && typeof state.sixCircle === "object" && !Array.isArray(state.sixCircle)
      ? Number((state.sixCircle as Json).radius)
      : NaN;
  const coreSix = r.sixCircle;
  const savedSixCircleMatches =
    savedSixCentre !== null && Number.isFinite(savedSixRadius) && coreSix !== null
      ? closePt(savedSixCentre, coreSix.centre) === true &&
        Math.abs(savedSixRadius - coreSix.radius) <= 1e-6
      : null;

  const savedMMatches = (() => {
    if (!Array.isArray(state.M) || state.M.length !== 3) return null;
    const coreM = [r.M.MA, r.M.MB, r.M.MC];
    return state.M.every((m: any, i: number) => closePt(savedPoint(m), coreM[i]) === true);
  })();

  return {
    ...state,
    stateVersion,
    valid: r.valid,
    u: r.u,
    pair: r.pair,
    options: r.options,
    concyclic: r.concyclic,
    exceptional: r.exceptional,
    atSideMidpoints: r.atSideMidpoints,
    sixCircle: r.sixCircle,
    saved: {
      A: savedPoint(state.A),
      B: savedPoint(state.B),
      C: savedPoint(state.C),
      M: Array.isArray(state.M) ? state.M.map((m: any) => savedPoint(m)) : null,
      G: savedG,
      u: state.u ?? null,
      pair: state.pair ?? null,
      options: state.options ?? null,
      sixCircle: coreSix === null && savedSixCentre === null ? null : state.sixCircle ?? null,
    },
    matchesSaved: {
      triangle:
        closePt(savedPoint(state.A), r.triangle.A) === true &&
        closePt(savedPoint(state.B), r.triangle.B) === true &&
        closePt(savedPoint(state.C), r.triangle.C) === true,
      G: closePt(savedG, r.G),
      M: savedMMatches,
      sixCircle: savedSixCircleMatches,
      u:
        state.u === undefined || state.u === null
          ? null
          : Math.abs(Number(state.u) - r.u) <= 1e-9,
      pair: state.pair === undefined || state.pair === null ? null : Number(state.pair) === r.pair,
    },
    reading: r,
    note:
      "Track.state saved A, B, C, the derived M points and G, u, pair, the display options and the six-circle. " +
      "The reading rebuilds the picture from A, B, C, u, pair and options alone with the same core and recomputes " +
      "M, G, the six circumcenters and their circle: " +
      r.note,
  };
}

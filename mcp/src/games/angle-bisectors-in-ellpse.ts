/*
 * run_game_logic actions and saved-position reader for Angle Bisectors in
 * Ellipse. All geometry comes from the real core,
 * angle-bisectors-in-ellpse/angle-bisectors-in-ellpse-core.js, copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 *
 * A and B slide on an ellipse with foci E and F; the tangents at A and B meet
 * in S. The claim is that ES bisects angle AEB and FS bisects angle AFB.
 * The proof the numbers below check: reflect F in the tangent at A to get M
 * and in the tangent at B to get N; then EM = EA + AF and EN = EB + BF are
 * both the constant focal sum (twice the longer semi-axis), and S, lying on
 * both tangents, is equidistant from M, N and F — the circumcentre of MFN,
 * on the perpendicular bisector of MN in the isosceles triangle MEN. When
 * the tangents are parallel or coincident there is no S and the angles are
 * null, not equal.
 *
 * Board coordinates are the page's 400 x 300 units, the centre fixed at
 * (200, 150). Action angles are parameter angles in degrees, as in
 * pointAt(centre + (a cos t, b sin t)); omitted ones give the opening picture.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["angle-bisectors-in-ellpse"].AngleBisectorsInEllpseCore;
type Core = ReturnType<typeof core>;
type Point = { x: number; y: number };
type State = ReturnType<Core["start"]>;

const round = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 1e6) / 1e6;
const pt = (p: Point | null | undefined): { x: number | null; y: number | null } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** Accept [x, y] or { "x": ..., "y": ... }, with a clear error otherwise. */
function readPointValue(value: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(value) && value.length === 2) {
    x = Number(value[0]); y = Number(value[1]);
  } else if (value && typeof value === "object") {
    const o = value as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`${label} must be a point [x, y] or { "x": ..., "y": ... }, got ${JSON.stringify(value)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite x and y, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

/** The ellipse from semi-axes a (x) and b (y) and parameter angles in degrees. */
function stateFromEllipse(C: Core, args: Json): State {
  const a = num(args, "a", 80);
  const b = num(args, "b", 60);
  if (!(a > 0)) throw new Error(`argument "a" (the semi-axis along x) must be positive, got ${a}`);
  if (!(b > 0)) throw new Error(`argument "b" (the semi-axis along y) must be positive, got ${b}`);
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const angleA = num(args, "angleA", (C.START_ANGLES[0] * 180) / Math.PI);
  const angleB = num(args, "angleB", (C.START_ANGLES[1] * 180) / Math.PI);
  const V = [
    { x: C.CX - a, y: C.CY + b },
    { x: C.CX + a, y: C.CY + b },
    { x: C.CX + a, y: C.CY - b },
    { x: C.CX - a, y: C.CY - b },
  ];
  const e = C.ellipseFrom(V);
  return C.start({ V, A: C.pointAt(e, toRad(angleA)), B: C.pointAt(e, toRad(angleB)) });
}

/** Rebuild the page's saved state exactly as Track.state saved it. */
function readSavedState(C: Core, state: Json): State {
  if (!Array.isArray(state.V) || state.V.length !== 4) {
    throw new Error('saved position needs "V" with its four rectangle corners, got ' + JSON.stringify(state.V));
  }
  const V = state.V.map((v, i) => readPointValue(v, `V[${i}]`));
  const A = readPointValue(state.A, "A");
  const B = readPointValue(state.B, "B");
  const fresh = C.start();
  return C.start({
    V, A, B,
    showNames: state.showNames === undefined ? fresh.showNames : state.showNames === true,
    showStatement: state.showStatement === undefined ? fresh.showStatement : state.showStatement === true,
    showHint: state.showHint === undefined ? fresh.showHint : state.showHint === true,
    explored: state.explored === true,
  });
}

/** Tutor-friendly reading of one picture: the claim and every step of its proof. */
function reading(C: Core, state: State) {
  const c = C.claims(state);
  const g = c.geometry;
  const e = g.ellipse;
  const hasS = c.hasS === true;
  const dist = (p: Point | null | undefined, q: Point | null | undefined): number | null =>
    p && q && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(q.x) && Number.isFinite(q.y)
      ? round(C.dist(p, q))
      : null;
  const sum = (n1: number | null, n2: number | null): number | null =>
    n1 === null || n2 === null ? null : round(n1 + n2);
  const atE = dist(g.E, state.A), atFfromA = dist(g.Ffocus, state.A);
  const atEtoB = dist(g.E, state.B), atFfromB = dist(g.Ffocus, state.B);
  const angleDiff = (v: number | null | undefined): boolean => hasS && typeof v === "number" && v < 1e-6;
  return {
    center: pt(e.center),
    semiAxes: { x: round(Math.abs(e.A)), y: round(Math.abs(e.B)) },
    majorSemiAxis: round(c.major),
    corners: state.V.map(pt),
    A: pt(state.A),
    B: pt(state.B),
    foci: { E: pt(g.E), F: pt(g.Ffocus) },
    S: pt(c.S),
    hasS,
    anglesAtE: hasS
      ? { AES: round(c.angleE), SEB: round(c.angleE2), difference: round(c.angleEdiff) }
      : null,
    anglesAtF: hasS
      ? { AFS: round(c.angleF), SFB: round(c.angleF2), difference: round(c.angleFdiff) }
      : null,
    angleEdiff: hasS ? round(c.angleEdiff) : null,
    angleFdiff: hasS ? round(c.angleFdiff) : null,
    bisectsAtE: angleDiff(c.angleEdiff),
    bisectsAtF: angleDiff(c.angleFdiff),
    bisectsAtBothFoci: angleDiff(c.angleEdiff) && angleDiff(c.angleFdiff),
    reflections: { M: pt(g.M), N: pt(g.N) },
    focalSums: {
      A: sum(atE, atFfromA),
      B: sum(atEtoB, atFfromB),
      expected: round(2 * c.major),
    },
    distancesFromEToReflections: { EM: dist(g.E, g.M), EN: dist(g.E, g.N) },
    distancesFromS: hasS
      ? { toM: dist(c.S, g.M), toN: dist(c.S, g.N), toF: dist(c.S, g.Ffocus) }
      : null,
    note: C.describe(state),
  };
}

export function actions(): GameActions {
  return {
    inspect: {
      describe:
        "For an ellipse centred at (200, 150) with semi-axes a along x and b along y, and points A and B at parameter angles angleA and angleB in degrees (the page's opening picture by default), find the foci E and F and the meeting point S of the two tangents, then report angles AES vs SEB at E and AFS vs SFB at F with their differences. It also reports the focal sums, the reflection distances EM, EN and SM, SN, SF from the proof, and says plainly when the tangents are parallel or A and B coincide so there is no S.",
      args: '{ "a": 80, "b": 60, "angleA": -135, "angleB": -81.8 }',
      run: (args) => {
        const C = core();
        return reading(C, stateFromEllipse(C, args));
      },
    },
    drag_point: {
      describe:
        "Drag A or B to a board point \"to\": [x, y] (the core snaps it back onto the ellipse), or drag a rectangle corner V0 to V3 to resize the ellipse, using the page's own move, then re-read the picture. The angles at E and F should still match — unless the drag makes the tangents parallel or A and B coincide, when there is no S.",
      args: '{ "point": "A", "to": [280, 150] }',
      run: (args) => {
        const C = core();
        const point = String(args.point ?? args.name ?? "");
        const legal = [...C.POINTS, ...C.CORNERS] as string[];
        if (!legal.includes(point)) {
          throw new Error(
            `argument "point" must be "A", "B", or a corner "V0".."V3", got ${JSON.stringify(args.point ?? args.name)}`,
          );
        }
        const to = readPointValue(args.to, '"to"');
        if ((C.CORNERS as string[]).includes(point) && !C.pointIsGood(to)) {
          throw new Error(
            `corner ${point} cannot go to (${to.x}, ${to.y}): the page allows a corner only more than 10 board units ` +
            `from each centre line (x = ${C.CX}, y = ${C.CY})`,
          );
        }
        const state = stateFromEllipse(C, args);
        const moved = C.move(state, point, to);
        if (!moved) throw new Error(`the core refused to move ${point} to (${to.x}, ${to.y})`);
        const snapped = (C.POINTS as string[]).includes(point)
          ? (moved as unknown as Record<string, Point>)[point]
          : moved.V[Number(point.slice(1))];
        return {
          point,
          requested: pt(to),
          snapped: pt(snapped),
          ...reading(C, moved),
        };
      },
    },
  };
}

/** The page's saved picture, plus the core's reading of the same points. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  if (stateVersion !== 1) {
    throw new Error(`unsupported Angle Bisectors in Ellipse state version ${stateVersion}`);
  }
  const here = readSavedState(C, state);
  return {
    stateVersion,
    ...reading(C, here),
    V: here.V.map(pt),
    A: pt(here.A),
    B: pt(here.B),
    showNames: here.showNames,
    showStatement: here.showStatement,
    showHint: here.showHint,
    explored: here.explored,
  };
}

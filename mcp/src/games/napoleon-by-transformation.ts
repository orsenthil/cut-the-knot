/*
 * run_game_logic actions and saved-position reader for Napoleon's Theorem by
 * Transformation (Bogomolny's NapoleonByTransformation applet).
 *
 * The real core is napoleon-by-transformation/napoleon-by-transformation-core.js,
 * copied into src/generated/cores/ at build time. Every number reported here is
 * measured by it. Coordinates are board units of the applet's 400 x 250 board,
 * y down as in Java, so a rotate with dir = +1 is clockwise on the screen.
 *
 * On each side of ABC an equilateral triangle is erected and its centroid taken.
 * The applet names each centroid by the vertex *opposite* its side: C′ is the
 * centroid on AB (turn index 0), A′ on BC (index 1), B′ on CA (index 2). A 120°
 * turn about C′ sends A to B, about A′ sends B to C, about B′ sends C to A, so
 * the three turns together are the identity; two of them compose to a 240° turn
 * that fixes the third centre. Unlike other Napoleon applets, the centre-index
 * order is C′, A′, B′ (not A′, B′, C′) and the turns run clockwise.
 *
 * This is an illustration: there is no win and no loss. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["napoleon-by-transformation"].NapoleonByTransformationCore;
type Core = ReturnType<typeof core>;

type Point = { x: number; y: number };
type State = {
  A: Point; B: Point; C: Point; P: Point;
  rots: number[]; pMoved: boolean; explored: boolean;
};
type Geometry = {
  A: Point; B: Point; C: Point; P: Point;
  vertices: Point[]; apexes: Point[]; centres: Point[];
  centreNames: string[]; rots: number[];
  path: Point[]; segments: Point[][]; current: Point;
  sides: number[]; centreAngles: number[];
  pPrime: Point; built: Point | null;
  claims: Record<string, boolean>;
  measures: { tol: number; scale: number };
};

/* The geometry is exact up to floating point; tidy only what we print. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : r6(v);
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const pts = (v: (Point | null | undefined)[]): (Point | null)[] => v.map(pt);
const close = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, scale);
const closePoint = (p: Point | null, q: Point, scale: number): boolean =>
  p !== null && close(p.x, q.x, scale) && close(p.y, q.y, scale);

/** Accept both the page's saved { x, y } and short [x, y] JSON. */
function asPoint(raw: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [num(o, "x"), num(o, "y")];
  } else {
    throw new Error(`argument "${label}" must be [x, y] or {x, y}, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`argument "${label}" is not a finite point`);
  return { x, y };
}

/** The applet's centre buttons: 0 = C′ on AB, 1 = A′ on BC, 2 = B′ on CA. */
function readRots(args: Json, fallback: number[]): number[] {
  const raw = args.rots;
  if (raw === undefined || raw === null) return fallback.slice();
  if (!Array.isArray(raw)) {
    throw new Error('"rots" must be an array of centre indices 0 (C′), 1 (A′), 2 (B′)');
  }
  if (raw.length > 12) throw new Error('"rots" may contain at most 12 turns');
  return raw.map((v, i) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 2) {
      throw new Error(`rots[${i}] must be 0 (C′), 1 (A′) or 2 (B′), got ${JSON.stringify(v)}`);
    }
    return n;
  });
}

/** The opening diagram unless a corner/P is overridden, then press the turns. */
function readState(C: Core, args: Json, fallbackRots: number[]): State {
  let s = C.start() as State;
  for (const name of ["A", "B", "C", "P"] as const) {
    const raw = args[name];
    if (raw !== undefined && raw !== null) s = C.move(s, name, asPoint(raw, name)) as State;
  }
  for (const i of readRots(args, fallbackRots)) s = C.addRotation(s, i) as State;
  return s;
}

/** The saved position, which must supply all four points; turns default to empty. */
function rebuild(C: Core, saved: Json): State {
  let s = C.start() as State;
  for (const name of ["A", "B", "C", "P"] as const) {
    s = C.move(s, name, asPoint(saved[name], name)) as State;
  }
  for (const i of readRots(saved, [])) s = C.addRotation(s, i) as State;
  return s;
}

/** How the applet numbers its centres, and the direction of its turns. */
const centreIndex = (C: Core) => ({
  "0": `${C.ROT_NAMES[0]} — centroid on AB, opposite C`,
  "1": `${C.ROT_NAMES[1]} — centroid on BC, opposite A`,
  "2": `${C.ROT_NAMES[2]} — centroid on CA, opposite B`,
  direction: "dir = +1 in Java's y-down coordinates, so every turn is clockwise on screen",
});

const OPENING = '{ "A": [204, 75], "B": [156.69872981077805, 150], "C": [243.30127018922192, 150.00000000000003] }';
const FULL_TURN = '{ "rots": [1, 2, 0] }';

export function actions(): GameActions {
  return {
    turns: {
      describe:
        "Apply the applet's 120° turns to the fourth point P. Each entry of `rots` is a centre button index: 0 = C′ (centroid on AB), 1 = A′ (on BC), 2 = B′ (on CA) — the applet numbers them C′, A′, B′ and names each by the opposite vertex, and its dir = +1 turns clockwise on screen. Corners A, B, C and the point P may each be given as [x, y] or {x, y} in the 400 x 250 board (y down; omitted means the opening diagram, points outside the board are clamped). Reports the name of each turn, P's position after every turn (the core's path), the final point, its displacement, whether the same sequence is the identity on a probe point, and all the core's claims. Defaults to rots [1, 2, 0] = A′ → B′ → C′, the page's full turn that brings P back where it started.",
      args: FULL_TURN,
      run: (args) => {
        const C = core();
        const s = readState(C, args, [1, 2, 0]);
        const g = C.geometry(s) as Geometry | null;
        if (!g) throw new Error("A, B, C and P must be finite points to apply the turns");

        /* An independent identity test: the same core rotation on a probe
         * point, so a special starting P cannot fake a full turn. */
        const probe = { x: g.A.x + 13.7, y: g.A.y - 8.3 };
        let q = probe;
        for (const i of s.rots) q = C.rotate(g.centres[i], q, C.T120, 1);
        const identityError = C.dist(q, probe);
        const threeDistinct = s.rots.length === 3 && new Set(s.rots).size === 3;

        return {
          board: C.VIEW,
          centreIndex: centreIndex(C),
          triangle: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
          P: pt(s.P),
          rots: s.rots,
          turnNames: s.rots.map((i) => C.ROT_NAMES[i]),
          path: g.path.map(pt),
          finalP: pt(g.current),
          displacement: r6(C.dist(g.current, s.P)),
          probeIdentityError: r6(identityError),
          isIdentity: identityError <= g.measures.tol,
          threeDistinctCentres: threeDistinct,
          turnsFixThirdCentre: g.claims.pairsFixThird === true,
          claims: { ...g.claims },
          status: C.describe(s),
          note:
            "Each press rotates P by 120° clockwise (in Java's y-down coordinates) about that centre. " +
            (threeDistinct
              ? "Exactly one turn about each of C′, A′ and B′ is a full 360° turn: the probe returns to itself and any P comes back to where it started. "
              : "Only a cyclic order using each centre once is the identity; any other sequence leaves P moved. ") +
            "This is an illustration with no win or loss; the tracker records exploration.",
        };
      },
    },

    proof_claims: {
      describe:
        "Measure every claim in the page's transformation proof on a triangle. A, B, C may each be given as [x, y] or {x, y} in the 400 x 250 board (y down; omit for the opening triangle, points outside are clamped). Erects the three equilateral triangles, takes their centroids C′ = centre 0 (on AB), A′ = centre 1 (on BC), B′ = centre 2 (on CA), and reports the apexes, the centroids, the sides and angles of the centroid triangle, and the core's checks: each turn carries A → B → C → A, the three cyclic orders are the identity, two turns are a 240° turn fixing the third centre, C′ turns about A′ then B′ back to C′, the 60°-inclined lines through A′ and B′ meet at that centre, and the centroid triangle is equilateral. Also spells out the centre-index and clockwise-direction quirks that distinguish this applet from other Napoleon diagrams.",
      args: OPENING,
      run: (args) => {
        const C = core();
        const s = readState(C, args, []);
        const g = C.geometry(s) as Geometry | null;
        if (!g) throw new Error("A, B and C must be finite points to measure the proof");

        return {
          board: C.VIEW,
          centreIndex: centreIndex(C),
          triangle: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
          equilateralTips: {
            onAB_Cprime: pt(g.apexes[0]),
            onBC_Aprime: pt(g.apexes[1]),
            onCA_Bprime: pt(g.apexes[2]),
          },
          centres: {
            Cprime: pt(g.centres[0]), Aprime: pt(g.centres[1]), Bprime: pt(g.centres[2]),
            centreNamesByIndex: g.centreNames,
          },
          centreTriangle: {
            sides: g.sides.map(r6),
            anglesDegrees: g.centreAngles.map(r6),
            equilateral: g.claims.napoleonEquilateral === true,
            tol: maybe(g.measures.tol),
          },
          intermediate: { pPrime: pt(g.pPrime), built: pt(g.built) },
          proof: {
            cornerTurns_Cprime_Aprime_Bprime: g.claims.cornerTurns === true,
            tripleIdentity: g.claims.tripleIdentity === true,
            pairsFixThirdCentre: g.claims.pairsFixThird === true,
            quadrilateral: g.claims.quadrilateral === true,
            intersectionIsCentre: g.claims.intersectionIsCentre === true,
            exterior: g.claims.exterior === true,
          },
          claims: { ...g.claims },
          status: C.describe(s),
          note:
            "The centroids are named by the vertex opposite their side, so turn index 0 is C′ on AB, index 1 is A′ on BC, index 2 is B′ on CA: the reverse of the A′, B′, C′ order used elsewhere. A 120° turn about C′ carries A to B, about A′ carries B to C, about B′ carries C to A, so the three turns compose to the identity and the 60° apex angles force the centroid triangle to be equilateral. Two turns leave the third centre fixed (a 240° turn), which is why the intermediate quadrilateral and the 60°-inclined lines meet as the page describes. All of this is measured by the applet's own core; dragging a corner through the others can reverse the exterior flag without breaking Napoleon's theorem.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon by Transformation state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Napoleon by Transformation position must be an object");
  }
  const C = core();
  const saved = {
    A: pt(state.A as Point | undefined), B: pt(state.B as Point | undefined),
    C: pt(state.C as Point | undefined), P: pt(state.P as Point | undefined),
    apexes: Array.isArray(state.apexes) ? pts(state.apexes as (Point | null)[]) : null,
    centres: Array.isArray(state.centres) ? pts(state.centres as (Point | null)[]) : null,
    rots: Array.isArray(state.rots) ? state.rots.slice() : null,
    path: Array.isArray(state.path) ? pts(state.path as (Point | null)[]) : null,
    claims: state.claims && typeof state.claims === "object" ? state.claims as Json : null,
  };

  let s: State;
  let savedReadable = true;
  try {
    s = rebuild(C, state);
  } catch {
    s = C.start() as State;
    savedReadable = false;
  }
  const g = savedReadable ? C.geometry(s) as Geometry | null : null;
  const savedClaims = (saved.claims ?? {}) as Json;
  const claimAgreement = g
    ? Object.fromEntries(Object.entries(g.claims).map(([key, value]) => [
        key, savedClaims[key] === undefined ? null : savedClaims[key] === value,
      ]))
    : null;
  const scale = g ? g.measures.scale : 1;
  const savedPointsMatchCore = g ? {
    A: closePoint(saved.A, g.A, scale), B: closePoint(saved.B, g.B, scale),
    C: closePoint(saved.C, g.C, scale), P: closePoint(saved.P, g.P, scale),
    apexes: [0, 1, 2].map((i) => closePoint(saved.apexes ? saved.apexes[i] as Point | null : null, g.apexes[i], scale)),
    centres: [0, 1, 2].map((i) => closePoint(saved.centres ? saved.centres[i] as Point | null : null, g.centres[i], scale)),
    path: g.path.length === (saved.path ? saved.path.length : -1) &&
      g.path.every((p, i) => closePoint(saved.path ? saved.path[i] as Point | null : null, p, scale)),
  } : null;

  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    triangle: g ? { A: pt(g.A), B: pt(g.B), C: pt(g.C) } : null,
    P: g ? pt(g.P) : null,
    centres: g ? {
      Cprime: pt(g.centres[0]), Aprime: pt(g.centres[1]), Bprime: pt(g.centres[2]),
    } : null,
    centreTriangle: g ? {
      sides: g.sides.map(r6), anglesDegrees: g.centreAngles.map(r6),
      equilateral: g.claims.napoleonEquilateral === true,
    } : null,
    turns: g ? { indices: g.rots, names: g.rots.map((i) => C.ROT_NAMES[i]), path: g.path.map(pt) } : null,
    claims: g ? { ...g.claims } : null,
    claimAgreement,
    savedPointsMatchCore,
    status: g ? C.describe(s) : null,
    isIllustration: C.result(s) === null,
    note:
      "Track.state saves the four draggable points A,B,C,P, the three apexes and centroids, the stack of turn indices, P's path after those turns and the core's own claims. The real core rebuilds the same diagram from the saved points and turn indices alone, so each saved number can be checked against a fresh computation. " +
      (savedReadable && g
        ? "The centre triangle, the corner turns, the three-turn identity and the two-turn fixed-centre claim are all measured again above. "
        : "The saved points or turns could not be read, so the core reading is null. ") +
      "This is an illustration: there is no win or loss, only exploration.",
  };
}

/*
 * run_game_logic actions and saved-position reader for Obtuse Triangle -- the
 * "Eight Selections in Six Sectors" illustration. Three points A, B, C sit on
 * a circle together with their antipodes A', B', C'; picking one from each
 * pair gives eight inscribed triangles. For three distinct, non-antipodal
 * points exactly six are obtuse and two acute (the two acute ones are
 * antipodal complements), so the page's 6/8 = 3/4 is a count, not a sample.
 * A diameter makes four of the eight right triangles instead.
 *
 * Everything measured here runs through the game's real core, copied at build
 * time from obtuse-triangle/obtuse-triangle-core.js into src/generated/cores/.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { c: Point; r: number };
type Counts = { obtuse: number; acute: number; right: number };
type State = {
  A: Point; B: Point; C: Point;
  selection: number; hint: boolean; explored: boolean; options: Json;
};
type Geometry = {
  circle: Circle; X: Point;
  A: Point; B: Point; C: Point; Ap: Point; Bp: Point; Cp: Point;
  triples: Point[][]; names: string[]; words: string[]; counts: Counts;
  selection: number;
  selected: { name: string; points: Point[]; word: string; angles: number[] } | null;
};
type Core = {
  VIEW: { width: number; height: number };
  CENTER: Point; RADIUS: number; CIRCLE: Circle; X: Point;
  START_ANGLES: { A: number; B: number; C: number };
  CHOICES: string[]; TRIPLE_NAMES: string[]; TRIPLE_FLAGS: number[][];
  WORDS: string[]; RIGHT_EPS: number;
  pointOnCircle(circle: Circle, t: number): Point;
  angleOf(p: Point, circle: Circle): number;
  antipode(p: Point, circle: Circle): Point;
  dist(p: Point, q: Point): number;
  project(p: Point): Point;
  signedAngle(o: Point, p: Point, q: Point): number;
  classifyTriangle(p: Point, q: Point, r: Point): string;
  isRight(p: Point, q: Point, r: Point): boolean;
  isObtuse(p: Point, q: Point, r: Point): boolean;
  start(options?: Json): State;
  setSelection(state: State, index: number): State;
  geometry(state: State): Geometry;
  isGeneral(state: State, eps?: number): boolean;
  describe(state: State): string;
  result(state: State): null;
};

const core = (): Core =>
  cores["obtuse-triangle"].ObtuseTriangleCore as unknown as Core;

const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Point): Point => ({ x: r6(p.x), y: r6(p.y) });
const deg = (t: number): number => r6(Math.abs(t) * 180 / Math.PI);
const TAU = 2 * Math.PI;

/** A point as the page saves it ({x, y}) or the short [x, y] form. */
function readPoint(v: unknown, where: string): Point {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y] or {x, y}`);
    const x = Number(v[0]); const y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${where} needs two finite numbers`);
    return { x, y };
  }
  if (v !== null && typeof v === "object" && !Array.isArray(v)) {
    const o = v as Json;
    if (o.x === undefined || o.x === null || o.y === undefined || o.y === null) {
      throw new Error(`${where} must have numeric x and y`);
    }
    const x = Number(o.x); const y = Number(o.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${where} needs finite x and y`);
    return { x, y };
  }
  throw new Error(`${where} must be [x, y] or {x, y}`);
}

const savedPoint = (v: unknown, fallback: Point): Point => {
  try { return readPoint(v, "saved point"); } catch { return { ...fallback }; }
};

/** The interior angles at the three vertices of a chosen triple, in degrees. */
const anglesDeg = (C: Core, tri: Point[]): number[] =>
  tri.map((p, k) => deg(C.signedAngle(p, tri[(k + 1) % 3], tri[(k + 2) % 3])));

/** The choice with all three antipodal flags flipped (the paired triangle). */
function complementIndex(C: Core, i: number): number {
  return C.TRIPLE_FLAGS.findIndex((f) => f.every((v, bit) => v !== C.TRIPLE_FLAGS[i][bit]));
}

/** A named verdict for every one of the eight triples, with its angles. */
function allTriangles(C: Core, g: Geometry) {
  return g.names.map((name, i) => ({
    name,
    verdict: g.words[i],
    anglesDeg: anglesDeg(C, g.triples[i]),
    complementOf: complementIndex(C, i),
  }));
}

/** Build a core state from rim angles in degrees, or explicit A, B, C points. */
function verticesFromArgs(C: Core, args: Json): Point[] {
  const base = C.start({});
  if (args.angles !== undefined && args.angles !== null) {
    if (!Array.isArray(args.angles) || args.angles.length !== 3) {
      throw new Error('argument "angles" must be three rim angles in degrees');
    }
    return args.angles.map((v, i) => {
      const d = Number(v);
      if (!Number.isFinite(d)) throw new Error(`angles[${i}] must be finite degrees`);
      return C.pointOnCircle(C.CIRCLE, d * Math.PI / 180);
    });
  }
  const defaults = [base.A, base.B, base.C];
  return ["A", "B", "C"].map((name, i) =>
    args[name] === undefined || args[name] === null
      ? { ...defaults[i] }
      : C.project(readPoint(args[name], `argument "${name}"`)));
}

export function actions(): GameActions {
  return {
    eight_choices: {
      describe:
        "For three points on the circle (rim angles in degrees via `angles`, or explicit `A`, `B`, `C` as {x,y}/[x,y], defaulting to the applet's equilateral opening), run the real core on all eight choices of one point from each antipodal pair. Reports each named triangle's verdict and three angles, the obtuse/acute/right counts and the 6/8 = 3/4 share; `choice` (the Choice dropdown index 0-8, default 1) highlights one triple through the core's CheckAngles.",
      args: '{ "angles": [20, 140, 260], "choice": 1 }',
      run: (args) => {
        const C = core();
        const [A, B, Cc] = verticesFromArgs(C, args);
        const choice = num(args, "choice", 1);
        if (!Number.isInteger(choice) || choice < 0 || choice > 8) {
          throw new Error('argument "choice" must be an integer from 0 to 8 (0 is the blank Choice)');
        }
        const s = C.setSelection({ ...C.start({}), A, B, C: Cc }, choice);
        const g = C.geometry(s);
        const acute = g.words.map((w, i) => (w === "acute" ? i : -1)).filter((i) => i >= 0);
        return {
          circle: { c: pt(C.CIRCLE.c), r: C.CIRCLE.r },
          vertices: { A: pt(A), B: pt(B), C: pt(Cc), Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
          generalPosition: C.isGeneral(s),
          triangles: allTriangles(C, g),
          acutePair: acute.map((i) => ({ name: g.names[i], complementOf: complementIndex(C, i) })),
          counts: g.counts,
          probability: {
            obtuse: g.counts.obtuse, total: 8,
            fraction: r6(g.counts.obtuse / 8), claim: "6/8 = 3/4",
          },
          choice,
          selected: g.selected
            ? { name: g.selected.name, verdict: g.selected.word, anglesDeg: anglesDeg(C, g.selected.points) }
            : null,
          status: C.describe(s),
          note:
            "The six rim points are A, B, C and their antipodes; the applet's Choice picks one from each of the three pairs. " +
            "CheckAngles calls a triangle obtuse when an interior angle exceeds a right angle, right when it lies within the " +
            `${C.RIGHT_EPS}-radian band of 90 degrees, else acute (it tests obtuse first). ` +
            "For three distinct, non-antipodal points exactly six of the eight are obtuse and the two acute ones are antipodal complements, so 3/4 is an exact count, not a simulation. " +
            "The signed angles carry the sign of the screen cross product; CheckAngles uses their magnitudes, which are the interior angles reported here.",
        };
      },
    },

    probability_right_verdict: {
      describe:
        "Verify the page's claims with the real core on a grid of general-position triples: every one gives 6 obtuse and 2 acute (3/4), the acute pair are antipodal complements, and the semicircle test (largest gap over pi) agrees. Then show the third verdict at a degeneracy: with the diameter AA' four triangles become right, and the applet's 0.005-radian right band is probed just under and just over 90 degrees. `grid` (default 90) sets the angle grid.",
      args: '{ "grid": 90 }',
      run: (args) => {
        const C = core();
        const grid = num(args, "grid", 90);
        if (!Number.isInteger(grid) || grid < 8 || grid > 360) {
          throw new Error('argument "grid" must be an integer from 8 to 360');
        }
        const onCircle = (t: number): Point => C.pointOnCircle(C.CIRCLE, t);
        let used = 0; let skipped = 0; let wrongCount = 0;
        let wrongComplement = 0; let wrongSemicircle = 0; let obtuseShare = 0;
        for (let bi = 1; bi < grid; bi++) {
          for (let ci = 1; ci < grid; ci++) {
            const s: State = {
              ...C.start({}), A: onCircle(0),
              B: onCircle(TAU * bi / grid), C: onCircle(TAU * ci / grid),
              selection: -1,
            };
            if (!C.isGeneral(s)) { skipped++; continue; }
            used++;
            const g = C.geometry(s);
            if (g.counts.obtuse !== 6 || g.counts.acute !== 2 || g.counts.right !== 0) wrongCount++;
            obtuseShare += g.counts.obtuse / 8;
            const acute = g.words.map((w, i) => (w === "acute" ? i : -1)).filter((i) => i >= 0);
            if (acute.length !== 2 || complementIndex(C, acute[0]) !== acute[1]) wrongComplement++;
            g.triples.forEach((tri, k) => {
              const ts = tri.map((p) => C.angleOf(p, C.CIRCLE)).sort((a, b) => a - b);
              const gap = Math.max(ts[1] - ts[0], ts[2] - ts[1], TAU - ts[2] + ts[0]);
              const verdict = gap > Math.PI + 1e-9 ? "obtuse" : gap < Math.PI - 1e-9 ? "acute" : "right";
              if (verdict !== g.words[k]) wrongSemicircle++;
            });
          }
        }

        // A at 0 and B at its antipode is a diameter; C at 1.1 rad keeps the
        // right verdicts away from floating-point ties at exactly pi/2.
        const a = onCircle(0); const b = C.antipode(a, C.CIRCLE); const c = onCircle(1.1);
        const degState: State = { ...C.start({}), A: a, B: b, C: c, selection: -1 };
        const dg = C.geometry(degState);

        const vertex = onCircle(0); const p1 = onCircle(2.0);
        const near = onCircle(2.0 + Math.PI - 0.008);
        const far = onCircle(2.0 + Math.PI + 0.012);
        const nearAngle = Math.abs(C.signedAngle(vertex, p1, near)) * 180 / Math.PI;
        const farAngle = Math.abs(C.signedAngle(vertex, p1, far)) * 180 / Math.PI;

        return {
          grid,
          arrangements: { generalPosition: used, skippedAsDiameterOrCoincident: skipped },
          claims: {
            alwaysSixObtuseTwoAcute: wrongCount === 0,
            wrongCount,
            acuteChoicesAreAntipodalComplements: wrongComplement === 0,
            semicircleCriterionAgrees: wrongSemicircle === 0,
            meanObtuseShare: r6(used ? obtuseShare / used : NaN),
            probability: "6/8 = 3/4",
          },
          degeneracy: {
            points: { A: pt(a), B: pt(b), C: pt(c) },
            counts: dg.counts,
            words: dg.words,
            diameterTriangleVerdict: C.classifyTriangle(a, b, c),
            status: C.describe(degState),
            note:
              "Once B is the antipode of A, AA' is a diameter: by Thales' theorem any triangle using that diameter is right, " +
              "while the four choices that pick the same rim point twice are degenerate and come out acute. " +
              "Because CheckAngles tests obtuse before right, a diameter triangle whose measured angle lands a hair above pi/2 " +
              "in floating point can be labelled obtuse rather than right; the verdict is still not the 6/2 split.",
          },
          rightBand: {
            toleranceRadians: C.RIGHT_EPS,
            nearAngleDeg: r6(nearAngle), farAngleDeg: r6(farAngle),
            nearIsRight: C.isRight(vertex, p1, near),
            farIsRight: C.isRight(vertex, p1, far),
            farIsObtuse: C.isObtuse(vertex, p1, far),
            note:
              `IsRight accepts an angle within ${C.RIGHT_EPS} radians (about ${r6(C.RIGHT_EPS * 180 / Math.PI)} degrees) of 90. ` +
              "Here the inscribed angle is a little under 90 (called right) and a little over 90 (called obtuse), even though both are close.",
          },
          note:
            "The sweep places A at angle 0 and walks B and C over the grid, skipping coincident and antipodal pairs with the core's " +
            "isGeneral test; no general case falls inside the right band, so the split is 6 obtuse, 2 acute, 0 right every time. " +
            "Independently, a triple is obtuse exactly when its three rim points lie in an open semicircle (largest gap over pi).",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Obtuse Triangle state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Obtuse Triangle position must be an object");
  }
  const C = core();
  const base = C.start({});
  const A = savedPoint(state.A, base.A);
  const B = savedPoint(state.B, base.B);
  const Cc = savedPoint(state.C, base.C);
  const rawSelection = Number(state.selection);
  const selection = Number.isInteger(rawSelection) && rawSelection >= -1 && rawSelection <= 7
    ? rawSelection : -1;
  const hint = state.hint === true;
  const s: State = { ...base, A, B, C: Cc, selection, hint };
  const g = C.geometry(s);

  const rawCounts = state.counts;
  const savedCounts = rawCounts !== null && typeof rawCounts === "object" && !Array.isArray(rawCounts)
    ? rawCounts as Json : null;
  const countsMatch = savedCounts !== null
    && Number(savedCounts.obtuse) === g.counts.obtuse
    && Number(savedCounts.acute) === g.counts.acute
    && Number(savedCounts.right) === g.counts.right;
  const rawCircle = state.circle;
  const savedCircle = rawCircle !== null && typeof rawCircle === "object" && !Array.isArray(rawCircle)
    ? rawCircle as Json : null;
  const circleMatches = savedCircle !== null
    && savedPoint(savedCircle.c, C.CIRCLE.c).x === C.CIRCLE.c.x
    && savedPoint(savedCircle.c, C.CIRCLE.c).y === C.CIRCLE.c.y
    && Number(savedCircle.r) === C.CIRCLE.r;

  return {
    ...state,
    stateVersion,
    A: pt(A), B: pt(B), C: pt(Cc),
    selection, hint,
    reading: {
      vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C), Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
      circle: { c: pt(C.CIRCLE.c), r: C.CIRCLE.r },
      savedCircleMatchesCore: circleMatches,
      generalPosition: C.isGeneral(s),
      triangles: allTriangles(C, g),
      counts: g.counts,
      savedCounts,
      savedCountsMatch: countsMatch,
      probability: {
        obtuse: g.counts.obtuse, total: 8,
        fraction: r6(g.counts.obtuse / 8), claim: "6/8 = 3/4",
      },
      savedTriple: state.triple === undefined || state.triple === null ? null : state.triple,
      savedVerdict: state.verdict === undefined || state.verdict === null ? null : state.verdict,
      selected: g.selected
        ? { name: g.selected.name, verdict: g.selected.word, anglesDeg: anglesDeg(C, g.selected.points) }
        : null,
      status: C.describe(s),
      result: C.result(s),
      note:
        "Track.state saved the three draggable points and their antipodes, the circle, the Choice selection, the named triple " +
        "and its verdict, the eight-triangle counts and the hint flag. The core rebuilds all eight verdicts from A, B and C: " +
        "for general-position points six are obtuse and the two acute choices are antipodal complements. " +
        "This is a demonstration (the core's result() is null), so the tracker records only exploration, never a win or loss.",
    },
  };
}

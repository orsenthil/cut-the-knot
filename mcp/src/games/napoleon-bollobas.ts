/*
 * run_game_logic actions and saved-position reader for Napoleon Bollobas.
 *
 * This is Alexander Bogomolny's NapoleonBollobas applet, the third (complex
 * number) proof of Napoleon's theorem from Bollobás, The Art of Mathematics:
 * Coffee Time in Memphis, pp. 124-125. With j = e^(i pi/3) (so j^3 = -1) and
 * a = CA', b = AB', c = BC' the page claims A'B = ja, B'C = jb, C'A = jc,
 * a + b + c = 0 and A'B' = j A'C', whence the centroids A', B', C' form an
 * equilateral triangle. The real core is
 * napoleon-bollobas/napoleon-bollobas-core.js, copied into src/generated/cores/
 * at build time; it also keeps the Java applet's quirk of leaving the stored
 * apexes frozen while a corner sits within 2 pixels of its opposite apex.
 * This is not the napoleon, napoleon-polygons, general-napoleon,
 * hinged-napoleon, napoleon-relative, napoleon-smyth or napoleon-by-
 * transformation applets. See _shared.ts for the module shape.
 *
 * All coordinates are in the illustration's 420 x 300 viewBox, y downward.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Vectors = { a: Point; b: Point; c: Point; ja: Point; jb: Point; jc: Point; sum: Point };
type Computed = {
  A: Point; B: Point; C: Point;
  apex: Point[];
  centers: Point[];
  vectors: Vectors;
  sides: number[];
  error: {
    sum: number; rotateA: number; rotateB: number; rotateC: number;
    napoleonSide: number; napoleonTurn: number; erectedSides: number;
  };
  claims: {
    erectedEquilateral: boolean; vectorSum: boolean;
    rotatedVectors: boolean; napoleonEquilateral: boolean;
  };
  tol: number;
  signedArea: number;
};
type Geometry = Computed & { frozen: boolean };
type Core = {
  GUARD: number;
  ANGLE: number;
  point: (x: number, y: number) => Point;
  timesJ: (v: Point) => Point;
  compute: (A: Point, B: Point, C: Point, apexOverride?: Point[] | null) => Computed | null;
  frozenBy: (A: Point, B: Point, C: Point, cache: { apex: Point[] } | null) => boolean;
  geometry: (state: Json) => Geometry | null;
  refresh: (state: Json) => Json;
  start: (o?: Json) => Json;
  describe: (state: Json) => string;
  result: (state: Json) => null;
};

const core = (): Core => cores["napoleon-bollobas"].NapoleonBollobasCore as unknown as Core;

const IDENTITY =
  "This is the NapoleonBollobas applet (Bollobás's complex-number proof), with the six vectors a,b,c,ja,jb,jc and the names/emphasis checkboxes — not the napoleon, napoleon-polygons, general-napoleon, hinged-napoleon, napoleon-relative, napoleon-smyth or napoleon-by-transformation applets.";

const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Point): Point => ({ x: r6(p.x), y: r6(p.y) });
const distance = (p: Point, q: Point): number => Math.hypot(p.x - q.x, p.y - q.y);
const distanceVec = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const maxOf = (xs: number[]): number => Math.max(...xs);
const safe = <T>(f: () => T): T | null => { try { return f(); } catch { return null; } };

/** A corner as the page saves it ({x, y}) or as short [x, y] JSON. */
function asPoint(raw: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or {x, y}`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [num(o, "x"), num(o, "y")];
  } else {
    throw new Error(`${label} must be [x, y] or {x, y}, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${label} is not a finite point`);
  return { x, y };
}

function asPointArray(raw: unknown, label: string, count: number): Point[] {
  if (!Array.isArray(raw) || raw.length !== count) {
    throw new Error(`${label} must be ${count} points`);
  }
  return raw.map((p, i) => asPoint(p, `${label}[${i}]`));
}

function asVectors(raw: unknown, label: string): Vectors {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label} must be the six named vectors plus sum`);
  }
  const o = raw as Json;
  return {
    a: asPoint(o.a, `${label}.a`), b: asPoint(o.b, `${label}.b`), c: asPoint(o.c, `${label}.c`),
    ja: asPoint(o.ja, `${label}.ja`), jb: asPoint(o.jb, `${label}.jb`), jc: asPoint(o.jc, `${label}.jc`),
    sum: asPoint(o.sum, `${label}.sum`),
  };
}

/** Corners default to the applet's own opening triangle. */
function readTriangle(K: Core, args: Json): { A: Point; B: Point; C: Point } {
  const s = K.start({});
  return {
    A: args.A !== undefined && args.A !== null ? asPoint(args.A, "A") : asPoint(s.A, "A"),
    B: args.B !== undefined && args.B !== null ? asPoint(args.B, "B") : asPoint(s.B, "B"),
    C: args.C !== undefined && args.C !== null ? asPoint(args.C, "C") : asPoint(s.C, "C"),
  };
}

/** The fresh Compute() for finite, non-degenerate corners. */
function construct(K: Core, A: Point, B: Point, C: Point): Computed {
  const g = K.compute(A, B, C);
  if (!g) throw new Error("A, B and C must be finite points");
  return g;
}

/** The example corners are exactly the ones the live page saved in the fixture. */
const SAMPLE = '{ "A": {"x":275,"y":75}, "B": {"x":280,"y":165}, "C": {"x":175,"y":195} }';

export function actions(): GameActions {
  return {
    complex_vectors: {
      describe:
        "For a triangle ABC (corners as {x,y} or [x,y], in the applet's 420x300 board; omitted corners use its opening triangle), run the real Compute() and report the erected apexes, the centroids A',B',C', and the six vectors a,b,c,ja,jb,jc. It checks with j = e^(i pi/3) that j^3 = -1, a+b+c = 0, A'B = ja (and B'C = jb, C'A = jc), A'B' = j A'C', and that both the erected triangles and Napoleon's centre triangle are equilateral, with every measured error against the core's own tolerance.",
      args: SAMPLE,
      run: (args) => {
        const K = core();
        const { A, B, C } = readTriangle(K, args);
        const g = construct(K, A, B, C);
        const v = g.vectors;
        /* timesJ applied three times is a 180-degree turn: j^3 = -1. */
        const j = K.timesJ(K.point(1, 0));
        const j2 = K.timesJ(j);
        const j3 = K.timesJ(j2);
        const negUnit = K.point(-1, 0);
        const minusA = K.point(-v.a.x, -v.a.y);
        const tol = g.tol;
        const vecChecks = {
          jCubedIsMinusOne: distance(j3, negUnit) <= tol,
          vectorSumIsZero: Math.hypot(v.sum.x, v.sum.y) <= tol,
          AprimeBIsJa: distance(K.point(B.x - g.centers[0].x, B.y - g.centers[0].y), v.ja) <= tol
            && distance(v.ja, K.timesJ(v.a)) <= tol,
          BprimeCIsJb: distance(K.point(C.x - g.centers[1].x, C.y - g.centers[1].y), v.jb) <= tol
            && distance(v.jb, K.timesJ(v.b)) <= tol,
          CprimeAIsJc: distance(K.point(A.x - g.centers[2].x, A.y - g.centers[2].y), v.jc) <= tol
            && distance(v.jc, K.timesJ(v.c)) <= tol,
          napoleonSideIsJTurn: distance(
            K.point(g.centers[1].x - g.centers[0].x, g.centers[1].y - g.centers[0].y),
            K.timesJ(distanceVec(g.centers[2], g.centers[0])),
          ) <= tol,
          timesJCubedUndoesA: distance(K.timesJ(K.timesJ(K.timesJ(v.a))), minusA) <= tol,
        };
        return {
          triangle: { A: pt(A), B: pt(B), C: pt(C) },
          apexes: { A2: pt(g.apex[0]), B2: pt(g.apex[1]), C2: pt(g.apex[2]) },
          centers: { Aprime: pt(g.centers[0]), Bprime: pt(g.centers[1]), Cprime: pt(g.centers[2]) },
          vectors: {
            a: pt(v.a), b: pt(v.b), c: pt(v.c),
            ja: pt(v.ja), jb: pt(v.jb), jc: pt(v.jc), sum: pt(v.sum),
          },
          j: {
            angle: K.ANGLE,
            j: pt(j), jSquared: pt(j2), jCubed: pt(j3),
            note: "j = cos(60deg) + i sin(60deg); three such turns give the vector (-1, 0), i.e. j^3 = -1.",
          },
          napoleonSideLengths: g.sides.map(r6),
          signedArea: r6(g.signedArea),
          claims: { ...g.claims },
          vecChecks,
          errors: { ...g.error },
          tolerance: tol,
          allClaimsHold: Object.values(g.claims).every(Boolean) && Object.values(vecChecks).every(Boolean),
          note: `${IDENTITY} The three equilateral triangles on the sides of ABC have centroids A',B',C'; the vector identities force A'B'C' to be equilateral (Napoleon's theorem). The illustration has no win or loss: the core's result() is null.`,
        };
      },
    },
    frozen_apex: {
      describe:
        "Shows the Java applet's 2-pixel frozen-apex quirk with the real core: from a cached set of correct apexes, put corner A delta pixels from the cached A'' (delta must be below GUARD = 2). The guard leaves the stale cached apexes on the picture and refresh() does not update the cache; move A 5 pixels away and the apex is recomputed. It also reports the core's frozenBy verdict and the status sentence in each case.",
      args: '{ "delta": 1 }',
      run: (args) => {
        const K = core();
        const delta = num(args, "delta", 1);
        if (!Number.isFinite(delta) || delta < 0 || delta >= K.GUARD) {
          throw new Error(`"delta" must be a number from 0 to just under ${K.GUARD}`);
        }
        const s = K.start({});
        const A0 = asPoint(s.A, "A"), B = asPoint(s.B, "B"), C = asPoint(s.C, "C");
        const fresh = construct(K, A0, B, C);
        const cachedApex = fresh.apex.map((p) => K.point(p.x, p.y));
        const farDelta = K.GUARD + 3;
        const at = (d: number) => {
          const A = K.point(fresh.apex[0].x + d, fresh.apex[0].y);
          const state: Json = {
            A, B, C, cache: { apex: cachedApex },
            options: { names: false, emphasis: false }, explored: true,
          };
          const g = K.geometry(state)!;
          const updated = K.refresh(state);
          const recomputed = construct(K, A, B, C);
          return {
            A: pt(A),
            distanceToCachedApex0: r6(distance(A, cachedApex[0])),
            frozenByGuard: K.frozenBy(A, B, C, state.cache as { apex: Point[] }),
            frozen: g.frozen,
            /* A'' (index 0) is erected on BC and does not move when A moves;
               B'' and C'' (indices 1,2) do, so they reveal the stale cache. */
            apexOnScreen: g.apex.map(pt),
            apexIfRecomputed: recomputed.apex.map(pt),
            staleApexIndices: g.apex
              .map((p, i) => (distance(p, recomputed.apex[i]) > 1e-9 ? i : -1))
              .filter((i) => i >= 0),
            apexEqualsCache: g.apex.every((p, i) => distance(p, cachedApex[i]) < 1e-9),
            cacheUnchangedByRefresh: updated === state,
            status: K.describe(state),
          };
        };
        const near = at(delta);
        const far = at(farDelta);
        return {
          guardPixels: K.GUARD,
          near, far,
          quirkReproduced: near.frozen && !far.frozen
            && near.staleApexIndices.length > 0 && far.staleApexIndices.length === 0
            && near.cacheUnchangedByRefresh && !far.cacheUnchangedByRefresh,
          note: `${IDENTITY} The applet's Compute() returns early while any original vertex lies within ${K.GUARD} pixels of its opposite apex, so the displayed apexes are the stale cached ones even though the triangle has moved. This is a preserved drawing quirk, not a mathematical claim about j or Napoleon's triangle; refresh() keeps the cache untouched exactly when the guard fires.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon Bollobas state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Napoleon Bollobas position must be an object");
  }
  const K = core();
  const A = asPoint(state.A, "saved A");
  const B = asPoint(state.B, "saved B");
  const C = asPoint(state.C, "saved C");
  const frozen = state.frozen === true;
  const savedApex = safe(() => asPointArray(state.apex, "saved apex", 3));
  const savedCenters = safe(() => asPointArray(state.centers, "saved centers", 3));
  const savedVectors = safe(() => asVectors(state.vectors, "saved vectors"));
  /* When the page was frozen it published the stale cached apexes; feed them
     back as the cache so geometry() reproduces exactly what was on screen. */
  const cache = frozen && savedApex ? { apex: savedApex } : null;
  const g = K.geometry({
    A, B, C, cache,
    options: state.options && typeof state.options === "object" ? state.options : { names: false, emphasis: false },
    explored: true,
  });
  if (!g) throw new Error("the saved A, B and C cannot be measured by the core");
  const fresh = K.compute(A, B, C)!;
  const compare = (saved: Point[] | null, corePoints: Point[]): number | null =>
    saved === null ? null : r6(maxOf(saved.map((p, i) => distance(p, corePoints[i]))));
  const v = g.vectors;
  const vMax = savedVectors === null ? null : r6(maxOf(
    (["a", "b", "c", "ja", "jb", "jc", "sum"] as const).map((key) => distance(savedVectors[key], v[key])),
  ));
  const savedState: Json = {
    A, B, C, cache,
    options: state.options && typeof state.options === "object" ? state.options : { names: false, emphasis: false },
    explored: true,
  };
  return {
    ...state,
    stateVersion,
    reading: {
      frozen: g.frozen,
      apex: g.apex.map(pt),
      centers: g.centers.map(pt),
      vectors: {
        a: pt(v.a), b: pt(v.b), c: pt(v.c),
        ja: pt(v.ja), jb: pt(v.jb), jc: pt(v.jc), sum: pt(v.sum),
      },
      napoleonSideLengths: g.sides.map(r6),
      signedArea: r6(g.signedArea),
      claims: { ...g.claims },
      errors: { ...g.error },
      tolerance: r6(g.tol),
      status: K.describe(savedState),
      apexIfRecomputed: fresh.apex.map(pt),
      note: "With j = e^(i pi/3), the six vectors close (a+b+c=0, A'B=ja, B'C=jb, C'A=jc) and A'B'=j A'C', so A'B'C' is equilateral. apexIfRecomputed is what Compute() would draw without the saved cache; it differs from apex only when the page was frozen by the 2-pixel guard.",
    },
    agreement: {
      frozenMatches: frozen === g.frozen,
      apexMaxError: compare(savedApex, g.apex),
      centersMaxError: compare(savedCenters, g.centers),
      vectorsMaxError: vMax,
      agreesWithinOnePixel: compare(savedApex, g.apex) !== null
        && (compare(savedApex, g.apex) as number) < 1
        && (compare(savedCenters, g.centers) as number) < 1
        && vMax !== null && vMax < 1,
    },
    note: `${IDENTITY} Track.state saves A,B,C, the displayed apexes and centroids, the six vectors, the two checkbox options and the frozen flag. The reading rebuilds that picture with the page's real core; all claims are core-derived. This is an illustration: there is no win, loss or end.`,
  };
}

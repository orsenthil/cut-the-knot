/*
 * run_game_logic actions and saved-position reader for Monge's Three-Circles
 * Theorem (the "Monge from Desargues" applet).
 *
 * Three circles have two external common tangents each; for every pair those
 * tangents meet at the external centre of similitude X, Y, Z. The page claims
 * X, Y, Z are collinear. Its proof draws one tangent from each pair: the three
 * chosen tangents form a triangle A'B'C' whose angle bisectors through the
 * circle centres A, B, C meet at the finite incenter I'. So ABC and A'B'C' are
 * perspective from the point I', and Desargues' theorem makes them perspective
 * from a line — that line is XYZ. Equal radii send a centre of similitude to
 * infinity; three equal radii send the Monge line to infinity.
 *
 * This is the separate 'monge-desargues' applet's *other* Desargues route:
 * there two triangles built from marked corresponding points on the circles
 * are perspective from infinity, while here the perspective point is the
 * finite incenter of the tangent triangle. Both prove the same collinearity.
 *
 * Every number below is measured by the real core
 * (monge-theorem/monge-theorem-core.js, copied into src/generated/cores/ at
 * build time). Coordinates are board units of the page's 640 x 460 viewBox,
 * y downward. Example arguments are the six draggable dots the live page saved
 * in porting/live-fixtures/monge-theorem.json. See _shared.ts for module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Line = { m_1: Pt; m_2: Pt };
type Pair = { i: number; j: number; lines: Line[] | null; one: Line | null };
type ExternalCenter = { infinite: boolean; point?: Pt; direction?: Pt };
type Geometry = {
  possible: boolean;
  circles: Circle[];
  pairs: Pair[];
  A1: Pt | null; B1: Pt | null; C1: Pt | null;
  X: Pt | null; Y: Pt | null; Z: Pt | null;
  I: Pt | null;
  infinite: boolean[];
};
type Claims = {
  possible: boolean;
  reason?: string;
  tangent?: boolean[];
  bisect?: boolean[];
  externalCenters?: ExternalCenter[];
  centerMatches?: boolean[];
  radiusRatios?: (number | null)[];
  collinear?: boolean;
  collinearityError?: number | null;
  concurrence?: boolean;
  incenter?: boolean;
  incenterPoint?: Pt | null;
};
type Dots = { A: Pt; RA: Pt; B: Pt; RB: Pt; C: Pt; RC: Pt };
type State = Dots & {
  options: { names: boolean; line: boolean; hint: boolean };
  explored: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  STEP: number;
  EPS: number;
  start(): State;
  circles(s: State): Circle[];
  geometry(s: State): Geometry;
  externalCenter(c1: Circle, c2: Circle): ExternalCenter;
  claims(s: State): Claims;
  describe(s: State): string;
  dist(p: Pt, q: Pt): number;
  finitePoint(p: Pt | null | undefined): boolean;
};

const core = (): Core =>
  cores["monge-theorem"].MongeTheoremCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const rp = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const rc = (c: Circle | null | undefined): { center: { x: number; y: number } | null; radius: number } | null =>
  c ? { center: rp(c.center), radius: r6(c.radius) } : null;
const rl = (l: Line | null | undefined): { m_1: { x: number; y: number } | null; m_2: { x: number; y: number } | null } | null =>
  l ? { m_1: rp(l.m_1), m_2: rp(l.m_2) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The six draggable dots saved by the live page (fixture). */
const FIXTURE: Dots = {
  A: { x: 244, y: 230 }, RA: { x: 276, y: 230 },
  B: { x: 360, y: 270 }, RB: { x: 384, y: 270 },
  C: { x: 320, y: 190 }, RC: { x: 372, y: 190 },
};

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

/** The six centre/radius dots; any omitted dot falls back to the live page. */
function readDots(raw: Json): Dots {
  const out = {} as Dots;
  for (const key of ["A", "RA", "B", "RB", "C", "RC"] as (keyof Dots)[]) {
    const value = raw[key];
    out[key] = value === undefined || value === null
      ? { x: FIXTURE[key].x, y: FIXTURE[key].y }
      : readPoint(value, key);
  }
  return out;
}

/** A real core state: start() then the six supplied dots (as the page does). */
function buildState(C: Core, dots: Dots, explored: boolean): State {
  return Object.assign(C.start(), {
    A: dots.A, RA: dots.RA, B: dots.B, RB: dots.RB, C: dots.C, RC: dots.RC,
    explored,
  });
}

/** The three external centres of similitude, in X, Y, Z order. */
function mongeReading(C: Core, g: Geometry, m: Claims): unknown[] {
  const names = ["X", "Y", "Z"];
  const pairs = ["B,C", "C,A", "A,B"];
  const drawn = [g.X, g.Y, g.Z];
  const closed = m.externalCenters || [];
  const ratios = m.radiusRatios || [];
  return names.map((name, i) => ({
    name,
    pair: pairs[i],
    atInfinity: closed[i] ? closed[i].infinite : null,
    point: closed[i] && closed[i].point ? rp(closed[i].point) : null,
    drawnPoint: rp(drawn[i]),
    radiusRatio: sig(ratios[i]),
    matchesClosedForm: m.centerMatches ? m.centerMatches[i] : null,
  }));
}

const LIMIT_MODES = ["all-equal", "two-equal", "generic", "nested"] as const;
type LimitMode = (typeof LIMIT_MODES)[number];

/** Circle radii for a limit demo, on the fixture's three centres. */
function limitState(C: Core, mode: LimitMode): State {
  const radii: [number, number, number] = mode === "all-equal" ? [32, 32, 32]
    : mode === "two-equal" ? [32, 32, 52]
      : mode === "nested" ? [200, 24, 52]
        : [32, 24, 52];
  const [A, B, Cc] = [FIXTURE.A, FIXTURE.B, FIXTURE.C];
  return buildState(C, {
    A: { x: A.x, y: A.y }, RA: { x: A.x + radii[0], y: A.y },
    B: { x: B.x, y: B.y }, RB: { x: B.x + radii[1], y: B.y },
    C: { x: Cc.x, y: Cc.y }, RC: { x: Cc.x + radii[2], y: Cc.y },
  }, true);
}

export function actions(): GameActions {
  return {
    monge_and_desargues: {
      describe:
        "Draw the three circles from the six centre/radius dots (each { x, y } or [x, y] in the 640 x 460 board, y down; omit any to use the live page's saved dots) and test the page's two linked claims. It reports the tangent triangle A'B'C', the incenter I' where the angle bisectors AA', BB', CC' meet, the three external centres of similitude X, Y, Z with their radius ratios, and how far X, Y, Z are from one line. The note explains the Desargues step (perspective from the finite point I' gives perspective from the line XYZ) and how this differs from the separate 'monge-desargues' applet.",
      args: JSON.stringify(FIXTURE),
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object of six point dots, or {} for the live page's dots");
        const s = buildState(C, readDots(args), true);
        const g = C.geometry(s);
        const m = C.claims(s);
        if (!g.possible) {
          return {
            possible: false,
            circles: g.circles.map(rc),
            describe: C.describe(s),
            note: "Some pair of circles has no two external common tangents here (one circle contains another, or centres coincide), so the tangent triangle and the Monge line cannot be drawn. Move the circles apart to see the theorem.",
          };
        }
        const monge = mongeReading(C, g, m);
        const incenter = {
          point: rp(m.incenterPoint || g.I),
          concurrence: m.concurrence ?? null,
          equidistantFromTangents: m.incenter ?? null,
        };
        const tangentSides = g.pairs.map((p, i) => ({
          pair: ["A,B", "B,C", "C,A"][i],
          selectedTangent: rl(p.one),
          tangentToBothCircles: m.tangent ? m.tangent[i] : null,
        }));
        const note = !m.possible
          ? "The three tangents exist but do not form a finite triangle here; drag a dot until A', B', C' are all on the board."
          : `A, B, C are the centres of circles tangent to the sides through A', B', C', so AA', BB', CC' are angle bisectors that meet at the incenter I' = ${JSON.stringify(incenter.point)} (concurrence ${m.concurrence}, equal tangent distances ${m.incenter}). `
            + "ABC and A'B'C' are therefore perspective from the finite point I'; Desargues' theorem makes them perspective from a line, and that line is the Monge line XYZ. "
            + "The separate 'monge-desargues' applet proves the same collinearity with a different Desargues setup: two triangles of marked corresponding points on the circles are perspective from infinity, and their corresponding sides meet at X, Y, Z. This applet instead uses the tangent triangle and its finite incenter, and it also draws the equal-radius limit as a centre of similitude at infinity.";
        return {
          possible: m.possible,
          circles: g.circles.map(rc),
          tangentTriangle: { A1: rp(g.A1), B1: rp(g.B1), C1: rp(g.C1) },
          tangentSides,
          angleBisectors: m.bisect ?? null,
          incenter,
          mongePoints: monge,
          collinear: m.collinear ?? null,
          collinearityError: sig(m.collinearityError),
          describe: C.describe(s),
          note,
        };
      },
    },

    radius_limits: {
      describe:
        "Explore the degenerate radii the old applet could not draw, choosing mode 'all-equal', 'two-equal', 'generic' (the live page's radii) or 'nested', on the fixture's three centres. It reports the three external centres of similitude in closed form, whether any sit at infinity, and what the core measures for the tangent triangle, its incenter and Monge collinearity. All equal radii put X, Y, Z on the line at infinity while I' stays finite; two equal radii put one centre at infinity and the other two lie on a line parallel to that pair of centres; nested circles have no external tangents at all.",
      args: '{ "mode": "all-equal" }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with an optional mode string");
        const raw = args.mode === undefined || args.mode === null ? "all-equal" : args.mode;
        if (typeof raw !== "string" || !(LIMIT_MODES as readonly string[]).includes(raw)) {
          throw new Error(`"mode" must be one of ${LIMIT_MODES.join(", ")}, got ${JSON.stringify(raw)}`);
        }
        const mode = raw as LimitMode;
        const s = limitState(C, mode);
        const g = C.geometry(s);
        const m = C.claims(s);
        const circles = C.circles(s);
        const centers = [C.externalCenter(circles[1], circles[2]),
          C.externalCenter(circles[2], circles[0]),
          C.externalCenter(circles[0], circles[1])];
        const atInfinity = centers.filter((c) => c.infinite).length;
        return {
          mode,
          radii: circles.map((c) => r6(c.radius)),
          externalCentersClosedForm: ["X:B,C", "Y:C,A", "Z:A,B"].map((label, i) => ({
            label,
            infinite: centers[i].infinite,
            point: centers[i].point ? rp(centers[i].point) : null,
          })),
          centersAtInfinity: atInfinity,
          drawable: g.possible && m.possible,
          tangentTriangle: { A1: rp(g.A1), B1: rp(g.B1), C1: rp(g.C1) },
          incenterPoint: rp(m.incenterPoint || g.I),
          mongePoints: m.possible ? mongeReading(C, g, m) : null,
          collinear: m.possible ? m.collinear ?? null : null,
          collinearityError: sig(m.collinearityError),
          concurrence: m.concurrence ?? null,
          describe: C.describe(s),
          note: !g.possible
            ? "One circle contains another (the centre distance is less than the radius difference), so no external common tangents exist and the drawing breaks down — but the closed-form homothety centres above still exist. This is the nested-circle limit, which the old applet could not show."
            : atInfinity === 3
              ? "All three radii are equal: each pair of external tangents is parallel, so X, Y, Z are points at infinity and the Monge line is the line at infinity. The tangent triangle still has its finite incenter I', so the Desargues picture survives the limit."
              : atInfinity === 1
                ? "Two radii are equal: that pair's external tangents are parallel, so its centre of similitude is at infinity. The other two centres are finite and their joining line is parallel to the equal pair's line of centres — the Monge line through a point at infinity."
                : "Three distinct radii: all three centres of similitude are finite and the core measures their distance from one line; that line is the Monge line.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Monge Theorem state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let dots: Dots;
  let valid = true;
  try {
    dots = readDots(src);
  } catch {
    dots = FIXTURE;
    valid = false;
  }
  const s = buildState(C, dots, src.explored === true);
  const g = C.geometry(s);
  const m = C.claims(s);
  const savedOptions = isPlain(src.options)
    ? {
      names: src.options.names === true,
      line: src.options.line === true,
      hint: src.options.hint === true,
    }
    : { names: false, line: false, hint: false };

  if (!g.possible || !m.possible) {
    return {
      ...src,
      stateVersion,
      A: rp(s.A), RA: rp(s.RA), B: rp(s.B), RB: rp(s.RB), C: rp(s.C), RC: rp(s.RC),
      options: savedOptions,
      explored: s.explored,
      valid,
      drawn: false,
      circles: g.circles.map(rc),
      describe: C.describe(s),
      note: !valid
        ? "Some saved dots could not be read, so the core started from the live page's six dots; the reading below comes from that."
        : "The saved dots do not give three mutually externally tangent circles that form a triangle; the core cannot measure the Monge line here.",
    };
  }

  return {
    ...src,
    stateVersion,
    // The saved fields, echoed as the page wrote them.
    A: rp(s.A), RA: rp(s.RA), B: rp(s.B), RB: rp(s.RB), C: rp(s.C), RC: rp(s.RC),
    options: savedOptions,
    explored: s.explored,
    valid,
    drawn: true,
    // The core's reading of that same position.
    circles: g.circles.map(rc),
    tangentTriangle: { A1: rp(g.A1), B1: rp(g.B1), C1: rp(g.C1) },
    tangentSides: g.pairs.map((p, i) => ({
      pair: ["A,B", "B,C", "C,A"][i],
      tangentToBothCircles: m.tangent ? m.tangent[i] : null,
    })),
    angleBisectors: m.bisect ?? null,
    incenterPoint: rp(m.incenterPoint || g.I),
    concurrence: m.concurrence ?? null,
    incenterEquidistant: m.incenter ?? null,
    mongePoints: mongeReading(C, g, m),
    collinear: m.collinear ?? null,
    collinearityError: sig(m.collinearityError),
    describe: C.describe(s),
    note:
      "Track.state saved the six draggable dots, the three checkboxes and the explored flag; the core rebuilds the three circles, the tangent triangle A'B'C' and the incenter I' where AA', BB', CC' meet. "
      + `X, Y, Z are ${m.collinear ? "collinear" : "not collinear"} here (distance from one line ${sig(m.collinearityError)} board units), giving the Monge line; perspective from I' plus Desargues proves it. `
      + "This is the tangent-triangle route, not the 'monge-desargues' applet's perspective-from-infinity route.",
  };
}

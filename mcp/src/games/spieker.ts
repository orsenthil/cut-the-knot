/*
 * run_game_logic actions and saved-position reader for The Cleavance Center
 * (Spieker). Real core: spieker/spieker-core.js, copied into src/generated at
 * build time; the cleavers, midpoints, center and circle all come from
 * SpiekerCore. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Corner = "A" | "B" | "C";
type S = {
  A: P; B: P; C: P; names: boolean; premise: boolean; statement: boolean; circle: boolean;
  moves: number; explored: boolean;
};
type Computed = {
  degenerate: boolean;
  LA: P | null; LB: P | null; LC: P | null; MA: P; MB: P; MC: P;
  DA: P | null; DB: P | null; DC: P | null; S: P | null;
  circle: (P & { r: number }) | null; spread: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; CORNERS: Corner[];
  start(): S; compute(s: S): Computed; distance(p: P, q: P): number; midpoint(p: P, q: P): P;
  cross(a: P, b: P, c: P): number; angleAt(v: P, p: P, q: P): number;
  findIncenter(p: P, q: P, r: P): P; findAngleBisector(p: P, q: P, r: P): P; footNamed(foot: P | null, mid: P): boolean;
  sideLengths(s: S): { a: number; b: number; c: number }; perimeter(s: S): number;
  spiekerPoint(s: S): P | null; equalSidesAt(s: S, tol: number): Corner[];
};
const core = (): Core =>
  (cores as unknown as Record<string, { SpiekerCore: Core }>)["spieker"].SpiekerCore;

const OTHERS: Record<Corner, [Corner, Corner]> = { A: ["B", "C"], B: ["C", "A"], C: ["A", "B"] };
/* The page's letters: midpoints D E F, cleaver ends P R T, bisector feet K L M. */
const LETTERS: Record<Corner, { mid: string; end: string; foot: string }> = {
  A: { mid: "D", end: "P", foot: "K" }, B: { mid: "E", end: "R", foot: "L" }, C: { mid: "F", end: "T", foot: "M" },
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const pt = (p: P | null) => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const deg = (v: number): number | null => r6((v * 180) / Math.PI);

/** A corner where the page can put one: finite numbers, at least EDGE inside the board. */
function corner(c: Core, v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${label} must be {x, y} with finite numbers`);
  }
  const t = 1e-6;
  if (v.x < c.EDGE - t || v.x > c.WIDTH - c.EDGE + t || v.y < c.EDGE - t || v.y > c.HEIGHT - c.EDGE + t) {
    throw new Error(`${label} must have x in ${c.EDGE}..${c.WIDTH - c.EDGE} and y in ${c.EDGE}..${c.HEIGHT - c.EDGE}`);
  }
  return { x: v.x, y: v.y };
}

/** The opening triangle unless corners are supplied. */
function triangleFrom(c: Core, a: Json): S {
  const s = c.start();
  for (const n of c.CORNERS) if (a[n] !== undefined) s[n] = corner(c, a[n], `argument "${n}"`);
  return s;
}

/** Why lines are missing, if any are: the same test the page's status line makes. */
function trouble(c: Core, s: S, m: Computed): "in-line" | "thin-or-small" | null {
  const t = c.sideLengths(s);
  const height = Math.abs(c.cross(s.A, s.B, s.C)) / (Math.max(t.a, t.b, t.c) || 1);
  const missing = !m.S || !m.DA || !m.DB || !m.DC;
  if (m.degenerate || (height < 0.5 && missing)) return "in-line";
  return missing ? "thin-or-small" : null;
}
const TROUBLE = {
  "in-line": "The three corners are in one line, or as good as, so no full set of cleavers is drawn and no meeting point is found. Pull one corner away.",
  "thin-or-small": "This triangle is too thin or too small for the applet's arithmetic (it gives up on a line crossing whose determinant is below 1), so some lines or the meeting point are missing. Make it bigger.",
};

/** The applet's circle can be too small when its center is within sqrt(0.1) of a midpoint. */
function circleReport(c: Core, s: S, m: Computed) {
  if (!m.circle) return null;
  const o = m.circle;
  const quirk = [m.MA, m.MB, m.MC].some((q) => c.distance(q, o) ** 2 < 0.1);
  const half = Math.abs(c.cross(s.A, s.B, s.C)) / c.perimeter(s) / 2;
  return {
    center: pt(o), radius: r6(o.r), halfTheInradiusOfABC: r6(half),
    ...(quirk && Math.abs(half - o.r) > 1e-6
      ? { warning: "In a sliver this tiny the applet's arithmetic draws the circle too small; halfTheInradiusOfABC is the true radius." } : {}),
  };
}

function cleaver(c: Core, s: S, m: Computed, n: Corner) {
  const [p, q] = OTHERS[n];
  const mid = m[`M${n}`], end = m[`D${n}`];
  const dp = c.distance(s[p], s[n]), dq = c.distance(s[q], s[n]);
  const k = dp > dq ? p : q;
  const base = { fromMidpointOf: `${p}${q}`, oppositeCorner: n, midpointLetter: LETTERS[n].mid, midpoint: pt(mid) };
  if (!end) return { ...base, end: null };
  const along = c.distance(mid, s[k]), then = c.distance(s[k], end);
  return {
    ...base, endLetter: LETTERS[n].end, end: pt(end), endsOnSide: `${n}${k}`,
    distanceFromEndToCorner: r6(c.distance(end, s[n])), length: r6(c.distance(mid, end)),
    edgeFromMidpointToEnd: {
      viaCorner: k, midpointToCorner: r6(along), cornerToEnd: r6(then), total: r6(along + then),
      halfPerimeter: r6(c.perimeter(s) / 2), otherWayRound: r6(c.perimeter(s) - along - then),
    },
  };
}

function picture(c: Core, s: S) {
  const m = c.compute(s), t = c.sideLengths(s), why = trouble(c, s, m);
  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    sides: { a: r6(t.a), b: r6(t.b), c: r6(t.c) }, perimeter: r6(c.perimeter(s)),
    cleavers: c.CORNERS.map((n) => cleaver(c, s, m, n)),
    spiekerCenter: pt(m.S),
    problem: why ? TROUBLE[why] : null,
  };
}

export function actions(): GameActions {
  return {
    cleavers: {
      describe: "The three cleavers of triangle ABC: each starts at a side's midpoint and runs parallel to the bisector of the opposite angle to the longer of the other two sides. Reports where each ends, the two halves of the perimeter it makes, and the meeting point. Corners are {x,y} on the 600 x 418 board (y downward, 12 inside the edges); omitted ones are the opening picture's.",
      args: '{"C":{"x":200,"y":60}}',
      run: (args) => {
        const c = core(), s = triangleFrom(c, args);
        return { ...picture(c, s), note: "Each cleaver cuts the edge of the triangle into two equal lengths." };
      },
    },
    spieker_center: {
      describe: "Locate the point where the cleavers meet and check it: the core's crossing of the cleaver lines, how far apart the three pairwise crossings are, the weighted formula ((b+c)A + (c+a)B + (a+b)C) / 2(a+b+c), the incircle of the medial triangle, and its place halfway between the incenter of ABC and the Nagel point.",
      args: '{"A":{"x":100,"y":340},"B":{"x":500,"y":340},"C":{"x":100,"y":40}}',
      run: (args) => {
        const c = core(), s = triangleFrom(c, args), m = c.compute(s), why = trouble(c, s, m);
        if (why) return { triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, spiekerCenter: null, problem: TROUBLE[why] };
        const t = c.sideLengths(s), h = c.perimeter(s) / 2, F = c.spiekerPoint(s) as P, S = m.S as P;
        const I = c.findIncenter(s.A, s.B, s.C);
        const w = [h - t.a, h - t.b, h - t.c];
        const N = { x: (w[0] * s.A.x + w[1] * s.B.x + w[2] * s.C.x) / h, y: (w[0] * s.A.y + w[1] * s.B.y + w[2] * s.C.y) / h };
        const hasI = Number.isFinite(I.x) && Number.isFinite(I.y);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, sides: { a: r6(t.a), b: r6(t.b), c: r6(t.c) },
          spiekerCenter: pt(S), spreadOfThePairwiseCrossings: m.spread === null ? null : r6(m.spread),
          weightedFormula: pt(F), formulaDiffersBy: r6(c.distance(S, F)),
          medialIncircle: circleReport(c, s, m),
          incenterOfABC: hasI ? pt(I) : null, nagelPoint: pt(N),
          distanceFromMidpointOfIncenterAndNagel: hasI ? r6(c.distance(S, c.midpoint(I, N))) : null,
          note: "S is the incenter of the medial triangle, and also the center of mass of a uniform wire bent into triangle ABC.",
        };
      },
    },
    medial_bisectors: {
      describe: "Show why the cleavers meet: in the medial triangle (the three midpoints) the angle at the midpoint of a side equals the opposite angle of ABC, and the cleaver from that midpoint is its angle bisector. Measured with the core for all three.",
      args: '{"A":{"x":60,"y":380},"B":{"x":560,"y":300},"C":{"x":220,"y":50}}',
      run: (args) => {
        const c = core(), s = triangleFrom(c, args), m = c.compute(s), why = trouble(c, s, m);
        if (why) return { triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, corners: null, problem: TROUBLE[why] };
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          medialTriangle: { D: pt(m.MA), E: pt(m.MB), F: pt(m.MC) },
          corners: c.CORNERS.map((n) => {
            const [p, q] = OTHERS[n];
            const mid = m[`M${n}`], mp = m[`M${p}`], mq = m[`M${q}`], end = m[`D${n}`] as P;
            const foot = c.findAngleBisector(mid, mp, mq);
            const off = Number.isFinite(foot.x) && Number.isFinite(foot.y)
              ? Math.abs(c.cross(mid, end, foot)) / c.distance(mid, end) : NaN;
            return {
              corner: n, midpointOpposite: LETTERS[n].mid,
              angleOfABC: deg(c.angleAt(s[n], s[p], s[q])), angleOfMedialTriangle: deg(c.angleAt(mid, mp, mq)),
              medialBisectorFoot: Number.isFinite(off) ? pt(foot) : null,
              footDistanceFromTheCleaverLine: r6(off),
              cleaverSplitsTheMedialAngle: { towardFirst: deg(c.angleAt(mid, mp, end)), towardSecond: deg(c.angleAt(mid, mq, end)) },
            };
          }),
          spiekerCenter: pt(m.S),
          note: "The medial triangle's arms at each midpoint are parallel to two sides of ABC and point the opposite ways, so the angles match and their bisectors are parallel. The three cleavers are therefore the medial triangle's angle bisectors, which meet at its incenter. Angles are in degrees.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Spieker state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Spieker position must be an object");
  const c = core();
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a non-negative whole number");
  const s: S = {
    A: corner(c, state.A, "saved A"), B: corner(c, state.B, "saved B"), C: corner(c, state.C, "saved C"),
    names: flag("names"), premise: flag("premise"), statement: flag("statement"), circle: flag("circle"),
    moves, explored: flag("explored"),
  };
  const opening = c.start();
  if (moves === 0 && c.CORNERS.some((n) => s[n].x !== opening[n].x || s[n].y !== opening[n].y)) {
    throw new Error("saved corners have moved but moves is 0");
  }
  if (s.statement && moves > 0 && !s.explored) throw new Error("saved explored must be true once the triangle has moved with statement ticked");

  const m = c.compute(s), why = trouble(c, s, m);
  const equal = why ? [] : c.equalSidesAt(s, 0.5);
  let note: string;
  if (why) note = TROUBLE[why];
  else {
    note = "The three cleavers meet at one point, the Spieker center, which is the incenter of the medial triangle.";
    note += s.statement ? " The big dot marks it." : " It is not marked yet (the \"statement\" box is clear).";
    if (equal.length === 3) note += " The sides are equal to within half a unit, so each cleaver runs to a corner or very close to it.";
    else if (equal.length === 1) {
      const n = equal[0], [p, q] = OTHERS[n];
      note += ` Sides ${n}${p} and ${n}${q} are equal to within half a unit, so one cleaver runs to corner ${n} or very close to it.`;
    }
  }
  return {
    stateVersion, moves, explored: s.explored,
    boxes: { names: s.names, premise: s.premise, statement: s.statement, circle: s.circle },
    ...picture(c, s),
    nearlyEqualSidesMeetAt: equal,
    bisectorFeetNamed: s.premise && !m.degenerate
      ? c.CORNERS.filter((n) => c.footNamed(m[`L${n}`], m[`M${n}`])).map((n) => ({ letter: LETTERS[n].foot, at: pt(m[`L${n}`]) }))
      : [],
    medialIncircle: circleReport(c, s, m),
    medialIncircleShown: s.circle && m.circle !== null,
    note,
  };
}

/*
 * Actions and saved-position reader for 6 to 9 Point Circle. Every point and
 * circle comes from the page's core (copied into src/generated at build time);
 * this file only validates input and reports. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Circle = { c: P; r: number };
type Name = "A" | "B" | "C";
type S = { A: P; B: P; C: P; names: boolean; hint: boolean };
type Fig = { flat: boolean; V: P[]; M: P[]; F: P[]; H: P; E: P[]; circles: Circle[]; second: P[]; N: Circle; angles: number[] };
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; FLAT: number; NEAR: number; NAMES: Name[];
  start(): S; figure(s: S): Fig; ninePoints(f: Fig): { name: string; p: P }[];
  places(points: P[], tol: number): number; describe(s: S): string; smallestHeight(a: P, b: P, c: P): number;
  angleAt(v: P, p: P, q: P): number; foot(p: P, a: P, b: P): P; mid(p: P, q: P): P; dist(p: P, q: P): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixTo9PointCircleCore: Core }>)["six-to-9-point-circle"].SixTo9PointCircleCore;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A corner the page can reach: finite numbers inside the board's margin. */
function corner(c: Core, v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) || typeof v.y !== "number" || !Number.isFinite(v.y)) {
    throw new Error(`${label} must be {"x": number, "y": number}`);
  }
  const maxX = c.WIDTH - c.MARGIN, maxY = c.HEIGHT - c.MARGIN;
  if (v.x < c.MARGIN || v.x > maxX || v.y < c.MARGIN || v.y > maxY) {
    throw new Error(`${label} is off the board: x must be ${c.MARGIN}..${maxX} and y ${c.MARGIN}..${maxY}`);
  }
  return { x: v.x, y: v.y };
}

/** The page's opening triangle, with any of A, B, C replaced by the arguments. */
function fromArgs(c: Core, args: Json): S {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = c.start();
  for (const n of c.NAMES) if (args[n] !== undefined) s[n] = corner(c, args[n], `argument "${n}"`);
  return s;
}

/* The same right-angle tolerance, in degrees, as the core's status line. */
const rightAt = (f: Fig): number => f.angles.findIndex((a) => Math.abs(a - 90) < 1e-7);

function flatReport(c: Core, s: S, f: Fig) {
  return {
    flat: true as const,
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    smallestHeight: r6(c.smallestHeight(s.A, s.B, s.C)),
    sideMidpoints: { Ma: pt(f.M[0]), Mb: pt(f.M[1]), Mc: pt(f.M[2]) },
    status: c.describe(s),
    note: `Below a height of ${c.FLAT} board units the page treats the corners as a line: it shows the corners and side midpoints only, with no altitudes, orthocenter, helper circles or nine-point circle.`,
  };
}

/** Names of the nine that fall on the same spot, within tol. */
function together(c: Core, nine: { name: string; p: P }[], tol: number): string[][] {
  const groups: { name: string; p: P }[][] = [];
  for (const n of nine) {
    const hits = groups.filter((g) => g.some((m) => c.dist(m.p, n.p) <= tol));
    const merged = [...hits.flat(), n];
    for (const h of hits) groups.splice(groups.indexOf(h), 1);
    groups.push(merged);
  }
  return groups.filter((g) => g.length > 1).map((g) => g.map((m) => m.name));
}

function picture(c: Core, s: S) {
  const f = c.figure(s);
  if (f.flat) return flatReport(c, s, f);
  const nine = c.ninePoints(f);
  const same = 1e-6 * Math.max(1, f.N.r);
  const right = rightAt(f), wide = f.angles.findIndex((a) => a > 90);
  const shape = right >= 0 ? `right angle at ${c.NAMES[right]}` : wide >= 0 ? `obtuse at ${c.NAMES[wide]}` : "acute";
  const off = [...nine, { name: "H", p: f.H }, { name: "N", p: f.N.c }]
    .filter(({ p }) => p.x < 0 || p.x > c.WIDTH || p.y < 0 || p.y > c.HEIGHT).map((n) => n.name);
  return {
    flat: false as const,
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    anglesDegrees: { A: r6(f.angles[0]), B: r6(f.angles[1]), C: r6(f.angles[2]) },
    shape,
    orthocenterH: pt(f.H),
    ninePoints: Object.fromEntries(nine.map((n) => [n.name, pt(n.p)])),
    ninePointCircle: { centreN: pt(f.N.c), radius: r6(f.N.r) },
    largestDistanceFromThatCircle: r6(Math.max(...nine.map((n) => Math.abs(c.dist(n.p, f.N.c) - f.N.r)))),
    differentPoints: c.places(nine.map((n) => n.p), same),
    coinciding: together(c, nine, same),
    differentToTheEye: c.places(nine.map((n) => n.p), c.NEAR),
    offTheBoard: off,
    status: c.describe(s),
    ...(right >= 0
      ? { proofGap: "With a right angle, H sits on that corner, two altitude feet fall together there and two of the triangles CAH, ABH, BCH have no area, so the page's step from six points to nine does not work as written. The nine named points still lie on the circle (the nine points move smoothly onto it as the angle approaches 90 degrees)." }
      : {}),
  };
}

function helpers(c: Core, s: S) {
  const f = c.figure(s);
  if (f.flat) return flatReport(c, s, f);
  const list = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    const n = c.NAMES[i], low = n.toLowerCase();
    const X = f.second[i], Oj = f.circles[j], Ok = f.circles[k];
    return {
      circle: `(O${low}) through H, H${low}, M${low}`,
      centre: pt(f.circles[i].c),
      radius: r6(f.circles[i].r),
      otherTwoCirclesMeetAgain: {
        name: n + low, between: [`(O${c.NAMES[j].toLowerCase()})`, `(O${c.NAMES[k].toLowerCase()})`], at: pt(X),
        isMidpointOf: `${n}H${low}`,
        distanceFromEachCircle: [r6(Math.abs(c.dist(X, Oj.c) - Oj.r)), r6(Math.abs(c.dist(X, Ok.c) - Ok.r))],
        sameSpotAsH: c.dist(X, f.H) <= 1e-6,
      },
    };
  });
  return {
    flat: false as const,
    orthocenterH: pt(f.H),
    helperCircles: list,
    note: "HM is a diameter of each helper circle because the angle between altitude and side at the foot is a right angle. Two helper circles share H and a second point on an altitude, halfway from the corner to its foot; when that second point is H itself the two circles touch there.",
  };
}

function sideTriangles(c: Core, s: S) {
  const f = c.figure(s);
  if (f.flat) return flatReport(c, s, f);
  const H = f.H;
  const make = (name: string, t: P[], labels: string[]) => {
    const height = c.smallestHeight(t[0], t[1], t[2]);
    const mids = [c.mid(t[0], t[1]), c.mid(t[1], t[2]), c.mid(t[2], t[0])];
    const collapsed = height <= 1e-6;
    return {
      triangle: name,
      smallestHeight: r6(height),
      hasNoArea: collapsed,
      sideMidpoints: Object.fromEntries(labels.map((l, i) => [l, pt(mids[i])])),
      midpointDistanceFromCircleN: mids.map((m) => r6(Math.abs(c.dist(m, f.N.c) - f.N.r))),
      altitudeFeet: collapsed ? null : [0, 1, 2].map((i) => pt(c.foot(t[i], t[(i + 1) % 3], t[(i + 2) % 3]))),
    };
  };
  const [A, B, C] = f.V, right = rightAt(f);
  return {
    flat: false as const,
    feetOfABC: { Ha: pt(f.F[0]), Hb: pt(f.F[1]), Hc: pt(f.F[2]) },
    differentFeet: c.places(f.F, 1e-6 * Math.max(1, f.N.r)),
    triangles: [
      make("CAH", [C, A, H], ["Mb", "Ah", "Ch"]),
      make("ABH", [A, B, H], ["Mc", "Bh", "Ah"]),
      make("BCH", [B, C, H], ["Ma", "Ch", "Bh"]),
    ],
    note: right >= 0
      ? `The angle at ${c.NAMES[right]} is a right angle: two feet coincide and two of these triangles have no area, so "three feet fix the circle" cannot carry six points to nine here. The distances show the midpoints are on circle N all the same.`
      : "Each of these triangles has the same three altitude feet as ABC, and three different feet fix one circle, so the side midpoints of all three join the six points on circle N.",
  };
}

export function actions(): GameActions {
  const corners = 'Give any of corners A, B, C as {"x","y"} in board units (500 by 450, y downwards, 12 units in from the edge); the rest stay as in the opening triangle.';
  return {
    nine_points: {
      describe: `The triangle's orthocenter H, the nine points (side midpoints Ma Mb Mc, altitude feet Ha Hb Hc, midpoints Ah Bh Ch of AH BH CH), the circle centre N through them, how far any strays from it, and which coincide. ${corners}`,
      args: '{"A":{"x":60,"y":60},"B":{"x":380,"y":60},"C":{"x":60,"y":300}}',
      run: (args) => { const c = core(); return picture(c, fromArgs(c, args)); },
    },
    helper_circles: {
      describe: `The three helper circles (Oa), (Ob), (Oc) through H, a foot and a side midpoint, and the second point Aa, Bb, Cc where each pair meets again. ${corners}`,
      args: '{"C":{"x":200,"y":60}}',
      run: (args) => { const c = core(); return helpers(c, fromArgs(c, args)); },
    },
    six_to_nine: {
      describe: `The step from six points to nine: triangles CAH, ABH, BCH, their side midpoints measured against circle N, their altitude feet, and where the step breaks (a right angle). ${corners}`,
      args: '{"A":{"x":250,"y":50},"B":{"x":100,"y":380},"C":{"x":400,"y":380}}',
      run: (args) => { const c = core(); return sideTriangles(c, fromArgs(c, args)); },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported 6 to 9 Point Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved 6 to 9 Point Circle position must be an object");
  const c = core();
  const flag = (k: "names" | "hint"): boolean => {
    const v = state[k];
    if (typeof v !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return v;
  };
  const s: S = {
    A: corner(c, state.A, "saved A"), B: corner(c, state.B, "saved B"), C: corner(c, state.C, "saved C"),
    names: flag("names"), hint: flag("hint"),
  };
  const seen = picture(c, s);
  return {
    stateVersion,
    showNames: s.names,
    showHint: s.hint,
    hintLinesVisible: s.hint && !seen.flat,
    ...seen,
    about: "This is a demonstration with nothing to win or lose: the player drags the corners and may tick Show names and Show hint.",
  };
}

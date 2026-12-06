/*
 * Actions and saved-position reader for Square out of a Quadrilateral. The
 * apexes, midpoints, shape and crossing all come from the page's core (copied
 * into src/generated at build time). Only the saved corners, switches and
 * counters are trusted; the saved derived figures are ignored and recomputed.
 * See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Name = "A" | "B" | "C" | "D";
type Quad = Record<Name, P>;
type S = Quad & { showNames: boolean; showHint: boolean; moves: number; explored: boolean };
type D = {
  apexes: P[]; mids: P[]; PR: number; QS: number; side: number; sides: number[];
  collapsed: boolean; nearPR: boolean; nearQS: boolean; T: P | null; shape: string; cut: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number }; MARGIN: number; ZERO: number; NAMES: Name[];
  start(): S; withPoint(s: S, name: string, p: P): S | null; apex(u: P, v: P): P; compute(s: Quad): D;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquareInQuadrilateralCore: Core }>)["square-in-quadrilateral"].SquareInQuadrilateralCore;

const LIMIT = 10000;
const APEXES = ["P", "Q", "R", "S"], MIDS = ["K", "L", "M", "N"];
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const named = (names: string[], pts: P[]) => Object.fromEntries(names.map((n, i) => [n, pt(pts[i])]));
const dist = (p: P, q: P): number => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p: P, q: P): P => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function point(v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
    !Number.isFinite(v.x) || !Number.isFinite(v.y)) throw new Error(`${label} needs finite numbers x and y`);
  if (Math.abs(v.x) > LIMIT || Math.abs(v.y) > LIMIT) throw new Error(`${label} is far outside the picture (limit ${LIMIT})`);
  return { x: v.x, y: v.y };
}
/** The four corners: any one left out stays where the page starts it. */
function readQuad(c: Core, a: Json): Quad {
  const o = c.start();
  const f = (n: Name): P => (a[n] === undefined ? o[n] : point(a[n], `argument "${n}"`));
  return { A: f("A"), B: f("B"), C: f("C"), D: f("D") };
}

/** Angle between segments PR and QS in degrees, or null if one has no length. */
function crossingAngle(c: Core, d: D): number | null {
  if (d.PR < c.ZERO || d.QS < c.ZERO) return null;
  const [P, Q, R, S] = d.apexes;
  const dot = (R.x - P.x) * (S.x - Q.x) + (R.y - P.y) * (S.y - Q.y);
  return r6((Math.acos(Math.min(1, Math.abs(dot) / (d.PR * d.QS))) * 180) / Math.PI);
}

/** The diagonals AC and BD, and the signed area of ABCD. */
function diagonals(c: Core, s: Quad) {
  const u = { x: s.C.x - s.A.x, y: s.C.y - s.A.y }, v = { x: s.D.x - s.B.x, y: s.D.y - s.B.y };
  const e = Math.hypot(u.x, u.y), f = Math.hypot(v.x, v.y), small = 1e-6;
  const both = e >= c.ZERO && f >= c.ZERO;
  return {
    AC: r6(e), BD: r6(f),
    equal: Math.abs(e - f) < small,
    perpendicular: both ? Math.abs(u.x * v.x + u.y * v.y) / (e * f) < small : null,
    // On a screen (y downwards) a clockwise quarter turn takes (x, y) to (-y, x).
    BDisACturnedClockwise: Math.hypot(v.x + u.y, v.y - u.x) < small,
    BDisACturnedAnticlockwise: Math.hypot(v.x - u.y, v.y + u.x) < small,
    // Positive when A, B, C, D run counterclockwise on the screen.
    signedAreaCounterclockwise: r6((u.y * v.x - u.x * v.y) / 2),
  };
}

const SHAPES: Record<string, string> = {
  outward: "ABCD does not cross itself and all four triangles point out of it (the corners run counterclockwise on the screen).",
  inward: "ABCD does not cross itself and all four triangles point into it (the corners run clockwise on the screen).",
  crossed: "ABCD crosses itself; the triangles are still all on the same hand of their sides.",
  flat: "ABCD is squashed: it encloses no area or touches itself.",
};

function cornersTogether(c: Core, s: Quad): string[] {
  const out: string[] = [];
  c.NAMES.forEach((m, i) => c.NAMES.slice(i + 1).forEach((n) => { if (dist(s[m], s[n]) < c.ZERO) out.push(`${m}=${n}`); }));
  return out;
}

function picture(c: Core, s: Quad) {
  const d = c.compute(s), angle = crossingAngle(c, d);
  let note: string;
  if (d.collapsed) {
    note = "P and R are one point, and so are Q and S, so K, L, M and N fall together: the square has shrunk to a point, and there is no angle between PR and QS to measure.";
  } else {
    note = "PR and QS are equally long and at right angles (Van Aubel), and each side of KLMN is half of one of them and parallel to it, so KLMN is a square.";
    if (d.nearPR) note += " It is very small here: PR is under one unit, so the page gives P, R and Q, S shared names.";
  }
  note += " " + SHAPES[d.shape];
  if (d.cut) note += " Part of the picture is off the page's board.";
  return {
    corners: named(c.NAMES, c.NAMES.map((n) => s[n])),
    apexes: named(APEXES, d.apexes),
    squareCorners: named(MIDS, d.mids),
    PR: r6(d.PR), QS: r6(d.QS), angleBetweenDegrees: angle,
    squareSides: d.sides.map(r6), side: r6(d.side),
    shape: d.shape, shrunkToAPoint: d.collapsed, nearlyShrunk: d.nearPR && !d.collapsed,
    crossingOfPRandQS: d.T ? pt(d.T) : null, partOffTheBoard: d.cut,
    cornersTogether: cornersTogether(c, s),
    diagonals: diagonals(c, s),
    note,
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    picture: {
      describe: "Build the whole figure for corners A, B, C, D (screen units, y downwards; any corner left out stays at its opening place): the apexes P, Q, R, S, the midpoints K, L, M, N, PR, QS, the angle between them, the sides of KLMN and the shape of ABCD.",
      args: '{ "A": {"x":300,"y":200}, "B": {"x":300,"y":80}, "C": {"x":100,"y":80}, "D": {"x":120,"y":220} }',
      run: (args) => picture(c, readQuad(c, args)),
    },
    move_corner: {
      describe: "Move one corner as the page does (to whole units, kept inside the board) from the opening picture or from the corners given, and report the new figure.",
      args: '{ "corner": "B", "to": {"x":120,"y":230} }',
      run: (args) => {
        const name = args.corner;
        if (typeof name !== "string" || !(c.NAMES as string[]).includes(name)) throw new Error('"corner" must be "A", "B", "C" or "D"');
        const before: S = { ...c.start(), ...readQuad(c, args) };
        const after = c.withPoint(before, name, point(args.to, 'argument "to"'));
        if (!after) throw new Error("that move is not possible");
        return { corner: name, landedAt: pt(after[name as Name]), changed: after !== before, picture: picture(c, after) };
      },
    },
    swap_the_two_steps: {
      describe: "Take the midpoints of ABCD first, then stand the right isosceles triangles on the sides of that shape, and compare the four new apexes with K, L, M, N built the page's way.",
      args: '{ "A": {"x":320,"y":180}, "C": {"x":90,"y":60} }',
      run: (args) => {
        const s = readQuad(c, args), d = c.compute(s);
        const m: Quad = { A: mid(s.A, s.B), B: mid(s.B, s.C), C: mid(s.C, s.D), D: mid(s.D, s.A) };
        const other = c.compute(m).apexes;
        const gap = Math.max(...other.map((p, i) => dist(p, d.mids[i])));
        return {
          midpointsOfABCD: [m.A, m.B, m.C, m.D].map(pt),
          apexesOnTheMidpointShape: other.map(pt), KLMN: named(MIDS, d.mids),
          largestGap: r6(gap), sameFourPoints: gap < 1e-6,
          note: "The two orders give the very same points, corner for corner: each step averages neighbouring corners with fixed complex weights, so the steps can be done in either order.",
        };
      },
    },
    flip_one_triangle: {
      describe: "Turn the triangle on one side (AB, BC, CD or DA) over to the other hand, leave the other three, and measure the four sides and two diagonals of the new KLMN to see whether it is still a square.",
      args: '{ "side": "AB" }',
      run: (args) => {
        const sides = ["AB", "BC", "CD", "DA"];
        const i = sides.indexOf(args.side as string);
        if (i < 0) throw new Error('"side" must be "AB", "BC", "CD" or "DA"');
        const s = readQuad(c, args), q = c.NAMES.map((n) => s[n]);
        const apexes = c.compute(s).apexes.slice();
        apexes[i] = c.apex(q[(i + 1) % 4], q[i]);
        const k = apexes.map((p, j) => mid(p, apexes[(j + 1) % 4]));
        const len = k.map((p, j) => dist(p, k[(j + 1) % 4]));
        const diag = [dist(k[0], k[2]), dist(k[1], k[3])];
        const square = Math.max(...len) - Math.min(...len) < 1e-6 && Math.abs(diag[0] - diag[1]) < 1e-6;
        return {
          flipped: sides[i], apexes: named(APEXES, apexes), KLMN: named(MIDS, k),
          sideLengths: len.map(r6), diagonalLengths: diag.map(r6), stillASquare: square,
          note: square ? "KLMN happens to be a square for these corners even with one triangle flipped; this is a special case." :
            "With one triangle on the other hand KLMN is not a square here: all four must turn the same way.",
        };
      },
    },
    when_does_it_shrink: {
      describe: "Compare PR squared with (AC^2 + BD^2)/2 + 2 times the signed area of ABCD, and report whether the square has shrunk to a point, which happens exactly when BD is AC given a quarter turn clockwise on the screen.",
      args: '{ "A": {"x":100,"y":120}, "B": {"x":200,"y":20}, "C": {"x":300,"y":120}, "D": {"x":200,"y":220} }',
      run: (args) => {
        const s = readQuad(c, args), d = c.compute(s), g = diagonals(c, s);
        const e = dist(s.A, s.C), f = dist(s.B, s.D);
        return {
          diagonals: g, PRsquared: r6(d.PR * d.PR),
          fromTheDiagonalsAndArea: r6((e * e + f * f) / 2 + 2 * g.signedAreaCounterclockwise),
          shape: d.shape, shrunkToAPoint: d.collapsed,
          note: "The area is counted positive when the corners run counterclockwise on the screen (triangles outward for a shape that does not cross itself) and negative the other way round. So with outward triangles round a convex shape the square never shrinks away.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square out of a Quadrilateral state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const c = core(), o = c.start(), v = c.VIEW;
  const opening: string[] = [];
  const corner = (n: Name): P => {
    const p = point(state[n], `saved corner ${n}`);
    // A corner is where the page starts it, or was moved: whole units, inside the board.
    if (dist(p, o[n]) < 1e-9) { opening.push(n); return p; }
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) ||
      p.x < v.x + c.MARGIN || p.x > v.x + v.width - c.MARGIN ||
      p.y < v.y + c.MARGIN || p.y > v.y + v.height - c.MARGIN) {
      throw new Error(`saved corner ${n} is somewhere the page cannot put it`);
    }
    return p;
  };
  const s: Quad = { A: corner("A"), B: corner("B"), C: corner("C"), D: corner("D") };
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be true or false`);
    return state[k] as boolean;
  };
  const showNames = flag("showNames"), showHint = flag("showHint"), explored = flag("explored");
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isSafeInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (4 - opening.length > moves) throw new Error("more corners have moved than the saved moves allow");
  if (!explored && (moves > 0 || !showNames || showHint)) throw new Error("an unexplored picture must be the opening one");
  return {
    stateVersion, showNames, showHint, explored, moves,
    openingPicture: opening.length === 4,
    ...picture(c, s),
  };
}

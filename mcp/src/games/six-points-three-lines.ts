/*
 * run_game_logic actions and saved-position reader for Six Points, Three
 * Lines (the pivot theorem and Miquel's theorem). Real core:
 * six-points-three-lines/six-points-three-lines-core.js ->
 * src/generated/cores/ at build time; corners, circles, P and the fourth
 * circle all come from SixPointsThreeLinesCore. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Line = { p1: P; p2: P; t: number };
type S = { lines: Line[]; A: P[]; showNames: boolean; moves: number; explored: boolean };
type M = {
  D: (P | null)[]; circles: (Circle | null)[]; flats: (P[] | null)[]; estimates: P[]; P: P | null;
  parallel: boolean[]; concurrent: boolean; collinear: boolean; fourth: Circle | null; miss: number | null;
};
type Core = {
  VIEW: { width: number; height: number }; EDGE: number; MIN_LENGTH: number; MEETS: number;
  start(): S; dist(p: P, q: P): number; inView(p: P, pad?: number): boolean;
  paramOf(l: Line, p: P): number; atParam(l: Line, t: number): P;
  visibleRange(l: Line, pad: number): number[] | null;
  circumcircle(a: P, b: P, c: P): Circle | null;
  withPoint(s: S, i: number, p: P): S; withLine(s: S, i: number, part: string, dx: number, dy: number): S;
  compute(s: S): M; lineUp(s: S): { state: S; moved: number } | null; result(s: S): string | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixPointsThreeLinesCore: Core }>)["six-points-three-lines"].SixPointsThreeLinesCore;

const REACH = 3000; // the core keeps a line's ends this close to the picture
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P | null): P | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const circ = (c: Circle | null) => (c ? { x: r6(c.x), y: r6(c.y), r: r6(c.r) } : null);

function point(v: unknown, label: string): P {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) { x = v[0]; y = v[1]; }
  else if (isPlain(v)) { x = v.x; y = v.y; }
  else throw new Error(`${label} must be [x,y] or {x,y}`);
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numbers x and y`);
  }
  return { x, y };
}

function three(v: unknown, label: string): unknown[] {
  if (!Array.isArray(v) || v.length !== 3 || !(0 in v && 1 in v && 2 in v)) {
    throw new Error(`${label} must be an array of three entries`);
  }
  return v;
}

/** A line the page can reach: ends apart, not carried too far, still crossing the picture. */
function checkLine(c: Core, l: Line, label: string): Line {
  const near = (p: P) => p.x >= -REACH - 1e-6 && p.y >= -REACH - 1e-6 &&
    p.x <= c.VIEW.width + REACH + 1e-6 && p.y <= c.VIEW.height + REACH + 1e-6;
  if (c.dist(l.p1, l.p2) < c.MIN_LENGTH - 1e-6 || !near(l.p1) || !near(l.p2) || !c.visibleRange(l, 2 * c.EDGE - 1e-6)) {
    throw new Error(`${label} is not a line the page can reach (ends too close, too far away, or out of the picture)`);
  }
  return l;
}

/** The saved position, rebuilt from lines and dots alone; derived fields are ignored. */
function savedState(c: Core, v: Json): S {
  const lines = three(v.lines, "saved lines").map((raw, i) => {
    if (!isPlain(raw)) throw new Error(`saved lines[${i}] must be an object`);
    const t = raw.t;
    if (typeof t !== "number" || !(t >= 0 && t <= 1)) throw new Error(`saved lines[${i}].t must be 0..1`);
    return checkLine(c, { p1: point(raw.p1, `saved lines[${i}].p1`), p2: point(raw.p2, `saved lines[${i}].p2`), t }, `saved lines[${i}]`);
  });
  const A = three(v.A, "saved A").map((raw, i) => {
    const a = point(raw, `saved A[${i}]`), l = lines[i];
    const s = c.paramOf(l, a);
    if (c.dist(a, c.atParam(l, s)) > 1e-5) throw new Error(`saved A[${i}] is not on its line`);
    // The dot is at the line's t, or was dragged past a stored end (t held at that end), inside the picture.
    const atT = c.dist(a, c.atParam(l, l.t)) < 1e-5;
    const pastEnd = ((l.t === 1 && s > 1) || (l.t === 0 && s < 0)) && c.inView(a, -1e-5);
    if (!atT && !pastEnd) throw new Error(`saved A[${i}] does not match its line's parameter t`);
    return a;
  });
  const { showNames, explored, moves } = v;
  if (typeof showNames !== "boolean" || typeof explored !== "boolean") throw new Error("saved showNames and explored must be booleans");
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a non-negative whole number");
  if (explored !== moves > 0) throw new Error("saved explored does not match the number of moves");
  const s: S = { lines, A, showNames, explored, moves };
  if (moves === 0) {
    const o = c.start();
    const moved = showNames || lines.some((l, i) => c.dist(l.p1, o.lines[i].p1) > 1e-6 || c.dist(l.p2, o.lines[i].p2) > 1e-6 || c.dist(A[i], o.A[i]) > 1e-6);
    if (moved) throw new Error("saved picture differs from the opening one with no moves made");
  }
  return s;
}

/** The opening picture, with optional other lines and dots dragged towards given points. */
function fromArgs(c: Core, args: Json): S {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  let s = c.start();
  if (args.lines !== undefined && args.lines !== null) {
    const lines = three(args.lines, '"lines"').map((raw, i) => {
      const ends = Array.isArray(raw) && raw.length === 2 ? raw : null;
      if (!ends) throw new Error(`lines[${i}] must be [[x1,y1],[x2,y2]]`);
      const t = s.lines[i].t;
      return checkLine(c, { p1: point(ends[0], `lines[${i}][0]`), p2: point(ends[1], `lines[${i}][1]`), t }, `lines[${i}]`);
    });
    s = { ...s, lines, A: lines.map((l) => c.atParam(l, l.t)) };
  }
  for (let i = 0; i < 3; i++) {
    const v = args[`A${i}`];
    if (v !== undefined && v !== null) s = c.withPoint(s, i, point(v, `"A${i}"`));
  }
  return s;
}

/** Directed angle, mod 180 degrees, from line a_i to the line P A_i. */
function slants(s: S, p: P | null): (number | null)[] {
  return s.lines.map((l, i) => {
    if (!p) return null;
    const dx = s.A[i].x - p.x, dy = s.A[i].y - p.y;
    if (Math.hypot(dx, dy) < 1e-3) return null;
    const a = (Math.atan2(dy, dx) - Math.atan2(l.p2.y - l.p1.y, l.p2.x - l.p1.x)) * 180 / Math.PI;
    const m = ((a % 180) + 180) % 180;
    return r6(m > 180 - 5e-7 ? 0 : m);
  });
}

/** How far the dots are from one straight line: the third from the line through the two farthest apart. */
function bend(c: Core, s: S): number {
  const [i, j, k] = [[0, 1, 2], [1, 2, 0], [2, 0, 1]]
    .sort((x, y) => c.dist(s.A[y[0]], s.A[y[1]]) - c.dist(s.A[x[0]], s.A[x[1]]))[0];
  const l: Line = { p1: s.A[i], p2: s.A[j], t: 0 };
  return c.dist(s.A[k], c.atParam(l, c.paramOf(l, s.A[k])));
}

function words(c: Core, s: S, m: M, off: number): string {
  const out: string[] = [];
  const gone = [0, 1, 2].filter((i) => m.parallel[i]);
  const unfixed = [0, 1, 2].filter((i) => !m.parallel[i] && !m.circles[i]);
  if (gone.length === 3) out.push("All three lines are parallel (or so nearly that no corner is found), so there are no corners and no meeting point.");
  else if (!m.P) out.push("The picture is too degenerate or bunched up to fix a meeting point.");
  else if (gone.length) out.push(`${gone.map((i) => `Corner D${i}`).join(" and ")} is gone (its two lines are parallel or very nearly so); where possible its circle has become the straight line through two dots, and what is drawn meets at P.`);
  else if (unfixed.length) out.push(`A dot is on or very near a corner, or the points are bunched up, so ${unfixed.length} of the circles is not fixed; P comes from what is left.`);
  else if (m.concurrent) out.push("The three lines pass through one point (to within a unit), and the three circles go through it.");
  else out.push("The three circles meet at one point, P.");
  if (m.P && !c.inView(m.P)) out.push("P is outside the picture.");
  if (m.collinear) {
    if (!m.fourth) out.push("The dots count as in line, but the corners do not make a triangle, so no fourth circle is drawn.");
    else if (off < 1e-6 && m.miss !== null && m.miss < 1e-4) out.push("The dots are in one straight line, so the fourth circle, through the three corners, goes through P too (Miquel).");
    else if (off < 1e-6) out.push(`The dots are in line, but this picture is degenerate: the fourth circle is drawn and ${m.miss === null ? "there is no P to compare" : `P is ${r6(m.miss)} units off it`}.`);
    else out.push(`The page counts the dots as in line and draws the fourth circle, but they are only nearly so (one is ${r6(off)} units off); that circle misses P by ${m.miss === null ? "an unknown amount" : `${r6(m.miss)} units`}.`);
  } else out.push("The dots are not in line, so no fourth circle is drawn.");
  return out.join(" ");
}

function measure(c: Core, s: S) {
  const m = c.compute(s), off = bend(c, s);
  const cornerCircle = m.D.every(Boolean) && !m.concurrent ? c.circumcircle(m.D[0]!, m.D[1]!, m.D[2]!) : null;
  return {
    dots: s.A.map(pt), lines: s.lines.map((l) => ({ p1: pt(l.p1), p2: pt(l.p2), t: r6(l.t) })),
    corners: { D0: pt(m.D[0]), D1: pt(m.D[1]), D2: pt(m.D[2]) },
    circles: { A1A2D0: circ(m.circles[0]), A2A0D1: circ(m.circles[1]), A0A1D2: circ(m.circles[2]) },
    P: pt(m.P), PInPicture: m.P ? c.inView(m.P) : null,
    slantOfPAiAgainstLineAiDegrees: slants(s, m.P),
    parallelCorner: m.parallel, linesConcurrent: m.concurrent,
    dotsCountAsInLine: m.collinear, farthestDotOffStraightLine: r6(off),
    fourthCircleDrawn: circ(m.fourth),
    circleThroughCorners: circ(cornerCircle),
    PDistanceFromCircleThroughCorners: cornerCircle && m.P ? r6(Math.abs(c.dist(m.P, cornerCircle) - cornerCircle.r)) : null,
    description: words(c, s, m, off),
  };
}

const ARGS_NOTE = "Optional A0, A1, A2 as [x,y] (500x418 picture, y downwards) drag a dot towards that point; it stays on its line. Optional lines: [[[x1,y1],[x2,y2]] x3] replaces the opening lines.";

export function actions(): GameActions {
  return {
    picture: {
      describe: `Compute the corners, the three circles, their common point P, and the angle each line P-Ai makes with line ai (equal modulo 180 degrees: the idea behind the pivot theorem). ${ARGS_NOTE}`,
      args: '{"A0":[290,90],"A2":[100,150]}',
      run: (args) => measure(core(), fromArgs(core(), args)),
    },
    line_up: {
      describe: `The page's "Line up the blue dots" button: slide one dot along its line into line with the other two, then report the fourth circle through the corners and how far it misses P. ${ARGS_NOTE}`,
      args: "{}",
      run: (args) => {
        const c = core(), up = c.lineUp(fromArgs(c, args));
        if (!up) return { possible: false, note: "No dot can slide into line from here without leaving the picture." };
        return { possible: true, movedDot: `A${up.moved}`, ...measure(c, up.state) };
      },
    },
    nudge_from_line: {
      describe: `Line the dots up, then slide the moved dot along its line by each of several distances (offsets, up to 8 numbers) and report how far P is from the circle through the corners: 0 only in line (in a generic picture), and the page's tolerance can still draw the circle when it slightly misses. ${ARGS_NOTE}`,
      args: '{"offsets":[0,1,10,40]}',
      run: (args) => {
        const c = core(), up = c.lineUp(fromArgs(c, args));
        const offsets = args.offsets === undefined ? [0, 1, 10, 40] : args.offsets;
        if (!Array.isArray(offsets) || offsets.length < 1 || offsets.length > 8 ||
          !Array.from(offsets).every((d) => typeof d === "number" && Number.isFinite(d) && Math.abs(d) <= 500)) {
          throw new Error('"offsets" must be 1 to 8 numbers between -500 and 500');
        }
        if (!up) return { possible: false, note: "No dot can slide into line from here without leaving the picture." };
        const i = up.moved, l = up.state.lines[i], len = c.dist(l.p1, l.p2);
        const trials = (offsets as number[]).map((d) => {
          const from = up.state.A[i];
          const to = { x: from.x + (l.p1.x - l.p2.x) / len * d, y: from.y + (l.p1.y - l.p2.y) / len * d };
          const s = d === 0 ? up.state : c.withPoint(up.state, i, to), m = measure(c, s);
          return { offsetAsked: d, offsetReached: r6((c.paramOf(l, s.A[i]) - c.paramOf(l, from)) * len),
            dot: pt(s.A[i]), P: m.P, dotsCountAsInLine: m.dotsCountAsInLine, fourthCircleDrawn: m.fourthCircleDrawn !== null,
            PDistanceFromCircleThroughCorners: m.PDistanceFromCircleThroughCorners };
        });
        return { possible: true, movedDot: `A${i}`, trials };
      },
    },
    move_line: {
      describe: `Drag line 0, 1 or 2 by (dx,dy): part "middle" slides it, "end1" or "end2" moves that end and so turns it. Its dot goes to the line's remembered parameter t. ${ARGS_NOTE}`,
      args: '{"line":1,"part":"middle","dx":0,"dy":40}',
      run: (args) => {
        const c = core(), s = fromArgs(c, args), i = num(args, "line");
        if (![0, 1, 2].includes(i)) throw new Error('"line" must be 0, 1 or 2');
        const part = args.part === undefined ? "middle" : args.part;
        if (part !== "middle" && part !== "end1" && part !== "end2") throw new Error('"part" must be "middle", "end1" or "end2"');
        const dx = num(args, "dx", 0), dy = num(args, "dy", 0);
        const next = c.withLine(s, i, part, dx, dy);
        return { moved: next !== s, ...(next === s ? { note: "Nothing moved: a zero drag, or one that would close the line's ends up or lose it from the picture." } : {}), ...measure(c, next) };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Six Points, Three Lines state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Six Points, Three Lines position must be an object");
  const c = core(), s = savedState(c, state);
  return {
    stateVersion, showNames: s.showNames, explored: s.explored, moves: s.moves, result: c.result(s),
    ...measure(c, s),
    note: "An illustration with no win or loss. Everything here is recomputed by the core from the saved lines and dots. Let the learner move things and guess what stays true before naming the pivot theorem or Miquel's theorem.",
  };
}

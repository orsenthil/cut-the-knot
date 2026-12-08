/*
 * run_game_logic actions and saved-position reader for Thebault 2.
 *
 * The real core (thebault-2/thebault-2-core.js -> src/generated/cores/ at
 * build time) owns the square, the two tips and the one-slider linkage:
 * E has a fixed x, F a fixed y, A glides along the diagonal from C, and
 * moving either tip moves the other's free coordinate. The eyes open on the
 * core's Finished() test, an angle within 0.01 radians of 60 degrees, which
 * is close to but wider than the exact equilateral case. Every number here
 * is computed by that core. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Handle = "A" | "E" | "F";
type State = { W: number; H: number; C: Point; A: Point; E: Point; F: Point };
type Facts = {
  C: Point; A: Point; B: Point; D: Point; E: Point; F: Point;
  CE: number; CF: number; EF: number; angle: number; orientation: number;
  side: number; finished: boolean; equilateral: boolean;
};
type Core = {
  POINTS: string[]; TOLERANCE: number;
  start(options?: { width?: number; height?: number }): State;
  compute(s: State): Facts;
  finished(s: State): boolean;
  onDiagonal(s: State, q: Point): Point;
  clampPoint(s: State, name: string, raw: Point): Point;
  move(s: State, name: string, raw: Point): State;
  result(s: State): null;
  dist(p: Point, q: Point): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { Thebault2Core: Core }>)["thebault-2"].Thebault2Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Point) => ({ x: r6(p.x), y: r6(p.y) });
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;
const isHandle = (v: unknown): v is Handle => typeof v === "string" && ["A", "E", "F"].includes(v);

function number(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${label} must be a finite number`);
  return v;
}

/** Tool points may be [x, y] or {x, y}; a saved position must be {x, y}. */
function point(v: unknown, label: string): Point {
  if (Array.isArray(v) && v.length === 2) {
    return { x: number(v[0], `${label}[0]`), y: number(v[1], `${label}[1]`) };
  }
  if (isPlain(v)) return { x: number(v.x, `${label}.x`), y: number(v.y, `${label}.y`) };
  throw new Error(`${label} must be a point [x, y] or {x, y}`);
}

function savedPoint(v: unknown, label: string): Point {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  return { x: number(v.x, `${label}.x`), y: number(v.y, `${label}.y`) };
}

function dimension(v: unknown, fallback: number, label: string): number {
  if (v === undefined || v === null) return fallback;
  const n = number(v, label);
  if (!Number.isInteger(n) || n < 40) throw new Error(`${label} must be an integer of at least 40`);
  return n;
}

/** The opening picture, with any requested moves applied through the core. */
function picture(C: Core, a: Json): State {
  let s = C.start({ width: dimension(a.width, 400, "width"), height: dimension(a.height, 300, "height") });
  for (const name of ["A", "E", "F"] as const) {
    if (a[name] === undefined || a[name] === null) continue;
    s = C.move(s, name, point(a[name], `argument "${name}"`));
  }
  return s;
}

function status(f: Facts): string {
  const degrees = f.angle * 180 / Math.PI;
  return f.finished
    ? "The eyes are open! Triangle CEF is equilateral: the angle at C is 60°."
    : `The angle at C is ${degrees.toFixed(1)}°. Slide E up or down (or F sideways) until the eyes open.`;
}

/** The page's picture, re-measured by the core. */
function reading(C: Core, s: State) {
  const f = C.compute(s);
  return {
    board: { W: s.W, H: s.H },
    corners: { C: pt(f.C), A: pt(f.A), B: pt(f.B), D: pt(f.D) },
    handles: { A: pt(s.A), E: pt(s.E), F: pt(s.F) },
    squareSide: r6(f.side),
    sides: { CE: r6(f.CE), CF: r6(f.CF), EF: r6(f.EF) },
    angleRadians: r6(f.angle),
    angleDegrees: r6(f.angle * 180 / Math.PI),
    orientation: f.orientation,
    eyesOpen: f.finished,
    equilateralExactly: f.equilateral,
    status: status(f),
    result: C.result(s),
  };
}

function sameState(a: State, b: State): boolean {
  return a.W === b.W && a.H === b.H &&
    same(a.C, b.C) && same(a.A, b.A) && same(a.E, b.E) && same(a.F, b.F);
}

/** The two slider routes differ in the last bit of a floating-point coordinate. */
function closeState(a: State, b: State): boolean {
  const close = (p: Point, q: Point) => near(p.x, q.x) && near(p.y, q.y);
  return a.W === b.W && a.H === b.H && close(a.C, b.C) && close(a.A, b.A) &&
    close(a.E, b.E) && close(a.F, b.F);
}

/** Where the core's Finished() test holds, refined by bisection on the slider. */
function eyeWindows(C: Core, s: State, step: number) {
  const open = (y: number) => C.finished(C.move(s, "E", { x: s.E.x, y }));
  const runs: { lo: number; hi: number }[] = [];
  let run: { lo: number; hi: number } | null = null;
  for (let i = 0, n = Math.ceil(s.H / step); i <= n; i++) {
    const y = Math.min(s.H, i * step);
    if (open(y)) {
      if (run) run.hi = y;
      else run = { lo: y, hi: y };
    } else if (run) {
      runs.push(run);
      run = null;
    }
  }
  if (run) runs.push(run);
  return runs.map((r) => {
    let a = Math.max(0, r.lo - step), b = r.lo;
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (open(m)) b = m;
      else a = m;
    }
    const from = b;
    a = r.hi;
    b = Math.min(s.H, r.hi + step);
    while (open(b) && b < s.H) b = Math.min(s.H, b + step);
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (open(m)) a = m;
      else b = m;
    }
    const to = a;
    const mid = (from + to) / 2;
    const moved = C.move(s, "E", { x: s.E.x, y: mid });
    const f = C.compute(moved);
    return {
      fromEy: r6(from), toEy: r6(to), midpointEy: r6(mid), midpointFx: r6(moved.F.x),
      angleDegrees: r6(f.angle * 180 / Math.PI),
      sides: { CE: r6(f.CE), CF: r6(f.CF), EF: r6(f.EF) },
      eyesOpen: f.finished,
    };
  });
}

const POINTS = "A, E and F are points [x, y] or {x, y}; the page clamps A to the diagonal CA and inside the board, E keeps its x and slides in y, and F keeps its y and slides in x. width and height default to 400 and 300. Anything omitted stays at the opening position.";

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build the square ABCD, the two tips E and F and the triangle CEF, then report every corner, the side lengths, the angle at C, whether the eyes are open, whether CEF is exactly equilateral, and the page's status line. " + POINTS,
      args: '{"A":{"x":152,"y":148},"E":{"x":91,"y":90}}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        return { opening: sameState(s, C.start({ width: s.W, height: s.H })), ...reading(C, s) };
      },
    },
    move_handle: {
      describe: "Drag one handle to a requested point with the real move rule and report the figure before and after: A projects onto the diagonal and resizes the square, E slides in y and sets F.x = A.x - E.y + A.y, and F slides in x and sets E.y = A.x + A.y - F.x. Also reports how much each free coordinate moved and the requested point the core actually applied. " + POINTS,
      args: '{"handle":"E","target":{"x":90,"y":100}}',
      run: (args) => {
        const C = core(), handle = args.handle;
        if (!isHandle(handle)) throw new Error('argument "handle" must be "A", "E" or "F"');
        const target = point(args.target, 'argument "target"');
        const before = picture(C, args), after = C.move(before, handle, target);
        return {
          handle, requested: pt(target), applied: pt(after[handle]),
          clamped: !same(target, after[handle]),
          before: reading(C, before), after: reading(C, after),
          linkage: {
            EYDelta: r6(after.E.y - before.E.y), FXDelta: r6(after.F.x - before.F.x),
            EXDelta: r6(after.E.x - before.E.x), FYDelta: r6(after.F.y - before.F.y),
            sumBefore: r6(before.E.y + before.F.x), sumAfter: r6(after.E.y + after.F.x),
          },
          note: "E.y + F.x is the one slider: moving either tip changes the other tip's free coordinate by the opposite amount, while A changes the square and the pinned axes of E and F.",
        };
      },
    },
    exact_equilateral: {
      describe: "Find the two slider positions where the square's side triangles are equilateral and CEF has three equal sides: E.y = A.y - sqrt(3)/2 * side (tips outside) and E.y = A.y + sqrt(3)/2 * side (tips inside). Moves the real core to both, checks the outward one through both handles, and reports the side lengths, the 60-degree angle and the applet's eye tolerance. " + POINTS,
      args: '{"width":400,"height":300}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const side = s.A.x - s.C.x, offset = Math.sqrt(3) / 2 * side;
        const outwardEy = s.A.y - offset, inwardEy = s.A.y + offset;
        const outwardFx = s.A.x + offset;
        const out = C.move(s, "E", { x: s.E.x, y: outwardEy });
        const outViaF = C.move(s, "F", { x: outwardFx, y: s.F.y });
        const inside = C.move(s, "E", { x: s.E.x, y: inwardEy });
        return {
          board: { W: s.W, H: s.H }, squareSide: r6(side), offset: r6(offset),
          toleranceRadians: C.TOLERANCE,
          outward: reading(C, out), inward: reading(C, inside),
          outwardEy: r6(outwardEy), outwardFx: r6(outwardFx),
          inwardEy: r6(inwardEy), inwardFx: r6(s.A.x - offset),
          bothHandlesAgree: closeState(out, outViaF),
          note: "At either exact position CE = CF = EF and the angle at C is 60 degrees. The applet opens its eyes throughout a tolerance band around both, so open eyes alone do not mean the sides are exactly equal.",
        };
      },
    },
    eye_windows: {
      describe: "Sweep the core's slider in steps and bisect every crossing of the applet's Finished() test to find the ranges of E.y where the eyes open. There are two, one near each exactly equilateral position; their sides need not be exactly equal. Pass step to change the sweep resolution (default 0.5). " + POINTS,
      args: '{"step":0.5}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const step = number(args.step === undefined || args.step === null ? 0.5 : args.step, "step");
        if (step <= 0) throw new Error("step must be greater than 0");
        const offset = Math.sqrt(3) / 2 * (s.A.x - s.C.x);
        return {
          board: { W: s.W, H: s.H }, step, toleranceRadians: C.TOLERANCE,
          exactOutsideEy: r6(s.A.y - offset), exactInsideEy: r6(s.A.y + offset),
          windows: eyeWindows(C, s, step),
          note: "The applet's eyes open when |angle ECF - 60 degrees| is under 0.01 radians, so each window is much wider than the single exactly equilateral slider position inside it.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones this page can reach, then re-measure them. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Thebault 2 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Thebault 2 position must be an object");
  const allowed = ["W", "H", "C", "A", "E", "F"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Thebault 2 position has an unknown field "${k}"`);
  }
  const W = state.W, H = state.H;
  if (typeof W !== "number" || !Number.isInteger(W) || W < 40) {
    throw new Error("saved W must be an integer of at least 40");
  }
  if (typeof H !== "number" || !Number.isInteger(H) || H < 40) {
    throw new Error("saved H must be an integer of at least 40");
  }
  const C = core();
  const s: State = {
    W, H,
    C: savedPoint(state.C, "saved C"), A: savedPoint(state.A, "saved A"),
    E: savedPoint(state.E, "saved E"), F: savedPoint(state.F, "saved F"),
  };
  for (const name of ["C", "A", "E", "F"] as const) {
    const p = s[name];
    if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
      throw new Error(`saved ${name} must lie on the ${W} by ${H} board`);
    }
  }
  const opening = C.start({ width: W, height: H });
  if (!same(s.C, opening.C)) {
    throw new Error(`saved C must stay at the fixed corner (${opening.C.x}, ${opening.C.y}) of this board`);
  }
  const foot = C.onDiagonal(s, s.A);
  if (!near(foot.x, s.A.x) || !near(foot.y, s.A.y)) {
    throw new Error("saved A must lie on the diagonal from C");
  }
  if (!near(s.E.x, (s.C.x + s.A.x) / 2)) {
    throw new Error("saved E.x must stay at the midpoint of CB and DA");
  }
  if (!near(s.F.y, (s.C.y + s.A.y) / 2)) {
    throw new Error("saved F.y must stay at the midpoint of BA and CD");
  }
  if (!near(s.E.y + s.F.x, s.C.x + s.C.y)) {
    throw new Error("saved E.y and F.x must satisfy the one-slider linkage E.y + F.x = C.x + C.y");
  }
  return {
    stateVersion, kind: "demo",
    saved: { C: pt(s.C), A: pt(s.A), E: pt(s.E), F: pt(s.F) },
    opening: sameState(s, opening),
    ...reading(C, s),
    invariants: {
      fixedCornerC: true, AOnDiagonal: true, EXPinned: true, FYPinned: true,
      sliderLinked: true, onBoard: true,
    },
    note: "A picture to explore, with no win or loss. " + status(C.compute(s)),
  };
}

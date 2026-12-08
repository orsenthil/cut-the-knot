/*
 * run_game_logic actions and saved-position reader for Thebault 3. Real core:
 * thebault-3/thebault-3-core.js -> src/generated/cores/ at build time. The
 * triangle, the two circles fitted into the angles at M, the circumcircle,
 * the incenter, the status line and the collinearity all come from
 * Thebault3Core; this file only validates inputs, rebuilds the saved figure
 * and reports what the core measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number; theta?: number };
type State = {
  A: Pt; B: Pt; C: Pt; M: Pt;
  showCircles: boolean; showLine: boolean; showNames: boolean;
};
type Facts = {
  A: Pt; B: Pt; C: Pt; M: Pt;
  circum: { center: Pt; r: number } | null;
  inc: Circle | null;
  P: Circle | null; Q: Circle | null;
  degenerate: boolean; both: boolean; collinear: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_Y: number; HANDLES: string[]; OPTIONS: string[];
  start(): State;
  clampPoint(s: State, name: string, q: Pt): Pt;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  compute(s: State): Facts;
  describe(f: Facts, s: State): string;
  dist(p: Pt, q: Pt): number;
  lineDistance(p: Pt, a: Pt, b: Pt): number;
  angleAt(v: Pt, p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { Thebault3Core: Core }>)["thebault-3"].Thebault3Core;

const HANDLES = ["A", "B", "C", "M"] as const;
const OPTIONS = ["showCircles", "showLine", "showNames"] as const;
const POINTS = "A is free on the 400 by 300 board (x 6..394, y 6..294); B, C and M slide on y = 240 with x 60..340; showCircles, showLine and showNames are booleans. Anything omitted is as the page opens.";
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const cir = (c: { center: Pt; r: number; theta?: number } | null) =>
  c ? { centre: pt(c.center), radius: r6(c.r), ...(c.theta === undefined ? {} : { halfAngle: r6(c.theta) }) } : null;

/** A point with two finite numbers and no extra fields; not yet board-checked. */
function freePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

/** A point the page's own clamp can leave exactly where the player put it. */
function handlePoint(C: Core, s: State, name: string, v: unknown, label: string): Pt {
  const q = freePoint(v, label);
  const lo = C.clampPoint(s, name, { x: -1e9, y: -1e9 });
  const hi = C.clampPoint(s, name, { x: 1e9, y: 1e9 });
  if (q.x < lo.x || q.x > hi.x || q.y < lo.y || q.y > hi.y) {
    throw new Error(`${label} must have x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}`);
  }
  const placed = C.clampPoint(s, name, q);
  if (placed.x !== q.x || placed.y !== q.y) throw new Error(`${label} is not a reachable position for ${name}`);
  return q;
}

/** The opening figure, with any handle or checkbox replaced. */
function picture(C: Core, a: Json): State {
  const s = C.start();
  for (const name of HANDLES) if (a[name] != null) s[name] = handlePoint(C, s, name, a[name], `argument "${name}"`);
  for (const name of OPTIONS) {
    if (a[name] != null) {
      if (typeof a[name] !== "boolean") throw new Error(`argument "${name}" must be true or false`);
      s[name] = a[name] as boolean;
    }
  }
  return s;
}

/** What the core can see in a figure, including its two bail-outs. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  return {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), M: pt(s.M) },
    shown: { showCircles: s.showCircles, showLine: s.showLine, showNames: s.showNames },
    circumcircle: cir(f.circum),
    incircle: cir(f.inc),
    circleP: cir(f.P),
    circleQ: cir(f.Q),
    bothCirclesDrawn: f.both,
    degenerate: f.degenerate,
    areaOverPQ2: f.collinear === null ? null : r6(f.collinear),
    centresCollinear: f.collinear !== null && f.collinear < 1e-6,
    says: C.describe(f, s),
  };
}

/** Tangency residuals and the two claims in the page's math section. */
function measure(C: Core, s: State) {
  const f = C.compute(s);
  const base = report(C, s);
  const P = f.P, Q = f.Q, inc = f.inc, circum = f.circum;
  if (!P || !Q || !inc || !circum) {
    return { found: false, ...base, note: C.describe(f, s) };
  }
  const residual = (c: Circle) => ({
    toCevian: r6(C.lineDistance(c.center, s.M, s.A) - c.r),
    toBase: r6(C.lineDistance(c.center, s.B, s.C) - c.r),
    toCircumcircle: r6(C.dist(c.center, circum.center) + c.r - circum.r),
  });
  const theta = C.angleAt(s.M, s.A, s.C) / 2;
  const ip = C.dist(inc.center, P.center);
  const ratio = ip > 1e-9 ? C.dist(inc.center, Q.center) / ip : null;
  const tanSquared = Math.tan(theta) ** 2;
  const sum = P.r + Q.r;
  const claimed = inc.r / Math.cos(theta) ** 2;
  const tangent = (e: { toCevian: number; toBase: number; toCircumcircle: number }) =>
    Math.abs(e.toCevian) < 1e-6 && Math.abs(e.toBase) < 1e-6 && Math.abs(e.toCircumcircle) < 1e-6;
  const errP = residual(P), errQ = residual(Q);
  return {
    found: true,
    ...base,
    halfAngleAMC: r6(theta),
    tangencies: { P: errP, Q: errQ },
    allThreeTangenciesHold: tangent(errP) && tangent(errQ),
    IQoverIP: ratio === null ? null : r6(ratio),
    tanSquaredOfHalfAngleAMC: r6(tanSquared),
    radii: { P: r6(P.r), Q: r6(Q.r), sum: r6(sum) },
    inradius: r6(inc.r),
    claimedRadiusSum: r6(claimed),
    radiusSumClaimHolds: Math.abs(sum - claimed) < 1e-6,
    ratioHolds: ratio !== null && Math.abs(ratio - tanSquared) < 1e-6,
    holds: base.centresCollinear && tangent(errP) && tangent(errQ) && ratio !== null &&
      Math.abs(ratio - tanSquared) < 1e-6,
    note: "P and Q touch the cevian, the base and the circumcircle, P, Q and I are collinear, and IQ/IP = tan²(AMC/2). The printed rhoP + rhoQ = r·sec²(theta) is not generally true.",
  };
}

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build the triangle ABC, the cevian AM, the circumcircle, the incenter I and the two circles fitted into the angles at M; report every centre, radius, the status line and whether P, Q and I line up. " + POINTS,
      args: '{"M":{"x":230,"y":240},"showCircles":true,"showLine":true,"showNames":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    drag: {
      describe: "Move one of A, B, C or M to a spot on the board, let the core clamp it to where the page can put it, and report the figure before and after. The handle is one of A, B, C, M and to is {x,y}; out-of-board coordinates are clamped, not rejected.",
      args: '{"handle":"A","to":{"x":500,"y":-20}}',
      run: (args) => {
        const C = core(), s = C.start();
        const name = args.handle;
        if (typeof name !== "string" || !C.HANDLES.includes(name)) throw new Error('argument "handle" must be one of A, B, C, M');
        const to = freePoint(args.to, 'argument "to"');
        const placedAt = C.clampPoint(s, name, to);
        const after = C.move(s, name, to);
        return { handle: name, requested: { x: r6(to.x), y: r6(to.y) }, placedAt: pt(placedAt),
          before: report(C, s), after: report(C, after) };
      },
    },
    invariant: {
      describe: "Check the page's claims on a figure: both small circles touch the cevian, the base and the circumcircle; P, Q and I are collinear; IQ/IP equals tan²(AMC/2); and the printed radius sum rhoP + rhoQ = r·sec²(AMC/2) is measured and usually fails. " + POINTS,
      args: '{"M":{"x":230,"y":240}}',
      run: (args) => measure(core(), picture(core(), args)),
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Thebault 3 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Thebault 3 position must be an object");
  const allowed: string[] = [...HANDLES, ...OPTIONS];
  for (const k of Object.keys(state)) if (!allowed.includes(k)) throw new Error(`saved Thebault 3 position has an unknown field "${k}"`);
  const C = core(), s = C.start(), opening = C.start();
  for (const name of HANDLES) {
    if (state[name] === undefined) throw new Error(`saved ${name} is missing`);
    s[name] = handlePoint(C, s, name, state[name], `saved ${name}`);
  }
  for (const name of OPTIONS) {
    if (typeof state[name] !== "boolean") throw new Error(`saved ${name} must be a boolean`);
    s[name] = state[name] as boolean;
  }
  const base = report(C, s);
  const openingPicture = HANDLES.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    !s.showCircles && !s.showLine && !s.showNames;
  return {
    stateVersion, kind: "demo", openingPicture,
    ...base,
    note: "An illustration with no win or loss. " + C.describe(C.compute(s), s),
  };
}

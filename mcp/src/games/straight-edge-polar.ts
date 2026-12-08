/*
 * run_game_logic actions and saved-position reader for Straight Edge Polar.
 * Real core: straight-edge-polar/straight-edge-polar-core.js -> src/generated/cores/
 * at build time; every secant, intersection and the status line come from
 * StraightEdgePolarCore. This file validates, reports and measures. See
 * _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = { O: Pt; r: number; rho: number; a: number; b: number; P: Pt; explored: boolean };
type Built = {
  O: Pt; r: number; A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; N: Pt; P: Pt; S: Pt | null;
  Q: Pt | null; T: Pt | null; K: Pt | null; L: Pt | null; outside: boolean;
};
type Core = {
  VIEW: { width: number; height: number }; PAD: number; MIN_R: number;
  start(): S; construct(s: S): Built | null; describe(s: S): string; maxRadius(o: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { StraightEdgePolarCore: Core }>)["straight-edge-polar"].StraightEdgePolarCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r2 = (v: number): number => Math.round(v * 100) / 100;
const pt = (p: Pt | null) => (p ? { x: r2(p.x), y: r2(p.y) } : null);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

function finite(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${label} must be a finite number`);
  return v;
}
function point(v: unknown, label: string, lo: Pt, hi: Pt): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be {x,y}`);
  const x = finite(v.x, `${label}.x`), y = finite(v.y, `${label}.y`);
  if (x < lo.x || x > hi.x || y < lo.y || y > hi.y) {
    throw new Error(`${label} must lie within x ${lo.x}..${hi.x} and y ${lo.y}..${hi.y}`);
  }
  return { x, y };
}
/** O and r the page can reach: the whole circle on the board, radius at least MIN_R. */
function circleOf(C: Core, o: Pt, r: number, label: string): void {
  if (r < C.MIN_R || r > C.maxRadius(o)) {
    throw new Error(`${label} must be from ${C.MIN_R} to ${r2(C.maxRadius(o))} to keep the circle on the board`);
  }
}
const angle = (v: number, label: string): number => {
  if (Math.abs(v) > 100) throw new Error(`${label} is an angle in radians, within -100..100`);
  return v;
};

/** A position from action arguments: the opening one, with any of O,r,a,b,P replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start(), W = C.VIEW.width, H = C.VIEW.height;
  if (a.O != null) s.O = point(a.O, 'argument "O"', { x: 0, y: 0 }, { x: W, y: H });
  if (a.r != null) s.r = num(a, "r"); else if (a.O != null) s.r = Math.min(s.r, C.maxRadius(s.O));
  circleOf(C, s.O, s.r, 'argument "r"');
  if (a.a != null) s.a = angle(num(a, "a"), 'argument "a"');
  if (a.b != null) s.b = angle(num(a, "b"), 'argument "b"');
  if (a.P != null) s.P = point(a.P, 'argument "P"', { x: C.PAD, y: C.PAD }, { x: W - C.PAD, y: H - C.PAD });
  return s;
}

function report(C: Core, s: S) {
  const c = C.construct(s);
  if (!c) return { drawn: false, says: C.describe(s) };
  return {
    drawn: true,
    O: pt(c.O), radius: r2(c.r), P: pt(c.P),
    secantOne: { A: pt(c.A), C: pt(c.C) }, secantTwo: { B: pt(c.B), D: pt(c.D) },
    M: pt(c.M), N: pt(c.N), S: pt(c.S),
    pOutsideCircle: c.outside,
    tangentPoints: c.outside ? { K: pt(c.K), L: pt(c.L) } : null,
    distanceOP: r2(dist(c.O, c.P)),
    distanceOS: c.S ? r2(dist(c.O, c.S)) : null,
    OPtimesOS: c.S ? r2(dist(c.O, c.P) * dist(c.O, c.S)) : null,
    rSquared: r2(c.r * c.r),
    says: C.describe(s),
  };
}

const ARGS = "O is {x,y} on the 400 by 250 board, r the radius (10 up to what keeps the circle on the board), a and b the angles in radians round O of A and B (which stay on the circle), P is {x,y}. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    polar: {
      describe: "Draw the two secants through P, find M = AD meet BC and N = AB meet CD, and report them with the foot S of the perpendicular from O to MN and the check OP times OS against r squared. " + ARGS,
      args: '{"P":{"x":300,"y":144},"a":0.4,"b":-1}',
      run: (args) => report(core(), picture(core(), args)),
    },
    change_the_secants: {
      describe: "Keep O, r and P and turn point A round the circle in 24 steps (B fixed): report where S lands each time and how far S and the line MN move. A steady S and MN means the polar does not depend on which secants were drawn. Steps where the secants make M or N lie at infinity are counted and skipped. " + ARGS,
      args: '{"b":-1}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const sample: unknown[] = [];
        const ss: Pt[] = [], dirs: number[] = [];
        let skipped = 0;
        for (let i = 0; i < 24; i++) {
          const t = { ...s, a: (2 * Math.PI * i) / 24 }, c = C.construct(t);
          if (!c || !c.S) { skipped++; continue; }
          ss.push(c.S);
          // Distance from the fixed S0 to line MN is measured below, direction here.
          dirs.push(Math.atan2(c.N.y - c.M.y, c.N.x - c.M.x));
          if (i % 4 === 0) sample.push({ a: r2(t.a), S: pt(c.S), OPtimesOS: r2(dist(c.O, c.P) * dist(c.O, c.S)) });
        }
        if (ss.length === 0) return { stepsUsed: 0, stepsSkipped: skipped, says: C.describe(s) };
        const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);
        // Line direction is defined only up to a half turn, so reduce it mod pi.
        const half = dirs.map((d) => ((d % Math.PI) + Math.PI) % Math.PI);
        const ref = half[0];
        const dev = half.map((d) => Math.min(Math.abs(d - ref), Math.PI - Math.abs(d - ref)));
        return {
          stepsUsed: ss.length, stepsSkipped: skipped,
          spreadOfSx: r2(spread(ss.map((p) => p.x))), spreadOfSy: r2(spread(ss.map((p) => p.y))),
          largestTurnOfLineMNRadians: Math.round(Math.max(...dev) * 1e6) / 1e6,
          samples: sample,
        };
      },
    },
  };
}

/** Check the saved position is one the page can reach, then rebuild the picture from the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Straight Edge Polar state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Straight Edge Polar position must be an object");
  const C = core(), W = C.VIEW.width, H = C.VIEW.height;
  const o = point(state.O, "saved O", { x: 0, y: 0 }, { x: W, y: H });
  const r = finite(state.r, "saved r");
  circleOf(C, o, r, "saved r");
  const slack = 0.1;
  const rim = (k: string): number => {
    const p = point(state[k], `saved ${k}`, { x: -slack, y: -slack }, { x: W + slack, y: H + slack });
    if (Math.abs(dist(p, o) - r) > 0.1) throw new Error(`saved ${k} must lie on the circle`);
    return Math.atan2(p.y - o.y, p.x - o.x);
  };
  const P = point(state.P, "saved P", { x: C.PAD, y: C.PAD }, { x: W - C.PAD, y: H - C.PAD });
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be a boolean");
  const s: S = { ...C.start(), O: o, r, a: rim("A"), b: rim("B"), P };
  const c = C.construct(s);

  const names = ["C", "D", "M", "N", "S"] as const;
  if (!c) {
    for (const k of [...names, "outside"]) {
      if (state[k] !== null) throw new Error(`saved ${k} must be null when the secants cannot be drawn`);
    }
    return { stateVersion, kind: "demo", showNames: state.showNames, drawn: false, says: C.describe(s),
      note: "A picture to explore, with no win or loss. The two secants make M or N lie at infinity." };
  }
  for (const k of names) {
    if (k === "S" && c.S === null) {
      if (state.S !== null) throw new Error("saved S must be null when P is the centre");
      continue;
    }
    const p = point(state[k], `saved ${k}`, { x: -1e4, y: -1e4 }, { x: 1e4, y: 1e4 });
    const want = c[k] as Pt;
    if (dist(p, want) > 0.5) throw new Error(`saved ${k} does not match the construction from the saved O, r, A, B and P`);
  }
  if (typeof state.outside !== "boolean" || state.outside !== c.outside) throw new Error("saved outside does not match the saved P");
  return {
    stateVersion, kind: "demo", showNames: state.showNames,
    ...report(C, s),
    note: "A picture to explore, with no win or loss. MN is the polar of P, drawn with a straight edge alone; OP times OS equals r squared whichever two secants are used.",
  };
}

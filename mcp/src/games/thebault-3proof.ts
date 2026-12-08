/*
 * run_game_logic actions and saved-position reader for Thebault 3 Proof. Real
 * core: thebault-3proof/thebault-3proof-core.js -> src/generated/cores/ at
 * build time. The triangle, the two circles fitted into the angles at D, the
 * circumcircle, the incenter, the four touch points and the status line all
 * come from Thebault3ProofCore; this file only validates inputs, rebuilds the
 * saved figure and reports what the core measures. See _shared.ts for the
 * module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type OutPt = { x: number | null; y: number | null };
type Circle = { center: Pt; r: number; half?: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  showNames: boolean; showStatement: boolean;
};
type Facts = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  circum: Circle | null; inc: Circle | null;
  P: Circle | null; Q: Circle | null;
  E: Pt | null; F: Pt | null; G: Pt | null; H: Pt | null;
  valid: boolean; dInside: boolean;
};
type Measures = {
  Pbc: number; Pad: number; Pcirc: number;
  Qbc: number; Qad: number; Qcirc: number;
  PEperpBC: number; QGperpBC: number; PEparallelQG: number;
  EFthroughI: number; GHthroughI: number; DGequalsDH: number; QGequalsQH: number;
  DEequalsDF: number; PEequalsPF: number; DPperpDQ: number; GHparallelDP: number;
  EFparallelDQ: number; PIQcollinear: number; barycentric: number;
  IEequalsGEsin: number; IGequalsGEcos: number; IEperpIG: number; IOnPQ: number;
  phiEqualsHalf: number; theta: number; phi: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_Y: number; HANDLES: string[]; OPTIONS: string[];
  start(): State;
  clampPoint(s: State, name: string, q: Pt): Pt;
  move(s: State, name: string, q: Pt): State;
  compute(s: State): Facts;
  measure(f: Facts): Measures | null;
  describe(f: Facts, s: State): string;
  result(s: State): "done" | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { Thebault3ProofCore: Core }>)["thebault-3proof"].Thebault3ProofCore;

const HANDLES = ["A", "B", "C", "D"] as const;
const OPTIONS = ["showNames", "showStatement"] as const;
const TANGENCY_KEYS = ["Pbc", "Pad", "Pcirc", "Qbc", "Qad", "Qcirc"] as const;
const CLAIM_KEYS = [
  "EFthroughI", "GHthroughI", "PIQcollinear", "IOnPQ", "barycentric", "IEperpIG",
  "DPperpDQ", "GHparallelDP", "EFparallelDQ", "phiEqualsHalf",
] as const;
const POINTS = "A is free on the 400 by 300 board (x 8..392, y 8..192); B, C and D slide on y = 200 with x 20..380; showNames and showStatement are booleans. Anything omitted is as the page opens.";
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const pt = (p: Pt | null | undefined): OutPt | null =>
  p ? { x: r6(p.x), y: r6(p.y) } : null;
const cir = (c: Circle | null) =>
  c ? { centre: pt(c.center), radius: r6(c.r), ...(c.half === undefined ? {} : { halfAngle: r6(c.half) }) } : null;
const small = (v: number): boolean => Number.isFinite(v) && Math.abs(v) < 1e-6;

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

/** A point the core's own clamp leaves exactly where the player put it. */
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

/** Everything the page draws, and the page's own status line. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  return {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    shown: { showNames: s.showNames, showStatement: s.showStatement },
    circumcircle: cir(f.circum),
    incircle: cir(f.inc),
    circleP: cir(f.P),
    circleQ: cir(f.Q),
    touchOnBC: { E: pt(f.E), G: pt(f.G) },
    touchOnDA: { F: pt(f.F), H: pt(f.H) },
    dOnBaseBetweenBC: f.dInside,
    figureValid: f.valid,
    result: C.result(s),
    says: C.describe(f, s),
  };
}

/** Scale-free residuals of the core's tangencies and the page's proof claims. */
function checks(C: Core, f: Facts) {
  const m = C.measure(f);
  if (!m) return null;
  return {
    tangencies: {
      P: { toBase: r6(m.Pbc), toAD: r6(m.Pad), toCircumcircle: r6(m.Pcirc) },
      Q: { toBase: r6(m.Qbc), toAD: r6(m.Qad), toCircumcircle: r6(m.Qcirc) },
    },
    tangenciesHold: TANGENCY_KEYS.every((k) => small(m[k])),
    claims: {
      EFthroughI: r6(m.EFthroughI),
      GHthroughI: r6(m.GHthroughI),
      PIQcollinear: r6(m.PIQcollinear),
      IOnPQ: r6(m.IOnPQ),
      barycentric: r6(m.barycentric),
      IEperpIG: r6(m.IEperpIG),
      DPperpDQ: r6(m.DPperpDQ),
      GHparallelDP: r6(m.GHparallelDP),
      EFparallelDQ: r6(m.EFparallelDQ),
      phiEqualsHalf: r6(m.phiEqualsHalf),
    },
    claimsHold: CLAIM_KEYS.every((k) => small(m[k])),
    halfAngleRadians: r6(m.theta),
    measuredAngleRadians: r6(m.phi),
  };
}

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build the triangle ABC with D on BC, its circumcircle and incenter, and the two circles fitted into the angles ADC and ADB; report the centres, radii, the four touch points, the status line and whether the page marks the statement as explored. " + POINTS,
      args: '{"D":{"x":250,"y":200},"showStatement":true}',
      run: (args) => {
        const C = core();
        return report(C, picture(C, args));
      },
    },
    drag: {
      describe: "Move one of A, B, C or D from the opening figure to a spot on the board; the core clamps it to where the page can put it, and the result shows the figure before and after. The handle is one of A, B, C, D and to is {x,y}; out-of-board coordinates are clamped, not rejected.",
      args: '{"handle":"A","to":{"x":500,"y":-20}}',
      run: (args) => {
        const C = core(), opening = C.start();
        const name = args.handle;
        if (typeof name !== "string" || !C.HANDLES.includes(name)) {
          throw new Error('argument "handle" must be one of A, B, C, D');
        }
        const to = freePoint(args.to, 'argument "to"');
        return {
          handle: name,
          requested: { x: r6(to.x), y: r6(to.y) },
          placedAt: pt(C.clampPoint(opening, name, to)),
          before: report(C, opening),
          after: report(C, C.move(opening, name, to)),
        };
      },
    },
    tangencies: {
      describe: "Measure whether each small circle touches the base BC, the cevian AD and the circumcircle from inside, using the core's own residuals (zero means it does). " + POINTS,
      args: '{"D":{"x":250,"y":200},"showStatement":true}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s), c = checks(C, f);
        if (!c) return { found: false, ...report(C, s), note: C.describe(f, s) };
        return {
          found: true, ...report(C, s),
          tangencies: c.tangencies, holds: c.tangenciesHold,
          note: "Each small circle touches the base, the line AD and the circumcircle from inside.",
        };
      },
    },
    proof: {
      describe: "Check the page's claims numerically: E, I, F and G, I, H are collinear, P, I, Q are collinear, and the two angle halves at D agree with the measured angle. " + POINTS,
      args: '{"D":{"x":250,"y":200},"showStatement":true}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s), c = checks(C, f);
        if (!c) return { found: false, ...report(C, s), note: C.describe(f, s) };
        return {
          found: true, ...report(C, s),
          claims: c.claims, holds: c.claimsHold,
          halfAngleRadians: c.halfAngleRadians, measuredAngleRadians: c.measuredAngleRadians,
          note: "Lines EF and GH pass through the incenter I, and P, I, Q lie on one straight line.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Thebault 3 Proof state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Thebault 3 Proof position must be an object");
  const allowed: string[] = [...HANDLES, ...OPTIONS];
  for (const k of Object.keys(state)) if (!allowed.includes(k)) throw new Error(`saved Thebault 3 Proof position has an unknown field "${k}"`);
  const C = core(), s = C.start(), opening = C.start();
  for (const name of HANDLES) {
    if (state[name] === undefined) throw new Error(`saved ${name} is missing`);
    s[name] = handlePoint(C, s, name, state[name], `saved ${name}`);
  }
  for (const name of OPTIONS) {
    if (typeof state[name] !== "boolean") throw new Error(`saved ${name} must be a boolean`);
    s[name] = state[name] as boolean;
  }
  const f = C.compute(s);
  const openingPicture = HANDLES.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    s.showNames && !s.showStatement;
  return {
    stateVersion, kind: "demo", openingPicture, explored: s.showStatement,
    ...report(C, s),
    proof: checks(C, f),
    note: "An illustration with no win or loss. " + C.describe(f, s),
  };
}

/*
 * run_game_logic actions and saved-position reader for Symmedian and the
 * Tangents. Real core: symmedian/symmedian-core.js -> src/generated/cores/ at
 * build time; the circumcircle, the tangent point S, the angles and the status
 * line all come from SymmedianCore. This file validates, reports and measures.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = { A: Pt; B: Pt; C: Pt; showNames: boolean; showHint: boolean };
type Facts = {
  A: Pt; B: Pt; C: Pt; O: Pt | null; R: number;
  S: Pt | null; M: Pt; L: Pt | null; T: Pt | null; U: Pt | null; V: Pt | null;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  start(): S; compute(s: S): Facts; describe(f: Facts, s: S): string;
  clampPoint(s: S, name: string, q: Pt): Pt;
  mirrorAngles(f: Facts): { ACS: number; MCB: number } | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SymmedianCore: Core }>)["symmedian"].SymmedianCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null) => (p === null ? null : { x: r6(p.x), y: r6(p.y) });

/** The corners of the board the page keeps a corner inside (from the core's own clamp). */
function bounds(C: Core, s: S): { lo: Pt; hi: Pt } {
  return { lo: C.clampPoint(s, "A", { x: -1e9, y: -1e9 }), hi: C.clampPoint(s, "A", { x: 1e9, y: 1e9 }) };
}

/** One corner as {x,y}, both numbers somewhere the page can put it. */
function corner(C: Core, s: S, v: unknown, label: string): Pt {
  const { lo, hi } = bounds(C, s);
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < lo.x || x > hi.x || y < lo.y || y > hi.y) {
    throw new Error(`${label} must be {x,y} with x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}`);
  }
  return { x, y };
}

/** A position from action arguments: the opening one, with any of A, B, C, showHint replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start();
  for (const k of ["A", "B", "C"] as const) if (a[k] != null) s[k] = corner(C, s, a[k], `argument "${k}"`);
  if (a.showHint != null) {
    if (typeof a.showHint !== "boolean") throw new Error('argument "showHint" must be true or false');
    s.showHint = a.showHint;
  }
  return s;
}

const POINTS = "A, B, C are corners given as {x,y} on the 400 by 340 board (x 14..386, y 14..326); showHint (true/false) adds the antiparallel through S. Anything omitted is as the page opens.";

/** Where the symmedian from C meets AB, and how it splits AB. */
function foot(C: Core, f: Facts) {
  if (!f.S) return null;
  const K = C.intersect(f.C, f.S, f.A, f.B);
  if (!K) return null;
  const ak = C.dist(f.A, K), kb = C.dist(K, f.B);
  const ca = C.dist(f.C, f.A), cb = C.dist(f.C, f.B);
  return { K: pt(K), AK: r6(ak), KB: r6(kb), ratioAKoverKB: kb > 0 ? r6(ak / kb) : null,
    ratioCAoverCBSquared: cb > 0 ? r6((ca / cb) ** 2) : null };
}

function report(C: Core, s: S) {
  const f = C.compute(s);
  const m = C.mirrorAngles(f);
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    circumcentre: pt(f.O), circumradius: r6(f.R),
    tangentsMeetAtS: pt(f.S), midpointMOfAB: pt(f.M),
    nearestCirclePointL: pt(f.L), oppositePointT: pt(f.T),
    antiparallelMeetsCAatU: pt(f.U), antiparallelMeetsCBatV: pt(f.V),
    angleACSDegrees: m ? r6(m.ACS) : null, angleMCBDegrees: m ? r6(m.MCB) : null,
    sideLengths: { CA: r6(C.dist(f.C, f.A)), CB: r6(C.dist(f.C, f.B)), AB: r6(C.dist(f.A, f.B)) },
    says: C.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the triangle ABC, its circumcircle, the tangent point S, the median foot M, L and T on the circle, and (with showHint) the antiparallel through S meeting CA at U and CB at V; report every point, the angles ACS and MCB, and the page's status line. " + POINTS,
      args: '{"A":{"x":122,"y":185},"showHint":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    symmedian_foot: {
      describe: "Find where the symmedian CS meets AB and compare AK : KB with (CA : CB) squared, which the symmedian satisfies. " + POINTS,
      args: '{"C":{"x":200,"y":250}}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s);
        const k = foot(C, f);
        if (!k) return { found: false, note: C.describe(f, s) };
        return { found: true, ...k,
          holds: k.ratioAKoverKB !== null && k.ratioCAoverCBSquared !== null && Math.abs(k.ratioAKoverKB - k.ratioCAoverCBSquared) < 1e-4,
          note: "The symmedian divides the opposite side in the ratio of the squares of the adjacent sides." };
      },
    },
    antiparallel_midpoint: {
      describe: "Check the page's proof numerically: SA = SB (tangent lengths), SU = SA, SV = SB, so S is the midpoint of UV. " + POINTS,
      args: '{"A":{"x":122,"y":185}}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s);
        if (!f.S || !f.U || !f.V) return { found: false, note: C.describe(f, s) };
        const SA = C.dist(f.S, f.A), SB = C.dist(f.S, f.B), SU = C.dist(f.S, f.U), SV = C.dist(f.S, f.V);
        return { found: true, SA: r6(SA), SB: r6(SB), SU: r6(SU), SV: r6(SV),
          distanceFromSToMidpointOfUV: r6(C.dist(f.S, { x: (f.U.x + f.V.x) / 2, y: (f.U.y + f.V.y) / 2 })),
          holds: Math.abs(SA - SB) < 1e-4 && Math.abs(SU - SA) < 1e-4 && Math.abs(SV - SB) < 1e-4,
          note: "UV is the antiparallel to AB through S; its midpoint S lies on the symmedian." };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Symmedian state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Symmedian position must be an object");
  const allowed = ["A", "B", "C", "showNames", "showHint"];
  for (const k of Object.keys(state)) if (!allowed.includes(k)) throw new Error(`saved Symmedian position has an unknown field "${k}"`);
  const C = core(), s = C.start(), opening = C.start();
  for (const k of ["A", "B", "C"] as const) {
    const p = state[k];
    if (!isPlain(p)) throw new Error(`saved ${k} must be an object {x,y}`);
    s[k] = corner(C, s, p, `saved ${k}`);
  }
  for (const k of ["showNames", "showHint"] as const) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    s[k] = state[k] as boolean;
  }
  const f = C.compute(s);
  const openingPicture = (["A", "B", "C"] as const).every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    !s.showHint && s.showNames;
  return {
    stateVersion, kind: "demo", openingPicture, showNames: s.showNames, hintShown: s.showHint,
    ...report(C, s),
    symmedianFoot: foot(C, f),
    note: "A picture to explore, with no win or loss. " + C.describe(f, s),
  };
}

/*
 * run_game_logic actions and saved-position reader for Terquem's Theorem.
 * Real core: terquem-theorem/terquem-theorem-core.js -> src/generated/cores/
 * at build time. The cevian feet, the circle's second crossings, M', the
 * directed Ceva products, the power checks and the status line all come from
 * TerquemTheoremCore. This file only validates, reports and measures.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = {
  A: Pt; B: Pt; C: Pt; M: Pt;
  showNames: boolean; showPremise: boolean; showStatement: boolean;
};
type Facts = {
  valid: boolean; A: Pt; B: Pt; C: Pt; M: Pt;
  D: Pt | null; E: Pt | null; F: Pt | null; O: Pt | null; R: number;
  Dp: Pt | null; Ep: Pt | null; Fp: Pt | null; Mp: Pt | null;
};
type Power = { A: number; B: number; C: number };
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  start(options?: Partial<S>): S;
  compute(s: S): Facts;
  clampPoint(s: S, name: string, q: Pt): Pt;
  describe(f: Facts, s: S): string;
  ceva(f: Facts, primed: boolean): number;
  power(f: Facts): Power | null;
  concurrency(f: Facts): number;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TerquemTheoremCore: Core }>)["terquem-theorem"].TerquemTheoremCore;

const POINT_KEYS = ["A", "B", "C", "M"] as const;
const FLAG_KEYS = ["showNames", "showPremise", "showStatement"] as const;
const ALL_KEYS: string[] = [...POINT_KEYS, ...FLAG_KEYS];
const POINTS = "A, B, C and M are handles given as {x,y} on the 400 by 300 board (x 14..386, y 14..286); M defaults to the barycentre of A, B and C. showNames, showPremise and showStatement are booleans. Anything omitted is as the page opens.";

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null) => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const measured = (v: number) => (Number.isFinite(v) ? r6(v) : null);

/** A handle position the page can actually reach: its own clamp, not a guess. */
function point(C: Core, v: unknown, label: string): Pt {
  const lo = C.clampPoint(C.start(), label, { x: -1e9, y: -1e9 });
  const hi = C.clampPoint(C.start(), label, { x: 1e9, y: 1e9 });
  if (!isPlain(v) || Object.keys(v).sort().join(",") !== "x,y") {
    throw new Error(`${label} must be an object {x,y}`);
  }
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < lo.x || x > hi.x || y < lo.y || y > hi.y) {
    throw new Error(`${label} must be {x,y} with x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}`);
  }
  return { x, y };
}

/** Rebuild the core's state from strict plain data; actions may omit fields. */
function rebuild(C: Core, data: Json, label: string, complete: boolean): S {
  if (!isPlain(data)) throw new Error(`${label} must be an object`);
  for (const k of Object.keys(data)) if (!ALL_KEYS.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  const s = C.start();
  for (const k of POINT_KEYS) {
    if (data[k] === undefined) {
      if (complete) throw new Error(`${label} is missing "${k}"`);
      continue;
    }
    s[k] = point(C, data[k], `${label} ${k}`);
  }
  for (const k of FLAG_KEYS) {
    if (data[k] === undefined) {
      if (complete) throw new Error(`${label} is missing "${k}"`);
      continue;
    }
    if (typeof data[k] !== "boolean") throw new Error(`${label} ${k} must be a boolean`);
    s[k] = data[k] as boolean;
  }
  return C.start(s);
}

function report(C: Core, s: S) {
  const f = C.compute(s);
  const p = C.power(f);
  const first = C.ceva(f, false), second = C.ceva(f, true), gap = C.concurrency(f);
  // M' comes from AD' and BE'; how far CF' misses it measures the theorem.
  const cross = f.valid && f.Dp && f.Ep ? C.intersect(s.A, f.Dp, s.B, f.Ep) : null;
  return {
    valid: f.valid,
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), M: pt(s.M) },
    cevianFeet: { D: pt(f.D), E: pt(f.E), F: pt(f.F) },
    secondCrossings: { Dp: pt(f.Dp), Ep: pt(f.Ep), Fp: pt(f.Fp) },
    circle: { centre: pt(f.O), radius: measured(f.R) },
    meetsAtMprime: pt(f.Mp), secondLinesCrossAt: pt(cross),
    ceva: { first: measured(first), second: measured(second) },
    powerChecks: p ? { A: measured(p.A), B: measured(p.B), C: measured(p.C) } : null,
    offThirdLine: measured(gap),
    holds: f.valid && Number.isFinite(first) && Math.abs(first - 1) < 1e-4 &&
      Number.isFinite(second) && Math.abs(second - 1) < 1e-4 &&
      !!p && Math.abs(p.A) < 1e-3 && Math.abs(p.B) < 1e-3 && Math.abs(p.C) < 1e-3 &&
      Number.isFinite(gap) && Math.abs(gap) < 1e-6,
    says: C.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    figure: {
      describe: "Draw triangle ABC, the point M, the three cevians through M, the circle through their feet D, E, F, its second crossings D', E', F', and the meeting point M' of the new cevians; report every point, the circle, both Ceva products, the power checks and the page's status line. " + POINTS,
      args: '{"A":{"x":162,"y":60},"showStatement":true}',
      run: (args) => {
        const C = core();
        return report(C, rebuild(C, args, "arguments", false));
      },
    },
    ceva: {
      describe: "Check directed Ceva for both triples of cevians: AD, BE, CF meet at M and AD', BE', CF' meet at M', so each product AF/BF * BD/CD * CE/AE is 1. " + POINTS,
      args: '{"M":{"x":220,"y":170}}',
      run: (args) => {
        const C = core(), s = rebuild(C, args, "arguments", false), f = C.compute(s);
        const first = C.ceva(f, false), second = C.ceva(f, true);
        return {
          valid: f.valid, first: measured(first), second: measured(second),
          holds: Number.isFinite(first) && Math.abs(first - 1) < 1e-4 &&
            Number.isFinite(second) && Math.abs(second - 1) < 1e-4,
          feet: report(C, s).cevianFeet, secondCrossings: report(C, s).secondCrossings,
          note: "Ceva's product is 1 exactly when the three cevians are concurrent; Terquem's theorem says the second triple is concurrent too.",
          says: C.describe(f, s),
        };
      },
    },
    power: {
      describe: "Check the proof's three power-of-a-point equations AF * AF' = AE * AE', BD * BD' = BF * BF' and CE * CE' = CD * CD', computed as signed dot products. " + POINTS,
      args: '{"A":{"x":200,"y":80}}',
      run: (args) => {
        const C = core(), s = rebuild(C, args, "arguments", false), f = C.compute(s);
        const p = C.power(f);
        return {
          valid: f.valid,
          checks: p ? { A: measured(p.A), B: measured(p.B), C: measured(p.C) } : null,
          holds: !!p && Math.abs(p.A) < 1e-3 && Math.abs(p.B) < 1e-3 && Math.abs(p.C) < 1e-3,
          note: "The three products equal each other at A, B and C; dividing them gives the second Ceva product, so it is 1.",
          says: C.describe(f, s),
        };
      },
    },
    meeting_point: {
      describe: "Find M' as the intersection of AD' and BE' and measure how far it lies from the third new cevian CF'; a distance near zero confirms the three lines meet at one point. " + POINTS,
      args: '{"M":{"x":150,"y":150}}',
      run: (args) => {
        const C = core(), s = rebuild(C, args, "arguments", false), f = C.compute(s);
        if (!f.valid || !f.Mp) return { found: false, offThirdLine: null, holds: false, says: C.describe(f, s) };
        const gap = C.concurrency(f);
        return {
          found: true, Mprime: pt(f.Mp), offThirdLine: measured(gap),
          holds: Number.isFinite(gap) && Math.abs(gap) < 1e-6,
          note: "M' lies on AD', BE' and CF' even though M was moved anywhere; the circle through D, E, F makes it so.",
          says: C.describe(f, s),
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Terquem Theorem state version ${stateVersion}`);
  const C = core(), s = rebuild(C, state, "saved Terquem Theorem position", true);
  const opening = C.start();
  const openingPicture = POINT_KEYS.every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    s.showNames && !s.showPremise && !s.showStatement;
  return {
    stateVersion, kind: "demo", openingPicture,
    showNames: s.showNames, premiseHighlighted: s.showPremise, statementHighlighted: s.showStatement,
    ...report(C, s),
    note: "A figure to explore, with no win or loss. " + C.describe(C.compute(s), s),
  };
}

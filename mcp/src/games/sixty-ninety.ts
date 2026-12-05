/*
 * run_game_logic actions and saved-position reader for Sixty Ninety (angle
 * GFH in a triangle with a 120 degree angle at A). Real core:
 * sixty-ninety/sixty-ninety-core.js -> src/generated/cores/ at build time; all
 * geometry comes from SixtyNinetyCore. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Drawing = {
  B: Pt | null; C: Pt | null; X: Pt | null; G: Pt | null; H: Pt | null;
  kind: "premise" | "outside" | "flat" | "parallel";
  angleA: number | null; angleF: number | null; right: boolean; offBoard: string[];
};
type Core = {
  VIEW: { width: number; height: number }; BASE_Y: number; START_A: Pt; START_F: Pt; EDGE: number;
  compute(s: { A: Pt; F: Pt }): Drawing;
  place(name: "A" | "F", p: Pt): Pt;
  bisectorFoot(v: Pt, p: Pt, q: Pt): Pt;
  degrees(v: Pt, p: Pt, q: Pt): number | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixtyNinetyCore: Core }>)["sixty-ninety"].SixtyNinetyCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const rn = (v: number | null): number | null => (v === null || !Number.isFinite(v) ? null : r6(v));
const pt = (p: Pt | null): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);

function point(v: unknown, label: string, limit = 10000): Pt {
  const o = v as { x?: unknown; y?: unknown } | null;
  if (!isPlain(o) || typeof o.x !== "number" || typeof o.y !== "number" ||
      !Number.isFinite(o.x) || !Number.isFinite(o.y)) throw new Error(`${label} needs finite numbers x and y`);
  if (Math.abs(o.x) > limit || Math.abs(o.y) > limit) throw new Error(`${label} must lie within ${limit} of the origin`);
  return { x: o.x, y: o.y };
}

/** A point where the page's handle can be: A inside the board's margin, F on the base. */
function reachable(C: Core, name: "A" | "F", v: unknown, label: string): Pt {
  const p = point(v, label), t = 1e-6;
  const inX = p.x >= C.EDGE - t && p.x <= C.VIEW.width - C.EDGE + t;
  if (name === "A") {
    if (!inX || p.y < C.EDGE - t || p.y > C.VIEW.height - C.EDGE + t) throw new Error(`${label} is outside the part of the board A can reach (x ${C.EDGE}..${C.VIEW.width - C.EDGE}, y ${C.EDGE}..${C.VIEW.height - C.EDGE})`);
  } else if (!inX || Math.abs(p.y - C.BASE_Y) > t) {
    throw new Error(`${label} must be on the base line y = ${C.BASE_Y} with x ${C.EDGE}..${C.VIEW.width - C.EDGE}`);
  }
  return p;
}

/** What the page's picture amounts to for a given A and F, all from the core. */
function reading(C: Core, A: Pt, F: Pt) {
  const d = C.compute({ A, F });
  const { B, C: Cc, G, H } = d;
  const ang = (v: Pt | null, p: Pt | null, q: Pt | null): number | null => (v && p && q ? rn(C.degrees(v, p, q)) : null);
  const flat = d.kind === "flat";
  const height = Math.abs(A.y - C.BASE_Y);
  let what: string;
  if (flat) what = "A is on the base line, so there is no triangle.";
  else if (d.kind === "parallel") what = "One of the lines AB, AC does not meet the base line (it runs level with it, or A is all but on it), so the triangle is not complete.";
  else if (!G || !H) what = "A is all but on the base line: the triangle is too flat to find both G and H.";
  else if (d.kind === "outside") what = "F is too far to one side: one of B, C is on the far side of A. The angle at A is 60 degrees, AF halves its exterior angle, and G, F and H lie on one straight line, so there is no right angle at F.";
  else if (d.right) what = "F is between B and C: the angle BAC is 120 degrees, AF halves it, and the angle GFH is a right angle.";
  else what = "F is between B and C, so the angle BAC is 120 degrees by construction, but this picture is too extreme for the angle at F to be measured as 90 degrees.";
  return {
    kind: d.kind,
    A: pt(A), F: pt(F), B: pt(B), C: pt(Cc), X: pt(d.X), G: pt(G), H: pt(H),
    angleBAC: rn(d.angleA), angleGFH: rn(d.angleF), rightAngle: d.right,
    halvesAtA: { BAF: flat ? null : ang(A, B, F), FAC: flat ? null : ang(A, F, Cc), CAX: flat ? null : ang(A, Cc, d.X) },
    halvesAtB: { ABG: flat ? null : ang(B, A, G), GBC: flat ? null : ang(B, G, Cc) },
    halvesAtC: { ACH: flat ? null : ang(Cc, A, H), HCB: flat ? null : ang(Cc, H, B) },
    halvesAtF: { AFG: flat ? null : ang(F, A, G), GFC: flat ? null : ang(F, G, Cc), AFH: flat ? null : ang(F, A, H), HFB: flat ? null : ang(F, H, B) },
    heightOfA: r6(height), sidewaysOffsetOfF: r6(F.x - A.x), offsetLimit: r6(height / Math.sqrt(3)),
    offPicture: d.offBoard,
    what,
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the page's picture from corner A and point F on the base line (y = 250): lines AB and AC at 60 degrees to AF, then G on CA and H on BA on the bisectors from F of angles AFC and AFB. Reports the corners, the angles at A and F, the angle halves at B and C (BG and CH turn out to bisect them), and whether F is between B and C (angle BAC 120) or too far to one side (angle 60, no right angle). Give A and/or F as {x,y} within the board; defaults are the opening picture. F is projected onto the base line as on the page.",
      args: '{ "A": {"x":270,"y":150}, "F": {"x":300,"y":250} }',
      run: (args) => {
        const C = core();
        const A = args.A == null ? { ...C.START_A } : reachable(C, "A", args.A, 'argument "A"');
        let F = { ...C.START_F };
        if (args.F != null) {
          const p = point(args.F, 'argument "F"');
          F = reachable(C, "F", C.place("F", p), 'argument "F"');
          if (p.x < C.EDGE || p.x > C.VIEW.width - C.EDGE) throw new Error(`argument "F" needs x ${C.EDGE}..${C.VIEW.width - C.EDGE}`);
        }
        return reading(C, A, F);
      },
    },
    how_far_can_F_go: {
      describe: "For a corner A, report the limit height/sqrt(3) on the sideways distance of F from the point under A, and rebuild the picture just inside and just outside that limit on each side where the board allows it. Inside, angle BAC is 120 and angle GFH is 90; outside, angle BAC is 60 and G, F, H line up.",
      args: '{ "A": {"x":270,"y":150} }',
      run: (args) => {
        const C = core();
        const A = args.A == null ? { ...C.START_A } : reachable(C, "A", args.A, 'argument "A"');
        const height = Math.abs(A.y - C.BASE_Y);
        if (height < 5) throw new Error("A must be at least 5 units above or below the base line");
        const limit = height / Math.sqrt(3);
        const at = (x: number) => {
          if (x < C.EDGE || x > C.VIEW.width - C.EDGE) return null;
          const d = C.compute({ A, F: { x, y: C.BASE_Y } });
          return { Fx: r6(x), kind: d.kind, angleBAC: rn(d.angleA), angleGFH: rn(d.angleF), rightAngle: d.right };
        };
        const side = (s: number) => ({ justInside: at(A.x + s * (limit - 1)), justOutside: at(A.x + s * (limit + 1)) });
        return { A: pt(A), heightOfA: r6(height), offsetLimit: r6(limit), left: side(-1), right: side(1),
          note: "null means that position of F is off the part of the base line the page allows. Angle GFH reported as 0 or 180 means G, F and H are on one straight line." };
      },
    },
    any_triangle: {
      describe: "For any triangle ABC (not the page's construction), find the true feet F, G, H of the bisectors from A, B, C with the core's bisectorFoot and measure angle GFH. Try angle A = 120 and compare with other angles. Give A, B, C as {x,y} with coordinates within 1000 and area at least 100.",
      args: '{ "A": {"x":0,"y":0}, "B": {"x":200,"y":0}, "C": {"x":-50,"y":86.60254037844386} }',
      run: (args) => {
        const C = core();
        const A = point(args.A, 'argument "A"', 1000), B = point(args.B, 'argument "B"', 1000), Cc = point(args.C, 'argument "C"', 1000);
        const area = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x)) / 2;
        if (!(area >= 100)) throw new Error("the triangle must have area at least 100");
        const F = C.bisectorFoot(A, B, Cc), G = C.bisectorFoot(B, Cc, A), H = C.bisectorFoot(Cc, A, B);
        return { feet: { F: pt(F), G: pt(G), H: pt(H) },
          angles: { A: rn(C.degrees(A, B, Cc)), B: rn(C.degrees(B, Cc, A)), C: rn(C.degrees(Cc, A, B)) },
          angleGFH: rn(C.degrees(F, G, H)),
          note: "With angle A = 120 degrees the angle GFH is 90: G is an excentre of triangle ABF, so FG halves angle AFC, and likewise FH halves angle AFB. The page claims no converse; this is a measurement of the one triangle given." };
      },
    },
  };
}

/** Rebuild the saved picture from A and F; the saved derived points are only shape-checked. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sixty Ninety state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Sixty Ninety position must be an object");
  const C = core();
  const A = reachable(C, "A", state.A, "saved A"), F = reachable(C, "F", state.F, "saved F");
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const showNames = flag("showNames"), showPremise = flag("showPremise"), showStatement = flag("showStatement"),
    explored = flag("explored");
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (explored !== moves > 0) throw new Error("saved explored does not agree with saved moves");
  if (moves === 0 && (showNames || showPremise || showStatement || A.x !== C.START_A.x || A.y !== C.START_A.y ||
      Math.abs(F.x - C.START_F.x) > 1e-6)) throw new Error("a position with no moves must be the opening picture");
  for (const k of ["B", "C", "X", "G", "H"]) {
    const v = state[k];
    if (v === null) continue;
    const o = v as { x?: unknown; y?: unknown } | undefined;
    if (!isPlain(o) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) throw new Error(`saved ${k} must be a point or null`);
  }
  if (!["premise", "outside", "flat", "parallel"].includes(state.kind as string)) throw new Error("saved kind is not one the page writes");
  for (const k of ["angleA", "angleGFH"]) {
    const v = state[k];
    if (v !== null && !(typeof v === "number" && v >= 0 && v <= 180)) throw new Error(`saved ${k} must be an angle in degrees or null`);
  }
  return {
    stateVersion, showNames, showPremise, showStatement, explored, moves,
    ...reading(C, A, F),
    note: "An illustration to explore, with no win or loss. Rebuilt by the core from the saved A and F. " +
      (showStatement ? "The player has ticked \"Show statement\"." : "The player has not ticked \"Show statement\", so let them guess the angle at F before naming it."),
  };
}

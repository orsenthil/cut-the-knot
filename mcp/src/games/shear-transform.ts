/*
 * run_game_logic actions and saved-position reader for Shear Transform. All
 * numbers come from the real core (shear-transform/), copied into
 * src/generated/cores/ at build time. The butterfly equality is
 * 1/IM - 1/IA = 1/IN - 1/IC; a shear parallel to AC fixes A, C, I, M and N,
 * so the equality is invariant. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";
type Pt = { x: number; y: number };
type Geom = { I: Pt; M: Pt; N: Pt; IA: number; IM: number; IN: number; IC: number; lhs: number; rhs: number; difference: number };
type Core = { SHEAR_MIN: number; SHEAR_MAX: number; HANDLES: string[]; SHEAR_POINTS: string[];
  start(o?: Json): Json; shear(s: Json, raw: number): Json; geometry(s: Json): Geom; result(s: Json): string | null };
const core = (): Core => (cores["shear-transform"] as unknown as { ShearTransformCore: Core }).ShearTransformCore;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown, name: string): number => num({ [name]: v }, name);
const point = (v: unknown, name: string): Pt => {
  if (!isPlain(v)) throw new Error(`${name} must be { x, y }`);
  return { x: finite(v.x, `${name}.x`), y: finite(v.y, `${name}.y`) };
};
const safe = (v: unknown): number | null => Number.isFinite(Number(v)) ? Math.round(Number(v) * 1e9) / 1e9 : null;
/** A saved position, or the starting quadrilateral built from width x height. */
function stateFrom(args: Json): Json {
  const C = core();
  if (isPlain(args.state)) {
    const v = args.state, s: Json = { ...v };
    for (const k of C.HANDLES) s[k] = point(v[k], `state.${k}`);
    for (const k of ["width", "height", "shear"]) s[k] = finite(v[k], `state.${k}`);
    for (const k of ["explored", "names", "guides"]) if (v[k] !== undefined && typeof v[k] !== "boolean") throw new Error(`state.${k} must be true or false`);
    if (!isPlain(v.secret)) throw new Error("state.secret must hold the stored points");
    const secret: Json = {};
    for (const k of C.SHEAR_POINTS) secret[k] = point(v.secret[k], `state.secret.${k}`);
    s.secret = secret;
    return s;
  }
  const w = num(args, "width", 400), h = num(args, "height", 300);
  if (w < 120 || h < 120) throw new Error("width and height must be at least 120 board units");
  return C.start({ width: Math.trunc(w), height: Math.trunc(h), showNames: true, showGuides: false });
}
/** The slider is -100..110 raw, i.e. -1..1.1 once the core divides by 100. */
function shearArg(args: Json, key: string, fallback: number): number {
  const C = core(), v = num(args, key, fallback);
  if (v < C.SHEAR_MIN || v > C.SHEAR_MAX) throw new Error(`${key} must be ${C.SHEAR_MIN}..${C.SHEAR_MAX} (core shear ${C.SHEAR_MIN / 100}..${C.SHEAR_MAX / 100})`);
  return v;
}
const sides = (g: Geom) => ({ IA: safe(g.IA), IM: safe(g.IM), IN: safe(g.IN), IC: safe(g.IC),
  lhs: safe(g.lhs), rhs: safe(g.rhs), difference: safe(g.difference), equal: Math.abs(g.difference) < 1e-6 });
const quad = (s: Json, g: Geom): Json => {
  const points: Json = {};
  for (const k of core().HANDLES) points[k] = point(s[k], k);
  return { width: s.width, height: s.height, shear: s.shear, explored: !!s.explored, names: !!s.names,
    guides: !!s.guides, points, I: point(isPlain(s.I) ? s.I : g.I, "I"),
    coefficients: { E: safe(s.coefE), F: safe(s.coefF), G: safe(s.coefG), H: safe(s.coefH) }, result: core().result(s) };
};
export function actions(): GameActions {
  return {
    butterfly: {
      describe: "Compute and check the butterfly equality 1/IM - 1/IA = 1/IN - 1/IC at a given shear. Pass width/height for the starting quadrilateral, or a saved state; shear is the slider's raw value (-100..110, i.e. -1..1.1 in the core).",
      args: '{ "width": 400, "height": 300, "shear": 40 }',
      run: (args) => {
        const C = core(), raw = shearArg(args, "shear", 0);
        const g = C.geometry(C.shear(stateFrom(args), raw));
        return { shear: raw, shearValue: raw / 100, ...sides(g),
          note: `At shear ${raw} the two sides are 1/IM - 1/IA = ${safe(g.lhs)} and 1/IN - 1/IC = ${safe(g.rhs)}, a difference of ${safe(g.difference)}.` };
      },
    },
    shear_invariance: {
      describe: "Slide the shape sideways (a shear parallel to AC) and report the butterfly's two sides before and after. Points A, C, I, M and N lie on AC and cannot move, so the equality survives every slider value.",
      args: '{ "width": 400, "height": 300, "shear": 75 }',
      run: (args) => {
        const C = core(), raw = shearArg(args, "shear", 60), before = stateFrom(args);
        const g0 = C.geometry(before), g1 = C.geometry(C.shear(before, raw));
        const fixed = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;
        return { fromShear: safe(before.shear), toShear: raw, before: sides(g0), after: sides(g1),
          IStayed: fixed(g0.I, g1.I), MStayed: fixed(g0.M, g1.M), NStayed: fixed(g0.N, g1.N),
          note: "The points on AC stay fixed under the shear, so 1/IM - 1/IA and 1/IN - 1/IC keep their values: the butterfly balance is an invariant." };
      },
    },
    describe: {
      describe: "Describe the current quadrilateral: its eight points, the crossing I, side coefficients, options and the butterfly balance it shows. Pass a saved state, or width/height for the starting shape.",
      args: '{ "width": 400, "height": 300 }',
      run: (args) => {
        const s = stateFrom(args), g = core().geometry(s);
        return { ...quad(s, g), ...sides(g),
          note: "A convex quadrilateral ABCD whose diagonals cross at I; two lines through I cut the sides at E, F, G, H, and the wings EG and FH meet AC at M and N." };
      },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shear Transform state version ${stateVersion}`);
  const s = stateFrom({ state }), g = core().geometry(s), equal = Math.abs(g.difference) < 1e-6;
  return { stateVersion,
    note: `The saved quadrilateral is at shear ${s.shear} (slider ${Number(s.shear) * 100}). The butterfly equality ${equal ? "holds" : "is off by " + safe(g.difference)}: 1/IM - 1/IA = ${safe(g.lhs)} and 1/IN - 1/IC = ${safe(g.rhs)}; a shear parallel to AC leaves both sides unchanged.`,
    ...quad(s, g), ...sides(g) };
}

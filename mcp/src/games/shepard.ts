/* Shepard: two congruent parallelograms (sides L, S) and one rotation by
 * theta = 90 - alpha - beta about O (crossing of AE/DH perpendicular bisectors).
 * All geometry from the real ShepardCore in generated cores. */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";
type SliderKey = "alpha" | "beta" | "width" | "length" | "legs";
interface Pt { x: number; y: number }
interface Geo { A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt; H: Pt; O: Pt; longSide: number; shortSide: number }
interface Api {
  LIMITS: Record<SliderKey, { min: number; max: number }>;
  DEFAULTS: Record<SliderKey, number>;
  start(o: Json): Json; compute(s: Json): Geo;
  dist(a: Pt, b: Pt): number; turn(c: Pt, from: Pt, to: Pt): number;
  rotate(p: Pt, q: Pt, rad: number, sign: number): Pt; angle(v: Pt, p: Pt, q: Pt): number;
}
const core = () => cores["shepard"].ShepardCore as unknown as Api;
const SLIDERS: readonly SliderKey[] = ["alpha", "beta", "width", "length", "legs"];
const r = (v: number, n = 3) => Math.round(v * 10 ** n) / 10 ** n;
const pt = (p: Pt) => ({ x: r(p.x, 6), y: r(p.y, 6) });
function sliders(a: Json): Record<SliderKey, number> {
  const C = core(), out = {} as Record<SliderKey, number>;
  for (const k of SLIDERS) {
    const lim = C.LIMITS[k], v = num(a, k, C.DEFAULTS[k]);
    if (!Number.isFinite(v) || v < lim.min || v > lim.max) throw new Error(`${k} must be ${lim.min}..${lim.max}`);
    out[k] = Math.round(v);
  }
  return out;
}
function point(a: Json, k: string): Pt | null {
  const v = a[k];
  if (v == null) return null;
  if (typeof v !== "object" || Array.isArray(v)) throw new Error(`"${k}" must be a {x,y} point`);
  const p = v as Json; return { x: num(p, "x"), y: num(p, "y") };
}
function build(a: Json): Json {
  const s = sliders(a);
  const o: Json = { alpha: s.alpha, beta: s.beta, width: s.width, length: s.length, legs: s.legs };
  for (const k of ["A", "E"]) { const p = point(a, k); if (p) o[k] = p; }
  if (a.view != null && typeof a.view === "object" && !Array.isArray(a.view)) o.view = a.view;
  return core().start(o);
}
function analyze(state: Json) {
  const C = core(), g = C.compute(state);
  const theta = 90 - Number(state.alpha) - Number(state.beta);
  const sides = (a: Pt, b: Pt, c: Pt, d: Pt) => [C.dist(a, b), C.dist(b, c), C.dist(c, d), C.dist(d, a)].map((v) => r(v));
  const sd = { ABCD: sides(g.A, g.B, g.C, g.D), EFGH: sides(g.E, g.F, g.G, g.H) };
  const dg = { ABCD: [r(C.dist(g.A, g.C)), r(C.dist(g.B, g.D))], EFGH: [r(C.dist(g.E, g.G)), r(C.dist(g.F, g.H))] };
  const congruent = [...sd.ABCD, ...dg.ABCD].every((v, i) => Math.abs(v - [...sd.EFGH, ...dg.EFGH][i]) < 1e-3);
  const finite = Number.isFinite(g.O.x) && Number.isFinite(g.O.y);
  const rad = theta * Math.PI / 180;
  const map: [Pt, Pt][] = [[g.A, g.E], [g.B, g.F], [g.C, g.G], [g.D, g.H]];
  const rotationMaps = finite && map.every(([p, q]) => C.dist(C.rotate(g.O, p, rad, 1), q) < 1e-3);
  return { sliders: { alpha: Number(state.alpha), beta: Number(state.beta), width: Number(state.width), length: Number(state.length), legs: Number(state.legs) },
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H) },
    O: finite ? pt(g.O) : null, theta: r(theta), turnAboutO: finite ? r(C.turn(g.O, g.A, g.E)) : null,
    longSide: r(g.longSide), shortSide: r(g.shortSide), includedAngle: r(C.angle(g.A, g.B, g.D)),
    sideLengths: sd, diagonals: dg, congruent, rotationMaps,
  };
}
export function actions(): GameActions {
  return {
    picture: {
      describe: "For slider values (alpha/beta 0..40 degrees, width 40..100, length 30..100, legs 0..70) compute all eight corners A-H, the rotation centre O, the turn angle theta = 90 - alpha - beta, the two side lengths and the included angle. Optional A, E and view set the draggable corners and board.",
      args: '{ "alpha": 3, "beta": 20, "width": 50, "length": 75, "legs": 0 }',
      run: (a) => { const x = analyze(build(a)); return { sliders: x.sliders, corners: x.corners, O: x.O, theta: x.theta, longSide: x.longSide, shortSide: x.shortSide, sideLengths: x.sideLengths, includedAngle: x.includedAngle, note: `Both shapes have sides ${x.longSide} and ${x.shortSide} and included angle ${x.includedAngle}°; a turn of ${x.theta}° about O carries ABCD onto EFGH.` }; },
    },
    congruence: {
      describe: "Verify the illusion: compare the four side lengths and both diagonals of ABCD with those of EFGH and report whether the two parallelograms are congruent (exactly the same shape), with every length listed.",
      args: '{ "alpha": 3, "beta": 20, "width": 50, "length": 75 }',
      run: (a) => { const x = analyze(build(a)); return { sliders: x.sliders, sideLengths: x.sideLengths, diagonals: x.diagonals, congruent: x.congruent, note: x.congruent ? "ABCD and EFGH have identical side lengths and diagonals, so they are congruent." : "The side lengths or diagonals differ, so the shapes are not congruent." }; },
    },
    rotation: {
      describe: "Report the single rotation carrying one shape onto the other: the angle theta = 90 - alpha - beta, the centre O where the perpendicular bisectors of AE and DH cross, and whether turning each corner of ABCD by theta about O lands exactly on E, F, G, H.",
      args: '{ "alpha": 3, "beta": 20, "width": 50, "length": 75 }',
      run: (a) => { const x = analyze(build(a)); return { sliders: x.sliders, theta: x.theta, O: x.O, turnAboutO: x.turnAboutO, rotationMaps: x.rotationMaps, note: `Theta = 90 - alpha - beta = ${x.theta}°; O lies on both perpendicular bisectors and this turn maps every corner of ABCD onto its partner in EFGH.` }; },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shepard state version ${stateVersion}`);
  const x = analyze(build(state));
  return {
    stateVersion,
    note: `Both parallelograms are congruent, with sides ${x.longSide} and ${x.shortSide}. A turn of ${x.theta}° about O ${x.O ? `at (${x.O.x}, ${x.O.y})` : "(out of reach)"} carries ABCD onto EFGH; theta = 90 - alpha - beta and O is the crossing of the perpendicular bisectors of AE and DH.${state.explored === true ? " The picture has been explored." : " Not yet explored."}`,
    sliders: x.sliders, A: x.corners.A, E: x.corners.E, hint: state.hint === true, paint: state.paint === true, legs: x.sliders.legs, explored: state.explored === true,
    theta: x.theta, O: x.O, longSide: x.longSide, shortSide: x.shortSide, congruent: x.congruent, rotationMaps: x.rotationMaps,
  };
}

/*
 * run_game_logic actions and saved-position reader for Simpson (Simson line).
 * Real core: simpson/simpson-core.js -> src/generated/cores/ at build time;
 * all geometry comes from SimpsonCore.compute / angleAt / lineError, never
 * re-derived here. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";
type Pt = { x: number; y: number };
type Quad = { A: Pt; B: Pt; C: Pt; P: Pt };
type Circle = { x: number; y: number; r: number };
type Computed = { feet: Pt[]; circle: Circle; onCircle: boolean; simson: Pt[] | null; area: number };
type Core = { ON_CIRCLE: number; start(o?: Json): Quad; compute(s: Quad): Computed;
  lineError(s: Quad): number; angleAt(v: Pt, p: Pt, q: Pt): number; dist(p: Pt, q: Pt): number };
const core = (): Core => (cores as unknown as Record<string, { SimpsonCore: Core }>)["simpson"].SimpsonCore;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const deg = (x: number): number => r6(x * 180 / Math.PI);
const mod180 = (x: number, y: number): number => r6(Math.min(Math.abs(x - y), Math.abs(x + y - Math.PI)) * 180 / Math.PI);
function asPoint(v: unknown, l: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) { x = Number(v[0]); y = Number(v[1]); }
  else if (isPlain(v)) { x = Number(v.x); y = Number(v.y); }
  else throw new Error(`${l} must be [x,y] or {x,y}`);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${l} needs finite x,y`);
  return { x, y };
}
/** Four points: the opening picture unless A, B, C or P is supplied. */
function readState(C: Core, a: Json): Quad {
  if (!isPlain(a)) throw new Error("arguments must be an object of points");
  const o = C.start(), f = (k: keyof Quad): Pt => a[k] == null ? { ...o[k] } : asPoint(a[k], `argument "${k}"`);
  return { A: f("A"), B: f("B"), C: f("C"), P: f("P") };
}
export function actions(): GameActions {
  return {
    pedal_feet: {
      describe: "Drop perpendiculars from P onto the three side lines of triangle ABC and report the feet A', B', C'. They are collinear (the Simson line) exactly when P is on the circumcircle; off it they make a pedal triangle. doubleArea and lineError (area / circumradius) vanish when the feet line up. onCircleBand is the applet's one-unit drawing test, which can be true before the feet are truly collinear. Give A,B,C,P as [x,y] or {x,y}; defaults are the opening picture.",
      args: '{"P":[283,125]}',
      run: (args) => {
        const C = core(), s = readState(C, args), d = C.compute(s), le = C.lineError(s);
        return { triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, P: pt(s.P),
          feet: { A_prime: pt(d.feet[0]), B_prime: pt(d.feet[1]), C_prime: pt(d.feet[2]) },
          doubleArea: r6(d.area), lineError: r6(le), collinear: Math.abs(le) < 1e-9,
          onCircleBand: d.onCircle, simsonLine: d.simson ? [pt(d.simson[0]), pt(d.simson[1])] : null,
          note: "Wallace (1797): the pedal feet are collinear exactly when P is on the circumcircle. The applet draws its extended line from A' and B' when |Dist(P,O)-r| < 1, a one-unit band, so the line can appear while the feet still make a thin triangle." };
      },
    },
    circumcircle: {
      describe: "Report the circumcircle of ABC (centre O = (x,y), radius r from the core's perpendicular bisectors and mean radius) and whether P is on it. signedDistanceFromRim = Dist(P,O)-r; withinOneUnitBand is the applet's |...| < 1 test, exactlyOnCircle the tight geometric one. Give A,B,C,P as [x,y] or {x,y}.",
      args: '{"P":[220,125]}',
      run: (args) => {
        const C = core(), s = readState(C, args), d = C.compute(s), off = C.dist(s.P, d.circle) - d.circle.r;
        return { center: { x: r6(d.circle.x), y: r6(d.circle.y) }, radius: r6(d.circle.r), P: pt(s.P),
          signedDistanceFromRim: r6(off), withinOneUnitBand: d.onCircle, exactlyOnCircle: Math.abs(off) < 1e-6,
          bandWidth: C.ON_CIRCLE,
          note: "The applet lights the circle inside a band one unit wide around it; the Simson line needs P exactly on the circle, where the signed distance from the rim is 0." };
      },
    },
    angle_chain: {
      describe: "Measure the page's angle chain with the core's angleAt: B = angle ABC, angle APC, angle A'PC' and A'PC = APC' = A'B'C = AB'C', in degrees. Directed angles mod 180 mean each pair is equal OR supplementary, so mod180 gives min(|a-b|, |a+b-180|); ordinaryEqualities show the page's plain equalities that fail. Put P on the circumcircle for the chain to hold.",
      args: '{"P":[283,125]}',
      run: (args) => {
        const C = core(), s = readState(C, args), [Ap, Bp, Cp] = C.compute(s).feet;
        const { A, B, C: Cc, P } = s;
        const abc = C.angleAt(B, A, Cc), apc = C.angleAt(P, A, Cc), aPcP = C.angleAt(P, Ap, Cp);
        const aPc = C.angleAt(P, Ap, Cc), apCp = C.angleAt(P, A, Cp);
        const aBpC = C.angleAt(Bp, Ap, Cc), abpCp = C.angleAt(Bp, A, Cp);
        const chainMax = Math.max(mod180(aPc, apCp), mod180(aPc, aBpC), mod180(apCp, abpCp), mod180(aBpC, abpCp));
        return { angles: { B: deg(abc), APC: deg(apc), A_prime_P_C_prime: deg(aPcP), A_prime_P_C: deg(aPc),
            A_P_C_prime: deg(apCp), A_prime_B_prime_C: deg(aBpC), A_B_prime_C_prime: deg(abpCp) },
          mod180: { APC_vs_B: mod180(apc, abc), APC_vs_A_prime_P_C_prime: mod180(apc, aPcP), chainMax },
          holdsModulo180: chainMax < 1e-4 && mod180(apc, abc) < 1e-4,
          ordinaryEqualities: { APC_equals_B: Math.abs(apc - abc) < 1e-6,
            A_prime_B_prime_C_equals_A_B_prime_C_prime: Math.abs(aBpC - abpCp) < 1e-6 },
          note: "The page's proof uses directed angles mod 180 degrees. As ordinary angles angle APC = angle B holds on one arc only (supplements on the other) and angle A'B'C = angle AB'C' fails for many P: those two are supplements, not equals." };
      },
    },
  };
}
/** Echo the saved switches and re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Simpson state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Simpson position must be an object");
  const C = core();
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const s: Quad = { A: asPoint(state.A, "saved A"), B: asPoint(state.B, "saved B"),
    C: asPoint(state.C, "saved C"), P: asPoint(state.P, "saved P") };
  if (typeof state.moves !== "number" || !Number.isFinite(state.moves) || state.moves < 0) throw new Error("saved moves must be a non-negative number");
  if (!isPlain(state.circle)) throw new Error("saved circle must be an object");
  const feet = state.feet;
  if (!Array.isArray(feet) || feet.length !== 3) throw new Error("saved feet must be three points");
  feet.forEach((f, i) => asPoint(f, `saved feet[${i}]`));
  const showNames = flag("showNames"), showPerps = flag("showPerps"), showPedal = flag("showPedal"),
    explored = flag("explored"), onCircle = flag("onCircle");
  const d = C.compute(s), le = C.lineError(s), collinear = Math.abs(le) < 1e-9;
  const where = onCircle ? "P is on the circle, so the three feet lie on the Simson line." :
    "P is off the circle, so the three feet make a pedal triangle; drag P onto the circle to flatten it into the Simson line.";
  return { stateVersion, onCircle, showNames, showPerps, showPedal, explored, moves: state.moves,
    feet: { A_prime: pt(d.feet[0]), B_prime: pt(d.feet[1]), C_prime: pt(d.feet[2]) },
    collinear, lineError: r6(le), onCircleBand: d.onCircle,
    note: "Track.state saved the four handles, three switches, counters and the picture's circle, feet and Simson line; the core rebuilds the feet from A,B,C,P. " + where + " The applet's one-unit band can light the circle and draw its line before the feet are truly collinear; collinear is the exact test." };
}

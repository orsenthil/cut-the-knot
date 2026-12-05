/*
 * Tutor actions and saved-position reader for Shutrick Simson. The real core
 * is shutrick-simson-core.js (ShutrickSimsonCore), copied into generated/cores/
 * at build time: feet of P, Q give two Simson lines crossing at M at an angle
 * equal to an inscribed ∠PvQ mod 180°; M, S, V, T are concyclic. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";
type Pt = { x: number; y: number };
type Circ = { x: number; y: number; r: number };
type St = { A: Pt; B: Pt; C: Pt; P: Pt; Q: Pt; circle: Circ; showNames: boolean; showPerps: boolean; showHint: boolean; moves: number; explored: boolean };
type Claims = { simsonAngle: number; inscribed: number[]; simsonVsVertices: number; perpendicular: number; antipodal: boolean; cyclic: number };
type Geom = { M: Pt; S: Pt; T: Pt; V: string; Vpt: Pt; hintCircle: Circ | null };
type Core = { CENTER: Pt; RADIUS: number;
  start(o?: Json): St; compute(s: St): Geom; claims(s: St): Claims | null;
  describe(s: St): string; result(s: St): string | null; isAntipodal(s: St, t?: number): boolean;
  angleAt(v: Pt, p: Pt, q: Pt): number; pointOnCircle(c: Circ, a: number): Pt;
  projectOnCircle(p: Pt, c: Circ): Pt; dist(p: Pt, q: Pt): number; finite(p: unknown): boolean };
const core = (): Core => (cores as unknown as Record<string, { ShutrickSimsonCore: Core }>)["shutrick-simson"].ShutrickSimsonCore;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPt = (v: unknown): v is Pt => isPlain(v) && isNum(v.x) && isNum(v.y);
const isCirc = (v: unknown): v is Circ => isPlain(v) && isNum(v.x) && isNum(v.y) && isNum(v.r) && v.r > 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const rpt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const rcirc = (c: Circ): Circ => ({ x: r6(c.x), y: r6(c.y), r: r6(c.r) });
const toDeg = (a: number): number => r6((a * 180) / Math.PI);
/** p/q: degrees round the circle, or {x,y} dropped onto it; omit for the opening figure. */
function figure(C: Core, args: Json): St {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  let base: Circ = { x: C.CENTER.x, y: C.CENTER.y, r: C.RADIUS };
  const ac = args.circle;
  if (ac !== undefined) { if (!isCirc(ac)) throw new Error('"circle" must be { x, y, r > 0 }'); base = { x: ac.x, y: ac.y, r: ac.r }; }
  const place = (v: unknown, n: string): Pt | undefined => {
    if (v == null) return undefined;
    if (isNum(v)) return C.pointOnCircle(base, (v * Math.PI) / 180);
    if (isPt(v)) return C.projectOnCircle({ x: v.x, y: v.y }, base);
    throw new Error(`"${n}" must be degrees or { x, y }`);
  };
  const P = place(args.p, "p"), Q = place(args.q, "q");
  return C.start({ circle: base, ...(P ? { P } : {}), ...(Q ? { Q } : {}) });
}
export function actions(): GameActions {
  return {
    measure: {
      describe: "Angle where the two Simson lines cross. Give p/q as degrees round the circumcircle (or {x,y} on it); omit for the opening figure. It equals an inscribed ∠PvQ modulo 180° (its supplement when obtuse); antipodal P/Q give perpendicular lines.",
      args: '{ "p": 40, "q": 130 }',
      run: (args) => {
        const C = core(), s = figure(C, args), c = C.claims(s);
        if (!c) return { p: rpt(s.P), q: rpt(s.Q), note: "No crossing M here; move P and Q apart." };
        return { p: rpt(s.P), q: rpt(s.Q), simsonAngleDeg: toDeg(c.simsonAngle), inscribedAnglesDeg: c.inscribed.map(toDeg), angleModulo180ResidualDeg: toDeg(c.simsonVsVertices), perpendicularResidualDeg: toDeg(c.perpendicular), antipodalPQ: c.antipodal,
          note: `sP, sQ cross at ${toDeg(c.simsonAngle)}° at M, matching ∠PvQ (v = A, B or C) up to a straight angle (residual ${toDeg(c.simsonVsVertices)}°). ${c.antipodal ? "P, Q are opposite, so the lines are perpendicular (Thales)." : ""}` };
      },
    },
    concyclic: {
      describe: "Verify Shutrick's theorem: M (crossing of sP, sQ), S, T and V lie on one circle. The core tests equal directed angles subtended by chord MV at S and T (mod 180°): residual ~0 means concyclic. Also returns the four points and the hint circle through V, T, S.",
      args: '{ "p": 40, "q": 130 }',
      run: (args) => {
        const C = core(), s = figure(C, args), d = C.compute(s), c = C.claims(s);
        const base = { p: rpt(s.P), q: rpt(s.Q), vertexV: d.V, M: C.finite(d.M) ? rpt(d.M) : null, S: C.finite(d.S) ? rpt(d.S) : null, T: C.finite(d.T) ? rpt(d.T) : null, V: C.finite(d.Vpt) ? rpt(d.Vpt) : null, hintCircle: d.hintCircle ? rcirc(d.hintCircle) : null };
        if (!c) return { ...base, note: "No clean crossing here, so the cyclicity test does not apply." };
        return { ...base, cyclicAngleResidualDeg: toDeg(c.cyclic), concyclic: c.cyclic < 1e-6,
          note: c.cyclic < 1e-6 ? `Residual ${toDeg(c.cyclic)}° ~ 0: chord MV subtends equal (mod 180°) angles at S and T, so M, S, V, T are concyclic; the hint circle through V, T, S also carries M.` : `Residual ${toDeg(c.cyclic)}° is not ~0; this drawing is degenerate.` };
      },
    },
    describe: {
      describe: "Describe the figure for a given p/q: the page's status line, the angle at M, the inscribed ∠PAQ, which vertex V the arcs pick, and whether P/Q are antipodal.",
      args: '{ "p": 40, "q": 130 }',
      run: (args) => {
        const C = core(), s = figure(C, args), d = C.compute(s), c = C.claims(s);
        return { p: rpt(s.P), q: rpt(s.Q), A: rpt(s.A), B: rpt(s.B), C: rpt(s.C), vertexV: d.V, simsonAngleDeg: c ? toDeg(c.simsonAngle) : null,
          inscribedAnglePAQDeg: toDeg(C.angleAt(s.A, s.P, s.Q)), antipodalPQ: C.isAntipodal(s), status: C.describe(s),
          note: "Each of P, Q drops three perpendicular feet on the sides; the three feet of each lie on one straight Simson line. The lines cross at M and, by Shutrick's theorem, M, S, V, T lie on one circle." };
      },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shutrick Simson state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core(), circ = state.circle;
  if (!isCirc(circ)) throw new Error("saved circle must be { x, y, r } with finite numbers and r > 0");
  const { showNames, showPerps, showHint, explored } = state;
  if (typeof showNames !== "boolean" || typeof showPerps !== "boolean" || typeof showHint !== "boolean" || typeof explored !== "boolean") throw new Error("saved showNames, showPerps, showHint and explored must be true or false");
  const moves = state.moves;
  if (!isNum(moves) || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (explored !== (moves > 0)) throw new Error("saved explored does not agree with saved moves");
  const pt = (k: string): Pt => {
    const v = state[k];
    if (!isPt(v)) throw new Error(`saved ${k} must be { x, y } with finite numbers`);
    if (Math.abs(C.dist(v, circ) - circ.r) > 1e-3) throw new Error(`saved ${k} is not on the saved circle`);
    return v;
  };
  const st: St = { A: pt("A"), B: pt("B"), C: pt("C"), P: pt("P"), Q: pt("Q"), circle: circ, showNames, showPerps, showHint, moves, explored };
  const d = C.compute(st), c = C.claims(st);
  const angle = c ? `The two Simson lines cross at ${toDeg(c.simsonAngle)}° at M, matching ∠PvQ modulo 180° (residual ${toDeg(c.simsonVsVertices)}°).` : "The two Simson lines have no clean crossing here.";
  return {
    stateVersion: 1,
    note: `Demo: nothing to win or lose; it counts as played once a point is dragged (${moves} move(s)). ${angle}${c && c.cyclic < 1e-6 ? " M, S, V, T lie on one circle (Shutrick's theorem)." : ""}`,
    showNames, showPerps, showHint, moves, explored, circle: rcirc(circ),
    points: { A: rpt(st.A), B: rpt(st.B), C: rpt(st.C), P: rpt(st.P), Q: rpt(st.Q) },
    vertexV: d.V, simsonAngleDeg: c ? toDeg(c.simsonAngle) : null,
    inscribedAnglePAQDeg: toDeg(C.angleAt(st.A, st.P, st.Q)), cyclicAngleResidualDeg: c ? toDeg(c.cyclic) : null,
    antipodalPQ: C.isAntipodal(st), result: C.result(st), status: C.describe(st),
  };
}

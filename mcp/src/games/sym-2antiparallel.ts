/*
 * run_game_logic actions and saved-position reader for Symmedian and 2
 * Antiparallels. Real core: sym-2antiparallel/sym-2antiparallel-core.js ->
 * src/generated/cores/ at build time; the symmedian foot, the antiparallels
 * and every length come from Sym2antiparallelCore. This file validates,
 * reports and compares. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; t: number; names: boolean; hint: boolean };
type Meas =
  | { degenerate: true }
  | {
      degenerate: false; S: Pt; T: Pt; U: Pt; V: Pt; R: Pt; M: Pt; L: Pt; N: Pt;
      len: Record<"MR" | "LN" | "UV" | "TR" | "TN" | "TL" | "TV" | "TM" | "TU", number>;
      equalMRLN: boolean; allEqual: boolean;
    };
type Core = {
  WIDTH: number; HEIGHT: number; T_START: number;
  start(): State; symmedianFoot(c: Pt, a: Pt, b: Pt): Pt; tPoint(s: State): Pt;
  measurements(s: State): Meas; symmedianPoint(s: State): Pt | null;
  tOfSymmedianPoint(s: State): number | null; distance(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { Sym2antiparallelCore: Core }>)["sym-2antiparallel"].Sym2antiparallelCore;

const EDGE = 4; // the page keeps every corner at least this far inside the board
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const p6 = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const f1 = (v: number): string => v.toFixed(1);

/** A point the page can hold: finite numbers on the board. */
function point(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number") throw new Error(`${label} must be {x, y} with numbers`);
  const { x, y } = v;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < EDGE || x > C.WIDTH - EDGE || y < EDGE || y > C.HEIGHT - EDGE) {
    throw new Error(`${label} must lie on the board: x from ${EDGE} to ${C.WIDTH - EDGE}, y from ${EDGE} to ${C.HEIGHT - EDGE}`);
  }
  return { x, y };
}
const fraction = (v: unknown, label: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < -10 || v > 10) throw new Error(`${label} must be a number from -10 to 10`);
  return v;
};

/** A triangle from action arguments: the page's opening one, with any of A, B, C ({x,y}) and t replaced. */
function triangle(C: Core, a: Json): State {
  const s = C.start();
  for (const k of ["A", "B", "C"] as const) if (a[k] != null) s[k] = point(C, a[k], `argument "${k}"`);
  if (a.t != null) s.t = fraction(Number(a.t), 'argument "t"');
  return s;
}

function report(C: Core, s: State) {
  const m = C.measurements(s);
  const corners = { A: p6(s.A), B: p6(s.B), C: p6(s.C) };
  if (m.degenerate) {
    return { corners, t: r6(s.t), degenerate: true,
      says: "A, B and C are in one line: pull a corner away to make a triangle again." };
  }
  const { A, B, C: Cc } = s, l = m.len;
  const ca2 = C.distance(Cc, A) ** 2, cb2 = C.distance(Cc, B) ** 2;
  const asOverSb = C.distance(A, m.S) / C.distance(m.S, B);
  const K = C.symmedianPoint(s), tK = C.tOfSymmedianPoint(s);
  const says = m.allEqual
    ? `T is the symmedian point: all three antiparallels are ${f1(l.MR)} long.`
    : s.hint
      ? `MR = ${f1(l.MR)} and LN = ${f1(l.LN)}: equal. TR = ${f1(l.TR)} = TN = ${f1(l.TN)}. The third antiparallel, UV, is ${f1(l.UV)} long and T is its midpoint.`
      : `MR = ${f1(l.MR)} and LN = ${f1(l.LN)}: equal. TR = ${f1(l.TR)} = TN = ${f1(l.TN)}, and TM = ${f1(l.TM)} = TL = ${f1(l.TL)}.`;
  return {
    corners, t: r6(s.t), degenerate: false,
    symmedianFootS: p6(m.S), T: p6(m.T),
    ratioASOverSB: r6(asOverSb), ratioCA2OverCB2: r6(ca2 / cb2),
    antiparallelPoints: { U: p6(m.U), V: p6(m.V), R: p6(m.R), M: p6(m.M), L: p6(m.L), N: p6(m.N) },
    lengths: Object.fromEntries(Object.entries(l).map(([k, v]) => [k, r6(v)])),
    MRequalsLN: m.equalMRLN, allThreeEqual: m.allEqual,
    symmedianPointK: K ? p6(K) : null, tAtK: tK === null ? null : r6(tK),
    says,
  };
}

const TRIANGLE = "A, B and C are {x,y} on the 400 by 300 board (x 4..396, y 4..296); t (-10..10) places T = C + t(S - C) on the symmedian CS. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    triangle: {
      describe: "Build triangle ABC, the symmedian from C meeting AB in S, the point T on it and the three antiparallels through T; report their end points and the lengths MR, LN, UV, TR, TN, TL, TV, TM, TU, with AS:SB beside CA^2:CB^2. " + TRIANGLE,
      args: '{"A":{"x":102,"y":220},"B":{"x":300,"y":230},"C":{"x":250,"y":63.397},"t":0.4}',
      run: (args) => report(core(), triangle(core(), args)),
    },
    at_symmedian_point: {
      describe: "Slide T to the symmedian point K (where the symmedians from C and A cross) and report the three antiparallel lengths there, which are then all equal. " + TRIANGLE.replace(/ t \(-10..10\)[^.]*\./, ""),
      args: '{"A":{"x":102,"y":220},"B":{"x":300,"y":230},"C":{"x":250,"y":63.397}}',
      run: (args) => {
        const C = core(), s = triangle(C, { ...args, t: undefined }), tK = C.tOfSymmedianPoint(s);
        if (tK === null) return { ...report(C, s), note: "The symmedians do not cross: the triangle is degenerate." };
        return { ...report(C, { ...s, t: tK }),
          note: "At K each antiparallel through T has the same length. Move T off K with the triangle action and compare." };
      },
    },
    sweep_t: {
      describe: "Move T along the symmedian from C to S in ten steps and report, at each step, the three antiparallel lengths MR, LN and UV and whether MR = LN. " + TRIANGLE.replace(/ t \(-10..10\)[^.]*\./, ""),
      args: '{"A":{"x":102,"y":220},"B":{"x":300,"y":230},"C":{"x":250,"y":63.397}}',
      run: (args) => {
        const C = core(), s = triangle(C, { ...args, t: undefined });
        const steps = [];
        for (let i = 1; i <= 10; i++) {
          const m = C.measurements({ ...s, t: i / 10 });
          if (m.degenerate) return { degenerate: true, says: "A, B and C are in one line." };
          steps.push({ t: i / 10, MR: r6(m.len.MR), LN: r6(m.len.LN), UV: r6(m.len.UV), MRequalsLN: m.equalMRLN, allThreeEqual: m.allEqual });
        }
        return { steps, everyMRequalsLN: steps.every((e) => e.MRequalsLN) };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Symmedian and 2 Antiparallels state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Symmedian and 2 Antiparallels position must be an object");
  const C = core(), s = C.start();
  for (const k of ["A", "B", "C"] as const) s[k] = point(C, state[k], `saved ${k}`);
  s.t = fraction(state.t, "saved t");
  for (const k of ["names", "hint"] as const) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    s[k] = state[k] as boolean;
  }
  const m = C.measurements(s);
  if (m.degenerate) {
    if (state.T !== null) throw new Error("saved T must be null when A, B and C are in one line");
  } else {
    const T = state.T;
    if (!isPlain(T) || typeof T.x !== "number" || typeof T.y !== "number" || !Number.isFinite(T.x) || !Number.isFinite(T.y)) {
      throw new Error("saved T must be {x, y} with numbers");
    }
    if (Math.abs(T.x - m.T.x) > 1e-6 || Math.abs(T.y - m.T.y) > 1e-6) throw new Error("saved T does not match the saved t on the symmedian");
  }
  const opening = C.start();
  const openingPicture = (["A", "B", "C"] as const).every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) && s.t === opening.t;
  return {
    stateVersion, kind: "demo", openingPicture, namesShown: s.names, hintShown: s.hint,
    ...report(C, s),
    note: "A picture to explore, with no win or loss. The page keeps T on the symmedian from C and, as a corner moves, keeps the fraction t.",
  };
}

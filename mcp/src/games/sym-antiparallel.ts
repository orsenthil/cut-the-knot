/*
 * run_game_logic actions and saved-position reader for Symmedian and
 * Antiparallel. Real core: sym-antiparallel/sym-antiparallel-core.js ->
 * src/generated/cores/ at build time; the symmedian foot, the circumcentre
 * and the antiparallel through T all come from SymAntiparallelCore. This file
 * validates, reports and measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C";
type S = { A: Pt; B: Pt; C: Pt; t: number; names: boolean; moves: number; explored: boolean };
type Computed = {
  O: Pt | null; S: Pt; M: Pt; T: Pt; U: Pt | null; V: Pt | null; degenerate: boolean; sOnA?: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; CORNERS: Corner[];
  start(): S; compute(s: S): Computed;
  withPoint(s: S, name: Corner, p: Pt): S; withT(s: S, p: Pt): S;
  angleAt(V: Pt, P: Pt, Q: Pt): number; sq(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SymAntiparallelCore: Core }>)["sym-antiparallel"].SymAntiparallelCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt) => ({ x: r6(p.x), y: r6(p.y) });
const dist = (C: Core, p: Pt, q: Pt): number => Math.sqrt(C.sq(p, q));

/** A point the page can put a corner at: both coordinates on the canvas, inside the margin. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be {x,y}`);
  const { x, y } = v;
  const xHi = C.WIDTH - C.EDGE, yHi = C.HEIGHT - C.EDGE;
  if (typeof x !== "number" || !Number.isFinite(x) || x < C.EDGE || x > xHi ||
      typeof y !== "number" || !Number.isFinite(y) || y < C.EDGE || y > yHi) {
    throw new Error(`${label} must have x from ${C.EDGE} to ${xHi} and y from ${C.EDGE} to ${yHi}`);
  }
  return { x, y };
}

/** A picture from action arguments: the opening one, with any of A, B, C ({x,y}) and t replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start();
  for (const k of C.CORNERS) if (a[k] != null) s[k] = onBoard(C, a[k], `argument "${k}"`);
  s.t = num(a, "t", s.t);
  if (Math.abs(s.t) > 1000) throw new Error('argument "t" must be within 1000 of zero');
  return s;
}

function measure(C: Core, s: S) {
  const m = C.compute(s);
  const { A, B, C: P } = s;
  const live = !m.degenerate && m.U !== null && m.V !== null;
  const ca2 = C.sq(P, A), cb2 = C.sq(P, B);
  const base = {
    corners: { A: pt(A), B: pt(B), C: pt(P) }, t: r6(s.t),
    circumcentre: m.O ? pt(m.O) : null,
    symmedianFootS: pt(m.S), medianFootM: pt(m.M), pointT: pt(m.T),
    SDividesABAs: { AS: r6(dist(C, A, m.S)), SB: r6(dist(C, m.S, B)),
      ratioAStoSB: r6(dist(C, A, m.S) / dist(C, m.S, B)), ratioCA2toCB2: r6(ca2 / cb2) },
    angleACS: r6(C.angleAt(P, A, m.S)), angleMCB: r6(C.angleAt(P, m.M, B)),
  };
  if (!live) return { ...base, degenerate: true, note: "A, B and C are in a line (or the antiparallel is parallel to a side), so there is no circle, no antiparallel and no U and V." };
  const U = m.U as Pt, V = m.V as Pt;
  const ut = dist(C, U, m.T), tv = dist(C, m.T, V);
  return {
    ...base, degenerate: false, pointU: pt(U), pointV: pt(V),
    UT: r6(ut), TV: r6(tv), differenceUTminusTV: r6(ut - tv), TisMidpointOfUV: Math.abs(ut - tv) < 1e-6 * Math.max(1, ut + tv),
    UVisParallelToTangentAtC: Math.abs((U.x - V.x) * (P.x - (m.O as Pt).x) + (U.y - V.y) * (P.y - (m.O as Pt).y)) <
      1e-6 * Math.max(1, dist(C, U, V) * dist(C, P, m.O as Pt)),
    SBetweenAandM: m.sOnA === true,
  };
}

const POINTS = "A, B, C are {x,y} on the 400 x 300 canvas (x from 10 to 390, y from 10 to 290); t is how far T sits along C to S (0 at C, 1 at S, 0.4 as the page opens). Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the triangle ABC, the symmedian from C and the antiparallel through T with the core, and report S, M, T, U, V, the lengths UT and TV, and the angles ACS and MCB. " + POINTS,
      args: '{"A":{"x":103,"y":220},"B":{"x":300,"y":230},"C":{"x":250,"y":63.4},"t":0.4}',
      run: (args) => measure(core(), picture(core(), args)),
    },
    slide_t: {
      describe: "Slide T along the symmedian: for each fraction t in the list, report UT and TV and whether T is the midpoint of UV. " + POINTS + " ts is a list of 1 to 20 fractions.",
      args: '{"ts":[0.1,0.4,0.9,1.5]}',
      run: (args) => {
        const C = core(), base = picture(C, args), ts = args.ts;
        if (!Array.isArray(ts) || ts.length < 1 || ts.length > 20) throw new Error('argument "ts" must be a list of 1 to 20 numbers');
        const rows = ts.map((v, i) => {
          if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1000) throw new Error(`ts[${i}] must be a number within 1000 of zero`);
          const m = measure(C, { ...base, t: v });
          return "UT" in m ? { t: v, UT: m.UT, TV: m.TV, TisMidpointOfUV: m.TisMidpointOfUV } : { t: v, degenerate: true };
        });
        return { rows, allMidpoints: rows.every((r) => "TisMidpointOfUV" in r && r.TisMidpointOfUV === true),
          note: "T slides along line CS, and UV is always drawn parallel to the tangent at C; the midpoint fact does not depend on where along the symmedian T is." };
      },
    },
    drag_corner: {
      describe: "Move one corner (handle A, B or C) to a point with the core's own move rule (kept inside the canvas; T keeps its fraction t), and report the picture before and after. " + POINTS,
      args: '{"handle":"A","to":{"x":60,"y":250}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (h !== "A" && h !== "B" && h !== "C") throw new Error('argument "handle" must be "A", "B" or "C"');
        const to = args.to;
        if (!isPlain(to) || typeof to.x !== "number" || typeof to.y !== "number" || !Number.isFinite(to.x) || !Number.isFinite(to.y) ||
            Math.abs(to.x) > 1e6 || Math.abs(to.y) > 1e6) throw new Error('argument "to" must be {x,y} with finite numbers');
        const moved = C.withPoint(s, h, { x: to.x, y: to.y });
        return { handle: h, requested: { x: to.x, y: to.y }, placedAt: pt(moved[h]), before: measure(C, s), after: measure(C, moved) };
      },
    },
    drag_t: {
      describe: "Drag T toward a point with the core's own rule: T slides to the nearest spot on line CS that stays on the canvas. Reports the new fraction t and the lengths UT and TV. " + POINTS,
      args: '{"to":{"x":200,"y":150}}',
      run: (args) => {
        const C = core(), s = picture(C, args), to = args.to;
        if (!isPlain(to) || typeof to.x !== "number" || typeof to.y !== "number" || !Number.isFinite(to.x) || !Number.isFinite(to.y) ||
            Math.abs(to.x) > 1e6 || Math.abs(to.y) > 1e6) throw new Error('argument "to" must be {x,y} with finite numbers');
        const moved = C.withT(s, { x: to.x, y: to.y });
        return { requested: { x: to.x, y: to.y }, newT: r6(moved.t), after: measure(C, moved) };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Symmedian and Antiparallel state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Symmedian and Antiparallel position must be an object");
  const C = core(), s = C.start();
  for (const k of C.CORNERS) s[k] = onBoard(C, state[k], `saved ${k}`);
  if (typeof state.t !== "number" || !Number.isFinite(state.t) || Math.abs(state.t) > 1000) throw new Error("saved t must be a number within 1000 of zero");
  s.t = state.t;
  if (typeof state.names !== "boolean") throw new Error("saved names must be a boolean");
  if (typeof state.explored !== "boolean") throw new Error("saved explored must be a boolean");
  if (typeof state.moves !== "number" || !Number.isInteger(state.moves) || state.moves < 0 || state.moves > Number.MAX_SAFE_INTEGER) {
    throw new Error("saved moves must be a whole number, 0 or more");
  }
  s.names = state.names; s.explored = state.explored; s.moves = state.moves;
  if (s.moves >= 3 && !s.explored) throw new Error("saved explored does not match the saved moves");
  const opening = C.start();
  const changed = C.CORNERS.some((k) => s[k].x !== opening[k].x || s[k].y !== opening[k].y) || s.t !== opening.t;
  if (changed && s.moves === 0) throw new Error("the picture has changed but no moves are saved");

  const m = C.compute(s), live = !m.degenerate && m.U !== null && m.V !== null;
  const same = (v: unknown, p: Pt | null, label: string): void => {
    if (p === null) { if (v !== null) throw new Error(`saved ${label} must be null`); return; }
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !(Math.abs(v.x - p.x) < 1e-6) || !(Math.abs(v.y - p.y) < 1e-6)) throw new Error(`saved ${label} does not match the corners`);
  };
  same(state.S, m.S, "S"); same(state.M, m.M, "M"); same(state.T, m.T, "T");
  same(state.U, live ? m.U : null, "U"); same(state.V, live ? m.V : null, "V");
  const len = (k: string, a: Pt | null, b: Pt | null): void => {
    const v = state[k];
    if (!live) { if (v !== null) throw new Error(`saved ${k} must be null`); return; }
    if (typeof v !== "number" || !(Math.abs(v - dist(C, a as Pt, b as Pt)) < 1e-6)) throw new Error(`saved ${k} does not match the corners`);
  };
  len("UT", m.U, m.T); len("TV", m.T, m.V);

  const r = measure(C, s);
  return {
    stateVersion, kind: "demo", explored: s.explored, moves: s.moves, namesShown: s.names,
    openingPicture: !changed && s.moves === 0,
    ...r,
    note: "A picture to explore, with no win or loss." +
      (live ? " T is the midpoint of the antiparallel UV: UT and TV are the two lengths to compare."
        : " The corners are in a line, so only S, M and T are defined."),
  };
}

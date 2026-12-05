/*
 * Actions and saved-position reader for Hinged Squares (applet SqFromSq, the
 * Finsler-Hadwiger theorem). Every corner and measurement comes from the
 * page's core, SqFromSqCore (copied into src/generated at build time). See
 * _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { O: P; A: P; P: P; explored: boolean };
type Corner = "O" | "A" | "B" | "C" | "P" | "Q" | "R";
type Figure = Record<Corner | "M" | "N" | "K" | "L", P>;
type Measure = { KM: number; KN: number; ML: number; LN: number; angle: number | null; area: number; AR: number; CP: number };
type Core = {
  BOUNDS: { minX: number; maxX: number; minY: number; maxY: number };
  FREE: string[]; CORNERS: Corner[];
  quarter(pivot: P, q: P, s: number): P;
  start(): S; figure(s: S): Figure; measure(s: S): Measure; fits(s: S): boolean;
  move(s: S, m: Json): S | null; describe(s: S): string;
};
const core = (): Core => (cores as unknown as Record<string, { SqFromSqCore: Core }>)["sq-from-sq"].SqFromSqCore;

const LIMIT = 100000;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const rp = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const gap = (p: P, q: P): number => Math.hypot(p.x - q.x, p.y - q.y);

function coordinate(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > LIMIT) {
    throw new Error(`${label} must be a number between -${LIMIT} and ${LIMIT}`);
  }
  return v;
}
function point(v: unknown, label: string): P {
  if (!isPlain(v)) throw new Error(`${label} must be {x, y}`);
  return { x: coordinate(v.x, `${label}.x`), y: coordinate(v.y, `${label}.y`) };
}
/** O, A and P: the page's opening picture for any that is left out. */
function readPoints(c: Core, args: Json): S {
  const o = c.start();
  const f = (k: "O" | "A" | "P"): P => (args[k] === undefined ? o[k] : point(args[k], k));
  return { O: f("O"), A: f("A"), P: f("P"), explored: false };
}
/** A picture the page can hold: whole numbers with all seven corners on the board. */
function onBoard(c: Core, s: S): S {
  for (const k of ["O", "A", "P"] as const) {
    if (!Number.isInteger(s[k].x) || !Number.isInteger(s[k].y)) throw new Error(`${k} must have whole-number coordinates`);
  }
  if (!c.fits(s)) throw new Error("a corner of the two squares would be off the board, which the page does not allow");
  return s;
}

function corners(c: Core, f: Figure) {
  return Object.fromEntries(c.CORNERS.map((n) => [n, rp(f[n])]));
}
const midpoints = (f: Figure) => ({ K: rp(f.K), M: rp(f.M), L: rp(f.L), N: rp(f.N) });

function measures(c: Core, s: S) {
  const m = c.measure(s);
  return {
    KM: r6(m.KM), KN: r6(m.KN), ML: r6(m.ML), LN: r6(m.LN),
    angleMKNDegrees: m.angle === null ? null : r6(m.angle),
    areaKMLN: r6(m.area), AR: r6(m.AR), CP: r6(m.CP),
  };
}

function special(s: S, f: Figure): string[] {
  const same = (p: P, q: P) => gap(p, q) < 1e-9;
  const out: string[] = [];
  if (same(f.A, f.O)) out.push("A is on O: square OABC is a single point");
  if (same(f.P, f.O)) out.push("P is on O: square OPQR is a single point");
  if (same(f.C, f.P)) out.push("P is on C: K, M, L and N are one point");
  if (same(s.A, s.P) && !same(f.A, f.O)) out.push("A is on P: the join AP has length zero, so K is there too");
  return out;
}

function picture(c: Core, s: S) {
  const f = c.figure(s);
  return {
    corners: corners(c, f), midpoints: midpoints(f), measures: measures(c, s),
    specialCases: special(s, f), fitsOnPageBoard: c.fits(s), description: c.describe(s),
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    figure: {
      describe: "Build both squares from O, A and P (the page's opening picture for any left out) and report all corners, the midpoints K, M, L, N and the measured sides, angle and area of KMLN, with AR and CP. The core always letters the two squares in opposite directions.",
      args: '{ "O": {"x":200,"y":125}, "A": {"x":100,"y":205}, "P": {"x":320,"y":165} }',
      run: (args) => picture(c, readPoints(c, args)),
    },
    quarter_turn: {
      describe: "Turn the plane a quarter turn about O and see where A and R land: on C and on P. So triangle AOR goes onto triangle COP, AR = CP and the two segments are at right angles; reports the landing errors and the dot product of AR and CP.",
      args: '{ "P": {"x":300,"y":60} }',
      run: (args) => {
        const s = readPoints(c, args), f = c.figure(s), m = c.measure(s);
        const a = c.quarter(f.O, f.A, 1), r = c.quarter(f.O, f.R, 1);
        const dot = (f.R.x - f.A.x) * (f.P.x - f.C.x) + (f.R.y - f.A.y) * (f.P.y - f.C.y);
        return {
          aTurnsTo: rp(a), C: rp(f.C), missA: r6(gap(a, f.C)),
          rTurnsTo: rp(r), P: rp(f.P), missR: r6(gap(r, f.P)),
          AR: r6(m.AR), CP: r6(m.CP), dotProductARCP: r6(dot),
          sideKM: r6(m.KM), halfOfCP: r6(m.CP / 2),
          note: "KM is half of CP (midpoint theorem in triangle ACP) and KN is half of AR (triangle APR), parallel to them, so KM and KN are equal and at right angles.",
        };
      },
    },
    vanishing_point: {
      describe: "For the given O and A, move P to C, the one place where KMLN shrinks to a point (its side is CP / 2), and report the picture there.",
      args: '{ "A": {"x":120,"y":200} }',
      run: (args) => {
        const s = readPoints(c, args), target = c.figure(s).C;
        const there: S = { ...s, P: target };
        return { putPAt: rp(target), ...picture(c, there) };
      },
    },
    drag: {
      describe: "Drag O, A or P as the page does: the target is rounded to whole numbers and stopped where a corner of either square would leave the board. Starts from the opening picture unless O, A or P is given.",
      args: '{ "name": "P", "x": 900, "y": 165 }',
      run: (args) => {
        const s = onBoard(c, readPoints(c, args));
        const name = args.name;
        if (typeof name !== "string" || !c.FREE.includes(name)) throw new Error('"name" must be "O", "A" or "P"');
        const x = coordinate(args.x, "x"), y = coordinate(args.y, "y");
        const next = c.move(s, { type: "drag", name, x, y });
        if (!next) throw new Error("the core refused that drag");
        const to = next[name as "O" | "A" | "P"];
        return {
          asked: { x, y }, wentTo: rp(to),
          stoppedByBoardEdge: to.x !== Math.round(x) + 0 || to.y !== Math.round(y) + 0,
          state: next, ...picture(c, next),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Hinged Squares state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Hinged Squares position must be an object");
  if (typeof state.explored !== "boolean") throw new Error("saved explored must be true or false");
  const c = core();
  const s = onBoard(c, { O: point(state.O, "saved O"), A: point(state.A, "saved A"), P: point(state.P, "saved P"), explored: state.explored });
  const o = c.start();
  const atStart = (["O", "A", "P"] as const).every((k) => s[k].x === o[k].x && s[k].y === o[k].y);
  if (!s.explored && !atStart) throw new Error("a picture nobody has dragged must be the opening one");
  return {
    stateVersion, explored: s.explored, openingPicture: atStart, ...picture(c, s),
    note: "Hinged Squares is an illustration with nothing to win or lose; dragging O, A or P marks it explored. Coordinates are canvas pixels with y downwards. Let the player say what KMLN looks like before naming the theorem.",
  };
}

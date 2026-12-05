/*
 * Actions and saved-position reader for Speranza's Pythagoras. Every point and
 * piece comes from the page's core (copied into src/generated at build time):
 * SperanzaPythCore.compute / values / regions / move. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { A: P; B: P; C: P; names: boolean; hint: boolean; color: boolean };
type G = { A: P; B: P; C: P; Bp: P; H: P; m: number };
type V = { a: number; b: number; c: number; m: number; h: number; qa: number; qb: number; qc: number; r: number; q: number };
type Region = { name: string; sub: string; from: P; to: P };
type Core = {
  WIDTH: number; HEIGHT: number;
  start(): S; flat(s: S): boolean; compute(s: S): G | null; regions(g: G): Region[];
  fits(s: S): boolean; move(s: S, name: string, p: P): S | null;
  values(s: S): V; describe(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SperanzaPythCore: Core }>)["speranza-pyth"].SperanzaPythCore;

const MAX_LEG = 10000;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: P, q: P): number => Math.hypot(p.x - q.x, p.y - q.y);

/** A right triangle with the given legs, C at the origin (any size, not tied to the board). */
function fromLegs(c: Core, args: Json): S {
  const a = num(args, "a"), b = num(args, "b");
  if (a < 0 || b < 0 || a > MAX_LEG || b > MAX_LEG) throw new Error(`"a" and "b" must be lengths from 0 to ${MAX_LEG}`);
  return { ...c.start(), A: { x: 0, y: -b }, B: { x: -a, y: 0 }, C: { x: 0, y: 0 } };
}

function numbers(c: Core, s: S) {
  const v = c.values(s);
  return {
    sides: { a_BC: r6(v.a), b_CA: r6(v.b), c_AB: r6(v.c) },
    m: r6(v.m), h: r6(v.h),
    squares: { Qa: r6(v.qa), Qb: r6(v.qb), Qc: r6(v.qc), QaPlusQb: r6(v.qa + v.qb) },
  };
}

/** The nine pieces of the square on BB', measured from the corners the core draws. */
function pieces(c: Core, g: G) {
  const list = c.regions(g)
    .filter((p) => p.sub === "a" || p.sub === "")
    .map((p) => {
      const w = Math.abs(p.to.x - p.from.x), h = Math.abs(p.to.y - p.from.y);
      return { name: p.sub ? "Qa" : p.name, width: w, height: h, area: w * h };
    });
  const total = (name: string) => list.filter((p) => p.name === name).reduce((t, p) => t + p.area, 0);
  const count = (name: string) => list.filter((p) => p.name === name).length;
  return {
    count: list.length,
    Qa: { count: count("Qa"), totalArea: r6(total("Qa")) },
    R: { count: count("R"), totalArea: r6(total("R")) },
    Q: { count: count("Q"), totalArea: r6(total("Q")) },
    each: list.map((p) => ({ name: p.name, width: r6(p.width), height: r6(p.height), area: r6(p.area) })),
    sumOfAllNine: r6(list.reduce((t, p) => t + p.area, 0)),
  };
}

const FLAT_NOTE = "A leg is shorter than one unit, so the page draws only the triangle: there is no B', H or dissection. The side lengths and areas are still reported.";

export function actions(): GameActions {
  const c = core();
  return {
    dissection: {
      describe: "For a right triangle with legs a = BC and b = CA (0..10000), measure the nine pieces the page cuts from the square on BB' (BB' = AB = c): one square Qa, four a-by-m rectangles R and four m-by-m squares Q, with m = (c-a)/2. Their total is Qc, and 4R + 4Q equals Qb.",
      args: '{ "a": 3, "b": 4 }',
      run: (args) => {
        const s = fromLegs(c, args), g = c.compute(s), n = numbers(c, s);
        if (!g) return { flat: true, ...n, note: FLAT_NOTE };
        const p = pieces(c, g);
        return {
          flat: false, ...n, pieces: p,
          fourRPlusFourQ: r6(p.R.totalArea + p.Q.totalArea),
          note: "Qc = Qa + 4R + 4Q, and 4R + 4Q = 4m(a + m) = (2h)^2 = Qb because h^2 = (a + m)m and h = b/2.",
        };
      },
    },
    height_two_ways: {
      describe: "Measure the height from H (the middle of AB') onto the line BB' for legs a and b: it is half of b, and its foot cuts BB' into pieces a + m and m whose product is its square (geometric mean theorem in the right triangle BHB').",
      args: '{ "a": 64, "b": 111 }',
      run: (args) => {
        const s = fromLegs(c, args), g = c.compute(s);
        if (!g) return { flat: true, ...numbers(c, s), note: FLAT_NOTE };
        const foot = { x: g.H.x, y: g.C.y }, h = dist(g.H, foot);
        const BF = dist(g.B, foot), FBp = dist(foot, g.Bp);
        const u = { x: g.B.x - g.H.x, y: g.B.y - g.H.y }, w = { x: g.Bp.x - g.H.x, y: g.Bp.y - g.H.y };
        const cos = (u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y));
        return {
          flat: false, B_prime: pt(g.Bp), H: pt(g.H), foot: pt(foot),
          BBprime: r6(dist(g.B, g.Bp)), AB: r6(dist(g.A, g.B)),
          AH: r6(dist(g.A, g.H)), HBprime: r6(dist(g.H, g.Bp)),
          angleBHBprimeDegrees: r6(Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI),
          h: r6(h), halfOfB: r6(dist(g.C, g.A) / 2),
          footPieces: { fromB: r6(BF), toBprime: r6(FBp) },
          hSquared: r6(h * h), productOfPieces: r6(BF * FBp),
          note: "ABB' is isosceles (BB' = AB), so the height BH is also a median. C is at the origin here, with y pointing down as on the page.",
        };
      },
    },
    drag: {
      describe: `Drag one corner from the page's opening picture (or from "from", three corners A, B, C as saved) to x,y on the ${c.WIDTH} by ${c.HEIGHT} board: A slides only up and down, B only left and right, C carries both along, and a corner stops before the picture would leave the board.`,
      args: '{ "point": "C", "x": 252, "y": 267 }',
      run: (args) => {
        const name = args.point;
        if (name !== "A" && name !== "B" && name !== "C") throw new Error('"point" must be "A", "B" or "C"');
        let from = c.start();
        if (args.from !== undefined && args.from !== null) {
          if (!isPlain(args.from)) throw new Error('"from" must be an object with corners A, B, C');
          from = { ...from, ...corners(c, args.from, '"from"') };
        }
        const wanted = { x: num(args, "x"), y: num(args, "y") };
        const s = c.move(from, name, wanted);
        if (!s) throw new Error("the point could not be moved");
        const g = c.compute(s);
        return {
          A: pt(s.A), B: pt(s.B), C: pt(s.C), asked: wanted, landed: pt(s[name]),
          flat: !g, ...numbers(c, s), ...(g ? { B_prime: pt(g.Bp), H: pt(g.H) } : {}),
          status: c.describe(s),
        };
      },
    },
  };
}

/** Three corners the page can hold: whole pixels, a right angle at C along the axes, on the board. */
function corners(c: Core, v: Json, label: string): { A: P; B: P; C: P } {
  const point = (k: "A" | "B" | "C"): P => {
    const o = v[k];
    if (!isPlain(o) || !Number.isInteger(o.x) || !Number.isInteger(o.y)) throw new Error(`${label} ${k} needs whole-number x and y`);
    return { x: o.x as number, y: o.y as number };
  };
  const A = point("A"), B = point("B"), C = point("C");
  if (A.x !== C.x) throw new Error(`${label}: A must be straight above or below C`);
  if (B.y !== C.y) throw new Error(`${label}: B must be level with C`);
  if (!c.fits({ ...c.start(), A, B, C })) throw new Error(`${label}: the figure would leave the board, which the page does not allow`);
  return { A, B, C };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Speranza's Pythagoras state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const c = core();
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be true or false`);
    return state[k] as boolean;
  };
  const s: S = { ...corners(c, state, "saved"), names: flag("names"), hint: flag("hint"), color: flag("color") };
  const g = c.compute(s);
  const base = {
    stateVersion, board: { width: c.WIDTH, height: c.HEIGHT },
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, rightAngleAt: "C",
    names: s.names, hint: s.hint, color: s.color, ...numbers(c, s), status: c.describe(s),
  };
  if (!g) {
    return {
      ...base, flat: true, hintMarksVisible: false,
      collapsed: [dist(s.B, s.C) < 1 ? "BC" : "", dist(s.A, s.C) < 1 ? "CA" : ""].filter(Boolean),
      note: FLAT_NOTE + " Nothing here is won or lost; dragging the corners apart brings the construction back.",
    };
  }
  return {
    ...base, flat: false, hintMarksVisible: s.hint,
    B_prime: pt(g.Bp), H: pt(g.H), pieces: pieces(c, g),
    note: "An illustration of Gaetano Speranza's proof, with nothing to win. BB' is the leg BC stretched past C to the length of AB, so the square on BB' is as big as Qc; the dashed lines cut it into Qa, four a-by-m rectangles R and four m-by-m squares Q. Let the learner work out why the R and Q pieces together make Qb (look at the height from H, the middle of AB'). Pixel coordinates, y pointing down.",
  };
}

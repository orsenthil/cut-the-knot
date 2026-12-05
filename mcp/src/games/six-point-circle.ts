/*
 * Actions and saved-position reader for Six Point Circle. All geometry comes
 * from the page's core (copied into src/generated at build time). See
 * _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type View = "ABCH" | "BCAH" | "CABH" | "All3";
type S = { points: P[]; view: View; names: boolean };
type Con = { flat: boolean; points: Record<string, P>; N: P | null; r: number | null };
type Core = {
  WIDTH: number; HEIGHT: number; NINE: string[];
  VIEWS: Record<View, { label: string; diameters: string[][]; on: string[] }>;
  start(): S; construct(s: S): Con; circumcentre(a: P, b: P, c: P): P;
  rightAngleAt(s: S): string | null; places(c: Con): string[][]; offBoard(c: Con): string[]; describe(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixPointCircleCore: Core }>)["six-point-circle"].SixPointCircleCore;

/* The page keeps dragged corners this far inside the board, on whole units. */
const EDGE = 10;
const LIMIT = 1e6;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (con: Con, names: string[]): Record<string, P> =>
  Object.fromEntries(names.filter((n) => con.points[n]).map((n) => [n, pt(con.points[n])]));

function corners(v: unknown, label: string): P[] {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${label} must be three points [A, B, C]`);
  return [0, 1, 2].map((i) => {
    const o: unknown = v[i];
    if (!isPlain(o) || typeof o.x !== "number" || typeof o.y !== "number" ||
        !(Math.abs(o.x) <= LIMIT) || !(Math.abs(o.y) <= LIMIT)) {
      throw new Error(`${label}[${i}] needs numbers x and y no larger than ${LIMIT} in size`);
    }
    return { x: o.x, y: o.y };
  });
}
function viewName(c: Core, v: unknown, label: string): View {
  if (typeof v !== "string" || !Object.prototype.hasOwnProperty.call(c.VIEWS, v)) {
    throw new Error(`${label} must be one of ${Object.keys(c.VIEWS).join(", ")}`);
  }
  return v as View;
}
function readArgs(c: Core, args: Json): S {
  const s = c.start();
  if (args.points !== undefined) s.points = corners(args.points, "points");
  if (args.view !== undefined) s.view = viewName(c, args.view, "view");
  return s;
}

const FLAT_NOTE = "The corners are in one straight line (or coincide), or within 0.001 units of it, so there is no orthocentre H and no circle; only side midpoints and feet of perpendiculars exist.";

function measure(c: Core, s: S) {
  const con = c.construct(s);
  const base = { flat: con.flat, corners: { A: pt(s.points[0]), B: pt(s.points[1]), C: pt(s.points[2]) } };
  if (con.flat || !con.N || con.r === null) {
    return { ...base, points: pick(con, c.NINE), H: null, N: null, radius: null, note: FLAT_NOTE };
  }
  const N = con.N, r = con.r;
  const [A, B, C] = s.points;
  const O = c.circumcentre(A, B, C);
  const places = c.places(con);
  return {
    ...base,
    H: pt(con.points.H), N: pt(N), radius: r6(r), points: pick(con, c.NINE),
    largestDistanceOfTheNineFromTheCircle: r6(Math.max(...c.NINE.map((n) => Math.abs(dist(N, con.points[n]) - r)))),
    circumcircleOfABC: { O: pt(O), radius: r6(dist(O, A)), nineRadiusOverIt: r6(r / dist(O, A)) },
    distinctPlaces: places.length,
    coinciding: places.filter((g) => g.length > 1),
    rightAngleAt: c.rightAngleAt(s),
    offBoard: c.offBoard(con),
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    nine_points: {
      describe: "Construct the orthocentre H, the side midpoints M_A M_B M_C, the altitude feet H_A H_B H_C and the midpoints A_H B_H C_H of AH BH CH, with the centre N and radius of their circle, how far any of the nine is from it, the circumcircle of ABC for comparison, and which of the nine share a place. points is [A, B, C] as {x,y} in board units (x right, y down); default is the opening triangle.",
      args: '{ "points": [{"x":210,"y":20},{"x":20,"y":310},{"x":460,"y":310}] }',
      run: (args) => measure(c, readArgs(c, args)),
    },
    quadrilateral: {
      describe: "For one of the page's choices (view: ABCH, BCAH, CABH or All3) report the six points it lights (all nine for All3), its blue diameters with their lengths against the circle's diameter, and for a four-corner shape the rectangle of its side midpoints with its side and diagonal lengths. Optional points is [A, B, C].",
      args: '{ "view": "BCAH" }',
      run: (args) => {
        const s = readArgs(c, args), con = c.construct(s), v = c.VIEWS[s.view];
        if (con.flat || con.r === null) return { view: s.view, flat: true, note: FLAT_NOTE };
        const span = (a: string, b: string) => r6(dist(con.points[a], con.points[b]));
        let rectangle = null;
        if (s.view !== "All3") {
          const [[p, q], [t, u]] = v.diameters;
          const order = [p, u, q, t];
          rectangle = {
            corners: order,
            sides: order.map((n, i) => ({ from: n, to: order[(i + 1) % 4], length: span(n, order[(i + 1) % 4]) })),
            diagonals: v.diameters.map(([a, b]) => ({ from: a, to: b, length: span(a, b) })),
          };
        }
        return {
          view: s.view, flat: false, litPoints: pick(con, v.on), circleDiameter: r6(2 * con.r),
          blueDiameters: v.diameters.map(([a, b]) => ({ from: a, to: b, length: span(a, b) })),
          rectangle,
          note: c.describe(s) + (s.view === "All3" ? "" : " The shape's diagonals are at right angles, so the middles of its sides make a rectangle (it can shrink to a segment in special triangles); Thales' theorem puts two altitude feet on that rectangle's circle."),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Six Point Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Six Point Circle position must be an object");
  const c = core();
  const points = corners(state.points, "saved points");
  points.forEach((p, i) => {
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) ||
        p.x < EDGE || p.x > c.WIDTH - EDGE || p.y < EDGE || p.y > c.HEIGHT - EDGE) {
      throw new Error(`saved points[${i}] is not a place the page can put a corner`);
    }
  });
  const view = viewName(c, state.view, "saved view");
  if (typeof state.names !== "boolean") throw new Error("saved names must be a boolean");
  const s: S = { points, view, names: state.names };
  const m = measure(c, s);
  return {
    stateVersion, view, showNames: s.names,
    litPoints: m.flat ? [] : c.VIEWS[view].on,
    blueDiameters: m.flat ? [] : c.VIEWS[view].diameters,
    ...m,
    status: c.describe(s),
    explore: "This is an illustration with nothing to win. Corners can be dragged and the four-corner shape changed; ask why the circle stays the same for all three shapes.",
  };
}

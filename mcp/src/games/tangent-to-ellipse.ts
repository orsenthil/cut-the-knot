/*
 * run_game_logic actions and saved-position reader for Tangent to an Ellipse.
 * Real core: tangent-to-ellipse/tangent-to-ellipse-core.js -> src/generated/cores/
 * at build time. The rectangle, its ellipse, the pentagon, P = AB n DE,
 * Q = AE n CD, R = PQ n BC, the ruler tangent ER, the exact tangent used to
 * check it and the status line all come from TangentToEllipseCore; this file
 * only validates inputs, rebuilds the saved figure and reports measurements.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ellipse = { center: Pt; a: number; b: number };
type Line = { p: Pt; q: Pt };
type State = {
  V: Pt[]; showNames: boolean; A: Pt; B: Pt; C: Pt; D: Pt; E: Pt;
};
type Figure = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt;
  P: Pt; Q: Pt; R: Pt | null; LM: Line | null; tangent: Line | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; POINTS: string[]; CORNERS: string[];
  start(): State;
  ellipse(s: State): Ellipse;
  project(ell: Ellipse, p: Pt): Pt;
  compute(s: State): Figure;
  exactTangent(s: State): Line | null;
  tangentError(s: State): number | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt): boolean;
  cornerAllowed(p: Pt): boolean;
  movePoint(s: State, name: string, p: Pt): State;
  moveCorner(s: State, name: string, p: Pt): State;
  option(s: State, name: string, value: boolean): State;
  describe(s: State): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentToEllipseCore: Core }>)["tangent-to-ellipse"].TangentToEllipseCore;

const POINTS = ["A", "B", "C", "D", "E"] as const;
const CORNERS = ["V0", "V1", "V2", "V3"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null =>
  !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ? null : { x: r6(p.x), y: r6(p.y) };

/** A point the page's own clamp can put on its 400 by 300 board. */
function boardPoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  const C = core();
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < 4 - 1e-6 || x > C.WIDTH - 4 + 1e-6 || y < 4 - 1e-6 || y > C.HEIGHT - 4 + 1e-6) {
    throw new Error(`${label} must have finite x from 4 to ${C.WIDTH - 4} and y from 4 to ${C.HEIGHT - 4}`);
  }
  return { x, y };
}

/** The opening figure, with any corner, ellipse point or names checkbox replaced. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const k of CORNERS) if (a[k] != null) s = C.moveCorner(s, k, boardPoint(a[k], `argument "${k}"`));
  for (const k of POINTS) if (a[k] != null) s = C.movePoint(s, k, boardPoint(a[k], `argument "${k}"`));
  if (a.showNames != null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s = C.option(s, "showNames", a.showNames as boolean);
  }
  return s;
}

/** Everything the core can measure on the drawn figure, including its bail-outs. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  const e = C.ellipse(s);
  const drawn = C.finite(f.P) && C.finite(f.Q) && !!f.LM;
  const R2 = f.LM ? C.intersect(f.P, f.Q, f.B, f.C) : null;
  const exact = C.exactTangent(s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    rectangle: s.V.map(pt),
    showNames: s.showNames,
    ellipse: { center: pt(e.center), a: r6(e.a), b: r6(e.b) },
    points: { A: pt(f.A), B: pt(f.B), C: pt(f.C), D: pt(f.D), E: pt(f.E) },
    pascal: {
      PfromABandDE: pt(f.P), QfromAEandCD: pt(f.Q), RfromPQandBC: pt(f.R),
      linePQdrawn: drawn,
      RrecomputedFromPQandBC: pt(R2),
      RrecomputedAgrees: R2 !== null && !!f.tangent && C.dist(f.R as Pt, R2) < 1e-6,
    },
    tangent: {
      drawn: !!f.tangent, fromR: pt(f.tangent?.p), atE: pt(f.tangent?.q),
      exactSecondPoint: pt(exact?.q),
      angleFromExactDegrees: (() => {
        const err = C.tangentError(s);
        return err === null ? null : r6(err);
      })(),
    },
    says: C.describe(s),
  };
}

const INPUTS = "V0 to V3 are the rectangle's corners as {x,y}; A to E are points on the ellipse as {x,y}; " +
  "the page keeps all of them inside x 4..396 and y 4..296, and the core mirrors a corner about the centre. " +
  "showNames (true/false) is the checkbox. Anything omitted is as the page opens. " +
  "Every reported point and line comes from the core, not from the saved text.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the ellipse from its rectangle, put A to E on it, and draw the pentagon, the Pascal line through P = AB n DE and Q = AE n CD, R = PQ n BC and the line ER. Report all the points, the axes, the exact tangent at E, the angle between the two tangents and the page's status line. " + INPUTS,
      args: '{"A":{"x":150,"y":80},"showNames":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    check_tangent: {
      describe: "Use the same figure as picture and check the ruler construction: P, Q and R lie on one line, and ER agrees with the exact tangent of the ellipse at E (the angle between them is zero). Degenerate pictures where P or Q or R is missing are reported instead. " + INPUTS,
      args: '{"E":{"x":250,"y":70}}',
      run: (args) => {
        const C = core(), s = picture(C, args), r = report(C, s);
        const angle = r.tangent.angleFromExactDegrees;
        return {
          ...r,
          holds: r.pascal.linePQdrawn && r.pascal.RrecomputedAgrees === true && r.tangent.drawn &&
            angle !== null && angle < 1e-3,
          note: "Pascal's theorem for the hexagon A B C D E E (E twice) puts P, Q and R on one line, so ER is the tangent at E.",
        };
      },
    },
    drag: {
      describe: "Drag one of A to E or one of the corners V0 to V3 toward {x,y}, using the page's clamp and the core's own move: a point is projected back onto the ellipse and a corner mirrors the rectangle about the fixed centre. Report where the handle lands and the figure before and after. " + INPUTS + ' "handle" is A, B, C, D, E, V0, V1, V2 or V3 and "to" is {x,y}.',
      args: '{"handle":"E","to":{"x":320,"y":250}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || (!POINTS.includes(h as typeof POINTS[number]) &&
            !CORNERS.includes(h as typeof CORNERS[number]))) {
          throw new Error('argument "handle" must be A, B, C, D, E, V0, V1, V2 or V3');
        }
        const to = boardPoint(args.to, 'argument "to"');
        const was = h.startsWith("V") ? s.V[Number(h.slice(1))] : s[h as typeof POINTS[number]];
        const moved = h.startsWith("V") ? C.moveCorner(s, h, to) : C.movePoint(s, h, to);
        const placed = h.startsWith("V") ? moved.V[Number(h.slice(1))] : moved[h as typeof POINTS[number]];
        return {
          handle: h, requested: pt(to), placedAt: pt(placed),
          was: pt(was), moved: C.dist(was, placed) > 1e-9,
          before: report(C, s), after: report(C, moved),
        };
      },
    },
  };
}

/**
 * Check the saved inputs are a rectangle and five points the page can draw,
 * then rebuild the figure with the same core and measure it afresh.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent to Ellipse state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent to Ellipse position must be an object");
  const allowed = ["V", "showNames", ...POINTS];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent to Ellipse position has an unknown field "${k}"`);
  }
  const C = core();
  if (!Array.isArray(state.V) || state.V.length !== 4) throw new Error("saved V must be four corners {x,y}");
  let s = C.start();
  for (let i = 0; i < 4; i++) {
    const target = boardPoint(state.V[i], `saved V[${i}]`);
    if (!C.cornerAllowed(target)) {
      throw new Error(`saved V[${i}] is too close to the ellipse's centre for the page to keep it`);
    }
    s = C.moveCorner(s, CORNERS[i], target);
  }
  for (let i = 0; i < 4; i++) {
    const target = state.V[i] as Pt;
    if (Math.abs(s.V[i].x - target.x) > 1e-6 || Math.abs(s.V[i].y - target.y) > 1e-6) {
      throw new Error(`saved V is not a rectangle about the centre the page can draw`);
    }
  }
  for (const k of POINTS) {
    const saved = boardPoint(state[k], `saved ${k}`);
    if (C.dist(C.project(C.ellipse(s), saved), saved) > 1e-6) {
      throw new Error(`saved ${k} is not on the ellipse`);
    }
    s = C.movePoint(s, k, saved);
  }
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be true or false");
  s = C.option(s, "showNames", state.showNames as boolean);

  const opening = C.start();
  const openingPicture = (!s.showNames && s.V.every((p, i) => C.dist(p, opening.V[i]) < 1e-6) &&
    POINTS.every((k) => C.dist(s[k], opening[k]) < 1e-6));
  return {
    stateVersion, kind: "demo", openingPicture, ...report(C, s),
    note: "The saved rectangle and points were checked against the core's own clamp and projection, then rebuilt " +
      "and measured with the same core the page draws from. " + C.describe(s),
  };
}

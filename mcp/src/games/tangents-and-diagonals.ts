/*
 * run_game_logic actions and saved-position reader for Tangents and Diagonals.
 * Real core: tangents-and-diagonals/tangents-and-diagonals-core.js ->
 * src/generated/cores.js at build time. The circle, the four tangents, the two
 * diagonals and the meeting points S, T and P all come from
 * TangentsAndDiagonalsCore, as does the applet's IsFinished ("eyes open") test.
 * This file only validates, measures and reports. See _shared.ts for the shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt; R: number; angleD: number; showNames: boolean;
};
type Figure = {
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt; R: number;
  la: Line; lb: Line; lc: Line; ld: Line; ac: Line; bd: Line;
  S: Pt; T: Pt; P: Pt;
  hasCircle: boolean; hasS: boolean; hasT: boolean; hasP: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; TOL: number;
  start(options?: { angleD?: number; showNames?: boolean }): State;
  compute(s: State): Figure;
  isFinished(f: Figure): boolean;
  result(s: State): string | null;
  movePoint(s: State, name: string, q: Pt): State;
  dragCircle(s: State, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  specialD(s: State): Pt | null;
  describe(f: Figure, s: State): string;
  circleFrom(a: Pt, b: Pt, c: Pt): { O: Pt; R: number } | null;
  dist(p: Pt, q: Pt): number;
  distToLine(p: Pt, line: Line): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentsAndDiagonalsCore: Core }>)["tangents-and-diagonals"].TangentsAndDiagonalsCore;

const CORNERS = ["A", "B", "C", "D"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

/** A {x,y} with only those two keys and finite numbers. */
function point(v: unknown, label: string): Pt {
  if (!isPlain(v) || Object.keys(v).some((k) => k !== "x" && k !== "y")) {
    throw new Error(`${label} must be an object {x,y}`);
  }
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
    throw new Error(`${label} must have finite numbers x and y`);
  }
  return { x, y };
}

/** A point on the 400 by 250 board, inside the margin the page keeps. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  const p = point(v, label);
  const xHi = C.WIDTH - C.MARGIN, yHi = C.HEIGHT - C.MARGIN;
  if (p.x < C.MARGIN || p.x > xHi || p.y < C.MARGIN || p.y > yHi) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${xHi} and y from ${C.MARGIN} to ${yHi}`);
  }
  return p;
}

/** The opening figure, with angleD, showNames, any corner, then the circle replaced. */
function picture(C: Core, a: Json): State {
  let s: State;
  if (a.angleD != null) {
    const angle = num(a, "angleD");
    if (!Number.isFinite(angle) || angle < 0 || angle > Math.PI) {
      throw new Error('argument "angleD" must be from 0 to PI');
    }
    s = C.start({ angleD: angle });
  } else {
    s = C.start();
  }
  if (a.showNames != null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s = C.option(s, "showNames", a.showNames as boolean);
  }
  for (const k of CORNERS) {
    if (a[k] != null) s = C.movePoint(s, k, point(a[k], `argument "${k}"`));
  }
  if (a.center != null) s = C.dragCircle(s, point(a.center, 'argument "center"'));
  return s;
}

/** Everything the page draws, measured with the core and its own TOL. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  const dS = C.distToLine(f.S, f.bd), dT = C.distToLine(f.T, f.ac);
  const pS = C.dist(f.P, f.S), pT = C.dist(f.P, f.T);
  const ratioS = pT > 0 ? dS / pT : NaN;
  const ratioT = pS > 0 ? dT / pS : NaN;
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    circle: { centre: pt(f.O), radius: r6(f.R) },
    angleD: r6(s.angleD), showNames: s.showNames,
    tangentsMeetAt: { S: pt(f.S), T: pt(f.T) },
    diagonalsMeetAtP: pt(f.P),
    distances: { SToBD: r6(dS), TToAC: r6(dT), PToS: r6(pS), PToT: r6(pT) },
    ratios: {
      SToBDoverPToT: Number.isFinite(ratioS) ? r6(ratioS) : null,
      TToACoverPToS: Number.isFinite(ratioT) ? r6(ratioT) : null,
    },
    theorem: {
      sOnBD: Number.isFinite(ratioS) && ratioS < C.TOL,
      tOnAC: Number.isFinite(ratioT) && ratioT < C.TOL,
      holds: C.isFinished(f),
    },
    eyesOpen: C.isFinished(f),
    says: C.describe(f, s),
  };
}

const POINTS = "angleD is the opening angle of D, from 0 to PI; showNames is the page's checkbox. " +
  "A, B, C and D are {x,y} points the core projects radially onto the circle; center is a {x,y} the core " +
  "uses to drag the circle (clamped so it stays on the board). Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the circle, the tangents at A, B, C, D, the diagonals AC and BD, and the meeting points S, T and P. Report their distances to the diagonals, the two ratios the applet's IsFinished test uses, the eyes and the status line. " + POINTS,
      args: '{"angleD":1.1,"showNames":false}',
      run: (args) => report(core(), picture(core(), args)),
    },
    drag_corner: {
      describe: "Drag one corner toward a point with the page's own radial rule: it lands on the ray from O through that point. Report S, T, P and the theorem test before and after. " + POINTS + ' "handle" is A, B, C or D and "to" is {x,y}.',
      args: '{"handle":"D","to":{"x":200,"y":90}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (h !== "A" && h !== "B" && h !== "C" && h !== "D") {
          throw new Error('argument "handle" must be "A", "B", "C" or "D"');
        }
        const to = point(args.to, 'argument "to"');
        const moved = C.movePoint(s, h as (typeof CORNERS)[number], to);
        return { handle: h, requested: pt(to), placedAt: pt(moved[h]), before: report(C, s), after: report(C, moved) };
      },
    },
    drag_circle: {
      describe: "Drag the whole circle toward a point with the page's own clamp; all four corners move with its centre. Report S, T, P and the theorem test before and after. " + POINTS + ' "to" is the requested centre as {x,y}.',
      args: '{"to":{"x":250,"y":120}}',
      run: (args) => {
        const C = core(), s = picture(C, args), to = point(args.to, 'argument "to"');
        const moved = C.dragCircle(s, to);
        return { requested: pt(to), placedAt: pt(moved.O), before: report(C, s), after: report(C, moved) };
      },
    },
    special_case: {
      describe: "Put D at the second meeting of line BS with the circle: the one position (apart from B) where T lies on AC and S lies on BD. Report the eyes, ratios and status line before and after. " + POINTS,
      args: '{"angleD":1.1}',
      run: (args) => {
        const C = core(), s = picture(C, args), d = C.specialD(s);
        if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) {
          return { found: false, note: "The tangent intersection S is missing, so there is no second meeting to move D to." };
        }
        const moved = C.movePoint(s, "D", d);
        return {
          found: true, requestedD: pt(d), placedD: pt(moved.D),
          before: report(C, s), after: report(C, moved),
          note: "AC is the polar of S and BD the polar of T: by La Hire, one of these incidences holds exactly when the other does.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangents and Diagonals state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangents and Diagonals position must be an object");
  const allowed = ["A", "B", "C", "D", "O", "R", "angleD", "showNames"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangents and Diagonals position has an unknown field "${k}"`);
  }
  const C = core();
  const s = C.start();
  for (const k of CORNERS) s[k] = onBoard(C, state[k], `saved ${k}`);
  const O = onBoard(C, state.O, "saved O");
  const radius = state.R;
  if (typeof radius !== "number" || !Number.isFinite(radius) || radius <= 0 ||
      radius > Math.min(C.WIDTH, C.HEIGHT) / 2) {
    throw new Error("saved R must be a positive radius that fits on the board");
  }
  const circ = C.circleFrom(s.A, s.B, s.C);
  if (!circ || !Number.isFinite(circ.O.x) || !Number.isFinite(circ.O.y) || !Number.isFinite(circ.R)) {
    throw new Error("saved A, B and C do not define a circle");
  }
  if (Math.hypot(O.x - circ.O.x, O.y - circ.O.y) > 1e-6 || Math.abs(radius - circ.R) > 1e-6) {
    throw new Error("saved O and R do not match the circle through A, B and C");
  }
  for (const k of CORNERS) {
    if (Math.abs(C.dist(O, s[k]) - radius) > 1e-6) throw new Error(`saved ${k} is not on the saved circle`);
  }
  s.O = O;
  s.R = radius;
  if (typeof state.angleD !== "number" || !Number.isFinite(state.angleD) ||
      state.angleD < 0 || state.angleD > Math.PI) {
    throw new Error("saved angleD must be a number from 0 to PI");
  }
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be a boolean");
  s.angleD = state.angleD;
  s.showNames = state.showNames;

  const opening = C.start({ angleD: s.angleD, showNames: s.showNames });
  const same = (p: Pt, q: Pt): boolean => Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6;
  const openingPicture = CORNERS.every((k) => same(s[k], opening[k])) && same(s.O, opening.O) &&
    Math.abs(s.R - opening.R) < 1e-6;
  const measured = report(C, s);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...measured,
    note: "The saved corners and options are rebuilt with the same core the page draws from: S, T, P and the " +
      "eyes are recomputed, not read from the saved text. " + C.describe(C.compute(s), s),
  };
}

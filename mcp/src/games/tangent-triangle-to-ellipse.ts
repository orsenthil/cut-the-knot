/*
 * run_game_logic actions and saved-position reader for Tangent Triangle to
 * Ellipse. Real core: tangent-triangle-to-ellipse/tangent-triangle-to-ellipse-
 * core.js -> src/generated/cores.js at build time. The ellipse, tangent ends,
 * meeting point S, chord midpoint M, centre line and status line all come from
 * TangentTriangleToEllipseCore. This validates, reports and measures; see
 * _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ellipse = { center: Pt; a: number; b: number };
type State = { V: Pt[]; A: Pt; B: Pt; showNames: boolean };
type Facts = {
  ell: Ellipse; center: Pt; A: Pt; B: Pt; S: Pt; M: Pt; ta: Pt; tb: Pt;
  SM: { p: Pt; q: Pt }; chord: { p: Pt; q: Pt };
};
type Pair = { A: Pt; B: Pt; S: Pt; M: Pt; line: { p: Pt; q: Pt } };
type Core = {
  WIDTH: number; HEIGHT: number;
  POINTS: string[]; CORNERS: string[];
  start(): State;
  ellipse(V: Pt[]): Ellipse;
  project(ell: Ellipse, p: Pt): Pt;
  compute(s: State): Facts;
  pair(ell: Ellipse, t1: number, t2: number): Pair;
  centerFromPairs(first: Pair, second: Pair): Pt;
  lineError(f: { S: Pt; M: Pt; center: Pt }): number;
  cornerAllowed(p: Pt): boolean;
  movePoint(s: State, name: string, p: Pt): State;
  moveCorner(s: State, name: string, p: Pt): State;
  option(s: State, name: string, value: boolean): State;
  describe(s: State): string;
  finite(p: Pt): boolean;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentTriangleToEllipseCore: Core }>)["tangent-triangle-to-ellipse"].TangentTriangleToEllipseCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null =>
  !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ? null : { x: r6(p.x), y: r6(p.y) };
const samePt = (p: Pt, q: Pt) => p.x === q.x && p.y === q.y;

const MARGIN = 6; // the page clamps every dragged handle this far inside the board

/** One board point, as the page's pointer clamp hands it to the core. */
function boardPoint(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < MARGIN || x > C.WIDTH - MARGIN || y < MARGIN || y > C.HEIGHT - MARGIN) {
    throw new Error(`${label} must be {x,y} with x from ${MARGIN} to ${C.WIDTH - MARGIN} and y from ${MARGIN} to ${C.HEIGHT - MARGIN}`);
  }
  return { x, y };
}

/** Which corners and points the actions may set, with core drags only. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const name of ["V0", "V1", "V2", "V3"] as const) {
    if (a[name] == null) continue;
    const p = boardPoint(C, a[name], `argument "${name}"`);
    if (!C.cornerAllowed(p)) throw new Error(`argument "${name}" is too close to the centre for the applet's PointIsGood`);
    s = C.moveCorner(s, name, p);
  }
  for (const name of ["A", "B"] as const) {
    if (a[name] == null) continue;
    s = C.movePoint(s, name, boardPoint(C, a[name], `argument "${name}"`));
  }
  if (a.showNames != null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s = C.option(s, "showNames", a.showNames);
  }
  return s;
}

/** The figure the page draws, all measurements from the core. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  const err = C.lineError(f);
  const hasS = C.finite(f.S) && C.finite(f.M);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    corners: s.V.map(pt), showNames: s.showNames,
    ellipse: { center: pt(f.center), halfWidth: r6(f.ell.a), halfHeight: r6(f.ell.b) },
    pointA: pt(f.A), pointB: pt(f.B),
    tangentEndA: pt(f.ta), tangentEndB: pt(f.tb),
    tangentsMeetAtS: hasS ? pt(f.S) : null,
    midpointOfAB: pt(f.M),
    distanceFromCentreToSM: hasS ? r6(err) : null,
    lineThroughCentre: hasS && Number.isFinite(err) && err < 1e-6,
    says: C.describe(s),
  };
}

/** The core's second construction: a chord's SM line crosses O. */
function pairReport(C: Core, ell: Ellipse, p: Pair) {
  const err = C.lineError({ S: p.S, M: p.M, center: ell.center });
  const hasS = C.finite(p.S) && C.finite(p.M);
  return {
    A: pt(p.A), B: pt(p.B), S: pt(p.S), M: pt(p.M),
    distanceFromCentreToSM: hasS ? r6(err) : null,
    lineThroughCentre: hasS && Number.isFinite(err) && err < 1e-6,
  };
}

const POINTS = "V0..V3 are the rectangle corners as {x,y} on the 400 by 300 board (x 6..394, y 6..294, each more than 10px from the centre in at least one coordinate); A and B are board points the core projects onto the ellipse; showNames (true/false) shows point labels. Corners are applied in V0..V3 order with the core's own moveCorner, which mirrors the other corners. Anything omitted stays as the page opens.";

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build the ellipse from its bounding rectangle, choose two points A and B on it, and report the centre O, half-axes, the two tangent ends, where the tangents meet at S, the chord midpoint M, the distance from O to the line SM, and the page's status line. " + POINTS,
      args: '{"V0":{"x":100,"y":230},"showNames":true}',
      run: (args) => {
        const C = core();
        return report(C, picture(C, args));
      },
    },
    two_pairs: {
      describe: "Repeat the construction on two pairs of points given as angles in radians, then find where their two SM lines cross: the core's centerFromPairs should give the ellipse's centre. t1 and t2 default to the opening pair (-2.356194490192345, -1.4279966607226333) and t3, t4 to -0.9, -0.2; V0..V3 reshape the ellipse as in figure.",
      args: '{"t3":-0.9,"t4":-0.2}',
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const ell = C.ellipse(s.V);
        const t1 = num(args, "t1", -2.356194490192345);
        const t2 = num(args, "t2", -1.4279966607226333);
        const t3 = num(args, "t3", -0.9);
        const t4 = num(args, "t4", -0.2);
        const first = C.pair(ell, t1, t2);
        const second = C.pair(ell, t3, t4);
        const meet = C.centerFromPairs(first, second);
        const found = C.finite(meet);
        return {
          ellipse: { center: pt(ell.center), halfWidth: r6(ell.a), halfHeight: r6(ell.b) },
          first: pairReport(C, ell, first),
          second: pairReport(C, ell, second),
          meetOfTheTwoSMLines: found ? pt(meet) : null,
          matchesCentre: found && Math.hypot(meet.x - ell.center.x, meet.y - ell.center.y) < 1e-6,
          note: "Each chord's tangent intersection S and midpoint M give a line through O; two such lines recover the centre.",
        };
      },
    },
    drag: {
      describe: "Drag one of the ellipse's two points A or B to a board position (the core projects it back onto the curve), or drag one rectangle corner V0..V3 (the core mirrors the other corners and re-projects A and B). Report the new figure and whether SM still passes through O. showNames (true/false) may also be set.",
      args: '{"corner":"V0","to":{"x":100,"y":230}}',
      run: (args) => {
        const C = core();
        const corner = args.corner, point = args.point;
        let s = C.start();
        if (typeof corner === "string") {
          if (!C.CORNERS.includes(corner)) throw new Error(`argument "corner" must be one of ${C.CORNERS.join(", ")}`);
          const p = boardPoint(C, args.to, 'argument "to"');
          if (!C.cornerAllowed(p)) throw new Error('argument "to" is too close to the centre for the applet\'s PointIsGood');
          s = C.moveCorner(s, corner, p);
        } else if (typeof point === "string") {
          if (!C.POINTS.includes(point)) throw new Error(`argument "point" must be one of ${C.POINTS.join(", ")}`);
          s = C.movePoint(s, point, boardPoint(C, args.to, 'argument "to"'));
        } else {
          throw new Error('argument "corner" or "point" is required');
        }
        const showNames = args.showNames;
        if (showNames != null) {
          if (typeof showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
          s = C.option(s, "showNames", showNames);
        }
        return report(C, s);
      },
    },
  };
}

/** A saved A or B: finite, on the board and on the ellipse the corners give. */
function savedPoint(C: Core, ell: Ellipse, v: unknown, label: string): Pt {
  const p = boardPoint(C, v, label);
  if (ell.a === 0 || ell.b === 0) {
    if (Math.hypot(p.x - ell.center.x, p.y - ell.center.y) > 1e-6) {
      throw new Error(`${label} must be the centre of the collapsed ellipse`);
    }
  } else {
    const q = C.project(ell, p);
    if (!C.finite(q) || Math.hypot(q.x - p.x, q.y - p.y) > 1e-6) {
      throw new Error(`${label} must lie on the ellipse`);
    }
  }
  return p;
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
function rebuild(C: Core, state: Json): State {
  const allowed = ["V", "A", "B", "showNames"];
  for (const k of Object.keys(state)) if (!allowed.includes(k)) throw new Error(`saved position has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in state)) throw new Error(`saved position is missing "${k}"`);
  const showNames = state.showNames;
  if (typeof showNames !== "boolean") throw new Error("saved showNames must be a boolean");
  if (!Array.isArray(state.V) || state.V.length !== 4) throw new Error("saved V must be four rectangle corners");
  const V = state.V.map((v, i) => boardPoint(C, v, `saved V${i}`));
  for (const v of V) if (!C.cornerAllowed(v)) throw new Error("a saved corner is too close to the centre for the applet's PointIsGood");
  if (Math.abs(V[0].x - V[3].x) > 1e-6 || Math.abs(V[1].x - V[2].x) > 1e-6 ||
      Math.abs(V[0].y - V[1].y) > 1e-6 || Math.abs(V[2].y - V[3].y) > 1e-6) {
    throw new Error("saved V must still be the rectangle the core maintains");
  }
  const ell = C.ellipse(V);
  return {
    V,
    A: savedPoint(C, ell, state.A, "saved A"),
    B: savedPoint(C, ell, state.B, "saved B"),
    showNames,
  };
}

/** The saved figure as plain data, rebuilt and measured with the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent Triangle to Ellipse state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent Triangle to Ellipse position must be an object");
  const C = core(), s = rebuild(C, state), opening = C.start();
  const openingPicture = !s.showNames &&
    s.V.every((p, i) => samePt(p, opening.V[i])) && samePt(s.A, opening.A) && samePt(s.B, opening.B);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(C, s),
    note: "A figure to explore, with no win or loss. " + C.describe(s),
  };
}

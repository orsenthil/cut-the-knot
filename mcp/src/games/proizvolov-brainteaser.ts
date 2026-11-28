/*
 * run_game_logic actions and saved-position reader for Proizvolov's Brainteaser.
 *
 * The real core is proizvolov-brainteaser/proizvolov-brainteaser-core.js,
 * copied into src/generated/cores/ at build time. It keeps an axis-aligned
 * rectangle ABCD in the page's 450 x 400 board (y downward), with X and Y the
 * midpoints of BC and CD, P = DX ∩ BY, S = AY ∩ DX and T = AX ∩ BY. The page
 * asks why ∠XAY = ∠DPY, then claims A, X, P, Y are concyclic; that last claim
 * is false, and the circle the applet really draws is the one through A, S, T
 * (on which P, but not X or Y, lies). Everything below is measured by that
 * core, including its signed circle equation and its two-unit Compute guard.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type OutPt = { x: number | null; y: number | null };
type Options = { names: boolean; premise: boolean; statement: boolean; extra: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  options: Options;
  X: Pt; Y: Pt; P: Pt; S: Pt; T: Pt;
  circle: { center: Pt; radius: number; valid: boolean };
  frozen: boolean;
  moves: number;
  explored: boolean;
};
type CircleEquation = { center: Pt; radius: number; at: (p: Pt) => number };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  MIN_SIDE: number;
  PARALLEL_EPS: number;
  CORNERS: string[];
  OPTIONS: string[];
  DEFAULT_OPTIONS: Options;
  START: Record<string, Pt>;
  finite(p: unknown): boolean;
  dist(a: Pt, b: Pt): number;
  midpoint(a: Pt, b: Pt): Pt;
  clampPoint(p: Pt): Pt | null;
  constrainCorners(s: State, names: string[]): State;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  findCircumcenter(a: Pt, b: Pt, c: Pt): Pt;
  derive(s: State, previous: State | null): Pick<State, "X" | "Y" | "P" | "S" | "T" | "circle" | "frozen">;
  start(options?: Json): State;
  compute(state: State): State;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  legalMoves(state: State): Json[];
  angle(vertex: Pt, p: Pt, q: Pt): number;
  circleEquation(a: Pt, b: Pt, c: Pt): CircleEquation;
  circleResidual(p: Pt, a: Pt, b: Pt, c: Pt): number;
};

const core = (): Core => cores["proizvolov-brainteaser"].ProizvolovBrainteaserCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): OutPt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const ANGLE_NOTE =
  "The page's claim is ∠XAY = ∠DPY: X and Y are the midpoints of BC and CD and P = DX ∩ BY. angleXAY and angleDPY are the core's unsigned angle() in radians (and degrees) at A and at P; difference is their signed gap. The page's angle chase fills a right angle at A, matches the other angles through right triangles and midpoints, and sums the interior angles of X-C-Y-P to 360°. The logic test found the largest gap on a grid and 3,000 seeded rectangles below 1e-8 radians.";
const FALSE_CIRCLE_NOTE =
  "The page's last sentence says the problem is equivalent to A, X, P, Y being concyclic. That is false. signedAtP is the core's signed circle equation x²+y²+dx+ey+f through A, X and Y evaluated at P: for a rectangle of width w and height h it equals -(w²+h²)/9, never zero, so P sits strictly inside that circle. Equal angles seen from the same side of XY do not make a cyclic quadrilateral here — the inscribed angles are supplementary, not equal.";
const TRUE_CIRCLE_NOTE =
  "The circle revealed by the applet's extra checkbox is the one through A, S and T, where S = AY ∩ DX and T = AX ∩ BY. " +
  "signedAtP is the core's signed circle equation through A, S and T at P (zero on the circle), while signedAtX and signedAtY show that X and Y are not on it. circleResidualAtP is the core's centre-distance difference, another way to see P is on it. GetCircle averages the three centre-to-point distances, which agree on a true circle.";
const GUARD_NOTE =
  "Compute() in the original applet returns early when dist(A,B) or dist(A,D) is below 2 board units. On a fresh narrow rectangle X, Y, P, S and T are null and the circle is invalid; when a drag would make a valid rectangle too narrow, derive() returns the whole previous position with frozen set, so the corner snaps back and the old picture stays on screen, as dragFromValid shows. At exactly two units the picture builds again. UpgradePoints keeps the four corners an axis-aligned rectangle after every ordinary drag.";
const POSITION_NOTE =
  "Track.state saves the four corners, the four Show options, the derived points X, Y, P, S and T, the circle, the frozen flag, the move count and the explored flag; the core rebuilds the construction from the corners alone and re-measures both angles and both circle claims.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A real core state; omitted corners and options keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of rectangle corners and options");
  const options: Json = {
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    D: pointArg(args, "D", C.START.D),
  };
  if (args.options !== undefined && args.options !== null) {
    if (!isPlain(args.options)) {
      throw new Error(`argument "options" must be an object of booleans, got ${JSON.stringify(args.options)}`);
    }
    for (const name of C.OPTIONS) {
      const v = args.options[name];
      if (v !== undefined) {
        if (typeof v !== "boolean") {
          throw new Error(`argument "options.${name}" must be a boolean, got ${JSON.stringify(v)}`);
        }
        options[name] = v;
      }
    }
  }
  const s = C.start(options);
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** Every geometric reading the actions and position() share, from the core. */
function measurement(C: Core, s: State) {
  const g = C.compute(s);
  const width = C.dist(s.A, s.B);
  const height = C.dist(s.A, s.D);
  const base = {
    width: r6(width),
    height: r6(height),
    X: pt(g.X), Y: pt(g.Y), P: pt(g.P), S: pt(g.S), T: pt(g.T),
    circle: {
      center: pt(g.circle && g.circle.center),
      radius: r6(g.circle && g.circle.radius),
      valid: g.circle ? g.circle.valid === true : false,
    },
    frozen: g.frozen === true,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
  if (!C.finite(g.X) || !C.finite(g.Y) || !C.finite(g.P) || !C.finite(g.S) || !C.finite(g.T)) {
    return { ...base, angles: null, circles: null };
  }
  const xay = C.angle(s.A, g.X, g.Y);
  const dpy = C.angle(g.P, s.D, g.Y);
  const eqAXY = C.circleEquation(s.A, g.X, g.Y);
  const eqAST = C.circleEquation(s.A, g.S, g.T);
  const atPAXY = eqAXY.at(g.P);
  const expected = -(width * width + height * height) / 9;
  const atPAST = eqAST.at(g.P);
  const atXAST = eqAST.at(g.X);
  const atYAST = eqAST.at(g.Y);
  const tolerance = 1e-6;
  return {
    ...base,
    angles: {
      XAY: r6(xay), DPY: r6(dpy),
      XAYDegrees: r6(xay * 180 / Math.PI), DPYDegrees: r6(dpy * 180 / Math.PI),
      difference: sig(xay - dpy),
      equal: Math.abs(xay - dpy) < 1e-9,
    },
    circles: {
      AXY: {
        signedAtP: r6(atPAXY), expected: r6(expected),
        matchesExpected: Math.abs(atPAXY - expected) < tolerance,
        concyclic: Math.abs(atPAXY) < tolerance,
      },
      AST: {
        center: pt(g.circle && g.circle.center),
        radius: r6(g.circle && g.circle.radius),
        signedAtP: r6(atPAST), signedAtX: r6(atXAST), signedAtY: r6(atYAST),
        circleResidualAtP: sig(C.circleResidual(g.P, s.A, g.S, g.T)),
        POnCircle: Math.abs(atPAST) < tolerance,
        XOnCircle: Math.abs(atXAST) < tolerance,
        YOnCircle: Math.abs(atYAST) < tolerance,
      },
    },
  };
}

/** The fixture's rectangle: what the page had saved after one corner drag. */
const SAVED_ARGS =
  '{"A":[78,360],"B":[375,360],"C":[375,40],"D":[78,40]}';

export function actions(): GameActions {
  return {
    angle_equality: {
      describe:
        "For a rectangle ABCD in the page's 450 x 400 board (y downward; A bottom-left, B bottom-right, C top-right, D top-left — omit any corner to use the page's opening rectangle), let X and Y be the midpoints of BC and CD and P = DX ∩ BY. The core keeps the corners axis-aligned and measures ∠XAY and ∠DPY with its own angle() in radians and degrees, reporting their difference; this checks the page's claim that the two angles are equal. Non-finite or malformed corners are rejected, and a narrower-than-two-unit side gives a frozen construction instead of angles.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measurement(C, s);
        return { ...m, note: ANGLE_NOTE };
      },
    },

    false_concyclicity: {
      describe:
        "For the same rectangle, evaluate the core's signed circle equation through A, X and Y at the crossing P = DX ∩ BY. The page's closing sentence claims A, X, P, Y are concyclic; this action shows the value is -(w²+h²)/9 for width w and height h, never zero, so P is inside that circle and the claim is false. The signed value, the predicted value and whether they agree are all measured by the real core.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measurement(C, s);
        if (!m.circles) throw new Error("the construction is frozen; pull the corners at least two units apart first");
        return {
          width: m.width, height: m.height,
          X: m.X, Y: m.Y, P: m.P,
          circleAXY: m.circles.AXY,
          note: FALSE_CIRCLE_NOTE,
        };
      },
    },

    true_circle: {
      describe:
        "Take S = AY ∩ DX and T = AX ∩ BY and evaluate the core's signed circle equation through A, S and T at P, X and Y. This is the extra circle the applet really draws: the value at P is zero (P lies on it) while those at X and Y are not, correcting the page's false A, X, P, Y claim. The centre, radius and centre-distance residual come from the same core, with rounded numbers and a fixed tolerance of 1e-6.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measurement(C, s);
        if (!m.circles) throw new Error("the construction is frozen; pull the corners at least two units apart first");
        return {
          S: m.S, T: m.T, P: m.P, X: m.X, Y: m.Y,
          circleAST: m.circles.AST,
          note: TRUE_CIRCLE_NOTE,
        };
      },
    },

    compute_guard: {
      describe:
        "Probe the applet's Compute() guard with rectangle corners supplied by the caller: when AB or AD is shorter than two board units the core freezes the construction (X, Y, P, S, T null and no circle), while a drag that would leave a width of 1.5 restores the whole previous rectangle and marks it frozen instead of moving the corner. The action also rebuilds at exactly two units, where the picture returns. Corners are accepted as {x, y} or [x, y] and non-finite values are rejected.",
      args: '{"A":[100,100],"B":[101.5,100],"D":[100,300]}',
      run: (args) => {
        const C = core();
        const narrow = readState(C, args);
        const valid = C.start();
        const dragged = C.move(valid, {
          type: "point",
          name: "B",
          point: { x: valid.A.x + 1.5, y: valid.A.y },
        });
        if (!dragged) throw new Error("the core refused the demonstration drag");
        const atLimit = C.start({
          A: { x: 100, y: 100 },
          B: { x: 102, y: 100 },
          D: { x: 100, y: 300 },
        });
        const oldX = pt(valid.X);
        const newX = pt(dragged.X);
        return {
          minSide: C.MIN_SIDE,
          narrowStart: {
            width: r6(C.dist(narrow.A, narrow.B)),
            height: r6(C.dist(narrow.A, narrow.D)),
            frozen: narrow.frozen,
            X: pt(narrow.X), P: pt(narrow.P),
            circleValid: narrow.circle.valid === true,
          },
          dragFromValid: {
            widthBefore: r6(C.dist(valid.A, valid.B)),
            widthAfter: r6(C.dist(dragged.A, dragged.B)),
            frozen: dragged.frozen,
            XBefore: oldX, X: newX,
            oldPictureKept: dragged.frozen === true && JSON.stringify(newX) === JSON.stringify(oldX),
          },
          atLimit: {
            width: r6(C.dist(atLimit.A, atLimit.B)),
            frozen: atLimit.frozen,
            X: pt(atLimit.X),
            circleValid: atLimit.circle.valid === true,
          },
          note: GUARD_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Proizvolov Brainteaser state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const saved = C.compute(s);
  return {
    stateVersion,
    // The fields the page saved.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    options: { ...s.options },
    X: pt(saved.X), Y: pt(saved.Y), P: pt(saved.P), S: pt(saved.S), T: pt(saved.T),
    circle: {
      center: pt(saved.circle && saved.circle.center),
      radius: r6(saved.circle && saved.circle.radius),
      valid: saved.circle ? saved.circle.valid === true : false,
    },
    frozen: saved.frozen === true,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...measurement(C, s),
      note: `${POSITION_NOTE} ${ANGLE_NOTE} ${FALSE_CIRCLE_NOTE} ${TRUE_CIRCLE_NOTE}`,
    },
  };
}

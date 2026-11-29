/*
 * run_game_logic actions and saved-position reader for Adams' Dissection Proof
 * (Loomis #27, cut-the-knot proof #76).
 *
 * Every number below is measured by pyth-loomis-27g/pyth-loomis-27g-core.js,
 * copied into src/generated/cores/ at build time. Coordinates are board units
 * of the page's 550 x 500 SVG, y downward. Loomis' remark is that all 28 drawn
 * segments are parallel or perpendicular to a side of the right triangle; the
 * core's own LINES and POINTS are used to check that claim. The coloured
 * pieces fill the leg squares exactly, but the packing shown in the square on
 * the hypotenuse is exact only in the isosceles case (at 30 degrees it
 * overshoots by about 5.8 per cent). rawComputeC keeps the applet's wrong
 * sign so the corrected right angle can be compared with it.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  angle: number; colors: boolean; hint: boolean;
  moves: number; explored: boolean;
};
type Figure = Record<string, Pt>;
type Poly = { name: string; points: string[]; group: string; color: number };
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  START_ANGLE: number; HALF_PI: number; PARALLEL_EPS: number; NEAR_EPS: number;
  START: { A: Pt; B: Pt; angle: number; colors: boolean; hint: boolean };
  HANDLES: string[]; POINTS: string[]; POLYGONS: Poly[]; LINES: [string, string][];
  start(options?: Json): State;
  compute(state: State): Figure | null;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  rawComputeC(A: Pt, B: Pt, angle: number): Pt;
  computeC(A: Pt, B: Pt, angle: number): Pt;
  dist(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  computeAngle(a: Pt, b: Pt, c: Pt): number;
  signedArea(points: Pt[]): number;
  finite(p: unknown): boolean;
};

const core = (): Core => cores["pyth-loomis-27g"].PythLoomis27GCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const ANGLE_TOL = 1e-7;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, scale);

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function angleArg(args: Json, fallback: number): number {
  const v = args.angle;
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n >= Math.PI / 2) {
    throw new Error(`argument "angle" must be in radians strictly between 0 and PI/2, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function intArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/**
 * A real core state. A, B and angle build C with the core's corrected
 * ComputeC; a saved C can be supplied instead, in which case its angle at A
 * is measured from it. Degenerate constructions are refused.
 */
function readState(C: Core, args: Json, where: string): { s: State; g: Figure } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const A = pointArg(args, "A", C.START.A);
  const B = pointArg(args, "B", C.START.B);
  let Cp: Pt;
  let angle: number;
  if (args.C === undefined || args.C === null) {
    angle = angleArg(args, C.START_ANGLE);
    Cp = C.computeC(A, B, angle);
  } else {
    Cp = pointArg(args, "C", C.computeC(A, B, C.START_ANGLE));
    angle = C.computeAngle(A, B, Cp);
  }
  if (!Number.isFinite(angle)) throw new Error(`${where}: the angle at A is not finite`);
  const s: State = {
    A, B, C: Cp, angle,
    colors: boolArg(args, "colors", false),
    hint: boolArg(args, "hint", false),
    moves: intArg(args, "moves", 0),
    explored: boolArg(args, "explored", false),
  };
  const g = C.compute(s);
  if (!g || !C.POINTS.every((n) => C.finite(g[n]))) {
    throw new Error(`${where}: the dissection has no finite cut points; move the corners apart`);
  }
  return { s, g };
}

/** The saved fields, echoed exactly as the page writes them (rounded here). */
function echo(s: State) {
  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    angle: r6(s.angle), angleDeg: r6((s.angle * 180) / Math.PI),
    colors: s.colors, hint: s.hint, moves: s.moves, explored: s.explored,
  };
}

/** The right angle, the Pythagorean identity and the three side lengths. */
function triangle(C: Core, s: State) {
  const a = C.dist(s.B, s.C);
  const b = C.dist(s.A, s.C);
  const c = C.dist(s.A, s.B);
  const angleAtC = C.computeAngle(s.C, s.A, s.B);
  const rightDot = C.dot(C.sub(s.A, s.C), C.sub(s.B, s.C));
  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    sides: { BC: r6(a), AC: r6(b), AB: r6(c) },
    angleAtC: r6(angleAtC),
    rightDot: r6(rightDot),
    rightAngleAtC: close(angleAtC, C.HALF_PI),
    pythagorasHolds: close(a * a + b * b, c * c, c * c),
  };
}

function picture(C: Core, s: State, g: Figure) {
  return {
    ...echo(s),
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: triangle(C, s),
    result: C.result(s),
    constructionValid: C.POINTS.every((n) => C.finite(g[n])),
  };
}

/** Loomis' claim, checked segment by segment against the three sides. */
function lines(C: Core, g: Figure, detail: boolean) {
  const sideNames = ["AB", "AC", "BC"];
  const sides = [C.sub(g.B, g.A), C.sub(g.C, g.A), C.sub(g.C, g.B)];
  const segments = C.LINES.map(([u, v]) => {
    const d = C.sub(g[v], g[u]);
    const len = C.dist(g[u], g[v]);
    const parallelTo: string[] = [];
    const perpendicularTo: string[] = [];
    sides.forEach((t, i) => {
      const sideLen = Math.hypot(t.x, t.y);
      if (len < TOL || sideLen < TOL) return;
      const cross = Math.abs(C.cross(d, t)) / (len * sideLen);
      const dot = Math.abs(C.dot(d, t)) / (len * sideLen);
      if (cross < ANGLE_TOL) parallelTo.push(sideNames[i]);
      if (dot < ANGLE_TOL) perpendicularTo.push(sideNames[i]);
    });
    return {
      segment: `${u}-${v}`, parallelTo, perpendicularTo,
      aligned: parallelTo.length > 0 || perpendicularTo.length > 0,
    };
  });
  const aligned = segments.filter((s) => s.aligned).length;
  const summary = {
    drawn: C.LINES.length,
    aligned,
    offenders: segments.filter((s) => !s.aligned).map((s) => s.segment),
    everyLineAligned: aligned === C.LINES.length,
  };
  return detail ? { ...summary, segments } : summary;
}

/** Sum the coloured FillPoly areas by group and compare with the squares. */
function packing(C: Core, s: State, g: Figure) {
  const a = C.dist(s.B, s.C);
  const b = C.dist(s.A, s.C);
  const c = C.dist(s.A, s.B);
  const groupArea = (group: string): number =>
    C.POLYGONS.filter((p) => p.group === group)
      .reduce((sum, p) => sum + Math.abs(C.signedArea(p.points.map((n) => g[n]))), 0);
  const hypPieces = groupArea("hypotenuse");
  const legPieces = groupArea("legs");
  const hypSquare = C.sqDist(s.A, s.B);
  const legSquares = a * a + b * b;
  return {
    hypotenuse: {
      pieces: C.POLYGONS.filter((p) => p.group === "hypotenuse").length,
      piecesArea: r6(hypPieces),
      squareArea: r6(hypSquare),
      excess: r6(hypPieces - hypSquare),
      relativeExcess: r6((hypPieces - hypSquare) / hypSquare),
      tilesExactly: close(hypPieces, hypSquare, hypSquare),
    },
    legs: {
      pieces: C.POLYGONS.filter((p) => p.group === "legs").length,
      piecesArea: r6(legPieces),
      squaresArea: r6(legSquares),
      tilesExactly: close(legPieces, legSquares, legSquares),
    },
  };
}

/** A reproducible comparison case, using the applet's own starting A and B. */
function packingAtAngle(C: Core, angle: number) {
  const A = C.START.A;
  const B = C.START.B;
  const s: State = {
    A, B, C: C.computeC(A, B, angle), angle,
    colors: false, hint: false, moves: 0, explored: false,
  };
  const g = C.compute(s);
  if (!g) throw new Error(`the core has no dissection at angle ${r6(angle)}`);
  return packing(C, s, g);
}

const LINES_NOTE =
  "Loomis said every line of this dissection is parallel or perpendicular to a side of the triangle. The core checks each of the 28 GeoSDoub.DrawLine segments against AB, AC and BC with the same 1e-7 angle tolerance as the port's logic test. The sibling applet for proof #72 (Loomis #25) draws 13 lines according to its own bytecode, quoted here from the page; this core measures only its own 28.";
const PACKING_NOTE =
  "The upper pieces really fill the squares on the two legs, so their area is AC² + BC² = AB². The coloured packing drawn inside the square on AB is a different claim: the core's signed areas show it is exact only for the isosceles right triangle. At 30 degrees its pieces overshoot AB² by about 5.8 per cent, so this illustration is not a general dissection proof.";
const SIGN_NOTE =
  "The applet's ComputeC rotates the first ray by -angle with flag -1, which puts C off the circle with diameter AB: at the 30-degree start its angle at C is 30 degrees, not 90. The port uses +angle instead, keeping C on that circle. Both corners are computed by the real core here so the difference can be measured rather than quoted.";
const MOVES_NOTE =
  "A, B and C are the three draggable corners. Dragging A or B rebuilds C at the same angle at A; dragging C projects it onto the circle with diameter AB. Show colors and Show hint toggle independently, Reset restores the start and keeps those settings, and every accepted move marks the illustration explored with result 'done'. Nothing here can win or lose.";

/** Example arguments: the position saved by the page, with C derived from A, B and angle. */
const SAVED_ARGS =
  '{"A":{"x":186.33333333333334,"y":281.25},"B":{"x":346.66666666666663,"y":281.25},' +
  '"angle":0.5235987755982988,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    line_directions: {
      describe:
        "Check Loomis' remark that every drawn line of Adams' dissection is parallel or perpendicular to a side of the right triangle. Optional A, B and angle (radians, between 0 and PI/2), or a saved C instead of angle, build the picture with the real core; moves, explored, colors and hint are optional saved options. The action reports the 28 segments with the sides each one is parallel or perpendicular to, any offenders, and the page's 13-line count for proof #72.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g } = readState(C, args, "argument");
        return {
          ...picture(C, s, g),
          lines: lines(C, g, true),
          siblingProof72: { lines: 13, thisCoreLines: C.LINES.length },
          note: LINES_NOTE,
        };
      },
    },

    packing_areas: {
      describe:
        "Measure the coloured pieces of the dissection and compare them with the squares on the sides. Optional A, B and angle (radians), or a saved C, build the picture with the real core; the isosceles (45 degrees) and 30-degree comparison cases are rebuilt from the applet's starting A and B. The action reports the exact fit on the leg squares, the excess on the hypotenuse square, and the relative excess in each case.",
      args: '{"A":{"x":0,"y":0},"B":{"x":100,"y":0},"angle":0.7853981633974483}',
      run: (args) => {
        const C = core();
        const { s, g } = readState(C, args, "argument");
        return {
          ...picture(C, s, g),
          packing: packing(C, s, g),
          isosceles: packingAtAngle(C, Math.PI / 4),
          thirtySixtyNinety: packingAtAngle(C, Math.PI / 6),
          note: PACKING_NOTE,
        };
      },
    },

    compute_c_sign: {
      describe:
        "Compare the applet's own ComputeC with the port's corrected ComputeC at the same angle. Optional A, B and angle (radians) are validated as in line_directions; no saved state is needed. The action returns both C corners, the angle each makes at C, and whether each lies on the circle with diameter AB, showing the applet's 30-degree quirk against the port's right angle.",
      args: '{"A":{"x":0,"y":0},"B":{"x":100,"y":0},"angle":0.5235987755982988}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("argument must be an object of corners and options");
        const A = pointArg(args, "A", C.START.A);
        const B = pointArg(args, "B", C.START.B);
        const angle = angleArg(args, C.START_ANGLE);
        const raw = C.rawComputeC(A, B, angle);
        const fixed = C.computeC(A, B, angle);
        if (!C.finite(raw) || !C.finite(fixed)) {
          throw new Error("compute_c_sign: the core has no finite C at this angle");
        }
        const centre = C.midpoint(A, B);
        const radius = C.dist(A, B) / 2;
        const rawAngle = C.computeAngle(raw, A, B);
        const fixedAngle = C.computeAngle(fixed, A, B);
        return {
          A: pt(A), B: pt(B),
          angle: r6(angle), angleDeg: r6((angle * 180) / Math.PI),
          circle: { centre: pt(centre), radius: r6(radius) },
          applet: {
            C: pt(raw), angleAtC: r6(rawAngle), angleAtCDeg: r6((rawAngle * 180) / Math.PI),
            equalsAngleAtA: close(rawAngle, angle),
            distanceFromCentre: r6(C.dist(raw, centre)),
            onDiameterCircle: close(C.dist(raw, centre), radius, radius),
          },
          port: {
            C: pt(fixed), angleAtC: r6(fixedAngle), angleAtCDeg: r6((fixedAngle * 180) / Math.PI),
            rightAngle: close(fixedAngle, C.HALF_PI),
            distanceFromCentre: r6(C.dist(fixed, centre)),
            onDiameterCircle: close(C.dist(fixed, centre), radius, radius),
          },
          note: SIGN_NOTE,
        };
      },
    },

    moves_and_toggles: {
      describe:
        "Apply the core's own drags, checkboxes and Reset to an illustration and report what changes. Optional A, B, C, angle and saved options build the starting picture as in line_directions; drag is an optional { name: 'A'|'B'|'C', point: { x, y } } (default: drag A a little). The action shows the right angle at C before and after the drag, the two toggles, Reset, the move and explored flags, and that unknown moves are refused.",
      args:
        '{"A":{"x":186.33333333333334,"y":281.25},"B":{"x":346.66666666666663,"y":281.25},' +
        '"C":{"x":306.5833333333333,"y":211.82363012994756},"angle":0.5235987755982988,' +
        '"moves":1,"explored":true,"drag":{"name":"C","point":{"x":280,"y":190}}}',
      run: (args) => {
        const C = core();
        const { s, g } = readState(C, args, "argument");
        const dragArg = args.drag;
        let handle = "A";
        let target: Pt = { x: s.A.x + 12, y: s.A.y - 9 };
        if (dragArg !== undefined && dragArg !== null) {
          if (!isPlain(dragArg)) throw new Error('argument "drag" must be an object with name and point');
          const name = dragArg.name;
          if (typeof name !== "string" || !C.HANDLES.includes(name)) {
            throw new Error(`argument "drag.name" must be A, B or C, got ${JSON.stringify(name)}`);
          }
          handle = name;
          target = pointArg(dragArg, "point", target);
        }
        const moved = C.move(s, { type: "point", name: handle, point: target });
        if (!moved) throw new Error("moves_and_toggles: the core refused the drag");
        const colored = C.move(s, { type: "toggle", option: "colors" });
        const hinted = colored && C.move(colored, { type: "toggle", option: "hint" });
        const reset = hinted && C.move(hinted, { type: "reset" });
        if (!colored || !hinted || !reset) throw new Error("moves_and_toggles: the core refused a toggle or Reset");
        const snap = (x: State) => ({ ...echo(x), result: C.result(x), triangle: triangle(C, x) });
        const dragged = snap(moved);
        return {
          ...picture(C, s, g),
          drag: {
            handle, point: pt(target), ...dragged,
            sameRightAngleAtC: close(dragged.triangle.angleAtC, C.HALF_PI),
          },
          toggles: {
            colors: { colors: colored.colors, hint: colored.hint, result: C.result(colored) },
            hint: { colors: hinted.colors, hint: hinted.hint, result: C.result(hinted) },
          },
          reset: {
            ...snap(reset),
            keepsCheckboxes: reset.colors === hinted.colors && reset.hint === hinted.hint,
            backAtStart: reset.A.x === C.START.A.x && reset.A.y === C.START.A.y &&
              reset.B.x === C.START.B.x && reset.B.y === C.START.B.y,
          },
          refused: {
            unknownMove: C.move(s, { type: "nonsense" }) === null,
            unknownCheckbox: C.move(s, { type: "toggle", option: "sound" }) === null,
          },
          note: MOVES_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-loomis-27g state version ${stateVersion}`);
  }
  const C = core();
  const { s, g } = readState(C, state, "saved state");
  const bisects = C.finite(g.L)
    ? close(C.computeAngle(g.C, g.A, g.L), C.computeAngle(g.C, g.L, g.B))
    : false;
  return {
    stateVersion,
    ...echo(s),
    result: C.result(s),
    reading: {
      ...picture(C, s, g),
      lines: lines(C, g, false),
      packing: packing(C, s, g),
      hintBisectsRightAngle: bisects,
      note:
        "Track.state saves the three draggable corners, the angle at A, the two checkbox settings, the move count and the explored flag. The core rebuilds all 28 segments and 20 coloured pieces, checks Loomis' parallel/perpendicular remark, measures the area on both arrangements, and keeps the right angle at C. "
        + `${LINES_NOTE} ${PACKING_NOTE} ${SIGN_NOTE}`,
    },
  };
}

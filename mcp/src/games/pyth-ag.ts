/*
 * run_game_logic actions and saved-position reader for Colburn's Proof
 * (the Java applet PythAG).
 *
 * The real core is pyth-ag/pyth-ag-core.js, copied into src/generated/cores/
 * at build time; every number below is measured by it. Coordinates are board
 * units of the page's 500 x 450 canvas, y downward. A keeps C's row and B
 * keeps C's column, so the right angle is at C: a = BC, b = AC, c = AB. The
 * core measures b from A and a from B along AB, splitting the hypotenuse into
 * x = c - a, y = a + b - c and z = c - b, whose three sums are a = y + z,
 * b = x + y and c = x + y + z. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  names: boolean; hint: boolean;
  moves: number; explored: boolean;
};
type Circle = { center: Pt; r: number; name: string };
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  Ab: Pt; Ac: Pt; Ba: Pt; Bc: Pt; Ca: Pt; Cb: Pt;
  Ap: Pt; Bp: Pt; Aq: Pt; Bq: Pt;
  flag: number; mx: number; my: number; mz: number;
  a: number; b: number; c: number;
  circles: Circle[];
  strips: Pt[][];
  hintLines: Pt[][];
  hintExtended: Pt[];
  squares: { hyp: Pt[]; legA: Pt[]; legB: Pt[] };
  triangle: Pt[];
  names: Pt[];
  finiteGeometry: boolean;
};
type Facts = {
  a: number; b: number; c: number;
  x: number; y: number; z: number;
  splitA: number; splitB: number; splitC: number;
  equation1: number; equation2: number; equation3: number;
  pythGap: number;
  squareAreas: { hyp: number; legA: number; legB: number };
  squareSides: { hyp: number[]; legA: number[]; legB: number[] };
  uniquenessDeterminant: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  OPTION_NAMES: string[]; HANDLES: string[];
  dist(p: Pt, q: Pt): number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  signedArea(points: Pt[]): number;
  facts(state: State): Facts | null;
};

const core = (): Core => cores["pyth-ag"].PythAGCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, scale);

/** A corner as the page saves it ({ x, y }) or as a tutor argument ([x, y]). */
function asPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : asPoint(v, `argument "${key}"`);
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number`);
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

function strArg(args: Json, key: string, fallback: string): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string") throw new Error(`argument "${key}" must be a string`);
  return v;
}

/** A real core state; omitted corners use the applet's fresh picture. */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const open = C.start();
  const s = C.start({
    A: pointArg(args, "A", open.A),
    B: pointArg(args, "B", open.B),
    C: pointArg(args, "C", open.C),
    names: boolArg(args, "names", false),
    hint: boolArg(args, "hint", false),
  });
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !g.finiteGeometry || !f || !(f.a > 0) || !(f.b > 0) || !(f.c > 0)) {
    throw new Error(`${where}: the triangle is degenerate; move the corners apart`);
  }
  return { s, g, f };
}

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      rightAngleAt: "C",
      rightAngleHeld: s.A.y === s.C.y && s.B.x === s.C.x,
    },
    split: { x: r6(f.x), y: r6(f.y), z: r6(f.z) },
    options: { names: s.names, hint: s.hint, moves: s.moves, explored: s.explored },
    result: C.result(s),
  };
}

/** Measure an equation's two sides and its core residual. */
function equation(left: number, right: number, residual: number, scale: number) {
  return {
    left: r6(left), right: r6(right), residual: sig(residual),
    holds: close(residual, 0, scale),
  };
}

/** The three constructed squares, measured by the core's own sides and areas. */
function squares(f: Facts) {
  const one = (sides: number[], area: number, target: number, targetArea: number) => ({
    sides: sides.map(r6),
    sideTarget: r6(target),
    equalSides: sides.length === 4 && sides.every((v) => close(v, target, target)),
    area: r6(area),
    areaTarget: r6(targetArea),
    areaMatches: close(area, targetArea, targetArea),
  });
  return {
    hyp: one(f.squareSides.hyp, f.squareAreas.hyp, f.c, f.c * f.c),
    legA: one(f.squareSides.legA, f.squareAreas.legA, f.a, f.a * f.a),
    legB: one(f.squareSides.legB, f.squareAreas.legB, f.b, f.b * f.b),
  };
}

/** The target radius of each of ShowHint's five circles, in the core's order. */
function targetRadius(name: string, f: Facts): number | null {
  if (name === "CAs") return f.x;
  if (name === "CBs") return f.z;
  if (name === "CAb") return f.x + f.y;
  if (name === "CBb") return f.y + f.z;
  if (name === "CC") return f.y;
  return null;
}

const SPLIT_NOTE =
  "The applet measures b from A and a from B along AB; the marks Ap and Bp split the hypotenuse into x, y, z in that order. The three equations a = y + z, b = x + y, c = x + y + z have determinant -1, so the split is unique: x = c - a, y = a + b - c and z = c - b. The core measures both the marks and the three sums, and the check holds after every drag.";
const EQUATION_NOTE =
  "Substituting a = y + z, b = x + y and c = x + y + z into a² + b² = c² gives (y + z)² + (x + y)² = (x + y + z)². The x², z², 2xy and 2yz terms cancel, leaving y² = 2xz; expanding the secant equation gives the same residual. The core reports all three residuals alongside the Pythagorean gap, so the three page claims are seen to be equivalent, not merely true together.";
const POWER_NOTE =
  "The circle centred at B through C has radius a. A's power in it is AB² - BC² = c² - a² = b², while the secant along AB meets the circle 2a further on and gives x(x + 2a) = x(x + 2(y + z)). Hence (x + y)² = x(x + 2(y + z)), which expands to y² = 2xz. ShowHint draws the five circles of radii x, z, x + y, y + z and y; the core measures each radius and both sides of the product.";
const SQUARE_NOTE =
  "The three outward squares stand on AB, BC and CA. Their sides are c, a and b and their areas are c², a² and b², so the check holds precisely because the core keeps A in C's row and B in C's column. Dragging any handle, moving the whole shape or toggling an option leaves that right angle (and hence the areas) intact; Reset restores the opening picture.";
const POSITION_NOTE =
  "Track.state saves the three corners A, B and C, the two checkbox flags, the move count and the explored flag. The core rebuilds the three squares, the x/y/z split and the hint circles, then measures the three page equations and the Pythagorean gap from that same picture. ";

/** Example: the saved position from porting/live-fixtures/pyth-ag.json. */
const SAVED_ARGS =
  '{"A":{"x":317,"y":270},"B":{"x":187,"y":180},"C":{"x":187,"y":270},' +
  '"names":false,"hint":false,"moves":1,"explored":true}';

/** Validate one of the core's real moves, defaulting to dragging A rightwards. */
function moveArg(args: Json): Json {
  const type = args.type;
  if (type === undefined || type === null) {
    return { type: "point", name: "A", point: { x: 340, y: 270 } };
  }
  if (type === "reset") return { type: "reset" };
  if (type === "shape") {
    return { type: "shape", dx: numArg(args, "dx", 0), dy: numArg(args, "dy", 0) };
  }
  if (type === "toggle") {
    const option = strArg(args, "option", "hint");
    if (option !== "names" && option !== "hint") {
      throw new Error(`argument "option" must be "names" or "hint", got ${JSON.stringify(option)}`);
    }
    const out: Json = { type: "toggle", option };
    if (args.value !== undefined && args.value !== null) out.value = boolArg(args, "value", false);
    return out;
  }
  if (type === "point") {
    const name = strArg(args, "name", "A");
    if (name !== "A" && name !== "B" && name !== "C") {
      throw new Error(`argument "name" must be "A", "B" or "C", got ${JSON.stringify(name)}`);
    }
    if (args.point === undefined || args.point === null) {
      throw new Error('argument "point" is required for a point move');
    }
    return { type: "point", name, point: asPoint(args.point, 'argument "point"') };
  }
  throw new Error(
    `argument "type" must be "point", "shape", "toggle" or "reset", got ${JSON.stringify(type)}`,
  );
}

export function actions(): GameActions {
  return {
    split_hypotenuse: {
      describe:
        "Measure the compass-and-straightedge cut of the hypotenuse with the real core and check that the split is unique. Optional A, B, C are { x, y } or [x, y] on the 500 x 450 board (y downward); A keeps C's row and B keeps C's column, so the right angle is at C, and names, hint, moves and explored are optional saved options. The action reports x, y, z against c - a, a + b - c and c - b, the three sums a = y + z, b = x + y, c = x + y + z, and the four constructed marks.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const targetX = f.c - f.a;
        const targetY = f.a + f.b - f.c;
        const targetZ = f.c - f.b;
        return {
          ...reading(C, s, f),
          uniqueSplit: {
            x: r6(f.x), y: r6(f.y), z: r6(f.z),
            targetX: r6(targetX), targetY: r6(targetY), targetZ: r6(targetZ),
            determinant: f.uniquenessDeterminant,
            matchesUniqueSolution:
              close(f.x, targetX, f.c) && close(f.y, targetY, f.c) && close(f.z, targetZ, f.c),
          },
          sums: {
            a: { fromYZ: r6(f.splitA), sideA: r6(f.a), holds: close(f.splitA, f.a, f.a) },
            b: { fromXY: r6(f.splitB), sideB: r6(f.b), holds: close(f.splitB, f.b, f.b) },
            c: { fromXYZ: r6(f.splitC), sideC: r6(f.c), holds: close(f.splitC, f.c, f.c) },
          },
          marks: { Ap: pt(g.Ap), Bp: pt(g.Bp), Aq: pt(g.Aq), Bq: pt(g.Bq) },
          tolerance: TOL,
          note: SPLIT_NOTE,
        };
      },
    },

    reduce_to_y_squared: {
      describe:
        "Check the page's three equations against the real core and show that they are the same statement. A, B, C, names, hint, moves and explored are optional and validated as in split_hypotenuse. The action reports both sides of the split Pythagorean equation, of y² = 2xz and of the secant product, their core residuals, the Pythagorean gap, and whether the residuals agree after cancellation.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f } = readState(C, args, "argument");
        const { x, y, z } = f;
        const scale = Math.max(1, f.c * f.c);
        const pythLeft = (y + z) ** 2 + (x + y) ** 2;
        const pythRight = (x + y + z) ** 2;
        const productLeft = (x + y) ** 2;
        const productRight = x * (x + 2 * (y + z));
        return {
          ...reading(C, s, f),
          equations: {
            splitPythagoras: equation(pythLeft, pythRight, f.equation1, scale),
            ySquaredIs2xz: equation(y * y, 2 * x * z, f.equation2, scale),
            secantProduct: equation(productLeft, productRight, f.equation3, scale),
            pythagoreanGap: {
              c2MinusA2PlusB2: sig(f.pythGap),
              holds: close(f.pythGap, 0, scale),
            },
          },
          allEquivalent:
            close(f.equation1 - f.equation2, 0, scale) &&
            close(f.equation3 - f.equation2, 0, scale),
          tolerance: scale * TOL,
          note: EQUATION_NOTE,
        };
      },
    },

    power_of_a_point: {
      describe:
        "Check the circle-centred-at-B picture that makes y² = 2xz unavoidable, using the real core. A, B, C, names, hint, moves and explored are optional and validated as in split_hypotenuse. The action reports ShowHint's five circle radii against x, z, x + y, y + z and y, the power c² - a² against b², and the secant product x(x + 2(y + z)) against (x + y)².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const scale = Math.max(1, f.c * f.c);
        const power = f.c * f.c - f.a * f.a;
        const product = f.x * (f.x + 2 * (f.y + f.z));
        return {
          ...reading(C, s, f),
          circles: g.circles.map((c) => {
            const target = targetRadius(c.name, f);
            return {
              name: c.name,
              center: pt(c.center),
              radius: r6(c.r),
              target: target === null ? null : r6(target),
              matchesTarget: target !== null && close(c.r, target, f.c),
            };
          }),
          circleAtB: { center: pt(s.B), radius: r6(f.a), radiusIsA: true },
          power: {
            powerOfA: r6(power),
            b2: r6(f.b * f.b),
            equalsB2: close(power, f.b * f.b, scale),
            secant: {
              near: r6(f.x),
              far: r6(f.x + 2 * (f.y + f.z)),
              product: r6(product),
              target: r6((f.x + f.y) ** 2),
            },
            productEqualsPower: close(product, power, scale),
          },
          tolerance: scale * TOL,
          note: POWER_NOTE,
        };
      },
    },

    drag_and_squares: {
      describe:
        "Apply one real applet move and re-measure the three outward squares and the right angle. Optional A, B, C, names, hint, moves and explored set the starting picture as in split_hypotenuse; type is 'point' (with name A, B or C and point [x, y] or { x, y }), 'shape' (with dx and dy), 'toggle' (with option names or hint) or 'reset', defaulting to dragging A rightwards. The action reports before and after corners, each square's four sides and area against c², a² and b², and whether the right angle at C survived.",
      args: '{"type":"point","name":"A","point":[340,270]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object with type and move details");
        const C = core();
        const { s: before, f: beforeFacts } = readState(C, args, "argument");
        const m = moveArg(args);
        const after = C.move(before, m);
        if (!after) throw new Error("the core refused that move");
        const afterFacts = C.facts(after);
        if (!afterFacts) throw new Error("the moved triangle has no finite construction");
        return {
          move: m,
          before: { ...reading(C, before, beforeFacts), squares: squares(beforeFacts) },
          after: { ...reading(C, after, afterFacts), squares: squares(afterFacts) },
          rightAngleKept: after.A.y === after.C.y && after.B.x === after.C.x,
          note: SQUARE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-ag state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  const { x, y, z } = f;
  const scale = Math.max(1, f.c * f.c);
  const power = f.c * f.c - f.a * f.a;
  const product = f.x * (f.x + 2 * (f.y + f.z));
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    names: s.names, hint: s.hint,
    moves: s.moves, explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, f),
      squares: squares(f),
      marks: { Ap: pt(g.Ap), Bp: pt(g.Bp), Aq: pt(g.Aq), Bq: pt(g.Bq) },
      circles: g.circles.map((c) => {
        const target = targetRadius(c.name, f);
        return {
          name: c.name,
          radius: r6(c.r),
          target: target === null ? null : r6(target),
          matchesTarget: target !== null && close(c.r, target, f.c),
        };
      }),
      equations: {
        splitPythagoras: equation((y + z) ** 2 + (x + y) ** 2, (x + y + z) ** 2, f.equation1, scale),
        ySquaredIs2xz: equation(y * y, 2 * x * z, f.equation2, scale),
        secantProduct: equation((x + y) ** 2, x * (x + 2 * (y + z)), f.equation3, scale),
        pythagoreanGap: { residual: sig(f.pythGap), holds: close(f.pythGap, 0, scale) },
      },
      power: {
        powerOfA: r6(power),
        b2: r6(f.b * f.b),
        equalsB2: close(power, f.b * f.b, scale),
        secantProduct: r6(product),
        productEqualsPower: close(product, power, scale),
      },
      note:
        POSITION_NOTE + SPLIT_NOTE + " " + EQUATION_NOTE + " " + POWER_NOTE + " " + SQUARE_NOTE,
    },
  };
}

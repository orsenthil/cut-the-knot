/*
 * run_game_logic actions and saved-position reader for Simpson Parrondo.
 *
 * Everything is computed with the game's real core
 * (simpson-parrondo/simpson-parrondo-core.js, copied into src/generated/cores/
 * at build time as cores["simpson-parrondo"]). The picture is one curve in the
 * unit square, x = (1 - y)^P / (y^P + (1 - y)^P), which is the fairness
 * boundary of game B of Parrondo's paradox for modulus P + 1: with p1 = x on
 * the horizontal axis (coin 1, tossed when the capital is a multiple of the
 * modulus) and p2 = y on the vertical axis (coin 2 otherwise), the game wins
 * above the curve and loses below it. The applet's counter starts at 3 while
 * the exponent P (Pow) starts at 2, and a press copies the counter's value
 * into Pow, so after the first press the drawn curve belongs to modulus
 * counter + 1, not counter: an off-by-one quirk kept from the applet. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface SimpsonState {
  modulus: number;
  pow: number;
  diagonal: boolean;
  tangent: boolean;
  A: Pt;
  B: Pt;
  probe: Pt | null;
  measured: boolean;
}

interface Ratio { foot: Pt; footData: Pt; alpha: number; beta: number; cross: number; }

interface SimpsonParrondoCoreType {
  VIEW: { width: number; height: number };
  RECT: { x: number; y: number; width: number; height: number };
  RANGE: { min: number; max: number };
  MOD0: number;
  POW0: number;
  SAMPLES: number;
  START: { A: Pt; B: Pt };
  clamp(v: number, lo: number, hi: number): number;
  fixX(t: number): number;
  fixY(t: number): number;
  reverseFixX(x: number): number;
  reverseFixY(y: number): number;
  toPixel(p: Pt): Pt;
  toData(q: Pt): Pt;
  curveX(y: number, p: number): number;
  graphPoints(p: number): Pt[];
  diagonal(): Pt[];
  tangent(p: number): Pt[];
  start(options?: { modulus?: number; pow?: number; diagonal?: boolean; tangent?: boolean; A?: Pt; B?: Pt; probe?: Pt }): SimpsonState;
  wrapCounter(value: number): number;
  stepCounter(state: SimpsonState, direction: number): SimpsonState;
  setModulus(state: SimpsonState, value: number): SimpsonState;
  withPoint(state: SimpsonState, name: string, point: Pt): SimpsonState;
  withOption(state: SimpsonState, name: string, on: boolean): SimpsonState;
  measure(state: SimpsonState, point?: Pt | null): SimpsonState;
  intersect(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt | null;
  findAltitude(m: Pt, a: Pt, b: Pt): Pt | null;
  ratio(state: SimpsonState): Ratio | null;
  format2(v: number): string;
  driftSign(p1: number, p2: number, modulus: number): number;
  sideOfCurve(point: Pt, p: number): number;
  result(state: SimpsonState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SimpsonParrondoCoreType => {
  const entry = (cores as unknown as Record<string, { SimpsonParrondoCore: SimpsonParrondoCoreType } | undefined>)["simpson-parrondo"];
  if (!entry?.SimpsonParrondoCore) {
    throw new Error(
      'the generated cores have no "simpson-parrondo" entry yet: add ' +
      '"simpson-parrondo/simpson-parrondo-core.js": ["SimpsonParrondoCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.SimpsonParrondoCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const roundPt = (p: Pt, f: (v: number) => number = r3): Pt => ({ x: f(p.x), y: f(p.y) });

const NOTE =
  "Unit square: x is p1 (coin 1's win chance, tossed when the capital is a multiple of the modulus) and y is p2 (coin 2's). " +
  "side is +1 above the curve (game B wins), 0 on it and -1 below (loses); gameB is the same verdict from the drift formula " +
  "for modulus curveModulus = pow + 1. curveXAtPointY is the curve's x at each point's height. weights (alpha, beta with " +
  "foot = alpha*A + beta*B) are printed only after a click, because the applet computes them for the measured perpendicular. " +
  "The counter quirk: Modulus starts at 3 while Pow starts at 2, and a counter press copies its value into Pow, so the drawn " +
  "curve is the fair curve for modulus pow + 1; counterMatchesCurve says whether the counter and the exponent agree.";

const unit = (v: number, name: string): number => {
  if (v < 0 || v > 1) throw new Error(`argument "${name}" must be between 0 and 1, got ${v}`);
  return v;
};

const positive = (v: number, name: string): number => {
  if (!(v > 0)) throw new Error(`argument "${name}" must be a positive number, got ${v}`);
  return v;
};

const counterValue = (C: SimpsonParrondoCoreType, v: number, name = "modulus"): number => {
  if (!Number.isInteger(v) || v < C.RANGE.min || v > C.RANGE.max) {
    throw new Error(`argument "${name}" must be a whole number from ${C.RANGE.min} to ${C.RANGE.max}, got ${v}`);
  }
  return v;
};

const unitPoint = (v: unknown, name: string): Pt => {
  if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
    throw new Error(`argument "${name}" must be a point { x, y } with finite numbers, got ${JSON.stringify(v)}`);
  }
  const p = v as Json;
  return { x: unit(p.x as number, `${name}.x`), y: unit(p.y as number, `${name}.y`) };
};

export function actions(): GameActions {
  return {
    curve_at: {
      describe:
        "The fairness curve x = (1-y)^P / (y^P + (1-y)^P) at height y for curve exponent P (the fair curve of game B with modulus P+1), plus the side a point lies on: +1 above the curve (game B wins), 0 on it, -1 below (loses).",
      args: '{ "y": 0.1, "pow": 2, "point": { "x": 0.74, "y": 0.1 } }',
      run: (args) => {
        const C = core();
        const y = unit(num(args, "y"), "y");
        const pow = positive(num(args, "pow", C.POW0), "pow");
        const raw = args["point"];
        const point = raw === undefined || raw === null ? null : unitPoint(raw, "point");
        return {
          pow,
          modulus: pow + 1,
          y,
          x: r6(C.curveX(y, pow)),
          point: point ? roundPt(point, r6) : null,
          side: point ? C.sideOfCurve(point, pow) : null,
          driftSign: point ? C.driftSign(point.x, point.y, pow + 1) : null,
        };
      },
    },

    weights: {
      describe:
        "Drop a perpendicular from the probe point M onto the line AB and return the two numbers the applet prints beside it: the weights alpha and beta with foot F = alpha*A + beta*B. The core computes them in the applet's pixel frame, so they depend on the 400x300 canvas and its margins.",
      args: '{ "A": { "x": 0.5, "y": 0.5 }, "B": { "x": 0.74, "y": 0.1 }, "probe": { "x": 0.2, "y": 0.8 } }',
      run: (args) => {
        const C = core();
        const A = unitPoint(args["A"] ?? C.START.A, "A");
        const B = unitPoint(args["B"] ?? C.START.B, "B");
        const probe = unitPoint(args["probe"], "probe");
        let s = C.start();
        s = C.withPoint(s, "A", A);
        s = C.withPoint(s, "B", B);
        s = C.measure(s, probe);
        const ratio = C.ratio(s);
        if (!ratio) {
          return {
            A: roundPt(A), B: roundPt(B), probe: roundPt(probe),
            weights: null,
            why: "No perpendicular here: A and B are too close together, or line AB passes through the corner the applet guards against.",
          };
        }
        return {
          A: roundPt(A), B: roundPt(B), probe: roundPt(probe),
          foot: roundPt(ratio.foot),
          footInData: roundPt(ratio.footData, r6),
          weights: { alpha: r6(ratio.alpha), beta: r6(ratio.beta), sum: r6(ratio.alpha + ratio.beta) },
        };
      },
    },

    counter_press: {
      describe:
        "One press of the Modulus counter (direction 1 for +, -1 for -): shows the wrap between 3 and 20 and the applet's quirk that the counter's new value is copied into the curve exponent P, so the curve becomes the fair curve for modulus counter+1.",
      args: '{ "modulus": 3, "pow": 2, "direction": 1 }',
      run: (args) => {
        const C = core();
        const modulus = counterValue(C, num(args, "modulus", C.MOD0));
        const pow = positive(num(args, "pow", C.POW0), "pow");
        const dir = num(args, "direction", 1);
        if (dir !== 1 && dir !== -1) throw new Error(`argument "direction" must be 1 (up) or -1 (down), got ${dir}`);
        const before = C.start({ modulus, pow });
        const after = C.stepCounter(before, dir);
        return {
          direction: dir === 1 ? "up" : "down",
          before: { modulus: before.modulus, pow: before.pow, curveModulus: before.pow + 1 },
          after: { modulus: after.modulus, pow: after.pow, curveModulus: after.pow + 1 },
          counterMatchesCurve: after.modulus === after.pow + 1,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Simpson Parrondo state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Simpson Parrondo position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Simpson Parrondo position: ${why}`);
  };

  const modulus = finite(state.modulus) ? state.modulus : NaN;
  if (!Number.isInteger(modulus) || modulus < C.RANGE.min || modulus > C.RANGE.max) {
    bad(`"modulus" must be a whole number from ${C.RANGE.min} to ${C.RANGE.max}, got ${JSON.stringify(state.modulus)}`);
  }
  const pow = finite(state.pow) ? state.pow : NaN;
  if (!(pow > 0)) bad(`"pow" must be a positive number, got ${JSON.stringify(state.pow)}`);

  const bool = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  const diagonal = bool("diagonal");
  const tangent = bool("tangent");
  const measured = bool("measured");

  const point = (key: string, nullable: boolean): Pt | null => {
    const v = state[key];
    if (nullable && (v === null || v === undefined)) return null;
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point { x, y } with finite numbers, got ${JSON.stringify(v)}`);
    const p = v as Json;
    const x = p.x as number;
    const y = p.y as number;
    if (x < 0 || x > 1 || y < 0 || y > 1) bad(`"${key}" must lie in the unit square, got ${JSON.stringify(v)}`);
    return { x, y };
  };
  const A = point("A", false) as Pt;
  const B = point("B", false) as Pt;
  const probe = point("probe", true);

  const s: SimpsonState = { modulus, pow, diagonal, tangent, A, B, probe, measured };
  const ratio = C.ratio(s);
  const curveModulus = pow + 1;
  const side = (p: Pt | null): number | null => (p ? C.sideOfCurve(p, pow) : null);
  const drift = (p: Pt | null): number | null => (p ? C.driftSign(p.x, p.y, curveModulus) : null);
  const curveAt = (p: Pt | null): number | null => (p ? r6(C.curveX(p.y, pow)) : null);

  return {
    valid: true,
    modulus,
    pow,
    curveModulus,
    counterMatchesCurve: modulus === curveModulus,
    diagonal,
    tangent,
    A: roundPt(A),
    B: roundPt(B),
    probe: probe ? roundPt(probe) : null,
    measured,
    curveXAtPointY: { A: curveAt(A), B: curveAt(B), probe: curveAt(probe) },
    side: { A: side(A), B: side(B), probe: side(probe) },
    gameB: { A: drift(A), B: drift(B), probe: drift(probe) },
    weights: ratio
      ? {
          alpha: r6(ratio.alpha),
          beta: r6(ratio.beta),
          sum: r6(ratio.alpha + ratio.beta),
          foot: roundPt(ratio.foot),
          footInData: roundPt(ratio.footData, r6),
        }
      : null,
    explored: C.result(s) === "done",
    result: null,
    finished: null,
    note: NOTE,
  };
}

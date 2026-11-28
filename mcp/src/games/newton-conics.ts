/*
 * run_game_logic actions and saved-position reader for Newton Conics.
 *
 * A point P slides on the fixed line PQ. The ray from A through P is turned by
 * angleA and the ray from B through P by angleB; their crossing X is sampled.
 * Two homographic pencils meet on a conic through both vertices A and B, except
 * when both turns are whole half-turns (multiples of 180 degrees): then line AB
 * corresponds to itself and the crossings collapse onto PQ. Every number below
 * comes from the game's real core (newton-conics/ in the site), copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 *
 * This is Newton's *construction of conics*. It is not the Newton line theorem
 * about the incircle of a tangential quadrilateral (the NewtonTheorem applet).
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["newton-conics"].NewtonConicsCore;

type Point = { x: number; y: number };

const round = (v: number) => Math.round(v * 1e6) / 1e6;
/** JSON has no NaN or Infinity: the core uses both for points off the board. */
const safe = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? round(v) : null);
const isPoint = (v: unknown): v is Point => {
  if (!v || typeof v !== "object") return false;
  const p = v as Json;
  return Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y));
};
const point = (v: unknown, label: string): Point => {
  if (!isPoint(v)) throw new Error(`${label} must have numeric x and y`);
  return { x: Number((v as Json).x), y: Number((v as Json).y) };
};
const cleanPoint = (v: unknown): Point | null => (isPoint(v)
  ? { x: Number((v as Json).x), y: Number((v as Json).y) }
  : null);
const shownPoint = (v: unknown): Point | null => {
  const p = cleanPoint(v);
  return p ? { x: round(p.x), y: round(p.y) } : null;
};

/** The applet's two spin boxes accept only whole degrees from 0 to 360. */
function readAngle(args: Json, key: string, fallback: number): number {
  const C = core();
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < C.ANGLE_MIN || n > C.ANGLE_MAX) {
    throw new Error(`${key} must be a whole number of degrees from ${C.ANGLE_MIN} to ${C.ANGLE_MAX}`);
  }
  return n;
}

/** Rebuild a core state from validated arguments, with a deterministic start. */
function readState(args: Json) {
  const C = core();
  const width = num(args, "width", C.VIEW.width);
  const height = num(args, "height", C.VIEW.height);
  if (width <= 0 || height <= 0) throw new Error("width and height must be positive");
  let s = C.start({
    width, height,
    angleA: readAngle(args, "angleA", C.DEFAULT_A),
    angleB: readAngle(args, "angleB", C.DEFAULT_B),
    rng: () => 0.25,
  });
  for (const key of ["P", "Q", "A", "B"] as const) {
    if (args[key] !== undefined) s = { ...s, [key]: point(args[key], key) };
  }
  return s;
}

/** How many positions of P to sample; the page's Trace path button uses 72. */
function sampleCount(args: Json): number {
  const n = Math.trunc(num(args, "samples", 72));
  if (n < 8 || n > 2000) throw new Error("samples must be a whole number from 8 to 2000");
  return n;
}

/** Angle pairs to compare, each a pair of whole degrees from 0 to 360. */
function anglePairs(args: Json): number[][] {
  const fallback = [[30, 60], [180, 60], [180, 180], [360, 0]];
  if (args.pairs === undefined) return fallback;
  if (!Array.isArray(args.pairs) || args.pairs.length === 0) {
    throw new Error("pairs must be a non-empty array of [angleA, angleB]");
  }
  return args.pairs.map((entry: unknown, i: number) => {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new Error(`pairs[${i}] must be [angleA, angleB]`);
    }
    const a = num({ v: entry[0] }, "v");
    const b = num({ v: entry[1] }, "v");
    if (!Number.isInteger(a) || !Number.isInteger(b)) {
      throw new Error(`pairs[${i}] angles must be whole degrees`);
    }
    const C = core();
    if (a < C.ANGLE_MIN || a > C.ANGLE_MAX || b < C.ANGLE_MIN || b > C.ANGLE_MAX) {
      throw new Error(`pairs[${i}] angles must be from ${C.ANGLE_MIN} to ${C.ANGLE_MAX} degrees`);
    }
    return [a, b];
  });
}

export function actions(): GameActions {
  return {
    conic_from_pencils: {
      describe:
        "With P sliding on line PQ, turn the ray from A through P by angleA and the ray from B through P by angleB (whole degrees 0..360); the core samples where the two rays meet and fits a conic to crossings of the homographic pencils. Returns the fit residuals, discriminant and whether the conic passes through both fixed vertices A and B — Newton's construction of conics, not the Newton line theorem of a tangential quadrilateral.",
      args: '{ "angleA": 30, "angleB": 60, "samples": 72 }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const n = sampleCount(args);
        const drawn = C.tracePath(s, n);          // the full trail the page can show
        const v = C.classify(drawn);               // the page's claim, checked on that trail
        const atP = C.compute(s);                  // the two generating rays at P
        const disc = v.discriminant;
        const conicType = v.kind === "conic" && typeof disc === "number" && Number.isFinite(disc)
          ? (disc < 0 ? "ellipse" : disc > 0 ? "hyperbola" : "parabola")
          : "line (degenerate)";
        const note = v.passes
          ? v.kind === "line"
            ? "Both turns are half-turns, so line AB corresponds to itself: every crossing stays on PQ. That is the degenerate exception, not a proper conic."
            : `The crossings of the two homographic pencils lie on a conic through A and B (worst residual ${safe(v.maxResidual)}, vertices ${safe(v.throughA)} and ${safe(v.throughB)} units from the fitted curve).`
          : "Not enough usable crossings to confirm the claim yet: move P or draw a longer trail, then check again.";
        return {
          angleA: s.angleA, angleB: s.angleB,
          linePQ: { P: s.P, Q: s.Q },
          vertices: { A: s.A, B: s.B },
          generatingRays: {
            fromA: { pivot: s.A, turnedEndpoint: shownPoint(atP.rayA.q) },
            fromB: { pivot: s.B, turnedEndpoint: shownPoint(atP.rayB.q) },
          },
          crossingAtP: shownPoint(atP.X),
          crossings: v.count,
          sampleCrossings: drawn.trace.slice(0, 5).map(shownPoint),
          kind: v.kind,
          degenerate: v.degenerate,
          conicThroughBothVertices: v.passes === true,
          maxResidual: safe(v.maxResidual),
          distanceFromA: safe(v.throughA),
          distanceFromB: safe(v.throughB),
          discriminant: safe(v.discriminant),
          conicType,
          note,
        };
      },
    },

    half_turn_degeneracy: {
      describe:
        "When both turn angles are whole half-turns (multiples of 180 degrees), line AB corresponds to itself and the crossings collapse onto PQ; the core checks this for each supplied [angleA, angleB] pair and reports conic-through-A-and-B versus line. Pass pairs [[30,60],[180,60],[180,180],[360,0]] to compare a normal conic, a one-sided half-turn (still a conic) and two collapses — Newton's conic construction, not the Newton line theorem of the tangential quadrilateral.",
      args: '{ "samples": 72 }',
      run: (args) => {
        const C = core();
        const base = readState(args);
        const n = sampleCount(args);
        const cases = anglePairs(args).map(([a, b]) => {
          const s = C.tracePath(C.setAngles(base, a, b), n);
          const v = C.classify(s);
          return {
            angleA: a, angleB: b,
            bothHalfTurns: a % 180 === 0 && b % 180 === 0,
            crossings: v.count,
            kind: v.kind,
            degenerate: v.degenerate,
            passes: v.passes === true,
            maxResidual: safe(v.maxResidual),
            distanceFromA: safe(v.throughA),
            distanceFromB: safe(v.throughB),
          };
        });
        const collapsed = cases.filter((c) => c.bothHalfTurns);
        return {
          linePQ: { P: base.P, Q: base.Q },
          vertices: { A: base.A, B: base.B },
          cases,
          note: collapsed.every((c) => c.passes && c.kind === "line")
            ? "With both angles a multiple of 180 degrees every turned ray is still the original line, so the crossing is just P and the trail lies on PQ. Turning only one ray leaves homographic pencils and a conic through A and B."
            : "The sampled trail did not confirm every half-turn case; draw a longer trail with more samples and try again.",
        };
      },
    },
  };
}

/** What the core says about the picture the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Newton Conics state version ${stateVersion}`);
  const C = core();
  const trail = Array.isArray(state.trace)
    ? state.trace.map(cleanPoint).filter((p): p is Point => p !== null)
    : [];
  const here = {
    ...readState(state),
    trace: trail,
    names: state.names === true,
    showAngles: state.showAngles === true,
  };
  const g = C.compute(here);
  const v = C.classify(here);
  const note = v.passes
    ? v.kind === "line"
      ? "Both turns are whole half-turns, so line AB corresponds to itself and the trail lies on PQ: the degenerate case the page warns about."
      : "The saved crossings fit a conic through both vertices: the intersections of homographic pencils, as in Newton's construction of conics (not the Newton line theorem)."
    : "Not enough crossings saved yet: press Trace path on the page to draw more, then check.";
  return {
    stateVersion,
    saved: {
      P: here.P, Q: here.Q, A: here.A, B: here.B,
      angleA: here.angleA, angleB: here.angleB,
      names: here.names, showAngles: here.showAngles,
      trailPoints: trail.length,
    },
    reading: {
      crossingAtP: shownPoint(g.X),
      kind: v.kind,
      degenerate: v.degenerate,
      conicThroughBothVertices: v.passes === true,
      bothHalfTurns: here.angleA % 180 === 0 && here.angleB % 180 === 0,
      maxResidual: safe(v.maxResidual),
      distanceFromA: safe(v.throughA),
      distanceFromB: safe(v.throughB),
      discriminant: safe(v.discriminant),
      describe: C.describe(here),
      note,
    },
  };
}

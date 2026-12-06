/*
 * Actions and saved-position reader for Square In Chair. Every figure comes
 * from the page's core (copied into src/generated at build time). The saved
 * inputs are the three corners; lengths and the copy's offset are worked out
 * again from them. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { A: P; B: P; C: P; angle: number };
type Fig = {
  A: P; B: P; C: P; M: P; R: P; S: P; F: P; K: P;
  a: number; b: number; c: number; side: number; crossS: P | null; crossR: P | null;
  flat: boolean; shift: number; centroid: P;
};
type Core = {
  WIDTH: number; HEIGHT: number; SNAP: number; SHORT: number; MARGIN: number;
  start(): S; computeC(A: P, B: P, angle: number): P; orientation(A: P, B: P, C: P): number;
  dragVertex(s: S, name: string, p: P): S | null; translate(s: S, dx: number, dy: number): S | null;
  bringTogether(s: S): S; centroid(s: S): P; figure(s: S): Fig; result(s: S): string | null;
  cross(p: P, q: P, u: P, v: P): P | null; dist(a: P, b: P): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquareInChairCore: Core }>)["square-in-chair"].SquareInChairCore;

const r2 = (v: number): number => Math.round(v * 100) / 100;
const pt = (p: P): P => ({ x: r2(p.x), y: r2(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* Saved corners are rounded to 0.01, so a value this close to a threshold can fall on either side. */
const SLACK = 0.02;
/* A and B are dropped on the board, but sliding the whole triangle can carry them well off it. */
const REACH = 1500;

function point(v: unknown, label: string): P {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    throw new Error(`${label} must be a point {x, y} with finite numbers`);
  }
  return { x, y };
}

/** The opening triangle, or one built from A, B and the angle at A (degrees) where given. */
function readTriangle(c: Core, args: Json): S {
  const s = c.start();
  const corner = (key: "A" | "B"): P => {
    if (args[key] === undefined) return s[key];
    const p = point(args[key], key);
    if (p.x < c.MARGIN || p.x > c.WIDTH - c.MARGIN || p.y < c.MARGIN || p.y > c.HEIGHT - c.MARGIN) {
      throw new Error(`${key} must be on the board: x ${c.MARGIN}..${c.WIDTH - c.MARGIN}, y ${c.MARGIN}..${c.HEIGHT - c.MARGIN}`);
    }
    return p;
  };
  const A = corner("A"), B = corner("B");
  const degrees = num(args, "angleA", (s.angle * 180) / Math.PI);
  if (degrees < 0 || degrees > 90) throw new Error('"angleA" must be 0..90 degrees');
  const angle = (degrees * Math.PI) / 180;
  return { A, B, C: c.computeC(A, B, angle), angle };
}

/** Where AK meets BF, and where that sits against the altitude from C. */
function meeting(c: Core, f: Fig) {
  const X = f.flat ? null : c.cross(f.A, f.K, f.B, f.F);
  if (!X) return null;
  const ux = (f.B.x - f.A.x) / f.c, uy = (f.B.y - f.A.y) / f.c;
  return {
    point: pt(X),
    distanceFromC: r2(c.dist(f.C, X)),
    distanceOffTheAltitudeFromC: r2(Math.abs((X.x - f.C.x) * ux + (X.y - f.C.y) * uy)),
  };
}

function picture(c: Core, s: S, together?: boolean, flat?: boolean) {
  const f = c.figure(s);
  const isFlat = flat ?? f.flat;
  const shift = together === undefined ? f.shift : together ? 0 : f.shift || c.WIDTH - 2 * f.centroid.x;
  const isTogether = shift === 0;
  const noTriangle = f.c < c.SHORT;
  const real = !isFlat;
  let note: string;
  if (isFlat) {
    note = noTriangle
      ? "All three corners are in one spot, so there is no triangle and no square. Drag A or B away."
      : "The triangle is flat: one of its short sides has (almost) no length, so there is no square. Drag C round to open it up.";
    if (isTogether) note += " The copy is already on top of the original, but a flat picture does not count as finished.";
  } else if (isTogether) {
    note = "The two drawings lie on each other. The lines AK and BF of the copy cross the short sides BC and AC at S and R, " +
      "two corners of the square CRMS inside the triangle, whose fourth corner M is on the long side AB. " +
      "CR = CS = ab/(a+b), with a = BC and b = AC.";
  } else {
    const way = shift > 0 ? "right" : "left";
    note = `The copy is ${r2(Math.abs(shift))} units to the ${way} of the triangle. The copy mirrors the triangle's ` +
      `distance from the edge, so sliding the whole triangle ${r2(Math.abs(shift) / 2)} units ${way}, to the middle, ` +
      "makes the two drawings meet. The Bring together button does the same.";
  }
  return {
    corners: { A: pt(f.A), B: pt(f.B), C: pt(f.C) },
    legs: { a_BC: r2(f.a), b_AC: r2(f.b), hypotenuse_AB: r2(f.c) },
    angleAtADegrees: real ? r2((Math.atan2(f.a, f.b) * 180) / Math.PI) : null,
    flat: isFlat,
    together: isTogether,
    finished: isTogether && real,
    copyOffset: r2(shift),
    slideNeeded: r2(shift / 2),
    square: real
      ? {
          side_ab_over_a_plus_b: r2(f.side), M: pt(f.M), R: pt(f.R), S: pt(f.S),
          CS_whereAKcrossesBC: f.crossS ? r2(c.dist(f.C, f.crossS)) : null,
          CR_whereBFcrossesAC: f.crossR ? r2(c.dist(f.C, f.crossR)) : null,
        }
      : null,
    raftersMeet: meeting(c, f),
    note,
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    picture: {
      describe: "Draw a right triangle from corners A and B (board 600 by 360, y downwards) and the angle at A in degrees; anything left out comes from the opening picture. Reports the legs, the inside square CRMS, where the copy's lines AK and BF cross the legs, and how far the copy is from the original.",
      args: '{ "A": {"x":100,"y":260}, "B": {"x":300,"y":260}, "angleA": 40 }',
      run: (args) => picture(c, readTriangle(c, args)),
    },
    move_corner: {
      describe: 'Drag one corner ("A", "B" or "C") of the opening triangle, or of one given by A, B and angleA, to a point, as the page does. A or B move freely and keep the angle at A; C slides on the circle with diameter AB, and A and B swap names if it crosses AB.',
      args: '{ "corner": "C", "to": {"x":100,"y":100} }',
      run: (args) => {
        const name = args.corner;
        if (name !== "A" && name !== "B" && name !== "C") throw new Error('"corner" must be "A", "B" or "C"');
        const next = c.dragVertex(readTriangle(c, args), name, point(args.to, "to"));
        if (!next) throw new Error("that drag is not possible");
        return picture(c, next);
      },
    },
    slide: {
      describe: "Slide the whole triangle (the opening one, or one given by A, B and angleA) by dx and dy board units. Its centre is kept on the board. The copy moves the opposite way sideways, so the gap changes by twice the slide.",
      args: '{ "dx": 100, "dy": 0 }',
      run: (args) => {
        const next = c.translate(readTriangle(c, args), num(args, "dx"), num(args, "dy", 0));
        if (!next) throw new Error("that slide is not possible");
        return picture(c, next);
      },
    },
    square_from_legs: {
      describe: "For a right triangle with legs a = BC and b = AC, compute the side of the inside square, and check it against where the lines AK and BF actually cross the legs and where they meet each other (on the altitude from C).",
      args: '{ "a": 60, "b": 120 }',
      run: (args) => {
        const a = num(args, "a"), b = num(args, "b");
        if (a < c.SHORT || b < c.SHORT || a > 10000 || b > 10000) throw new Error(`"a" and "b" must be ${c.SHORT}..10000`);
        const C = { x: 0, y: 0 };
        const f = c.figure({ A: { x: 0, y: b }, B: { x: a, y: 0 }, C, angle: Math.atan2(a, b) });
        const h = (a * b) / f.c;
        return {
          a, b, hypotenuse: r2(f.c), squareSide: r2(f.side),
          CS_whereAKcrossesBC: f.crossS ? r2(c.dist(C, f.crossS)) : null,
          CR_whereBFcrossesAC: f.crossR ? r2(c.dist(C, f.crossR)) : null,
          shareOfLegA: r2(f.side / a), shareOfLegB: r2(f.side / b),
          altitudeFromC: r2(h), raftersMeet: meeting(c, f), expectedMeetingDistance_hc_over_h_plus_c: r2((h * f.c) / (h + f.c)),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square In Chair state version ${stateVersion}`);
  const c = core();
  const saved = (key: "A" | "B" | "C"): P => {
    const v = state[key];
    if (!isPlain(v)) throw new Error(`saved ${key} must be a point {x, y}`);
    return point(v, `saved ${key}`);
  };
  const A = saved("A"), B = saved("B"), C = saved("C");
  for (const [key, p] of [["A", A], ["B", B]] as const) {
    if (p.x < -REACH || p.x > c.WIDTH + REACH || p.y < -REACH || p.y > c.HEIGHT + REACH) {
      throw new Error(`saved ${key} is farther from the board than the page can carry it`);
    }
  }
  for (const key of ["names", "together", "flat"] as const) {
    if (typeof state[key] !== "boolean") throw new Error(`saved ${key} must be true or false`);
  }
  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  if (Math.abs(c.dist(mid, C) - c.dist(A, B) / 2) > SLACK) {
    throw new Error("saved C does not make a right angle with A and B");
  }
  const s: S = { A, B, C, angle: Math.atan2(c.dist(B, C), c.dist(A, C)) };
  const f = c.figure(s);
  if (!f.flat && c.orientation(A, B, C) === 1) throw new Error("saved C is on the side of AB where the page renames A and B");

  const rawShift = c.WIDTH - 2 * f.centroid.x;
  let together = f.shift === 0;
  if (Math.abs(Math.abs(rawShift) - c.SNAP) <= SLACK) together = state.together as boolean;
  else if (state.together !== together) throw new Error("saved together does not match the saved corners");
  let flat = f.flat;
  if (Math.abs(Math.min(f.a, f.b) - c.SHORT) <= SLACK) flat = state.flat as boolean;
  else if (state.flat !== flat) throw new Error("saved flat does not match the saved corners");

  return { stateVersion, namesShown: state.names, ...picture(c, s, together, flat) };
}

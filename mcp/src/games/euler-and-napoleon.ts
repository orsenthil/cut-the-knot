/*
 * run_game_logic actions and saved-position reader for Euler and Napoleon.
 *
 * Everything is worked out by the game's real core
 * (euler-and-napoleon/euler-and-napoleon-core.js). Its figure() puts an
 * equilateral triangle BCA'' on side BC, with centre A', finds the Fermat
 * point F where AA'', BB'', CC'' cross, and the centroids G of ABC and G' of
 * BCF. The claim of the page is that G, A', G' are in line: A'G' is the Euler
 * line of BCF. Calling figure() with B and C swapped builds all three
 * equilateral triangles on the other sides, which gives the other Fermat
 * point and its line. Coordinates are board units with y downwards. This is a
 * picture to explore: there is no win or loss. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
type Name = "A" | "B" | "C";
interface Corners { A: Pt; B: Pt; C: Pt; }
interface State extends Corners { names: boolean; }

interface Figure {
  A2: Pt; B2: Pt; C2: Pt; A1: Pt; M: Pt; G: Pt;
  F: Pt | null; G1: Pt | null;
  radius: number; turn: number;
}

interface CoreType {
  START: Corners;
  VIEW: { x: number; y: number; width: number; height: number };
  MARGIN: number;
  NAMES: Name[];
  FREEZE: number;
  dist(p: Pt, q: Pt): number;
  start(options?: { points?: Corners; names?: boolean }): State;
  figure(state: Corners): Figure;
  span(p: Pt, q: Pt, r: Pt): [Pt, Pt];
  describe(state: Corners): { frozen: boolean; flat: boolean; outward: boolean; fermatAt: Name | null };
}

/* Cast through Record so this file typechecks with or without the generated entry. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { EulerAndNapoleonCore: CoreType } | undefined>)["euler-and-napoleon"];
  if (!entry?.EulerAndNapoleonCore) {
    throw new Error('the generated cores have no "euler-and-napoleon" entry: add it in scripts/build-index.mjs and rebuild');
  }
  return entry.EulerAndNapoleonCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A corner {x, y} inside the part of the board where the page keeps corners. */
function corner(C: CoreType, raw: unknown, what: string): Pt {
  if (!isPlain(raw) || typeof raw.x !== "number" || !Number.isFinite(raw.x) ||
      typeof raw.y !== "number" || !Number.isFinite(raw.y)) {
    throw new Error(`${what} must be a point {"x": number, "y": number}, got ${JSON.stringify(raw)}`);
  }
  const left = C.VIEW.x + C.MARGIN, right = C.VIEW.x + C.VIEW.width - C.MARGIN;
  const top = C.VIEW.y + C.MARGIN, bottom = C.VIEW.y + C.VIEW.height - C.MARGIN;
  const slack = 1e-6;
  if (raw.x < left - slack || raw.x > right + slack || raw.y < top - slack || raw.y > bottom + slack) {
    throw new Error(`${what} is off the board: x must be ${left} to ${right} and y ${top} to ${bottom}, got (${raw.x}, ${raw.y})`);
  }
  return { x: raw.x, y: raw.y };
}

/** Corners from action arguments; any left out stays at the page's start. */
function argCorners(C: CoreType, args: Json): State {
  const points = C.start();
  for (const n of C.NAMES) {
    if (args[n] !== undefined && args[n] !== null) points[n] = corner(C, args[n], `argument "${n}"`);
  }
  return points;
}

/** How far the middle one of three points is from the line through the outer two. */
function offLine(C: CoreType, p: Pt, q: Pt, r: Pt): number | null {
  const [a, b] = C.span(p, q, r);
  const long = C.dist(a, b);
  if (long < 1e-6) return null;
  const third = [p, q, r].find((v) => v !== a && v !== b) ?? p;
  return Math.abs((b.x - a.x) * (third.y - a.y) - (b.y - a.y) * (third.x - a.x)) / long;
}

/** F is (nearly) the apex A'', so BCF is equilateral and A', G' coincide: no Euler line. */
function isEquilateralBCF(C: CoreType, f: Figure): boolean {
  return !!f.G1 && C.dist(f.A1, f.G1) < 0.05;
}

/** The angle at F between FB and FC, or null when F is on B or C. */
function angleSeeingBC(C: CoreType, F: Pt, B: Pt, Cc: Pt): number | null {
  const u = C.dist(F, B), v = C.dist(F, Cc);
  if (u < 1.5 || v < 1.5) return null;
  const cos = ((B.x - F.x) * (Cc.x - F.x) + (B.y - F.y) * (Cc.y - F.y)) / (u * v);
  return r6((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI);
}

/** One Fermat point and its line, from the core's figure of these corners. */
function lineOf(C: CoreType, s: Corners) {
  const f = C.figure(s);
  const equilateral = isEquilateralBCF(C, f);
  // No line to measure when F is missing, BCF is equilateral, or two corners of BCF coincide.
  const squashed = !!f.F && (C.dist(f.F, s.B) < 1.5 || C.dist(f.F, s.C) < 1.5 || C.dist(s.B, s.C) < 1.5);
  const off = f.F && f.G1 && !equilateral && !squashed ? offLine(C, f.G, f.A1, f.G1) : null;
  return {
    apex: pt(f.A2),
    apexCentre: pt(f.A1),
    circleRadius: r6(f.radius),
    fermatPoint: f.F ? pt(f.F) : null,
    centroidBCF: f.G1 ? pt(f.G1) : null,
    angleBFCDegrees: f.F ? angleSeeingBC(C, f.F, s.B, s.C) : null,
    triangleBCFEquilateral: f.F ? equilateral : null,
    distanceOfGFromLine: off === null ? null : r6(off),
    passesThroughG: off === null ? null : off < 1e-3,
  };
}

function reading(C: CoreType, s: Corners) {
  const d = C.describe(s);
  const f = C.figure(s);
  const line = lineOf(C, s);
  const note = d.frozen
    ? `There is no point F here (A is within ${C.FREEZE} units of the apex A'', or the three lines do not cross), so triangle BCF and its Euler line are not defined. Move a corner.`
    : d.fermatAt === "B" || d.fermatAt === "C" || (d.fermatAt === "A" && d.flat)
      ? `F is on corner ${d.fermatAt}, and triangle BCF is (nearly) squashed flat, so it has no proper Euler line.`
      : isEquilateralBCF(C, f)
        ? "F is (nearly) on the apex A'', so BCF is equilateral: its circumcentre and centroid coincide and it has no Euler line of its own. This happens when AA'' is parallel to BC."
        : "A' is the circumcentre of BCF and G' its centroid, so A'G' is the Euler line of BCF. GA' is parallel to AA'' (both cut from M in the ratio 1 : 2), and F lies on AA'', so G, A' and G' are in line." +
        (d.fermatAt === "A" ? " F is on corner A, so BCF is (nearly) ABC itself." : "");
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    midpointBC: pt(f.M),
    centroidABC: pt(f.G),
    ...line,
    flat: d.flat,
    equilateralPointsOutward: d.flat ? null : d.outward,
    fermatPointOnCorner: d.fermatAt,
    explanation: note,
  };
}

export function actions(): GameActions {
  return {
    euler_line: {
      describe:
        "For corners A, B, C (board units, y downwards; any left out stays at the page's start) report the apex A'' and centre A' of the equilateral triangle on BC, the Fermat point F, the centroids G of ABC and G' of BCF, and how far G is from the Euler line of BCF.",
      args: '{ "A": { "x": 300, "y": 60 }, "B": { "x": 430, "y": 300 }, "C": { "x": 170, "y": 300 } }',
      run: (args) => {
        const C = core();
        return reading(C, argCorners(C, args));
      },
    },
    both_fermat_points: {
      describe:
        "For corners A, B, C (as in euler_line) give both Fermat points, from equilateral triangles on either side, and check that the Euler line of BCF passes through G for each of them.",
      args: '{ "A": { "x": 300, "y": 60 } }',
      run: (args) => {
        const C = core();
        const s = argCorners(C, args);
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          centroidABC: pt(C.figure(s).G),
          shownOnThePage: lineOf(C, s),
          theOtherOne: lineOf(C, { A: s.A, B: s.C, C: s.B }),
          note: "The page draws one of the two at a time; dragging A across side BC turns the equilateral triangles the other way, which shows the second. A null entry means that point or its line is not defined for these corners.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Euler and Napoleon state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error('saved Euler and Napoleon position must be an object with corners "A", "B", "C" and "names"');
  }
  const C = core();
  const names = state.names;
  if (typeof names !== "boolean") {
    throw new Error(`saved Euler and Napoleon position "names" must be true or false, got ${JSON.stringify(names)}`);
  }
  const s: Corners = {
    A: corner(C, state.A, 'saved Euler and Napoleon position "A"'),
    B: corner(C, state.B, 'saved Euler and Napoleon position "B"'),
    C: corner(C, state.C, 'saved Euler and Napoleon position "C"'),
  };
  return {
    stateVersion,
    namesShown: names,
    cornersMovedFromStart: C.NAMES.filter((n) => C.dist(s[n], C.START[n]) > 1e-6),
    ...reading(C, s),
  };
}

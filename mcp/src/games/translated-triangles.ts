/*
 * run_game_logic actions and saved-position reader for Translated Triangles.
 *
 * The real core is translated-triangles/translated-triangles-core.js (global
 * TranslatedTrianglesCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 board, y down. See _shared.ts for the module shape.
 *
 * In triangle ABC the midpoints D, E, F cut off three corner triangles AEF,
 * FDB, ECD, each a slide of the previous one. A centre (incenter,
 * circumcenter, centroid, orthocenter) goes along with the slide, so the three
 * incenters form a triangle S and the three circumcenters a triangle T that
 * are equal, parallel copies of each other, each half the size of ABC. They
 * are in the same place only when the incenter and circumcenter of AEF
 * coincide, that is, when ABC is equilateral.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { V: Pt[] };
type Geometry = {
  M: Pt[];
  corners: Pt[][];
  flat: boolean;
  inc: Pt[] | null;
  circ: Pt[] | null;
  cen: Pt[];
  ortho: Pt[] | null;
  inradii: number[];
  circumradii: number[];
};
type Core = {
  BOARD: { width: number; height: number; margin: number };
  start(rand?: () => number): State;
  compute(state: State): Geometry;
  sides(t: Pt[]): number[];
  shift(g: Geometry): Pt | null;
};

const TOLERANCE = 1e-6;
/** Within this distance the page says the triangles sit exactly on top of each other. */
const SAME_PLACE = 0.05;

const core = (): Core =>
  (cores as unknown as Record<string, { TranslatedTrianglesCore: Core }>)["translated-triangles"]
    .TranslatedTrianglesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const pts = (a: Pt[] | null): Pt[] | null => (a ? a.map(pt) : null);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const m = C.BOARD.margin;
  const xMax = C.BOARD.width - m;
  const yMax = C.BOARD.height - m;
  if (typeof x !== "number" || !Number.isFinite(x) || x < m || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${m}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < m || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${m}..${yMax}`);
  }
  return { x, y };
}

function vertices(C: Core, value: unknown, label: string): Pt[] {
  if (!Array.isArray(value) || value.length !== 3) throw new Error(`${label} must be an array of 3 points`);
  return value.map((v, i) => pointValue(C, v, `${label}[${i}]`));
}

/** The page's saved position is exactly { V: [A, B, C] }. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V"], label);
  return { V: vertices(C, source.V, `${label} V`) };
}

/** Tool arguments: optional "V"; omitted means the applet's undisturbed start (corners 120 degrees apart). */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) if (k !== "V") throw new Error(`unknown argument "${k}"`);
  if ("V" in args) return { V: vertices(C, args.V, 'argument "V"') };
  return C.start(() => 0.5);
}

const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const crossV = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;
const dotV = (u: Pt, v: Pt): number => u.x * v.x + u.y * v.y;

/** Are the vectors u and v the same (within tolerance)? */
const sameVector = (u: Pt, v: Pt): boolean => Math.abs(u.x - v.x) < TOLERANCE && Math.abs(u.y - v.y) < TOLERANCE;

function area(t: Pt[]): number {
  return Math.abs(crossV(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const sh = C.shift(g);
  return {
    vertices: s.V.map(pt),
    midpoints: g.M.map(pt),
    flat: g.flat,
    sidesOfABC: C.sides(s.V).map(r6),
    cornerTriangles: g.corners.map((t, i) => ({ name: ["AEF", "BFD", "CDE"][i], points: t.map(pt) })),
    incenters: pts(g.inc),
    circumcenters: pts(g.circ),
    centroids: pts(g.cen),
    orthocenters: pts(g.ortho),
    sidesOfS: g.inc ? C.sides(g.inc).map(r6) : null,
    sidesOfT: g.circ ? C.sides(g.circ).map(r6) : null,
    inradii: g.inradii.map(r6),
    circumradii: g.circumradii.map(r6),
    shiftFromSToT: sh ? pt(sh) : null,
    shiftLength: sh ? r6(Math.hypot(sh.x, sh.y)) : null,
    sameSpot: sh ? Math.hypot(sh.x, sh.y) < SAME_PLACE : null,
    note: g.flat
      ? "The three corners are on one line: the triangle is flat and has no incenters or circumcenters."
      : "S joins the incenters of the corner triangles AEF, BFD, CDE and T joins their circumcenters.",
  };
}

/** For each kind of centre: is it carried from AEF to FDB by AF, and from FDB to ECD by FE? */
function slideCheck(C: Core, s: State) {
  const g = C.compute(s);
  const [A] = s.V;
  const [, E, F] = g.M;
  const kinds: Record<string, Pt[] | null> = {
    incenter: g.inc,
    circumcenter: g.circ,
    centroid: g.cen,
    orthocenter: g.ortho,
  };
  const step = (i: number): Pt => ({
    x: (s.V[(i + 1) % 3].x - s.V[i].x) / 2,
    y: (s.V[(i + 1) % 3].y - s.V[i].y) / 2,
  });
  const perKind = Object.entries(kinds).map(([kind, c]) => {
    if (!c) return { kind, defined: false };
    const diffs = [0, 1, 2].map((i) => sub(c[(i + 1) % 3], c[i]));
    const maxGap = Math.max(...[0, 1, 2].map((i) => Math.hypot(diffs[i].x - step(i).x, diffs[i].y - step(i).y)));
    return {
      kind,
      defined: true,
      stepsFromCentreToCentre: diffs.map(pt),
      halfSidesOfABC: [0, 1, 2].map((i) => pt(step(i))),
      maxGapFromHalfSide: r6(maxGap),
      stepsAreHalfSides: maxGap < TOLERANCE,
    };
  });
  return {
    slideAF: pt(sub(F, A)),
    slideFE: pt(sub(E, F)),
    sidesOfCornerTriangles: g.corners.map((t) => C.sides(t).map(r6)),
    inradiiEqual: Math.max(...g.inradii) - Math.min(...g.inradii) < TOLERANCE,
    circumradiiEqual: Math.max(...g.circumradii) - Math.min(...g.circumradii) < TOLERANCE,
    inradii: g.inradii.map(r6),
    circumradii: g.circumradii.map(r6),
    perKind,
    flat: g.flat,
    tolerance: TOLERANCE,
    note: "Each step from one corner triangle's centre to the next is half a side of ABC for every kind of centre defined here.",
  };
}

/** S and T: sides equal, parallel, same direction, half of ABC, quarter of the area. */
function stCompare(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.inc || !g.circ) {
    return { defined: false, flat: g.flat, note: "The triangle is flat, so S and T do not exist." };
  }
  const sh = C.shift(g) as Pt;
  const sideV = [0, 1, 2].map((i) => sub(s.V[(i + 1) % 3], s.V[i]));
  const sideS = [0, 1, 2].map((i) => sub(g.inc![(i + 1) % 3], g.inc![i]));
  const sideT = [0, 1, 2].map((i) => sub(g.circ![(i + 1) % 3], g.circ![i]));
  const sidesEqual = [0, 1, 2].every((i) => sameVector(sideS[i], sideT[i]));
  const parallelSameWay = [0, 1, 2].every((i) =>
    Math.abs(crossV(sideS[i], sideV[i])) < 1e-4 && dotV(sideS[i], sideV[i]) > 0);
  const halfSize = [0, 1, 2].every((i) => Math.abs(Math.hypot(sideS[i].x, sideS[i].y) * 2 - Math.hypot(sideV[i].x, sideV[i].y)) < TOLERANCE);
  const shiftsEqual = [0, 1, 2].every((i) => sameVector(sub(g.circ![i], g.inc![i]), sh));
  const areaABC = area(s.V);
  const areaS = area(g.inc);
  const areaT = area(g.circ);
  const shiftLength = Math.hypot(sh.x, sh.y);
  return {
    defined: true,
    sidesOfABC: C.sides(s.V).map(r6),
    sidesOfS: C.sides(g.inc).map(r6),
    sidesOfT: C.sides(g.circ).map(r6),
    sidesIdentical: sidesEqual,
    parallelAndSameDirectionAsABC: parallelSameWay,
    halfSizeOfABC: halfSize,
    areaABC: r6(areaABC),
    areaS: r6(areaS),
    areaT: r6(areaT),
    areaRatioSToABC: areaABC > 0 ? r6(areaS / areaABC) : null,
    shiftFromSToT: pt(sh),
    shiftLength: r6(shiftLength),
    everyCornerOfTIsCornerOfSPlusShift: shiftsEqual,
    sameSpot: shiftLength < SAME_PLACE,
    tolerance: TOLERANCE,
    note: "S and T are equal and parallel; whether they are also in the same place depends on the shift between them.",
  };
}

/** Compare the given triangle's shift with that of an equilateral triangle and a stretched one. */
function equilateralTest(C: Core, s: State) {
  const row = (label: string, st: State) => {
    const g = C.compute(st);
    const sh = C.shift(g);
    const AB = dist(st.V[0], st.V[1]);
    const BC = dist(st.V[1], st.V[2]);
    const CA = dist(st.V[2], st.V[0]);
    const spread = Math.max(AB, BC, CA) - Math.min(AB, BC, CA);
    return {
      label,
      vertices: st.V.map(pt),
      sides: [AB, BC, CA].map(r6),
      sideSpread: r6(spread),
      equilateral: spread < TOLERANCE * 100,
      shiftLength: sh ? r6(Math.hypot(sh.x, sh.y)) : null,
      sameSpot: sh ? Math.hypot(sh.x, sh.y) < TOLERANCE : null,
    };
  };
  const cx = C.BOARD.width / 2;
  const cy = C.BOARD.height / 2;
  const r = Math.min(C.BOARD.width, C.BOARD.height) / 3;
  const equilateral: State = {
    V: [0, 1, 2].map((i) => ({
      x: cx + r * Math.sin((2 * Math.PI * i) / 3),
      y: cy + r * Math.cos((2 * Math.PI * i) / 3),
    })),
  };
  const isosceles: State = {
    V: [
      { x: cx - 100, y: cy + 80 },
      { x: cx + 100, y: cy + 80 },
      { x: cx, y: cy - 80 },
    ],
  };
  const rows = [row("given", s), row("equilateral", equilateral), row("isosceles", isosceles)];
  return {
    rows,
    equilateralShiftIsZero: rows[1].sameSpot === true,
    givenShiftIsZero: rows[0].sameSpot,
    note: "The shift from S to T is measured on the triangle you pass, a made-up equilateral triangle and a made-up isosceles one.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Compute the midpoints, the three corner triangles, their incenters, circumcenters, centroids and orthocenters, the sides of S and T and the shift from S to T. Accepts an optional V: three { x, y } corners inside 14..386 by 14..286 (y down). Omitted, it uses the applet's regular start.",
      args: '{ "V": [{ "x": 80, "y": 240 }, { "x": 300, "y": 220 }, { "x": 170, "y": 60 }] }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    slide_check: {
      describe:
        "Check that the three corner triangles are slides of each other: the vectors AF and FE, equal inradii and circumradii, and that the step from one corner triangle's centre to the next (for the incenter, circumcenter, centroid and orthocenter) is half a side of ABC. Accepts V.",
      args: '{ "V": [{ "x": 80, "y": 240 }, { "x": 300, "y": 220 }, { "x": 170, "y": 60 }] }',
      run: (args) => {
        const C = core();
        return slideCheck(C, stateFromArgs(C, args));
      },
    },
    s_t_compare: {
      describe:
        "Compare triangle S (incenters) with triangle T (circumcenters): are the sides identical and parallel to ABC's, are they half as long, what is the area ratio, and how far is T from S. Accepts V.",
      args: '{ "V": [{ "x": 60, "y": 250 }, { "x": 340, "y": 240 }, { "x": 120, "y": 40 }] }',
      run: (args) => {
        const C = core();
        return stCompare(C, stateFromArgs(C, args));
      },
    },
    equilateral_test: {
      describe:
        "Measure the shift from S to T on your triangle, on an equilateral triangle and on an isosceles one, to see when S and T lie on top of each other. Accepts V.",
      args: "{}",
      run: (args) => {
        const C = core();
        return equilateralTest(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Translated Triangles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Translated Triangles position");
  return {
    stateVersion,
    kind: "demo",
    ...report(C, s),
    slideCheck: slideCheck(C, s),
    stCompare: stCompare(C, s),
    note:
      "An interactive geometry demo with no win or loss. The saved corners A, B, C are rebuilt with the same core the page draws with. Ask the learner what they notice about S and T as they drag a corner, and when they seem to sit in the same place.",
  };
}

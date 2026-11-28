/*
 * run_game_logic actions and saved-position reader for NCircle Rack.
 *
 * The geometry lives in n-circle-rack-core.js (copied into src/generated/cores/
 * at build time): it stacks N, N-1, N, ... bottles in 2N-1 layers, each upper
 * bottle tangent to the two below it. Every number returned below is measured
 * with that core, including the shelves of the top row. This is Bogomolny's
 * wine-rack applet, not the separate n-circle-parts applet. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Row = Point[];
type Shelf = { y: number; count: number; minX: number; maxX: number };

/** The page and the logic test both call levels() with this tolerance. */
const TOL = 1e-4;

const core = () => cores["n-circle-rack"].NCircleRackCore;

/** Round for display without inventing digits the core did not produce. */
const sig = (n: number): number => (Number.isFinite(n) ? Number(n.toPrecision(4)) : n);
const pt = (p: Point): Point => ({ x: sig(p.x), y: sig(p.y) });

function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || typeof p !== "object") throw new Error(`${label} must be a point with numeric x and y`);
  return { x: num(p, "x"), y: num(p, "y") };
}

function readPoints(value: unknown, label: string, count: number): Point[] {
  if (!Array.isArray(value) || value.length !== count) {
    throw new Error(`${label} must be an array of ${count} points`);
  }
  return value.map((p, i) => readPoint(p, `${label}[${i}]`));
}

function readRows(value: unknown, n: number): Row[] {
  const layers = 2 * n - 1;
  if (!Array.isArray(value) || value.length !== layers) {
    throw new Error(`rows must be an array of ${layers} layers`);
  }
  return value.map((row, i) => {
    if (!Array.isArray(row)) throw new Error(`rows[${i}] must be an array of points`);
    return row.map((c, j) => readPoint(c, `rows[${i}][${j}]`));
  });
}

/** The applet's own ranges, validated rather than silently clamped. */
function bottleCount(args: Json): number {
  const C = core();
  const n = num(args, "n");
  if (!Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw new Error(`n must be a whole number from ${C.N_MIN} to ${C.N_MAX}`);
  }
  return n;
}

function slider(args: Json): number {
  const C = core();
  const p = num(args, "percent");
  if (!Number.isInteger(p) || p < C.P_MIN || p > C.P_MAX) {
    throw new Error(`percent must be a whole number from ${C.P_MIN} to ${C.P_MAX}`);
  }
  return p;
}

/**
 * The three readings the page's claims are about: the 2N-1 alternating
 * layers, the shelves of the top row, and which bottles are topmost.
 */
function reading(rows: Row[], n: number) {
  const C = core();
  const top = rows[rows.length - 1] || [];
  const shelves = (C.levels(top, TOL) as Shelf[]).map((s) => ({ y: sig(s.y), count: s.count }));
  const lowestY = top.length ? Math.min(...top.map((c) => c.y)) : null;
  const highestIndices = lowestY === null ? [] : top
    .map((c, i) => (Math.abs(c.y - lowestY) < TOL ? i : -1))
    .filter((i) => i >= 0);
  const layerSizes = rows.map((r) => r.length);
  return {
    layerCount: rows.length,
    expectedLayerCount: 2 * n - 1,
    layerSizes,
    alternatingLayers: layerSizes.every((size, i) => size === (i % 2 === 0 ? n : n - 1)),
    top: {
      bottles: top.map(pt),
      shelves,
      shelfCount: shelves.length,
      level: shelves.length === 1,
      atMostThreeShelves: shelves.length <= 3,
      highestIndices,
      highestBottleCount: highestIndices.length,
      highestPairAdjacent: highestIndices.length === 2 && highestIndices[1] === highestIndices[0] + 1,
    },
  };
}

export function actions(): GameActions {
  return {
    build_rack: {
      describe:
        "Build a fresh wine rack with n bottles on the floor and the bottle-size slider at percent, and measure it with the real core. Reports the 2N-1 alternating layers (N, N-1, N, ...) and whether the top row is level; this is the wine-rack applet, not n-circle-parts.",
      args: '{ "n": 5, "percent": 50 }',
      run: (args) => {
        const C = core();
        const n = bottleCount(args);
        const percent = slider(args);
        const state = C.start({ n, percent });
        const r = reading(readRows(state.rows, n), n);
        return {
          n,
          percent,
          radius: sig(state.radius),
          topHeight: sig(C.topHeight(state)),
          ...r,
          note: `With ${n} bottles on the floor the applet draws ${r.layerCount} layers of ${r.layerSizes.join(", ")} bottles, each one tangent to the pair below it. The top row ${r.top.level ? "is level" : `splits into ${r.top.shelfCount} shelves`}, as the applet's page describes.`,
        };
      },
    },
    tilt_top: {
      describe:
        "Start from a rack with n bottles and slider percent, drag interior bottom bottle index (1..n-2) to floor coordinate x, then read the top row with the real core. Tests the page's claim that a tilted top has at most three shelves and exactly two adjacent bottles at the very top (Bowler's two-bottle conjecture); n = 5, percent = 105, index = 2, x = 216.57 gives shelves of 2, 2 and 1 with the middle pair highest.",
      args: '{ "n": 5, "percent": 105, "index": 2, "x": 216.57 }',
      run: (args) => {
        const C = core();
        const n = bottleCount(args);
        const percent = slider(args);
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 1 || index > n - 2) {
          throw new Error(`index must be a whole number from 1 to ${n - 2}: only interior bottom bottles can be dragged`);
        }
        const x = num(args, "x");
        const first = C.start({ n, percent });
        const state = C.drag(first, index, x);
        const r = reading(readRows(state.rows, n), n);
        const draggedToX = sig((state.bottom[index] as Point).x);
        const bowlerPairHolds = r.top.level
          ? null
          : r.top.highestBottleCount === 2 && r.top.highestPairAdjacent;
        return {
          n,
          percent,
          index,
          x,
          draggedToX,
          dragTookEffect: Math.abs((state.bottom[index] as Point).x - x) < 1e-9,
          radius: sig(state.radius),
          topHeight: sig(C.topHeight(state)),
          ...r,
          bowlerPairHolds,
          note: `Dragging bottom bottle ${index + 1} to x = ${sig(x)} ${r.top.level ? "leaves the top level" : `splits it into ${r.top.shelfCount} shelves of ${r.top.shelves.map((s) => s.count).join(", ")}`}. ${r.top.level ? `All ${n} top bottles share one height.` : `The ${r.top.highestBottleCount} highest bottles are numbers ${r.top.highestIndices.map((i) => i + 1).join(", ")} from the left${r.top.highestPairAdjacent ? ", an adjacent horizontal pair" : ", not an adjacent pair"}.`}`,
        };
      },
    },
  };
}

/** What the core says about the position the page saved with Track.state. */
export function position(state: Json, stateVersion?: number): unknown {
  const C = core();
  if (!state || typeof state !== "object") throw new Error("saved position must be an object");
  const n = bottleCount(state);
  const percent = slider(state);
  const radius = num(state, "radius");
  const p1 = readPoint(state.p1, "p1");
  const p2 = readPoint(state.p2, "p2");
  const bottom = readPoints(state.bottom, "bottom", n);
  const savedRows = readRows(state.rows, n);

  // Rebuild all rows from the saved bottom row with the core's own tangent
  // construction, so the reading is computed, not copied from the payload.
  const rows = C.rowsOf({ n, percent, p1, p2, radius, bottom }) as Row[];
  const rebuilt = reading(rows, n);
  const saved = reading(savedRows, n);

  let worst = 0;
  let savedCircles = 0;
  let rebuiltCircles = 0;
  for (let i = 0; i < savedRows.length; i++) {
    savedCircles += savedRows[i].length;
    rebuiltCircles += rows[i]?.length ?? 0;
    for (let j = 0; j < savedRows[i].length; j++) {
      const a = savedRows[i][j];
      const b = rows[i]?.[j];
      if (!b) worst = Infinity;
      else worst = Math.max(worst, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    }
  }
  const agrees = Number.isFinite(worst) && worst < 1e-6 && savedCircles === rebuiltCircles;
  const savedTopHeight = num(state, "topHeight", NaN);
  return {
    stateVersion: stateVersion ?? null,
    saved: {
      n,
      percent,
      radius: sig(radius),
      p1: pt(p1),
      p2: pt(p2),
      bottom: bottom.map(pt),
      showStatement: state.showStatement === true,
      topHeight: Number.isFinite(savedTopHeight) ? savedTopHeight : null,
    },
    savedRack: saved,
    rebuiltRack: rebuilt,
    rebuiltMatchesSaved: agrees,
    worstCoordinateDifference: Number.isFinite(worst) ? sig(worst) : null,
    coreTopHeight: sig(C.topHeight({ rows: savedRows, p1, radius })),
    note: `The saved rack has ${n} bottles on the floor and ${rebuilt.layerCount} layers; rebuilding it from the saved bottom row ${rebuilt.top.level ? "gives a level top row" : `gives ${rebuilt.top.shelfCount} shelves at the top`}. ${agrees ? "Every rebuilt bottle centre agrees with the saved one." : "The rebuilt centres differ from the saved ones, so the saved row was changed by hand or the slider moved after it was stored."}`,
  };
}

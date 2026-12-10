/*
 * run_game_logic actions and saved-position reader for Conway Circle.
 * The core (conway-circle/ in the site, copied into src/generated/cores/
 * at build time) does the whole construction. Every number below is
 * derived from that core. See _shared.ts for the module shape.
 *
 * Coordinates are board units from the page's 400 x 340 viewBox, y down.
 * At each corner both sides are extended past the corner by the opposite
 * side plus a common extra length x (the red slider, -190 to 190 on the
 * page and -16 at the start); all six points then lie on one circle,
 * centred at the incenter, with R^2 = (s + x)^2 + r^2.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["conway-circle"].ConwayCircleCore;

type Point = { x: number; y: number };

function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) {
    throw new Error(`${label} must have numeric x and y (board units, y down)`);
  }
  return { x: Number(p.x), y: Number(p.y) };
}

/** Rebuild a core position from args, falling back to the opening triangle. */
function readState(args: Json) {
  const C = core();
  const opening = C.start();
  const points = {
    A: args.A !== undefined ? readPoint(args.A, "A") : opening.A as Point,
    B: args.B !== undefined ? readPoint(args.B, "B") : opening.B as Point,
    C: args.C !== undefined ? readPoint(args.C, "C") : opening.C as Point,
  };
  const x = args.x === undefined || args.x === null ? C.DEFAULT_X : num(args, "x");
  return C.start({
    points,
    x,
    showHint: args.showHint === undefined ? false : !!args.showHint,
  });
}

const round4 = (v: number): number => Number(v.toFixed(4));

function safeNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? round4(v) : null;
}

function safePoint(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = safeNum(q.x);
  const y = safeNum(q.y);
  return x === null || y === null ? null : { x, y };
}

/** The core's measurements and claims for one position, rounded for display. */
function reading(state: ReturnType<typeof readState>) {
  const C = core();
  const m = C.measurements(state);
  const claims = C.claims(state);
  const points: Record<string, Point | null> = {};
  const pts = m.points as unknown as Record<string, unknown>;
  for (const name of m.names as string[]) points[name] = safePoint(pts[name]);
  const distancesFromIncenter: Record<string, number | null> = {};
  (m.names as string[]).forEach((name, i) => {
    distancesFromIncenter[name] = safeNum(m.distancesFromI[i]);
  });
  const x = state.x || 0;

  let note: string;
  if (m.degenerate || !m.incenter || !m.circle) {
    note = "The corners are collinear or coincident, so there is no incenter and no Conway circle; move the corners apart to make a genuine triangle.";
  } else if (Math.abs(x + m.semiperimeter) <= 1e-7 * Math.max(m.sides.a, m.sides.b, m.sides.c, 1)) {
    note = `Here x = -s (${round4(-m.semiperimeter)}), so R^2 = (s + x)^2 + r^2 gives R = r = ${round4(m.inradius ?? 0)}: the six points lie on the incircle itself, centred at the incenter.`;
  } else {
    note = `All six points are the same distance (${round4(m.radius ?? 0)}) from the incenter, which is also the circle's centre, and R^2 = (s + x)^2 + r^2 = (${round4(m.semiperimeter ?? 0)}${x < 0 ? ` - ${round4(-x)}` : ` + ${round4(x)}`})^2 + ${round4(m.inradius ?? 0)}^2.`;
  }

  return {
    A: safePoint(state.A),
    B: safePoint(state.B),
    C: safePoint(state.C),
    x: round4(x),
    showHint: !!state.showHint,
    degenerate: !!m.degenerate,
    sides: { a: safeNum(m.sides.a), b: safeNum(m.sides.b), c: safeNum(m.sides.c) },
    semiperimeter: safeNum(m.semiperimeter),
    inradius: safeNum(m.inradius),
    incenter: safePoint(m.incenter),
    center: safePoint(m.center),
    radius: safeNum(m.radius),
    expectedRadius: safeNum(m.expectedRadius),
    points,
    pointNames: m.names as string[],
    distancesFromIncenter,
    maxDeviation: safeNum(m.maxDeviation),
    claims,
    sliderPoint: safePoint(C.sliderPoint(state)),
    note,
  };
}

export function actions(): GameActions {
  return {
    inspect: {
      describe:
        "For triangle A, B, C in board units (400 x 340, y down) and a common extra length x (default -16), extend each side past its corners by the opposite side plus x and report the six points, their distances from the incenter, the circle's centre and radius with R^2 = (s + x)^2 + r^2, and the core's claims. Omit a vertex to use the opening triangle.",
      args: '{ "A": {"x": 158, "y": 118}, "B": {"x": 244, "y": 108}, "C": {"x": 202, "y": 196}, "x": 0 }',
      run: (args) => reading(readState(args)),
    },
    vary_extra_length: {
      describe:
        "Hold triangle A, B, C fixed and vary the common extra length x over an optional xs array (default -s, 0 and 40), showing the centre never moves, the radius follows sqrt((s + x)^2 + r^2), and at x = -s the radius is the inradius. Omit a vertex to use the opening triangle.",
      args: '{ "A": {"x": 0, "y": 0}, "B": {"x": 60, "y": 0}, "C": {"x": 0, "y": 80}, "xs": [-120, 0, 40] }',
      run: (args) => {
        const C = core();
        const base = readState(args);
        const points = { A: base.A, B: base.B, C: base.C } as { A: Point; B: Point; C: Point };
        const semiperimeter = C.semiperimeter(C.start({ points, x: 0 })) as number;
        let xs: number[];
        if (args.xs === undefined || args.xs === null) {
          xs = [-semiperimeter, 0, 40];
        } else {
          xs = numArray(args, "xs");
          if (xs.length === 0) throw new Error('"xs" must be a non-empty array of numbers');
        }
        const rawCenters: Point[] = [];
        const rows = xs.map((x) => {
          const state = C.start({ points, x, showHint: base.showHint });
          const m = C.measurements(state);
          if (m.center) rawCenters.push(m.center as Point);
          const r = reading(state);
          return {
            x: r.x,
            center: r.center,
            radius: r.radius,
            expectedRadius: r.expectedRadius,
            maxDeviation: r.maxDeviation,
            centreIsIncenter: r.claims.centreIsIncenter as boolean,
            sixEquidistantFromIncenter: r.claims.sixEquidistantFromIncenter as boolean,
          };
        });
        let centerDrift: number | null = null;
        if (rawCenters.length > 0) {
          const first = rawCenters[0];
          centerDrift = round4(Math.max(...rawCenters.map((p) => C.dist(first, p))));
        }
        return {
          A: safePoint(base.A),
          B: safePoint(base.B),
          C: safePoint(base.C),
          semiperimeter: safeNum(semiperimeter),
          inradius: safeNum(C.inradius(C.start({ points, x: 0 }))),
          incircleX: safeNum(-semiperimeter),
          degenerate: !!C.isDegenerate(base),
          rows,
          centerDrift,
          centreNeverMoves: centerDrift !== null && centerDrift < 1e-6,
          note: C.isDegenerate(base)
            ? "The corners do not make a triangle, so there is no incenter and no circle at any x; move the corners apart."
            : "The centre stays at the incenter for every x (the circles are concentric); only the radius changes, following sqrt((s + x)^2 + r^2), and at x = -s it shrinks to the inradius r.",
        };
      },
    },
  };
}

/** The page's saved fields, plus the core's reading of that same position. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Conway Circle state version ${stateVersion}`);
  return {
    stateVersion,
    ...reading(readState(state)),
  };
}

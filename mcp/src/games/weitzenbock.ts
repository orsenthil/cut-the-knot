/*
 * run_game_logic actions and saved-position reader for Weitzenböck's
 * Inequality.
 *
 * Dragging A, B and C builds an outward equilateral triangle on each side
 * and marks the Fermat point F. With a = BC, b = CA, c = AB and area S, the
 * page compares a²+b²+c² with 4√3·S (Weitzenböck) and, in scaled form, the
 * three outer equilateral areas with 3S. For an interior F (no angle over
 * 120°) the exact identity S_a+S_b+S_c = 3S + S_|x−y|+S_|y−z|+S_|z−x| holds,
 * where x, y, z are FA, FB, FC; past 120° F is the wide corner instead.
 * Every number below comes from the game's real core
 * (weitzenbock/weitzenbock-core.js), copied into src/generated/cores/ at
 * build time. The page saves its core state verbatim with Track.state —
 * plain { A, B, C } points — so position() rebuilds it with the same core.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = (): any => {
  const C = (cores as any)["weitzenbock"]?.WeitzenbockCore;
  if (!C) {
    throw new Error('weitzenbock core is not available: cores["weitzenbock"] has no WeitzenbockCore');
  }
  return C;
};

type Point = { x: number; y: number };

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const r4 = (v: number): number => Math.round(v * 10000) / 10000;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const finiteOrNull = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? r6(v) : null;
const xy = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r4(p.x), y: r4(p.y) } : null;
const fmt = (v: number): string => (Number.isFinite(v) ? v.toFixed(2) : "—");

/** [x, y] or { x, y }, with finite coordinates; the page saves objects. */
function readPoint(v: unknown, label: string): Point {
  if (v === undefined || v === null) {
    throw new Error(`missing "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (typeof v === "object") {
    const o = v as Json;
    if (o.x === undefined || o.x === null || o.y === undefined || o.y === null) {
      throw new Error(`"${label}" needs both x and y`);
    }
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y`);
  }
  return { x, y };
}

/** Rebuild a core triangle from A, B, C (each [x, y] or {x, y}). */
function scene(args: Json, fallback?: { A: Point; B: Point; C: Point }): any {
  const C = core();
  const pick = (name: "A" | "B" | "C"): Point =>
    args[name] === undefined || args[name] === null
      ? fallback
        ? { x: fallback[name].x, y: fallback[name].y }
        : readPoint(undefined, name)
      : readPoint(args[name], name);
  return C.start({ points: { A: pick("A"), B: pick("B"), C: pick("C") } });
}

/** The page's numbers for one triangle, measured by the real core. */
function reading(s: any) {
  const C = core();
  const m = C.measurements(s);
  const claims = C.claims(s);
  const { a, b, c } = m.sides;
  const fermatIdentityRight = m.fermatDiffAreas
    ? r6(3 * m.area + m.fermatDiffAreas.xy + m.fermatDiffAreas.yz + m.fermatDiffAreas.zx)
    : null;
  const note = m.degenerate
    ? "The corners are collinear or coincident, so there is no triangle and no Fermat point; move them apart."
    : m.moreThan120
      ? `The angle at ${m.obtuseVertex} is over 120°, so the Fermat point F is that corner. Still a²+b²+c² = ${fmt(m.sumSquares)} beats 4√3S = ${fmt(m.weitzenbockRight)}.`
      : `No angle exceeds 120°, so AA′, BB′, CC′ concur at F. Here a²+b²+c² = ${fmt(m.sumSquares)} beats 4√3S = ${fmt(m.weitzenbockRight)}, and the outer equilateral areas sum to ${fmt(m.equilateralSum)} against 3S = ${fmt(3 * m.area)}.`;
  return {
    A: xy(s.A), B: xy(s.B), C: xy(s.C),
    sides: { a: r6(a), b: r6(b), c: r6(c) },
    anglesDegrees: {
      A: r3((m.angles.A * 180) / Math.PI),
      B: r3((m.angles.B * 180) / Math.PI),
      C: r3((m.angles.C * 180) / Math.PI),
    },
    area: r6(m.area),
    sumSquares: r6(m.sumSquares),
    weitzenbockRight: r6(m.weitzenbockRight),
    gap: r6(m.sumSquares - m.weitzenbockRight),
    weitzenbockHolds: claims.weitzenbock === true,
    equilateralAreas: {
      a: r6(m.equilateralAreas.a),
      b: r6(m.equilateralAreas.b),
      c: r6(m.equilateralAreas.c),
    },
    equilateralSum: r6(m.equilateralSum),
    threeTimesArea: r6(3 * m.area),
    fermatPoint: xy(m.fermat),
    distancesFromFermat: {
      x: finiteOrNull(m.distances.x),
      y: finiteOrNull(m.distances.y),
      z: finiteOrNull(m.distances.z),
    },
    obtuseVertex: m.obtuseVertex,
    moreThan120: m.moreThan120 === true,
    napoleonApexes: { Ap: xy(m.napoleon.Ap), Bp: xy(m.napoleon.Bp), Cp: xy(m.napoleon.Cp) },
    concurrencySpread: finiteOrNull(m.concurrencySpread),
    fermatIdentityRight,
    fermatIdentityGap: fermatIdentityRight === null ? null : r6(m.equilateralSum - fermatIdentityRight),
    hadwigerFinslerRight: r6(
      m.weitzenbockRight + (a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a),
    ),
    degenerate: m.degenerate === true,
    claims,
    claimsHold: Object.values(claims).every(Boolean),
    note,
  };
}

export function actions(): GameActions {
  return {
    inspect_triangle: {
      describe:
        "For triangle ABC (a = BC, b = CA, c = AB) given as [x, y] or {x, y}, report a²+b²+c² against 4√3S, the three outward equilateral areas against 3S, the Fermat point and its distances, and whether the core's claims hold. When an angle exceeds 120° the Fermat point is that wide corner, and the Fermat area identity becomes an inequality.",
      args: '{ "A": [0, 0], "B": [4, 0], "C": [0, 3] }',
      run: (args) => reading(scene(args)),
    },
    move_corner: {
      describe:
        "Drag one corner (point \"A\", \"B\" or \"C\") to a new point \"to\" ([x, y] or {x, y}), starting from A, B, C if given or the page's opening triangle otherwise, and compare the readings before and after. The Weitzenböck gap a²+b²+c²−4√3S closes to 0 only for an equilateral triangle, and dragging a corner past 120° puts the Fermat point on it.",
      args: '{ "A": [0, 0], "B": [4, 0], "C": [0, 3], "point": "C", "to": [2, 3.464102] }',
      run: (args) => {
        const C = core();
        const point = args.point;
        if (point !== "A" && point !== "B" && point !== "C") {
          throw new Error('argument "point" must be "A", "B" or "C"');
        }
        const to = readPoint(args.to, "to");
        const before = scene(args, C.start({}));
        const after = C.withPoint(before, point, to);
        const b = reading(before);
        const a = reading(after);
        return {
          point,
          to: xy(to),
          before: b,
          after: a,
          gapChange: r6(a.gap - b.gap),
          note: after.degenerate
            ? "That drag collapses the triangle, so there is nothing to measure."
            : a.moreThan120
              ? `After the drag the angle at ${a.obtuseVertex} exceeds 120°, so F sits on that corner; the Weitzenböck gap is now ${fmt(a.gap)} (was ${fmt(b.gap)}).`
              : Math.abs(a.gap) < 1e-6 * Math.max(1, a.sumSquares)
                ? "After the drag the triangle is equilateral: the gap is 0 and equality holds in Weitzenböck's inequality."
                : `The drag moves the Weitzenböck gap from ${fmt(b.gap)} to ${fmt(a.gap)}; equality needs an equilateral triangle.`,
        };
      },
    },
  };
}

/** The fields the page saved with Track.state, plus a fresh core reading. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Weitzenböck state version ${stateVersion}`);
  }
  return { stateVersion, ...reading(scene(state)) };
}

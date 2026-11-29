/*
 * run_game_logic actions and saved-position reader for Pyth From Ring.
 *
 * The real core is pyth-from-ring/pyth-from-ring-core.js, copied into
 * src/generated/cores/ at build time. A bar of length b is tangent to the
 * small circle of radius a at T and its far end U stays on the large circle,
 * so OT is perpendicular to TU and c^2 = a^2 + b^2 with c = |OU|. The annulus
 * has area pi(c^2 - a^2) = pi b^2, and the bar sweeps b^2*theta/2 through a
 * turn of theta radians - the very sector the applet draws beside it. Every
 * number below is measured by that core, including the polygons it fills and
 * its rounded drawing radius round(sqrt(a*a + b*b)). See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Param = "A" | "B" | "S";
type Limits = { min: number; max: number; start: number; step: number; shift: number };
type State = { moves: number; explored: boolean; A: number; B: number; S: number };
type Move = { type: "set"; param: Param; value: number } | { type: "reset" };
type Facts = {
  a: number; b: number; cExact: number; cDrawn: number;
  ringArea: number; drawnRingArea: number; sectorArea: number; fullTurnArea: number;
  theta: number; phi: number;
};
type Geometry = {
  a: number; b: number; degrees: number; theta: number; phi: number;
  cExact: number; cDrawn: number;
  O: Pt; O2: Pt; T: Pt; U: Pt; corner: Pt; top: Pt; D: Pt;
  ringPolygon: Pt[]; diskPolygon: Pt[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PI: number;
  LIMITS: Record<Param, Limits>;
  PARAMS: Param[];
  CENTRE: Pt;
  DISK_CENTRE: Pt;
  start(options?: Partial<Record<Param, number>>): State;
  legalMoves(s: State): Move[];
  move(s: State, m: Move): State | null;
  result(s: State): string | null;
  compute(s: State): Geometry;
  facts(s: State): Facts;
  ringPolygon(O: Pt, ri: number, ro: number, theta: number, phi: number): Pt[];
  diskPolygon(O: Pt, r: number, theta: number): Pt[];
  onCircle(c: Pt, r: number, angle: number): Pt;
  clampValue(param: Param, v: number): number | null;
};

const core = () => cores["pyth-from-ring"].PythFromRingCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const close = (x: number, y: number, eps = 1e-9): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= eps * Math.max(1, Math.abs(x), Math.abs(y));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const RING_NOTE =
  "The tangent point T puts the radius OT at right angles to the bar TU, so the exact outer radius is c = sqrt(a^2 + b^2) and c^2 = a^2 + b^2. The core's facts() gives the annulus pi(c^2 - a^2) = pi b^2 and the swept sector b^2*theta/2, theta = S*pi/180; one full turn sweeps exactly the whole ring. The applet draws its outer circle with round(c), so the outlined ring's area pi(round(c)^2 - a^2) is slightly different. b = 0 is kept from the original: the bar collapses to a point and there is no ring to sweep.";
const SWEEP_NOTE =
  "These areas come from the very polygons the core fills: ringPolygon is the swept piece of the annulus (outer arc then inner arc) and diskPolygon is the sector of radius b drawn beside it. The shoelace measurements are a little smaller than the analytic b^2*theta/2 because the arcs are drawn as chords; at these settings the relative shortfall is about 1.5 parts in 10,000. The swept ring polygon is compared with the sector of the rounded outer circle round(c), since that is the circle actually drawn. At a full turn the two polygons give the whole ring areas.";
const TURN_NOTE =
  "The bar only rotates: at every turn the radius to the tangent point and the bar stay perpendicular, the two legs keep their slider lengths a and b, and the distance from the centre to the far end stays sqrt(a^2 + b^2). The 370-degree setting goes ten degrees past a full turn, so the red pieces overlap, but the triangle is unchanged. This is the right triangle behind c^2 = a^2 + b^2, not a separate construction.";
const ZERO_NOTE =
  "The applet's B scrollbar allows 0, where the bar has no length and the condition a < c fails: the two radii coincide and there is no annulus. The core still builds a degenerate picture (U = T) and reports zero ring and sector areas. Reset is not a win or a loss: it puts the three scrollbars back at A = 50, B = 100, S = 0, increments the move count and leaves the result null.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A real core state; slider values are clamped by the core as the scrollbars are. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of slider values");
  const options: Partial<Record<Param, number>> = {};
  for (const p of C.PARAMS) {
    const v = args[p];
    if (v === undefined || v === null) continue;
    const n = Number(v);
    if (!Number.isFinite(n)) {
      throw new Error(`argument "${p}" must be a finite number, got ${JSON.stringify(v)}`);
    }
    options[p] = n;
  }
  const s = C.start(options);
  const moves = Math.trunc(numArg(args, "moves", s.moves));
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(args.moves)}`);
  }
  s.moves = moves;
  const flag = args.explored;
  if (flag !== undefined && flag !== null && typeof flag !== "boolean") {
    throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(flag)}`);
  }
  s.explored = flag === true;
  return s;
}

/** `move` returns null only for an unknown move; that is an argument error here. */
function apply(C: Core, s: State, m: Move): State {
  const next = C.move(s, m);
  if (!next) throw new Error(`the core refused the move ${JSON.stringify(m)}`);
  return next;
}

/** Shoelace area of one of the core's filled polygons. */
function shoelace(pts: Pt[]): number {
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    twice += p.x * q.y - q.x * p.y;
  }
  return Math.abs(twice) / 2;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const f = C.facts(s);
  const g = C.compute(s);
  const radius = { x: g.T.x - g.O.x, y: g.T.y - g.O.y };
  const bar = { x: g.U.x - g.T.x, y: g.U.y - g.T.y };
  const hyp = { x: g.U.x - g.O.x, y: g.U.y - g.O.y };
  const dot = radius.x * bar.x + radius.y * bar.y;
  const inner = Math.hypot(radius.x, radius.y);
  const tangent = Math.hypot(bar.x, bar.y);
  const outer = Math.hypot(hyp.x, hyp.y);
  return {
    a: f.a,
    b: f.b,
    degrees: s.S,
    theta: r6(f.theta),
    phi: r6(f.phi),
    triangle: {
      innerRadius: r6(inner),
      tangentLeg: r6(tangent),
      hypotenuseMeasured: r6(outer),
      hypotenuseExact: r6(f.cExact),
      hypotenuseDrawn: f.cDrawn,
      rightAngleDot: r6(dot),
      perpendicular: Math.abs(dot) < 1e-6,
      legsMatchSliders: close(inner, f.a, 1e-6) && close(tangent, f.b, 1e-6),
      cSquared: r6(f.cExact ** 2),
      aSquaredPlusBSquared: f.a ** 2 + f.b ** 2,
      pythagorasHolds: close(f.cExact ** 2, f.a ** 2 + f.b ** 2),
    },
    areas: {
      ringArea: r6(f.ringArea),
      ringAreaIsPiCSquaredMinusASquared: close(f.ringArea, C.PI * (f.cExact ** 2 - f.a ** 2)),
      ringAreaIsPiBSquared: close(f.ringArea, C.PI * f.b ** 2),
      drawnRingArea: r6(f.drawnRingArea),
      drawnRadiusRoundingChangesArea: !close(f.drawnRingArea, f.ringArea),
      sectorArea: r6(f.sectorArea),
      sectorIsHalfBSquaredTheta: close(f.sectorArea, f.b ** 2 * f.theta / 2),
      fullTurnArea: r6(f.fullTurnArea),
      fullTurnIsRing: close(f.fullTurnArea, f.ringArea),
      turnFractionOfRing: f.ringArea > 0 ? r6(f.sectorArea / f.ringArea) : null,
      turns: r6(f.theta / (2 * C.PI)),
    },
    points: {
      centre: pt(g.O),
      tangentPoint: pt(g.T),
      farEnd: pt(g.U),
      diskCentre: pt(g.O2),
      diskEnd: pt(g.D),
    },
    degenerate: f.b === 0,
  };
}

export function actions(): GameActions {
  return {
    ring_and_sector: {
      describe:
        "For the applet's three integer scrollbars - inner radius A (0..205), tangent bar length B (0..185) and turn S in degrees (0..370, where 360 is a full turn) - measure the hidden right triangle and the areas with the game's own core. It checks c^2 = a^2 + b^2 for the exact outer radius sqrt(a*a + b*b), the annulus area pi(c^2 - a^2) = pi*b^2 and the swept sector b^2*theta/2, which equals the whole ring at S = 360. The drawn circle uses round(c), so its ring area is reported separately; out-of-range values are clamped like the scrollbars and B = 0 collapses to no ring.",
      args: '{"A":50,"B":100,"S":180}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: RING_NOTE,
        };
      },
    },

    swept_areas: {
      describe:
        "Measure the two red polygons the applet actually fills - the bar's swept piece of the annulus and the matching sector of a circle of radius b - by the shoelace formula on the vertices returned by the real core, and compare them with the analytic b^2*theta/2 and with the sector of the rounded outer circle the applet draws. The polygon is made of chords, so its area falls a little short; the report gives the relative errors and the same reading at a full 360-degree turn. Use A and B for the two sizes and S for the turn; values are clamped to the scrollbar ranges.",
      args: '{"A":50,"B":100,"S":180}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const f = C.facts(s);
        const g = C.compute(s);
        const swept = shoelace(g.ringPolygon);
        const disk = shoelace(g.diskPolygon);
        const drawnSector = (g.cDrawn * g.cDrawn - g.a * g.a) * g.theta / 2;
        const rel = (measured: number, exact: number): number | null =>
          exact > 0 ? r6(Math.abs(measured - exact) / exact) : null;
        const diskError = rel(disk, f.sectorArea);
        const ringError = rel(swept, drawnSector);
        const full = C.start({ A: s.A, B: s.B, S: 360 });
        const ff = C.facts(full);
        const fg = C.compute(full);
        return {
          a: f.a,
          b: f.b,
          degrees: s.S,
          theta: r6(f.theta),
          measured: {
            sweptRingPolygon: r6(swept),
            diskSectorPolygon: r6(disk),
            ringVertices: g.ringPolygon.length,
            diskVertices: g.diskPolygon.length,
          },
          analytic: {
            exactSector: r6(f.sectorArea),
            drawnCircleSector: r6(drawnSector),
            wholeRingExact: r6(f.ringArea),
            wholeRingDrawn: r6(f.drawnRingArea),
          },
          relativeErrors: {
            diskSectorVsExact: diskError,
            sweptRingVsDrawnCircle: ringError,
          },
          withinTwoTenThousandths: (diskError ?? 0) < 2e-4 && (ringError ?? 0) < 2e-4,
          fullTurn: {
            sweptRingPolygon: r6(shoelace(fg.ringPolygon)),
            diskSectorPolygon: r6(shoelace(fg.diskPolygon)),
            exactWholeRing: r6(ff.fullTurnArea),
            drawnWholeRing: r6(ff.drawnRingArea),
          },
          note: SWEEP_NOTE,
        };
      },
    },

    triangle_under_rotation: {
      describe:
        "Follow the tangent point T and the far end U as the real core turns the bar through 0, 45, 90, 180, 270, 360 and 370 degrees for the given A and B, and check that the radius OT stays perpendicular to the bar TU with lengths a and b while |OU| stays sqrt(a*a + b*b). This shows that the swept picture is one rigid right triangle rotating, even past a full turn where the red pieces overlap. B = 0 is the degenerate case with a zero-length bar.",
      args: '{"A":50,"B":100}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const rows = [0, 45, 90, 180, 270, 360, 370].map((degrees) => {
          const t = C.start({ A: s.A, B: s.B, S: degrees });
          const g = C.compute(t);
          const radius = { x: g.T.x - g.O.x, y: g.T.y - g.O.y };
          const bar = { x: g.U.x - g.T.x, y: g.U.y - g.T.y };
          const hyp = { x: g.U.x - g.O.x, y: g.U.y - g.O.y };
          const dot = radius.x * bar.x + radius.y * bar.y;
          const inner = Math.hypot(radius.x, radius.y);
          const tangent = Math.hypot(bar.x, bar.y);
          const outer = Math.hypot(hyp.x, hyp.y);
          return {
            degrees,
            tangentPoint: pt(g.T),
            farEnd: pt(g.U),
            rightAngleDot: r6(dot),
            innerRadius: r6(inner),
            tangentLeg: r6(tangent),
            hypotenuse: r6(outer),
            exactHypotenuse: r6(g.cExact),
            perpendicular: Math.abs(dot) < 1e-6,
            lengthsHold: close(inner, g.a, 1e-6) && close(tangent, g.b, 1e-6),
          };
        });
        return {
          a: s.A,
          b: s.B,
          rows,
          invariantUnderTurn: rows.every(
            (row) => row.perpendicular && row.lengthsHold && close(row.hypotenuse, row.exactHypotenuse, 1e-6),
          ),
          note: TURN_NOTE,
        };
      },
    },

    zero_bar_and_reset: {
      describe:
        "Two faithful quirk checks on the real core. With B = 0 the bar collapses to a point, the two radii are equal, the ring and sector areas are zero and the page's condition a < c fails; Reset puts the three scrollbars back to 50, 100, 0, adds one move and does not end the play. A and S set the starting sizes; a set move is also shown clamped at the B scrollbar's upper end.",
      args: '{"A":50,"B":100,"S":180}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const zero = apply(C, s, { type: "set", param: "B", value: 0 });
        const g = C.compute(zero);
        const f = C.facts(zero);
        const reset = apply(C, s, { type: "reset" });
        const fresh = C.start();
        const clamped = apply(C, s, { type: "set", param: "B", value: C.LIMITS.B.max + 100 });
        return {
          zeroBar: {
            A: zero.A,
            B: zero.B,
            S: zero.S,
            tangentPoint: pt(g.T),
            farEnd: pt(g.U),
            barCollapses: pt(g.T) !== null && pt(g.U) !== null
              && r6(g.U.x) === r6(g.T.x) && r6(g.U.y) === r6(g.T.y),
            innerRadius: f.a,
            hypotenuseExact: r6(f.cExact),
            hypotenuseDrawn: f.cDrawn,
            ringArea: r6(f.ringArea),
            sectorArea: r6(f.sectorArea),
            rightTriangleConditionFails: f.cExact <= f.a,
            result: C.result(zero),
          },
          reset: {
            from: { A: s.A, B: s.B, S: s.S, moves: s.moves },
            to: { A: reset.A, B: reset.B, S: reset.S, moves: reset.moves, explored: reset.explored },
            matchesFreshStart: reset.A === fresh.A && reset.B === fresh.B && reset.S === fresh.S,
            result: C.result(reset),
          },
          clampedBar: { requested: C.LIMITS.B.max + 100, saved: clamped.B, atMaximum: clamped.B === C.LIMITS.B.max },
          legalMoves: C.legalMoves(s),
          note: ZERO_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pyth From Ring state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved (A, B and S are its three integer scrollbars).
    A: s.A,
    B: s.B,
    S: s.S,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    legalMoves: C.legalMoves(s),
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three scrollbar values A, B and S, the move count and the explored flag; the core rebuilds the tangent triangle, the two red polygons and the area identities from those numbers. "
        + RING_NOTE,
    },
  };
}

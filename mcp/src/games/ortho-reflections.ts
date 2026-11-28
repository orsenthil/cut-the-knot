/*
 * run_game_logic actions and saved-position reader for Ortho Reflections.
 *
 * The real core is ortho-reflections/ortho-reflections-core.js, copied into
 * src/generated/cores/ at build time; every point and residual below comes
 * from it. Coordinates are board units of the page's 400 x 300 view, y down.
 *
 * Carnot's theorem (1801): reflect a line through the orthocenter H of ABC in
 * the three sidelines and the three mirror lines meet at one point Q on the
 * circumcircle. The core finds H from two altitude feet, puts K_a, K_b, K_c on
 * the circle by doubling each foot, reflects H in each side by the applet's
 * rotate-twice-an-angle method, and intersects the mirror lines in pairs.
 * Its residuals measure the circle, concurrence, altitude and angle claims,
 * while two applet quirks are kept on purpose: a line parallel to a side gets
 * a stand-in crossing 100 side-lengths away, and in a right triangle H is a
 * corner so the reflection fails and no Q is drawn. This is a demo, so there
 * is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type SideKey = "a" | "b" | "c";
type Geometry = {
  degenerate: boolean;
  reason?: string;
  A: Pt; B: Pt; C: Pt; M: Pt;
  circle: Circle;
  feet: Record<SideKey, Pt>;
  H: Pt;
  K: Record<SideKey, Pt>;
  mirrors: Record<SideKey, Pt>;
  sides: Record<SideKey, { P: Pt; Q: Pt; foot: Pt; T: Pt; K: Pt; mirror: Pt }>;
  lines: Record<SideKey, { T: Pt; K: Pt }>;
  Q: Pt;
  pairs: { ca: Pt; ab: Pt; bc: Pt };
  angleC: number;
};
type Residuals = {
  kOnCircle: number; kAgrees: number; qOnCircle: number; concur: number;
  altitudes: number; angleSum: number; angleChase: number;
};
type State = {
  A: Pt; B: Pt; C: Pt; M: Pt; names: boolean; altitudes: boolean;
  moves: number; explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; PAD: number; MIN_GAP: number; MIN_LINE: number;
  DEFAULT: { A: Pt; B: Pt; C: Pt; M: Pt };
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  angle(v: Pt, p: Pt, q: Pt): number;
  lineAngle(v: Pt, p: Pt, q: Pt): number;
  altitudeFoot(a: Pt, b: Pt, c: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry;
  residuals(state: State, g: Geometry): Residuals | null;
  describe(state: State): string;
};

const core = (): Core => cores["ortho-reflections"].OrthoReflectionsCore as unknown as Core;

/* The live page's saved illustration, from porting/live-fixtures/ortho-reflections.json. */
const EXAMPLE = {
  A: { x: 200.81003582740334, y: 75.03197977188712 },
  B: { x: 150.97672843522912, y: 206.76018714809462 },
  C: { x: 273.50499333809313, y: 135.09980019037042 },
  M: { x: 240, y: 12 },
};
const EXAMPLE_ARGS = JSON.stringify(EXAMPLE);
/* Residuals are normalised by a side length; this is the "holds" cut-off. */
const HOLDS = 1e-6;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const round = (v: number, digits = 6): number | null => finite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : null;
/** Tiny residuals are printed as 3.7e-14 rather than rounded to zero. */
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && finite(v) ? Number(v.toExponential(3)) : null;
const deg = (rad: number): number | null => round((rad * 180) / Math.PI, 4);
const pt = (p: unknown): Pt | null => {
  if (!isPlain(p) || !finite(p.x) || !finite(p.y)) return null;
  return { x: round(p.x)!, y: round(p.y)! };
};
const circle = (c: unknown): Circle | null => {
  if (!isPlain(c) || !finite(c.r)) return null;
  const center = pt(c.c);
  return center ? { c: center, r: round(c.r)! } : null;
};

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    [x, y] = raw;
  } else if (isPlain(raw)) {
    x = raw.x; y = raw.y;
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!finite(x) || !finite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function flag(source: Json, key: string, fallback: boolean): boolean {
  const raw = source[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  return raw;
}

/** A real core state: missing dots keep the applet's opening position. */
function buildState(C: Core, source: Json): State {
  if (!isPlain(source)) throw new Error("arguments must be an object with A, B, C and M points");
  const seed = C.start({});
  const at = (key: "A" | "B" | "C" | "M"): Pt =>
    source[key] === undefined || source[key] === null ? seed[key] : readPoint(source[key], key);
  return C.start({
    A: at("A"), B: at("B"), C: at("C"), M: at("M"),
    names: flag(source, "names", seed.names),
    altitudes: flag(source, "altitudes", seed.altitudes),
  });
}

function geometry(C: Core, s: State) {
  const g = C.compute(s);
  return { g, r: g.degenerate ? null : C.residuals(s, g) };
}

function degenerateNote(reason: string | undefined): string {
  if (reason === "line") return "A, B and C lie on one line, so there is no triangle and no orthocenter.";
  if (reason === "reflection") return "H sits on a sideline (the right-triangle case), so the applet's angle-based reflection has no angle to rotate by and it draws no Q.";
  if (reason === "orthocenter" || reason === "feet") return "The altitudes do not meet in a drawable point; move the corners apart.";
  if (reason === "circle") return "The three corners do not determine a drawable circle; move a corner.";
  return "Move the four dots to draw the construction.";
}

/** The page's claims, all measured by the core at one state. */
function reading(C: Core, s: State) {
  const { g, r } = geometry(C, s);
  if (!r) {
    return {
      degenerate: true as const,
      reason: g.reason,
      board: { width: C.WIDTH, height: C.HEIGHT },
      triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C), M: pt(s.M) },
      status: C.describe(s),
      note: degenerateNote(g.reason),
    };
  }
  const alpha = C.lineAngle(g.sides.a.T, g.B, g.H);
  const beta = C.lineAngle(g.sides.b.T, g.C, g.H);
  const angleAtQ = C.angle(g.pairs.ab, g.sides.a.T, g.sides.b.T);
  const standInDistance = C.dist(g.sides.a.T, g.H);
  const sideBC = C.dist(g.B, g.C);
  return {
    degenerate: false as const,
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: { A: pt(g.A), B: pt(g.B), C: pt(g.C), M: pt(g.M) },
    circumcircle: circle(g.circle),
    orthocenter: pt(g.H),
    altitudeFeet: { a: pt(g.feet.a), b: pt(g.feet.b), c: pt(g.feet.c) },
    mirrorsOfH: { a: pt(g.K.a), b: pt(g.K.b), c: pt(g.K.c) },
    reflectedLines: {
      a: { T: pt(g.lines.a.T), K: pt(g.lines.a.K) },
      b: { T: pt(g.lines.b.T), K: pt(g.lines.b.K) },
      c: { T: pt(g.lines.c.T), K: pt(g.lines.c.K) },
    },
    commonPoint: pt(g.Q),
    crossings: { ca: pt(g.pairs.ca), ab: pt(g.pairs.ab), bc: pt(g.pairs.bc) },
    crossingsDrawn: Object.values(g.pairs).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)).length,
    residuals: {
      kOnCircle: sig(r.kOnCircle), kAgrees: sig(r.kAgrees),
      qOnCircle: sig(r.qOnCircle), concur: sig(r.concur),
      altitudes: sig(r.altitudes), angleSum: sig(r.angleSum), angleChase: sig(r.angleChase),
    },
    claimsHold: {
      kOnCircle: r.kOnCircle < HOLDS, kAgrees: r.kAgrees < HOLDS,
      qOnCircle: r.qOnCircle < HOLDS, concur: r.concur < HOLDS,
      altitudes: r.altitudes < HOLDS, angleSum: r.angleSum < HOLDS,
      angleChase: r.angleChase < HOLDS,
    },
    angle: {
      alphaDeg: deg(alpha), betaDeg: deg(beta), angleCDeg: deg(g.angleC),
      sumDeg: deg(alpha + beta + g.angleC),
      angleAtQDeg: deg(angleAtQ),
      expectedAtQDeg: deg(Math.PI - 2 * g.angleC),
      angleSumResidual: sig(r.angleSum), angleChaseResidual: sig(r.angleChase),
    },
    sideBCStandIn: {
      used: standInDistance > 50 * sideBC,
      distanceOverSideLength: round(standInDistance / sideBC),
    },
    status: C.describe(s),
  };
}

/**
 * The farthest point from H along a side's direction that still fits on the
 * board: start clamps M to the board, so an off-board parallel M would quietly
 * stop being parallel. Any distance works, since parallelPoint uses only the
 * direction B - C.
 */
function parallelProbeM(C: Core, h: Pt, dir: Pt): { m: Pt; feasible: boolean } {
  let tmin = 0, tmax = 1;
  const limits: Array<[number, number, number, number]> = [
    [h.x, dir.x, C.PAD, C.WIDTH - C.PAD],
    [h.y, dir.y, C.PAD, C.HEIGHT - C.PAD],
  ];
  for (const [v, d, lo, hi] of limits) {
    if (Math.abs(d) < 1e-12) {
      if (v < lo || v > hi) return { m: h, feasible: false };
    } else {
      const a = (lo - v) / d, b = (hi - v) / d;
      tmin = Math.max(tmin, Math.min(a, b));
      tmax = Math.min(tmax, Math.max(a, b));
    }
  }
  const t = Math.min(1, tmax);
  if (t < tmin || tmax < 0) return { m: h, feasible: false };
  const m = { x: h.x + t * dir.x, y: h.y + t * dir.y };
  return { m, feasible: C.dist(m, h) >= C.MIN_LINE };
}

export function actions(): GameActions {
  return {
    carnot_reflections: {
      describe:
        "For triangle ABC (corners as [x, y] or { x, y } in the 400 x 300 board, y down) and a point M on a line through the orthocenter, run Carnot's construction: find H, the altitude feet, the three mirrors K on the circumcircle, the three reflected lines and the point Q where each pair meets. Reports Q, all three crossings and normalized residuals for the circle, concurrence, altitudes and the two ways of finding K; optional names and altitudes mirror the page's checkboxes. Residuals near zero mean the three mirror lines really do meet on the circumcircle; a right triangle instead reports the applet's degenerate reflection, where no Q is drawn.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const m = reading(C, s);
        if (m.degenerate) {
          return {
            ...m,
            note: "No Carnot picture can be measured here. " + m.note +
              " Move the dots to a non-right triangle with M off H to see the three reflections meet on the circle.",
          };
        }
        return {
          ...m,
          note:
            `H = ${JSON.stringify(m.orthocenter)}; its mirrors ${JSON.stringify(m.mirrorsOfH)} lie on the circle ` +
            `${JSON.stringify(m.circumcircle)} (residual ${m.residuals.kOnCircle}, and the two ways of finding K differ by ${m.residuals.kAgrees}). ` +
            `The three reflected lines give crossings ${JSON.stringify(m.crossings)}, so Q = ${JSON.stringify(m.commonPoint)} ` +
            `is the same point (concur residual ${m.residuals.concur}) and lies on the circle (residual ${m.residuals.qOnCircle}). ` +
            "This is Carnot's theorem: reflecting a line through the orthocenter in the three sidelines gives three lines concurrent on the circumcircle.",
        };
      },
    },

    angle_and_quirks: {
      describe:
        "At the same triangle, check the page's old-page angle chase: alpha + beta + angle C = 180 degrees and the angle at Q between the first two mirrors is 2(90 - C), where alpha and beta are the smaller angles the moving line makes with BC and AC. Then probe two drawing quirks with the real core: a line through H parallel to BC (M is picked along BC's direction as far as the board allows), where the missing crossing T becomes a stand-in 100 side-lengths away (the circle residuals grow but stay small), and a fixed right triangle with its right angle at A, where H is that corner, the reflection is undefined and no Q is drawn. Arguments A, B, C, M, names and altitudes are as in carnot_reflections; the two probes otherwise use this triangle and a built-in right triangle.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const m = reading(C, s);
        if (m.degenerate) {
          throw new Error("angle_and_quirks needs a drawable picture: " + m.note);
        }
        const { g, r } = geometry(C, s);
        const alpha = C.lineAngle(g.sides.a.T, g.B, g.H);
        const beta = C.lineAngle(g.sides.b.T, g.C, g.H);
        const angleAtQ = C.angle(g.pairs.ab, g.sides.a.T, g.sides.b.T);

        const { m: wanted, feasible } = parallelProbeM(C, g.H, C.sub(g.B, g.C));
        const parallel = C.start({ ...s, M: wanted });
        const parallelGeometry = geometry(C, parallel);
        const pg = parallelGeometry.g;
        const pr = feasible ? parallelGeometry.r : null;
        const sideBC = C.dist(g.B, g.C);
        const standInOverSide = !feasible || pg.degenerate
          ? null : round(C.dist(pg.sides.a.T, pg.H) / sideBC);

        const right = C.start({
          A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, C: { x: 100, y: 250 }, M: { x: 240, y: 12 },
        });
        const rightGeometry = geometry(C, right);
        const rightFootA = C.altitudeFoot(right.A, right.B, right.C);
        const rightFootB = C.altitudeFoot(right.B, right.C, right.A);
        const rightH = C.intersect(right.A, rightFootA, right.B, rightFootB);

        return {
          triangle: m.triangle,
          angleIdentity: {
            alphaDeg: deg(alpha), betaDeg: deg(beta), angleCDeg: deg(g.angleC),
            sumDeg: deg(alpha + beta + g.angleC),
            angleAtQDeg: deg(angleAtQ), expectedAtQDeg: deg(Math.PI - 2 * g.angleC),
            sumResidual: sig(r!.angleSum), chaseResidual: sig(r!.angleChase),
            holds: r!.angleSum < HOLDS && r!.angleChase < HOLDS,
            note: "In the arrangement on the old page alpha + beta + C = 180 degrees, so the two mirrors meet at 2(alpha + beta) - 180 = 2(90 - C) degrees. The core compares sin(angle at Q) with sin(2C), since the smaller angle can be the supplementary one outside that figure.",
          },
          parallelProbe: {
            side: "BC (a)",
            usedM: pt(parallel.M),
            feasible,
            degenerate: !feasible || pg.degenerate,
            reason: !feasible ? "no in-board point along BC's direction is far enough from H" : pg.degenerate ? pg.reason : null,
            standInDistanceOverSide: standInOverSide,
            residuals: pr ? {
              kOnCircle: sig(pr.kOnCircle), qOnCircle: sig(pr.qOnCircle),
              concur: sig(pr.concur), angleSum: sig(pr.angleSum),
            } : null,
            note: feasible
              ? "With no crossing on BC the applet puts T one hundred side-lengths from H along BC's direction. The drawing is then only approximate: the circle and concurrence residuals stay small, but the angle sum measured at that far-away stand-in is no longer the page's identity."
              : "This H and this side direction leave no room on the board for M far enough from H, so the parallel-line stand-in cannot be probed at this triangle; the core's start would clamp M and break the parallelism.",
          },
          rightTriangleProbe: {
            triangle: { A: pt(right.A), B: pt(right.B), C: pt(right.C) },
            orthocenter: pt(rightH),
            hIsCornerA: C.dist(rightH, right.A) < 1e-6,
            degenerate: rightGeometry.g.degenerate, reason: rightGeometry.g.reason,
            status: C.describe(right),
            note: "At a right angle H is the corner itself and two sidelines run through it, so the applet has no angle to rotate H by, the reflection fails and Q is not drawn. The port keeps that quirk; move a corner off the right angle to see Carnot's theorem again.",
          },
        };
      },
    },
  };
}

/** Echo the fields the page saved with Track.state, plus a fresh core reading. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Ortho Reflections state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Ortho Reflections position must be an object");
  const C = core();
  const s = buildState(C, state);
  s.moves = num(state, "moves", 0);
  s.explored = state.explored === true;
  const m = reading(C, s);
  const result = C.result(s);
  return {
    ...state,
    stateVersion,
    saved: {
      A: pt(state.A), B: pt(state.B), C: pt(state.C), M: pt(state.M),
      H: pt(state.H), Q: pt(state.Q),
      K: isPlain(state.K)
        ? { a: pt(state.K.a), b: pt(state.K.b), c: pt(state.K.c) }
        : null,
      feet: isPlain(state.feet)
        ? { a: pt(state.feet.a), b: pt(state.feet.b), c: pt(state.feet.c) }
        : null,
      circle: circle(state.circle),
      names: state.names === true, altitudes: state.altitudes === true,
    },
    moves: s.moves,
    explored: s.explored,
    result,
    done: result === "done",
    ...m,
    note: m.degenerate
      ? "Track.state saved these dots and flags, but the core cannot draw a Carnot picture from them. " + m.note
      : "Track.state saved the four draggable dots and the two checkboxes; the page also saved H, Q, K, the altitude feet and the circumcircle. The core rebuilds all of them from A, B, C and M and measures Carnot's circle, concurrence and angle claims, reporting 3 of 3 crossings when they agree. This is a demo, so exploring it is recorded as done.",
  };
}

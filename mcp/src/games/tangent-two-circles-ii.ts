/*
 * run_game_logic actions and saved-position reader for Tangent to Two Circles
 * II. Real core: tangent-two-circles-ii/tangent-two-circles-ii-core.js ->
 * src/generated/cores.js at build time. The two circles, their common tangents,
 * the auxiliary-circle construction, N on circle Q, the centre of similitude C
 * and the status line all come from TangentTwoCirclesIICore. This file checks
 * inputs, rebuilds the figure and measures what the core drew. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type State = {
  Om: Pt; P: Pt; Qm: Pt; R: Pt; M: Pt; showNames: boolean;
};
type Facts = {
  O: Pt; Q: Pt; P: Pt; R: Pt; Om: Pt; Qm: Pt; M: Pt;
  rO: number; rQ: number; d: number; external: boolean;
  circleO: Circle; circleQ: Circle; aux: Circle; small: Pt; big: Pt; thales: Circle;
  K: Pt | null; noDraw: boolean;
  U: Pt | null; S: Pt | null; T1: Pt | null; S1: Pt | null; T2: Pt | null; S2: Pt | null;
  pairs: [Pt, Pt][]; C: Pt | null; N: Pt | null; normal: Pt | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; HANDLES: string[]; BASE: string[];
  start(): State;
  clampPoint(s: State, name: string, q: Pt): Pt;
  move(s: State, name: string, q: Pt): State;
  translate(s: State, dx: number, dy: number): State;
  option(s: State, name: string, value: boolean): State;
  compute(s: State): Facts;
  tangentCount(f: Facts): number;
  describe(f: Facts, s: State): string;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentTwoCirclesIICore: Core }>)["tangent-two-circles-ii"].TangentTwoCirclesIICore;

const HANDLES = ["Om", "P", "Qm", "R", "M"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null =>
  !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ? null : { x: r6(p.x), y: r6(p.y) };

/** A handle position the page's clamp can put on its 400 by 300 board. */
function boardPoint(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < C.MARGIN - 1e-6 || x > C.WIDTH - C.MARGIN + 1e-6 ||
      y < C.MARGIN - 1e-6 || y > C.HEIGHT - C.MARGIN + 1e-6) {
    throw new Error(`${label} must be {x,y} with x from ${C.MARGIN} to ${C.WIDTH - C.MARGIN} and ` +
      `y from ${C.MARGIN} to ${C.HEIGHT - C.MARGIN}`);
  }
  return { x, y };
}

/** The opening figure, with any handle moved through the core and names overridden. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const k of HANDLES) {
    if (a[k] != null) s = C.move(s, k, boardPoint(C, a[k], `argument "${k}"`));
  }
  if (a.showNames != null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s = C.option(s, "showNames", a.showNames as boolean);
  }
  return s;
}

/** Perpendicular distance from a point to a line through two points. */
function pointLineDistance(C: Core, p: Pt, a: Pt, b: Pt): number {
  const len = C.dist(a, b);
  if (!(len > 1e-9)) return C.dist(p, a);
  return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
}

/** Everything the core computed for the figure the page would draw. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: Object.fromEntries(HANDLES.map((k) => [k, pt(s[k])])),
    showNames: s.showNames,
    circles: {
      O: { center: pt(f.O), radius: r6(f.rO) },
      Q: { center: pt(f.Q), radius: r6(f.rQ) },
    },
    centreDistance: r6(f.d),
    externalTangents: f.external,
    tangentCount: C.tangentCount(f),
    figureDrawn: !f.noDraw,
    auxiliaryCircle: { center: pt(f.aux.center), radius: r6(f.aux.r) },
    construction: { lowerIntersectionU: pt(f.U), upperIntersectionS: pt(f.S), contactK: pt(f.K) },
    tangencyPoints: { T1: pt(f.T1), S1: pt(f.S1), T2: pt(f.T2), S2: pt(f.S2) },
    tangentLines: f.pairs.map((pair) => [pt(pair[0]), pt(pair[1])]),
    similitudeCentreC: pt(f.C),
    matchingPointN: pt(f.N),
    says: C.describe(f, s),
  };
}

/** Each drawn tangent line, measured against both circles it should touch. */
function tangency(C: Core, f: Facts) {
  return f.pairs.map((pair) => {
    const [p, q] = pair;
    const dO = pointLineDistance(C, f.O, p, q);
    const dQ = pointLineDistance(C, f.Q, p, q);
    return {
      line: [pt(p), pt(q)],
      distanceFromO: r6(dO), radiusO: r6(f.rO), errorO: r6(dO - f.rO),
      distanceFromQ: r6(dQ), radiusQ: r6(f.rQ), errorQ: r6(dQ - f.rQ),
    };
  });
}

/** M, N and C line up, and OM : ON is the ratio of the two radii. */
function alignment(C: Core, s: State, f: Facts) {
  if (f.noDraw || !f.N) {
    return { found: false, holds: false, note: "No matching point N on circle Q was constructed." };
  }
  const OM = C.dist(f.O, s.M);
  const ON = C.dist(f.Q, f.N);
  const radiusRatio = f.rQ > 0 ? f.rO / f.rQ : null;
  const distanceRatio = ON > 0 ? OM / ON : null;
  const offLine = f.C && Number.isFinite(f.C.x) && Number.isFinite(f.C.y)
    ? pointLineDistance(C, s.M, f.C, f.N)
    : Math.abs(s.M.y - f.N.y); // equal radii: the tangents, and MN, are parallel
  return {
    found: true,
    OM: r6(OM), ON: r6(ON),
    radiusRatio: radiusRatio === null ? null : r6(radiusRatio),
    distanceRatio: distanceRatio === null ? null : r6(distanceRatio),
    distanceFromMToLineCN: r6(offLine),
    CIsAtInfinity: !f.C || !Number.isFinite(f.C.x),
    holds: radiusRatio !== null && distanceRatio !== null &&
      Math.abs(radiusRatio - distanceRatio) < 1e-4 && offLine < 1e-4,
    note: "QN is parallel to OM with the sense of the drawn tangents, so M, N and the centre of similitude C " +
      "are collinear and OM : ON equals rO : rQ.",
  };
}

const INPUTS = "Om and Qm are the circle centres, P and R fix the radii, and M is a point on circle O; each is " +
  "given as {x,y} inside the 400 by 300 board (x 14..386, y 14..286). Moving a base handle gives all four base " +
  "handles the same y and puts M back on circle O; showNames (true/false) is the checkbox. " +
  "Anything omitted is as the page opens. Every reported point comes from the core, not from the input text.";

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build the two circles and their common tangents with the auxiliary-circle construction, then " +
        "add N on circle Q and C where the tangents meet. Report the handles, circles, contact points, tangent " +
        "lines, tangency count and the page's status line. " + INPUTS,
      args: '{"R":{"x":340,"y":210}}',
      run: (args) => report(core(), picture(core(), args)),
    },
    tangent_check: {
      describe: "Use the same figure as figure and measure the perpendicular distance from each circle's centre " +
        "to each of the two drawn tangent lines: it must equal that circle's radius, for both outside and " +
        "crossing tangents. Degenerate figures are reported instead of being called a success. " + INPUTS,
      args: '{"P":{"x":60,"y":180}}',
      run: (args) => {
        const C = core(), f = C.compute(picture(C, args));
        const checks = tangency(C, f);
        return {
          externalTangents: f.external, tangentCount: C.tangentCount(f),
          lines: checks,
          holds: !f.noDraw && checks.length === 2 &&
            checks.every((c) => Math.abs(c.errorO) < 1e-4 && Math.abs(c.errorQ) < 1e-4),
          note: "A tangent to a circle is exactly one radius away from its centre.",
        };
      },
    },
    similitude: {
      describe: "Check the applet's point N: QN is parallel to OM with the sign chosen from the drawn tangents, " +
        "so M, N and C lie on one line and OM : ON equals the radii' ratio. When the radii match, C is at " +
        "infinity and the line MN is parallel to the tangents. " + INPUTS,
      args: '{"M":{"x":120,"y":180}}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s);
        return {
          ...alignment(C, s, f),
          matchingPointN: pt(f.N), similitudeCentreC: pt(f.C),
          says: C.describe(f, s),
        };
      },
    },
    drag: {
      describe: "Move one of the five handles toward {x,y} with the page's own move: a base handle puts all four " +
        "base points on the new centre line and projects M back onto circle O, while dragging M only slides it " +
        "around that circle. Report where the handle lands and the figure before and after. " + INPUTS +
        ' "handle" is Om, P, Qm, R or M and "to" is {x,y}.',
      args: '{"handle":"M","to":{"x":120,"y":180}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !HANDLES.includes(h as typeof HANDLES[number])) {
          throw new Error('argument "handle" must be Om, P, Qm, R or M');
        }
        const to = boardPoint(C, args.to, 'argument "to"');
        const moved = C.move(s, h as typeof HANDLES[number], to);
        const was = s[h as typeof HANDLES[number]];
        const placed = moved[h as typeof HANDLES[number]];
        return {
          handle: h, requested: pt(to), was: pt(was), placedAt: pt(placed),
          moved: C.dist(was, placed) > 1e-9,
          before: report(C, s), after: report(C, moved),
        };
      },
    },
  };
}

/**
 * Check the saved handles are a picture the page can draw, then rebuild it
 * with the same core and measure it afresh.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent to Two Circles II state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent to Two Circles II position must be an object");
  const allowed = [...HANDLES, "showNames"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent to Two Circles II position has an unknown field "${k}"`);
  }
  const C = core();
  const s = C.start();
  for (const k of HANDLES) {
    if (!(k in state)) throw new Error(`saved ${k} is missing`);
    s[k] = boardPoint(C, state[k], `saved ${k}`);
  }
  // UpdatePoints() gives the four base handles one common y; UpdateM() keeps M
  // on circle O (or at O when the circle has collapsed).
  const centreY = s.Om.y;
  for (const k of ["P", "Qm", "R"] as const) {
    if (Math.abs(s[k].y - centreY) > 1e-6) throw new Error(`saved ${k} is off the common centre line`);
  }
  const { O } = s.Om.x < s.Qm.x ? { O: s.Om } : { O: s.Qm };
  const rO = C.dist(O, s.P);
  const offCircle = rO <= 1 ? C.dist(O, s.M) : Math.abs(C.dist(O, s.M) - rO);
  if (offCircle > 1e-4) throw new Error("saved M is not on circle O");
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be true or false");
  s.showNames = state.showNames as boolean;

  const f = C.compute(s);
  const opening = C.start();
  const openingPicture = HANDLES.every((k) => C.dist(s[k], opening[k]) < 1e-6) && s.showNames;
  return {
    stateVersion, kind: "demo", openingPicture, ...report(C, s),
    alignment: alignment(C, s, f),
    note: "The saved handles were checked against the core's own board and circle, then rebuilt and measured " +
      "with the same core the page draws from. " + C.describe(f, s),
  };
}

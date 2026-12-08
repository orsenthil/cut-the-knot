/*
 * run_game_logic actions and saved-position reader for Symmedian in a Right
 * Triangle. Real core: symmedian-altitude/symmedian-altitude-core.js ->
 * src/generated/cores.js at build time; the midpoint M, the altitude foot H,
 * the 30-pixel shifts, the angles and the status line all come from
 * SymmedianAltitudeCore. This file only validates, measures and reports.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  C: Pt; A: Pt; B: Pt;
  showNames: boolean; showPremise: boolean; showStatement: boolean; showHint: boolean;
};
type Figure = {
  A: Pt; B: Pt; C: Pt; M: Pt; H: Pt; v: Pt; valid: boolean;
  Ap: Pt; Mp: Pt; Bp: Pt;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; OPTIONS: string[];
  start(): State;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  compute(s: State): Figure;
  describe(s: State, f: Figure): string;
  dist(p: Pt, q: Pt): number;
  angle(v: Pt, p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SymmedianAltitudeCore: Core }>)["symmedian-altitude"].SymmedianAltitudeCore;

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showPremise", "showStatement", "showHint"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const near = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) < tol;

/** A point argument: finite {x,y}, with only those two fields. */
function finitePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
    throw new Error(`${label} must have finite numbers x and y`);
  }
  return { x, y };
}

/** A point the page can actually save: inside the core's own drag clamp. */
function onBoard(K: Core, v: unknown, label: string): Pt {
  const p = finitePoint(v, label);
  const xHi = K.WIDTH - K.MARGIN, yHi = K.HEIGHT - K.MARGIN;
  if (p.x < K.MARGIN || p.x > xHi || p.y < K.MARGIN || p.y > yHi) {
    throw new Error(`${label} must have x from ${K.MARGIN} to ${xHi} and y from ${K.MARGIN} to ${yHi}`);
  }
  return p;
}

/** The opening figure, with any drag targets and checkboxes replaced by the core's own rules. */
function picture(K: Core, a: Json): State {
  let s = K.start();
  for (const k of ["C", "A", "B"] as const) {
    if (a[k] != null) s = K.move(s, k, finitePoint(a[k], `argument "${k}"`));
  }
  for (const flag of FLAGS) {
    if (a[flag] == null) continue;
    if (typeof a[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
    s = K.option(s, flag, a[flag] as boolean);
  }
  return s;
}

type Reading = {
  corners: { A: Pt; B: Pt; C: Pt };
  options: { showNames: boolean; showPremise: boolean; showStatement: boolean; showHint: boolean };
  figureDrawn: boolean;
  midpointM: Pt; altitudeFootH: Pt;
  shifted: { A: Pt; M: Pt; B: Pt }; shiftVector: Pt;
  lengths: { CA: number; CB: number; AB: number; CM: number; CH: number; AH: number; BH: number };
  anglesDegrees: { ACM: number; BCH: number; CAB: number; MCA: number };
  mirrorAnglesAgree: boolean; rightAngleAtC: boolean; rightAngleAtH: boolean;
  says: string;
};

/** Measure the figure entirely with the core: no geometry is re-derived here. */
function report(K: Core, s: State): Reading {
  const f = K.compute(s);
  const acm = K.angle(f.C, f.A, f.M), bch = K.angle(f.C, f.B, f.H);
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    options: {
      showNames: s.showNames, showPremise: s.showPremise,
      showStatement: s.showStatement, showHint: s.showHint,
    },
    figureDrawn: f.valid,
    midpointM: pt(f.M), altitudeFootH: pt(f.H),
    shifted: { A: pt(f.Ap), M: pt(f.Mp), B: pt(f.Bp) }, shiftVector: pt(f.v),
    lengths: {
      CA: r6(K.dist(f.C, f.A)), CB: r6(K.dist(f.C, f.B)), AB: r6(K.dist(f.A, f.B)),
      CM: r6(K.dist(f.C, f.M)), CH: r6(K.dist(f.C, f.H)),
      AH: r6(K.dist(f.A, f.H)), BH: r6(K.dist(f.B, f.H)),
    },
    anglesDegrees: {
      ACM: r6(acm), BCH: r6(bch),
      CAB: r6(K.angle(f.A, f.C, f.B)), MCA: r6(K.angle(f.C, f.M, f.A)),
    },
    mirrorAnglesAgree: near(acm, bch),
    rightAngleAtC: near(K.angle(f.C, f.A, f.B), 90),
    rightAngleAtH: near(K.angle(f.H, f.C, f.A), 90) && near(K.angle(f.H, f.C, f.B), 90),
    says: K.describe(s, f),
  };
}

const POINTS = "C, A and B are drag targets {x,y}; the core keeps A level with C and B in line with C, " +
  "so the right angle at C survives. Show flags are showNames, showPremise, showStatement and showHint. " +
  "Anything omitted is as the page opens. Every point, length, angle and the status line come from the core.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the right triangle ABC, the median CM and the altitude CH, and report M, H, the 30-pixel shifted copies, the seven lengths, the angles at C and A, and the page's status line. " + POINTS,
      args: '{"A":{"x":302,"y":240},"showPremise":true,"showStatement":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    drag_corner: {
      describe: "Drag one corner toward a point using the page's own clamp, and report the figure before and after: where the corner lands, M, H, the matching angles and the status line in each. " + POINTS + ' "handle" is A, B or C and "to" is {x,y}.',
      args: '{"handle":"C","to":{"x":120,"y":200}}',
      run: (args) => {
        const K = core(), s = picture(K, args), h = args.handle;
        if (h !== "A" && h !== "B" && h !== "C") throw new Error('argument "handle" must be "A", "B" or "C"');
        const to = finitePoint(args.to, 'argument "to"');
        const moved = K.move(s, h, to);
        return {
          handle: h, requested: pt(to), placedAt: pt(moved[h]),
          before: report(K, s), after: report(K, moved),
          note: "A stays level with C and B stays above C, so the angle at C stays 90 degrees; " +
            "the angle between the median and CA still matches the angle between CH and CB.",
        };
      },
    },
    mirror_angles: {
      describe: "Move C to each point of a list with the page's own clamp, and report angle ACM beside angle BCH at every stop and whether the median and the altitude stay mirror images. " + POINTS + ' "cs" is a list of 1 to 12 {x,y} drag targets.',
      args: '{"cs":[{"x":120,"y":200},{"x":150,"y":150},{"x":80,"y":270}]}',
      run: (args) => {
        const K = core(), base = picture(K, args), cs = args.cs;
        if (!Array.isArray(cs) || cs.length < 1 || cs.length > 12) {
          throw new Error('argument "cs" must be a list of 1 to 12 {x,y} drag targets');
        }
        const rows = cs.map((raw, i) => {
          const requested = finitePoint(raw, `cs[${i}]`);
          const s = K.move(base, "C", requested), f = K.compute(s);
          const acm = K.angle(f.C, f.A, f.M), bch = K.angle(f.C, f.B, f.H);
          return {
            requested: pt(requested), atC: pt(s.C), A: pt(s.A), B: pt(s.B),
            angleACM: r6(acm), angleBCH: r6(bch), difference: r6(acm - bch),
            equal: near(acm, bch), figureDrawn: f.valid,
          };
        });
        return {
          rows, allAgree: rows.every((r) => r.equal),
          note: "Because M is the midpoint of the hypotenuse of the right triangle, MC = MA and " +
            "angle MCA equals angle CAB; the similar triangle gives angle BCH equal to angle CAB as well.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Symmedian Altitude state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Symmedian Altitude position must be an object");
  const allowed = ["A", "B", "C", ...FLAGS];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Symmedian Altitude position has an unknown field "${k}"`);
  }
  const K = core(), s = K.start();
  for (const k of CORNERS) {
    s[k] = onBoard(K, state[k], `saved ${k}`);
  }
  // The page never breaks the right angle: dragging C moves A's y and B's x with it.
  if (!near(s.A.y, s.C.y, 1e-9) || !near(s.B.x, s.C.x, 1e-9)) {
    throw new Error("saved A must be level with C and saved B must be in line with C");
  }
  for (const flag of FLAGS) {
    if (typeof state[flag] !== "boolean") throw new Error(`saved ${flag} must be a boolean`);
    s[flag] = state[flag] as boolean;
  }
  const opening = K.start();
  const openingPicture = CORNERS.every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(K, s),
    note: "A picture to explore, with no win or loss. " +
      "The saved corners and checkboxes are rebuilt with the same core the page draws from; " +
      "if a side has collapsed the core reports that nothing can be drawn.",
  };
}

/*
 * run_game_logic actions and saved-position reader for Pitot.
 *
 * The real core is pitot/pitot-core.js, copied into src/generated/cores/ at
 * build time. Four blue handles A, D, C, B ride on one fixed circle; the line
 * at right angles to the radius at each handle is a tangent, and neighbouring
 * tangents meet in the four corners of the figure. From any corner the two
 * tangent pieces to the circle are equal (a, b, c, d, each printed twice), so
 * AB + CD = BC + DA when the circle is inside; when it is outside the page's
 * AB + BC = CD + DA (or the other neighbouring pair) takes over. Overlaying
 * the two outside cases gives Urquhart's theorem. Every number below is
 * measured by that core, in the board's 550 x 450 units with y down.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p: Pt; q: Pt };
type Angles = Record<string, number>;
type State = {
  angles: Angles;
  showVertices: boolean;
  showTangency: boolean;
  showSegments: boolean;
  explored: boolean;
  moves: number;
};
type Compute = {
  center: Pt;
  radius: number;
  points: Record<string, Pt>;
  lines: Record<string, Line>;
  corners: Record<string, Pt>;
  halves: Record<string, [number, number]>;
  ok: boolean;
  circle: { center: Pt; radius: number };
};
type Measures = Compute & {
  finite: boolean;
  sides: Record<string, number>;
  pitot: number;
  exscriptible: number;
  alternate: number;
  tangentGaps: number[];
  crossed: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CX: number;
  CY: number;
  RADIUS: number;
  PARALLEL_EPS: number;
  B_RANGE: number;
  TWO_PI: number;
  HANDLES: string[];
  CORNERS: string[];
  SIDES: string[];
  OPTIONS: string[];
  START_ANGLES: Angles;
  start(options?: Json): State;
  point(s: State, name: string): Pt;
  points(s: State): Record<string, Pt>;
  compute(s: State): Compute;
  measurements(s: State): Measures;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  dist(a: Pt, b: Pt): number;
  finite(p: Pt): boolean;
  glide(p: Pt): { angle: number; point: Pt } | null;
  pointAt(t: number): Pt;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  describe(s: State): string;
  normAngle(t: number): number;
};

const core = (): Core => cores["pitot"].PitotCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const r3 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e3) / 1e3 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* Scaled residual of a length equality: floating point noise is ~1e-15 here. */
const TOL = 1e-9;
const OPEN_ANGLES = { A: 0, B: 4, C: 2.9, D: 1.2 };
/* B between D (1.2) and pi gives the page's outside-circle figure (3). */
const OUTSIDE_ANGLES = { A: 0, B: 1.8, C: 2.9, D: 1.2 };

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** Handle angles as `angles: {A, B, C, D}` or as four top-level handle keys. */
function readAngles(C: Core, args: Json, defaults: Angles = OPEN_ANGLES): Angles {
  if (!isPlain(args)) throw new Error("arguments must be an object of handle angles");
  const out: Angles = { ...defaults };
  const a = args.angles;
  if (a !== undefined && a !== null) {
    if (!isPlain(a)) throw new Error('argument "angles" must be an object of handle angles');
    for (const name of C.HANDLES) {
      if (a[name] === undefined || a[name] === null) continue;
      const n = Number(a[name]);
      if (!Number.isFinite(n)) {
        throw new Error(`argument "angles.${name}" must be a finite number, got ${JSON.stringify(a[name])}`);
      }
      out[name] = n;
    }
  }
  for (const name of C.HANDLES) {
    if (args[name] === undefined || args[name] === null) continue;
    const n = Number(args[name]);
    if (!Number.isFinite(n)) {
      throw new Error(`argument "${name}" must be a finite number, got ${JSON.stringify(args[name])}`);
    }
    out[name] = n;
  }
  return out;
}

/** A real core state; omitted handles and options keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  const s = C.start({ angles: readAngles(C, args) });
  for (const key of C.OPTIONS) {
    if (args[key] !== undefined && args[key] !== null) {
      (s as unknown as Record<string, unknown>)[key] = !!args[key];
    }
  }
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** What the core says about one picture: sides, the three sums and the tangents. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  const sides = Object.fromEntries(C.SIDES.map((name) => [name, r6(m.sides[name])])) as Record<string, number>;
  const scale = Math.max(
    1, ...C.SIDES.map((name) => Math.abs(m.sides[name])),
    ...Object.values(m.halves).flat(),
  );
  const equality = (key: "pitot" | "exscriptible" | "alternate", statement: string) => ({
    statement,
    error: sig(m.finite ? m[key] / scale : NaN),
    holds: m.finite && Math.abs(m[key]) / scale < TOL,
  });
  const equalities = {
    pitot: equality("pitot", "AB + CD = BC + DA"),
    exscriptible: equality("exscriptible", "AB + BC = CD + DA"),
    alternate: equality("alternate", "AB + DA = BC + CD"),
  };
  const halves = Object.fromEntries(Object.entries(m.halves).map(([letter, pair]) => [letter, {
    lengths: [r6(pair[0]), r6(pair[1])],
    gap: sig(Number.isFinite(pair[0]) && Number.isFinite(pair[1]) ? (pair[0] - pair[1]) / scale : NaN),
    unequal: Number.isFinite(pair[0]) && Number.isFinite(pair[1])
      ? Math.abs(pair[0] - pair[1]) / scale >= TOL : true,
  }])) as Record<string, { lengths: number[]; gap: number | null; unequal: boolean }>;
  const which = !m.finite ? "degenerate"
    : equalities.pitot.holds ? "inside circle (Pitot)"
      : equalities.exscriptible.holds ? "outside circle (exscriptible)"
        : equalities.alternate.holds ? "outside circle (other neighbouring pair)"
          : "no equality";
  return {
    handles: Object.fromEntries(C.HANDLES.map((name) => [name, pt(m.points[name])])) as Record<string, { x: number; y: number } | null>,
    corners: Object.fromEntries(C.CORNERS.map((name) => [name, pt(m.corners[name])])) as Record<string, { x: number; y: number } | null>,
    circle: { center: pt(m.circle.center), radius: r6(m.circle.radius) },
    fixedCircle: { center: pt(m.center), radius: r6(m.radius) },
    sides,
    equalities,
    which,
    halves,
    allTangentPairsEqual: m.finite && Object.values(halves).every((h) => h.unequal === false),
    crossed: m.crossed,
    drawn: m.ok,
    status: C.describe(s),
    result: C.result(s),
    tolerance: TOL,
    scale: r6(scale),
  };
}

const PITOT_NOTE =
  "Pitot's equality AB + CD = BC + DA holds when the circle lies inside the figure; equal tangent lengths from each corner (a twice, b twice, c twice, d twice) are the reason. When the circle lies outside, the page's AB + BC = CD + DA holds, or with the other order of the dots AB + DA = BC + CD. The core measures every side and tangent piece on the board; errors here are divided by the largest length in the picture.";
const URQUHART_NOTE =
  "Urquhart's theorem: with A, B, B' on one line and A, C', C on another, and BC meeting B'C' at D, the equalities AB + BD = AC' + C'D and AB' + B'D = AC + CD imply each other. Here the four lines are the core's tangents at handles A, C, B, D, so A is tA∩tC, B and B' are tA∩tB and tA∩tD, C and C' are tC∩tB and tC∩tD, and D is tB∩tD. Bogomolny calls it 'the most elementary theorem of Euclidean geometry'; the page's correction is that it is the outside-circle overlays that show it, not every order of the four dots.";

export function actions(): GameActions {
  return {
    equal_tangent_pairs: {
      describe:
        "For four handle angles A, D, C, B in radians on the page's circle (given as angles: {A, B, C, D}, or as top-level A/B/C/D keys; omit any to keep the page's opening angles), draw the tangent at each handle and its four corners, and measure the two lengths from each corner to the circle. The core reports both copies of a, b, c and d, their scaled difference, and the side each pair builds. A bad angle is rejected.",
      args: '{"angles":{"A":0,"B":4,"C":2.9,"D":1.2}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        const m = C.measurements(s);
        const built = {
          "AB = a + b": r6(m.halves.a[0] + m.halves.b[0]),
          "BC = b + c": r6(m.halves.b[1] + m.halves.c[0]),
          "CD = c + d": r6(m.halves.c[1] + m.halves.d[0]),
          "DA = d + a": r6(m.halves.d[1] + m.halves.a[1]),
        };
        return {
          ...r,
          sideFromHalves: built,
          sideMeasured: r.sides,
          note: `${PITOT_NOTE} The page's equation (1) adds the two equal pieces at neighbouring corners; the gap column is the scaled difference between the two copies of each letter.`,
        };
      },
    },

    pitot_equality: {
      describe:
        "With the same four handle angles, measure the four sides of the tangent figure and all three possible pairings: AB + CD against BC + DA (Pitot, circle inside), AB + BC against CD + DA (the page's outside-circle case), and AB + DA against BC + CD (the other outside pairing). Scaled residuals say which equality the picture actually shows, alongside the core's own status line and whether the figure is crossed. Omitted handles use the page's opening angles.",
      args: '{"angles":{"A":0,"B":4,"C":2.9,"D":1.2}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: `${PITOT_NOTE} The page's remark that its outside equality covers every self-intersecting quadrilateral is too broad: the core's 'which' field names whichever of the three pairings this order of dots gives.`,
        };
      },
    },

    outside_circle_case: {
      describe:
        "Sweep the fourth handle B around the whole circle with A = 0, D = 1.2 and C = 2.9 fixed (the page's opening arrangement), rebuilding and measuring the figure at each step with the real core, and report the angle intervals where each of the three side equalities holds. An optional steps argument (an integer from 12 to 360, default 120) sets the resolution; this shows that Pitot holds past pi, the page's outside equality holds between D and pi, and the other neighbouring pair holds when B lies between A and D.",
      args: '{"steps":60}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const steps = Math.trunc(numArg(args, "steps", 120));
        if (steps < 12 || steps > 360) throw new Error(`argument "steps" must be between 12 and 360, got ${steps}`);
        const keys = ["pitot", "exscriptible", "alternate"] as const;
        const runs: Record<string, Array<{ from: number; to: number; samples: number }>> = {};
        const lastB: Record<string, number | null> = {};
        for (const key of keys) { runs[key] = []; lastB[key] = null; }
        let skipped = 0;
        for (let i = 0; i <= steps; i++) {
          const b = C.normAngle((C.TWO_PI * i) / steps);
          const s = C.start({ angles: { ...OPEN_ANGLES, B: b } });
          const m = C.measurements(s);
          if (!m.finite) { skipped++; continue; }
          const scale = Math.max(1, ...C.SIDES.map((name) => Math.abs(m.sides[name])));
          for (const key of keys) {
            if (Math.abs(m[key]) / scale < TOL) {
              const previous = lastB[key];
              const last = runs[key][runs[key].length - 1];
              if (last && previous !== null && b - previous <= C.TWO_PI / steps + 1e-9) {
                last.to = r3(b);
                last.samples++;
              } else {
                runs[key].push({ from: r3(b), to: r3(b), samples: 1 });
              }
              lastB[key] = b;
            } else {
              lastB[key] = null;
            }
          }
        }
        return {
          fixedAngles: { A: 0, D: 1.2, C: 2.9 },
          steps,
          skippedNonFinite: skipped,
          intervals: Object.fromEntries(keys.map((key) => [key, runs[key]])),
          current: reading(C, readState(C, {})),
          note: `${PITOT_NOTE} Angles are radians around the fixed circle; a range with no interval means no pairing held at the sampled steps. The outside-circle equality is not universal for every order of the four dots.`,
        };
      },
    },

    urquhart_overlap: {
      describe:
        "Overlay the two outside-circle figures on the core's four tangent lines: A is the crossing of the tangents at handles A and C, B and B' the crossings with the tangents at B and D, C and C' likewise, and D the crossing of the tangents at B and D. The core measures AB + BD against AC' + C'D and AB' + B'D against AC + CD, reporting both scaled residuals; they agree when the circle touches all four lines. The default angles put B at 1.8 radians, inside the outside-circle range; a bad angle or a parallel pair is rejected.",
      args: '{"angles":{"A":0,"B":1.8,"C":2.9,"D":1.2}}',
      run: (args) => {
        const C = core();
        // The page's Urquhart overlay uses an outside-circle figure, so its
        // default opening has B between D and pi rather than at B = 4.
        const s = C.start({ angles: readAngles(C, args, OUTSIDE_ANGLES) });
        s.moves = Math.trunc(numArg(args, "moves", 0));
        const g = C.compute(s);
        if (!g.ok) throw new Error("two tangents are parallel here; move a handle apart and try again");
        const L = g.lines;
        const cross = (x: string, y: string): Pt => C.intersect(L[x].p, L[x].q, L[y].p, L[y].q);
        const A0 = cross("A", "C");
        const D0 = cross("B", "D");
        if (!C.finite(A0) || !C.finite(D0)) {
          throw new Error("the two overlays do not have finite corners at these angles");
        }
        const d = C.dist;
        const parts = {
          first: { AB: d(A0, g.corners.AB), BD: d(g.corners.AB, D0), ACp: d(A0, g.corners.CD), CpD: d(g.corners.CD, D0) },
          second: { ABp: d(A0, g.corners.DA), BpD: d(g.corners.DA, D0), AC: d(A0, g.corners.BC), CD: d(g.corners.BC, D0) },
        };
        const all = [...Object.values(parts.first), ...Object.values(parts.second)];
        const scale = Math.max(1, ...all);
        const pair = (p: Record<string, number>, left: string[], right: string[]) => {
          const l = left.reduce((sum, k) => sum + p[k], 0);
          const r = right.reduce((sum, k) => sum + p[k], 0);
          return {
            statement: `${left.join(" + ")} = ${right.join(" + ")}`,
            left: r6(l),
            right: r6(r),
            error: sig((l - r) / scale),
            holds: Math.abs(l - r) / scale < TOL,
          };
        };
        const first = pair(parts.first, ["AB", "BD"], ["ACp", "CpD"]);
        const second = pair(parts.second, ["ABp", "BpD"], ["AC", "CD"]);
        return {
          angles: Object.fromEntries(C.HANDLES.map((name) => [name, r6(s.angles[name])])),
          overlay: {
            A: pt(A0),
            B: pt(g.corners.AB),
            Bprime: pt(g.corners.DA),
            C: pt(g.corners.BC),
            Cprime: pt(g.corners.CD),
            D: pt(D0),
          },
          first: { ...first, pieces: Object.fromEntries(Object.entries(parts.first).map(([k, v]) => [k, r6(v)])) },
          second: { ...second, pieces: Object.fromEntries(Object.entries(parts.second).map(([k, v]) => [k, r6(v)])) },
          bothHold: first.holds && second.holds,
          tolerance: TOL,
          scale: r6(scale),
          note: `${URQUHART_NOTE} ${PITOT_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pitot state version ${stateVersion}`);
  const C = core();
  if (!isPlain(state)) throw new Error("state must be a plain object of saved fields");
  const s = C.start({ angles: readAngles(C, state) });
  for (const key of C.OPTIONS) {
    if (typeof state[key] === "boolean") {
      (s as unknown as Record<string, unknown>)[key] = state[key];
    }
  }
  s.moves = Math.trunc(numArg(state, "moves", 0));
  // The page saves the status text, not the core's explored flag; a "done"
  // status is how an explored illustration is recorded.
  s.explored = state.result === "done";
  const echoPoints = (v: unknown): Record<string, { x: number; y: number } | null> | null => {
    if (!isPlain(v)) return null;
    return Object.fromEntries(Object.entries(v).map(([k, p]) => [k, pt(p as Pt)]));
  };
  const echoHalves = (v: unknown): Record<string, number[] | null> | null => {
    if (!isPlain(v)) return null;
    return Object.fromEntries(Object.entries(v).map(([k, pair]) => [
      k, Array.isArray(pair) ? pair.map((x) => r6(Number(x))) : null,
    ]));
  };
  return {
    stateVersion,
    angles: Object.fromEntries(C.HANDLES.map((name) => [name, r6(s.angles[name])])),
    points: echoPoints(state.points),
    corners: echoPoints(state.corners),
    halves: echoHalves(state.halves),
    showVertices: s.showVertices,
    showTangency: s.showTangency,
    showSegments: s.showSegments,
    moves: s.moves,
    result: state.result === "done" ? "done" : null,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four handle angles, the derived tangency points, corners and tangent halves, the three checkboxes, the move count and the status text; the core rebuilds the tangents and corners from the angles and re-measures every length. "
        + `${PITOT_NOTE} ${URQUHART_NOTE}`,
    },
  };
}

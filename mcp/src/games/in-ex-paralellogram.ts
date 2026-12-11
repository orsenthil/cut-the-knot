/*
 * run_game_logic actions and saved-position reader for In Ex Paralellogram,
 * Bogomolny's InExParalellogram applet.
 *
 * The real core is in-ex-paralellogram/in-ex-paralellogram-core.js, copied
 * into src/generated/cores/ at build time; every number below is measured by
 * it. Coordinates are board units of the page's 400 x 300 board, y down.
 *
 * Drag the corners of ABC. I is the incenter, H the orthocenter, N the Nagel
 * point and V the Bevan point, and the applet claims H-I-V-N is a
 * parallelogram. The proof is one line: the centroid G sits a third of the
 * way from I to N (Nagel line) and from O to H (Euler line), so N = 3G - 2I
 * and H = 3G - 2O, giving N - H = 2(O - I). Hence the diagonals HV and IN
 * bisect each other and HI = NV, IV = HN. O is the midpoint of IV and S the
 * midpoint of IN. F = (O + H)/2 is the nine-point centre -- the centre of the
 * circle through the side midpoints, the altitude feet and the Euler points --
 * not the Feuerbach point, which is where the incircle touches that nine-point
 * circle.
 *
 * This is an illustration, so there is no win or loss; the tracker records
 * exploration. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { numArray, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Sides { a: number; b: number; c: number; }
interface Circle { center: Pt; radius: number; }
interface State { A: Pt; B: Pt; C: Pt; }

interface Measurements {
  A: Pt; B: Pt; C: Pt;
  sides: Sides;
  doubleArea: number;
  degenerate: boolean;
  I?: Pt;
  ex?: { Ia: Pt; Ib: Pt; Ic: Pt } | null;
  feet?: { Ap: Pt; Bp: Pt; Cp: Pt };
  touch?: { Aq: Pt; Bq: Pt; Cq: Pt };
  circles?: { in: Circle; a: Circle; b: Circle; c: Circle };
  Ha?: Pt; Hb?: Pt; Hc?: Pt;
  H?: Pt; G?: Pt; N?: Pt; V?: Pt; O?: Pt; U?: Pt; F?: Pt; S?: Pt;
}

interface Claims {
  parallelogram: boolean;
  bevanMidpoint: boolean;
  ioHalf: boolean;
  spieker: boolean;
  eulerTrisect: boolean;
  centroidIOU: boolean;
  fuhrmann: boolean;
  ninePoint: boolean;
}

interface CoreType {
  start(options?: { points?: State; width?: number; height?: number }): State;
  sides(s: State): Sides;
  doubleArea(s: State): number;
  measurements(s: State): Measurements;
  tolerance(s: State, m?: Measurements): number;
  claims(s: State): Claims;
  midpoint(p: Pt, q: Pt): Pt;
  distance(p: Pt, q: Pt): number;
  move(s: State, m: { name: string; point: Pt } | null): State | null;
  result(s: State): null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { InExParalellogramCore: CoreType } | undefined>)["in-ex-paralellogram"];
  if (!entry?.InExParalellogramCore) {
    throw new Error(
      'the generated cores have no "in-ex-paralellogram" entry yet: add ' +
      '"in-ex-paralellogram/in-ex-paralellogram-core.js": ["InExParalellogramCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.InExParalellogramCore;
};

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

interface Live {
  I: Pt; H: Pt; N: Pt; V: Pt; O: Pt; G: Pt; F: Pt; S: Pt; U: Pt;
  ex: { Ia: Pt; Ib: Pt; Ic: Pt };
  tolerance: number;
}

/** The centres of a triangle the applet can draw, or null when it is flat or collapsed. */
function live(C: CoreType, s: State, m: Measurements): Live | null {
  if (m.degenerate || !m.I || !m.H || !m.N || !m.V || !m.O || !m.G || !m.F || !m.S || !m.U || !m.ex) {
    return null;
  }
  return {
    I: m.I, H: m.H, N: m.N, V: m.V, O: m.O, G: m.G, F: m.F, S: m.S, U: m.U,
    ex: m.ex,
    tolerance: C.tolerance(s, m),
  };
}

const PARALLELOGRAM_NOTE =
  "H-I-V-N is a parallelogram because G is a third of the way from I to N and from O to H, so N = 3G - 2I " +
  "and H = 3G - 2O, giving N - H = 2(O - I). O is the midpoint of IV and S the midpoint of IN. " +
  "F = (O + H)/2 is the nine-point centre, not the Feuerbach point (the incircle's touch point on the nine-point circle).";

/** One measurements() and one claims() call, shaped for the model. */
function reading(C: CoreType, s: State) {
  const m = C.measurements(s);
  const cl = C.claims(s);
  const L = live(C, s, m);
  const base = {
    sides: { BC_a: round(m.sides.a), CA_b: round(m.sides.b), AB_c: round(m.sides.c) },
    doubleArea: round(m.doubleArea),
    degenerate: m.degenerate,
    claims: cl,
    result: C.result(s),
  };
  if (!L) {
    return {
      ...base,
      valid: false as const,
      note: "The corners are collinear, coincident or too close for the core to build the centres, so it draws nothing.",
    };
  }
  const midHV = C.midpoint(L.H, L.V);
  const midIN = C.midpoint(L.I, L.N);
  const HI = C.distance(L.H, L.I);
  const NV = C.distance(L.N, L.V);
  const IV = C.distance(L.I, L.V);
  const HN = C.distance(L.H, L.N);
  return {
    ...base,
    valid: true as const,
    tolerance: round(L.tolerance),
    excenters: { Ia: pt(L.ex.Ia), Ib: pt(L.ex.Ib), Ic: pt(L.ex.Ic) },
    centres: {
      I: pt(L.I), H: pt(L.H), N: pt(L.N), V: pt(L.V),
      O: pt(L.O), G: pt(L.G), F: pt(L.F), S: pt(L.S), U: pt(L.U),
    },
    parallelogram: {
      order: "H-I-V-N",
      oppositeSides: { HI: round(HI), NV: round(NV), IV: round(IV), HN: round(HN) },
      HIEqualsNV: Math.abs(HI - NV) <= L.tolerance,
      IVEqualsHN: Math.abs(IV - HN) <= L.tolerance,
      midpointOfHV: pt(midHV),
      midpointOfIN: pt(midIN),
      diagonalsShareMidpoint: C.distance(midHV, midIN) <= L.tolerance,
      OIsMidpointOfIV: C.distance(L.O, C.midpoint(L.I, L.V)) <= L.tolerance,
      SIsMidpointOfIN: C.distance(L.S, C.midpoint(L.I, L.N)) <= L.tolerance,
    },
    note: PARALLELOGRAM_NOTE,
  };
}

/** Start at the applet's opening triangle and move any corners given as [x, y]. */
function buildState(C: CoreType, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with optional A, B, C corners as [x, y]");
  }
  let s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    const raw = args[name];
    if (raw === undefined || raw === null) continue;
    if (!Array.isArray(raw) || raw.length !== 2) {
      throw new Error(`argument "${name}" must be [x, y], got ${JSON.stringify(raw)}`);
    }
    const [x, y] = numArray(args, name);
    const next = C.move(s, { name, point: { x, y } });
    if (!next) throw new Error(`argument "${name}" is not a corner the core can move`);
    s = next;
  }
  return s;
}

/** A scalene triangle on the page's 400 x 300 board, used as the example args. */
const EXAMPLE_ARGS = '{"A":[120,235],"B":[320,215],"C":[175,75]}';

export function actions(): GameActions {
  return {
    parallelogram_reading: {
      describe:
        "For triangle ABC (corners as [x, y] in the page's 400 x 300 board, y down; omit a corner for the opening picture), run the real core and report the centres I, H, N, V, O, G, F, S and U plus the three excenters. Checks the parallelogram H-I-V-N: the opposite sides HI and NV, IV and HN, and the shared midpoint of the diagonals HV and IN. F = (O + H)/2 is the nine-point centre, not the Feuerbach point; a flat or collapsed triangle is refused.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        if (!r.valid) {
          throw new Error(
            "A, B and C must be three distinct, non-collinear corners ([x, y]) on the page's " +
            "400 x 300 board: the core cannot meet the bisectors and altitudes for a flat or collapsed triangle.",
          );
        }
        return { triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, ...r };
      },
    },

    check_claims: {
      describe:
        "For triangle ABC (arguments as in parallelogram_reading), tabulate the eight claims the core checks: H-I-V-N is a parallelogram, O is the midpoint of IV, HN = 2 IO, S is the common midpoint of IN, HV and OU, G trisects OH and IN, G is the centroid of IOU, U is the midpoint of HN, and F is the midpoint of OH (the nine-point centre). Each evidence entry gives the constructed point and the gap in board units; a flat or collapsed triangle is refused.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const m = C.measurements(s);
        const cl = C.claims(s);
        const L = live(C, s, m);
        if (!L) {
          throw new Error(
            "A, B and C must be three distinct, non-collinear corners ([x, y]) on the page's " +
            "400 x 300 board: the core cannot meet the bisectors and altitudes for a flat or collapsed triangle.",
          );
        }
        const gap = (p: Pt, q: Pt): number => round(C.distance(p, q));
        const third = (p: Pt, q: Pt): Pt => ({ x: (2 * p.x + q.x) / 3, y: (2 * p.y + q.y) / 3 });
        const mean3 = (p: Pt, q: Pt, r: Pt): Pt => ({
          x: (p.x + q.x + r.x) / 3,
          y: (p.y + q.y + r.y) / 3,
        });
        const midIN = C.midpoint(L.I, L.N);
        const midHV = C.midpoint(L.H, L.V);
        const midOU = C.midpoint(L.O, L.U);
        const midIV = C.midpoint(L.I, L.V);
        const midHN = C.midpoint(L.H, L.N);
        const midOH = C.midpoint(L.O, L.H);
        const onOH = third(L.O, L.H);
        const onIN = third(L.I, L.N);
        const centroidIOU = mean3(L.I, L.O, L.U);
        const twiceIO = 2 * C.distance(L.I, L.O);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          sides: { BC_a: round(m.sides.a), CA_b: round(m.sides.b), AB_c: round(m.sides.c) },
          tolerance: round(L.tolerance),
          claims: cl,
          allClaimsHold: Object.values(cl).every(Boolean),
          evidence: {
            parallelogram: {
              holds: cl.parallelogram,
              HI: round(C.distance(L.H, L.I)),
              NV: round(C.distance(L.N, L.V)),
              IV: round(C.distance(L.I, L.V)),
              HN: round(C.distance(L.H, L.N)),
              midpointHV: pt(midHV),
              midpointIN: pt(midIN),
              diagonalGap: gap(midHV, midIN),
            },
            bevanMidpoint: {
              holds: cl.bevanMidpoint,
              O: pt(L.O),
              midpointIV: pt(midIV),
              gap: gap(L.O, midIV),
            },
            ioHalf: {
              holds: cl.ioHalf,
              HN: round(C.distance(L.H, L.N)),
              twiceIO: round(twiceIO),
              difference: round(C.distance(L.H, L.N) - twiceIO),
            },
            spieker: {
              holds: cl.spieker,
              S: pt(L.S),
              midpointIN: pt(midIN),
              midpointHV: pt(midHV),
              midpointOU: pt(midOU),
              maxGap: round(Math.max(gap(L.S, midIN), gap(L.S, midHV), gap(L.S, midOU))),
            },
            eulerTrisect: {
              holds: cl.eulerTrisect,
              G: pt(L.G),
              twoThirdsOPlusH: pt(onOH),
              twoThirdsIPlusN: pt(onIN),
              maxGap: round(Math.max(gap(L.G, onOH), gap(L.G, onIN))),
            },
            centroidIOU: {
              holds: cl.centroidIOU,
              G: pt(L.G),
              centroid: pt(centroidIOU),
              gap: gap(L.G, centroidIOU),
            },
            fuhrmann: {
              holds: cl.fuhrmann,
              U: pt(L.U),
              midpointHN: pt(midHN),
              gap: gap(L.U, midHN),
            },
            ninePoint: {
              holds: cl.ninePoint,
              F: pt(L.F),
              midpointOH: pt(midOH),
              gap: gap(L.F, midOH),
            },
          },
          note:
            "Each evidence entry compares the named point with the construction the claim asserts, in board units at " +
            `relative tolerance ${round(L.tolerance)}; holds repeats the core's verdict. Together they say H-I-V-N is a ` +
            "parallelogram, O is the midpoint of IV, HN = 2 IO, S is the common midpoint of IN, HV and OU, G trisects OH " +
            "and IN and is the centroid of IOU, U is the midpoint of HN, and F is the midpoint of OH. " +
            PARALLELOGRAM_NOTE,
        };
      },
    },
  };
}

/** A saved corner: the page saves { x, y } with finite numbers. */
function savedPoint(raw: unknown, label: string): Pt {
  if (!isPlain(raw)) {
    throw new Error(`saved In Ex Paralellogram position: ${label} must be a point { x, y }, got ${JSON.stringify(raw)}`);
  }
  const x = raw.x;
  const y = raw.y;
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    throw new Error(`saved In Ex Paralellogram position: ${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

const LAYERS = ["names", "claim", "premises", "hint", "extra"] as const;

/** The page's five checkbox layers, when a position happens to save them. */
function savedLayers(state: Json): Record<string, boolean> | null {
  const out: Record<string, boolean> = {};
  let any = false;
  for (const key of LAYERS) {
    const v = state[key];
    if (v === undefined) continue;
    if (typeof v !== "boolean") {
      throw new Error(`saved In Ex Paralellogram position: "${key}" must be true or false, got ${JSON.stringify(v)}`);
    }
    out[key] = v;
    any = true;
  }
  return any ? out : null;
}

/** Echo the fields Track.state saved (the three corners), then re-measure with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported In Ex Paralellogram state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved In Ex Paralellogram position must be an object with corners A, B and C");
  }
  const A = savedPoint(state.A, '"A"');
  const B = savedPoint(state.B, '"B"');
  const C = savedPoint(state.C, '"C"');
  const layers = savedLayers(state);
  const K = core();
  const r = reading(K, { A, B, C });
  const savedNote = layers
    ? "Track.state saved the three corners A, B and C plus the layer switches. "
    : "Track.state saved only the three corners A, B and C in board units; derived points and layer switches are not part of the position. ";
  const checkNote = r.valid
    ? `H-I-V-N is a parallelogram here: HI = ${r.parallelogram.oppositeSides.HI}, NV = ${r.parallelogram.oppositeSides.NV}, ` +
      `IV = ${r.parallelogram.oppositeSides.IV}, HN = ${r.parallelogram.oppositeSides.HN}. `
    : "The saved corners are collinear, coincident or too close, so the core cannot build the centres. ";
  return {
    stateVersion,
    corners: { A: pt(A), B: pt(B), C: pt(C) },
    layers,
    ...r,
    finished: null,
    note:
      savedNote + checkNote +
      "F = (O + H)/2 is the nine-point centre, not the Feuerbach point (where the incircle touches the nine-point circle). " +
      "The applet is an illustration with no win or loss: the core's result is null, so finished is null, and the tracker counts the page as done once it is explored.",
  };
}

/*
 * run_game_logic actions and saved-position reader for Power And Altitudes.
 *
 * The real core is power-and-altitudes/power-and-altitudes-core.js, copied into
 * src/generated/cores/ at build time. A and B end a diameter, C and D slide on
 * its circle, E = AC ∩ BD, F = AD ∩ BC, H = EF ∩ AB and G is the lower meeting
 * of EF with the circle. Every length, product, residual and eye flag below is
 * measured by that core; the solver sweeps D's angle and bisects the same
 * functions the port's logic test uses. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Lengths = {
  GE: number; EH: number; GH: number;
  GF: number; FH: number; AH: number; BH: number;
};
type Compute = {
  ok: boolean;
  circle: Circle;
  E: Pt | null; F: Pt | null; G: Pt | null; H: Pt | null;
  lengths?: Lengths;
  gh2?: number; ehfh?: number; ahbh?: number;
  ahOverEh?: number; fhOverBh?: number;
  eMid: boolean; gMidEH: boolean; gMidFH: boolean;
  valid: boolean; found: boolean;
};
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  names: boolean; statement: boolean; premise: boolean; hint: boolean;
  explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; HANDLES: string[]; OPTIONS: string[];
  POINTS: string[]; TOL: number; START_C: number; START_D: number;
  start(): State;
  circleOf(s: State): Circle;
  fromCircle(c: Circle, angle: number): Pt;
  onCircle(q: Pt, c: Circle): Pt | null;
  compute(s: State): Compute;
  result(s: State): string | null;
  dist(a: Pt, b: Pt): number;
  finite(q: Pt | null | undefined): boolean;
};

const core = (): Core => cores["power-and-altitudes"].PowerAndAltitudesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const DEG = Math.PI / 180;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleOut = (c: Circle): { x: number; y: number; r: number } =>
  ({ x: r6(c.x), y: r6(c.y), r: r6(c.r) });
const dot = (a: Pt, b: Pt): number => a.x * b.x + a.y * b.y;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The one relative error we use for the three algebraic identities. */
const rel = (a: number, b: number): number | null => sig(Math.abs(a - b) / Math.max(1, Math.abs(a)));

const POWER_NOTE =
  "AH·BH = EH·FH = GH²: similar right triangles give the first equality and the altitude of the right triangle ABG gives GH² = AH·BH. H is inside the circle, so its signed power is negative and AH·BH = r² − OH² is the magnitude (the geometric mean property makes GH its square root). The core also gives AH/EH = FH/BH, and Thales' theorem makes the angles at C and D right because AB is a diameter. The applet's own one-pixel eye tests are separate and are reported in midpoint_equivalence.";
const MIDPOINT_NOTE =
  "Write t = EH/GH; the identity GH² = EH·FH gives GF/GH = GE/EH = (1−t)/t. So GE = EH exactly when GF = GH: E is the midpoint of GH iff G is the midpoint of FH. Both conditions are solved here by sweeping D's angle with C held fixed and bisecting the core's own differences, not by sampling. The applet has a second 'eye' testing whether G is midway between E and H; that branch cannot happen in this construction and stays false at the midpoint. The core's valid flag uses the dead eye (eMid || gMidEH), while the page's found flag follows the written problem (eMid || gMidFH), which is why the crossbars light up here.";
const GOLDEN_NOTE =
  "Because GF/GH = GE/EH for every picture, if E divides GH in the golden ratio then G divides FH in that same ratio, and conversely if G divides FH by 1/φ then E divides GH by 1/φ. Both orientations are solved by bisection on the core's ratio differences; φ = (1+√5)/2. The page adds this as a bonus after the midpoint claim.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** The page's picture from angles in degrees (the drawn arc is -180 to 0), or explicit C/D points. */
function stateFrom(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of angles, points and switches");
  const base = C.start();
  const o = C.circleOf(base);
  const cDeg = numArg(args, "angleC", C.START_C / DEG);
  const dDeg = numArg(args, "angleD", C.START_D / DEG);
  return {
    ...base,
    C: pointArg(args, "C", C.fromCircle(o, cDeg * DEG)),
    D: pointArg(args, "D", C.fromCircle(o, dDeg * DEG)),
    names: boolArg(args, "names", false),
    statement: boolArg(args, "statement", false),
    premise: boolArg(args, "premise", false),
    hint: boolArg(args, "hint", false),
    explored: boolArg(args, "explored", false),
  };
}

const at = (C: Core, cDeg: number, dDeg: number): State =>
  stateFrom(C, { angleC: cDeg, angleD: dDeg });

/** The core refuses near-coincident crossings; the actions report that, not NaN. */
function measured(C: Core, s: State): { g: Compute; d: Lengths } {
  const g = C.compute(s);
  if (!g.ok || !g.lengths || !g.E || !g.F || !g.G || !g.H) {
    throw new Error("the crossings are too close together; move C or D farther along the arc and try again");
  }
  return { g, d: g.lengths };
}

type Sweep = { roots: number[]; steps: number; bisections: number };

/** Bisect a function of D's angle with C's angle held fixed, as the logic test does. */
function solveD(C: Core, cDeg: number, fn: (g: Compute, d: Lengths) => number): Sweep {
  const lo = -179, hi = cDeg - 1.2;
  if (!(hi > lo)) throw new Error('argument "angleC" must be above -178° so D can sweep below it');
  const steps = 240;
  const evaluate = (dDeg: number): number => {
    const g = C.compute(at(C, cDeg, dDeg));
    return g.ok && g.lengths && g.E && g.F && g.G && g.H ? fn(g, g.lengths) : NaN;
  };
  const roots: number[] = [];
  let bisections = 0;
  let prevAngle = lo, prev = evaluate(lo);
  for (let i = 1; i <= steps; i++) {
    const angle = lo + ((hi - lo) * i) / steps;
    const cur = evaluate(angle);
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur < 0) {
      let a = prevAngle, b = angle, fa = prev;
      for (let k = 0; k < 80; k++) {
        const mid = (a + b) / 2;
        const fm = evaluate(mid);
        bisections++;
        if (!Number.isFinite(fm)) break;
        if (fa * fm <= 0) b = mid; else { a = mid; fa = fm; }
      }
      const root = (a + b) / 2;
      if (Number.isFinite(evaluate(root)) && Math.abs(evaluate(root)) < 1e-7) roots.push(root);
    }
    prevAngle = angle;
    prev = cur;
  }
  return { roots, steps, bisections };
}

export function actions(): GameActions {
  return {
    power_identity: {
      describe:
        "Put C and D on the diameter's circle by angles in degrees around its centre (the drawn arc runs -180 to 0; omit them for the applet's opening -36 and -99, or pass explicit C and D points) and measure the power of H. GH² = EH·FH = AH·BH, so AH·BH is the magnitude of H's power, r² − OH², while its signed power is negative. The reading also checks AH/EH = FH/BH and the two right angles at C and D from Thales' theorem.",
      args: '{"angleC":-36,"angleD":-99}',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const { g, d } = measured(C, s);
        const o = g.circle;
        const magnitude = o.r * o.r - C.dist(g.H!, o) ** 2;
        const scale = Math.max(1, Math.abs(g.gh2!));
        const tol = 1e-8;
        const identities = {
          gh2EqualsEhfh: Math.abs(g.gh2! - g.ehfh!) / scale < tol,
          ahbhEqualsEhfh: Math.abs(g.ahbh! - g.ehfh!) / scale < tol,
          magnitudeEqualsAhbh: Math.abs(magnitude - g.ahbh!) / scale < tol,
          proportion: Math.abs(g.ahOverEh! - g.fhOverBh!) / Math.max(1, Math.abs(g.ahOverEh!)) < tol,
        };
        const atC = dot({ x: s.A.x - s.C.x, y: s.A.y - s.C.y }, { x: s.B.x - s.C.x, y: s.B.y - s.C.y });
        const atD = dot({ x: s.A.x - s.D.x, y: s.A.y - s.D.y }, { x: s.B.x - s.D.x, y: s.B.y - s.D.y });
        return {
          picture: {
            width: s.width, height: s.height, circle: circleOut(o),
            A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
            E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H),
          },
          lengths: {
            GE: r6(d.GE), EH: r6(d.EH), GH: r6(d.GH),
            GF: r6(d.GF), FH: r6(d.FH), AH: r6(d.AH), BH: r6(d.BH),
          },
          powers: {
            gh2: r6(g.gh2!), ehfh: r6(g.ehfh!), ahbh: r6(g.ahbh!),
            magnitude: r6(magnitude), signedPower: r6(-magnitude),
            errors: {
              gh2MinusEhfh: rel(g.gh2!, g.ehfh!),
              ahbhMinusEhfh: rel(g.ahbh!, g.ehfh!),
              magnitudeMinusAhbh: rel(magnitude, g.ahbh!),
            },
            proportion: {
              ahOverEh: r6(g.ahOverEh!), fhOverBh: r6(g.fhOverBh!),
              difference: sig(g.ahOverEh! - g.fhOverBh!),
            },
          },
          thales: {
            angleACB_dot: sig(atC), angleADB_dot: sig(atD),
            rightAngles: Math.abs(atC) < tol && Math.abs(atD) < tol,
          },
          tolerance: tol,
          identityHolds: Object.values(identities).every(Boolean),
          identities,
          note: POWER_NOTE,
        };
      },
    },

    midpoint_equivalence: {
      describe:
        "Hold C at an angle in degrees (default -13, the page's tip) and solve D's angle twice by bisection on the real core: once for GE = EH (E midway from G to H) and once for GF = GH (G midway from F to H). Both sweeps land on the same angle and each solution lights the other condition, so the two midpoint statements are equivalent. The report also shows the applet's dead second eye, which tests G against E and H and cannot fire here; the page follows the written problem instead.",
      args: '{"angleC":-13}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with an optional angleC");
        const cDeg = numArg(args, "angleC", -13);
        const fromE = solveD(C, cDeg, (_g, d) => d.GE - d.EH);
        const fromG = solveD(C, cDeg, (_g, d) => d.GF - d.GH);
        const condition = (name: string, equation: string, sweep: Sweep) => {
          if (!sweep.roots.length) return { name, equation, rootAngleD: null };
          const root = sweep.roots[0];
          const { g, d } = measured(C, at(C, cDeg, root));
          return {
            name, equation,
            rootAngleD: r6(root),
            GE: r6(d.GE), EH: r6(d.EH), GF: r6(d.GF), GH: r6(d.GH),
            geOverEh: r6(d.GE / d.EH), gfOverGh: r6(d.GF / d.GH),
            residuals: {
              geMinusEh: sig(d.GE - d.EH),
              gfMinusGh: sig(d.GF - d.GH),
            },
            eMid: g.eMid, gMidFH: g.gMidFH, found: g.found,
          };
        };
        const first = condition("E is the midpoint of GH", "GE = EH", fromE);
        const second = condition("G is the midpoint of FH", "GF = GH", fromG);
        const eyes = fromE.roots.length ? measured(C, at(C, cDeg, fromE.roots[0])).g : null;
        const sameRoot = first.rootAngleD !== null && second.rootAngleD !== null &&
          Math.abs(first.rootAngleD - second.rootAngleD) < 1e-3;
        return {
          angleC: r6(cDeg),
          conditions: [first, second],
          solver: {
            steps: fromE.steps, bisections: fromE.bisections + fromG.bisections,
            residualTolerance: 1e-7,
          },
          eyes: eyes ? {
            eMid: eyes.eMid, gMidEH_dead: eyes.gMidEH, gMidFH: eyes.gMidFH,
            appletValid: eyes.valid, pageFound: eyes.found, pixelTolerance: C.TOL,
          } : null,
          equivalent: sameRoot &&
            first.eMid === true && first.gMidFH === true && first.found === true &&
            second.eMid === true && second.gMidFH === true && second.found === true &&
            eyes!.gMidEH === false,
          note: MIDPOINT_NOTE,
        };
      },
    },

    golden_ratio: {
      describe:
        "Hold C at an angle in degrees (default -36, the applet's opening C) and bisect D's angle for the page's golden-ratio bonus in both directions: GE/EH = φ and GF/GH = 1/φ, with φ = (1+√5)/2. At each solution the two ratios are the same number, φ or 1/φ, because the core's GH² = EH·FH identity forces GF/GH = GE/EH. No midpoint is involved: these are two other positions of the sliding handles.",
      args: '{"angleC":-36}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with an optional angleC");
        const cDeg = numArg(args, "angleC", -36);
        const phi = (1 + Math.sqrt(5)) / 2;
        const fromE = solveD(C, cDeg, (_g, d) => d.GE / d.EH - phi);
        const fromG = solveD(C, cDeg, (_g, d) => d.GF / d.GH - 1 / phi);
        const orientation = (name: string, equation: string, target: number, sweep: Sweep) => {
          if (!sweep.roots.length) return { name, equation, target: r6(target), rootAngleD: null };
          const root = sweep.roots[0];
          const { g, d } = measured(C, at(C, cDeg, root));
          const geOverEh = d.GE / d.EH, gfOverGh = d.GF / d.GH;
          return {
            name, equation,
            target: r6(target),
            rootAngleD: r6(root),
            geOverEh: r6(geOverEh), gfOverGh: r6(gfOverGh),
            errors: { geRatioMinusTarget: sig(geOverEh - target), gfRatioMinusTarget: sig(gfOverGh - target) },
            holds: Math.abs(geOverEh - target) < 1e-6 && Math.abs(gfOverGh - target) < 1e-6,
            eMid: g.eMid, gMidFH: g.gMidFH,
          };
        };
        const forward = orientation("E divides GH by φ", "GE/EH = φ", phi, fromE);
        const reverse = orientation("G divides FH by 1/φ", "GF/GH = 1/φ", 1 / phi, fromG);
        return {
          phi: r6(phi),
          angleC: r6(cDeg),
          orientations: [forward, reverse],
          solver: {
            steps: fromE.steps, bisections: fromE.bisections + fromG.bisections,
            residualTolerance: 1e-7,
          },
          claimHolds: forward.holds === true && reverse.holds === true,
          note: GOLDEN_NOTE,
        };
      },
    },
  };
}

/** Everything the core can say about one position, with only the printed numbers rounded. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const lengths = g.lengths;
  const magnitude = lengths && g.ok
    ? g.circle.r * g.circle.r - C.dist(g.H!, g.circle) ** 2
    : null;
  return {
    ok: g.ok,
    circle: circleOut(g.circle),
    points: { E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H) },
    lengths: lengths && g.ok ? {
      GE: r6(lengths.GE), EH: r6(lengths.EH), GH: r6(lengths.GH),
      GF: r6(lengths.GF), FH: r6(lengths.FH), AH: r6(lengths.AH), BH: r6(lengths.BH),
    } : null,
    powers: lengths && g.ok && magnitude !== null ? {
      gh2: r6(g.gh2!), ehfh: r6(g.ehfh!), ahbh: r6(g.ahbh!),
      magnitude: r6(magnitude), signedPower: r6(-magnitude),
      errors: {
        gh2MinusEhfh: rel(g.gh2!, g.ehfh!),
        ahbhMinusEhfh: rel(g.ahbh!, g.ehfh!),
        magnitudeMinusAhbh: rel(magnitude, g.ahbh!),
      },
      proportion: {
        ahOverEh: r6(g.ahOverEh!), fhOverBh: r6(g.fhOverBh!),
        difference: sig(g.ahOverEh! - g.fhOverBh!),
      },
    } : null,
    eyes: {
      eMid: g.eMid, gMidEH_dead: g.gMidEH, gMidFH: g.gMidFH,
      appletValid: g.valid, pageFound: g.found, pixelTolerance: C.TOL,
    },
    midpointFound: g.found && g.eMid && g.gMidFH,
    result: C.result(s),
    note: `${POWER_NOTE} ${MIDPOINT_NOTE} Track.state saves the four circle handles A, B, C and D, the board size and the four switches plus explored; the core rebuilds E, F, G and H and re-measures the products, eyes and flag from them.`,
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Power And Altitudes state version ${stateVersion}`);
  const C = core();
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const base = C.start();
  const s: State = {
    width: numArg(state, "width", C.WIDTH),
    height: numArg(state, "height", C.HEIGHT),
    A: pointArg(state, "A", base.A),
    B: pointArg(state, "B", base.B),
    C: pointArg(state, "C", base.C),
    D: pointArg(state, "D", base.D),
    names: boolArg(state, "names", false),
    statement: boolArg(state, "statement", false),
    premise: boolArg(state, "premise", false),
    hint: boolArg(state, "hint", false),
    explored: boolArg(state, "explored", false),
  };
  if (!(s.width > 0 && s.height > 0)) throw new Error("saved board size must be positive");
  return {
    stateVersion,
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    names: s.names, statement: s.statement, premise: s.premise,
    hint: s.hint, explored: s.explored,
    reading: reading(C, s),
  };
}

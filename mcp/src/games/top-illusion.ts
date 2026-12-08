/*
 * run_game_logic actions and saved-position reader for Rotating Top Illusion
 * (Benham's Top / Benham's Disk).
 *
 * The real core is top-illusion/top-illusion-core.js (global TopIllusionCore),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it. See _shared.ts for the module shape.
 *
 * The disk has quantized radius R (a multiple of 4(N + 1) = 20 with N = 4) and
 * ring step s = R / 20. Sixteen concentric arcs sit at rings 1..16 across four
 * angular sectors [j*θ, (j+1)*θ] (j = 0..3, θ = opening in 10°..90°), leaving a
 * solid dark sector of 360° - 4θ.
 *   Variant 1 (interleaved):         ringIndex = 4*i + j + 1
 *   Variant 2 (classic Benham disk): ringIndex = 4*j + i + 1
 * Slow spins at π/17 rad per 20 ms (34 steps/rev, ~1.47 Hz); Fast spins at
 * π/9 rad per 10 ms (18 steps/rev, ~5.56 Hz), in the 5–10 Hz Fechner color band.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type State = {
  variant: 1 | 2;
  fast: boolean;
  running: boolean;
  lineWidth: number;
  opening: number;
  angle: number;
};

type Arc = {
  i: number;
  j: number;
  ringIndex: number;
  innerRadius: number;
  midRadius: number;
  outerRadius: number;
  width: number;
  startDeg: number;
  extentDeg: number;
  endDeg: number;
};

type Sector = {
  radius: number;
  startDeg: number;
  extentDeg: number;
  visible: boolean;
};

type Computed = {
  radius: number;
  band: number;
  ringStep: number;
  benham: boolean;
  arcs: Arc[];
  sector: Sector;
  blackFraction: number;
  whiteFraction: number;
  angleDeg: number;
  hz: number;
  stepsPerRev: number;
};

type Core = {
  BOARD_SIZE: number;
  CENTER: number;
  N: number;
  GROUPS: number;
  DEFAULT_RADIUS: number;
  MIN_LINE_WIDTH: number;
  MAX_LINE_WIDTH: number;
  DEFAULT_LINE_WIDTH: number;
  MIN_OPENING: number;
  MAX_OPENING: number;
  OPENING_STEP: number;
  DEFAULT_OPENING: number;
  SLOW_PERIOD_MS: number;
  FAST_PERIOD_MS: number;
  SLOW_STEP_RAD: number;
  FAST_STEP_RAD: number;
  quantizeRadius(rawRadius: number): number;
  stepAngleRad(fast: boolean): number;
  periodMs(fast: boolean): number;
  angularVelocity(fast: boolean): number;
  revolutionsPerSecond(fast: boolean): number;
  start(options?: Partial<State>): State;
  withVariant(state: State, variant: number): State;
  withFast(state: State, fast: boolean): State;
  withRunning(state: State, running: boolean): State;
  withLineWidth(state: State, lineWidth: number): State;
  withOpening(state: State, opening: number): State;
  withAngle(state: State, angle: number): State;
  step(state: State, count?: number): State;
  advance(state: State, dtMs: number): State;
  compute(state: State, rawRadius?: number): Computed;
};

const STATE_FIELDS = ["variant", "fast", "running", "lineWidth", "opening", "angle"] as const;
const TWO_PI = 2 * Math.PI;
const RAD2DEG = 180 / Math.PI;
const TOLERANCE = 1e-6;
const RADIUS_MIN = 20;
const RADIUS_MAX = 10000;
const FECHNER_MIN_HZ = 5;
const FECHNER_MAX_HZ = 10;

const core = (): Core =>
  (cores as unknown as Record<string, { TopIllusionCore: Core }>)["top-illusion"]
    .TopIllusionCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function checkUnknownArgs(args: Json, allowed: readonly string[]): void {
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
}

function validateVariant(value: unknown, label: string): 1 | 2 {
  if (value !== 1 && value !== 2) throw new Error(`${label} must be 1 or 2`);
  return value;
}

function validateBool(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function validateLineWidth(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.MIN_LINE_WIDTH || value > C.MAX_LINE_WIDTH) {
    throw new Error(`${label} must be an integer in ${C.MIN_LINE_WIDTH}..${C.MAX_LINE_WIDTH}`);
  }
  return value;
}

function validateOpening(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.MIN_OPENING || value > C.MAX_OPENING) {
    throw new Error(`${label} must be an integer in ${C.MIN_OPENING}..${C.MAX_OPENING}`);
  }
  return value;
}

function validateRadius(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < RADIUS_MIN || value > RADIUS_MAX) {
    throw new Error(`${label} must be a finite number in ${RADIUS_MIN}..${RADIUS_MAX}`);
  }
  return value;
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);
  const variant = validateVariant(source.variant, `${label} variant`);
  const fast = validateBool(source.fast, `${label} fast`);
  const running = validateBool(source.running, `${label} running`);
  const lineWidth = validateLineWidth(C, source.lineWidth, `${label} lineWidth`);
  const opening = validateOpening(C, source.opening, `${label} opening`);
  const angle = source.angle;
  if (typeof angle !== "number" || !Number.isFinite(angle) || angle < 0 || angle >= TWO_PI) {
    throw new Error(`${label} angle must be a finite number in [0, 2π)`);
  }
  return C.start({ variant, fast, running, lineWidth, opening, angle });
}

function stateAndRadiusFromArgs(C: Core, args: Json): { state: State; radius?: number } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  checkUnknownArgs(args, [...STATE_FIELDS, "radius"]);
  const base = C.start();
  const opts: Partial<State> = {
    variant: base.variant,
    fast: base.fast,
    running: base.running,
    lineWidth: base.lineWidth,
    opening: base.opening,
    angle: base.angle,
  };
  if ("variant" in args) opts.variant = validateVariant(args.variant, 'argument "variant"');
  if ("fast" in args) opts.fast = validateBool(args.fast, 'argument "fast"');
  if ("running" in args) opts.running = validateBool(args.running, 'argument "running"');
  if ("lineWidth" in args) opts.lineWidth = validateLineWidth(C, args.lineWidth, 'argument "lineWidth"');
  if ("opening" in args) opts.opening = validateOpening(C, args.opening, 'argument "opening"');
  if ("angle" in args) {
    if (typeof args.angle !== "number" || !Number.isFinite(args.angle)) {
      throw new Error('argument "angle" must be a finite number');
    }
    opts.angle = args.angle;
  }
  const state = C.start(opts);
  if (!("radius" in args)) return { state };
  return { state, radius: validateRadius(args.radius, 'argument "radius"') };
}

function sectorRings(arcs: Arc[], groups: number, opening: number) {
  return Array.from({ length: groups }, (_, j) => {
    const ringIndices = arcs
      .filter((a) => a.j === j)
      .map((a) => a.ringIndex)
      .sort((a, b) => a - b);
    return {
      sectorIndex: j,
      startDeg: j * opening,
      endDeg: (j + 1) * opening,
      extentDeg: opening,
      ringIndices,
    };
  });
}

function checkInvariants(C: Core, s: State, g: Computed) {
  const quantum = C.GROUPS * (C.N + 1);
  const expectedArcCount = C.GROUPS * C.GROUPS;
  const sortedRings = g.arcs.map((a) => a.ringIndex).sort((a, b) => a - b);
  const allSixteenRingsCoveredOnce =
    sortedRings.length === expectedArcCount &&
    sortedRings.every((ring, idx) => ring === idx + 1);
  const radiusMultipleOf20 = g.radius > 0 && g.radius % quantum === 0;
  const stepEqualsRadiusOver20 = g.ringStep * quantum === g.radius;
  const anglesSumTo360 = C.GROUPS * s.opening + g.sector.extentDeg === 360;
  const fractionsSumToOne = Math.abs(g.blackFraction + g.whiteFraction - 1) < TOLERANCE;
  return {
    radiusMultipleOf20,
    stepEqualsRadiusOver20,
    allSixteenRingsCoveredOnce,
    anglesSumTo360,
    fractionsSumToOne,
    allHold:
      radiusMultipleOf20 &&
      stepEqualsRadiusOver20 &&
      allSixteenRingsCoveredOnce &&
      anglesSumTo360 &&
      fractionsSumToOne,
  };
}

function rotationInfo(C: Core, fast: boolean) {
  const stepRad = C.stepAngleRad(fast);
  const period = C.periodMs(fast);
  const omega = C.angularVelocity(fast);
  const hz = C.revolutionsPerSecond(fast);
  return {
    fast,
    speedName: fast ? "Fast" : "Slow",
    periodMs: period,
    stepAngleRad: r6(stepRad),
    stepAngleDeg: r6(stepRad * RAD2DEG),
    angularVelocityRadPerSec: r6(omega),
    hz: r6(hz),
    stepsPerRev: Math.round(TWO_PI / stepRad),
    inFechnerSweetSpot: hz >= FECHNER_MIN_HZ && hz <= FECHNER_MAX_HZ,
  };
}

function report(C: Core, s: State, rawRadius?: number) {
  const g = C.compute(s, rawRadius);
  const invariants = checkInvariants(C, s, g);
  const rot = rotationInfo(C, s.fast);
  return {
    state: {
      variant: s.variant,
      variantName: s.variant === 2 ? "Variant 2 (Benham's disk)" : "Variant 1 (interleaved)",
      fast: s.fast,
      speedName: rot.speedName,
      running: s.running,
      lineWidth: s.lineWidth,
      opening: s.opening,
      angleRad: r6(s.angle),
      angleDeg: r6(g.angleDeg),
    },
    geometry: {
      radius: g.radius,
      band: g.band,
      ringStep: g.ringStep,
      arcCount: g.arcs.length,
      outermostInnerRadius: g.ringStep * C.GROUPS * C.GROUPS,
      outermostOuterRadius: g.ringStep * C.GROUPS * C.GROUPS + s.lineWidth - 1,
      sector: {
        radius: g.sector.radius,
        startDeg: g.sector.startDeg,
        extentDeg: g.sector.extentDeg,
        visible: g.sector.visible,
      },
      blackFraction: r6(g.blackFraction),
      whiteFraction: r6(g.whiteFraction),
    },
    sectors: sectorRings(g.arcs, C.GROUPS, s.opening),
    rotation: rot,
    invariants,
    arcs: g.arcs.map((a) => ({
      i: a.i,
      j: a.j,
      ringIndex: a.ringIndex,
      innerRadius: a.innerRadius,
      midRadius: r6(a.midRadius),
      outerRadius: a.outerRadius,
      width: a.width,
      startDeg: a.startDeg,
      extentDeg: a.extentDeg,
      endDeg: a.endDeg,
    })),
    note:
      "The disk places 16 concentric arcs on rings 1..16 (step s = R / 20) across four angular sectors of width θ, plus a solid dark sector of 360° - 4θ. Spinning at 5–10 Hz turns the phase-shifted black-and-white flashes into subjective Fechner colors.",
  };
}

function compareVariants(C: Core, s: State, rawRadius?: number) {
  const g1 = C.compute(C.withVariant(s, 1), rawRadius);
  const g2 = C.compute(C.withVariant(s, 2), rawRadius);
  const v1Sectors = sectorRings(g1.arcs, C.GROUPS, s.opening);
  const v2Sectors = sectorRings(g2.arcs, C.GROUPS, s.opening);
  const v1Invariants = checkInvariants(C, C.withVariant(s, 1), g1);
  const v2Invariants = checkInvariants(C, C.withVariant(s, 2), g2);
  const v2ContiguousBands = v2Sectors.every((sec, j) =>
    sec.ringIndices.every((ring, idx) => ring === 4 * j + idx + 1),
  );
  const v1Interleaved = v1Sectors.every((sec, j) =>
    sec.ringIndices.every((ring, idx) => ring === 4 * idx + j + 1),
  );
  return {
    radius: g1.radius,
    ringStep: g1.ringStep,
    lineWidth: s.lineWidth,
    opening: s.opening,
    sectorExtentDeg: g1.sector.extentDeg,
    variant1: {
      formula: "ringIndex = 4*i + j + 1",
      interleaved: v1Interleaved,
      allSixteenRingsCoveredOnce: v1Invariants.allSixteenRingsCoveredOnce,
      sectors: v1Sectors,
    },
    variant2: {
      formula: "ringIndex = 4*j + i + 1",
      contiguousBands: v2ContiguousBands,
      allSixteenRingsCoveredOnce: v2Invariants.allSixteenRingsCoveredOnce,
      sectors: v2Sectors,
    },
    sameRingSet: v1Invariants.allSixteenRingsCoveredOnce && v2Invariants.allSixteenRingsCoveredOnce,
    note:
      "Both variants place exactly one arc on each of rings 1..16. Variant 1 interleaves sectors radially (1, 5, 9, 13; 2, 6, 10, 14; ...), while Variant 2 (classic Benham's disk) groups four consecutive rings per sector (1–4, 5–8, 9–12, 13–16), forming wider, easier-to-see colored bands.",
  };
}

function timingAnalysis(C: Core, args: Json) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  checkUnknownArgs(args, ["fast", "opening", "angle", "steps", "dtMs"]);
  const hasSteps = "steps" in args;
  const hasDt = "dtMs" in args;
  if (hasSteps && hasDt) {
    throw new Error('pass either "steps" or "dtMs", not both');
  }

  const base = C.start();
  const fast = "fast" in args ? validateBool(args.fast, 'argument "fast"') : base.fast;
  const opening = "opening" in args ? validateOpening(C, args.opening, 'argument "opening"') : base.opening;
  let startAngle = base.angle;
  if ("angle" in args) {
    if (typeof args.angle !== "number" || !Number.isFinite(args.angle)) {
      throw new Error('argument "angle" must be a finite number');
    }
    startAngle = args.angle;
  }

  const startState = C.start({ fast, opening, angle: startAngle });
  let endState = startState;
  let simulation: Record<string, unknown> | null = null;

  if (hasSteps) {
    const steps = args.steps;
    if (typeof steps !== "number" || !Number.isInteger(steps) || Math.abs(steps) > 10000) {
      throw new Error('argument "steps" must be an integer with |steps| <= 10000');
    }
    endState = C.step(startState, steps);
    simulation = {
      mode: "steps",
      steps,
      elapsedMs: steps * C.periodMs(fast),
      startAngleRad: r6(startState.angle),
      endAngleRad: r6(endState.angle),
      endAngleDeg: r6(endState.angle * RAD2DEG),
    };
  } else if (hasDt) {
    const dtMs = args.dtMs;
    if (typeof dtMs !== "number" || !Number.isFinite(dtMs) || dtMs < 0 || dtMs > 60000) {
      throw new Error('argument "dtMs" must be a finite number in 0..60000');
    }
    endState = C.advance(startState, dtMs);
    simulation = {
      mode: "advance",
      dtMs,
      framesElapsed: r6(dtMs / C.periodMs(fast)),
      startAngleRad: r6(startState.angle),
      endAngleRad: r6(endState.angle),
      endAngleDeg: r6(endState.angle * RAD2DEG),
    };
  }

  const slow = rotationInfo(C, false);
  const fastInfo = rotationInfo(C, true);
  const selected = fast ? fastInfo : slow;
  const g = C.compute(startState);

  return {
    selected,
    slow,
    fast: fastInfo,
    speedRatioFastOverSlow: r6(C.revolutionsPerSecond(true) / C.revolutionsPerSecond(false)),
    fechnerSweetSpotHz: [FECHNER_MIN_HZ, FECHNER_MAX_HZ],
    opening,
    solidSectorDeg: g.sector.extentDeg,
    blackFraction: r6(g.blackFraction),
    whiteFraction: r6(g.whiteFraction),
    simulation,
    note:
      "Slow rotates by π/17 rad every 20 ms (34 steps/rev, ~1.47 Hz); Fast rotates by π/9 rad every 10 ms (18 steps/rev, ~5.56 Hz), ~3.78× faster and inside the 5–10 Hz band where Fechner colors are strongest.",
  };
}

function openingEffect(C: Core, args: Json) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  checkUnknownArgs(args, ["opening"]);
  const opening = "opening" in args ? validateOpening(C, args.opening, 'argument "opening"') : C.DEFAULT_OPENING;

  const summarize = (deg: number) => {
    const g = C.compute(C.start({ opening: deg }));
    return {
      opening: deg,
      arcsSpanDeg: C.GROUPS * deg,
      solidSectorDeg: g.sector.extentDeg,
      solidSectorVisible: g.sector.visible,
      blackFraction: r6(g.blackFraction),
      whiteFraction: r6(g.whiteFraction),
    };
  };

  const current = summarize(opening);
  return {
    current,
    regimes: {
      minimum: summarize(C.MIN_OPENING),
      balanced: summarize(C.DEFAULT_OPENING),
      maximum: summarize(C.MAX_OPENING),
    },
    isBalancedHalfAndHalf: opening === 45,
    solidSectorVanished: !current.solidSectorVisible,
    note:
      "The solid dark sector spans 360° - 4θ. At θ = 45° the solid half and four arc sectors split the disk 180°/180°. At θ = 90° the solid sector disappears (0°), weakening the dark-to-light contrast pulses that drive Fechner colors.",
  };
}

function tutoringHint(s: State, g: Computed): string {
  if (!s.running) {
    return "The disk is currently stopped. Press Start (or Space/Enter on the disk) to spin it, and try Variant 2 on Fast to see the four colored bands.";
  }
  if (!g.sector.visible) {
    return "At 90° arc angle the solid dark sector vanishes (0°), which weakens Fechner colors. Slide Arc angle back toward 45° to restore the 180° dark half.";
  }
  if (!s.fast) {
    return "Slow mode spins at ~1.47 Hz, below the 5–10 Hz range where Fechner colors peak. Switch to Fast (~5.56 Hz) to make the subjective hues stand out.";
  }
  if (s.variant === 1) {
    return "Variant 1 interleaves the four sectors one ring at a time. Switch to Variant 2 (classic Benham's disk) to group four consecutive rings per sector into wider color bands.";
  }
  if (s.lineWidth === 1) {
    return "You are spinning Variant 2 on Fast in the ~5.56 Hz Fechner sweet spot. Try raising Line width to 2 or 3 for stronger contrast, or slide Arc angle to 90° to see the effect fade when the solid half disappears.";
  }
  return "You have a strong Fechner-color setup (Variant 2, Fast ~5.56 Hz, thickened arcs, visible dark sector). Try sliding Arc angle toward 90° or switching to Variant 1 to compare how phase and band width affect the perceived hues.";
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Compute the Rotating Top Illusion disk geometry and rotation parameters with the real core: quantized radius R (multiple of 20), ring step s = R/20, all 16 arcs, the four angular sectors, solid sector 360° - 4θ, rotation frequency, and geometric invariants. Accepts optional variant (1 or 2), fast, running, lineWidth (1..8), opening (10..90), angle (radians), and radius (20..10000).",
      args: '{ "variant": 2, "fast": true, "lineWidth": 2, "opening": 45 }',
      run: (args) => {
        const C = core();
        const { state, radius } = stateAndRadiusFromArgs(C, args);
        return report(C, state, radius);
      },
    },
    compare_variants: {
      describe:
        "Compare Variant 1 (interleaved: ring = 4i + j + 1) and Variant 2 (classic Benham's disk: ring = 4j + i + 1) side by side using the real core, showing which ring indices sit in each angular sector j = 0..3 and verifying both cover rings 1..16 once. Accepts optional opening (10..90), lineWidth (1..8), and radius (20..10000).",
      args: '{ "opening": 45 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        checkUnknownArgs(args, ["opening", "lineWidth", "radius"]);
        const opts: Partial<State> = {};
        if ("opening" in args) opts.opening = validateOpening(C, args.opening, 'argument "opening"');
        if ("lineWidth" in args) opts.lineWidth = validateLineWidth(C, args.lineWidth, 'argument "lineWidth"');
        const radius = "radius" in args ? validateRadius(args.radius, 'argument "radius"') : undefined;
        return compareVariants(C, C.start(opts), radius);
      },
    },
    timing: {
      describe:
        "Analyze Slow (π/17 rad per 20 ms, ~1.47 Hz) vs Fast (π/9 rad per 10 ms, ~5.56 Hz) rotation kinematics and the 5–10 Hz Fechner color range using the real core, optionally stepping by discrete applet frames (steps) or advancing by elapsed milliseconds (dtMs). Accepts optional fast, opening (10..90), angle (radians), and either steps or dtMs.",
      args: '{ "fast": true, "steps": 9 }',
      run: (args) => {
        const C = core();
        return timingAnalysis(C, args);
      },
    },
    opening_effect: {
      describe:
        "Evaluate how the arc angle θ (opening in 10°..90°) sets the solid dark sector 360° - 4θ and black/white fractions, comparing the requested opening against the 10° (320° dark), 45° (balanced 180°/180°), and 90° (0° dark, no solid sector) regimes.",
      args: '{ "opening": 90 }',
      run: (args) => {
        const C = core();
        return openingEffect(C, args);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rotating Top Illusion state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Rotating Top Illusion position");
  const opening = C.start();
  const openingPicture =
    s.variant === opening.variant &&
    s.fast === opening.fast &&
    s.running === opening.running &&
    s.lineWidth === opening.lineWidth &&
    s.opening === opening.opening &&
    Math.abs(s.angle - opening.angle) < 1e-12;
  const g = C.compute(s);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    variantComparison: compareVariants(C, s),
    hint: tutoringHint(s, g),
    note:
      "An optical-illusion demo (Benham's top) with no win or loss. The saved configuration (variant, speed, running state, line width, arc angle, and disk angle) is rebuilt with TopIllusionCore to inspect its 16 arcs, solid sector 360° - 4θ, and rotation frequency.",
  };
}

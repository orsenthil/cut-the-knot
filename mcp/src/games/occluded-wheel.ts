/*
 * run_game_logic actions and saved-position reader for the Occluded Wheel
 * illusion (Bogomolny's Roget "Palisade" applet). Both call the game's real
 * core (occluded-wheel/ in the site), copied into src/generated/cores/ at build
 * time. The core fixes the exact geometry — one disc, a background-coloured
 * inner disc (the fixed rim band), N equally spaced spokes, and a picket fence
 * drawn afterwards whose bars slide horizontally. It reports which of the
 * page's statements that geometry can check; the "wheel or spider", "bluish
 * spokes" and "one motion removes the illusion" claims are perception and are
 * left untested. This applet's Palisade claim is also kept distinct from the
 * sibling Occluder Importance applet's wobbling-polygon claim. This is a demo
 * with no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["occluded-wheel"].OccludedWheelCore;

interface WheelState {
  rim: number;
  spoke: number;
  spokes: number;
  transparency: number;
  wheelSpeed: number;
  fenceSpeed: number;
  picketWidth: number;
  picketGap: number;
  opposite: boolean;
  angle: number;
  x0: number;
  running: boolean;
  frames: number;
}

/** The eight integer PVSpins, in the applet's own order. */
const OPTION_KEYS = [
  "rim", "spoke", "spokes", "transparency",
  "wheelSpeed", "fenceSpeed", "picketWidth", "picketGap",
] as const;

const round = (v: number): number => Math.round(v * 1e6) / 1e6;

/**
 * Read a position from arguments, checking every value against the applet's
 * own spin-box ranges before handing it to the core's start(). The core does
 * the final clamping; we throw with a clear message so bad input is rejected.
 */
function readState(args: Json): WheelState {
  const C = core();
  const options: Json = {};
  for (const key of OPTION_KEYS) {
    const value = num(args, key, C.START[key]);
    const [lo, hi] = C.LIMITS[key];
    if (!Number.isInteger(value) || value < lo || value > hi) {
      throw new Error(`"${key}" must be an integer from ${lo} to ${hi}, got ${value}`);
    }
    options[key] = value;
  }
  const opposite = args.opposite ?? C.START.opposite;
  if (typeof opposite !== "boolean") throw new Error('"opposite" must be true or false');
  const running = args.running ?? C.START.running;
  if (typeof running !== "boolean") throw new Error('"running" must be true or false');
  return C.start({
    ...options,
    opposite,
    running,
    angle: num(args, "angle", C.START.angle),
    x0: num(args, "x0", C.START.x0),
    frames: num(args, "frames", C.START.frames),
  }) as WheelState;
}

/** The exact picture and the core's own verdicts at one position. */
function reading(C: ReturnType<typeof core>, s: WheelState) {
  const g = C.canvas(s);
  const f = C.fence(s);
  const lines = C.spokes(s);
  const cl = C.claims(s);
  return {
    canvas: {
      width: g.width,
      height: g.height,
      centre: { x: g.cx, y: g.cy },
      radius: g.radius,
      innerRadius: g.innerRadius,
      rimBandWidth: g.radius - g.innerRadius,
      picketTop: g.picketTop,
      picketHeight: g.picketHeight,
    },
    wheel: {
      spokes: lines.length,
      spokeWidth: s.spoke,
      angleDegrees: round((s.angle * 180) / Math.PI),
      stepDegrees: round(360 / s.spokes),
      wheelSpeed: s.wheelSpeed,
    },
    fence: {
      period: f.period,
      phase: round(f.phase),
      bars: f.bars.length,
      barWidth: s.picketWidth,
      gap: s.picketGap,
      alpha: C.fenceAlpha(s),
      colourHex: C.PAGE_PARAMS.fcolor,
      backgroundHex: C.PAGE_PARAMS.bcolor,
    },
    motion: {
      opposite: s.opposite,
      fenceSpeed: s.fenceSpeed,
      stillWithoutWheelSpeed: cl.wheelStillWithoutWheelSpeed,
      stillWithoutFenceSpeed: cl.fenceStillWithoutFenceSpeed,
      looksStillWhenSpeedIsMultipleOfPeriod: cl.fenceLooksStillWhenSpeedIsAMultipleOfPeriod,
      movesHorizontallyOnly: cl.fenceMovesHorizontallyOnly,
      wheelAndFenceIndependent: cl.wheelAndFenceAreIndependent,
    },
    perception: {
      spokeColourChangesWithWidth: cl.spokeColourChangesWithWidth,
      spiderLikeDesign: cl.spiderLikeDesign,
      poggendorffAtRoot: cl.poggendorffAtRoot,
      illusionAbsentWithOneMotion: cl.illusionAbsentWithOneMotion,
      measurableFromPixels: false,
    },
    pageClaim: cl.pageClaim,
    otherAppletClaim: cl.otherAppletClaim,
  };
}

export function actions(): GameActions {
  return {
    palisade_setup: {
      describe:
        "Roget's Palisade as Bogomolny's applet builds it: a wheel with `spokes` spokes of width `spoke` turning at `wheelSpeed` behind a picket fence whose bars are `picketWidth` wide with `picketGap` gaps, sliding sideways at `fenceSpeed` (rightward when `opposite`), with a fixed rim band of width `rim`. Reports the exact geometry the core draws and which of the page's statements it can check; the fence is always the same black and transparency changes only its opacity. Whether the eye sees a wheel or a spider, bluish spokes, or no illusion with one motion is perception and is reported as not measurable.",
      args: '{ "spokes": 20, "spoke": 1, "wheelSpeed": 3, "fenceSpeed": 3, "picketWidth": 20, "picketGap": 4, "rim": 5, "transparency": 0 }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        return {
          settings: s,
          ...reading(C, s),
          note:
            `The core draws ${s.spokes} spokes ending at radius ${C.canvas(s).innerRadius} inside a fixed band ${s.rim} units wide, ` +
            `then lays ${C.fence(s).bars.length} pickets of period ${C.picketPeriod(s)} over them. ` +
            "Wheel and fence are two independent motions; the wheel-or-spider, bluish-colour and one-motion claims are about perception, not coordinates.",
        };
      },
    },
    occluder_importance: {
      describe:
        "Distinguish this applet's Palisade claim from the separate Occluder Importance applet. Compare the real core's picture with the picket fence shown against one with the fence made fully transparent (`transparency` 255): the wheel's spokes, fixed rim band and black colour never change, the fence is drawn over the wheel and only its opacity changes, and the two motions are independent with the fence sliding horizontally only. The sibling's wobbling n-gon and motion-binding claim, and the eye's wheel-or-spider verdict, are left untested.",
      args: '{ "spokes": 20, "picketWidth": 20, "picketGap": 4, "rim": 5, "transparency": 0 }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const hidden = { ...s, transparency: 255 };
        const shown = reading(C, s);
        const invisible = reading(C, hidden);
        const wheelUnchanged =
          JSON.stringify(C.spokes(s)) === JSON.stringify(C.spokes(hidden)) &&
          shown.canvas.radius === invisible.canvas.radius &&
          shown.canvas.innerRadius === invisible.canvas.innerRadius;
        return {
          settings: s,
          occluder: {
            whatItIs: "the picket fence, drawn over the wheel",
            fenceColourHex: shown.fence.colourHex,
            backgroundColourHex: shown.fence.backgroundHex,
            alphaWhenShown: shown.fence.alpha,
            alphaWhenFullyTransparent: invisible.fence.alpha,
            colourChangesWithTransparency: false,
            barsWhenShown: shown.fence.bars,
            barsWhenFullyTransparent: invisible.fence.bars,
          },
          wheel: {
            spokes: shown.wheel.spokes,
            rimBandWidth: shown.canvas.rimBandWidth,
            geometryUnchangedWithoutOccluder: wheelUnchanged,
          },
          independence: {
            twoMotionsIndependent: shown.motion.wheelAndFenceIndependent,
            wheelStillWithoutItsSpeed: shown.motion.stillWithoutWheelSpeed,
            fenceStillWithoutItsSpeed: shown.motion.stillWithoutFenceSpeed,
            fenceHorizontalOnly: shown.motion.movesHorizontallyOnly,
          },
          pageClaim: shown.pageClaim,
          siblingAppletClaim: shown.otherAppletClaim,
          perceptionLeftUntested: {
            wheelOrSpider: shown.perception.spiderLikeDesign,
            bluishSpokes: shown.perception.spokeColourChangesWithWidth,
            illusionAbsentWithOneMotion: shown.perception.illusionAbsentWithOneMotion,
            poggendorffAtRoot: shown.perception.poggendorffAtRoot,
            note: "These are statements about what the eye sees, not about any coordinate the core computes.",
          },
          note:
            "Making the fence fully transparent removes the occluder but leaves every spoke and the rim band identical: the fence is the occluder and its colour is always black. The wheel-and-picket-fence claim is this applet's; the wobbling n-gon and motion-binding claim belongs to the separate Occluder Importance applet.",
        };
      },
    },
  };
}

/** What the core says about the full position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Occluded Wheel state version ${stateVersion}`);
  }
  const C = core();
  try {
    const here = readState(state);
    return {
      ...state,
      stateVersion,
      valid: true,
      rim: here.rim,
      spoke: here.spoke,
      spokes: here.spokes,
      transparency: here.transparency,
      wheelSpeed: here.wheelSpeed,
      fenceSpeed: here.fenceSpeed,
      picketWidth: here.picketWidth,
      picketGap: here.picketGap,
      opposite: here.opposite,
      angle: here.angle,
      x0: here.x0,
      running: here.running,
      frames: here.frames,
      ...reading(C, here),
      note:
        `Track.state saved ${here.spokes} spokes behind ${C.fence(here).bars.length} pickets, ` +
        `a fixed band ${here.rim} units wide, and fence alpha ${C.fenceAlpha(here)}. ` +
        "The core rebuilds that exact picture: independent wheel and fence motions, a black fence whose opacity alone changes with transparency, and perceptual verdicts left untested.",
    };
  } catch (err) {
    return {
      ...state,
      stateVersion,
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      note:
        "A saved Occluded Wheel position needs integer rim 0-20, spoke 1-12, spokes 4-44, transparency 0-255, wheelSpeed/fenceSpeed 0-50, picketWidth/picketGap 1-50, plus opposite, angle, x0, running and frames.",
    };
  }
}

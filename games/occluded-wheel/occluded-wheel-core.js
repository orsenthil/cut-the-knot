"use strict";

/*
 * OccludedWheel — Alexander Bogomolny's "Occluded Wheel Illusion"
 * (cut-the-knot.org/Curriculum/Geometry/OccludedWheel.shtml).
 *
 * The page's exact claim: "The applet shows a wheel that may rotate and a
 * picket fence that may move horizontally. Depending on several parameters,
 * the eye may indeed see the wheel or a spider like design. This is known as
 * Roget's 'Palisade' Illusion. I would think that Poggendorff's illusion lies
 * at the root of the present one. However, the latter does not appear if only
 * the fence or only the fence move. When draw thickly, the spokes seem (to me)
 * to acquire a bluish cue." (The repeated "fence" is on the original page.)
 *
 * The geometric substrate is exact: one disc of radius R, a smaller disc of
 * radius Ri painted in the background colour, and N equally spaced spokes
 * from the centre to Ri, all covered afterwards by vertical pickets whose
 * only motion is horizontal. Nothing about "seeming" is computed here; those
 * parts of the claim are about perception, not coordinates.
 *
 * This module is the logic and nothing else: no document, no window, no
 * storage. It defines one global, OccludedWheelCore, so the page loads it with
 * a plain <script> and porting/check-occluded-wheel.mjs loads it in Node. Every
 * function takes a plain position and returns a new one.
 */
const OccludedWheelCore = (() => {
  /** The page's <applet width="600" height="560"> and its two colour params. */
  const VIEW = { width: 600, height: 560 };
  const PAGE_PARAMS = { fcolor: "000000", bcolor: "ffffff" };

  /** OccludedWheelCanvas: Period 40ms, drawn every frame of its own thread. */
  const PERIOD_MS = 40;

  /**
   * OccludedWheelPanel's eight PVSpin fields, read from SetSpin's arguments
   * (spin, edit, min, max, start, delta, maxLength) in its constructor.
   */
  const LIMITS = {
    rim: [0, 20],          // "Rim width": Ri = R - rim
    spoke: [1, 12],        // "Spoke width": BasicStroke(W)
    spokes: [4, 44],       // "# Spokes": N
    transparency: [0, 255],// "Transparancy": fence alpha = 255 - T
    wheelSpeed: [0, 50],   // "Wheel speed": WSpeed
    fenceSpeed: [0, 50],   // "Fence speed": Sp
    picketWidth: [1, 50],  // "Picket width": Wp
    picketGap: [1, 50],    // "Picket gap": Gp
  };

  /** The constructor's fields plus the spin boxes' starting values. */
  const START = {
    rim: 5, spoke: 1, spokes: 20, transparency: 0,
    wheelSpeed: 3, fenceSpeed: 3, picketWidth: 20, picketGap: 4,
    opposite: false, angle: 0, x0: 0, running: false, frames: 0,
  };

  const PAGE_CLAIM = "The applet shows a wheel that may rotate and a picket fence that may move " +
    "horizontally. Depending on several parameters, the eye may indeed see the wheel or a " +
    "spider like design. This is known as Roget's \"Palisade\" Illusion. I would think that " +
    "Poggendorff's illusion lies at the root of the present one. However, the latter does not " +
    "appear if only the fence or only the fence move. When draw thickly, the spokes seem " +
    "(to me) to acquire a bluish cue.";

  /** The sibling applet's page, for contrast; see the maths section. */
  const OTHER_CLAIM = "Depending on whether you hit the Start button right away or after " +
    "trying other controls, you will see either a wobbling regular n-gon (a square at the " +
    "outset) or a combination of moving, stretching and shrinking line segments.";

  const finite = (v) => typeof v === "number" && Number.isFinite(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Spin boxes are integer only, clipped to their applet ranges. */
  function clampOption(name, value) {
    const lim = LIMITS[name];
    if (!lim || !finite(Number(value))) return null;
    return clamp(Math.trunc(Number(value)), lim[0], lim[1]);
  }

  /** A fresh position; a bad option silently keeps the applet's start value. */
  function start(options) {
    const o = options || {};
    const state = { ...START };
    for (const name of Object.keys(LIMITS)) {
      if (o[name] !== undefined) {
        const v = clampOption(name, o[name]);
        if (v !== null) state[name] = v;
      }
    }
    if (o.opposite !== undefined) state.opposite = Boolean(o.opposite);
    if (finite(o.angle)) state.angle = o.angle;
    if (finite(o.x0)) state.x0 = Math.trunc(o.x0);
    if (o.running !== undefined) state.running = Boolean(o.running);
    if (finite(o.frames)) state.frames = Math.trunc(o.frames);
    return state;
  }

  /** One option changes; the old position is not touched. */
  function setOption(state, name, value) {
    if (name === "opposite") return { ...state, opposite: Boolean(value) };
    const v = clampOption(name, value);
    if (v === null || !(name in state)) return state;
    return { ...state, [name]: v };
  }

  function setRunning(state, on) {
    return { ...state, running: Boolean(on) };
  }

  /** The Reset button returns to the applet's defaults, not to the last edit. */
  function reset() {
    return start();
  }

  /**
   * Canvas.init() in the applet:
   *   R  = (int) round((Math.min(W, H) / 2) - 50)
   *   Ri = R - rim, Cx = W / 2, Cy = H / 2
   *   pickets: x = X0, y = Cy - R - 10, Wp wide, 2*(R+10) high
   */
  function canvas(state, size) {
    const s = size || VIEW;
    const w = Math.max(1, Math.trunc(s.width));
    const h = Math.max(1, Math.trunc(s.height));
    const radius = Math.round(Math.floor(Math.min(w, h) / 2) - 50);
    const rim = state ? state.rim : START.rim;
    const inner = radius - rim;
    return {
      width: w, height: h,
      cx: Math.floor(w / 2), cy: Math.floor(h / 2),
      radius, innerRadius: inner,
      picketTop: Math.floor(h / 2) - radius - 10,
      picketHeight: 2 * (radius + 10),
    };
  }

  /**
   * The visible phase of the fence. DrawFence's first loop subtracts Wp+Gp
   * while X0 > 0; starting from a negative X0 it just uses that value. The
   * picture repeats every period, so `x0 - ceil(x0 / P) * P` gives the same
   * visible pickets for either case, in (-P, 0].
   */
  function fencePhase(x0, period) {
    if (!finite(period) || period <= 0) return 0;
    return x0 - Math.ceil(x0 / period) * period;
  }

  const picketPeriod = (state) => state.picketWidth + state.picketGap;

  /**
   * DrawFence(g), offsets 0-94: for x from the phase to < width, step by
   * Wp+Gp, fillRect(x, Cy-R-10, Wp, 2*(R+10)) in colour (0,0,0,255-T).
   * Off-screen pickets are kept, exactly as the applet's fillRect keeps them.
   */
  function fence(state, size) {
    const g = canvas(state, size);
    const period = picketPeriod(state);
    const phase = fencePhase(state.x0, period);
    const bars = [];
    for (let x = phase; x < g.width; x += period) {
      const bar = { x: x, y: g.picketTop, width: state.picketWidth, height: g.picketHeight };
      // fillRect wholly off the left edge cannot change the picture.
      if (bar.x + bar.width > 0) bars.push(bar);
    }
    return { phase, period, bars };
  }

  /** The picket colour's alpha: new Color(0, 0, 0, 255 - T). */
  function fenceAlpha(state) {
    return 255 - state.transparency;
  }

  /**
   * DrawWheel(g), offsets 95-224: angle_i = Angle + i*2*pi/N and the line
   * from Center=(Cx,Cy) to (Cx + Ri*cos(angle_i), Cy + Ri*sin(angle_i)).
   */
  function spokes(state, size) {
    const g = canvas(state, size);
    const lines = [];
    const step = (2 * Math.PI) / state.spokes;
    for (let i = 0; i < state.spokes; i++) {
      const angle = state.angle + i * step;
      lines.push({
        from: { x: g.cx, y: g.cy },
        to: { x: g.cx + g.innerRadius * Math.cos(angle), y: g.cy + g.innerRadius * Math.sin(angle) },
        angle,
      });
    }
    return lines;
  }

  /**
   * One frame of run(): Angle += (WSpeed == 0 ? 0 : pi/(70-WSpeed));
   * X0 += Opposite ? Sp : -Sp. The speed boxes are 0..50, so no division by 0.
   */
  function advance(state, frames) {
    const n = frames === undefined ? 1 : Math.max(0, Math.trunc(frames));
    const turn = state.wheelSpeed === 0 ? 0 : Math.PI / (70 - state.wheelSpeed);
    const shift = state.opposite ? state.fenceSpeed : -state.fenceSpeed;
    return { ...state, angle: state.angle + n * turn, x0: state.x0 + n * shift, frames: state.frames + n };
  }

  /** run()'s Thread.sleep argument: Period - elapsed, or 1 if elapsed <= 0. */
  function frameDelay(elapsed) {
    return elapsed > 0 ? PERIOD_MS - elapsed : 1;
  }

  /** Is the picture unchanged by one frame? Used for the page's motion claim. */
  function stillAfterOneFrame(state) {
    const next = advance(state, 1);
    return Math.abs(next.angle - state.angle) < 1e-12 &&
      fencePhase(next.x0, picketPeriod(state)) === fencePhase(state.x0, picketPeriod(state));
  }

  /**
   * The parts of the page's claim that geometry can answer. The "eye" parts
   * stay null: no coordinate can measure what something seems to look like.
   */
  function claims(state) {
    const stillWheel = advance({ ...state, wheelSpeed: 0 }, 1).angle === state.angle;
    const stillFence = fencePhase(
      advance({ ...state, fenceSpeed: 0 }, 1).x0, picketPeriod(state),
    ) === fencePhase(state.x0, picketPeriod(state));
    const f = fence(state);
    return {
      pageClaim: PAGE_CLAIM,
      otherAppletClaim: OTHER_CLAIM,
      wheelStillWithoutWheelSpeed: stillWheel,
      fenceStillWithoutFenceSpeed: stillFence,
      fenceLooksStillWhenSpeedIsAMultipleOfPeriod:
        state.fenceSpeed % picketPeriod(state) === 0 &&
        fencePhase(state.x0 + state.fenceSpeed, picketPeriod(state)) === fencePhase(state.x0, picketPeriod(state)),
      fenceMovesHorizontallyOnly: f.bars.every((b) => b.y === f.bars[0].y && b.height === f.bars[0].height),
      spokeColourChangesWithWidth: null,       // the page says "seem ... bluish"
      spiderLikeDesign: null,                  // perception
      poggendorffAtRoot: null,                 // perception
      illusionAbsentWithOneMotion: null,       // perception; the page's typo is kept above
      wheelAndFenceAreIndependent: true,       // two separate fields, one drawing
    };
  }

  return {
    VIEW, PAGE_PARAMS, PERIOD_MS, LIMITS, START, PAGE_CLAIM, OTHER_CLAIM,
    clamp, clampOption, start, setOption, setRunning, reset,
    canvas, fencePhase, picketPeriod, fence, fenceAlpha, spokes,
    advance, frameDelay, stillAfterOneFrame, claims,
  };
})();

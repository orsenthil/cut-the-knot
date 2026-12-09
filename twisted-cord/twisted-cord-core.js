"use strict";

/*
 * Twisted Cord — the geometry behind Bogomolny's TwistedCord illusion applet.
 *
 * The applet paints one narrow white strip per cord and, inside it, many short
 * vertical strokes. A cord's strokes walk one pixel sideways (and a few pixels
 * down) at every step, so neighbouring strokes look like a slowly twisting
 * rope. Every stroke is in fact vertical: the "twist" is only in their positions.
 * This file is that construction and nothing else: no document, no window, no
 * colours. Its one global, TwistedCordCore, is loaded by the page as a plain
 * script and by porting/check-twisted-cord.mjs in Node.
 *
 * The four scrollbar values are (min, maximum usable value):
 * NLines 1..20, NSteps 2..8, StepLen 5..20, StepW 1..10. The two checkboxes are
 * Cheat and Alternate. The old applet re-rolls `Math.round(3*Math.random())+1`
 * on every repaint when Cheat is on; here that observed number travels with the
 * position as `cheatAt` (1..4), so a drawing is fully determined by its data.
 *
 * DrawCords works in integer pixels: stripWidth = NSteps*StepW - 1, the free
 * space is divided by NLines+1, and cord i starts at left + (gap+stepW)*i.
 * DrawOneCord starts cord i at y = -((2*i) % (NSteps+1))*StepLen and then draws
 * bobs until y reaches the canvas height, advancing (2*NSteps+1)*StepLen each
 * time. Inside a bob, DrawOneBob walks left or right one pixel per stroke.
 */

const TwistedCordCore = (() => {
  /* The four AWT scrollbars: new Scrollbar(0, value, visible, min, max). */
  const LIMITS = Object.freeze({
    NLines: [1, 20],    // Scrollbar(0, 10, 2, 1, 20)
    NSteps: [2, 8],     // Scrollbar(0, 3, 1, 2, 8)
    StepLen: [5, 20],   // Scrollbar(0, 10, 2, 5, 20)
    StepW: [1, 10],     // Scrollbar(0, 2, 1, 1, 10)
  });

  /* TwistedCordCanvas' constructor, which agrees with the scrollbars. */
  const DEFAULTS = Object.freeze({
    NLines: 10, NSteps: 3, StepLen: 10, StepW: 2,
    cheat: false, alternate: false, cheatAt: 1,
  });

  const idiv = (a, b) => Math.trunc(a / b); // Java's int division

  function clampInt(value, lo, hi, fallback) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback === undefined ? lo : fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  /** A fresh position; unknown or out-of-range settings are ignored/clamped. */
  function start(options) {
    const s = { ...DEFAULTS };
    if (options) {
      for (const name of Object.keys(LIMITS)) {
        if (options[name] !== undefined) s[name] = clampInt(options[name], ...LIMITS[name], DEFAULTS[name]);
      }
      if (options.cheat !== undefined) s.cheat = !!options.cheat;
      if (options.alternate !== undefined) s.alternate = !!options.alternate;
      if (options.cheatAt !== undefined) s.cheatAt = clampInt(options.cheatAt, 1, 4, DEFAULTS.cheatAt);
    }
    return s;
  }

  /** A copy with one setting changed; the supplied position is never altered. */
  function withSetting(state, name, value) {
    const next = { ...state };
    if (Object.prototype.hasOwnProperty.call(LIMITS, name)) {
      next[name] = clampInt(value, ...LIMITS[name], state[name]);
    } else if (name === "cheat" || name === "alternate") {
      next[name] = !!value;
    } else if (name === "cheatAt") {
      next[name] = clampInt(value, 1, 4, state.cheatAt);
    }
    return next;
  }

  /** DrawCords' four derived lengths, as plain numbers. */
  function metrics(state, canvas) {
    const width = Math.max(1, Math.round(Number(canvas && canvas.width) || 400));
    const height = Math.max(1, Math.round(Number(canvas && canvas.height) || 300));
    const stepW = state.NSteps * state.StepW;
    const total = state.NLines * stepW;
    const gap = idiv(width - total, state.NLines + 1);
    const left = idiv(width - total - gap * (state.NLines - 1), 2);
    return {
      width, height, stepW, stripWidth: stepW - 1, total, gap, left,
      spacing: gap + stepW,
      interval: state.cheat ? clampInt(state.cheatAt, 1, 4) : 100,
      stepY: (2 * state.NSteps + 1) * state.StepLen, // bob return + NSteps*StepLen
    };
  }

  /**
   * Walk the picture in the applet's own order: strip 0, its bobs and strokes,
   * then strip 1, and so on. `onStrip(cord, x, phase, alternate)` and
   * `onLine(cord, bob, cheat, x1, y1, x2, y2)` are called in that order. The
   * callbacks get numbers, so an exhaustive comparison need not build arrays.
   */
  function scan(state, canvas, onStrip, onLine) {
    const m = metrics(state, canvas);
    const { NLines, NSteps, StepW, StepLen } = state;
    for (let cord = 0; cord < NLines; cord++) {
      const x = m.left + m.spacing * cord;
      const phase = (2 * cord) % (NSteps + 1);
      const altCord = !!state.alternate && cord % 2 === 0;
      if (onStrip) onStrip(cord, x, phase, altCord);
      let y = -phase * StepLen;
      let bob = 0;
      while (y < m.height) {
        // With Cheat off the one special bob is at 100, beyond any canvas here.
        const cheat = bob === m.interval;
        const alt = cheat || bob < m.interval ? altCord : !altCord;
        const xStart = alt ? x + m.stepW - 1 : x;
        const dir = alt ? -1 : 1;
        for (let row = 0; row < NSteps; row++) {
          const y1 = y + row * StepLen;
          // DrawOneCheat shortens each successive stroke by two StepLens.
          const len = cheat ? (2 * (NSteps - row) - 1) * StepLen : NSteps * StepLen;
          for (let col = 0; col < StepW; col++) {
            const xx = xStart + dir * (row * StepW + col);
            if (onLine) onLine(cord, bob, cheat, xx, y1, xx, y1 + len);
          }
        }
        y += m.stepY;
        bob++;
      }
    }
    return m;
  }

  /** Every strip rectangle and stroke, in the order the applet paints them. */
  function layout(state, canvas) {
    const m = metrics(state, canvas);
    const strips = [];
    const lines = [];
    scan(state, canvas,
      (cord, x, phase, alternate) => strips.push({
        cord, x, y: 0, width: m.stripWidth, height: m.height - 1, phase, alternate,
      }),
      (cord, bob, cheat, x1, y1, x2, y2) => lines.push({
        cord, bob, cheat, x1, y1, x2, y2,
      }));
    return { ...m, strips, lines };
  }

  /** The testable parts of the page's "parallel lines" story. */
  function claims(state, canvas) {
    const m = metrics(state, canvas);
    const byCord = new Array(state.NLines).fill(0);
    const firstY = new Array(state.NLines).fill(null);
    const firstX = new Array(state.NLines).fill(null);
    let vertical = true;
    let cheatLines = 0;
    let cheatBobs = 0;
    let lastCheatBob = -1;
    scan(state, canvas, (cord, x) => { firstX[cord] = x; lastCheatBob = -1; },
      (cord, bob, cheat, x1, y1, x2, y2) => {
        if (x1 !== x2) vertical = false;
        if (firstY[cord] === null || y1 < firstY[cord]) firstY[cord] = y1;
        byCord[cord]++;
        if (cheat) {
          cheatLines++;
          if (lastCheatBob !== bob) { cheatBobs++; lastCheatBob = bob; }
        }
      });
    let evenlySpaced = true;
    for (let i = 1; i < firstX.length; i++) {
      if (firstX[i] - firstX[i - 1] !== m.spacing) evenlySpaced = false;
    }
    let phasesMatch = true;
    for (let i = 0; i < state.NLines; i++) {
      if (firstY[i] !== -((2 * i) % (state.NSteps + 1)) * state.StepLen) phasesMatch = false;
    }
    const right = m.width - (m.left + m.spacing * (state.NLines - 1) + m.stripWidth);
    return {
      linesParallel: vertical,
      evenlySpaced,
      phasesMatch,
      covered: byCord.every((n) => n > 0),
      centered: Math.abs(m.left - right) <= 2,
      cheatLines, cheatBobs,
      stripCount: firstX.length,
      lineCount: byCord.reduce((a, b) => a + b, 0),
    };
  }

  /** A picture has no winner and no loser; Track records it as a demo. */
  function result() {
    return null;
  }

  return { LIMITS, DEFAULTS, start, withSetting, metrics, scan, layout, claims, result };
})();

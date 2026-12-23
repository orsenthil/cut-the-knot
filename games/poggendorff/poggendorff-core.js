"use strict";

/*
 * Poggendorff Illusion II, from Alexander Bogomolny's Java applet Poggendorff.
 *
 * The picture is one white slanted bar on the left and four coloured slanted
 * bars stacked on the right (green, yellow, red, blue). One of the four is the
 * straight continuation of the white bar's top edge; the eye finds it hard to
 * say which. The applet's four checkboxes choose that bar by setting N = 1..4,
 * and its Draw() chooses the common slant so that the chosen bar is the true
 * continuation. There is no opponent and no win or loss: the picture counts as
 * explored once a control changes.
 *
 * This core is a line-by-line port of PoggendorffCanvas.init()/Draw()/
 * DrawPara() and PoggendorffPanel's three java.awt.Scrollbars and four
 * Checkboxes, read from javap bytecode. Its position is plain data (three
 * integer scrollbar values, the chosen bar and a hint flag); it has no
 * document, no window and no storage, and defines one global so the page and
 * the Node logic test share the same rules.
 *
 * The live cut-the-knot page (checked 2026-11-28) still embeds the applet with
 * APPLET CODE="Poggendorff" WIDTH=500 HEIGHT=450 and fcolor=000000,
 * bcolor=ffffff, so 500 x 450 is the board used here, not the 400 x 300 that
 * getParameterInfo merely suggests. The Java VM no longer runs in browsers,
 * but the page's words and the applet archive are unchanged.
 *
 * A faithful quirk: the bytecode defines DrawFatLine() but never calls it, so
 * no separate fat diagonal is drawn; the illusion lives entirely in the five
 * polygons. Another: the "Gap" scrollbar sets the vertical margin and the
 * spacing between the right-hand bars, not the horizontal space between the
 * left and right groups, which is fixed by Length.
 */
const PoggendorffCore = (() => {
  /* The live page's applet tag, not getParameterInfo's "(400 will do)". */
  const WIDTH = 500;
  const HEIGHT = 450;
  const PAD = 10; // Draw()'s local variable 7

  /* java.awt.Scrollbar(orientation, value, visible, minimum, maximum). */
  const RANGES = {
    length: { min: 10, max: 100, initial: 50, scale: 200, label: "Length" },
    height: { min: 10, max: 100, initial: 30, scale: 1000, label: "Thickness" },
    gap: { min: 10, max: 100, initial: 30, scale: 1000, label: "Gap" },
  };
  const N_MIN = 1;
  const N_MAX = 4;
  const N_INITIAL = 2;
  const BARS = 4; // the four coloured right-hand bars; N selects one of them
  const COLORS = ["white", "green", "yellow", "red", "blue"];

  /** Math.round(double) in Java is floor(x + 0.5): halves go towards +infinity. */
  const jround = (x) => Math.floor(x + 0.5);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pt = (x, y) => ({ x, y });

  /** One getValue() from a scrollbar, as an integer inside its range. */
  function rawValue(name, v) {
    const r = RANGES[name];
    if (!r || v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return clamp(Math.round(n), r.min, r.max);
  }

  /** The opening picture: the applet's three scrollbars and the checked N2. */
  function start(options) {
    const o = options || {};
    const s = { length: 50, height: 30, gap: 30, n: 2, showGuide: false, explored: false };
    for (const name of Object.keys(RANGES)) {
      const v = rawValue(name, o[name] === undefined ? RANGES[name].initial : o[name]);
      if (v !== null) s[name] = v;
    }
    if (o.n !== undefined) {
      const n = Number(o.n);
      if (Number.isFinite(n)) s.n = clamp(Math.round(n), N_MIN, N_MAX);
    }
    if (o.showGuide !== undefined) s.showGuide = !!o.showGuide;
    if (o.explored !== undefined) s.explored = !!o.explored;
    return s;
  }

  /** The added Reset restores the applet's opening picture completely. */
  function reset() {
    return start();
  }

  /** A control change returns a fresh position; bad values are refused. */
  function setOption(s, key, value) {
    if (Object.prototype.hasOwnProperty.call(RANGES, key)) {
      const v = rawValue(key, value);
      if (v === null) return s;
      return Object.assign({}, s, { [key]: v, explored: true });
    }
    if (key === "n") {
      const v = Number(value);
      if (!Number.isFinite(v)) return s;
      return Object.assign({}, s, { n: clamp(Math.round(v), N_MIN, N_MAX), explored: true });
    }
    if (key === "showGuide") {
      return Object.assign({}, s, { showGuide: !!value, explored: true });
    }
    return s;
  }

  /** The scrollbar value as the applet divides it before using it. */
  const scaled = (name, value) => value / RANGES[name].scale;

  /*
   * PoggendorffCanvas.DrawPara(g, color, x, y, dx, dy, slope): the four
   * corners are (x,y), (x,y+dy), (x+dx,y+dy+round(dx*slope)) and
   * (x+dx,y+round(dx*slope)). The ends are vertical; the other two sides are
   * parallel slants of slope round(dx*slope)/dx.
   */
  function para(name, color, x, y, dx, dy, slope) {
    const shift = jround(dx * slope);
    return {
      name, color, x, y, dx, dy, shift,
      points: [pt(x, y), pt(x, y + dy), pt(x + dx, y + dy + shift), pt(x + dx, y + shift)],
    };
  }

  /**
   * Draw() as plain data. `size` defaults to the live applet's 500 x 450 tag.
   * The five polygons are always drawn, whatever N is; N only changes slope.
   */
  function compute(s, size) {
    const w = size && size.width ? size.width : WIDTH;
    const h = size && size.height ? size.height : HEIGHT;
    /* Draw() multiplies the ints as doubles first, then divides: W*Length/200,
       not W*(Length/200). The two differ in the last bit at half-integers. */
    const len = jround((w * s.length) / 200);  // Draw's variable 4
    const hgt = jround((w * s.height) / 1000); // variable 5
    const gp = jround((w * s.gap) / 1000);     // variable 6
    const slope = (h - s.n * (hgt + gp) - gp) / (w - 2 * PAD); // variable 8

    const rightY = (i) => h - gp - i * (gp + hgt); // green i=0 ... blue i=3
    const bars = [
      para("white", "white", PAD, gp, len, hgt, slope),
      para("green", "green", w - PAD, rightY(0), -len, -hgt, slope),
      para("yellow", "yellow", w - PAD, rightY(1), -len, -hgt, slope),
      para("red", "red", w - PAD, rightY(2), -len, -hgt, slope),
      para("blue", "blue", w - PAD, rightY(3), -len, -hgt, slope),
    ];

    /*
     * The white bar's top edge is the ideal line through (PAD,gp) of slope
     * `slope`. At the right bars' left end x = w - PAD - len it predicts
     * gp + slope*(w - 2*PAD - len). Coloured bar i has bottom edge of the same
     * slope through (w-PAD-len, rightY(i)-hgt-len*slope). The two agree exactly
     * when i = n-1, which is the claim tested over the parameter space.
     */
    const targetX = w - PAD - len;
    const whiteAtTarget = gp + slope * (targetX - PAD);
    const continuationErrors = [];
    for (let i = 0; i < BARS; i++) {
      const bottomAtTarget = rightY(i) - hgt - len * slope;
      continuationErrors.push(whiteAtTarget - bottomAtTarget);
    }
    let alignedIndex = 0;
    for (let i = 1; i < BARS; i++) {
      if (Math.abs(continuationErrors[i]) < Math.abs(continuationErrors[alignedIndex])) alignedIndex = i;
    }

    /* The same comparison using the *drawn*, rounded corners, for the quirk. */
    const white = bars[0];
    const chosen = bars[s.n];
    const drawnSlope = white.shift / len;
    const drawnWhiteY = gp + drawnSlope * (targetX - PAD);
    const drawnDrift = drawnWhiteY - chosen.points[2].y;

    return {
      w, h, len, hgt, gp, slope, bars, targetX,
      whiteAtTarget, continuationErrors, alignedIndex,
      chosen: s.n, chosenBar: chosen, drawnDrift,
    };
  }

  /** What the player is told while exploring; no judging, no win or loss. */
  function describe(s) {
    const g = compute(s);
    const word = COLORS[s.n];
    const guide = s.showGuide
      ? " The dotted guide shows the straight line."
      : " Press Show guide to see the straight line.";
    return `Choice ${s.n}: the ${word} bar lines up with the white bar's top edge. ` +
      `Length ${s.length}, thickness ${s.height}, gap ${s.gap}.${guide}`;
  }

  /** An illustration cannot be won or lost; one control change finishes it. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PAD, RANGES, N_MIN, N_MAX, N_INITIAL, BARS, COLORS,
    jround, clamp, pt, rawValue, start, reset, setOption, scaled, para,
    compute, describe, result,
  };
})();

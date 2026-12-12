"use strict";

/*
 * PerspectiveIllusion - the geometry behind Bogomolny's Perspective Illusion
 * applet.
 *
 * The applet draws N straight lines from the left edge of its canvas to the
 * right edge. Their left ends are evenly spaced; their right ends are evenly
 * spaced too, but the gap there is smaller by Diff, so the lines fan out like
 * the rails of a receding road. Over that fan it draws a red square, always
 * the same size and in the same place. The eye reads the fan as a picture in
 * perspective and sees the square as crooked, although it is exactly square:
 * that is the Ponzo illusion in a concrete setting.
 *
 * The position is the two scrollbar values, plain data: { N, Diff }.
 * N is the number of lines (5..30) and Diff is how much narrower the right
 * gap is than the left (0..400). The canvas size is passed in, not stored.
 *
 * All of the arithmetic is integer arithmetic, exactly as in reset() and
 * Draw() of PerspectiveIllusionCanvas. This file has no DOM and no storage;
 * it defines one global, PerspectiveIllusionCore, so the page can load it with
 * a plain <script> and porting/check-perspective-illusion.mjs can run it in
 * Node. That test compares it with a second transcription of the bytecode
 * over the whole slider range.
 */
const PerspectiveIllusionCore = (() => {
  /* The applet's canvas is 400x300 by default (WIDTH/HEIGHT parameters). */
  const WIDTH = 400;
  const HEIGHT = 300;

  /* Scrollbar(0, 25, 1, 5, 30) and Scrollbar(0, 400, 5, 0, 400). */
  const N_MIN = 5;
  const N_MAX = 30;
  const N_DEFAULT = 25;
  const DIFF_MIN = 0;
  const DIFF_MAX = 400;
  const DIFF_DEFAULT = 400;

  const idiv = (a, b) => Math.trunc(a / b); // Java's int division
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));

  /** The position a fresh picture starts from: { N: 25, Diff: 400 }. */
  function start(options) {
    const o = options || {};
    return {
      N: clampInt(o.N === undefined ? N_DEFAULT : o.N, N_MIN, N_MAX),
      Diff: clampInt(o.Diff === undefined ? DIFF_DEFAULT : o.Diff, DIFF_MIN, DIFF_MAX),
    };
  }

  /** A copy with one slider changed; the input position is not modified. */
  function withSetting(state, name, value) {
    const next = start(state);
    if (name === "N") next.N = clampInt(value, N_MIN, N_MAX);
    if (name === "Diff") next.Diff = clampInt(value, DIFF_MIN, DIFF_MAX);
    return next;
  }

  function canvasSize(canvas) {
    const c = canvas || {};
    return {
      width: Math.max(1, Math.trunc(c.width === undefined ? WIDTH : c.width)),
      height: Math.max(1, Math.trunc(c.height === undefined ? HEIGHT : c.height)),
    };
  }

  /**
   * PerspectiveIllusionCanvas.reset(), for a canvas of the given size:
   *   LSide = (3 * H / 2) / (N - 1);
   *   YL0   = (H - LSide * (N - 1)) / 2;
   *   RSide = (3 * H / 2 - Diff) / (N - 1);
   *   YR0   = (H - RSide * (N - 1)) / 2;
   * Every division is Java's integer division.
   */
  function metrics(state, canvas) {
    const s = start(state);
    const { width, height } = canvasSize(canvas);
    const half = idiv(3 * height, 2);
    const LSide = idiv(half, s.N - 1);
    const YL0 = idiv(height - LSide * (s.N - 1), 2);
    const RSide = idiv(half - s.Diff, s.N - 1);
    const YR0 = idiv(height - RSide * (s.N - 1), 2);
    return { width, height, N: s.N, Diff: s.Diff, half, LSide, YL0, RSide, YR0 };
  }

  /**
   * The first loop of Draw(): for i = 0..N-1,
   *   drawLine(0, YL0 + LSide * i, width, YR0 + RSide * i).
   */
  function fan(state, canvas) {
    const m = metrics(state, canvas);
    const lines = [];
    for (let i = 0; i < m.N; i++) {
      lines.push({
        i,
        x1: 0,
        y1: m.YL0 + m.LSide * i,
        x2: m.width,
        y2: m.YR0 + m.RSide * i,
      });
    }
    return lines;
  }

  /**
   * The rest of Draw(): a red square of side 3 * min(width, height) / 5,
   * centred, outlined three pixels thick. The four loops run i = -1, 0, 1 and
   * each draws one line of a side, so 12 segments make the outline.
   */
  function square(state, canvas) {
    const m = metrics(state, canvas);
    const side = idiv(3 * Math.min(m.width, m.height), 5);
    const cx = idiv(m.width - side, 2);
    const cy = idiv(m.height - side, 2);
    const lines = [];
    for (let i = -1; i < 2; i++) {
      lines.push({ side: "top", i, x1: cx - 1, y1: cy + i, x2: cx + 1 + side, y2: cy + i });
    }
    for (let i = -1; i < 2; i++) {
      lines.push({ side: "right", i, x1: cx + i + side, y1: cy - 1, x2: cx + i + side, y2: cy + 1 + side });
    }
    for (let i = -1; i < 2; i++) {
      lines.push({ side: "bottom", i, x1: cx + 1 + side, y1: cy + i + side, x2: cx - 1, y2: cy + i + side });
    }
    for (let i = -1; i < 2; i++) {
      lines.push({ side: "left", i, x1: cx + i, y1: cy + 1 + side, x2: cx + i, y2: cy - 1 });
    }
    return {
      side, cx, cy, lines,
      corners: [
        { x: cx, y: cy },
        { x: cx + side, y: cy },
        { x: cx + side, y: cy + side },
        { x: cx, y: cy + side },
      ],
    };
  }

  /** Everything the applet paints, as plain numbers. */
  function layout(state, canvas) {
    return { ...metrics(state, canvas), fan: fan(state, canvas), square: square(state, canvas) };
  }

  /**
   * The measurable content of the page's claims, for one setting.
   *
   * The page says this is "very much the Ponzo illusion" and that "same size
   * objects may appear as different if placed on a persective drawing". What
   * people see cannot be measured; what can be measured is the geometry that
   * causes it: the lines are straight and evenly spaced, they are exactly
   * parallel when Diff is 0 and converge to the right otherwise, and the red
   * square is a true square, centred, whatever the sliders say.
   */
  function claims(state, canvas) {
    const L = layout(state, canvas);
    const f = L.fan;
    const sq = L.square;
    // The four corners, read back from the drawn segments: the middle copy
    // (i = 0) of each side is a horizontal or a vertical line, and a corner
    // is where a horizontal one meets a vertical one.
    const mid = (name) => sq.lines.find((ln) => ln.side === name && ln.i === 0);
    const top = mid("top");
    const right = mid("right");
    const bottom = mid("bottom");
    const left = mid("left");
    const corner = (vertical, horizontal) => ({ x: vertical.x1, y: horizontal.y1 });
    const [tl, tr, br, bl] = [
      corner(left, top), corner(right, top), corner(right, bottom), corner(left, bottom),
    ];
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const dot = (a, b, c) => (b.x - a.x) * (c.x - a.x) + (b.y - a.y) * (c.y - a.y);
    const sides = [dist(tl, tr), dist(tr, br), dist(br, bl), dist(bl, tl)];
    const diagonals = [dist(tl, br), dist(tr, bl)];
    const rightAngles = [dot(tl, tr, bl), dot(tr, br, tl), dot(br, bl, tr), dot(bl, tl, br)];
    const tolerance = 1e-9;
    return {
      fanStraight: f.every((ln) => ln.x1 === 0 && ln.x2 === L.width),
      equalLeftGaps: f.every((ln, i, all) => i === 0 || ln.y1 - all[i - 1].y1 === L.LSide),
      equalRightGaps: f.every((ln, i, all) => i === 0 || ln.y2 - all[i - 1].y2 === L.RSide),
      neverWiderOnTheRight: L.RSide * (L.N - 1) <= L.LSide * (L.N - 1),
      parallelWhenDiffZero: L.Diff !== 0 || f.every((ln) => ln.y1 === ln.y2),
      squareSidesEqual: sides.every((s) => Math.abs(s - sq.side) < tolerance),
      squareRightAngles: rightAngles.every((d) => Math.abs(d) < tolerance),
      squareDiagonalsEqual: Math.abs(diagonals[0] - diagonals[1]) < tolerance,
      squareCentred: sq.cx === idiv(L.width - sq.side, 2) && sq.cy === idiv(L.height - sq.side, 2),
      squareInside: sq.cx >= 0 && sq.cy >= 0 &&
        sq.cx + sq.side <= L.width && sq.cy + sq.side <= L.height,
    };
  }

  /** An illustration has no win and no loss. */
  function result(/* state */) {
    return null;
  }

  return {
    WIDTH, HEIGHT, N_MIN, N_MAX, N_DEFAULT, DIFF_MIN, DIFF_MAX, DIFF_DEFAULT,
    start, withSetting, metrics, fan, square, layout, claims, result,
  };
})();

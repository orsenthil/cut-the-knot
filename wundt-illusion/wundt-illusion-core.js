"use strict";

/*
 * Wundt Illusion — the geometry behind a fan of straight spokes and two
 * bundles of straight blue lines.
 *
 * Two apexes, near the middle of the top and bottom edges, send spokes to
 * points spread evenly along the horizontal middle line. The outermost
 * spokes form a diamond; the inner spokes divide its top and bottom halves.
 * Two bundles of three horizontal blue lines cross the diamond. Nothing is
 * curved: every stroke is a single straight segment, and the blue bundles
 * only look bowed because the spokes cross them.
 *
 * The numbers are the applet's own: two scrollbars (N and Diff) in its panel,
 * the fields of its canvas, and every drawLine call its Draw method makes.
 * Each spoke is drawn three times, shifted one unit left and (at the apex
 * end) one unit up each time, so it reads as a slightly fat line. Java's
 * Math.round and integer division are kept, so a second transcription in
 * porting/check-wundt-illusion.mjs can compare the drawing over the whole
 * range of settings.
 *
 * This is the logic and nothing else: no document, no window, no storage.
 * It defines one global, WundtIllusionCore, so the page loads it with a plain
 * <script> and the logic test evaluates it in Node. The position is plain
 * data (two integers); functions take a position and return a new one.
 */
const WundtIllusionCore = (() => {
  /* The panel's scrollbars: Scrollbar(orientation, value, visible, min, max).
   *   N    = Scrollbar(0, 25, 1, 5, 50)   -> usable values 5..49
   *   Diff = Scrollbar(0, 80, 5, 0, 200)  -> usable values 0..195
   * An AWT scrollbar can only take values up to maximum - visibleAmount. */
  const RANGES = Object.freeze({
    n: { min: 5, max: 49, visible: 1, scrollMax: 50, start: 25 },
    diff: { min: 0, max: 195, visible: 5, scrollMax: 200, start: 80 },
  });
  const DEFAULTS = Object.freeze({ n: 25, diff: 80 });
  const KEYS = Object.freeze(["n", "diff"]);

  /** Java Math.round(double): floor(x + 0.5), even for negative x. */
  const jround = (x) => Math.floor(x + 0.5);
  /** Java int division, i.e. truncation towards zero. */
  const itrunc = (x) => Math.trunc(x);
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, itrunc(Number(v) || 0)));
  const clampKey = (key, v) => clampInt(v, RANGES[key].min, RANGES[key].max);

  /** The position a new picture starts from, matching the two scrollbars. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const key of KEYS) {
      s[key] = o[key] === undefined ? DEFAULTS[key] : clampKey(key, o[key]);
    }
    return s;
  }

  /** A new position with one scrollbar moved; the input is not changed. */
  function withSetting(state, key, value) {
    const next = start(state);
    if (KEYS.includes(key)) next[key] = clampKey(key, value);
    return next;
  }

  /** The canvas size, with each side at least one unit. */
  function canvasSize(canvas) {
    return {
      width: Math.max(1, itrunc(Number(canvas && canvas.width) || 0)),
      height: Math.max(1, itrunc(Number(canvas && canvas.height) || 0)),
    };
  }

  /**
   * Every drawing call, in the order the applet makes them. Coordinates are
   * in the applet's canvas, where (0, 0) is the top left and Width/Height
   * are the canvas dimensions.
   *
   *   double d = (double) Width / N;
   *   int cx = Width / 2, cy = Height / 2;
   *   for (i = 0; i <= N; i++) {
   *     DrawFatLine(g, cx, 0,      round(d*i), cy);
   *     DrawFatLine(g, cx, Height, round(d*i), cy);
   *   }
   *   // DrawFatLine(x1, y1, x2, y2), for k = 0, 1, 2:
   *   //   drawLine(x1-k-1, y1-k-1, x2-k-1, y2);
   *   int y0 = (Height - Diff) / 2;
   *   for (j = -1; j < 2; j++) {
   *     drawLine(0, y0+j,           Width, y0+j);
   *     drawLine(0, Height-y0+j,    Width, Height-y0+j);
   *   }
   *
   * Note the loop is i <= N, so a setting of N draws N+1 spoke positions
   * (top and bottom) and 6*(N+1) fan segments in all. N can never be 0
   * here — its scrollbar starts at 5 — so the division above is safe.
   */
  function layout(state, canvas) {
    const s = start(state);
    const size = canvasSize(canvas);
    const cw = size.width, ch = size.height;
    const cx = itrunc(cw / 2), cy = itrunc(ch / 2);
    const step = cw / s.n;
    const calls = [];
    const endpoints = [];

    for (let i = 0; i <= s.n; i++) {
      const endX = jround(step * i);
      endpoints.push(endX - 1); // the k=0 endpoint on the middle line
      for (let k = 0; k < 3; k++) {
        calls.push({
          kind: "fanTop", i, k,
          x1: cx - k - 1, y1: 0 - k - 1, x2: endX - k - 1, y2: cy,
        });
      }
      for (let k = 0; k < 3; k++) {
        calls.push({
          kind: "fanBottom", i, k,
          x1: cx - k - 1, y1: ch - k - 1, x2: endX - k - 1, y2: cy,
        });
      }
    }

    const y0 = itrunc((ch - s.diff) / 2);
    for (let j = -1; j < 2; j++) {
      calls.push({
        kind: "bandTop", j,
        x1: 0, y1: y0 + j, x2: cw, y2: y0 + j,
      });
      calls.push({
        kind: "bandBottom", j,
        x1: 0, y1: ch - y0 + j, x2: cw, y2: ch - y0 + j,
      });
    }

    const fanTop = calls.filter((c) => c.kind === "fanTop");
    const fanBottom = calls.filter((c) => c.kind === "fanBottom");
    const top = calls.filter((c) => c.kind === "bandTop");
    const bottom = calls.filter((c) => c.kind === "bandBottom");
    return {
      canvas: size,
      center: { x: cx, y: cy },
      cx, cy, step, y0,
      n: s.n, diff: s.diff,
      calls, endpoints, fanTop, fanBottom, top, bottom,
      counts: {
        positions: endpoints.length,
        fanTop: fanTop.length,
        fanBottom: fanBottom.length,
        fanLines: fanTop.length + fanBottom.length,
        blueEach: top.length,
        total: calls.length,
      },
    };
  }

  /** Where the handle that changes Diff sits: the middle line of the top bundle. */
  function bandHandlePoint(state, canvas) {
    const L = layout(state, canvas);
    return { x: L.canvas.width - 24, y: L.y0 };
  }

  /**
   * Where the handle that changes N sits: the middle-line endpoint of the
   * second spoke position (i=1, k=0), shared by its top and bottom spokes.
   * Its distance from the left edge is one spoke spacing, Width/N.
   */
  function fanHandlePoint(state, canvas) {
    const L = layout(state, canvas);
    return { x: L.endpoints[1], y: L.cy };
  }

  /** Drag height -> Diff scrollbar value, clamped to what Diff can take. */
  function diffFromY(y, canvas) {
    const size = canvasSize(canvas);
    return clampKey("diff", size.height - 2 * itrunc(Number(y) || 0));
  }

  /** Drag position along the middle line -> N, clamped to what N can take. */
  function fanFromX(x, canvas) {
    const size = canvasSize(canvas);
    const dx = itrunc(Number(x) || 0) + 1; // undo the k=0 shift of one unit
    if (dx <= 0) return RANGES.n.max;
    return clampKey("n", jround(size.width / dx));
  }

  /**
   * The picture's checkable facts. Whether a person sees a bend cannot be
   * decided by a program; straightness, spacing and endpoints can.
   */
  function claims(state, canvas) {
    const L = layout(state, canvas);
    let maxEndpointError = 0;
    for (const c of L.fanTop.concat(L.fanBottom)) {
      /* x2 + k + 1 is the rounded spoke position; it is within half a unit
         of the exact position step*i. */
      maxEndpointError = Math.max(maxEndpointError,
        Math.abs((c.x2 + c.k + 1) - L.step * c.i));
    }
    /* j = 0 entries are the middle lines of the two bundles. */
    const bandGap = L.bottom[1].y1 - L.top[1].y1;
    const expectedGap = L.canvas.height - 2 * itrunc((L.canvas.height - L.diff) / 2);
    const blueHorizontal = L.top.concat(L.bottom).every((b) =>
      b.x1 === 0 && b.x2 === L.canvas.width && b.y1 === b.y2);
    const blueSpacingOne = L.top.every((b, idx, all) => idx === 0 || b.y1 - all[idx - 1].y1 === 1) &&
      L.bottom.every((b, idx, all) => idx === 0 || b.y1 - all[idx - 1].y1 === 1);
    const fanOnMidline = L.fanTop.concat(L.fanBottom).every((c) => c.y2 === L.cy);
    const fanStartsAtApexes = L.fanTop.every((c) =>
      c.x1 === L.cx - c.k - 1 && c.y1 === -c.k - 1) &&
      L.fanBottom.every((c) =>
        c.x1 === L.cx - c.k - 1 && c.y1 === L.canvas.height - c.k - 1);
    const endpointsOrdered = [0, 1, 2].every((k) =>
      L.fanTop.filter((c) => c.k === k).every((c, idx, all) =>
        idx === 0 || c.x2 >= all[idx - 1].x2));
    return {
      positions: L.counts.positions,
      fanLines: L.counts.fanLines,
      blueEach: L.counts.blueEach,
      bandGap, expectedGap,
      gapMatchesExpected: bandGap === expectedGap,
      bundlesOverlap: bandGap === 0,
      blueHorizontal, blueSpacingOne,
      fanOnMidline, fanStartsAtApexes, endpointsOrdered,
      firstEndpoint: L.endpoints[0],
      lastEndpoint: L.endpoints[L.endpoints.length - 1],
      maxEndpointError,
      centerIsCanvasMiddle: L.cx === itrunc(L.canvas.width / 2) &&
        L.cy === itrunc(L.canvas.height / 2),
      everyStrokeIsOneSegment: L.calls.every((c) =>
        [c.x1, c.y1, c.x2, c.y2].every((v) => Number.isFinite(v))),
    };
  }

  /* The picture has no game to win or lose: only two scrollbars. */
  function result(/* state */) {
    return null;
  }

  return {
    RANGES, DEFAULTS, KEYS, start, withSetting, layout,
    bandHandlePoint, fanHandlePoint, diffFromY, fanFromX,
    claims, result, jround,
  };
})();

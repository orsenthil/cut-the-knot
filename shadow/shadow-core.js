"use strict";

/*
 * Shadow — the geometry behind Bogomolny's "Balls and Shadows Illusion" applet.
 *
 * The applet draws a pink-and-white tiled floor in perspective, four red balls
 * above it, and an elliptical shadow under each ball. A scrollbar (0 to 50)
 * moves only the shadows: at 0 each shadow touches its own ball, at 30 all four
 * line up on one horizontal line, and past 30 the higher balls' shadows keep
 * sinking below that line while the lowest ball's shadow stays put. The model
 * here is the applet's own Draw(): a Newton solve for the row-shrink ratio Q,
 * line intersections for the floor, and the integer-rounded ball and shadow
 * ovals. No win or loss: an exploration is finished once both ends and the
 * middle (30) have been seen.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ShadowCore, so the page loads it with a plain <script>
 * and porting/check-shadow.mjs loads it in Node. Positions are plain data.
 */
const ShadowCore = (() => {
  const MIN_MOVE = 0;
  const MAX_MOVE = 50;
  const GROUND_MOVE = 30;     // where (1 - Move/30) vanishes
  const DEFAULT_MOVE = 0;
  const WIDTH = 400;          // the applet's WIDTH default, "(400 will do)"
  const HEIGHT = 300;         // the applet's HEIGHT default, "(300 will do)"
  const ROWS = 9;
  const COLS = 9;
  const BALLS = 4;

  /** Java's Math.round: half goes towards +infinity, unlike JS Math.round. */
  function javaRound(v) {
    return Math.floor(v + 0.5);
  }

  function clampMove(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return DEFAULT_MOVE;
    return Math.min(MAX_MOVE, Math.max(MIN_MOVE, Math.trunc(n)));
  }

  /* The applet's Solve/F/Fp, kept verbatim, including its stopping rule: the
   * last small Newton step is NOT applied. Solve(10) = 0.9029088050314465. */
  function f(t, x) {
    return Math.pow(t, 8) - x * t + x - 1;
  }

  function fp(t, x) {
    return 8 * Math.pow(t, 7) - x;
  }

  function solve(x) {
    let t = 0.5;
    for (;;) {
      const step = f(t, x) / fp(t, x);
      if (Math.abs(step) < 0.1) return t;
      t -= step;
    }
  }

  const RATIO = solve(10);

  /* GeoSDoub.Intersect, including the original's |det| >= 1 guard (smaller
   * determinants return NaN in the applet too). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y;
    const a2 = b.x - a.x;
    const a3 = a.x * b.y - a.y * b.x;
    const b1 = c.y - d.y;
    const b2 = d.x - c.x;
    const b3 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - b1 * a2;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (a2 * b3 - b2 * a3) / det, y: (a3 * b1 - b3 * a1) / det };
  }

  function point(x, y) {
    return { x: x, y: y };
  }

  function ellipse(x, y, w, h) {
    return { x: x, y: y, width: w, height: h };
  }

  /** All the drawn geometry, in board (viewBox) units. */
  function picture(state) {
    const w = state.width;
    const h = state.height;
    const top = 40;
    const ground = h - 40;
    const left = 20;
    const ballW = Math.trunc((w * 4 / 5) / 8);     // applet: n5 = w*4/5/8
    const nearX = Math.trunc(w * 13 / 40);         // applet: n6
    const farX = Math.trunc((w / 2) / 8);          // applet: n7

    const A = point(left, ground);
    const B = point(nearX, top);
    const C = point(left + 8 * ballW, ground);
    const D = point(nearX + 8 * farX, top);
    const vanishing = intersect(A, B, C, D);

    // Draw multiplies n5 by Q five times (five dmuls), not Math.pow(Q,5):
    // the two differ in the last bit, which would drift the floor rows.
    let step = ballW * RATIO * RATIO * RATIO * RATIO * RATIO;
    const rowStep = step;
    let y = ground;
    const rows = [];
    let lastLeft = 0;
    let lastSpan = 0;
    let lastY = 0;

    for (let row = 0; row < ROWS; row++) {
      const nextY = y - step;
      const nearLeft = intersect(A, vanishing, point(0, y), point(w, y));
      const farLeft = intersect(A, vanishing, point(0, nextY), point(w, nextY));
      const nearRight = intersect(C, vanishing, point(0, y), point(w, y));
      const farRight = intersect(C, vanishing, point(0, nextY), point(w, nextY));
      const nearSpan = nearRight.x - nearLeft.x;
      const farSpan = farRight.x - farLeft.x;
      const tiles = [];

      for (let col = 0; col < COLS; col++) {
        tiles.push({
          row: row,
          col: col,
          color: (row + col) % 2 === 1 ? "white" : "pink",
          points: [
            point(javaRound(nearLeft.x + col * nearSpan / COLS), javaRound(y)),
            point(javaRound(farLeft.x + col * farSpan / COLS), javaRound(nextY)),
            point(javaRound(farLeft.x + (col + 1) * farSpan / COLS), javaRound(nextY)),
            point(javaRound(nearLeft.x + (col + 1) * nearSpan / COLS), javaRound(y)),
          ],
        });
      }

      rows.push({
        row: row,
        y: javaRound(y),
        nextY: javaRound(nextY),
        nearLeftX: javaRound(nearLeft.x),
        farLeftX: javaRound(farLeft.x),
        nearSpan: nearSpan,
        farSpan: farSpan,
        tiles: tiles,
      });
      y = nextY;
      step *= RATIO;
      lastLeft = javaRound(farLeft.x);
      lastSpan = javaRound(farSpan);
      lastY = javaRound(nextY);
    }

    const strip = { x: left, y: ground, width: 8 * ballW, height: 10 };
    const guides = [
      { a: point(left, ground), b: point(lastLeft, lastY) },
      { a: point(left + 8 * ballW, ground), b: point(lastLeft + lastSpan, lastY) },
      { a: point(lastLeft, lastY), b: point(lastLeft + lastSpan, lastY) },
    ];

    // After the floor the applet resets d to the integer ball width.
    const d = ballW;
    const n9 = javaRound(ground - d / 2);
    const lift = 1 - state.move / GROUND_MOVE;
    const balls = [];
    for (let i = 0; i < BALLS; i++) {
      const x = left + 2 * d + Math.trunc(i * 3 * d / 2);
      const base = javaRound(n9 - i * d / 3 - d);
      const shadowBase = javaRound(n9 - i * d * lift / 3 - d);
      balls.push({
        index: i,
        ball: ellipse(x, base - javaRound(d) / 2, d, javaRound(d)),
        shadow: ellipse(x, shadowBase + 6, d + 10, javaRound(d) / 2),
        base: base,
        shadowBase: shadowBase,
        // The gap in board units between the ball's top and its shadow's top.
        separation: shadowBase + 6 - (base - javaRound(d) / 2),
      });
    }

    return {
      move: state.move,
      width: w,
      height: h,
      ratio: RATIO,
      ballStep: d,
      rowStep: rowStep,
      vanishing: vanishing,
      strip: strip,
      guides: guides,
      rows: rows,
      balls: balls,
    };
  }

  /** The position a new exploration starts from. */
  function start(options) {
    const o = options || {};
    const move = clampMove(o.move === undefined ? DEFAULT_MOVE : o.move);
    return {
      move: move,
      width: Number.isFinite(o.width) ? Math.trunc(o.width) : WIDTH,
      height: Number.isFinite(o.height) ? Math.trunc(o.height) : HEIGHT,
      visited: [move],
    };
  }

  /** A new position with a different scrollbar value; the record keeps its ends. */
  function withMove(state, raw) {
    const move = clampMove(raw);
    const seen = state.visited.indexOf(move) >= 0
      ? state.visited
      : state.visited.concat([move]).sort((a, b) => a - b);
    return {
      move: move,
      width: state.width,
      height: state.height,
      visited: seen,
    };
  }

  /** "done" once the player has tried both ends and the middle; never win/lose. */
  function result(state) {
    return state.visited.indexOf(MIN_MOVE) >= 0 &&
      state.visited.indexOf(GROUND_MOVE) >= 0 &&
      state.visited.indexOf(MAX_MOVE) >= 0 ? "done" : null;
  }

  /** The handle's position on the SVG slider, in board units. */
  function sliderPoint(move) {
    return { x: 382, y: 260 - clampMove(move) * 220 / MAX_MOVE };
  }

  /** Convert a dragged handle position back into the scrollbar's integer value. */
  function sliderMove(point) {
    return clampMove(javaRound((260 - point.y) * MAX_MOVE / 220));
  }

  return {
    MIN_MOVE: MIN_MOVE,
    MAX_MOVE: MAX_MOVE,
    GROUND_MOVE: GROUND_MOVE,
    DEFAULT_MOVE: DEFAULT_MOVE,
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    ROWS: ROWS,
    COLS: COLS,
    BALLS: BALLS,
    RATIO: RATIO,
    javaRound: javaRound,
    clampMove: clampMove,
    solve: solve,
    f: f,
    fp: fp,
    intersect: intersect,
    picture: picture,
    start: start,
    withMove: withMove,
    result: result,
    sliderPoint: sliderPoint,
    sliderMove: sliderMove,
  };
})();

"use strict";

/*
 * Tricky (the Eye Opener, 99 = 100), ported from the bytecode of tricky.zip.
 * No DOM, no window, no storage: the whole position is plain data.
 *
 * The applet cuts an (n-1) by (n+1) rectangle with an n-step staircase.  The
 * upper piece is dragged one cell right and one cell up, at which point it
 * appears to fill an n by n square.  The trick is in CheatHere: while the
 * piece is not yet lifted two thirds of a cell, its top edge is silently
 * raised by floor(s/n) whole pixels, where s is the cell size in pixels.
 * Once it is lifted far enough that stretch switches off in one jump.  The
 * finished test compares the stretched top edge with the square's top edge,
 * so the piece has to be put at exactly one cell right and one cell up.
 *
 * Every number here is an integer count of applet pixels, as in the Java:
 * the canvas is 400 by 350 and Java's int division/casts truncate.
 */
const TrickyCore = (() => {
  const MIN_N = 5;
  const MAX_N = 25;
  const WIDTH = 400;
  const HEIGHT = 350;

  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(v)));
  function clampN(n) {
    if (!Number.isFinite(n)) return 10;
    return Math.max(MIN_N, Math.min(MAX_N, Math.trunc(n)));
  }

  /** Java: s = (int)(ceil(min(width/n, height/n)/5)+0.5)*3. */
  function cellSize(n, width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    return 3 * Math.trunc(Math.ceil(Math.min(w / n, h / n) / 5) + 0.5);
  }

  /** The starting rectangle and the square it is meant to become. */
  function layout(n, width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    const s = cellSize(n, w, h);
    const rectW = s * (n + 1);
    const rectH = s * (n - 1);
    const x0 = Math.trunc((w - rectW) / 2);
    const y0 = Math.trunc((h - rectH) / 2) + 40;
    return {
      s,
      rectS: { x: x0, y: y0, width: rectW, height: rectH },
      rectE: { x: x0 + s, y: y0 - s, width: s * n, height: s * n },
    };
  }

  /**
   * The applet's CheatHere(), from its bytecode.  u is how far the piece's
   * top edge still is below the square's top edge plus a third of a cell;
   * v is the mirror image.  With s a multiple of 3 the third branch is
   * unreachable, but it is kept here exactly as written.
   */
  function cheat(n, s, dy) {
    const t = Math.trunc(s / 3);
    const m = Math.trunc(s - (s * (n - 1)) / n);
    const u = dy + s - t;
    if (u > 0) return m;
    const v = -dy - t;
    if (v > 0) return 0;
    return Math.trunc(v / t + 0.5);
  }

  /** Keep the piece on the board; the exact fit always lies inside. */
  function clampDrag(n, dx, dy) {
    const s = cellSize(n);
    return { dx: clampInt(dx, -s, 2 * s), dy: clampInt(dy, -2 * s, s) };
  }

  /** A new position: n cells, piece resting on the rectangle. */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? 10 : o.n);
    return { n, width: WIDTH, height: HEIGHT, dx: 0, dy: 0 };
  }

  /** Relative nudge, as the arrow keys do it. */
  function move(state, d) {
    const q = clampDrag(state.n, state.dx + (d.dx || 0), state.dy + (d.dy || 0));
    return { n: state.n, width: state.width, height: state.height, dx: q.dx, dy: q.dy };
  }

  /** Absolute drag, in whole pixels from the rectangle's top-left corner. */
  function dragTo(state, dx, dy) {
    const q = clampDrag(state.n, dx, dy);
    return { n: state.n, width: state.width, height: state.height, dx: q.dx, dy: q.dy };
  }

  /** Lower piece, as DefinePolygons() builds it. */
  function lowerPolygon(L) {
    const { x, y, width, height } = L.rectS;
    const s = L.s;
    const n = L.n;
    const bottom = y + height;
    let level = bottom;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const px = x + (i + 1) * s;
      pts.push({ x: px, y: level });
      level = y + Math.trunc(height - (height * (i + 1)) / n);
      pts.push({ x: px, y: level });
    }
    pts.push({ x: x + width, y: level });
    pts.push({ x: x + width, y: bottom });
    pts.push({ x: x + s, y: bottom });
    return pts;
  }

  /** Upper piece, translated by dx/dy with its top edge raised by c. */
  function upperPolygon(L, dx, dy, c) {
    const n = L.n;
    const s = L.s;
    const height = L.rectS.height;
    const ux = L.rectS.x + dx;
    const uy = L.rectS.y + dy;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const level = uy + Math.trunc(height - (height * i) / n);
      pts.push({ x: ux + i * s, y: level });
      pts.push({ x: ux + (i + 1) * s, y: level });
    }
    pts.push({ x: ux + s * n, y: uy - c });
    pts.push({ x: ux, y: uy - c });
    pts.push({ x: ux, y: uy + height });
    return pts;
  }

  /** Everything the page needs to draw and describe a position. */
  function geometry(state) {
    const L = layout(state.n, state.width, state.height);
    L.n = state.n;
    const c = cheat(state.n, L.s, state.dy);
    const upperLeft = { x: L.rectS.x + state.dx, y: L.rectS.y + state.dy };
    const finished =
      upperLeft.x === L.rectS.x + L.s &&
      upperLeft.y - c === L.rectS.y - L.s;
    return {
      n: state.n, s: L.s, rectS: L.rectS, rectE: L.rectE,
      dx: state.dx, dy: state.dy, upperLeft, cheater: c, finished,
      lower: lowerPolygon(L),
      upper: upperPolygon(L, state.dx, state.dy, c),
    };
  }

  /** "done" when the piece has been fitted; an illustration has no loss. */
  function result(state) {
    return geometry(state).finished ? "done" : null;
  }

  /** Shoelace area in applet pixels, handy when checking the claims. */
  function polygonArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum) / 2;
  }

  return {
    MIN_N, MAX_N, WIDTH, HEIGHT,
    clampN, cellSize, layout, cheat, clampDrag,
    start, move, dragTo, geometry, result,
    lowerPolygon, upperPolygon, polygonArea,
  };
})();

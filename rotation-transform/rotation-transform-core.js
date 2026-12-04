"use strict";

/*
 * Product of Rotations, from Alexander Bogomolny's applet RotationTransform.
 *
 * A seven-cornered shape is turned about a point P through alpha degrees and
 * then about a point Q through beta degrees. The one idea the code relies on:
 * the two turns together are one turn through alpha + beta about a point O,
 * unless alpha + beta is a whole number of full turns, when they are a slide
 * (or nothing at all). O lies on the line through P that is the line PQ turned
 * by -alpha/2, and on the line through Q that is the line QP turned by +beta/2.
 *
 * Coordinates are the applet's screen coordinates (y grows downwards), so a
 * positive angle turns clockwise as you look at it.
 *
 * Two things differ from the applet's "Show hint": it halves alpha with whole
 * number division (22 for 45), which puts O in the wrong place for every odd
 * alpha, and when alpha + beta is a multiple of 360 it adds one degree so that
 * its two parallel lines cross somewhere. Here the half angle is exact, and a
 * slide is reported as having no centre.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, RotationTransformCore. Positions are plain data and
 * the functions return new ones.
 */
const RotationTransformCore = (() => {
  /* The applet's canvas ("400 will do", "300 will do"). */
  const WIDTH = 400;
  const HEIGHT = 300;
  /* new SRotation(2w/3, h/3) and new SRotation(w/3, h/3), integer division. */
  const P = Object.freeze({ x: Math.floor((2 * WIDTH) / 3), y: Math.floor(HEIGHT / 3) });
  const Q = Object.freeze({ x: Math.floor(WIDTH / 3), y: Math.floor(HEIGHT / 3) });
  const ALPHA = 45;
  const BETA = 100;
  const CORNERS = 7;
  /* The applet's angles are unbounded; this only keeps the numbers readable. */
  const ANGLE_LIMIT = 100000;
  const MODES = ["drag", "angles"];
  const OPTIONS = ["showHint", "showRotations", "showIntermediate"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const tidy = (v) => Math.round(v * 100) / 100;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /** The remainder of a whole-number angle in 0..359. */
  const mod360 = (a) => ((a % 360) + 360) % 360;

  /** p turned about c through `deg` degrees (GeoSDoub.Rotate, direction +1). */
  function rotate(c, p, deg) {
    const t = (deg * Math.PI) / 180;
    const cos = Math.cos(t), sin = Math.sin(t);
    const dx = p.x - c.x, dy = p.y - c.y;
    return { x: c.x + cos * dx - sin * dy, y: c.y + sin * dx + cos * dy };
  }

  /** Where the lines a-b and c-d cross, or null when they are parallel. */
  function meet(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) <= 1e-9 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** The average of the corners (the applet's GetAverage). */
  function average(points) {
    let x = 0, y = 0;
    for (const p of points) { x += p.x; y += p.y; }
    return points.length ? { x: x / points.length, y: y / points.length } : { x: 0, y: 0 };
  }

  /** Seven corners at random in the applet's starting box (GetPoint). */
  function randomShape(random) {
    const rnd = random || Math.random;
    const left = Math.floor((3 * WIDTH) / 5), wide = Math.floor(WIDTH / 5);
    const top = Math.floor((2 * HEIGHT) / 3), high = Math.floor(HEIGHT / 4);
    const out = [];
    for (let i = 0; i < CORNERS; i++) {
      const x = tidy(left + rnd() * wide);
      const y = tidy(top + rnd() * high);
      out.push({ x, y });
    }
    return out;
  }

  /** The opening position: 45 and 100 degrees, "Drag cursor", nothing ticked. */
  function start(options) {
    const o = options || {};
    return {
      alpha: ALPHA,
      beta: BETA,
      p: copy(P),
      q: copy(Q),
      vertices: (o.vertices || randomShape(o.random)).map(copy),
      mode: "drag",
      showHint: false,
      showRotations: false,
      showIntermediate: false,
    };
  }

  const turnP = (state, v) => rotate(state.p, v, state.alpha);
  const turnQ = (state, v) => rotate(state.q, v, state.beta);
  /** P first, Q second. */
  const both = (state, v) => turnQ(state, turnP(state, v));

  /**
   * What the two turns make together:
   *   { type: "rotation", angle: 1..359, center }
   *   { type: "translation", angle: 0, shift: {x, y} }
   *   { type: "identity", angle: 0 }
   */
  function product(state) {
    const { p, q, alpha, beta } = state;
    const angle = mod360(alpha + beta);
    if (angle === 0) {
      const moved = both(state, p);
      const shift = { x: moved.x - p.x, y: moved.y - p.y };
      if (Math.hypot(shift.x, shift.y) < 1e-7) return { type: "identity", angle };
      return { type: "translation", angle, shift };
    }
    if (Math.hypot(p.x - q.x, p.y - q.y) < 1e-9) return { type: "rotation", angle, center: copy(p) };
    const center = meet(p, rotate(p, q, -alpha / 2), q, rotate(q, p, beta / 2));
    return { type: "rotation", angle, center };
  }

  /** Everything the page draws, computed from a position. */
  function compute(state) {
    const middle = state.vertices.map((v) => turnP(state, v));
    const image = middle.map((v) => turnQ(state, v));
    const centroid = average(state.vertices);
    const centroid1 = turnP(state, centroid);
    const centroid2 = turnQ(state, centroid1);
    return { middle, image, centroid, centroid1, centroid2, product: product(state) };
  }

  /**
   * The part of the plane to show: the applet's canvas, widened (keeping its
   * 4:3 shape, so the board never changes height) until all three shapes fit.
   */
  function view(state) {
    const { middle, image } = compute(state);
    const pad = 14;
    let x0 = -20, y0 = -15, x1 = WIDTH + 20, y1 = HEIGHT + 15;
    for (const v of state.vertices.concat(middle, image)) {
      x0 = Math.min(x0, v.x - pad);
      y0 = Math.min(y0, v.y - pad);
      x1 = Math.max(x1, v.x + pad);
      y1 = Math.max(y1, v.y + pad);
    }
    let width = x1 - x0, height = y1 - y0;
    if (width * 3 < height * 4) {
      const grow = (height * 4) / 3 - width;
      x0 -= grow / 2;
      width += grow;
    } else {
      const grow = (width * 3) / 4 - height;
      y0 -= grow / 2;
      height += grow;
    }
    return { x: x0, y: y0, width, height };
  }

  const inCanvas = (p) => ({ x: tidy(clamp(p.x, 0, WIDTH)), y: tidy(clamp(p.y, 0, HEIGHT)) });
  const finite = (v) => typeof v === "number" && Number.isFinite(v);

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = Object.assign({}, state, { vertices: state.vertices.map(copy) });
    switch (m.type) {
      case "mode":
        if (!MODES.includes(m.value)) return null;
        next.mode = m.value;
        return next;
      case "option":
        if (!OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
        next[m.key] = m.value;
        return next;
      case "angle": {
        /* Only under "Change angles"; any whole number of degrees. */
        if (state.mode !== "angles") return null;
        if (m.which !== "alpha" && m.which !== "beta") return null;
        if (!Number.isInteger(m.delta) || m.delta === 0) return null;
        const value = state[m.which] + m.delta;
        if (Math.abs(value) > ANGLE_LIMIT) return null;
        next[m.which] = value;
        return next;
      }
      case "vertex":
        /* Only under "Drag cursor". */
        if (state.mode !== "drag") return null;
        if (!Number.isInteger(m.index) || m.index < 0 || m.index >= state.vertices.length) return null;
        if (!m.point || !finite(m.point.x) || !finite(m.point.y)) return null;
        next.vertices[m.index] = inCanvas(m.point);
        return next;
      case "shape": {
        /* The whole shape slides; it stops at the edge of the canvas. */
        if (state.mode !== "drag" || !finite(m.dx) || !finite(m.dy)) return null;
        const xs = state.vertices.map((v) => v.x), ys = state.vertices.map((v) => v.y);
        const dx = clamp(m.dx, Math.min(0, -Math.min(...xs)), Math.max(0, WIDTH - Math.max(...xs)));
        const dy = clamp(m.dy, Math.min(0, -Math.min(...ys)), Math.max(0, HEIGHT - Math.max(...ys)));
        next.vertices = state.vertices.map((v) => ({ x: tidy(v.x + dx), y: tidy(v.y + dy) }));
        return next;
      }
      case "reset":
        return start({ random: m.random, vertices: m.vertices });
      default:
        return null;
    }
  }

  /** There is nothing to win or lose. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, P, Q, ALPHA, BETA, CORNERS, ANGLE_LIMIT, MODES, OPTIONS,
    mod360, rotate, meet, average, randomShape, start, product, compute, view, move, result,
    turnP, turnQ, both,
  };
})();

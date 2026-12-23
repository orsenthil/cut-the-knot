"use strict";

/*
 * Serendipitous Beauty, from Alexander Bogomolny's applet SerendipitousBeauty
 * (with his PGeometry, PRenderer and PRenderCanvas classes).
 *
 * He meant to program a Moebius strip and left out one plus sign. The strip
 * puts the point v across the band at (R + v sin phi) (cos t, sin t) with
 * height v cos phi; the applet puts it at R v sin phi (cos t, sin t), where
 * R = 1 and phi = H t / 2. So every cross segment of the band passes through
 * the centre: the point is v u(t) for a unit vector u(t) that runs along a
 * spherical curve (a Clelia curve), and the surface is a cone over it. Each
 * patch between two neighbouring segments is a pair of triangles tip to tip.
 *
 * This file is the logic and nothing else: no document, no window and no
 * storage. It defines one global, SerendipitousBeautyCore. A position is
 * plain data, and every function returns a new value.
 *
 * Rotation follows the applet: the velocity is three angles applied once
 * every 40 ms. The applet turns its points a little on every frame; here the
 * turns are multiplied into one 3 by 3 matrix instead, which gives the same
 * picture.
 */
const SerendipitousBeautyCore = (() => {
  /* The applet's own fields, spinner ranges and renderer constants. */
  const LIMITS = Object.freeze({
    R: 1, L: 0.5,
    H_MIN: 0, H_MAX: 10, H_DEFAULT: 1,
    N_MIN: 5, N_MAX: 200, N_STEP: 5, N_DEFAULT: 25,
    EYE: 3,
    TICK_MS: 40,
    SPIN: 0.01,
    DRAG: 0.008,
    ZOOM: 0.3, ZOOM_MIN: 0.05, ZOOM_MAX: 1,
  });
  const LIGHT = Object.freeze([-0.2, -0.2, 0.4].map((c) => c / Math.hypot(0.2, 0.2, 0.4)));
  const IDENTITY = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1]);

  const f = Math.fround;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A whole number inside the spinner's range, or null (the box rejects it). */
  function readInt(value, lo, hi) {
    if (value === "" || value === null || typeof value === "boolean") return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
  }

  /** The position the applet opens with: it is already turning. */
  function start(options) {
    const o = options || {};
    const H = readInt(o.halfTurns, LIMITS.H_MIN, LIMITS.H_MAX);
    const N = readInt(o.grid, LIMITS.N_MIN, LIMITS.N_MAX);
    return {
      halfTurns: H === null ? LIMITS.H_DEFAULT : H,
      grid: N === null ? LIMITS.N_DEFAULT : N,
      mode: o.mode === "solid" ? "solid" : "frame",
      generators: !!o.generators,
      transparent: !!o.transparent,
      velocity: o.still ? [0, 0, 0] : [LIMITS.SPIN, LIMITS.SPIN, LIMITS.SPIN],
      orientation: IDENTITY.slice(),
      zoom: LIMITS.ZOOM,
    };
  }

  const copy = (s) => Object.assign({}, s, {
    velocity: s.velocity.slice(),
    orientation: s.orientation.slice(),
  });

  /**
   * One control. A new number rebuilds the surface as the applet does: it
   * stands still, in its first orientation, at the first size. The drawing
   * style changes nothing else; "Generators" and "Transparent color" keep
   * their ticks while "Frame only" is chosen, but only count in "Solid".
   * Returns the same object when nothing changes.
   */
  function setOption(state, key, value) {
    if (key === "halfTurns" || key === "grid") {
      const n = key === "halfTurns"
        ? readInt(value, LIMITS.H_MIN, LIMITS.H_MAX)
        : readInt(value, LIMITS.N_MIN, LIMITS.N_MAX);
      if (n === null || n === state[key]) return state;
      const next = copy(state);
      next[key] = n;
      next.velocity = [0, 0, 0];
      next.orientation = IDENTITY.slice();
      next.zoom = LIMITS.ZOOM;
      return next;
    }
    if (key === "mode") {
      const mode = value === "solid" ? "solid" : "frame";
      return mode === state.mode ? state : Object.assign(copy(state), { mode });
    }
    if (key === "generators" || key === "transparent") {
      if (state.mode !== "solid" || state[key] === !!value) return state;
      return Object.assign(copy(state), { [key]: !!value });
    }
    return state;
  }

  /* --------------------------------------------------------------- motion */

  /** Pressing the mouse button on the picture: the surface stops. */
  function press(state) {
    return Object.assign(copy(state), { velocity: [0, 0, 0] });
  }

  /** The pointer moved by (dx, dy) pixels with the button held. */
  function drag(state, dx, dy) {
    const v = state.velocity.slice();
    v[1] = f(f(f(dx) * f(LIMITS.DRAG)) + f(f(v[0]) / 10));
    v[0] = f(f(f(dy) * f(LIMITS.DRAG)) + f(f(v[1]) / 10));
    return Object.assign(copy(state), { velocity: v });
  }

  /** A press followed by one small drag: how the keyboard gives a push. */
  function push(state, dx, dy) {
    return drag(press(state), dx, dy);
  }

  /** The opening motion again (the page's own Spin button). */
  function spin(state) {
    return Object.assign(copy(state), { velocity: [LIMITS.SPIN, LIMITS.SPIN, LIMITS.SPIN] });
  }

  const moving = (state) => state.velocity.some((v) => v !== 0);

  /** Alt-drag by dy pixels downward: dragging up makes the surface bigger. */
  function zoomBy(state, amount) {
    const zoom = clamp(state.zoom + amount, LIMITS.ZOOM_MIN, LIMITS.ZOOM_MAX);
    return Object.assign(copy(state), { zoom });
  }
  const zoomDrag = (state, dy) => zoomBy(state, -dy / 100);

  function multiply(a, b) {
    const out = new Array(9);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        out[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
      }
    }
    return out;
  }

  /** PGeometry.rot's matrix Rx(a) Ry(b) Rz(c); points are rows: p' = p M. */
  function rotationMatrix(angles) {
    const [a, b, c] = angles;
    const rx = [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
    const ry = [Math.cos(b), 0, -Math.sin(b), 0, 1, 0, Math.sin(b), 0, Math.cos(b)];
    const rz = [Math.cos(c), -Math.sin(c), 0, Math.sin(c), Math.cos(c), 0, 0, 0, 1];
    return multiply(multiply(rx, ry), rz);
  }

  /** Keeps the rows at right angles and of length one over many frames. */
  function tidy(m) {
    const unit = (v) => { const d = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / d); };
    const a = unit(m.slice(0, 3));
    const raw = m.slice(3, 6);
    const along = raw[0] * a[0] + raw[1] * a[1] + raw[2] * a[2];
    const b = unit(raw.map((x, i) => x - along * a[i]));
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return a.concat(b, c);
  }

  /** One frame of the applet's animation thread. */
  function tick(state) {
    if (!moving(state)) return state;
    const orientation = tidy(multiply(state.orientation, rotationMatrix(state.velocity)));
    return Object.assign(copy(state), { orientation });
  }

  const turnPoint = (p, m) => [
    p[0] * m[0] + p[1] * m[3] + p[2] * m[6],
    p[0] * m[1] + p[1] * m[4] + p[2] * m[7],
    p[0] * m[2] + p[1] * m[5] + p[2] * m[8],
  ];

  /* ------------------------------------------------------------- geometry */

  /** The unit vector along the segment at angle t. */
  function direction(H, t) {
    const phi = H * t / 2;
    return [Math.cos(t) * Math.sin(phi), Math.sin(t) * Math.sin(phi), Math.cos(phi)];
  }

  /**
   * SerendipitousBeauty.GetGeoData: points[2i] and points[2i+1] are the two
   * ends of segment i, one more point is the centre, and there is one patch
   * of four corners between each segment and the next. An odd H swaps the
   * ends at the seam, as on a Moebius strip.
   */
  function geometry(H, N) {
    const dTheta = f(f(6.2831855) / N);
    const dPhi = f(f(f(3.1415927) * H) / N);
    const half = f(-LIMITS.L / 2);
    const points = [];
    for (let i = 0; i < N; i++) {
      const theta = f(dTheta * i);
      const phi = f(dPhi * i);
      for (let j = 0; j <= 1; j++) {
        const v = f(half + f(LIMITS.L * j));
        const w = f(Math.sin(phi) * v);
        points.push([
          f(Math.cos(theta) * w),
          f(Math.sin(theta) * w),
          f(v * Math.cos(phi)),
        ]);
      }
    }
    points.push([0, 0, 0]);

    const faces = [];
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      const swap = i === N - 1 && H % 2 === 1;
      faces.push([2 * i, 2 * i + 1, 2 * next + (swap ? 0 : 1), 2 * next + (swap ? 1 : 0)]);
    }

    /* PGeometry.makeNormals ends up using the first three corners. Its
     * "point outward" test multiplies by the sum of the four corners, which
     * is exactly zero here, so no patch is ever flipped. */
    const normals = faces.map((face) => {
      const p0 = points[face[0]], p1 = points[face[1]], p2 = points[face[2]];
      const a = [0, 1, 2].map((k) => f(p1[k] - p0[k]));
      const b = [0, 1, 2].map((k) => f(p2[k] - p1[k]));
      const n = [
        f(f(a[1] * b[2]) - f(a[2] * b[1])),
        f(f(a[2] * b[0]) - f(a[0] * b[2])),
        f(f(a[0] * b[1]) - f(a[1] * b[0])),
      ];
      const length = f(Math.sqrt(f(f(f(n[0] * n[0]) + f(n[1] * n[1])) + f(n[2] * n[2]))));
      return n.map((x) => f(x / length));
    });
    return { points, faces, normals };
  }

  /** True when every sampled segment lies on one line, so no surface is left. */
  const isFlat = (H, N) => H % N === 0;

  /* ----------------------------------------------------------- paint order */

  function partition(keys, order, lo, hi) {
    const pivot = keys[lo];
    let j = hi + 1;
    let i = lo - 1;
    for (;;) {
      do j--; while (keys[j] > pivot);
      do i++; while (keys[i] < pivot);
      if (i >= j) return j;
      [order[i], order[j]] = [order[j], order[i]];
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
  }

  function quicksort(keys, order, lo, hi) {
    if (lo >= hi) return;
    const mid = partition(keys, order, lo, hi);
    quicksort(keys, order, lo, mid);
    quicksort(keys, order, mid + 1, hi);
  }

  /**
   * The applet sorts patches by the average depth of their corners. Here that
   * average is exactly 0 for every patch, so its quicksort only shuffles
   * them, and shuffles again on every frame. This is the order of its first
   * frame; the page keeps it, so that the patches do not flicker.
   */
  function paintOrder(N) {
    const order = Array.from({ length: N }, (_, i) => i);
    for (let pass = 0; pass < 2; pass++) quicksort(new Array(N).fill(0), order, 0, N - 1);
    return order;
  }

  /* --------------------------------------------------------------- picture */

  /**
   * What PRenderer.drawPolygon draws, in painting order: first the patches
   * seen from the back (last to first), then those seen from the front.
   * Corner coordinates are fractions of the applet's size, x right and y
   * down from the centre; `light` is the 0..1 brightness of the applet's
   * colour. A flat surface has no patches, only `line`, its two ends.
   * Pass `geo` to avoid rebuilding the same surface on every frame.
   */
  function view(state, geo) {
    const g = geo || geometry(state.halfTurns, state.grid);
    const screen = (p) => {
      const q = turnPoint(p, state.orientation);
      const k = LIMITS.EYE / (LIMITS.EYE - q[2]);
      return [q[0] * k * state.zoom, q[1] * k * state.zoom];
    };
    if (isFlat(state.halfTurns, state.grid)) {
      const h = LIMITS.L / 2;
      return { patches: [], line: [screen([0, 0, -h]), screen([0, 0, h])] };
    }
    const corners = g.points.map(screen);
    const order = paintOrder(g.faces.length);
    const back = [], front = [];
    for (const index of order) {
      const face = g.faces[index];
      const a = corners[face[0]], b = corners[face[1]], c = corners[face[2]];
      const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (turn === 0 || Number.isNaN(turn)) continue;
      const n = turnPoint(g.normals[index], state.orientation);
      const lit = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      const patch = { index, corners: face.map((k) => corners[k]) };
      if (turn < 0) {
        patch.side = "back";
        patch.light = clamp(-lit, 0, 1);
        back.unshift(patch);
      } else {
        patch.side = "front";
        patch.light = clamp(lit, 0.15, 1);
        front.push(patch);
      }
    }
    return { patches: back.concat(front), line: null };
  }

  /* ---------------------------------------------------------------- words */

  function describe(state) {
    const style = state.mode === "frame" ? "frame only"
      : "solid" + (state.generators ? " with generators" : "") +
        (state.transparent ? ", transparent colour" : "");
    const head = `Complexity ${state.halfTurns}, ${state.grid} grid lines, ${style}. ` +
      (moving(state) ? "Turning." : "Standing still.");
    if (state.halfTurns === 0) {
      return head + " At complexity 0 every segment lies on the same line, so there is no surface." +
        " Push it to see the line.";
    }
    if (isFlat(state.halfTurns, state.grid)) {
      return head + " With so few grid lines every segment drawn lands on the same line. Add grid lines.";
    }
    return head;
  }

  /** The position, rounded, for the player's record and the tutor. */
  function snapshot(state) {
    const round = (x) => Math.round(x * 1e5) / 1e5;
    return Object.assign({}, state, {
      velocity: state.velocity.map(round),
      orientation: state.orientation.map(round),
      zoom: round(state.zoom),
    });
  }

  /** An illustration can be explored but never won or lost. */
  const result = () => null;

  return {
    LIMITS, LIGHT, start, setOption, press, drag, push, spin, moving, zoomBy, zoomDrag,
    rotationMatrix, tick, direction, geometry, isFlat, paintOrder, view, describe,
    snapshot, result,
  };
})();

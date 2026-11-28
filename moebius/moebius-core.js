"use strict";

/*
 * Moebius, from Alexander Bogomolny's applet ViewP (Moebius.zip).
 *
 * The applet glues the two ends of a paper strip after H half turns. Its own
 * GetGeoData builds rectangular patches on a circle: with theta = 2*pi*i/N,
 * phi = pi*H*i/N and v running across the strip, the point is
 *   ((R + v*sin(phi))*cos(theta), (R + v*sin(phi))*sin(theta), v*cos(phi)).
 * At the seam an odd H reverses v, which is exactly the Moebius
 * identification: the centre line must run twice round before it comes back
 * to the same side, and the band has one boundary curve, not two.
 *
 * This file is the logic and nothing else: no document, no window and no
 * storage. It defines one global, MoebiusCore, so the page loads it with a
 * plain <script> and porting/check-moebius.mjs loads it in Node. All positions
 * are plain data, so they can be saved and handed to the tutor as they are.
 */
const MoebiusCore = (() => {
  /* The applet's own constants and spinner/scrollbar ranges. */
  const LIMITS = Object.freeze({
    R: 1,
    H_MIN: 0, H_MAX: 10,
    N_MIN: 5, N_MAX: 200, N_STEP: 5,
    M_MIN: 1, M_MAX: 10,
    L_MIN: 0.1, L_MAX: 3,
  });

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const f = Math.fround;
  const fadd = (a, b) => f(a + b);
  const fmul = (a, b) => f(a * b);
  const fdiv = (a, b) => f(a / b);
  const roundTo = (v, step, base) => base + Math.round((v - base) / step) * step;

  function snapInt(v, lo, hi, step, base) {
    const n = Number(v);
    if (!Number.isFinite(n)) return base;
    return clamp(Math.round(roundTo(n, step, base)), lo, hi);
  }

  function snapLength(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0.5;
    return clamp(Math.round(clamp(n, LIMITS.L_MIN, LIMITS.L_MAX) * 100) / 100,
      LIMITS.L_MIN, LIMITS.L_MAX);
  }

  /** The position a new illustration starts from (the applet's fields). */
  function start(options) {
    const o = options || {};
    const mode = o.mode === "solid" ? "solid" : "frame";
    return {
      halfTurns: snapInt(o.halfTurns === undefined ? 1 : o.halfTurns, LIMITS.H_MIN, LIMITS.H_MAX, 1, 0),
      N: snapInt(o.N === undefined ? 25 : o.N, LIMITS.N_MIN, LIMITS.N_MAX, LIMITS.N_STEP, LIMITS.N_MIN),
      M: snapInt(o.M === undefined ? 1 : o.M, LIMITS.M_MIN, LIMITS.M_MAX, 1, LIMITS.M_MIN),
      length: snapLength(o.length === undefined ? 0.5 : o.length),
      mode,
      // The applet's "Generators" and "Transparent color" boxes are disabled
      // unless Solid is selected; itemStateChanged enforces the same thing.
      generators: mode === "solid" && !!o.generators,
      transparent: mode === "solid" && !!o.transparent,
      hidden: [],
      yaw: Number.isFinite(o.yaw) ? o.yaw : 0,
      pitch: Number.isFinite(o.pitch) ? o.pitch : 0,
      zoom: Number.isFinite(o.zoom) ? clamp(o.zoom, 0.4, 3) : 1,
      spin: !!o.spin,
    };
  }

  /**
   * A change to a control, clamped exactly as the applet's spinners are.
   * Changing the shape rebuilds the patches, which clears erased patches.
   */
  function setOption(state, key, value) {
    const next = Object.assign({}, state, { hidden: state.hidden.slice() });
    switch (key) {
      case "halfTurns":
        next.halfTurns = snapInt(value, LIMITS.H_MIN, LIMITS.H_MAX, 1, 0);
        next.hidden = [];
        break;
      case "N":
        next.N = snapInt(value, LIMITS.N_MIN, LIMITS.N_MAX, LIMITS.N_STEP, LIMITS.N_MIN);
        next.hidden = [];
        break;
      case "M":
        next.M = snapInt(value, LIMITS.M_MIN, LIMITS.M_MAX, 1, LIMITS.M_MIN);
        next.hidden = [];
        break;
      case "length":
        next.length = snapLength(value);
        next.hidden = [];
        break;
      case "mode":
        next.mode = value === "solid" ? "solid" : "frame";
        if (next.mode === "frame") {
          next.generators = false;
          next.transparent = false;
        }
        break;
      case "generators":
        next.generators = next.mode === "solid" && !!value;
        break;
      case "transparent":
        next.transparent = next.mode === "solid" && !!value;
        break;
      case "yaw":
        next.yaw = Number.isFinite(value) ? value : state.yaw;
        break;
      case "pitch":
        next.pitch = Number.isFinite(value) ? clamp(value, -1.4, 1.4) : state.pitch;
        break;
      case "zoom":
        next.zoom = Number.isFinite(value) ? clamp(value, 0.4, 3) : state.zoom;
        break;
      case "spin":
        next.spin = !!value;
        break;
      default:
        return state;
    }
    return next;
  }

  /** Right-clicking a patch toggles it; the same key brings it back. */
  function toggleFace(state, i, j) {
    if (i < 0 || i >= state.N || j < 0 || j >= state.M) return state;
    const key = i * state.M + j;
    const at = state.hidden.indexOf(key);
    const hidden = state.hidden.slice();
    if (at < 0) hidden.push(key);
    else hidden.splice(at, 1);
    return Object.assign({}, state, { hidden });
  }

  /** The page's two sample pictures: M = 3 with the middle layer removed. */
  function setMiddleLayer(state, on) {
    const middle = Math.floor((state.M - 1) / 2);
    const hidden = on ? Array.from({ length: state.N }, (_, i) => i * state.M + middle) : [];
    return Object.assign({}, state, { hidden });
  }

  function isHidden(state, i, j) {
    return state.hidden.indexOf(i * state.M + j) >= 0;
  }

  /* ------------------------- the applet's GetGeoData(int), in DOM-free form */

  /**
   * Returns { points, faces, normals } exactly as ViewP.GetGeoData builds
   * them: points[i*(M+1)+j], one extra point [0,0,0] at the end, N*M quads,
   * and an outward normal for each quad.
   */
  function geometry(state) {
    const H = state.halfTurns, N = state.N, M = state.M, L = state.length, R = LIMITS.R;
    const across = M + 1;
    const count = N * across + 1;
    const points = new Array(count);
    for (let k = 0; k < count; k++) points[k] = [0, 0, 0];

    // The bytecode forms these three floats first, then uses double trig.
    const dTheta = fdiv(6.2831855, N);
    const dPhi = fdiv(fmul(3.1415927, H), N);
    const width = fdiv(L, M);
    const half = fdiv(f(-L), 2);

    for (let i = 0; i < N; i++) {
      const theta = fmul(dTheta, i);
      const phi = fmul(dPhi, i);
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      // R * cos/sin(theta), rounded to float before the double multiply.
      const radialX = fmul(R, cosTheta);
      const radialY = fmul(R, sinTheta);
      for (let j = 0; j <= M; j++) {
        const v = fadd(half, fmul(width, j));
        const u = f(sinPhi * v);
        const radius = fadd(fdiv(R, 1), u);
        const p = points[i * across + j];
        p[0] = f(radialX * radius);
        p[1] = f(radialY * radius);
        p[2] = f(fmul(v, R) * cosPhi);
      }
    }

    const flipSeam = H % 2 === 1;
    const faces = new Array(N * M);
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      for (let j = 0; j < M; j++) {
        const a = i * across + j;
        const b = a + 1;
        const c = flipSeam ? next * across + (M - j - 1) : next * across + j + 1;
        const d = flipSeam ? next * across + (M - j) : next * across + j;
        faces[i * M + j] = [a, b, c, d];
      }
    }

    /* PGeometry.makeNormals: outward cross product, reversing the quad when
     * the raw normal points into the strip. */
    const normals = new Array(faces.length);
    for (let k = 0; k < faces.length; k++) {
      const face = faces[k];
      const p0 = points[face[0]], p1 = points[face[1]], p2 = points[face[2]], p3 = points[face[3]];
      const sum = [
        fadd(fadd(fadd(p0[0], p1[0]), p2[0]), p3[0]),
        fadd(fadd(fadd(p0[1], p1[1]), p2[1]), p3[1]),
        fadd(fadd(fadd(p0[2], p1[2]), p2[2]), p3[2]),
      ];
      const a = [f(p1[0] - p0[0]), f(p1[1] - p0[1]), f(p1[2] - p0[2])];
      const b = [f(p2[0] - p1[0]), f(p2[1] - p1[1]), f(p2[2] - p1[2])];
      let n = [
        f(fmul(a[1], b[2]) - fmul(a[2], b[1])),
        f(fmul(a[2], b[0]) - fmul(a[0], b[2])),
        f(fmul(a[0], b[1]) - fmul(a[1], b[0])),
      ];
      const dot = fadd(fadd(fmul(sum[0], n[0]), fmul(sum[1], n[1])), fmul(sum[2], n[2]));
      if (dot < 0) {
        n = [f(-n[0]), f(-n[1]), f(-n[2])];
        faces[k] = face.slice().reverse();
      }
      normals[k] = n;
    }
    return { points, faces, normals };
  }

  /* ------------------------------ the page's topological claims, as data */

  /** The seam sends cross-strip index j to this index on the next row. */
  function seamIndex(state, j) {
    return state.halfTurns % 2 === 1 ? state.M - j : j;
  }

  /** One boundary curve for an odd number of half turns, two for an even one. */
  function boundaryComponents(state) {
    const H = state.halfTurns, N = Math.max(2, state.N), M = state.M;
    const flip = H % 2 === 1;
    const seen = new Set();
    let components = 0;
    for (let side = 0; side <= 1; side++) {
      for (let row = 0; row < N; row++) {
        const key = row * 2 + side;
        if (seen.has(key)) continue;
        components++;
        let r = row, s = side;
        do {
          seen.add(r * 2 + s);
          r = (r + 1) % N;
          if (r === 0 && flip) s = 1 - s;
        } while (r !== row || s !== side);
      }
    }
    return components;
  }

  /** Following the centre: one lap for even H, two for odd H. */
  function centerLine(state) {
    const sameSide = state.halfTurns % 2 === 0;
    return { laps: sameSide ? 1 : 2, sideAfterLap: sameSide ? "same" : "other", oneSided: !sameSide };
  }

  /** Cutting along that centre line: one long band or two separate bands. */
  function cutCenter(state) {
    const line = centerLine(state);
    return {
      components: line.laps,
      halfTurnsPerBand: line.laps * state.halfTurns,
    };
  }

  /** The edge of an odd-twist band winds twice round as it goes H half turns. */
  function edgeKnot(state) {
    const odd = state.halfTurns % 2 === 1;
    const laps = odd ? 2 : 1;
    return {
      laps,
      halfTurns: state.halfTurns,
      trefoil: state.halfTurns === 3,
      torusKnot: odd && state.halfTurns > 1,
    };
  }

  /** Samples of the centre line, for the coloured trace in the drawing. */
  function centerTrace(state, samples) {
    const laps = centerLine(state).laps;
    const steps = samples || 160;
    const out = [];
    for (let k = 0; k <= steps; k++) {
      const theta = (2 * Math.PI * laps * k) / steps;
      out.push({ x: LIMITS.R * Math.cos(theta), y: LIMITS.R * Math.sin(theta), z: 0, lap: k <= steps / laps ? 0 : 1 });
    }
    return out;
  }

  /** A sentence for the status line; an illustration has no win or loss. */
  function describe(state) {
    const line = centerLine(state);
    const bits = [
      `${state.halfTurns} half turn${state.halfTurns === 1 ? "" : "s"}`,
      `${state.N} patches along, ${state.M} across`,
      state.mode === "solid" ? "solid" : "frame only",
    ];
    if (state.hidden.length) bits.push(`${state.hidden.length} patch${state.hidden.length === 1 ? "" : "es"} hidden`);
    bits.push(line.oneSided ? "one side: the centre line needs two laps" : "two sides: the centre line closes in one lap");
    return bits.join(" · ");
  }

  /** An illustration can be explored but never won or lost. */
  function result(state) {
    return null;
  }

  return {
    LIMITS, start, setOption, toggleFace, setMiddleLayer, isHidden,
    geometry, seamIndex, boundaryComponents, centerLine, cutCenter,
    edgeKnot, centerTrace, describe, result,
  };
})();

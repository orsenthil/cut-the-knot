"use strict";

/*
 * NCircle Parts, from Alexander Bogomolny's applet NCircleParts.
 *
 * The cut-the-knot page "Divide a Circle into N Parts of Equal Area"
 * (verified to embed CODE="NCircleParts" on
 * /Curriculum/Geometry/NCircleParts.shtml) draws a circle cut into N pieces of
 * equal area by curves made of two semicircles each whose centres lie on the
 * diameter. Unlike NCircleRack (the wine-rack stacking applet), nothing is
 * draggable here: the applet has just one integer spinner, N, with range 2..100
 * and opening value 4.
 *
 * The key idea, straight from NCirclePartsCanvas.Draw() and init():
 *
 *   D = min(width, height) - 40;  A = ((width - D)/2, height/2); B = A + (D, 0)
 *   r[i] = round(D * (N - i) / N / 2)   for i = 0..N      (Java Math.round)
 *
 * At step i the applet fills the lower semicircle of radius r[i] based at A
 * and the upper semicircle of the same radius based at A + 2*r[N-i], each with
 * a grey GetShade(i) = 31 + (192*i)/N. In the final picture the visible bands
 * are bounded by the "S curves" S_j (j = 0..N): S_0 is the lower big semicircle,
 * S_N the upper one, and for 1 <= j <= N-1 the curve S_j is the lower semicircle
 * of radius r[j] followed by the upper semicircle of radius r[N-j]. The two
 * halves meet exactly at A + 2*r[j]. Every interior curve has length pi*R
 * (the big semicircle), and each band has area pi*R^2/N and perimeter 2*pi*R.
 * The logic test checks these claims against a second, literal transcription
 * of the bytecode and by integrating every band numerically.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, NCirclePartsCore. The position is plain data.
 */
const NCirclePartsCore = (() => {
  // NCirclePartsPanel: SetSpin(spin, edit, 2, 100, 4), delta 1, integer only.
  const MIN_N = 2, MAX_N = 100, DEFAULT_N = 4, DELTA_N = 1;

  // NCirclePartsCanvas.init(): margin 20, D = min(w,h) - 2*20.
  const WIDTH = 400, HEIGHT = 300, MARGIN = 20;
  const D = Math.min(WIDTH, HEIGHT) - 2 * MARGIN; // 260
  const A = { x: (WIDTH - D) / 2, y: HEIGHT / 2 }; // (70, 150)
  const B = { x: A.x + D, y: A.y };               // (330, 150)
  const R = D / 2;                                 // 130

  /** Java Math.round(double): floor(x + 0.5). All arguments here are positive. */
  const javaRound = (x) => Math.floor(x + 0.5);

  /** The applet's PVNumeric clamps to [2, 100] and keeps whole numbers. */
  function clampN(value) {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n)) return DEFAULT_N;
    return Math.min(MAX_N, Math.max(MIN_N, n));
  }

  /** The int[] radii of Draw(): r[i] = round(D*(N-i)/N/2), i = 0..N. */
  function radii(n) {
    const N = clampN(n);
    const r = new Array(N + 1);
    for (let i = 0; i <= N; i++) {
      r[i] = javaRound(((B.x - A.x) * (N - i)) / N / 2);
    }
    return r;
  }

  /** GetShade(i): the same grey in all three channels, 31 + 192*i/N. */
  function getShade(i, n) {
    const N = clampN(n);
    return 31 + Math.trunc((192 * i) / N);
  }

  /** The opening picture. Options may set N, the highlighted band and centres. */
  function start(options) {
    const o = options || {};
    return {
      n: clampN(o.n === undefined ? DEFAULT_N : o.n),
      probeBand: 0,
      showCentres: o.showCentres === true,
      moves: 0,
      explored: false,
    };
  }

  /** The moves a player can make: the spinner's steps and the two drawing aids. */
  function legalMoves(state) {
    const s = state || start();
    return [
      { type: "n", value: Math.max(MIN_N, s.n - 1) },
      { type: "n", value: Math.min(MAX_N, s.n + 1) },
      { type: "n", value: MIN_N }, { type: "n", value: MAX_N },
      { type: "n", value: DEFAULT_N },
      { type: "probe", band: 0 }, { type: "probe", band: Math.max(0, s.n - 1) },
      { type: "centres", value: !s.showCentres },
      { type: "reset" },
    ];
  }

  /** Which band of the current picture contains a board point on the diameter. */
  function bandAt(g, q) {
    const x = Number(q && q.x);
    if (!Number.isFinite(x)) return 0;
    let best = 0, bestDist = Infinity;
    for (let j = 0; j < g.bands.length; j++) {
      const b = g.bands[j];
      const d = x < b.left ? b.left - x : (x > b.right ? x - b.right : 0);
      if (d < bestDist) { bestDist = d; best = j; }
    }
    return best;
  }

  /** The middle of a band's slice of the diameter, where its probe sits. */
  function probePoint(g, band) {
    const b = g.bands[Math.max(0, Math.min(g.n - 1, band | 0))];
    return { x: (b.left + b.right) / 2, y: A.y };
  }

  /** The position after a move, or null when the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "n") {
      if (m.value === undefined || m.value === null) return null;
      next = { ...state, n: clampN(m.value) };
      // Keep the highlighted band inside the new picture.
      next.probeBand = Math.min(next.probeBand, next.n - 1);
    } else if (m.type === "probe") {
      const g = geometry(state);
      const band = m.band === undefined ? bandAt(g, m) : Math.floor(Number(m.band));
      if (!Number.isFinite(band)) return null;
      next = { ...state, probeBand: Math.max(0, Math.min(g.n - 1, band)) };
    } else if (m.type === "centres") {
      if (typeof m.value !== "boolean") return null;
      next = { ...state, showCentres: m.value };
    } else if (m.type === "reset") {
      next = start();
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A demo: no win or loss; "done" once the player has changed the picture. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * The whole drawing, matching init() and Draw(). `arcs[i]` holds the two
   * semicircles the applet paints in step i (with their Java bounding boxes).
   * `curves[j]` and `bands[j]` are the shape the finished picture shows.
   */
  function geometry(state) {
    const n = clampN(state && state.n);
    const r = radii(n);
    const arcs = [];
    for (let i = 0; i < n; i++) {
      const ri = r[i];
      const ux = A.x + 2 * r[n - i];
      arcs.push({
        i,
        r: ri,
        lower: { c: { x: A.x + ri, y: A.y }, r: ri, x0: A.x, x1: A.x + 2 * ri },
        upper: { c: { x: ux + ri, y: A.y }, r: ri, x0: ux, x1: ux + 2 * ri },
        lowerBox: [A.x, A.y - ri, 2 * ri, 2 * ri],
        upperBox: [ux, A.y - ri, 2 * ri, 2 * ri],
        lowerShade: getShade(i, n),
        upperShade: getShade(n - i - 1, n),
      });
    }

    // S_0 = bottom half, S_N = top half; S_j = lower arc j + upper arc N-j.
    const curves = [];
    for (let j = 0; j <= n; j++) {
      if (j === 0) {
        curves.push({ j, parts: [{ c: { x: A.x + R, y: A.y }, r: R, half: 0 }] });
      } else if (j === n) {
        curves.push({ j, parts: [{ c: { x: A.x + R, y: A.y }, r: R, half: 1 }] });
      } else {
        curves.push({
          j,
          parts: [
            { c: { x: A.x + r[j], y: A.y }, r: r[j], half: 0 },
            { c: { x: A.x + 2 * r[j] + r[n - j], y: A.y }, r: r[n - j], half: 1 },
          ],
        });
      }
    }

    const bands = [];
    for (let j = 0; j < n; j++) {
      bands.push({
        j,
        shade: getShade(j, n),
        below: j, above: j + 1,
        // Band j (colour shade(j)) sits over [P_{j+1}, P_j]: its right edge is
        // the join of S_j and its left edge the join of S_{j+1}.
        left: A.x + 2 * r[j + 1],
        right: A.x + 2 * r[j],
        // The page's claims, as exact values for the ideal (unrounded) picture.
        idealArea: (Math.PI * R * R) / n,
        idealCurveLength: Math.PI * R,
        idealPerimeter: 2 * Math.PI * R,
      });
    }
    return { n, A: { ...A }, B: { ...B }, D, R, r, arcs, curves, bands };
  }

  /** Length of S_j: pi times the sum of the radii of its two semicircles. */
  function curveLength(g, j) {
    if (j === 0 || j === g.n) return Math.PI * g.R;
    return Math.PI * (g.r[j] + g.r[g.n - j]);
  }

  /** Signed area of the region between S_j and the diameter (below negative). */
  function signedArea(g, j) {
    if (j === 0) return -(Math.PI * g.r[0] * g.r[0]) / 2;
    if (j === g.n) return (Math.PI * g.r[0] * g.r[0]) / 2;
    return (Math.PI * (g.r[g.n - j] * g.r[g.n - j] - g.r[j] * g.r[j])) / 2;
  }

  /** Area of band j = signed area above it minus signed area below it. */
  function bandArea(g, j) {
    return signedArea(g, j + 1) - signedArea(g, j);
  }

  return {
    MIN_N, MAX_N, DEFAULT_N, DELTA_N, WIDTH, HEIGHT, MARGIN, D, R, A, B,
    javaRound, clampN, radii, getShade, start, legalMoves, move, result,
    geometry, curveLength, signedArea, bandArea, bandAt, probePoint,
  };
})();

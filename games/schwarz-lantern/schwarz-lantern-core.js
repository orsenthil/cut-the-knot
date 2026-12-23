"use strict";

/*
 * Schwarz Lantern, from Alexander Bogomolny's applet SchwarzLantern.
 *
 * A cylinder is cut into M rings. N points are marked on every rim, each rim
 * turned by half a step (pi / N) from the one below, and zig-zag lines join
 * them into 2MN congruent isosceles triangles. The corners lie on the
 * cylinder and the surface closes in on it as N grows, but the triangles lean
 * away from the cylinder's wall by an angle that depends on M / N^2, so the
 * total area need not approach the cylinder's.
 *
 * The mesh is the applet's GetGeoData; the turning, the perspective view, the
 * zoom and the removing of triangles follow the applet's helper classes
 * PGeometry, PRenderer and PRenderCanvas.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SchwarzLanternCore, so the page loads it
 * with a plain <script> and porting/check-schwarz-lantern.mjs loads it in
 * Node. The position is plain data and every move returns a new one.
 */
const SchwarzLanternCore = (() => {
  // The applet's spinners: #N from 5 to 50 (starts at 10), #M from 1 to 50 (starts at 15).
  const N_MIN = 5;
  const N_MAX = 50;
  const M_MIN = 1;
  const M_MAX = 50;
  const DEFAULT_N = 10;
  const DEFAULT_M = 15;

  // The applet's lantern: radius 0.5, height 1, first seen turned by 1.4 pi.
  const RADIUS = 0.5;
  const HEIGHT = 1;
  const TILT = 4.39822971502571;

  const EYE = 3;                    // distance of the eye in the perspective view
  const ZOOM = 0.3;                 // starting size factor
  const ZOOM_MIN = 0.1;             // the applet had no limits; these keep the
  const ZOOM_MAX = 0.9;             // picture from vanishing or turning inside out
  const SPIN = 0.01;                // radians a frame about each axis at the start
  const DRAG = 0.008;               // spin gained per pixel dragged
  const FRAME_MS = 40;
  const LIGHT = (() => {
    const v = [-0.2, -0.2, 0.4];
    const len = Math.hypot(v[0], v[1], v[2]);
    return v.map((c) => c / len);
  })();

  const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const inRange = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

  /** A fresh lantern: the starting view, slowly spinning, with every triangle in place. */
  function fresh(n, m, mode, generators, transparent) {
    return {
      n, m, mode, generators, transparent,
      view: IDENTITY.slice(),
      spin: [0, 0, 0],
      zoom: ZOOM,
      removed: [],
    };
  }

  /** The position the demo starts from. */
  function start() {
    const s = fresh(DEFAULT_N, DEFAULT_M, "solid", false, false);
    s.spin = [SPIN, SPIN, SPIN];
    return s;
  }

  /* ---------------------------------------------------------------- mesh */

  /** Corners and triangles: m + 1 rims of n points, 2mn triangles. */
  function buildMesh(n, m, opts) {
    const o = opts || {};
    const r = o.r === undefined ? RADIUS : o.r;
    const l = o.l === undefined ? HEIGHT : o.l;
    const tilt = o.tilt === undefined ? TILT : o.tilt;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const vertices = [];
    for (let i = 0; i <= m; i++) {
      const phase = (Math.PI * i) / n;
      const h = -l / 2 + (l / m) * i;
      for (let j = 0; j < n; j++) {
        const theta = ((2 * Math.PI) / n) * j + phase;
        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta);
        vertices.push([x * ct + h * st, y, -x * st + h * ct]);
      }
    }
    const faces = new Array(2 * n * m);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const next = (j + 1) % n;
        const k = 2 * n * i + j;
        faces[k] = [i * n + j, i * n + next, (i + 1) * n + j];
        faces[k + n] = [(i + 1) * n + j, i * n + next, (i + 1) * n + next];
      }
    }
    return { vertices, faces };
  }

  /* ------------------------------------------------------------- turning */

  function matMul(a, b) {
    const c = new Array(9);
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 3; k++) {
        c[3 * r + k] = a[3 * r] * b[k] + a[3 * r + 1] * b[3 + k] + a[3 * r + 2] * b[6 + k];
      }
    }
    return c;
  }

  /** The applet's turn by angles (a, b, c): Rx(a) Ry(b) Rz(c), applied as point times matrix. */
  function rotation(angles) {
    const [a, b, c] = angles;
    const rx = [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
    const ry = [Math.cos(b), 0, -Math.sin(b), 0, 1, 0, Math.sin(b), 0, Math.cos(b)];
    const rz = [Math.cos(c), -Math.sin(c), 0, Math.sin(c), Math.cos(c), 0, 0, 0, 1];
    return matMul(matMul(rx, ry), rz);
  }

  /** Keeps the three rows of a turning matrix at right angles after many small turns. */
  function tidy(v) {
    const unit = (p) => {
      const len = Math.hypot(p[0], p[1], p[2]);
      return [p[0] / len, p[1] / len, p[2] / len];
    };
    const a = unit(v.slice(0, 3));
    const d = a[0] * v[3] + a[1] * v[4] + a[2] * v[5];
    const b = unit([v[3] - d * a[0], v[4] - d * a[1], v[5] - d * a[2]]);
    return [...a, ...b,
      a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  const turned = (view, angles) => tidy(matMul(view, rotation(angles)));

  function turnPoint(p, v) {
    return [
      p[0] * v[0] + p[1] * v[3] + p[2] * v[6],
      p[0] * v[1] + p[1] * v[4] + p[2] * v[7],
      p[0] * v[2] + p[1] * v[5] + p[2] * v[8],
    ];
  }

  /* ---------------------------------------------------------------- view */

  /**
   * The picture: one entry per triangle in painting order, all those facing
   * away first and then those facing the eye, each group from far to near.
   * Screen points are measured from the centre of the picture, in units of
   * the picture's size (y downwards, as on the applet's canvas).
   */
  function project(state) {
    const mesh = buildMesh(state.n, state.m);
    const world = mesh.vertices.map((p) => turnPoint(p, state.view));
    const seen = world.map((p) => {
      const f = EYE / (EYE - p[2]);
      return [p[0] * f * state.zoom, p[1] * f * state.zoom];
    });
    const gone = new Set(state.removed);
    const list = mesh.faces.map((f, index) => {
      const a = world[f[0]], b = world[f[1]], c = world[f[2]];
      const pts = [seen[f[0]], seen[f[1]], seen[f[2]]];
      const front = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[1][1]) -
        (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[1][0]) > 0;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
      const nx = u[1] * w[2] - u[2] * w[1];
      const ny = u[2] * w[0] - u[0] * w[2];
      const nz = u[0] * w[1] - u[1] * w[0];
      const dot = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / (Math.hypot(nx, ny, nz) || 1);
      return {
        index,
        points: pts,
        depth: (a[2] + b[2] + c[2]) / 3,
        front,
        shade: front ? clamp(dot, 0.15, 1) : clamp(-dot, 0, 1),
        removed: gone.has(index),
      };
    });
    list.sort((p, q) => (p.front === q.front ? p.depth - q.depth : p.front ? 1 : -1));
    return list;
  }

  /** The applet's point-in-triangle test, for a triangle facing the eye. */
  function contains(points, x, y) {
    for (let k = 0; k < 3; k++) {
      const a = points[k], b = points[(k + 1) % 3];
      if (!(0 < (y - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1]))) return false;
    }
    return true;
  }

  /**
   * The triangle a right click at (x, y) acts on: of those facing the eye, the
   * nearest one under the point, whether it is in place or already removed.
   * -1 if there is none.
   */
  function faceAt(state, x, y) {
    const list = project(state);
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].front && contains(list[i].points, x, y)) return list[i].index;
    }
    return -1;
  }

  /* --------------------------------------------------------------- moves */

  /** The position after a move, or null if the move changes nothing or is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    switch (m.type) {
      case "setN":
        // A new value stops the spinning and builds a new lantern, as the applet did.
        if (!inRange(m.n, N_MIN, N_MAX) || m.n === s.n) return null;
        return fresh(m.n, s.m, s.mode, s.generators, s.transparent);
      case "setM":
        if (!inRange(m.m, M_MIN, M_MAX) || m.m === s.m) return null;
        return fresh(s.n, m.m, s.mode, s.generators, s.transparent);
      case "mode":
        if ((m.mode !== "solid" && m.mode !== "frame") || m.mode === s.mode) return null;
        return { ...s, mode: m.mode };
      case "generators":
      case "transparent":
        // The applet switched these two boxes off while "Frame only" was chosen.
        if (s.mode !== "solid" || Boolean(m.value) === s[m.type]) return null;
        return { ...s, [m.type]: Boolean(m.value) };
      case "stop":
        return { ...s, spin: [0, 0, 0] };
      case "spin":
        return { ...s, spin: [SPIN, SPIN, SPIN] };
      case "drag": {
        if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
        // As the applet's mouseDragged: the second line uses the new value of the first.
        const b = m.dx * DRAG + s.spin[0] / 10;
        const a = m.dy * DRAG + b / 10;
        return { ...s, spin: [a, b, s.spin[2]] };
      }
      case "tick":
        if (s.spin.every((v) => v === 0)) return null;
        return { ...s, view: turned(s.view, s.spin) };
      case "turn":
        if (!Number.isFinite(m.a) || !Number.isFinite(m.b)) return null;
        return { ...s, spin: [0, 0, 0], view: turned(s.view, [m.a, m.b, 0]) };
      case "zoom": {
        // dy is how far the pointer moved up, in pixels.
        if (!Number.isFinite(m.dy)) return null;
        const zoom = clamp(s.zoom + m.dy / 100, ZOOM_MIN, ZOOM_MAX);
        return zoom === s.zoom ? null : { ...s, zoom };
      }
      case "toggle": {
        if (!inRange(m.face, 0, 2 * s.n * s.m - 1)) return null;
        const removed = s.removed.includes(m.face)
          ? s.removed.filter((f) => f !== m.face)
          : s.removed.concat(m.face);
        return { ...s, removed };
      }
      case "remove": {
        const face = faceAt(s, m.x, m.y);
        return face < 0 ? null : move(s, { type: "toggle", face });
      }
      case "restore":
        return s.removed.length ? { ...s, removed: [] } : null;
      case "reset":
        return start();
      default:
        return null;
    }
  }

  /** Sample moves allowed from this position. */
  function legalMoves(s) {
    const moves = [
      { type: "mode", mode: s.mode === "solid" ? "frame" : "solid" },
      { type: "turn", a: 0, b: 0.1 },
      { type: "spin" },
      { type: "stop" },
      { type: "reset" },
    ];
    if (s.n > N_MIN) moves.push({ type: "setN", n: s.n - 1 });
    if (s.n < N_MAX) moves.push({ type: "setN", n: s.n + 1 });
    if (s.m > M_MIN) moves.push({ type: "setM", m: s.m - 1 });
    if (s.m < M_MAX) moves.push({ type: "setM", m: s.m + 1 });
    if (s.mode === "solid") {
      moves.push({ type: "generators", value: !s.generators });
      moves.push({ type: "transparent", value: !s.transparent });
    }
    if (s.removed.length) moves.push({ type: "restore" });
    return moves;
  }

  /** A picture to explore: it is never won or lost. */
  function result() {
    return null;
  }

  /* --------------------------------------------------------------- sizes */

  const radius = (r) => (r === undefined ? RADIUS : r);
  const height = (l) => (l === undefined ? HEIGHT : l);

  /** Area of the whole lantern: 2mn triangles, each half base times altitude. */
  function lanternArea(n, m, r, l) {
    const R = radius(r), L = height(l);
    const halfBase = R * Math.sin(Math.PI / n);
    const sag = 2 * R * Math.sin(Math.PI / (2 * n)) ** 2;
    return 2 * m * n * halfBase * Math.hypot(sag, L / m);
  }

  /** Side area of the cylinder. */
  function cylinderArea(r, l) {
    return 2 * Math.PI * radius(r) * height(l);
  }

  /** Side area of the regular n-sided prism inscribed in the cylinder. */
  function prismArea(n, r, l) {
    return 2 * n * radius(r) * Math.sin(Math.PI / n) * height(l);
  }

  /** The cut-the-knot page's large-n formula, for radius 1 and height 1. */
  function approxArea(n, m) {
    return 2 * Math.PI * Math.sqrt((Math.PI ** 4 * m * m) / (4 * n ** 4) + 1);
  }

  /** The limit of the area when m = c n^2 and n grows without bound. */
  function limitArea(c, r, l) {
    const R = radius(r), L = height(l);
    return cylinderArea(R, L) * Math.hypot(1, (Math.PI ** 2 * R * c) / (2 * L));
  }

  /** Angle in radians between a triangle and the cylinder's wall behind it. */
  function lean(n, m, r, l) {
    const sag = 2 * radius(r) * Math.sin(Math.PI / (2 * n)) ** 2;
    return Math.atan((sag * m) / height(l));
  }

  /** The greatest distance between the lantern and the cylinder (it does not depend on m). */
  function gap(n, r) {
    return radius(r) * (1 - Math.cos(Math.PI / n));
  }

  /** Volume inside the lantern with flat n-sided lids (it does not depend on m). */
  function lanternVolume(n, r, l) {
    const R = radius(r);
    return (n * R * R * Math.sin(Math.PI / n) * (1 + 2 * Math.cos(Math.PI / n)) * height(l)) / 3;
  }

  return {
    N_MIN, N_MAX, M_MIN, M_MAX, DEFAULT_N, DEFAULT_M,
    RADIUS, HEIGHT, TILT, EYE, ZOOM, ZOOM_MIN, ZOOM_MAX, SPIN, DRAG, FRAME_MS,
    start, legalMoves, move, result,
    buildMesh, rotation, project, faceAt,
    lanternArea, cylinderArea, prismArea, approxArea, limitArea, lean, gap, lanternVolume,
  };
})();

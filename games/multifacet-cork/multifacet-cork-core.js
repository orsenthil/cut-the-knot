"use strict";

/*
 * Multifacet Cork, from Alexander Bogomolny's applet MultifacetCork.
 *
 * The applet draws a polygonal cork plug: a circular base, a straight top edge
 * that lies above and parallel to a diameter of the base, and a tent of flat
 * triangles joining the two. The page asks for the volume of the ideal shape
 * (radius 1, height 2, top edge 2): every upright slice perpendicular to the
 * top edge is a triangle whose enclosing cylinder slice is a rectangle of
 * twice the area, so Cavalieri's principle gives half the cylinder's volume,
 * pi. The code below transcribes the applet's GetGeoData(n) exactly: its
 * floats, its two different triangulations either side of the middle, and its
 * spinner range 5..200 step 5. The applet itself draws at half the page's
 * scale (R = 0.5, H = 1), so the ideal volume in drawing units is pi/8.
 *
 * The ideal slice areas, the polygonal mesh's own volume and the independent
 * volume formulas all live here; this file has no document, no window and no
 * storage. It defines one global, MultifacetCorkCore, and every function takes
 * plain data and returns a new value.
 */
const MultifacetCorkCore = (() => {
  /* The applet's own fields: R = 0.5f, H = 1, N = 25. */
  const MIN_N = 5;
  const MAX_N = 200;
  const N_STEP = 5;
  const DEFAULT_N = 25;
  const R = 0.5;
  const H = 1;
  const F_PI = Math.fround(Math.PI); // Java's 3.1415927f
  const TAU = 6.283185307179586;
  const f = Math.fround; // Java float arithmetic

  const DEFAULT_YAW = 35;
  const DEFAULT_PITCH = 25;
  const MIN_PITCH = 5;
  const MAX_PITCH = 70;

  function clampInt(value, low, high, fallback) {
    const n = Math.trunc(Number(value));
    return Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;
  }

  function clampN(value, fallback) {
    return clampInt(value, MIN_N, MAX_N, fallback === undefined ? DEFAULT_N : fallback);
  }

  function clampNumber(value, low, high, fallback) {
    const x = Number(value);
    return Number.isFinite(x) ? Math.max(low, Math.min(high, x)) : fallback;
  }

  /** The position the page opens with: 25 panels, frame only, slice at the middle. */
  function start(options) {
    const opts = options || {};
    return {
      n: clampN(opts.n === undefined ? DEFAULT_N : opts.n),
      mode: opts.mode === "solid" ? "solid" : "frame",
      generators: opts.generators === true,
      transparent: opts.transparent === true,
      yaw: clampNumber(opts.yaw === undefined ? DEFAULT_YAW : opts.yaw, 0, 360, DEFAULT_YAW),
      pitch: clampNumber(opts.pitch === undefined ? DEFAULT_PITCH : opts.pitch, MIN_PITCH, MAX_PITCH, DEFAULT_PITCH),
      sliceX: clampNumber(opts.sliceX === undefined ? 0 : opts.sliceX, -R, R, 0),
    };
  }

  /** The spinner: any whole number in 5..200 is accepted; bad input keeps N. */
  function setN(state, value) {
    const n = clampN(value, state.n);
    return Object.assign({}, state, { n });
  }

  /** The spinner's arrows move five panels at a time, inside its range. */
  function stepN(state, direction) {
    return setN(state, state.n + (direction < 0 ? -N_STEP : N_STEP));
  }

  /** "Frame only" and "Solid" are the applet's two radio buttons. */
  function setMode(state, mode) {
    if (mode !== "frame" && mode !== "solid") return state;
    return Object.assign({}, state, { mode });
  }

  function setGenerators(state, on) {
    return Object.assign({}, state, { generators: on === true });
  }

  function setTransparent(state, on) {
    return Object.assign({}, state, { transparent: on === true });
  }

  /** A view change only moves the camera, never the cork or the options. */
  function setView(state, view) {
    const v = view || {};
    return Object.assign({}, state, {
      yaw: clampNumber(v.yaw === undefined ? state.yaw : v.yaw, 0, 360, state.yaw),
      pitch: clampNumber(v.pitch === undefined ? state.pitch : v.pitch, MIN_PITCH, MAX_PITCH, state.pitch),
    });
  }

  /** Move the upright slice along the top edge, from -R to R. */
  function setSlice(state, x) {
    const value = clampNumber(x, -R, R, state.sliceX);
    return Object.assign({}, state, { sliceX: value });
  }

  /** Our Reset button restores the opening view and options; the applet had none. */
  function reset() {
    return start({});
  }

  /**
   * PRenderer.SetRendering(solid, frame, transparent) chooses a bit mask:
   * solid off means FRAMEONLY (0), solid on means SOLID (1) plus FRAME (2)
   * and TRANSPARENT (4). The two checkboxes stay disabled in frame-only mode,
   * exactly as itemStateChanged does in the applet.
   */
  function rendering(state) {
    const solid = state.mode === "solid";
    const code = solid ? 1 + (state.generators ? 2 : 0) + (state.transparent ? 4 : 0) : 0;
    return {
      code,
      frameOnly: !solid,
      solid,
      frame: solid && state.generators,
      transparent: solid && state.transparent,
      generatorsEnabled: solid,
      transparentEnabled: solid,
    };
  }

  /**
   * The applet's GetGeoData(N), transcribed instruction by instruction.
   *
   * points has 3N+1 rows of three floats. Rows 0..N-1 are the straight top
   * edge from (+R,0,H/2) to (-R,0,H/2); rows N..2N-1 walk the upper half of
   * the base circle and rows 2N..3N-1 the lower half, both at z = -H/2. The
   * bytecode's initial points[N] = (0,0,0) is overwritten by that first base
   * point, so row N holds (+R,0,-H/2). faces has 4N rows of which 4(N-1) are
   * filled: rows N-1, 2N-1, 3N-1 and 4N-1 stay empty. Rows k < N/2 use a
   * different diagonal from rows k >= N/2, as the two bytecode loops do.
   */
  function geometry(n) {
    const N = clampN(n);
    const points = Array.from({ length: 3 * N + 1 }, () => [0, 0, 0]);
    const faces = Array.from({ length: 4 * N }, () => null);
    const step = f(F_PI / f(N - 1));
    const ringStep = f(f(2 * R) / f(N - 1));
    let theta;

    for (let i = 0; i < N; i++) {
      points[i][0] = f(R - f(f(i) * ringStep));
      points[i][1] = 0;
      points[i][2] = f(f(H) / 2);
    }
    for (let i = 0; i < N; i++) {
      theta = f(step * f(i));
      points[N + i][0] = f(R * f(Math.cos(theta)));
      points[N + i][1] = f(R * f(Math.sin(theta)));
      points[N + i][2] = f(-f(H) / 2);
      theta = TAU - theta;
      points[2 * N + i][0] = f(R * f(Math.cos(theta)));
      points[2 * N + i][1] = f(R * f(Math.sin(theta)));
      points[2 * N + i][2] = f(-f(H) / 2);
    }

    for (let k = 0; k < Math.floor(N / 2); k++) {
      faces[k] = [k, k + 1, N + k + 1];
      faces[N + k] = [k, N + k, N + k + 1];
      faces[2 * N + k] = [k, 2 * N + k, 2 * N + k + 1];
      faces[3 * N + k] = [k, k + 1, 2 * N + k + 1];
    }
    for (let k = Math.floor(N / 2); k < N - 1; k++) {
      faces[k] = [k, k + 1, N + k];
      faces[N + k] = [k + 1, N + k, N + k + 1];
      faces[2 * N + k] = [k + 1, 2 * N + k, 2 * N + k + 1];
      faces[3 * N + k] = [k, k + 1, 2 * N + k];
    }
    return { n: N, step, ringStep, points, faces };
  }

  /**
   * Volume of the polygonal solid, found by integrating each face's height
   * above the base over its own shadow on the xy plane: for a triangle with
   * vertex heights z1,z2,z3 the average height is (z1+z2+z3)/3, which is
   * H/2 above the base plane on average. No mesh rebuilding is involved.
   */
  function meshVolume(n) {
    const g = geometry(n);
    let volume = 0;
    for (const tri of g.faces) {
      if (!tri) continue;
      const a = g.points[tri[0]], b = g.points[tri[1]], c = g.points[tri[2]];
      const shadow = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      volume += shadow * ((a[2] + b[2] + c[2]) / 3 + H / 2);
    }
    return volume;
  }

  /* The ideal cork: a plane x = const cuts a triangle of height h and base
   * 2*sqrt(r^2-x^2) out of a cylinder slice whose base is the same segment. */
  function section(x, r, h) {
    const radius = r === undefined ? R : r;
    const height = h === undefined ? H : h;
    if (!Number.isFinite(x) || !Number.isFinite(radius) || !Number.isFinite(height) ||
        radius <= 0 || height <= 0 || Math.abs(x) > radius) return null;
    const half = Math.sqrt(radius * radius - x * x);
    return {
      x,
      halfWidth: half,
      triangleArea: height * half,
      rectangleArea: 2 * height * half,
      ratio: 2,
    };
  }

  /** Ideal volume: half of a cylinder pi*r^2*h. */
  function cylinderVolume(r, h) {
    return Math.PI * r * r * h;
  }
  function idealVolume(r, h) {
    return cylinderVolume(r, h) / 2;
  }

  /**
   * The continuous limit of the applet's triangulation. Its top edge samples
   * x = r(1-2t) are paired with base samples (r cos(pi t), r sin(pi t)), not
   * with the base point at the same x. Integrating the ruled surface's
   * Jacobian gives h*r^2*(pi/3 + 4/(3*pi)): about 0.937 of the ideal
   * half-cylinder. It is close to, but not, 1/e.
   */
  function continuumVolume(r, h) {
    return h * r * r * (Math.PI / 3 + 4 / (3 * Math.PI));
  }

  /** Rotate about the vertical axis, then tilt: screen-ready 3D projection. */
  function project(p, view) {
    const yaw = (view.yaw * Math.PI) / 180;
    const pitch = (view.pitch * Math.PI) / 180;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const xr = p[0] * cy - p[1] * sy;
    const yr = p[0] * sy + p[1] * cy;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const zs = p[2] * cp - yr * sp;
    return { x: xr, y: -zs, depth: p[2] * sp + yr * cp };
  }

  function describe(state) {
    const flags = rendering(state);
    const cut = section(state.sliceX);
    return `${state.n} panels, ${flags.frameOnly ? "frame only" : "solid"}; ` +
      `slice at x = ${state.sliceX.toFixed(2)}, ` +
      (cut ? `triangle ${cut.triangleArea.toFixed(3)}, rectangle ${cut.rectangleArea.toFixed(3)}`
        : "outside the circular base");
  }

  return {
    MIN_N, MAX_N, N_STEP, DEFAULT_N, R, H, MIN_PITCH, MAX_PITCH,
    start, setN, stepN, setMode, setGenerators, setTransparent, setView, setSlice, reset,
    rendering, geometry, meshVolume, section, cylinderVolume, idealVolume,
    continuumVolume, project, describe,
  };
})();

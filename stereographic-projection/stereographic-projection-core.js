"use strict";

/*
 * Stereographic Projection, from Alexander Bogomolny's applet StereographicProjection
 * (a Java 3D picture; the page is Hubert Shutrick's "Stereographic Projection
 * and Radical Axes").
 *
 * A sphere of radius 1 hangs above a flat plane (the plane y = 0, with y
 * pointing up). Its top point is N, and N is where every ray starts: the ray
 * from N through a point of the plane meets the sphere again in one other
 * point, the "stereographic image". The applet draws one circle in the plane,
 * centred at (dist, 0, 0) with the given radius, the 25 rays from N to every
 * second one of its 50 corner points, and the circle those rays cut out of
 * the sphere. Three sliders move the picture: the distance of the circle's
 * centre from O, its radius, and H, how far the sphere is lifted off the
 * plane (the sphere's centre sits at height 1 + H, so N is at 2 + H; with
 * H = 0 it rests on the plane at O, the case of the page's diagram).
 *
 * The idea the code relies on: with d = 2 + H and rho^2 = x^2 + z^2, the ray
 * from N = (0, d, 0) through (x, 0, z) meets the sphere at
 *
 *   t = 2d / (d^2 + rho^2),   point = N + t * ((x, 0, z) - N)
 *
 * (the applet writes it out as x' = 2dx/(d^2+rho^2), y' = d(dH + rho^2)/(d^2+rho^2),
 * z' = 2dz/(d^2+rho^2)). That map is an inversion in disguise, so it sends
 * circles to circles and keeps angles.
 *
 * This file is the logic and nothing else: no document, no window. It defines
 * one global, StereographicProjectionCore. The position is plain data: the
 * three slider values (whole numbers, as in the applet), whether the sphere
 * is drawn transparent, and which sliders have been moved.
 */
const StereographicProjectionCore = (() => {
  /* The applet's scroll bars: JScrollBar(0, value, 10, min, max), whose
   * largest reachable value is max - 10; the readings are divided by 10, 50
   * and 100. */
  const LIMITS = {
    dist: { min: 0, max: 90, div: 10, def: 35, label: "Distance of the circle from O" },
    radius: { min: 0, max: 190, div: 50, def: 50, label: "Radius of the circle" },
    h: { min: -100, max: 190, div: 100, def: 0, label: "Height of the sphere" },
  };
  const NAMES = ["dist", "radius", "h"];
  const POINTS = 50; // NPoly: corners of the drawn circle
  const PLANE_HALF = 10; // NSize / 2: the checker plane reaches 10 each way

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /** A new picture: the applet's opening values, sphere transparent. */
  function start() {
    return { dist: LIMITS.dist.def, radius: LIMITS.radius.def, h: LIMITS.h.def, transparent: true, moved: [] };
  }

  /** The position with one slider moved (whole numbers, kept in range). */
  function withValue(state, name, value) {
    const L = LIMITS[name];
    const v = Math.round(Number(value));
    const next = clamp(Number.isFinite(v) ? v : L.def, L.min, L.max);
    const moved = next !== state[name] && state.moved.indexOf(name) < 0 ? state.moved.concat(name) : state.moved;
    return Object.assign({}, state, { [name]: next, moved });
  }

  /** Done as a demo once the player has moved all three sliders. */
  function explored(state) {
    return NAMES.every((n) => state.moved.indexOf(n) >= 0);
  }

  function withTransparent(state, on) {
    return Object.assign({}, state, { transparent: !!on });
  }

  /** The readings the applet passes to Recompute: distance, radius, H. */
  function values(state) {
    return {
      dist: state.dist / LIMITS.dist.div,
      radius: state.radius / LIMITS.radius.div,
      h: state.h / LIMITS.h.div,
    };
  }

  /** The point N the rays start from, and the centre of the sphere. */
  function apex(h) {
    return { x: 0, y: 2 + h, z: 0 };
  }
  function centre(h) {
    return { x: 0, y: 1 + h, z: 0 };
  }

  /** The applet's formula: where the ray from N through (x, 0, z) meets the sphere. */
  function project(p, h) {
    const d = 2 + h;
    const rho2 = p.x * p.x + p.z * p.z;
    const q = d * d + rho2;
    return {
      x: (2 * d * p.x) / q,
      y: (d * d * h + d * rho2) / q,
      z: (2 * d * p.z) / q,
    };
  }

  /** The way back: the ray from N through a point of the sphere meets the plane. */
  function unproject(q, h) {
    const d = 2 + h;
    const s = d / (d - q.y); // N + s * (q - N) has height 0
    return { x: s * q.x, y: 0, z: s * q.z };
  }

  /** The 50 corners of the circle in the plane (CTKPolygon3D.DefinePoints). */
  function planeCircle(dist, radius, n) {
    n = n || POINTS;
    const step = Math.PI / n;
    const start = n % 2 === 0 ? step : 0;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = start + 2 * step * i;
      pts.push({ x: dist + radius * Math.cos(a), y: 0, z: radius * Math.sin(a) });
    }
    return pts;
  }

  function dist3(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  /** Everything the picture shows for a position. */
  function compute(state) {
    const v = values(state);
    const plane = planeCircle(v.dist, v.radius);
    const onSphere = plane.map((p) => project(p, v.h));
    const top = apex(v.h);
    const rays = [];
    for (let i = 0; i < plane.length; i += 2) rays.push({ from: top, to: plane[i] });
    // The circle meets the line z = 0 at its two ends; their images are the
    // two ends of a diameter of the circle on the sphere (the whole picture
    // is mirrored in the plane z = 0).
    const a = project({ x: v.dist - v.radius, y: 0, z: 0 }, v.h);
    const b = project({ x: v.dist + v.radius, y: 0, z: 0 }, v.h);
    return {
      values: v,
      apex: top,
      centre: centre(v.h),
      plane,
      onSphere,
      rays,
      axis: { from: { x: 0, y: 0, z: 0 }, to: top },
      sphereRadius: dist3(a, b) / 2,
    };
  }

  function fmt(x) {
    const r = Math.round(x * 100) / 100;
    return String(Object.is(r, -0) ? 0 : r);
  }

  /** One or two plain sentences about the position (the applet has none). */
  function describe(state) {
    const c = compute(state);
    const v = c.values;
    const where = v.h === 0 ? "The sphere rests on the plane at O." :
      v.h > 0 ? `The sphere is lifted ${fmt(v.h)} above the plane.` :
        `The sphere sinks ${fmt(-v.h)} into the plane.`;
    if (v.radius === 0) {
      return `${where} The circle has shrunk to a point, so the rays from N meet the sphere in a single point.`;
    }
    const size = Math.abs(c.sphereRadius - 1) < 1e-6 ? "a great circle of the sphere, the biggest circle it has" :
      `a circle of radius ${fmt(c.sphereRadius)} on the sphere`;
    const around = v.dist < v.radius ? "The circle in the plane goes around O" :
      v.dist === v.radius ? "The circle in the plane passes through O" :
        "The circle in the plane stays clear of O";
    return `${where} ${around}; the rays from N carry it onto ${size}, and that circle never passes through N.`;
  }

  return {
    LIMITS, NAMES, POINTS, PLANE_HALF,
    start, withValue, explored, withTransparent, values, apex, centre,
    project, unproject, planeCircle, compute, describe,
  };
})();

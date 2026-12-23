"use strict";

/*
 * Angles In Cube — two pictures that live in one cube.
 *
 * The 60° picture: three corners of a unit cube, A = (0,0,0), B = (1,1,0)
 * and C = (1,0,1), joined pairwise. Each pair lies on one face, so each join
 * is a face diagonal. The three joins have the same length (sqrt(2) for a
 * cube of side 1) and every angle of the triangle is 60°.
 *
 * The 120° picture: the midpoints of six edges, in order,
 *   (0,1/2,0), (1/2,1,0), (1,1,1/2), (1,1/2,1), (1/2,0,1), (0,0,1/2),
 * joined in that order. Consecutive midpoints share a face. The six points
 * all lie in the plane x - y - z = -1/2 (in a unit cube), all six joins have
 * length sqrt(2)/2, and every angle of the hexagon is 120°.
 *
 * Both pictures open showing only the first two joins, which meet at the
 * featured point (index 1) at 60° or 120°. A choice then shows every join:
 * 3 segments for the triangle, 6 for the hexagon. The cube starts
 * see-through and can be made solid. The view starts turned by
 * rotZ(-pi/6) and tilted by rotX(pi/8).
 *
 * The drawn joins use the exact corners and midpoints above. The applet's
 * own points sit a hair (0.005 of a side) outside the faces so the lines
 * show clear of the cube's faces; appletPoints() and appletSegments()
 * reproduce those points exactly, in the same order.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, AnglesInCubeCore. Positions are plain
 * data centred on the cube's middle; functions take a position and return
 * a new one without changing what they were given.
 */
const AnglesInCubeCore = (() => {
  const TILT = 0.39269908169872414;       // rotX(pi/8)
  const TURN = -0.5235987755982988;       // rotZ(-pi/6)
  const VIEW = { x: 0, y: 0, width: 460, height: 380 };
  const CX = VIEW.width / 2, CY = VIEW.height / 2;
  const SCALE = 150;                      // viewBox units per world unit at zoom 1
  const ZOOM_MIN = 0.6, ZOOM_MAX = 1.8;
  const SIDE_MIN = 0.25, SIDE_MAX = 4;
  const PITCH_LIMIT = Math.PI / 2 - 0.05;
  const EPS = 0.005;                      // how far the drawn points sit outside the faces
  const TOL = 1e-9;
  const PICTURES = ["sixty", "hundredtwenty"];
  const DEFAULT_PICTURE = "hundredtwenty";
  const SEGMENT_MODES = ["two", "all"];
  const FEATURED = 1;                     // the point where the first two joins meet

  const V = (x, y, z) => ({ x: x, y: y, z: z });
  const copy = (p) => V(p.x, p.y, p.z);
  const sub = (p, q) => V(p.x - q.x, p.y - q.y, p.z - q.z);
  const mul = (p, k) => V(p.x * k, p.y * k, p.z * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
  const length = (p) => Math.sqrt(dot(p, p));
  const dist = (p, q) => length(sub(p, q));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
  const centreOf = (p) => V(p.x - 0.5, p.y - 0.5, p.z - 0.5);

  /* Cube corners (±1/2, ±1/2, ±1/2) by mask bits (x, y, z). */
  const VERTICES = [0, 1, 2, 3, 4, 5, 6, 7].map((m) => V(
    (m & 1) ? 0.5 : -0.5, (m & 2) ? 0.5 : -0.5, (m & 4) ? 0.5 : -0.5));
  const CUBE_FACES = [
    [0, 1, 3, 2], [4, 5, 7, 6],           // z = -1/2, z = +1/2
    [0, 1, 5, 4], [2, 3, 7, 6],           // y = -1/2, y = +1/2
    [0, 2, 6, 4], [1, 3, 7, 5],           // x = -1/2, x = +1/2
  ];

  /* The exact points, in a unit cube with corners at 0 and 1. */
  const UNIT_POINTS = {
    sixty: [V(0, 0, 0), V(1, 1, 0), V(1, 0, 1)],
    hundredtwenty: [
      V(0, 0.5, 0), V(0.5, 1, 0), V(1, 1, 0.5),
      V(1, 0.5, 1), V(0.5, 0, 1), V(0, 0, 0.5),
    ],
  };
  const POINT_NAMES = {
    sixty: ["1", "2", "3"],
    hundredtwenty: ["1", "2", "3", "4", "5", "6"],
  };
  /* The joins, in order: a triangle for sixty, a hexagon for hundredtwenty. */
  function pairs(picture) {
    const n = UNIT_POINTS[picture].length;
    const out = [];
    for (let i = 0; i < n; i++) out.push([i, (i + 1) % n]);
    return out;
  }
  const EXPECTED_DEG = { sixty: 60, hundredtwenty: 120 };

  function checkPicture(picture) {
    return PICTURES.indexOf(picture) >= 0 ? picture : DEFAULT_PICTURE;
  }
  function cleanSide(side) {
    return Number.isFinite(side) ? clamp(side, SIDE_MIN, SIDE_MAX) : 1;
  }

  /** The exact corners / edge midpoints, centred on the cube's middle. */
  function idealPoints(picture, side) {
    const s = cleanSide(side);
    return UNIT_POINTS[checkPicture(picture)].map((p) => mul(centreOf(p), s));
  }

  /** The same points in the unit cube itself (corners 0 and 1, no centring). */
  function unitPoints(picture) {
    return UNIT_POINTS[checkPicture(picture)].map(copy);
  }

  /**
   * The applet's own points: the corners and midpoints above with each
   * coordinate pushed EPS outside the cube, using single-precision floats.
   * Recentred on the cube's middle, scaled by side, shifted by shift.
   */
  function appletPoints(picture, side, shift) {
    const f = Math.fround;
    const e = f(0.005);
    const h = f(e / 2);
    let raw;
    if (checkPicture(picture) === "sixty") {
      raw = [
        V(f(-e), f(-e), f(-e)),
        V(f(1 + e), f(1 + e), f(-e)),
        V(f(1 + e), f(-e), f(1 + e)),
      ];
    } else {
      raw = [
        V(f(-e), f(0.5 + h), f(-e)),
        V(f(0.5 + h), f(1 + e), f(-e)),
        V(f(1 + e), f(1 + e), f(0.5 + h)),
        V(f(1 + e), f(0.5 + h), f(1 + e)),
        V(f(0.5 + h), f(-e), f(1 + e)),
        V(f(-e), f(-e), f(0.5 + h)),
      ];
    }
    const s = cleanSide(side);
    const t = finite(shift) ? shift : V(0, 0, 0);
    return raw.map((p) => {
      const c = mul(centreOf(p), s);
      return V(c.x + t.x, c.y + t.y, c.z + t.z);
    });
  }

  /** The applet's segments in order, and which of them show at first. */
  function appletSegments(picture, side, shift) {
    const p = appletPoints(picture, side, shift);
    return {
      segments: pairs(checkPicture(picture)).map((pair, i) => ({
        name: "S" + i, a: copy(p[pair[0]]), b: copy(p[pair[1]]),
      })),
      initial: [0, 1],
      all: pairs(checkPicture(picture)).map((unused, i) => i),
    };
  }

  function options(o) {
    const src = o || {};
    return {
      picture: PICTURES.indexOf(src.picture) >= 0 ? src.picture : DEFAULT_PICTURE,
      segmentMode: SEGMENT_MODES.indexOf(src.segmentMode) >= 0 ? src.segmentMode : "two",
      transparent: src.transparent !== false,
      yaw: Number.isFinite(src.yaw) ? src.yaw : TURN,
      pitch: Number.isFinite(src.pitch) ? clamp(src.pitch, -PITCH_LIMIT, PITCH_LIMIT) : TILT,
      zoom: Number.isFinite(src.zoom) ? clamp(src.zoom, ZOOM_MIN, ZOOM_MAX) : 1,
      side: cleanSide(src.side),
    };
  }

  /** The opening position: two segments, a see-through cube, the applet's view. */
  function start(o) {
    const opts = options(o);
    return {
      picture: opts.picture, segmentMode: opts.segmentMode,
      transparent: opts.transparent, yaw: opts.yaw, pitch: opts.pitch,
      zoom: opts.zoom, side: opts.side, explored: false,
    };
  }

  /** Back to the opening choice for the picture now on show (same cube size). */
  function reset(state) {
    const s = start({ picture: state.picture, side: state.side });
    s.explored = Boolean(state.explored);
    return s;
  }

  function setPicture(state, picture) {
    if (PICTURES.indexOf(picture) < 0) return state;
    return Object.assign({}, state, { picture: picture, explored: true });
  }

  function setSegmentMode(state, mode) {
    if (SEGMENT_MODES.indexOf(mode) < 0) return state;
    return Object.assign({}, state, { segmentMode: mode, explored: true });
  }

  function setTransparent(state, on) {
    return Object.assign({}, state, { transparent: Boolean(on), explored: true });
  }

  function rotate(state, dYaw, dPitch) {
    return Object.assign({}, state, {
      yaw: state.yaw + (Number.isFinite(dYaw) ? dYaw : 0),
      pitch: clamp(state.pitch + (Number.isFinite(dPitch) ? dPitch : 0), -PITCH_LIMIT, PITCH_LIMIT),
      explored: true,
    });
  }

  function zoomBy(state, factor) {
    const f = Number.isFinite(factor) ? factor : 1;
    return Object.assign({}, state, {
      zoom: clamp(state.zoom * f, ZOOM_MIN, ZOOM_MAX), explored: true,
    });
  }

  /** Orthographic projection; depth grows towards the viewer. */
  function project(state, p) {
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
    const ct = Math.cos(state.pitch), st = Math.sin(state.pitch);
    const x1 = p.x * cy - p.y * sy;
    const y1 = p.x * sy + p.y * cy;
    const y2 = y1 * ct - p.z * st;
    const depth = y1 * st + p.z * ct;
    const s = SCALE * state.zoom;
    return { x: CX + s * x1, y: CY - s * y2, depth: depth };
  }

  function handlePoint(state, index) {
    const pts = idealPoints(state.picture, state.side);
    return (index >= 0 && index < pts.length) ? project(state, pts[index]) : null;
  }

  function cosBetween(u, v) {
    const nu = length(u), nv = length(v);
    if (nu < TOL || nv < TOL) return NaN;
    return clamp(dot(u, v) / (nu * nv), -1, 1);
  }
  function angleBetween(u, v) {
    const c = cosBetween(u, v);
    return Number.isFinite(c) ? Math.acos(c) * 180 / Math.PI : NaN;
  }

  /** How many coordinates of two unit points differ (0, 1, 2 or 3). */
  function differing(u, v) {
    return (Math.abs(u.x - v.x) > TOL ? 1 : 0) +
      (Math.abs(u.y - v.y) > TOL ? 1 : 0) +
      (Math.abs(u.z - v.z) > TOL ? 1 : 0);
  }

  /**
   * Everything the picture needs: the cube, the picture's points and joins,
   * every angle and side, and the truth of each claim. Null for a broken
   * position.
   */
  function geometry(state) {
    if (!state || PICTURES.indexOf(state.picture) < 0) return null;
    if (!Number.isFinite(state.side) || state.side <= 0) return null;
    if (!Number.isFinite(state.yaw) || !Number.isFinite(state.pitch) ||
        !Number.isFinite(state.zoom) || state.zoom <= 0) return null;

    const picture = state.picture;
    const side = state.side;
    const tol = TOL * Math.max(1, side);
    const unit = unitPoints(picture);
    const pts = idealPoints(picture, side);
    const n = pts.length;
    const pairList = pairs(picture);

    const allSegments = pairList.map((pair, i) => ({
      name: "S" + i, aIndex: pair[0], bIndex: pair[1],
      a: copy(pts[pair[0]]), b: copy(pts[pair[1]]),
    }));
    const visibleIndex = state.segmentMode === "all"
      ? allSegments.map((unused, i) => i) : [0, 1];
    const segments = visibleIndex.map((i) => allSegments[i]);

    const sides = allSegments.map((seg) => dist(seg.a, seg.b));
    const angles = pts.map((p, i) => angleBetween(
      sub(pts[(i - 1 + n) % n], p), sub(pts[(i + 1) % n], p)));
    const wantDeg = EXPECTED_DEG[picture];
    const wantSide = picture === "sixty" ? side * Math.SQRT2 : side * Math.SQRT2 / 2;
    const near = (a, b, t) => Number.isFinite(a) && Math.abs(a - b) <= t;

    /* Sixty: every join joins two corners of one face (a face diagonal). */
    const faceDiagonals = picture === "sixty" && pairList.every((pair) => {
      const a = unit[pair[0]], b = unit[pair[1]];
      return differing(a, b) === 2 &&
        ((a.x === b.x) || (a.y === b.y) || (a.z === b.z));
    });
    const triangleEquilateral = picture === "sixty" &&
      sides.every((s) => near(s, wantSide, tol * 4));

    /* Hundred-and-twenty: every point is the midpoint of a cube edge. */
    const edgeMidpoints = picture === "hundredtwenty" && unit.every((p) => {
      const coords = [p.x, p.y, p.z];
      const halves = coords.filter((c) => Math.abs(c - 0.5) <= TOL).length;
      const extremes = coords.filter((c) => c === 0 || c === 1).length;
      return halves === 1 && extremes === 2;
    });
    /* Consecutive points share exactly one face (one equal coordinate). */
    const shareFace = picture === "hundredtwenty" && pairList.every((pair) => {
      const a = unit[pair[0]], b = unit[pair[1]];
      const same = (a.x === b.x ? 1 : 0) + (a.y === b.y ? 1 : 0) + (a.z === b.z ? 1 : 0);
      return same === 1 && differing(a, b) === 2;
    });
    /* The plane through the six midpoints: x - y - z = -1/2 in the unit cube,
     * which is (x - y - z) dot = 0 about the centre. */
    const normal = V(1, -1, -1);
    const hexagonPlanar = picture === "hundredtwenty" &&
      pts.every((p) => Math.abs(dot(p, normal)) <= tol * 4);
    const hexagonSidesEqual = picture === "hundredtwenty" &&
      sides.every((s) => near(s, wantSide, tol * 4));
    const radii = pts.map((p) => length(p));
    const radius = side * Math.SQRT2 / 2;

    const featuredVecA = sub(pts[0], pts[FEATURED]);
    const featuredVecB = sub(pts[2], pts[FEATURED]);
    const featured = {
      index: FEATURED,
      vertex: copy(pts[FEATURED]), a: copy(pts[0]), b: copy(pts[2]),
      cos: cosBetween(featuredVecA, featuredVecB),
      angleDeg: angleBetween(featuredVecA, featuredVecB),
    };

    const claims = {
      triangleEquilateral: Boolean(triangleEquilateral),
      faceDiagonals: Boolean(faceDiagonals),
      hexagonPlanar: Boolean(hexagonPlanar),
      hexagonSidesEqual: Boolean(hexagonSidesEqual),
      hexagonRegular: Boolean(hexagonPlanar && hexagonSidesEqual &&
        angles.every((a) => near(a, 120, 1e-7)) &&
        radii.every((r) => near(r, radius, tol * 4))),
      edgeMidpoints: Boolean(edgeMidpoints),
      consecutiveShareFace: Boolean(shareFace),
      allAnglesMatch: angles.every((a) => near(a, wantDeg, 1e-7)),
      allSidesMatch: sides.every((s) => near(s, wantSide, tol * 4)),
      featuredIs60: picture === "sixty" && near(featured.angleDeg, 60, 1e-7),
      featuredIs120: picture === "hundredtwenty" && near(featured.angleDeg, 120, 1e-7),
      degenerate: n < 3 || sides.some((s) => s <= tol),
    };

    const screen = (list) => list.map((p) => project(state, p));
    const vertices = VERTICES.map((v) => mul(v, side));
    const faceDraw = (ids) => {
      const q = screen(ids.map((i) => vertices[i]));
      return { points: q, depth: q.reduce((sum, p) => sum + p.depth, 0) / q.length };
    };
    const cubeFaces = CUBE_FACES.map(faceDraw);
    const cubeEdges = [];
    for (let bit = 0; bit < 3; bit++) {
      for (let mask = 0; mask < 8; mask++) {
        if ((mask & (1 << bit)) !== 0) continue;
        const e = [mask, mask | (1 << bit)];
        const q = screen(e.map((i) => vertices[i]));
        cubeEdges.push({ indices: e, ends: q, depth: (q[0].depth + q[1].depth) / 2 });
      }
    }

    return {
      picture: picture, side: side,
      points: pts, unitPoints: unit, pointNames: POINT_NAMES[picture].slice(),
      radii: radii, radius: radius, planeNormal: normal,
      segments: segments, allSegments: allSegments, visibleIndex: visibleIndex,
      sides: sides, angles: angles, featured: featured,
      vertices: vertices, cubeFaces: cubeFaces, cubeEdges: cubeEdges,
      screenPoints: screen(pts),
      screenFeatured: {
        vertex: project(state, featured.vertex),
        a: project(state, featured.a), b: project(state, featured.b),
      },
      claims: claims,
      measures: {
        side: side, tolerance: tol, expectedDeg: wantDeg,
        expectedSide: wantSide, featuredCos: featured.cos,
      },
    };
  }

  const fixed = (x) => (Number.isFinite(x) ? x.toFixed(2) : "?");

  /** The line under the picture, in plain words. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Turn the cube until the joins are easy to see.";
    const seeThrough = state.transparent
      ? "You can see through the cube." : "The cube is solid.";
    let words;
    if (state.picture === "sixty") {
      words = state.segmentMode === "all"
        ? "Three face diagonals make a triangle with equal sides; every angle is " +
          fixed(g.featured.angleDeg) + "°."
        : "Two face diagonals meet at " + fixed(g.featured.angleDeg) +
          "°. Press 3 segments to close the triangle.";
    } else {
      words = state.segmentMode === "all"
        ? "Six joins make a flat hexagon with equal sides; every angle is " +
          fixed(g.featured.angleDeg) + "°."
        : "Two joins between edge midpoints meet at " + fixed(g.featured.angleDeg) +
          "°. Press 6 segments to see the hexagon.";
    }
    return words + " " + seeThrough;
  }

  /** An illustration has no winner, no loser and no finishing move. */
  function result(/* state */) {
    return null;
  }

  return {
    TILT, TURN, VIEW, SCALE, ZOOM_MIN, ZOOM_MAX, SIDE_MIN, SIDE_MAX,
    EPS, PICTURES, DEFAULT_PICTURE, SEGMENT_MODES, FEATURED, EXPECTED_DEG,
    VERTICES, CUBE_FACES, POINT_NAMES,
    V, copy, sub, mul, dot, length, dist, clamp, finite, centreOf,
    pairs, unitPoints, idealPoints, appletPoints, appletSegments,
    options, start, reset, setPicture, setSegmentMode, setTransparent,
    rotate, zoomBy, project, handlePoint, cosBetween, angleBetween,
    differing, geometry, describe, result,
  };
})();

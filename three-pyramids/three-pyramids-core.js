"use strict";

/*
 * Three Pyramids are Better Than Two — Alexander Bogomolny's applet
 * ThreePyramids (cut-the-knot.org, "Three Pyramids are Better Than Two").
 *
 * The 1980 PSAT problem (Peter Winkler, Mathematical Puzzles, p. 43): glue a
 * regular tetrahedron of edge a to an equilateral square pyramid of the same
 * edge a along a matching triangular face. How many faces does the resulting
 * solid have? The naive count 5 + 4 - 2 = 7 misses that two pairs of adjacent
 * triangular faces (front and back) are coplanar, merging into two rhombi so
 * the solid has only 5 faces. Adding a second square pyramid on the opposite
 * side of the tetrahedron makes the two flat planes unmistakable: all three
 * front triangles lie on one plane and all three back triangles on another,
 * giving a 5-face solid again.
 *
 * Reset() in the applet's bytecode constructs the three solids with edge
 * length a = 15:
 *   - Pyramid 0 (green square pyramid): base side 15, height sqrt(1/2)*15,
 *     placed at (-15/2, 0, 0).
 *   - Pyramid 1 (blue regular tetrahedron): base side 15, height sqrt(2/3)*15,
 *     transformed by rotZ(acos(sqrt(1/3))) * translate(sqrt(3)/6 * 15, 0, 0).
 *   - Pyramid 2 (red square pyramid): base side 15, height sqrt(1/2)*15,
 *     placed at (+15/2, 0, 0).
 *
 * This file holds the 3-D geometry, exact applet transform, coplanarity and
 * volume calculations, and orthographic projection, and nothing else: no
 * document, no window, no storage. It defines one global, ThreePyramidsCore.
 */
const ThreePyramidsCore = (() => {
  const SIDE = 15;                               // applet Reset(): 15.0f
  const H_TETRA = Math.sqrt(2 / 3) * SIDE;       // applet L3: sqrt(2/3) * a
  const H_SQUARE = Math.sqrt(0.5) * SIDE;        // applet L4: sqrt(1/2) * a
  const INRADIUS = (Math.sqrt(3) / 6) * SIDE;    // applet L5: (sqrt(3)/6) * a
  const TILT_ANGLE = Math.acos(Math.sqrt(1 / 3));// applet L6: acos(sqrt(1/3))

  const VIEW = { x: 0, y: 0, width: 420, height: 320 };
  const CX = VIEW.width / 2;
  const CY = VIEW.height / 2 + 12;
  const SCALE = 8.4;                             // viewBox units per world unit at zoom 1
  const DEFAULT_YAW = -0.42;
  const DEFAULT_PITCH = 0.34;
  const DEFAULT_ZOOM = 1;
  const DEFAULT_GAP = 0.45;                      // fraction of SIDE when separated
  const GAP_MAX = 0.9;
  const ZOOM_MIN = 0.6;
  const ZOOM_MAX = 1.8;
  const PITCH_LIMIT = Math.PI / 2 - 0.05;
  const EPS = 1e-9;

  const V = (x, y, z) => ({ x: x, y: y, z: z });
  const add = (p, q) => V(p.x + q.x, p.y + q.y, p.z + q.z);
  const sub = (p, q) => V(p.x - q.x, p.y - q.y, p.z - q.z);
  const mul = (p, k) => V(p.x * k, p.y * k, p.z * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
  const cross = (p, q) => V(
    p.y * q.z - p.z * q.y,
    p.z * q.x - p.x * q.z,
    p.x * q.y - p.y * q.x
  );
  const length = (p) => Math.sqrt(dot(p, p));
  const normalize = (p) => {
    const l = length(p);
    return l > EPS ? mul(p, 1 / l) : V(0, 0, 0);
  };
  const dist = (p, q) => length(sub(p, q));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const radToDeg = (r) => (r * 180) / Math.PI;

  /** Rotate a 3-D point around the Z axis by angle theta (radians). */
  function rotZ(p, theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    return V(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
  }

  /**
   * Build the three pyramids using the exact formulas from ThreePyramids.Reset().
   * Each pyramid is returned with its 3-D vertices, outward-oriented faces, and edges.
   */
  function buildAssembledPyramids(side) {
    const a = Number.isFinite(side) && side > 0 ? side : SIDE;
    const hSq = Math.sqrt(0.5) * a;
    const hTet = Math.sqrt(2 / 3) * a;
    const rIn = (Math.sqrt(3) / 6) * a;
    const tilt = Math.acos(Math.sqrt(1 / 3));

    // Pyramid 0 (green square pyramid), centered at (-a/2, 0, 0).
    const leftVerts = [
      V(-a, 0, -a / 2),       // 0: back-left
      V(0, 0, -a / 2),        // 1: back-shared
      V(0, 0, a / 2),         // 2: front-shared
      V(-a, 0, a / 2),        // 3: front-left
      V(-a / 2, hSq, 0),      // 4: apex
    ];
    const leftFaces = [
      { role: "base", verts: [0, 1, 2, 3], shared: false, coplanarGroup: null },
      { role: "left", verts: [0, 3, 4], shared: false, coplanarGroup: null },
      { role: "front", verts: [3, 2, 4], shared: false, coplanarGroup: "front" },
      { role: "back", verts: [1, 0, 4], shared: false, coplanarGroup: "back" },
      { role: "right", verts: [2, 1, 4], shared: true, coplanarGroup: null },
    ];
    const leftEdges = [
      { a: 0, b: 1, seam: false },
      { a: 1, b: 2, seam: true },
      { a: 2, b: 3, seam: false },
      { a: 3, b: 0, seam: false },
      { a: 0, b: 4, seam: false },
      { a: 1, b: 4, seam: true },
      { a: 2, b: 4, seam: true },
      { a: 3, b: 4, seam: false },
    ];

    // Pyramid 1 (blue regular tetrahedron): canonical base in XZ plane,
    // shifted by +rIn along X, then rotated by rotZ(acos(sqrt(1/3))).
    const tetLocal = [
      V(-rIn, 0, -a / 2),     // 0: back base corner
      V(-rIn, 0, a / 2),      // 1: front base corner
      V(2 * rIn, 0, 0),       // 2: right base corner
      V(0, hTet, 0),          // 3: apex
    ];
    const tetVerts = tetLocal.map((p) => rotZ(V(p.x + rIn, p.y, p.z), tilt));
    const tetFaces = [
      { role: "left", verts: [0, 1, 3], shared: true, coplanarGroup: null },
      { role: "right", verts: [1, 0, 2], shared: false, coplanarGroup: null },
      { role: "front", verts: [1, 2, 3], shared: false, coplanarGroup: "front" },
      { role: "back", verts: [0, 3, 2], shared: false, coplanarGroup: "back" },
    ];
    const tetEdges = [
      { a: 0, b: 1, seam: true },
      { a: 0, b: 2, seam: false },
      { a: 1, b: 2, seam: false },
      { a: 0, b: 3, seam: true },
      { a: 1, b: 3, seam: true },
      { a: 2, b: 3, seam: false },
    ];

    // Pyramid 2 (red square pyramid), centered at (+a/2, 0, 0).
    const rightVerts = [
      V(0, 0, -a / 2),        // 0: back-shared
      V(a, 0, -a / 2),        // 1: back-right
      V(a, 0, a / 2),         // 2: front-right
      V(0, 0, a / 2),         // 3: front-shared
      V(a / 2, hSq, 0),       // 4: apex
    ];
    const rightFaces = [
      { role: "base", verts: [0, 1, 2, 3], shared: false, coplanarGroup: null },
      { role: "left", verts: [0, 3, 4], shared: true, coplanarGroup: null },
      { role: "front", verts: [3, 2, 4], shared: false, coplanarGroup: "front" },
      { role: "back", verts: [1, 0, 4], shared: false, coplanarGroup: "back" },
      { role: "right", verts: [2, 1, 4], shared: false, coplanarGroup: null },
    ];
    const rightEdges = [
      { a: 0, b: 1, seam: false },
      { a: 1, b: 2, seam: false },
      { a: 2, b: 3, seam: false },
      { a: 3, b: 0, seam: true },
      { a: 0, b: 4, seam: true },
      { a: 1, b: 4, seam: false },
      { a: 2, b: 4, seam: false },
      { a: 3, b: 4, seam: true },
    ];

    return [
      { id: "left", kind: "square", label: "Left square pyramid", vertices: leftVerts, faces: leftFaces, edges: leftEdges },
      { id: "middle", kind: "tetra", label: "Regular tetrahedron", vertices: tetVerts, faces: tetFaces, edges: tetEdges },
      { id: "right", kind: "square", label: "Right square pyramid", vertices: rightVerts, faces: rightFaces, edges: rightEdges },
    ];
  }

  /** Outward unit normal for a face given its vertex coordinates. */
  function faceNormal(verts, indices) {
    const p0 = verts[indices[0]];
    const p1 = verts[indices[1]];
    const p2 = verts[indices[2]];
    return normalize(cross(sub(p1, p0), sub(p2, p0)));
  }

  /** Angle in degrees between two unit vectors. */
  function angleBetween(u, v) {
    return radToDeg(Math.acos(clamp(dot(u, v), -1, 1)));
  }

  /** Signed volume of a tetrahedron (p0, p1, p2, p3). */
  function tetraVolume(p0, p1, p2, p3) {
    return Math.abs(dot(sub(p1, p0), cross(sub(p2, p0), sub(p3, p0)))) / 6;
  }

  /** Exact volume of a pyramid from its vertices (supports 4-vertex tetra and 5-vertex square pyramid). */
  function pyramidVolume(pyr) {
    const v = pyr.vertices;
    if (pyr.kind === "tetra") {
      return tetraVolume(v[0], v[1], v[2], v[3]);
    }
    return tetraVolume(v[0], v[1], v[2], v[4]) + tetraVolume(v[0], v[2], v[3], v[4]);
  }

  /** Dihedral angle in degrees between two faces sharing an edge (interior angle = 180 - angle between outward normals). */
  function interiorDihedral(n1, n2) {
    return 180 - angleBetween(n1, n2);
  }

  /** Copy options safely, clamping view and separation values. */
  function options(o) {
    const src = o || {};
    const count = src.count === 3 ? 3 : 2;
    const transparent = Boolean(src.transparent);
    const gap = Number.isFinite(src.gap)
      ? clamp(src.gap, 0, GAP_MAX)
      : (src.combined === false ? DEFAULT_GAP : 0);
    const combined = gap <= 1e-4;
    const yaw = Number.isFinite(src.yaw) ? src.yaw : DEFAULT_YAW;
    const pitch = Number.isFinite(src.pitch)
      ? clamp(src.pitch, -PITCH_LIMIT, PITCH_LIMIT) : DEFAULT_PITCH;
    const zoom = Number.isFinite(src.zoom) ? clamp(src.zoom, ZOOM_MIN, ZOOM_MAX) : DEFAULT_ZOOM;
    return {
      count: count,
      combined: combined,
      gap: combined ? 0 : gap,
      transparent: transparent,
      yaw: yaw,
      pitch: pitch,
      zoom: zoom,
    };
  }

  /** Opening state: 2 pyramids, combined (glued), opaque, angled to show the coplanar front face. */
  function start(o) {
    const opts = options(o);
    return {
      count: opts.count,
      combined: opts.combined,
      gap: opts.gap,
      transparent: opts.transparent,
      yaw: opts.yaw,
      pitch: opts.pitch,
      zoom: opts.zoom,
      explored: false,
    };
  }

  function reset() {
    return start();
  }

  function setCount(state, count) {
    return Object.assign({}, state, {
      count: count === 3 ? 3 : 2,
      explored: true,
    });
  }

  function setCombined(state, combined) {
    const isCombined = Boolean(combined);
    return Object.assign({}, state, {
      combined: isCombined,
      gap: isCombined ? 0 : (state.gap > 0.05 ? state.gap : DEFAULT_GAP),
      explored: true,
    });
  }

  function setGap(state, gap) {
    const g = clamp(Number.isFinite(gap) ? gap : 0, 0, GAP_MAX);
    const isCombined = g <= 0.02;
    return Object.assign({}, state, {
      gap: isCombined ? 0 : g,
      combined: isCombined,
      explored: true,
    });
  }

  function setTransparent(state, transparent) {
    return Object.assign({}, state, {
      transparent: Boolean(transparent),
      explored: true,
    });
  }

  function setView(state, delta) {
    const d = delta || {};
    const yaw = Number.isFinite(d.yaw) ? d.yaw : state.yaw + (d.dYaw || 0);
    const pitch = clamp(
      Number.isFinite(d.pitch) ? d.pitch : state.pitch + (d.dPitch || 0),
      -PITCH_LIMIT, PITCH_LIMIT
    );
    const zoom = clamp(
      Number.isFinite(d.zoom) ? d.zoom : state.zoom * (d.zoomFactor || 1),
      ZOOM_MIN, ZOOM_MAX
    );
    return Object.assign({}, state, {
      yaw: yaw, pitch: pitch, zoom: zoom,
      explored: true,
    });
  }

  /** Center of the active assembly in world space so 2- and 3-pyramid modes stay centered. */
  function assemblyCenter(state) {
    const cx = state.count === 3 ? 0 : -SIDE / 4;
    const cy = H_SQUARE * 0.42;
    return V(cx, cy, 0);
  }

  /** Rotate a 3-D vector into camera space (yaw around Y, then pitch around X). */
  function toCamera(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p.x * cy + p.z * sy;
    const z1 = -p.x * sy + p.z * cy;
    const y2 = p.y * cp - z1 * sp;
    const z2 = p.y * sp + z1 * cp;
    return V(x1, y2, z2);
  }

  /** Orthographic projection of a world point to SVG viewBox coordinates + depth. */
  function project(state, p) {
    const c = assemblyCenter(state);
    const cam = toCamera(sub(p, c), state.yaw, state.pitch);
    const s = SCALE * state.zoom;
    return {
      x: CX + cam.x * s,
      y: CY - cam.y * s,
      depth: cam.z,
    };
  }

  /**
   * Compute full 3-D and projected geometry for the current state, plus the
   * mathematical measurements (coplanarity, dihedral angles, face counts, volumes).
   */
  function geometry(state) {
    const base = buildAssembledPyramids(SIDE);
    const active = state.count === 3 ? base : base.slice(0, 2);
    const shift = state.combined ? 0 : state.gap * SIDE;

    const pyramids = active.map((pyr) => {
      const dx = pyr.id === "left" ? -shift : (pyr.id === "right" ? shift : 0);
      const vertices = pyr.vertices.map((p) => V(p.x + dx, p.y, p.z));
      const projected = vertices.map((p) => project(state, p));

      const faces = pyr.faces.map((f) => {
        const normal = faceNormal(vertices, f.verts);
        const camNormal = toCamera(normal, state.yaw, state.pitch);
        const pts = f.verts.map((i) => projected[i]);
        let sumDepth = 0;
        for (const pt of pts) sumDepth += pt.depth;
        const shared = f.shared || (pyr.id === "middle" && f.role === "right" && state.count === 3);
        return {
          pyramidId: pyr.id,
          role: f.role,
          verts: f.verts,
          points: pts,
          depth: sumDepth / pts.length,
          normal: normal,
          facingCamera: camNormal.z > 0,
          shade: clamp(0.5 + 0.45 * camNormal.z + 0.2 * camNormal.y, 0.15, 1),
          shared: shared,
          coplanarGroup: f.coplanarGroup,
        };
      });

      const edges = pyr.edges.map((e) => {
        const isThirdSeam = pyr.id === "middle" && state.count === 3 &&
          ((e.a === 0 && e.b === 2) || (e.a === 1 && e.b === 2));
        return {
          pyramidId: pyr.id,
          a: e.a,
          b: e.b,
          p1: projected[e.a],
          p2: projected[e.b],
          depth: (projected[e.a].depth + projected[e.b].depth) / 2,
          seam: e.seam || isThirdSeam,
        };
      });

      // Handle sits near the pyramid's apex (or top ridge midpoint for the tetrahedron).
      const handleWorld = pyr.kind === "square"
        ? vertices[4]
        : mul(add(vertices[2], vertices[3]), 0.5);
      const handlePos = project(state, handleWorld);

      return {
        id: pyr.id,
        kind: pyr.kind,
        label: pyr.label,
        vertices: vertices,
        projected: projected,
        faces: faces,
        edges: edges,
        handlePos: handlePos,
      };
    });

    // Exact mathematical measurements on the assembled pyramids.
    const sq0 = base[0], tet = base[1], sq2 = base[2];
    const nSq0Base = faceNormal(sq0.vertices, sq0.faces[0].verts);
    const nSq0Front = faceNormal(sq0.vertices, sq0.faces[2].verts);
    const nSq0Back = faceNormal(sq0.vertices, sq0.faces[3].verts);
    const nSq0Right = faceNormal(sq0.vertices, sq0.faces[4].verts);
    const nTetLeft = faceNormal(tet.vertices, tet.faces[0].verts);
    const nTetFront = faceNormal(tet.vertices, tet.faces[2].verts);
    const nTetBack = faceNormal(tet.vertices, tet.faces[3].verts);
    const nSq2Front = faceNormal(sq2.vertices, sq2.faces[2].verts);
    const nSq2Back = faceNormal(sq2.vertices, sq2.faces[3].verts);

    const volSquare = pyramidVolume(sq0);
    const volTetra = pyramidVolume(tet);

    const dihedralSquareBase = interiorDihedral(nSq0Base, nSq0Front);
    const dihedralSquareSides = interiorDihedral(nSq0Front, nSq0Right);
    const dihedralTetra = interiorDihedral(nTetFront, nTetLeft);

    const summary = {
      count: state.count,
      combined: state.combined,
      gap: state.gap,
      transparent: state.transparent,
      naiveFaces: state.count === 3 ? 10 : 7,
      actualFaces: state.combined ? 5 : (state.count === 3 ? 14 : 9),
      coplanarPlanes: 2,
      dihedralSquareBase: dihedralSquareBase,
      dihedralSquareSides: dihedralSquareSides,
      dihedralTetra: dihedralTetra,
      dihedralSum: dihedralSquareSides + dihedralTetra,
      frontAngleDiff01: angleBetween(nSq0Front, nTetFront),
      backAngleDiff01: angleBetween(nSq0Back, nTetBack),
      frontAngleDiff12: angleBetween(nTetFront, nSq2Front),
      backAngleDiff12: angleBetween(nTetBack, nSq2Back),
      volumeSquare: volSquare,
      volumeTetra: volTetra,
      volumeRatio: volSquare / volTetra,
      totalVolumeInTetras: state.count === 3 ? 5 : 3,
    };

    return {
      pyramids: pyramids,
      summary: summary,
    };
  }

  return {
    SIDE: SIDE,
    H_TETRA: H_TETRA,
    H_SQUARE: H_SQUARE,
    INRADIUS: INRADIUS,
    TILT_ANGLE: TILT_ANGLE,
    VIEW: VIEW,
    DEFAULT_YAW: DEFAULT_YAW,
    DEFAULT_PITCH: DEFAULT_PITCH,
    DEFAULT_ZOOM: DEFAULT_ZOOM,
    DEFAULT_GAP: DEFAULT_GAP,
    GAP_MAX: GAP_MAX,
    ZOOM_MIN: ZOOM_MIN,
    ZOOM_MAX: ZOOM_MAX,
    buildAssembledPyramids: buildAssembledPyramids,
    faceNormal: faceNormal,
    pyramidVolume: pyramidVolume,
    interiorDihedral: interiorDihedral,
    start: start,
    reset: reset,
    setCount: setCount,
    setCombined: setCombined,
    setGap: setGap,
    setTransparent: setTransparent,
    setView: setView,
    project: project,
    geometry: geometry,
    dist: dist,
  };
})();

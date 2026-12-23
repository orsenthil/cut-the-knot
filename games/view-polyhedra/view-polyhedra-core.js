"use strict";

/*
 * View Polyhedra, from Alexander Bogomolny's applet ViewPolyhedra.
 *
 * A polyhedron you can turn. Drag it to rotate, choose one of the five
 * Platonic solids, show it as a frame or as solid faces, add the frame,
 * make the faces see-through, switch perspective on or off, and take a
 * face away (and put it back) by clicking it. The applet reads the solids
 * from .mkk files in a polyhedraModels folder; the same five files are
 * embedded here as text (MODEL_TEXT), because the folder is not part of
 * the archive.
 *
 * The one idea: a solid is a list of vertices plus a list of faces, each
 * face a cycle of vertex numbers. Turning it is a single 3x3 rotation
 * matrix R = Rx*Ry*Rz (PolyhedraGeometry.rot builds exactly this product),
 * and drawing it is a perspective division: each point is multiplied by
 * eye/(eye - z), so the near side grows and the far side shrinks. For all
 * five solids the counts obey Euler's formula, V - E + F = 2.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, ViewPolyhedraCore. A position is plain
 * data (the chosen model, two angles, zoom, the rendering flags and the
 * hidden faces), so it can be saved and handed to the tutor as it is.
 * Functions take a position and return a new one; they never change what
 * they are given.
 */
const ViewPolyhedraCore = (() => {
  /* The page's SVG is 460 by 380; the applet uses half the canvas as its
   * centre and the shorter side as its unit (PolyhedraRenderer.setSize). */
  const VIEW = { width: 460, height: 380 };
  const SIZE_FACTOR = 0.3;          // PolyhedraRenderer's sizef starts at 0.3
  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 2.5;
  const EYE_PERSPECTIVE = 3;        // SetPerspective(true)  -> eye = 3
  const EYE_PARALLEL = 10000;       // SetPerspective(false) -> eye = 10000
  const PITCH_LIMIT = Math.PI / 2 - 0.02;

  /* The five solids from modelList.lst, in a friendly order. */
  const MODEL_NAMES = ["tetrahedron", "cube", "octahedron", "dodecahedron", "icosahedron"];
  const TITLES = {
    tetrahedron: "Tetrahedron",
    cube: "Cube",
    octahedron: "Octahedron",
    dodecahedron: "Dodecahedron",
    icosahedron: "Icosahedron",
  };

  /* The applet's own model files, from
   * cut-the-knot.org/Curriculum/Geometry/Polyhedra/polyhedraModels/ (saved by
   * the Internet Archive). The format: "scale", a scale, the vertex count, the
   * vertices, a group marker, the face count, then each face as its length
   * followed by its vertex numbers. */
  const MODEL_TEXT = {
    tetrahedron: `scale 1
4
0 0 1
0.942809 0 -0.333333
-0.471405 0.816497 -0.333333
-0.471405 -0.816497 -0.333333
1
4
3 0 1 2
3 0 2 3
3 0 3 1
3 1 3 2`,
    cube: `scale 1
8
0 0 1
0.942809 0 0.333333
-0.471405 0.816497 0.333333
-0.471405 -0.816497 0.333333
0.471405 0.816497 -0.333333
0.471405 -0.816497 -0.333333
-0.942809 0 -0.333333
0 0 -1
1
6
4 0 1 4 2
4 0 2 6 3
4 0 3 5 1
4 1 5 7 4
4 2 4 7 6
4 3 6 7 5`,
    octahedron: `scale 1
6
0 0 1
1 0 0
0 1 0
-1 0 0
-0 -1 0
0 0 -1
1
8
3 0 1 2
3 0 2 3
3 0 3 4
3 0 4 1
3 1 4 5
3 1 5 2
3 2 5 3
3 3 5 4`,
    icosahedron: `scale 1
12
0 0 1
0.894427 0 0.447214
0.276393 0.850651 0.447214
-0.723607 0.525731 0.447214
-0.723607 -0.525731 0.447214
0.276393 -0.850651 0.447214
0.723607 0.525731 -0.447214
0.723607 -0.525731 -0.447214
-0.276393 0.850651 -0.447214
-0.894427 0 -0.447214
-0.276393 -0.850651 -0.447214
0 0 -1
1
20
3 0 1 2
3 0 2 3
3 0 3 4
3 0 4 5
3 0 5 1
3 1 5 7
3 1 7 6
3 1 6 2
3 2 6 8
3 2 8 3
3 3 8 9
3 3 9 4
3 4 9 10
3 4 10 5
3 5 10 7
3 6 7 11
3 6 11 8
3 7 10 11
3 8 11 9
3 9 11 10`,
    dodecahedron: `scale 1
20
0.491123 0.356822 0.794654
-0.187592 0.57735 0.794654
-0.607062 0 0.794654
-0.187592 -0.57735 0.794654
0.491123 -0.356822 0.794654
0.794654 -0.57735 0.187592
0.982247 0 -0.187592
0.794654 0.57735 0.187592
0.303531 0.934172 -0.187592
-0.303531 0.934172 0.187592
-0.794654 0.57735 -0.187592
-0.982247 0 0.187592
-0.794654 -0.57735 -0.187592
-0.303531 -0.934172 0.187592
0.303531 -0.934172 -0.187592
0.607062 0 -0.794654
0.187592 0.57735 -0.794654
0.187592 -0.57735 -0.794654
-0.491123 0.356822 -0.794654
-0.491123 -0.356822 -0.794654
1
12
5 5 6 7 0 4
5 9 10 11 2 1
5 11 12 13 3 2
5 6 15 16 8 7
5 5 14 17 15 6
5 8 16 18 10 9
5 10 18 19 12 11
5 12 19 17 14 13
5 17 19 18 16 15
5 0 1 2 3 4
5 7 8 9 1 0
5 4 3 13 14 5`,
  };

  /* ------------------------------------------------------- small helpers */

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross3 = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const length3 = (a) => Math.sqrt(dot3(a, a));
  function normal3(a) {
    const l = length3(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  /* The light is fixed in space; the faces turn under it. The applet's
   * default is light = (-0.2, -0.2, 0.4), normalised in setNew(). */
  const LIGHT = normal3([-0.2, -0.2, 0.4]);

  /* ------------------------------------------------------ 3x3 matrices */

  /** The applet's PolyhedraGeometry.matMul: out[i][j] = sum_k a[i][k] b[k][j]. */
  function matMul(a, b) {
    const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        let sum = 0;
        for (let k = 0; k < 3; k++) sum += a[i][k] * b[k][j];
        out[i][j] = sum;
      }
    }
    return out;
  }

  /**
   * PolyhedraGeometry.rot builds Rx then Ry then Rz and multiplies
   * R = (Rx * Ry) * Rz. Angles are radians.
   */
  function rotationMatrix(rx, ry, rz) {
    const sx = Math.sin(rx), cx = Math.cos(rx);
    const sy = Math.sin(ry), cy = Math.cos(ry);
    const sz = Math.sin(rz || 0), cz = Math.cos(rz || 0);
    const Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
    const Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
    const Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    return matMul(matMul(Rx, Ry), Rz);
  }

  /** The applet's rot(): q[j] = sum_i p[i] * R[i][j]. */
  function applyMatrix(p, R) {
    return [
      p[0] * R[0][0] + p[1] * R[1][0] + p[2] * R[2][0],
      p[0] * R[0][1] + p[1] * R[1][1] + p[2] * R[2][1],
      p[0] * R[0][2] + p[1] * R[1][2] + p[2] * R[2][2],
    ];
  }

  /* ------------------------------------------------------ model loading */

  /*
   * PolyhedraGeometryLoader, transcribed. It reads the scale, then the
   * vertices (keeping one extra point at the end as the centre), then the
   * faces. The centre is the vertex sum divided by the vertex count PLUS ONE
   * (the array length), a quirk of the applet; it changes nothing when the
   * vertices are symmetric about the origin, as all five Platonic solids are.
   */
  function parseModel(text) {
    const t = text.trim().split(/\s+/);
    let at = 0;
    at++;                                   // "scale"
    const scale = Number(t[at++]);
    const count = Number(t[at++]) + 1;       // the applet allocates count+1 points
    const points = [];
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < count - 1; i++) {
      const p = [Number(t[at++]), Number(t[at++]), Number(t[at++])];
      points.push(p);
      sx += p[0]; sy += p[1]; sz += p[2];
    }
    const centre = [sx / count, sy / count, sz / count];
    points.push(centre);
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < 3; j++) {
        points[i][j] = (points[i][j] - centre[j]) / scale;
      }
    }
    at++;                                   // the unused group marker
    const faceCount = Number(t[at++]);
    const faces = [];
    for (let f = 0; f < faceCount; f++) {
      const k = Number(t[at++]);
      const face = [];
      for (let i = 0; i < k; i++) face.push(Number(t[at++]));
      faces.push(face);
    }
    return { points, faces, normals: makeNormals(points, faces) };
  }

  /*
   * PolyhedraGeometry.makeNormals, transcribed in effect. The applet sums a
   * face's vertices into a normal, watches the cross products round the face
   * to catch a face whose winding is inconsistent (none of the five models
   * has one: every face is flat and wound the same way), then, if the normal
   * points towards the origin rather than away, negates it and reverses the
   * face. Finally it normalises. For a convex solid the sum of a face's
   * vertices already points away from the centre, so the result is the
   * outward unit normal.
   */
  function makeNormals(points, faces) {
    return faces.map((face) => {
      const n = [0, 0, 0];
      for (const idx of face) {
        n[0] += points[idx][0];
        n[1] += points[idx][1];
        n[2] += points[idx][2];
      }
      if (dot3(n, n) > 0 && dot3(faceCentre(points, face), n) < 0) {
        n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2];
      }
      return normal3(n);
    });
  }

  function faceCentre(points, face) {
    const c = [0, 0, 0];
    for (const idx of face) {
      c[0] += points[idx][0];
      c[1] += points[idx][1];
      c[2] += points[idx][2];
    }
    return [c[0] / face.length, c[1] / face.length, c[2] / face.length];
  }

  /* Parsed models are pure functions of their text; keep them. */
  const cache = {};
  function model(name) {
    const key = MODEL_TEXT[name] ? name : MODEL_NAMES[0];
    if (!cache[key]) cache[key] = parseModel(MODEL_TEXT[key]);
    return cache[key];
  }

  function modelNames() {
    return MODEL_NAMES.slice();
  }

  function title(name) {
    return TITLES[MODEL_TEXT[name] ? name : MODEL_NAMES[0]];
  }

  /* ---------------------------------------------------------- counting */

  /** Every undirected edge [a, b] of the surface, once, in first-seen order. */
  function edgeList(faces) {
    const seen = {};
    const edges = [];
    for (const face of faces) {
      for (let i = 0; i < face.length; i++) {
        const a = face[i], b = face[(i + 1) % face.length];
        const key = a < b ? a + "," + b : b + "," + a;
        if (!seen[key]) {
          seen[key] = true;
          edges.push(a < b ? [a, b] : [b, a]);
        }
      }
    }
    return edges;
  }

  /** Vertices, edges and faces. */
  function counts(geom) {
    return {
      vertices: geom.points.length - 1,    // the last point is the centre
      edges: edgeList(geom.faces).length,
      faces: geom.faces.length,
    };
  }

  /** V - E + F. It is 2 for every one of the five solids. */
  function euler(geom) {
    const c = counts(geom);
    return c.vertices - c.edges + c.faces;
  }

  /* ----------------------------------------------------------- position */

  /** The position a fresh page starts from. */
  function start(options) {
    const opts = options || {};
    const name = MODEL_TEXT[opts.model] ? opts.model : MODEL_NAMES[0];
    return {
      model: name,
      yaw: opts.yaw !== undefined ? opts.yaw : 0.7,
      pitch: opts.pitch !== undefined ? opts.pitch : -0.5,
      zoom: 1,
      mode: "frame",          // the applet opens on "Frame only"
      frame: false,
      transparent: false,
      perspective: true,      // the page's Perspective parameter defaults to "1"
      hidden: [],
      explored: false,
    };
  }

  /* Every change returns a new position. `explored` marks that the reader
   * has done something, which is how a demo that cannot be won is "finished". */
  function changed(state, patch) {
    const next = {};
    for (const key of Object.keys(state)) next[key] = state[key];
    for (const key of Object.keys(patch)) next[key] = patch[key];
    next.explored = true;
    return next;
  }

  const MODEL_FALLBACK = "tetrahedron";

  function setModel(state, name) {
    if (!MODEL_TEXT[name]) name = MODEL_FALLBACK;
    if (name === state.model) return state;
    return changed(state, { model: name, hidden: [] });
  }

  function setMode(state, mode) {
    if (mode !== "frame" && mode !== "solid") return state;
    return changed(state, { mode });
  }

  function setFrame(state, on) {
    return changed(state, { frame: !!on });
  }

  function setTransparent(state, on) {
    return changed(state, { transparent: !!on });
  }

  function setPerspective(state, on) {
    return changed(state, { perspective: !!on });
  }

  function wrapAngle(a) {
    let x = a % (2 * Math.PI);
    if (x > Math.PI) x -= 2 * Math.PI;
    if (x < -Math.PI) x += 2 * Math.PI;
    return x;
  }

  /** Turn the solid: dx turns it left-right (about Y), dy up-down (about X). */
  function rotate(state, dx, dy) {
    return changed(state, {
      yaw: wrapAngle(state.yaw + dx),
      pitch: clamp(state.pitch + dy, -PITCH_LIMIT, PITCH_LIMIT),
    });
  }

  function zoomBy(state, k) {
    const zoom = clamp(state.zoom * k, ZOOM_MIN, ZOOM_MAX);
    if (zoom === state.zoom) return state;
    return changed(state, { zoom });
  }

  function toggleFace(state, index) {
    const n = model(state.model).faces.length;
    if (!(index >= 0 && index < n)) return state;
    const hidden = state.hidden.indexOf(index) >= 0
      ? state.hidden.filter((i) => i !== index)
      : state.hidden.concat(index).sort((a, b) => a - b);
    return changed(state, { hidden });
  }

  function showAllFaces(state) {
    if (state.hidden.length === 0) return state;
    return changed(state, { hidden: [] });
  }

  function reset(state) {
    return start({ model: state.model });
  }

  /* --------------------------------------------------------- projection */

  /** The signed area of a polygon: positive when it winds the front way. */
  function signedArea(points) {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      twice += a[0] * b[1] - b[0] * a[1];
    }
    return twice / 2;
  }

  /**
   * Turns and projects the solid. The camera sits at z = +eye looking down
   * the -z axis: a point at depth z is multiplied by eye/(eye - z), exactly
   * the applet's -eye/(z - eye) in makePerspective. Near the camera the
   * factor is larger. A face is front-facing when its projected polygon
   * winds the right way (the applet asks the same of the projected normal's
   * z), and `order` lists the faces far to near so the painter's algorithm
   * can draw the back ones first.
   */
  function project(state) {
    const geom = model(state.model);
    const R = rotationMatrix(state.pitch, state.yaw, 0);
    const eye = state.perspective ? EYE_PERSPECTIVE : EYE_PARALLEL;
    const scale = Math.min(VIEW.width, VIEW.height) * SIZE_FACTOR * state.zoom;
    const cx = VIEW.width / 2, cy = VIEW.height / 2;

    const rotated = geom.points.map((p) => applyMatrix(p, R));
    const screen = rotated.map((p) => {
      const factor = eye / (eye - p[2]);
      return {
        x: cx + p[0] * factor * scale,
        y: cy + p[1] * factor * scale,
        z: p[2] * factor,
      };
    });

    const faces = geom.faces.map((face, index) => {
      const normal = applyMatrix(geom.normals[index], R);
      let depth = 0;
      for (const idx of face) depth += screen[idx].z;
      depth /= face.length;
      const points = face.map((idx) => [screen[idx].x, screen[idx].y]);
      const brightness = clamp(dot3(normal, LIGHT), 0.15, 1);
      return {
        index,
        points,
        depth,
        normal,
        front: signedArea(points) > 0,
        brightness,
        hidden: state.hidden.indexOf(index) >= 0,
      };
    });

    const order = faces.map((f) => f.index)
      .sort((a, b) => faces[a].depth - faces[b].depth);

    return {
      model: state.model,
      title: title(state.model),
      counts: counts(geom),
      euler: euler(geom),
      faces,
      order,
      eye,
      scale,
    };
  }

  /* -------------------------------------------------------- hit testing */

  /** Ray casting: is (x, y) inside the polygon [[x, y], ...]? */
  function polygonContains(points, x, y) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const xi = points[i][0], yi = points[i][1];
      const xj = points[j][0], yj = points[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  /**
   * The face under a point, frontmost first, hidden ones included: clicking
   * a face that was taken away puts it back. -1 when no face is under it.
   */
  function faceAt(projection, x, y) {
    const frontToBack = projection.order.slice().reverse();
    for (const index of frontToBack) {
      const face = projection.faces[index];
      if (polygonContains(face.points, x, y)) return index;
    }
    return -1;
  }

  /* ------------------------------------------------------------ words */

  /** One line saying what is shown, with the counts and Euler's sum. */
  function describe(state) {
    const geom = model(state.model);
    const c = counts(geom);
    const hidden = state.hidden.length;
    const parts = [
      title(state.model) + ": " + c.vertices + " vertices, " + c.edges + " edges, " + c.faces + " faces.",
      c.vertices + " - " + c.edges + " + " + c.faces + " = " + euler(geom) + ".",
    ];
    if (hidden) parts.push(hidden === 1 ? "1 face is hidden." : hidden + " faces are hidden.");
    return parts.join(" ");
  }

  return {
    MODEL_NAMES,
    MODEL_TEXT,
    VIEW,
    ZOOM_MIN,
    ZOOM_MAX,
    EYE_PERSPECTIVE,
    EYE_PARALLEL,
    modelNames,
    title,
    model,
    parseModel,
    matMul,
    rotationMatrix,
    applyMatrix,
    edgeList,
    counts,
    euler,
    start,
    setModel,
    setMode,
    setFrame,
    setTransparent,
    setPerspective,
    rotate,
    zoomBy,
    toggleFace,
    showAllFaces,
    reset,
    project,
    polygonContains,
    faceAt,
    describe,
  };
})();

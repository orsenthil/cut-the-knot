#!/usr/bin/env node
"use strict";

/*
 * Logic test for view-polyhedra/view-polyhedra-core.js.
 *
 *   node porting/check-view-polyhedra.mjs
 *
 * What is checked, and how far:
 *  - the five .mkk models are parsed a second time, independently, straight
 *    from PolyhedraGeometryLoader's token reads (scale, centre slot, faces),
 *    including the centre-divided-by-(n+1) quirk, and compared with the core;
 *  - every model is a closed, orientable surface: each edge in exactly two
 *    faces, each directed edge once; faces flat and convex, normals unit
 *    and outward;
 *  - makeNormals transcribed literally (the winding watch included) against
 *    the core, over every face of every model;
 *  - the page's claims for the tetrahedron: 4 vertices, 6 edges, 4 faces,
 *    triangular faces, 3 faces and 3 edges at every vertex, 4 - 6 + 4 = 2;
 *  - Euler's formula V - E + F = 2 for all five, the known counts of each,
 *    and the dual pairs (cube/octahedron, dodecahedron/icosahedron) swapping
 *    vertices with faces; 2E = the sum of all face sides;
 *  - the rotation matrix against a second transcription of
 *    PolyhedraGeometry.rot over a 7x7x7 grid of angles: identity, orthogonal,
 *    determinant 1, the composition order, and distances kept;
 *  - the projection against a second transcription of makePerspective over
 *    every model, a 5x5 angle grid, both eye distances and three zooms;
 *    perspective really magnifies the near side, and eye = 10000 is nearly
 *    parallel;
 *  - the painter's order (far to near), front-facing test, brightness range,
 *    and the face under a point (every front face's middle, outside points,
 *    hidden faces still findable);
 *  - the position operations: copy-on-write, toggling a face twice, model
 *    changes clearing hidden faces, clamped zoom and pitch, wrapping yaw,
 *    reset.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("view-polyhedra/view-polyhedra-core.js", "ViewPolyhedraCore");

const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearV = (p, q, tol = 1e-7) =>
  !!p && !!q && near(p[0], q[0], tol) && near(p[1], q[1], tol) && near(p[2], q[2], tol);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* The known counts of the Platonic solids, from the mathematics, not the
 * applet: V, E, F. */
const KNOWN = {
  tetrahedron: { vertices: 4, edges: 6, faces: 4 },
  cube: { vertices: 8, edges: 12, faces: 6 },
  octahedron: { vertices: 6, edges: 12, faces: 8 },
  dodecahedron: { vertices: 20, edges: 30, faces: 12 },
  icosahedron: { vertices: 12, edges: 30, faces: 20 },
};

/* =============================================== 1. the models, a second time */

/*
 * PolyhedraGeometryLoader.loadObj, literally: readScale() takes two tokens
 * and keeps nval; makePoints() reads the vertex count n, allocates n+1
 * points, reads n vertices into slots 0..n-1 summing them, puts the sum
 * divided by the ARRAY LENGTH (n+1) in the last slot, then subtracts that
 * centre from every slot and divides by the scale; makeIndices() skips one
 * token, reads the face count, then each face as a length and its indices.
 */
function jParse(text) {
  const tok = text.trim().split(/\s+/);
  let at = 0;
  const num = () => Number(tok[at++]);
  at++;                                   // "scale"
  const scale = num();
  const n = num();
  const pts = [];
  let sx = 0, sy = 0, sz = 0;
  for (let k = 0; k < n; k++) {
    const x = num(), y = num(), z = num();
    pts.push([x, y, z]);
    sx += x; sy += y; sz += z;
  }
  const centre = [sx / (n + 1), sy / (n + 1), sz / (n + 1)];
  pts.push(centre);
  for (let k = 0; k <= n; k++) {
    for (let j = 0; j < 3; j++) pts[k][j] = (pts[k][j] - centre[j]) / scale;
  }
  at++;                                   // the group marker
  const m = num();
  const faces = [];
  for (let f = 0; f < m; f++) {
    const count = num();
    const face = [];
    for (let k = 0; k < count; k++) face.push(num());
    faces.push(face);
  }
  return { points: pts, faces };
}

/* makeNormals, literally, including the applet's winding watch: sum the
 * vertices into a normal; walk the face's cross products and if their sign
 * against the normal ever changes, replace the normal with one triangle's
 * cross product and stop; if the normal then points at the origin, turn it
 * round and reverse the face; normalise. */
function jNormals(g, windings) {
  const normals = [];
  for (const face0 of g.faces) {
    const face = face0.slice();
    let n = [0, 0, 0];
    for (const idx of face) {
      n[0] += g.points[idx][0];
      n[1] += g.points[idx][1];
      n[2] += g.points[idx][2];
    }
    const sum = n.slice();
    let last = null;
    for (let i = 0; i < face.length; i++) {
      const a = g.points[face[i]];
      const b = g.points[face[(i + 1) % face.length]];
      const c = g.points[face[(i + 2) % face.length]];
      const cr = cross(sub(b, a), sub(c, a));
      const negative = dot(cr, n) < 0;
      if (last === null) {
        last = negative;
      } else if (last !== negative) {
        windings.inconsistent++;
        const i2 = Math.round(face.length / 3) * 2;
        const i3 = Math.round(face.length / 3);
        const A = g.points[face[0]], B = g.points[face[i2]], D = g.points[face[i3]];
        n = cross(sub(B, A), sub(D, A));
        break;
      }
    }
    if (dot(sum, n) < 0) {
      n = [-n[0], -n[1], -n[2]];
      face.reverse();
      windings.flipped++;
    }
    normals.push(unit(n));
  }
  return normals;
}

const windings = { inconsistent: 0, flipped: 0 };
for (const name of C.MODEL_NAMES) {
  const text = C.MODEL_TEXT[name];
  check(`${name}: a model text is embedded`, typeof text === "string" && text.length > 0);
  const j = jParse(text);
  const g = C.model(name);
  check(`${name}: the core parses the same vertex count`,
    g.points.length === j.points.length, `expected ${j.points.length}, got ${g.points.length}`);
  check(`${name}: the centre is the origin in both`,
    nearV(g.points[g.points.length - 1], [0, 0, 0]) && nearV(j.points[j.points.length - 1], [0, 0, 0]));
  let samePoints = true;
  for (let i = 0; i < j.points.length; i++) if (!nearV(g.points[i], j.points[i])) samePoints = false;
  check(`${name}: every parsed point matches the second transcription`, samePoints);
  check(`${name}: the faces match`,
    JSON.stringify(g.faces) === JSON.stringify(j.faces));
  const jn = jNormals(j, windings);
  let sameNormals = true;
  for (let i = 0; i < jn.length; i++) if (!nearV(g.normals[i], jn[i])) sameNormals = false;
  check(`${name}: every normal matches the literal makeNormals`, sameNormals);
}

check("the winding watch never had to fire on any face (all are flat and consistent)",
  windings.inconsistent === 0, `${windings.inconsistent} faces were inconsistent`);
check("the literal makeNormals never had to reverse a face",
  windings.flipped === 0, `${windings.flipped} faces were flipped`);

/* The centre quirk, on a model whose vertices do not sum to zero: the centre
 * is the sum divided by n+1, so afterwards the vertices' mean is not zero. */
{
  const synthetic = "scale 2\n2\n1 0 0\n3 0 0\n1\n1\n2 0 1";
  const g = C.parseModel(synthetic);
  const mean = (g.points[0][0] + g.points[1][0]) / 2;
  check("the loader divides the centre by n+1 (the array length), not n",
    near(mean, 1 / 3), `the vertices' mean x is ${mean}, expected 1/3`);
  check("the centre slot itself ends at the origin", nearV(g.points[2], [0, 0, 0]));
}

/* ======================================== 2. the surfaces are real surfaces */

for (const name of C.MODEL_NAMES) {
  const g = C.model(name);
  const directed = new Map();
  const undirected = new Map();
  for (const face of g.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i], b = face[(i + 1) % face.length];
      directed.set(a + ">" + b, (directed.get(a + ">" + b) || 0) + 1);
      const key = a < b ? a + "," + b : b + "," + a;
      undirected.set(key, (undirected.get(key) || 0) + 1);
    }
  }
  check(`${name}: every edge is shared by exactly two faces`,
    [...undirected.values()].every((v) => v === 2));
  check(`${name}: every edge runs once each way round (closed and orientable)`,
    [...directed.values()].every((v) => v === 1) &&
    [...undirected.keys()].every((k) => {
      const [a, b] = k.split(",");
      return directed.get(a + ">" + b) === 1 && directed.get(b + ">" + a) === 1;
    }));
  check(`${name}: every vertex belongs to a face`,
    new Set(g.faces.flat()).size === g.points.length - 1);

  let flat = true, convexWinding = true, outward = true, unitNormals = true, parallel = true;
  for (let f = 0; f < g.faces.length; f++) {
    const face = g.faces[f];
    const a = g.points[face[0]];
    const u = sub(g.points[face[1]], a);
    const v = sub(g.points[face[2]], a);
    const n = cross(u, v);
    const nl = len(n) || 1;
    for (const idx of face) {
      if (Math.abs(dot(n, sub(g.points[idx], a))) / nl > 1e-5) flat = false;
    }
    // a convex face: every corner turns the same way round the face plane
    for (let i = 0; i < face.length; i++) {
      const p = g.points[face[i]];
      const q = g.points[face[(i + 1) % face.length]];
      const r = g.points[face[(i + 2) % face.length]];
      if (dot(cross(sub(q, p), sub(r, q)), n) <= 0) convexWinding = false;
    }
    const centre = [0, 0, 0];
    for (const idx of face) {
      centre[0] += g.points[idx][0] / face.length;
      centre[1] += g.points[idx][1] / face.length;
      centre[2] += g.points[idx][2] / face.length;
    }
    if (dot(centre, g.normals[f]) <= 0) outward = false;
    if (Math.abs(len(g.normals[f]) - 1) > 1e-6) unitNormals = false;
    // the normal lies along the line from the centre to the face's middle
    if (len(cross(unit(centre), g.normals[f])) > 1e-3) parallel = false;
  }
  check(`${name}: every face is flat`, flat);
  check(`${name}: every face is convex`, convexWinding);
  check(`${name}: every normal points outwards from the centre`, outward);
  check(`${name}: every normal is a unit vector`, unitNormals);
  check(`${name}: every normal is parallel to the face's radius`, parallel);
}

/* ============================================ 3. the counts and the claims */

for (const name of C.MODEL_NAMES) {
  const g = C.model(name);
  const c = C.counts(g);
  check(`${name}: counts ${c.vertices}/${c.edges}/${c.faces} match the known solid`,
    c.vertices === KNOWN[name].vertices && c.edges === KNOWN[name].edges &&
    c.faces === KNOWN[name].faces,
    `expected ${JSON.stringify(KNOWN[name])}, got ${JSON.stringify(c)}`);
  check(`${name}: V - E + F = 2`, C.euler(g) === 2, `got ${C.euler(g)}`);
  const sides = g.faces.reduce((s, f) => s + f.length, 0);
  check(`${name}: 2E equals the sum of all face sides`, 2 * c.edges === sides);
  check(`${name}: every face has the same number of sides`,
    g.faces.every((f) => f.length === g.faces[0].length));
}

/* The tetrahedron page's claims, one by one. */
{
  const g = C.model("tetrahedron");
  const c = C.counts(g);
  const faceAtVertex = new Array(c.vertices).fill(0);
  const edgesAtVertex = new Array(c.vertices).fill(0);
  for (const face of g.faces) for (const idx of face) faceAtVertex[idx]++;
  for (const [a, b] of C.edgeList(g.faces)) { edgesAtVertex[a]++; edgesAtVertex[b]++; }
  check("the page: tetrahedron has 4 vertices, 6 edges, 4 faces",
    c.vertices === 4 && c.edges === 6 && c.faces === 4, JSON.stringify(c));
  check("the page: all tetrahedron faces are triangular",
    g.faces.every((f) => f.length === 3));
  check("the page: at every tetrahedron vertex meet three faces and three edges",
    faceAtVertex.every((n) => n === 3) && edgesAtVertex.every((n) => n === 3));
  check("the page: 4 - 6 + 4 = 2", 4 - 6 + 4 === C.euler(g));
}

/* The dual pairs swap vertices and faces and keep the edges. */
for (const [a, b] of [["cube", "octahedron"], ["dodecahedron", "icosahedron"]]) {
  const ca = C.counts(C.model(a));
  const cb = C.counts(C.model(b));
  check(`${a} and ${b} are duals: vertices and faces swapped, edges shared`,
    ca.vertices === cb.faces && ca.faces === cb.vertices && ca.edges === cb.edges,
    `${JSON.stringify(ca)} vs ${JSON.stringify(cb)}`);
}
{
  const t = C.counts(C.model("tetrahedron"));
  check("the tetrahedron is its own dual", t.vertices === t.faces);
}

/* ============================================== 4. the rotation matrix */

/* PolyhedraGeometry.rot, a second time: the three matrices written out, and
 * R = (Rx * Ry) * Rz. */
function jMul(a, b) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    out.push([]);
    for (let j = 0; j < 3; j++) {
      let sum = 0;
      for (let k = 0; k < 3; k++) sum += a[i][k] * b[k][j];
      out[i].push(sum);
    }
  }
  return out;
}
function jRotation(rx, ry, rz) {
  const S = Math.sin, K = Math.cos;
  const Rx = [[1, 0, 0], [0, K(rx), -S(rx)], [0, S(rx), K(rx)]];
  const Ry = [[K(ry), 0, S(ry)], [0, 1, 0], [-S(ry), 0, K(ry)]];
  const Rz = [[K(rz), -S(rz), 0], [S(rz), K(rz), 0], [0, 0, 1]];
  return jMul(jMul(Rx, Ry), Rz);
}
function jApply(p, R) {
  const q = [0, 0, 0];
  for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) q[j] += p[k] * R[k][j];
  return q;
}

const ANGLES = [-Math.PI, -Math.PI / 2, -1.1, 0, 0.4, Math.PI / 2, Math.PI];
{
  let same = true, orthogonal = true, detOne = true, period = true, order = true;
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (const rx of ANGLES) {
    for (const ry of ANGLES) {
      for (const rz of ANGLES) {
        const R = C.rotationMatrix(rx, ry, rz);
        const J = jRotation(rx, ry, rz);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!near(R[i][j], J[i][j], 1e-12)) same = false;
        // R * R transposed is the identity
        const P = jMul(R, [0, 1, 2].map((i) => [R[0][i], R[1][i], R[2][i]]));
        for (let i = 0; i < 9; i++) if (!near(P[Math.floor(i / 3)][i % 3], I[i], 1e-12)) orthogonal = false;
        const det = R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1])
          - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0])
          + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
        if (!near(det, 1, 1e-12)) detOne = false;
        // one full turn is no turn
        const E = C.rotationMatrix(rx + 2 * Math.PI, ry, rz);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!near(E[i][j], R[i][j], 1e-12)) period = false;
        // a row vector turns by Rx, then Ry, then Rz
        const p = [0.3, -0.7, 1.1];
        const stepwise = jApply(jApply(jApply(p, jRotation(rx, 0, 0)), jRotation(0, ry, 0)), jRotation(0, 0, rz));
        if (!nearV(C.applyMatrix(p, R), stepwise, 1e-12)) order = false;
      }
    }
  }
  check("the rotation matrix matches the second transcription over 7x7x7 angles", same);
  check("every rotation matrix is orthogonal over 7x7x7 angles", orthogonal);
  check("every rotation has determinant 1", detOne);
  check("adding 2 pi to an angle changes nothing", period);
  check("R = Rx Ry Rz applied as Rx, then Ry, then Rz to a row vector", order);
  check("the zero rotation is the identity",
    nearV(jApply([1, 2, 3], C.rotationMatrix(0, 0, 0)), [1, 2, 3], 1e-15));
}

/* Turning keeps every length: all pairs of vertices, a spread of angles. */
{
  let kept = true;
  const turns = [[0.3, -0.4, 0], [1.2, 0.7, 0], [-2.1, 1.4, 0], [Math.PI / 2, Math.PI / 3, 0]];
  for (const name of C.MODEL_NAMES) {
    const g = C.model(name);
    for (const [rx, ry, rz] of turns) {
      const R = C.rotationMatrix(rx, ry, rz);
      const turned = g.points.map((p) => C.applyMatrix(p, R));
      for (let i = 0; i + 1 < turned.length; i++) {
        for (let j = i + 1; j < turned.length; j++) {
          if (!near(len(sub(turned[i], turned[j])), len(sub(g.points[i], g.points[j])), 1e-9)) kept = false;
        }
      }
    }
  }
  check("turning keeps every distance between the points", kept);
}

/* Matrix products: associative, and the identity does nothing. */
{
  const random = rng(7);
  const mat = () => [[random(), random(), random()], [random(), random(), random()], [random(), random(), random()]];
  let assoc = true;
  for (let t = 0; t < 50; t++) {
    const A = mat(), B = mat(), D = mat();
    const left = jMul(jMul(A, B), D);
    const right = jMul(A, jMul(B, D));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!near(left[i][j], right[i][j], 1e-12)) assoc = false;
  }
  check("matrix multiplication is associative on 50 random triples", assoc);
  const A = mat();
  check("the identity matrix does nothing", JSON.stringify(C.matMul(A, [[1, 0, 0], [0, 1, 0], [0, 0, 1]])) ===
    JSON.stringify(A.map((row) => row.map((v) => v))));
}

/* ================================================= 5. the projection */

/*
 * PolyhedraRenderer.makePerspective, a second time: turn every point about
 * the centre (the last point), then factor = -eye/(z-eye) and
 * screen = wd/2 + point*factor*size*sizef.
 */
function jProject(state, g) {
  const R = jRotation(state.pitch, state.yaw, 0);
  const pts = g.points.map((p) => p.slice());
  const centre = pts[pts.length - 1].slice();
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < 3; k++) pts[i][k] -= centre[k];
    const q = jApply(pts[i], R);
    for (let k = 0; k < 3; k++) pts[i][k] = q[k] + centre[k];
  }
  const eye = state.perspective ? 3 : 10000;
  const sizef = 0.3 * state.zoom;
  const size = Math.min(460, 380);
  const wd2 = 230, hd2 = 190;
  return pts.map((p) => {
    const factor = -eye / (p[2] - eye);
    return {
      x: wd2 + p[0] * factor * size * sizef,
      y: hd2 + p[1] * factor * size * sizef,
      z: p[2] * factor,
      factor,
    };
  });
}

{
  let same = true, depthSame = true, frontSame = true, orderOk = true;
  let compared = 0;
  const ANGLE_GRID = [-1.2, -0.6, 0, 0.6, 1.2];
  for (const name of C.MODEL_NAMES) {
    const g = C.model(name);
    for (const pitch of ANGLE_GRID) {
      for (const yaw of ANGLE_GRID) {
        for (const perspective of [true, false]) {
          for (const zoom of [0.5, 1, 2.5]) {
            const state = {
              model: name, pitch, yaw, zoom, perspective,
              mode: "solid", frame: false, transparent: false, hidden: [], explored: false,
            };
            const P = C.project(state);
            const J = jProject(state, g);
            compared++;
            for (let f = 0; f < g.faces.length; f++) {
              const face = g.faces[f];
              for (let i = 0; i < face.length; i++) {
                const a = P.faces[f].points[i];
                const b = J[face[i]];
                if (!near(a[0], b.x, 1e-9) || !near(a[1], b.y, 1e-9)) same = false;
              }
              let depth = 0;
              for (const idx of face) depth += J[idx].z;
              depth /= face.length;
              if (!near(P.faces[f].depth, depth, 1e-9)) depthSame = false;
              const R = jRotation(pitch, yaw, 0);
              const n = jApply(g.normals[f], R);
              if (!near(P.faces[f].brightness,
                Math.max(0.15, Math.min(1, dot(n, unit([-0.2, -0.2, 0.4])))), 1e-9)) same = false;
              // the projected winding's sign is the applet's perspective-normal test
              const area = signedArea(P.faces[f].points);
              if ((area > 0) !== P.faces[f].front) frontSame = false;
              // and for a convex solid it agrees with "the camera sees this side"
              const centre = face.reduce((s, idx) => {
                const q = jApply(g.points[idx], R);
                return [s[0] + q[0] / face.length, s[1] + q[1] / face.length, s[2] + q[2] / face.length];
              }, [0, 0, 0]);
              const toCamera = unit([-centre[0], -centre[1], (state.perspective ? 3 : 10000) - centre[2]]);
              const geometric = dot(n, toCamera);
              if (Math.abs(geometric) > 0.05 && (geometric > 0) !== P.faces[f].front) frontSame = false;
            }
            for (let i = 1; i < P.order.length; i++) {
              if (P.faces[P.order[i - 1]].depth > P.faces[P.order[i]].depth) orderOk = false;
            }
          }
        }
      }
    }
  }
  check(`the projection matches makePerspective over ${compared} views`, same);
  check("every face's depth is the average projected z", depthSame);
  check("a face is front-facing exactly when its projected polygon winds the front way",
    frontSame);
  check("the painter's order runs far to near (ascending z)", orderOk);
}

/* The screen winding agrees with the solid's own outward normal: the sign of
 * the projected area is the sign of normal . (camera - face centre). */
function signedArea(points) {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    twice += a[0] * b[1] - b[0] * a[1];
  }
  return twice / 2;
}

/* Perspective really magnifies the near side, and eye = 10000 is almost flat. */
{
  const state = {
    model: "cube", pitch: 0.4, yaw: 0.7, zoom: 1, perspective: true,
    mode: "solid", frame: false, transparent: false, hidden: [], explored: false,
  };
  const g = C.model("cube");
  const J = jProject(state, g);
  const turned = g.points.map((p) => jApply(p, jRotation(state.pitch, state.yaw, 0)));
  // the applet's factor, -eye/(z-eye), for each turned vertex
  let magnifies = true;
  for (let i = 0; i < g.points.length - 1; i++) {
    if (!near(J[i].factor, -3 / (turned[i][2] - 3), 1e-12)) magnifies = false;
  }
  check("the perspective factor is eye/(eye - z)", magnifies);
  const factors = J.slice(0, -1).map((p) => p.factor);
  check("perspective makes the near side bigger than the far side",
    Math.max(...factors) > Math.min(...factors) * 1.2,
    `${Math.min(...factors)} .. ${Math.max(...factors)}`);

  const flatState = { ...state, perspective: false };
  const F = jProject(flatState, g);
  check("eye = 10000 is nearly a parallel projection",
    F.every((p) => Math.abs(p.factor - 1) < 2e-3),
    `factors ${Math.min(...F.map((p) => p.factor))} .. ${Math.max(...F.map((p) => p.factor))}`);

  const P = C.project({ ...state, perspective: false });
  check("a parallel view still puts the solid on screen",
    P.faces.every((f) => f.points.every(([x, y]) => x > 0 && x < 460 && y > 0 && y < 380)));
}

/* ================================================ 6. finding the face under a point */

{
  let centresOk = true, outsideOk = true, hiddenOk = true;
  for (const name of C.MODEL_NAMES) {
    for (const [pitch, yaw] of [[-0.5, 0.7], [0.3, -1.1], [1, 2]]) {
      const state = {
        model: name, pitch, yaw, zoom: 1, perspective: true,
        mode: "solid", frame: false, transparent: false, hidden: [], explored: false,
      };
      const P = C.project(state);
      for (const face of P.faces) {
        if (!face.front) continue;
        const n = face.points.length;
        const cx = face.points.reduce((s, p) => s + p[0], 0) / n;
        const cy = face.points.reduce((s, p) => s + p[1], 0) / n;
        if (C.faceAt(P, cx, cy) !== face.index) centresOk = false;
      }
      if (C.faceAt(P, -100, -100) !== -1) outsideOk = false;
      // hiding a front face and asking again still finds it (so it can be put back)
      const front = P.faces.find((f) => f.front);
      if (front) {
        const n = front.points.length;
        const cx = front.points.reduce((s, p) => s + p[0], 0) / n;
        const cy = front.points.reduce((s, p) => s + p[1], 0) / n;
        const hiddenState = C.toggleFace(state, front.index);
        if (C.faceAt(C.project(hiddenState), cx, cy) !== front.index) hiddenOk = false;
      }
    }
  }
  check("every front face finds itself under its own middle", centresOk);
  check("a point outside the picture finds no face", outsideOk);
  check("a hidden face is still found, so it can be put back", hiddenOk);
}

/* ===================================================== 7. the position */

{
  const s = C.start();
  check("a fresh position starts on the tetrahedron, frame only, perspective on",
    s.model === "tetrahedron" && s.mode === "frame" && s.perspective === true &&
    s.hidden.length === 0 && s.zoom === 1);

  const hidden = C.toggleFace(s, 2);
  check("toggling a face hides it", hidden.hidden.indexOf(2) >= 0);
  check("the original position is unchanged (copy-on-write)",
    s.hidden.length === 0 && hidden !== s);
  check("toggling it again shows it", C.toggleFace(hidden, 2).hidden.length === 0);
  check("an out-of-range face is ignored", C.toggleFace(s, 99) === s);
  check("hiding two faces keeps the list sorted",
    JSON.stringify(C.toggleFace(C.toggleFace(s, 3), 1).hidden) === "[1,3]");
  check("showing all faces clears the hidden ones",
    C.showAllFaces(C.toggleFace(s, 2)).hidden.length === 0);

  check("a model change starts its faces all shown",
    C.setModel(C.toggleFace(s, 2), "cube").hidden.length === 0);
  check("an unknown model falls back to the first",
    C.setModel(s, "pyramid").model === "tetrahedron");

  const turned = C.rotate(s, 1, 1);
  check("turning marks the picture explored", turned.explored === true && s.explored === false);
  check("a full turn of the yaw comes back to the same place",
    near(C.rotate(C.rotate(s, Math.PI, 0), Math.PI, 0).yaw, s.yaw, 1e-12));
  check("the pitch cannot go over the top",
    Math.abs(C.rotate(s, 0, 100).pitch) < Math.PI / 2);

  check("zooming in stops at the maximum",
    C.zoomBy(C.zoomBy(s, 100), 100).zoom === C.ZOOM_MAX);
  check("zooming out stops at the minimum",
    C.zoomBy(C.zoomBy(s, 0.001), 0.001).zoom === C.ZOOM_MIN);

  const solid = C.setMode(s, "solid");
  check("choosing Solid changes the mode", solid.mode === "solid" && s.mode === "frame");
  check("Frame and Transparent can be set", C.setFrame(s, true).frame === true &&
    C.setTransparent(s, true).transparent === true);
  check("Perspective can be turned off", C.setPerspective(s, false).perspective === false);
  check("reset keeps the model but drops the hidden faces and the turn",
    (() => {
      const r = C.reset(C.toggleFace(C.rotate(s, 1, 1), 0));
      return r.model === s.model && r.hidden.length === 0 && r.yaw === C.start().yaw;
    })());

  const words = C.describe(C.start());
  check("the description names the solid, its counts and Euler's sum",
    words.indexOf("Tetrahedron") === 0 && words.indexOf("4 vertices") > 0 &&
    words.indexOf("4 - 6 + 4 = 2") > 0, words);
}

done("view-polyhedra");

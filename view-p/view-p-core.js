"use strict";

/*
 * Möbius Strip Viewer: the geometry behind Alexander Bogomolny's applet ViewP.
 *
 * The applet draws a strip of paper whose ends are joined after H half turns:
 * H = 0 is a plain ring, H = 1 the Möbius band (one side, one edge), H = 2 a
 * band twisted twice (two sides, two edges), and so on. N patches run along
 * the strip, M across it, the width is L, and the shape can be spun.
 *
 * The one idea the code relies on: every point of the strip is
 *
 *   phi = 2*pi*i/N         the angle around the axis
 *   t   = pi*H*i/N         the twist at that angle (half of phi when H = 1)
 *   u   = (L/M)*j - L/2    the position across the strip
 *   rho = R/2 + u*sin(t)
 *   (x, y, z) = (R*rho*cos(phi), R*rho*sin(phi), R*u*cos(t))
 *
 * and the last column of patches is glued to the first with j -> M-j when H
 * is odd, j -> j when it is even. That flip is the whole of one-sidedness.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ViewPCore, so the page loads it with a
 * plain <script> and porting/check-view-p.mjs loads it in Node. The position
 * is plain data, and functions return new data instead of changing what they
 * are given.
 */
const ViewPCore = (() => {
  const R = 1;                      // ViewP.R
  const EYE = 3;                    // PRenderer.eye, on the +z axis
  const SIZE_FACTOR = 0.3;           // ViewP.SetData: setSizeFactor(0.3f)
  const LIGHT = [-0.2, -0.2, 0.4];   // PRenderer's light, before normalising

  /*
   * The applet's controls, from ViewP.makeControlElements:
   *   #Half turns  SpinnerNumberModel(1, 0, 10, 1)
   *   #N           SpinnerNumberModel(25, 5, 200, 5)
   *   #M           SpinnerNumberModel(1, 1, 10, 1)
   *   width        JScrollBar(value 50, extent 10, min 10, max 300), L = value/100
   */
  const RANGES = {
    H: { min: 0, max: 10, step: 1 },
    N: { min: 5, max: 200, step: 5 },
    M: { min: 1, max: 10, step: 1 },
    L: { min: 0.1, max: 3, step: 0.01 },
    sizeFactor: { min: 0.05, max: 1.5 },
  };
  const DEFAULTS = { H: 1, N: 25, M: 1, L: 0.5 };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** The four options, clamped to the applet's ranges. */
  function options(input) {
    const src = input || {};
    const pick = (key) => (src[key] === undefined ? DEFAULTS[key] : Number(src[key]));
    return {
      H: Math.round(clamp(pick("H"), RANGES.H.min, RANGES.H.max)),
      N: Math.round(clamp(pick("N"), RANGES.N.min, RANGES.N.max)),
      M: Math.round(clamp(pick("M"), RANGES.M.min, RANGES.M.max)),
      L: clamp(pick("L"), RANGES.L.min, RANGES.L.max),
    };
  }

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  function crossInto(out, a, b) {
    out[0] = a[1] * b[2] - a[2] * b[1];
    out[1] = a[2] * b[0] - a[0] * b[2];
    out[2] = a[0] * b[1] - a[1] * b[0];
    return out;
  }

  /*
   * PGeometry.makeNormals, including its odd orientation loop. The loop
   * compares the previous "is the normal pointing inward" Boolean with a new
   * one; since each is a fresh `new Boolean(...)`, the two are never the same
   * reference, so from the second edge on the applet always recomputes the
   * normal from vertices 0, n/3 and 2n/3 and stops. It then flips a face whose
   * normal points toward the origin and reverses that face's indices.
   */
  function makeNormals(points, faces) {
    const normals = [];
    for (const face of faces) {
      const avg = [0, 0, 0];
      for (const v of face) for (let c = 0; c < 3; c++) avg[c] += points[v][c];
      const n = face.length;
      const normal = [0, 0, 0];
      for (let l = 0; l < n; l++) {
        const a = points[face[l]];
        const b = points[face[(l + 1) % n]];
        const c = points[face[(l + 2) % n]];
        crossInto(normal, sub(b, a), sub(c, b));
        if (l >= 1) {
          // Java does the division in ints first: round((int)(n / 3)).
          const third = Math.trunc(n / 3);
          const p = points[face[0]];
          const q = points[face[third]];
          const r = points[face[2 * third]];
          crossInto(normal, sub(q, p), sub(r, q));
          break;
        }
      }
      if (dot3(avg, normal) < 0) {
        normal[0] = -normal[0];
        normal[1] = -normal[1];
        normal[2] = -normal[2];
        face.reverse();
      }
      const len = Math.sqrt(dot3(normal, normal));
      normals.push([normal[0] / len, normal[1] / len, normal[2] / len]);
    }
    return normals;
  }

  /**
   * ViewP.GetGeoData: the strip's points and quad faces, with the applet's
   * normals. points has N*(M+1)+1 entries; the last one is at the origin and
   * no face uses it (the applet keeps it as the rotation pivot).
   */
  function surface(input) {
    const o = options(input);
    const n = o.N, m = o.M, h = o.H, l = o.L;
    const rows = m + 1;
    const grid = n * rows;
    const points = new Array(grid + 1);
    const phiStep = (2 * Math.PI) / n;   // PGeometry L5
    const twistStep = (Math.PI * h) / n; // L6
    const across = l / m;                // L7
    points[grid] = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const phi = phiStep * i;
      const t = twistStep * i;
      const sinT = Math.sin(t);
      const cosT = Math.cos(t);
      for (let j = 0; j < rows; j++) {
        const u = across * j - l / 2;
        const rho = R / 2 + u * sinT;
        points[i * rows + j] = [R * Math.cos(phi) * rho, R * Math.sin(phi) * rho, R * u * cosT];
      }
    }
    const faces = [];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      for (let j = 0; j < m; j++) {
        if (i === n - 1 && h % 2 === 1) {
          // The applet's seam flip: the last ring joins the first upside down.
          faces.push([i * rows + j, i * rows + j + 1, next * rows + (m - j - 1), next * rows + (m - j)]);
        } else {
          faces.push([i * rows + j, i * rows + j + 1, next * rows + j + 1, next * rows + j]);
        }
      }
    }
    const normals = makeNormals(points, faces);
    return { points, faces, normals, options: o };
  }

  /* ------------------------------------------------------------- matrices */

  function identity() {
    return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  }

  /** PGeometry.matMul: out[i][j] = sum_k a[i][k] * b[k][j]. */
  function matMul(a, b) {
    const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        let sum = 0;
        for (let k = 0; k < 3; k++) sum += a[i][k] * b[k][j];
        out[i][j] = sum;
      }
    }
    return out;
  }

  /** PGeometry.rot's matrix: Rx(ax) * Ry(ay) * Rz(az). */
  function rotationMatrix(angles) {
    const ax = angles[0], ay = angles[1], az = angles[2];
    const sx = Math.sin(ax), cx = Math.cos(ax);
    const sy = Math.sin(ay), cy = Math.cos(ay);
    const sz = Math.sin(az), cz = Math.cos(az);
    const rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
    const ry = [[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]];
    const rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    return matMul(matMul(rx, ry), rz);
  }

  /** A vector times the matrix, as PGeometry.rot does it: v' = v . M. */
  function rotateVector(v, matrix) {
    return [
      v[0] * matrix[0][0] + v[1] * matrix[1][0] + v[2] * matrix[2][0],
      v[0] * matrix[0][1] + v[1] * matrix[1][1] + v[2] * matrix[2][1],
      v[0] * matrix[0][2] + v[1] * matrix[1][2] + v[2] * matrix[2][2],
    ];
  }

  /** PGeometry.rot: every point but the last turns about the last point. */
  function rotatePoints(points, matrix) {
    const last = points[points.length - 1];
    return points.map((p, i) => {
      if (i === points.length - 1) return [p[0], p[1], p[2]];
      const q = rotateVector(sub(p, last), matrix);
      return [q[0] + last[0], q[1] + last[1], q[2] + last[2]];
    });
  }

  function normalize3(v) {
    const len = Math.sqrt(dot3(v, v));
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  /** PRenderer's light, normalised as setNew does. */
  function light() {
    return normalize3(LIGHT);
  }

  /* ----------------------------------------------------------- projection */

  /**
   * PRenderer.makePerspective: f = -eye/(z - eye), then
   * (int)(w/2 + x*f*size*sizef), (int)(h/2 + y*f*size*sizef).
   */
  function project(points, view, sizeFactor) {
    const width = view && view.width !== undefined ? view.width : 480;
    const height = view && view.height !== undefined ? view.height : 400;
    const wd2 = Math.trunc(width / 2);
    const hd2 = Math.trunc(height / 2);
    const size = Math.min(width, height);
    const scale = size * (sizeFactor === undefined ? SIZE_FACTOR : sizeFactor);
    return points.map((p) => {
      const f = -EYE / (p[2] - EYE);
      return [Math.trunc(wd2 + p[0] * f * scale), Math.trunc(hd2 + p[1] * f * scale)];
    });
  }

  /**
   * The z of the cross product (B-A) x (C-B) of a projected face, i.e. the
   * persnormal the applet uses to decide which way a patch is turned. Only its
   * sign matters (the applet normalises the 3-vector, so z becomes +/-1).
   */
  function faceNormalZ(polygon) {
    if (polygon.length < 3) return 0;
    const a = polygon[0], b = polygon[1], c = polygon[2];
    const d1x = b[0] - a[0], d1y = b[1] - a[1];
    const d2x = c[0] - b[0], d2y = c[1] - b[1];
    return d1x * d2y - d1y * d2x;
  }

  /**
   * Everything the page draws for one view: the rotated points and normals,
   * the projected points, and per face its outline, depth (average z), turn
   * (sign of faceNormalZ) and brightness (the applet's dot(normal, light)).
   */
  function scene(surf, matrix, view, sizeFactor) {
    const m = matrix || identity();
    const points = rotatePoints(surf.points, m);
    const normals = surf.normals.map((n) => rotateVector(n, m));
    const projected = project(points, view, sizeFactor);
    const lightDir = light();
    const faces = surf.faces.map((face, k) => {
      const polygon = face.map((idx) => projected[idx]);
      let z = 0;
      for (const idx of face) z += points[idx][2];
      return {
        index: k,
        face,
        polygon,
        depth: z / face.length,
        turn: Math.sign(faceNormalZ(polygon)),
        brightness: dot3(normals[k], lightDir),
      };
    });
    return { points, normals, projected, faces, light: lightDir };
  }

  /** The applet's sorted face order: by average z, smallest (farthest) first. */
  function sortOrder(sceneData) {
    return sceneData.faces
      .map((f, k) => k)
      .sort((a, b) => sceneData.faces[a].depth - sceneData.faces[b].depth);
  }

  /** Ray casting: is p inside the polygon? */
  function contains(polygon, p) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if ((a[1] > p.y) !== (b[1] > p.y) &&
        p.x < ((b[0] - a[0]) * (p.y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  /**
   * The patch a click picks: the nearest hidden patch under the point if
   * there is one (so a second click brings it back), else the nearest visible
   * one. The applet toggles every forward-turned patch under the cursor; this
   * keeps the same "click again to restore" with one patch at a time.
   */
  function pick(sceneData, order, p, hidden) {
    const hiddenSet = new Set(hidden || []);
    let bestHidden = -1, bestVisible = -1;
    for (const k of order) {
      if (!contains(sceneData.faces[k].polygon, p)) continue;
      if (hiddenSet.has(k)) {
        if (bestHidden < 0 || sceneData.faces[k].depth > sceneData.faces[bestHidden].depth) bestHidden = k;
      } else if (bestVisible < 0 || sceneData.faces[k].depth > sceneData.faces[bestVisible].depth) {
        bestVisible = k;
      }
    }
    return bestHidden >= 0 ? bestHidden : bestVisible;
  }

  /** Add or remove one patch from the hidden list (a new sorted array). */
  function toggleHidden(hidden, index) {
    const set = new Set(hidden || []);
    if (set.has(index)) set.delete(index);
    else set.add(index);
    return [...set].sort((a, b) => a - b);
  }

  /* -------------------------------------------------------- what the band is */

  /** Across the seam, patch row j joins row M-1-j when H is odd, j when even. */
  function seamRow(H, M, j) {
    return H % 2 === 1 ? M - 1 - j : j;
  }

  /** A band joined after an odd number of half turns has one side. */
  function oneSided(H) {
    return H % 2 === 1;
  }

  /**
   * The boundary of the band: how many edges it has and how many separate
   * loops they form. One loop means one edge (a Möbius band), two loops two.
   */
  function boundary(surf) {
    const count = new Map();
    const key = (a, b) => (a < b ? a + "," + b : b + "," + a);
    for (const face of surf.faces) {
      for (let i = 0; i < face.length; i++) {
        const k = key(face[i], face[(i + 1) % face.length]);
        count.set(k, (count.get(k) || 0) + 1);
      }
    }
    const edges = [];
    for (const [k, c] of count) {
      if (c === 1) edges.push(k.split(",").map(Number));
    }
    const at = new Map();
    edges.forEach((e, i) => {
      for (const v of e) {
        if (!at.has(v)) at.set(v, []);
        at.get(v).push(i);
      }
    });
    const used = new Array(edges.length).fill(false);
    const lengths = [];
    for (let start = 0; start < edges.length; start++) {
      if (used[start]) continue;
      let k = start;
      let length = 0;
      let v = edges[start][0];
      while (!used[k]) {
        used[k] = true;
        length++;
        const e = edges[k];
        v = e[0] === v ? e[1] : e[0];
        const next = (at.get(v) || []).find((i) => !used[i]);
        if (next === undefined) break;
        k = next;
      }
      lengths.push(length);
    }
    return { edges: edges.length, loops: lengths };
  }

  /** Vertices used by a face, edges, faces and Euler characteristic. */
  function euler(surf) {
    const vertices = new Set();
    const edges = new Set();
    for (const face of surf.faces) {
      for (let i = 0; i < face.length; i++) {
        vertices.add(face[i]);
        const a = face[i], b = face[(i + 1) % face.length];
        edges.add(a < b ? a + "," + b : b + "," + a);
      }
    }
    const V = vertices.size, E = edges.size, F = surf.faces.length;
    return { V, E, F, chi: V - E + F };
  }

  /** Area of a planar-ish polygon in 3D, as a fan of triangles. */
  function area(points, face) {
    let total = 0;
    const a = points[face[0]];
    for (let i = 1; i < face.length - 1; i++) {
      const b = points[face[i]], c = points[face[i + 1]];
      const u = sub(b, a), v = sub(c, a);
      const x = u[1] * v[2] - u[2] * v[1];
      const y = u[2] * v[0] - u[0] * v[2];
      const z = u[0] * v[1] - u[1] * v[0];
      total += Math.sqrt(x * x + y * y + z * z) / 2;
    }
    return total;
  }

  return {
    R, EYE, SIZE_FACTOR, LIGHT, RANGES, DEFAULTS,
    clamp, options, surface,
    identity, matMul, rotationMatrix, rotateVector, rotatePoints, normalize3, light,
    project, faceNormalZ, scene, sortOrder, contains, pick, toggleHidden,
    seamRow, oneSided, boundary, euler, area,
  };
})();

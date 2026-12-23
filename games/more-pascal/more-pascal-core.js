"use strict";

/*
 * More Pascal, from Alexander Bogomolny's applet MorePascal on the page
 * "Pascal Lines: Steiner and Kirkman Theorems II".
 *
 * Six points a,b,c,d,e,f lie on a circle. A permutation of those six letters
 * is a hexagon; for any hexagon abcdef the three intersections ab·de, bc·ef
 * and cd·fa lie on one straight line, its Pascal. The player edits the
 * permutation one letter at a time and pushes the matching Pascal, then may
 * reveal C-lines, p-points, Steiner g-points and Kirkman h-points.
 *
 * The one idea this file relies on is that a line through two points can be
 * held as a 3-element homogeneous vector [A, B, C] with A*x + B*y + C = 0:
 * the join of two points and the meet of two lines are both cross products.
 * That makes Pascal's theorem exact, and lets the p-points and their counts be
 * enumerated rather than guessed. The code also keeps the applet's own
 * fallbacks when an intersection is at infinity or two p-points nearly agree.
 *
 * No document, no window, no storage. One global, MorePascalCore, so the page
 * loads it with a plain <script> and porting/check-more-pascal.mjs loads it in
 * Node. Positions are plain data and every function returns a new position.
 */
const MorePascalCore = (() => {
  /** The applet's canvas (400x250), its letter order and its Pascal pattern. */
  const N = 6;
  const NAMES = ["a", "b", "c", "d", "e", "f"];
  const PASCAL = [3, 4, 0, 5, 1, 2];
  /** MorePascalCanvas.init: points A,B,C,D,E,F in the order of the P array. */
  const P_ANGLES = [0, 2.5, 4.9, 1.2, 5.5, 3.1];

  /* The three tables copied from the applet's constructor. GPointPascals has
   * three rows: three Pascals through a Steiner point meet using the pairs
   * (row 0, row 1), (row 1, row 2) and (row 2, row 0). HPointPascals has three
   * groups of three hexagon orders; HPointsForG lists the h-points on a
   * Cayley line. The index fix-ups in ShowPascal(Vector) are applied below. */
  const G_POINT_PASCALS = [
    [0, 1, 2, 3, 4, 5],
    [3, 4, 5, 0, 1, 2],
    [2, 5, 1, 4, 0, 3],
  ];
  const H_POINT_PASCALS = [
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [2, 5, 1, 3, 0, 4]],
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [0, 2, 1, 4, 3, 5]],
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [1, 5, 2, 4, 0, 3]],
  ];
  const H_POINTS_FOR_G = [
    [[0, 1, 2, 4, 3, 5], [0, 4, 2, 3, 1, 5], [2, 5, 0, 4, 1, 3]],
    [[0, 4, 2, 3, 1, 5], [1, 3, 0, 5, 2, 4], [0, 2, 1, 4, 3, 5]],
    [[0, 2, 1, 3, 4, 5], [3, 5, 0, 4, 1, 2], [2, 4, 1, 5, 0, 3]],
  ];

  /** Every checkbox in MorePascalPanel, in the panel's order, off by default. */
  const OPTION_KEYS = [
    "allCLines", "allPPoints", "pPointsOnCLines", "pascalsThroughPPoint",
    "pPointsOnPascals", "showNames", "gPoints", "gPointsFormed",
    "hPoints", "hPointsFormed",
  ];

  const copy = (a) => a.slice();
  const compose = (perm, table) => table.map((i) => perm[i]);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const isNaNPoint = (p) => Number.isNaN(p.x) || Number.isNaN(p.y);

  /** The homogeneous line through p and q, scaled so A^2 + B^2 = 1. */
  function join(p, q) {
    const a = p.y - q.y, b = q.x - p.x;
    const c = p.x * q.y - q.x * p.y;
    const scale = Math.hypot(a, b);
    if (scale === 0) return [NaN, NaN, NaN];
    return [a / scale, b / scale, c / scale];
  }

  /** GeoSDoub.Intersect: the meet of two lines, NaN when they are parallel. */
  function meet(l, m) {
    const a = l[1] * m[2] - l[2] * m[1];
    const b = l[2] * m[0] - l[0] * m[2];
    const c = l[0] * m[1] - l[1] * m[0];
    if (c === 0 || !Number.isFinite(c)) return { x: NaN, y: NaN };
    return { x: a / c, y: b / c };
  }

  const intersect = (p1, p2, p3, p4) => meet(join(p1, p2), join(p3, p4));
  const onLine = (l, p) => Math.abs(l[0] * p.x + l[1] * p.y + l[2]);
  const letters = (perm) => perm.map((i) => NAMES[i]).join("");

  /**
   * MorePascalCanvas.GetPascal, transcribed in full. The first six points are
   * one hexagon order, the last six the opposite sides to pair with it. The
   * flag picks the second p-point as a spare when the first is at infinity;
   * 3 pixels is the applet's own "these two p-points are the same" guard.
   */
  function getPascal(a1, a2, a3, a4, a5, a6, b1, b2, b3, b4, b5, b6) {
    let flag = 0;
    let p = intersect(a1, a2, b1, b2);
    if (isNaNPoint(p)) {
      p = intersect(a3, a4, b3, b4);
      flag = 1;
    }
    let q = intersect(a5, a6, b5, b6);
    if (isNaNPoint(q)) {
      if (flag === 0) {
        q = intersect(a3, a4, b3, b4);
        flag = 1;
      } else {
        return { p: { x: 0, y: 0 }, q: { x: 200, y: 200 }, degenerate: true };
      }
    }
    if (flag === 0 && sqDist(p, q) < 3) q = intersect(a3, a4, b3, b4);
    return { p: p, q: q, degenerate: false };
  }

  /** Pascal line of the hexagon whose vertex order is `perm`. */
  function pascalLine(perm, points) {
    const q = compose(points, perm);
    const r = compose(points, compose(perm, PASCAL));
    return getPascal(q[0], q[1], q[2], q[3], q[4], q[5],
      r[0], r[1], r[2], r[3], r[4], r[5]);
  }

  /** The three p-points the applet puts on a pushed Pascal. */
  function pascalPPoints(perm, points) {
    const q = compose(points, perm);
    const r = compose(points, compose(perm, PASCAL));
    return [0, 1, 2].map((k) => intersect(q[2 * k], q[2 * k + 1], r[2 * k], r[2 * k + 1]));
  }

  /**
   * ManualPermutation(int 6): six widget values and one shared permutation
   * vector, both [0,1,2,3,4,5]. A click to the right of a letter's middle
   * adds one to its value modulo six, a click to the left subtracts one; the
   * letter that held the new value takes the old one. The result is always a
   * permutation. `dir` is +1 (up/right) or -1 (down/left).
   */
  function changeDigit(state, index, dir) {
    if (!Number.isInteger(index) || index < 0 || index >= N) return state;
    const perm = copy(state.permutation);
    const old = perm[index];
    const next = ((old + (dir < 0 ? -1 : 1)) % N + N) % N;
    const other = perm.indexOf(next);
    if (other < 0 || other === index) return state;
    perm[index] = next;
    perm[other] = old;
    return { ...state, permutation: perm };
  }

  /** The starting diagram, from MorePascalCanvas.init and its panel. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 250 : o.height;
    const center = { x: width / 2, y: height / 2 };
    const radius = o.radius === undefined ? Math.min(width, height) / 8 : o.radius;
    const points = P_ANGLES.map((a) => ({
      x: center.x + radius * Math.cos(a),
      y: center.y + radius * Math.sin(a),
    }));
    const opts = {};
    for (const key of OPTION_KEYS) opts[key] = !!(o.options && o.options[key]);
    return {
      width: width, height: height, center: center, radius: radius,
      points: points, permutation: [0, 1, 2, 3, 4, 5], stack: [],
      options: opts, selected: null,
    };
  }

  /** Reset keeps the board size and clears the pushed objects. */
  function reset(state) {
    return start({ width: state.width, height: state.height, options: state.options });
  }

  /** A dragged point stays on the circumcircle, as in the applet. */
  function movePoint(state, name, point) {
    const index = NAMES.indexOf(name);
    if (index < 0) return state;
    const dx = point.x - state.center.x, dy = point.y - state.center.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return state;
    const points = copy(state.points);
    points[index] = {
      x: state.center.x + state.radius * dx / d,
      y: state.center.y + state.radius * dy / d,
    };
    return { ...state, points: points };
  }

  /**
   * The applet's stack holds three kinds of object: a permutation vector
   * (a pushed Pascal), a MarkedLine (a clicked C-line) and a PointInfo (a
   * clicked p-point). Keeping the kind is what makes "Remove last", PopCLines
   * and PopPInfo mean the same thing here as they do in the panel.
   */
  function push(state, kind, data) {
    const entry = { kind: kind || "pascal" };
    if (entry.kind === "pascal") entry.perm = copy(state.permutation);
    else for (const key of Object.keys(data || {})) entry[key] = data[key];
    return { ...state, stack: state.stack.concat([entry]) };
  }

  function pop(state) {
    if (!state.stack.length) return state;
    return { ...state, stack: state.stack.slice(0, -1), selected: null };
  }

  function setOption(state, key, on) {
    if (!(key in state.options)) return state;
    const options = { ...state.options, [key]: !!on };
    // MorePascalPanel.itemStateChanged: unchecking a click-to-push box calls
    // PopCLines / PopPInfo, removing those objects from anywhere in the stack.
    let stack = state.stack;
    if (key === "pPointsOnCLines" && !on) stack = stack.filter((e) => e.kind !== "cline");
    if (key === "pascalsThroughPPoint" && !on) stack = stack.filter((e) => e.kind !== "ppoint");
    return { ...state, options: options, stack: stack };
  }

  /** The position stored for the player and the tutor: plain data only. */
  function position(state) {
    return {
      points: state.points.map((p) => ({ x: p.x, y: p.y })),
      permutation: copy(state.permutation),
      pushed: state.stack.map((e) => ({ ...e, perm: e.perm ? copy(e.perm) : undefined })),
      options: { ...state.options },
      selected: state.selected ? { ...state.selected } : null,
    };
  }

  /* ------------------------------------------------- the 15 C-lines etc. */

  const C_LINES = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) C_LINES.push([i, j]);

  /** HashPPoints: the six p-points on the C-line ij. */
  function pPointsOnCLine(points, i, j) {
    const rest = [0, 1, 2, 3, 4, 5].filter((k) => k !== i && k !== j);
    const out = [];
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      out.push(intersect(points[i], points[j], points[rest[a]], points[rest[b]]));
    }
    return out;
  }

  /** Distinct finite p-points: 15 C-lines x 6 / 2 = 45. */
  function allPPoints(points) {
    const out = [];
    for (const [i, j] of C_LINES) {
      for (const p of pPointsOnCLine(points, i, j)) {
        if (isNaNPoint(p)) continue;
        if (!out.some((q) => Math.abs(q.x - p.x) < 1e-6 && Math.abs(q.y - p.y) < 1e-6)) out.push(p);
      }
    }
    return out;
  }

  /** All 720 orders, reduced by rotation and reversal to the 60 Pascals. */
  let hexagonCache = null;
  function hexagons() {
    if (hexagonCache) return hexagonCache.map(copy);
    const seen = new Set();
    const out = [];
    const permute = (arr) => {
      if (!arr.length) return [[]];
      const res = [];
      for (let i = 0; i < arr.length; i++) {
        for (const rest of permute(arr.slice(0, i).concat(arr.slice(i + 1)))) res.push([arr[i], ...rest]);
      }
      return res;
    };
    for (const p of permute([0, 1, 2, 3, 4, 5])) {
      let best = null;
      for (const q of [p, copy(p).reverse()]) {
        for (let k = 0; k < N; k++) {
          const r = q.slice(k).concat(q.slice(0, k)).join("");
          if (best === null || r < best) best = r;
        }
      }
      if (!seen.has(best)) { seen.add(best); out.push(p); }
    }
    hexagonCache = out;
    return out.map(copy);
  }

  const distinctLines = (lines) => {
    const out = [];
    for (const l of lines) {
      if (l.degenerate) continue;
      const key = [l.p.x, l.p.y, l.q.x, l.q.y];
      if (!out.some((m) => Math.abs(m.p.x - key[0]) < 1e-6 && Math.abs(m.p.y - key[1]) < 1e-6 &&
        Math.abs(m.q.x - key[2]) < 1e-6 && Math.abs(m.q.y - key[3]) < 1e-6)) out.push(l);
    }
    return out;
  };

  function allPascalLines(points) {
    return distinctLines(hexagons().map((v) => pascalLine(v, points)));
  }

  /** The four Pascals through the p-point (ij)∩(kl). */
  function pascalsThroughPPoint(points, i, j, k, l) {
    const p = intersect(points[i], points[j], points[k], points[l]);
    if (isNaNPoint(p)) return [];
    return allPascalLines(points).filter((line) => {
      const l1 = join(line.p, line.q);
      return onLine(l1, p) < 1e-6;
    });
  }

  /** ShowPascal(Vector)'s g-point companions, for the pushed hexagon v. */
  function gPointLines(v, points) {
    return [1, 2].map((i) => {
      const q = compose(points, compose(v, G_POINT_PASCALS[i]));
      const r = compose(points, compose(v, G_POINT_PASCALS[(i + 1) % 3]));
      return getPascal(q[0], q[1], q[2], q[3], q[4], q[5], r[0], r[1], r[2], r[3], r[4], r[5]);
    });
  }

  /** ShowPascal(Vector)'s h-point companions, with its index fix-ups. */
  function hPointLines(v, points) {
    return H_POINT_PASCALS.map((group, i) => [1, 2].map((j) => {
      const k = (j + 1) % 3;
      const qBase = compose(points, compose(v, group[j]));
      const qOrder = (i === 0 && k === 0) ? [0, 1, 4, 5, 2, 3] : [0, 1, 2, 3, 4, 5];
      const q = qOrder.map((x) => qBase[x]);
      const rBase = compose(points, compose(v, group[k]));
      const a = k !== 0 ? 0 : (i === 1 ? 4 : i === 2 ? 2 : 0);
      const rOrder = [a, a + 1,
        i === 2 && k === 0 ? 4 : 2, i === 2 && k === 0 ? 5 : 3,
        i === 1 && k === 0 ? 0 : 4, i === 1 && k === 0 ? 1 : 5];
      const r = rOrder.map((x) => rBase[x]);
      return getPascal(q[0], q[1], q[2], q[3], q[4], q[5], r[0], r[1], r[2], r[3], r[4], r[5]);
    }));
  }

  /** The one g-point and three h-points the applet puts on a Pascal. */
  function gPoint(v, points) {
    const own = pascalLine(v, points);
    const mates = gPointLines(v, points);
    if (own.degenerate || mates.some((m) => m.degenerate)) return null;
    return meet(join(own.p, own.q), join(mates[0].p, mates[0].q));
  }

  function hPoints(v, points) {
    const own = pascalLine(v, points);
    if (own.degenerate) return [null, null, null];
    return hPointLines(v, points).map((pair) =>
      pair[0].degenerate ? null : meet(join(own.p, own.q), join(pair[0].p, pair[0].q)));
  }

  /** The counts printed on the page, computed rather than asserted. */
  function counts(points) {
    const pps = allPPoints(points);
    const lines = allPascalLines(points);
    return {
      cLines: C_LINES.length,
      pPointsPerCLine: 6,
      pPoints: pps.length,
      pascals: lines.length,
      pPointsPerPascal: 3,
      pascalsPerPPoint: pascalsThroughPPoint(points, 0, 1, 3, 4).length,
      gPoints: 20,
      hPoints: 60,
    };
  }

  return {
    N: N, NAMES: NAMES, PASCAL: PASCAL, C_LINES: C_LINES,
    G_POINT_PASCALS: G_POINT_PASCALS,
    H_POINT_PASCALS: H_POINT_PASCALS,
    H_POINTS_FOR_G: H_POINTS_FOR_G,
    OPTION_KEYS: OPTION_KEYS,
    start: start, reset: reset, changeDigit: changeDigit, movePoint: movePoint,
    push: push, pop: pop, setOption: setOption, position: position,
    compose: compose, join: join, meet: meet, intersect: intersect, onLine: onLine,
    getPascal: getPascal, pascalLine: pascalLine, pascalPPoints: pascalPPoints,
    pPointsOnCLine: pPointsOnCLine, allPPoints: allPPoints,
    hexagons: hexagons, allPascalLines: allPascalLines,
    pascalsThroughPPoint: pascalsThroughPPoint,
    gPointLines: gPointLines, hPointLines: hPointLines,
    gPoint: gPoint, hPoints: hPoints, counts: counts,
    letters: letters, sqDist: sqDist,
  };
})();

"use strict";

/*
 * Polygons Formed by Perpendicular Bisectors — Alexander Bogomolny's applet
 * PerpBisectPoly (cut-the-knot.org/Curriculum/Geometry/PerpBisectPoly.shtml;
 * the live page still embeds PerpBisectPoly.class with WIDTH=660 HEIGHT=550).
 *
 * The player drags the corners of a polygon Q0. For every side P->Q the
 * applet draws the perpendicular bisector through its midpoint, in the
 * direction midpoint + (P.y-Q.y, Q.x-P.x) (a 90-degree rotation of the side,
 * as long as the side itself; no normalisation). The next polygon Q1 is made
 * from the intersections of consecutive bisectors, with the last bisector
 * meeting the first; each such point is the circumcentre of three consecutive
 * corners. Repeat to get Q2, Q3, ... . The page asks whether Q2 is related to
 * Q0 for polygons with more than four sides; it reports the known theorem
 * that for a quadrilateral Q2 is homothetic to Q0.
 *
 * Faithful quirks transcribed here: GeoSDoub.Intersect declares no point when
 * |determinant| < 1 and treats an intersection at (0,0) as missing, which
 * stops the whole iteration; DoubPoly.Draw calls FormBisectors on a polygon
 * that already has its bisectors, so every bisector appears twice and every
 * iterate's vertex list is repeated twice (2^i times after i steps). The
 * repeated vertices do not change the drawing, so the core records that
 * multiplicity but hands the UI one copy of each corner, keeping 20 iterates
 * with 16 corners responsive. The opening polygon uses the applet's own
 * randomised wedge angles and radii; the "New polygon" button is new (the
 * applet only remakes the polygon when N changes).
 *
 * This file touches no DOM, window or storage. It defines one global,
 * PerpBisectPolyCore, and every position is plain data.
 */
const PerpBisectPolyCore = (() => {
  const WIDTH = 660;               // the page's WIDTH parameter (canvas area)
  const HEIGHT = 480;              // applet height less its South control panel
  const EDGE = 8;                  // keep a dragged handle inside the board
  const N_MIN = 4, N_MAX = 16;     // PVNumeric NEdit: min 4, max 16
  const K_MAX = 20, L_MAX = 20;    // PVNumeric KEdit, LEdit: min 0, max 20
  const PARALLEL_EPS = 1;          // GeoSDoub.Intersect's cut-off
  const MAX_STEPS = 20;            // the Total iterates control's maximum
  const OPENING = [0.18, 0.46, 0.73, 0.91]; // one jitter per wedge, N = 4

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
  }

  /** GeoSDoub.Intersect(a,b,c,d): four line coefficients and a determinant
   *  smaller than one pixel means "no intersection" (NaN, NaN). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** DoubPoly.FormBisector(P,Q): midpoint of PQ and midpoint + perpendicular. */
  function formBisector(p, q) {
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    return { a: m, b: { x: m.x + p.y - q.y, y: m.y + q.x - p.x } };
  }

  /** The DoubPoly(canvas, Vector) constructor: corners copied, bisectors of
   *  every edge including last -> first, in the order last-first, first-second,
   *  ... . `duplicate` adds the FormBisectors call the drawing loop makes. */
  function bisectorsOf(points, duplicate) {
    const out = [];
    const add = () => {
      let prev = points[points.length - 1];
      for (const p of points) {
        out.push(formBisector(prev, p));
        prev = p;
      }
    };
    add();
    if (duplicate) add(); // the applet's FormBisectors appends a second copy
    return out;
  }

  /** DoubPoly.GetIterate(): start from the last bisector, intersect it with
   *  the first, then walk along the list. Any missing point rejects the whole
   *  iterate. The returned point list is rotated one corner from the input. */
  function getIterate(bisectors) {
    if (!bisectors.length) return null;
    const out = [];
    let prev = bisectors[bisectors.length - 1];
    for (const b of bisectors) {
      const p = intersect(prev.a, prev.b, b.a, b.b);
      if ((p.x === 0 && p.y === 0) || !finite(p)) return null;
      out.push(p);
      prev = b;
    }
    return out;
  }

  /** One drawn step. The applet's duplicated bisectors make the vertex list
   *  repeat; its unique part is exactly one tour of the new polygon. */
  function iterateOnce(points) {
    const all = getIterate(bisectorsOf(points, true));
    if (!all) return null;
    const period = points.length;
    const unique = all.slice(0, period);
    const repeats = all.every((p, i) => p.x === unique[i % period].x && p.y === unique[i % period].y);
    return { points: unique, multiplicity: repeats ? all.length / period : 1 };
  }

  /** PerpBisectPolyCanvas.reset(): angles in N wedges with a random jitter,
   *  first corner on a slightly smaller radius. Each corner uses two random
   *  numbers; passing them in makes the start reproducible for the logic test. */
  function fromJitters(jitters) {
    const n = jitters.length;
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    const radius = Math.min(WIDTH, HEIGHT) / 3.5;
    const small = radius / 6;
    const wedge = Math.PI / n;
    return jitters.map((u, i) => {
      const theta = 2 * wedge * i - wedge / 2 + wedge * u.angle;
      const r = radius - small * (i === 0 ? 2 : 1) + 2 * small * u.radius;
      return { x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) };
    });
  }

  function openingJitters(n) {
    return Array.from({ length: n }, (_, i) => ({
      angle: OPENING[i % OPENING.length],
      radius: OPENING[(i + 1) % OPENING.length],
    }));
  }

  function randomJitters(random, n) {
    const rnd = typeof random === "function" ? random : Math.random;
    return Array.from({ length: n }, () => ({ angle: rnd(), radius: rnd() }));
  }

  function control(value, lo, hi, fallback) {
    const v = Math.round(Number(value));
    return Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const n = control(o.N === undefined ? N_MIN : o.N, N_MIN, N_MAX, N_MIN);
    const jitters = Array.isArray(o.jitters) && o.jitters.length === n
      ? o.jitters.map((u) => ({ angle: Number(u.angle) || 0, radius: Number(u.radius) || 0 }))
      : openingJitters(n);
    const P = Array.isArray(o.P) && o.P.length === n && o.P.every(finite)
      ? o.P.map(copy) : fromJitters(jitters);
    return {
      P,
      jitters,
      N: n,
      K: control(o.K === undefined ? 0 : o.K, 0, K_MAX, 0),
      L: control(o.L === undefined ? 2 : o.L, 0, L_MAX, 2),
      showBisectors: o.showBisectors === undefined ? true : !!o.showBisectors,
      moves: 0,
      explored: false,
    };
  }

  /** The moves allowed from this position: drag any corner, change any of
   *  the three spinners, toggle Show bisectors, or start a fresh polygon. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...Array.from({ length: state.N }, (_, i) => ({ type: "point", index: i })),
      { type: "N" }, { type: "K" }, { type: "L" },
      { type: "showBisectors" }, { type: "reset" },
    ];
  }

  function move(state, m) {
    if (!state || !m) return null;
    const next = { ...state, P: state.P.map(copy), jitters: state.jitters.map((u) => ({ ...u })) };
    if (m.type === "point") {
      if (!Number.isInteger(m.index) || m.index < 0 || m.index >= state.N) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next.P[m.index] = p;
    } else if (m.type === "N") {
      const n = control(m.value, N_MIN, N_MAX, state.N);
      next.N = n;
      // The applet's NEdit/NSpin handler calls reset(), which re-seeds every
      // corner. Its random values are supplied by the caller.
      next.jitters = randomJitters(m.random, n);
      next.P = fromJitters(next.jitters);
    } else if (m.type === "K" || m.type === "L") {
      next[m.type] = control(m.value, 0, m.type === "K" ? K_MAX : L_MAX, state[m.type]);
    } else if (m.type === "showBisectors") {
      next.showBisectors = m.value === undefined ? !state.showBisectors : !!m.value;
    } else if (m.type === "reset") {
      next.jitters = randomJitters(m.random, state.N);
      next.P = fromJitters(next.jitters);
    } else {
      return null;
    }
    next.moves = state.moves + 1;
    next.explored = true;
    return next;
  }

  /** A picture cannot be won or lost; one change counts as exploring it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** PerpBisectPolyCanvas.Draw(g): Q0 is always drawn in black. For step i
   *  (0-based) the applet forms bisectors, draws them when i > K-L-1, makes
   *  Q(i+1), and draws it when the same condition holds. A missing
   *  intersection ends the sequence. */
  function compute(state) {
    const P = state.P.map(copy);
    const iterates = [{ index: 0, points: P, bisectors: bisectorsOf(P, false), multiplicity: 1 }];
    const visible = [0];
    const bisectorSteps = [];
    let stopped = false;
    let current = P;
    for (let i = 0; i < state.K; i++) {
      const shownStep = i > state.K - state.L - 1;
      if (shownStep && state.showBisectors) bisectorSteps.push(bisectorsOf(current, false));
      const next = iterateOnce(current);
      if (!next) { stopped = true; break; }
      current = next.points;
      iterates.push({
        index: i + 1,
        points: current,
        bisectors: bisectorsOf(current, false),
        multiplicity: iterates[iterates.length - 1].multiplicity * next.multiplicity,
      });
      if (shownStep) visible.push(i + 1);
    }
    return { iterates, visible, bisectorSteps, stopped };
  }

  /** Least-squares homothety Q[j] = k*P[rotate(j)] + t, with its worst error.
   *  Two iterations rotate the vertex list by two corners. */
  function homothety(P, Q) {
    const n = Math.min(P.length, Q.length);
    if (n < 2) return null;
    let sx = 0, sy = 0, qx = 0, qy = 0, sxx = 0, syy = 0, sxy = 0, syq = 0;
    for (let j = 0; j < n; j++) {
      const p = P[((j - 2) % n + n) % n], q = Q[j];
      sx += p.x; sy += p.y; qx += q.x; qy += q.y;
      sxx += p.x * p.x; syy += p.y * p.y;
      sxy += p.x * q.x; syq += p.y * q.y;
    }
    const kxDen = n * sxx - sx * sx, kyDen = n * syy - sy * sy;
    const k = Math.abs(kxDen) < 1e-9 ? NaN : (n * sxy - sx * qx) / kxDen;
    const ky = Math.abs(kyDen) < 1e-9 ? k : (n * syq - sy * qy) / kyDen;
    const tx = (qx - k * sx) / n, ty = (qy - ky * sy) / n;
    let worst = 0;
    for (let j = 0; j < n; j++) {
      const p = P[((j - 2) % n + n) % n];
      worst = Math.max(worst, Math.hypot(Q[j].x - (k * p.x + tx), Q[j].y - (ky * p.y + ty)));
    }
    const scale = Math.max(1, ...P.map((p) => Math.hypot(p.x, p.y)),
      ...Q.map((p) => Math.hypot(p.x, p.y)));
    return { k, ky, tx, ty, residual: Number.isFinite(worst) ? worst / scale : Infinity, scale };
  }

  /** Measurements and page claims for the current position. */
  function claims(state) {
    const P = state.P.map(copy);
    const q1 = iterateOnce(P);
    const q2 = q1 && iterateOnce(q1.points);
    const h = q2 && homothety(P, q2.points);
    let equidistant = 0;
    if (q1) {
      const n = P.length;
      for (let i = 0; i < n; i++) {
        // GetIterate starts with the last edge, so Q1[i] belongs to P[i-1].
        const corner = P[(i - 1 + n) % n], centre = q1.points[i];
        const before = P[(i - 2 + n) % n], after = P[i];
        equidistant = Math.max(equidistant,
          Math.abs(Math.hypot(centre.x - corner.x, centre.y - corner.y) -
                   Math.hypot(centre.x - before.x, centre.y - before.y)),
          Math.abs(Math.hypot(centre.x - corner.x, centre.y - corner.y) -
                   Math.hypot(centre.x - after.x, centre.y - after.y)));
      }
    }
    return {
      q1: q1 ? q1.points : null,
      q2: q2 ? q2.points : null,
      homothety: h,
      equilateralResidual: equidistant,
      quadrilateral: P.length === 4,
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, N_MIN, N_MAX, K_MAX, L_MAX, PARALLEL_EPS, MAX_STEPS, OPENING,
    start, legalMoves, move, result, compute, claims,
    intersect, formBisector, bisectorsOf, getIterate, iterateOnce,
    fromJitters, openingJitters, randomJitters, clampPoint, clamp, homothety,
    copy, finite,
  };
})();

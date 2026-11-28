"use strict";

/*
 * The Carpets Theorem With Parallelograms, from Alexander Bogomolny's applet
 * ParaInParaCarpet. A parallelogram ABCD has a point M on its diagonal BD.
 * Through M the applet draws MN parallel to AB (N on BC) and MP parallel to
 * BC (P on CD), so MNCP is a smaller parallelogram. The diagonal BD also
 * meets AN at E and AP at F. The picture paints the triangle A-F-E red and
 * the two triangles B-E-N and D-F-P blue; the page claims their areas match.
 *
 * The live cut-the-knot page no longer embeds the applet; the 2010 Wayback
 * capture does (APPLET CODE="ParaInParaCarpet" WIDTH=450 HEIGHT=400). This
 * core follows the applet's bytecode: Init's four horizontal corner handles
 * and its 0.6 coefficient, Compute's two GetParallelTo and four Intersect
 * calls, InsideTest's dot-product test, UpgradePoints' x-coordinate formulas,
 * and the |determinant| < 1 NaN guard in GeoSDoub.Intersect.
 *
 * There is no opponent and no win or loss: a picture counts as explored once
 * the player moves a handle or ticks a box. No document, no window, no
 * storage; one global, ParaInParaCarpetCore, so the page and the Node logic
 * test can share exactly the same positions.
 */

const ParaInParaCarpetCore = (() => {
  // The applet tag in the archived page is 450x400; init() divides by five.
  const WIDTH = 450;
  const HEIGHT = 400;
  const MARGIN = 14;      // keep a handle reachable on a small screen
  const MIN_SIDE = 24;    // do not let the two horizontal sides collapse
  const COEF = 0.6;       // the applet's double coef field
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect's |d| < 1 test
  const PARALLEL_STEP = 100; // GeoSDoub.GetParallelTo multiplies by 100

  const HANDLES = ["A", "B", "C", "D", "M"];
  const NAMES = ["A", "B", "C", "D", "M", "N", "P", "E", "F"];

  const pt = (x, y) => ({ x, y });
  const copy = (p) => pt(p.x, p.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => finite(p)
    ? pt(clamp(p.x, MARGIN, WIDTH - MARGIN), clamp(p.y, MARGIN, HEIGHT - MARGIN))
    : null;
  const at = (a, b, t) => pt((1 - t) * a.x + t * b.x, (1 - t) * a.y + t * b.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const dot2 = (a, b) => a.x * b.x + a.y * b.y;

  /* Twice the signed area of a triangle. */
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /** Shoelace area of a polygon, taken positive. */
  function area(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return Math.abs(sum) / 2;
  }

  /** GeoSDoub.Intersect, line by line from javap -c -p. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < PARALLEL_EPS) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / d, (c1 * a2 - c2 * a1) / d);
  }

  /** GeoSDoub.GetParallelTo(p, q, r) = p + 100*(q-r). */
  function parallel(p, q, r) {
    return pt(p.x + PARALLEL_STEP * (q.x - r.x), p.y + PARALLEL_STEP * (q.y - r.y));
  }

  /** InsideTest.IsInside: the two vectors from p must make a non-acute angle. */
  function inside(p, a, b) {
    return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  /** GeoSDoub.NearestPoint on the whole line through a and b. */
  function project(p, a, b) {
    const ab = pt(b.x - a.x, b.y - a.y);
    const len2 = dot2(ab, ab);
    if (len2 === 0 || !Number.isFinite(len2)) return copy(a);
    const t = dot2(pt(p.x - a.x, p.y - a.y), ab) / len2;
    return pt(a.x + t * ab.x, a.y + t * ab.y);
  }

  /** The opening picture: the applet's init(), with coef = 0.6. */
  function start(options) {
    const o = options || {};
    const w5 = WIDTH / 5, h5 = HEIGHT / 5;
    const s = {
      Am: pt(w5, HEIGHT - h5),
      Bm: pt(3 * w5, HEIGHT - h5),
      Cm: pt(WIDTH - w5, h5),
      Dm: pt(WIDTH - w5 - (3 * w5 - w5), h5),
      coef: COEF,
      showNames: false,
      showHint: false,
      explored: false,
    };
    for (const name of ["Am", "Bm", "Cm", "Dm"]) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (Number.isFinite(o.coef)) s.coef = o.coef;
    s.showNames = o.showNames === undefined ? false : !!o.showNames;
    s.showHint = o.showHint === undefined ? false : !!o.showHint;
    return s;
  }

  /** Reset keeps the two checkboxes, as the applet's control panel does. */
  function reset(s) {
    return start({ showNames: s.showNames, showHint: s.showHint });
  }

  function setOption(s, key, value) {
    if (key !== "showNames" && key !== "showHint") return s;
    return Object.assign({}, s, { [key]: !!value, explored: true });
  }

  /**
   * A corner has its y fixed (CTKMoveableDoub.Fix(2)) and drags horizontally.
   * UpgradePoints keeps B.x-A.x = C.x-D.x by moving the opposite top corner.
   * Dragging M projects it onto the Bm-Dm line; UpgradePoints then recovers
   * coef from Dist(M,B)/Dist(B,D), using Compute's (possibly swapped) B and D.
   */
  function movePoint(s, name, p) {
    if (!HANDLES.includes(name) || !finite(p)) return s;
    const next = Object.assign({}, s);
    if (name === "M") {
      const g = compute(s);
      const q = clampPoint(project(p, s.Bm, s.Dm));
      if (!q || !finite(g.B) || !finite(g.D)) return s;
      const len = dist(g.B, g.D);
      if (len === 0) return s;
      next.coef = dist(q, g.B) / len;
    } else {
      const key = name + "m";
      const x = clamp(p.x, MARGIN, WIDTH - MARGIN);
      if (name === "A") {
        next.Am = pt(x, s.Am.y);
        next.Dm = pt(s.Cm.x - (s.Bm.x - x), s.Dm.y);
      } else if (name === "B") {
        next.Bm = pt(x, s.Bm.y);
        next.Cm = pt(s.Dm.x + (x - s.Am.x), s.Cm.y);
      } else if (name === "C") {
        next.Cm = pt(x, s.Cm.y);
        next.Dm = pt(x - (s.Bm.x - s.Am.x), s.Dm.y);
      } else {
        next.Dm = pt(x, s.Dm.y);
        next.Cm = pt(x + (s.Bm.x - s.Am.x), s.Cm.y);
      }
      const xs = [next.Am.x, next.Bm.x, next.Cm.x, next.Dm.x];
      if (Math.abs(next.Bm.x - next.Am.x) < MIN_SIDE ||
          xs.some((v) => v < MARGIN - 1e-9 || v > WIDTH - MARGIN + 1e-9)) return s;
    }
    next.explored = true;
    return next;
  }

  /**
   * The whole construction at one position. `mOverride` lets the logic test
   * check the page's wider claim with M away from the diagonal; the applet
   * itself always keeps M on BD.
   */
  function computeAt(s, mOverride) {
    /* Compute()'s x-order branch: if Am has crossed Bm, the corner labels
       swap. This is a faithful quirk of the original bytecode. */
    const swapped = s.Am.x >= s.Bm.x;
    const A = pt(swapped ? s.Bm.x : s.Am.x, s.Am.y);
    const B = pt(swapped ? s.Am.x : s.Bm.x, s.Bm.y);
    const C = pt(swapped ? s.Dm.x : s.Cm.x, s.Cm.y);
    const D = pt(swapped ? s.Cm.x : s.Dm.x, s.Dm.y);
    const M = mOverride ? copy(mOverride) : at(s.Bm, s.Dm, s.coef);

    const P = intersect(parallel(M, B, C), M, C, D);
    const N = intersect(parallel(M, A, B), M, B, C);
    const E = intersect(A, N, B, D);
    const F = intersect(A, P, B, D);

    const finiteAll = [P, N, E, F].every(finite);
    const insideBD = inside(M, B, D);
    const noDraw = !finiteAll || !insideBD;

    const redTriangle = area([A, F, E]);
    const redQuad = area([A, E, M, F]);
    const blueN = area([B, E, N]);
    const blueP = area([D, F, P]);
    const blue = blueN + blueP;
    const para = area([A, B, C, D]);
    const half = para / 2;

    return {
      A, B, C, D, M, N, P, E, F,
      Am: s.Am, Bm: s.Bm, Cm: s.Cm, Dm: s.Dm,
      swapped, coef: s.coef, finiteAll, insideBD, noDraw,
      redTriangle, redQuad, blueN, blueP, blue, para, half,
      /* The page's page-level claims, measured independently of the fills. */
      abn: area([A, B, N]), abc: area([A, B, C]),
      adp: area([A, D, P]), acd: area([A, C, D]),
      ratioABN: area([A, B, N]) / area([A, B, C]),
      ratioADP: area([A, D, P]) / area([A, C, D]),
      bnBc: finite(N) ? dist(B, N) / dist(B, C) : NaN,
      dpCd: finite(P) ? dist(D, P) / dist(C, D) : NaN,
      bmBd: dist(M, B) / dist(B, D),
      dmLd: dist(M, D) / dist(B, D),
      /* Trapezoid ABNM: [BEN] = [AEM]; trapezoid ADPM: [DFP] = [AMF]. */
      trap1: area([A, E, M]) - blueN,
      trap2: area([A, M, F]) - blueP,
    };
  }

  const compute = (s) => computeAt(s, null);

  /** The line under the picture. No win or loss: an illustration ends in done. */
  function describe(s) {
    const g = compute(s);
    if (g.noDraw) {
      return "M has left the diagonal BD, so the coloured pieces are hidden; drag M back between B and D.";
    }
    const r = (v) => Math.round(v);
    return `Blue triangles ${r(g.blueN)} + ${r(g.blueP)} = ${r(g.blue)}; the red triangle AEF is ${r(g.redTriangle)} — the same area.`;
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_SIDE, COEF, PARALLEL_EPS, PARALLEL_STEP,
    HANDLES, NAMES,
    pt, copy, finite, clamp, clampPoint, at, dist, cross, area,
    intersect, parallel, inside, project,
    start, reset, setOption, movePoint, computeAt, compute, describe, result,
  };
})();

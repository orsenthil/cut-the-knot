"use strict";

/*
 * Triangle Rectangle, from Alexander Bogomolny's applet TriangleRectangle
 * (cut-the-knot.org/Curriculum/Geometry/TriangleRectangle.shtml).
 *
 * Any triangle can be cut into three pieces that, moved by turns and slides,
 * fill a rectangle with the same area. The key idea: draw the midline Ma-Mb
 * (it joins the midpoints of the two sides meeting at the apex C and is
 * parallel to the base AB), and drop perpendiculars to it from A, B and C
 * (feet Ha, Hb, H). The rectangle is A-Ha-Hb-B: it is as long as the base and
 * half as high as the triangle, so its area is base x altitude / 2.
 *  - If H lies between Ha and Hb, the cap C-Ma-Mb is cut along C-H and its two
 *    halves turn half a turn about Ma and about Mb into the two corners.
 *  - Otherwise the cap stays whole and turns about Ma (or Mb); the small right
 *    triangle at the far end slides across by the vector AB (or BA).
 *
 * The applet relabels the corners (Compute) so that one of these two plans
 * always works; this file keeps that step, its exact formulas and its
 * integer-rounded "inside the triangle" test (java.awt.Polygon.contains).
 *
 * No DOM, no storage. One global, TriangleRectangleCore. A position is
 * { A, B, C, colorful, hint } with plain {x, y} corners.
 */
const TriangleRectangleCore = (() => {
  // The applet's canvas is 400 x 300 and the corners start at these places.
  const BOARD = Object.freeze({ width: 400, height: 300, margin: 6 });

  const pt = (x, y) => ({ x, y });

  /** Java's Math.round on a double, narrowed to int (NaN becomes 0). */
  function jround(v) {
    return Number.isNaN(v) ? 0 : Math.floor(v + 0.5);
  }

  /** The corners the applet's init() makes: w = 400, h = 300. */
  function start() {
    const w = BOARD.width, h = BOARD.height;
    const cx = w / 2, cy = h / 2, dx = w / 4, dy = Math.trunc(h / 3);
    return {
      A: pt(cx - dx, cy + dy),
      B: pt(cx + dx, cy + dy),
      C: pt(cx + dx * Math.cos(1.0471975511965976), cy - dy),
      colorful: false,
      hint: false,
    };
  }

  function clampPoint(p) {
    const m = BOARD.margin;
    return {
      x: Math.max(m, Math.min(BOARD.width - m, p.x)),
      y: Math.max(m, Math.min(BOARD.height - m, p.y)),
    };
  }

  /** i = 0, 1, 2 for the corners A, B, C of the position. */
  function withVertex(state, i, p) {
    const next = { ...state };
    next["ABC"[i]] = clampPoint(p);
    return next;
  }

  /** The whole triangle slid by (dx, dy), stopped at the edge of the board. */
  function withShift(state, dx, dy) {
    const m = BOARD.margin;
    const pts = [state.A, state.B, state.C];
    const lo = Math.min(...pts.map((p) => p.x)), hi = Math.max(...pts.map((p) => p.x));
    const top = Math.min(...pts.map((p) => p.y)), bot = Math.max(...pts.map((p) => p.y));
    const sx = Math.max(m - lo, Math.min(BOARD.width - m - hi, dx));
    const sy = Math.max(m - top, Math.min(BOARD.height - m - bot, dy));
    const mv = (p) => pt(p.x + sx, p.y + sy);
    return { ...state, A: mv(state.A), B: mv(state.B), C: mv(state.C) };
  }

  function withColorful(state, on) { return { ...state, colorful: !!on }; }
  function withHint(state, on) { return { ...state, hint: !!on }; }

  /* ---- GeoSDoub, as the applet's library has it ---- */

  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** The angle at q between q-p and q-r (GeoSDoub.ComputeAngle(p, q, r)). */
  function angleAt(p, q, r) {
    const t = (sqDist(p, q) + sqDist(q, r) - sqDist(p, r)) / 2;
    return Math.acos(t / dist(p, q) / dist(q, r));
  }

  /** NearestPoint(p, a, b): the foot of p on line ab (p itself if a is within 0.1 of p). */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < 0.1) return p;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return pt(a.x + dx * t, a.y + dy * t);
  }

  /** Intersect(p1, p2, p3, p4): lines p1p2 and p3p4; NaN point when nearly parallel. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const x = b1 * c2 - b2 * c1;
    const y = c1 * a2 - c2 * a1;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return pt(NaN, NaN);
    return pt(x / det, y / det);
  }

  /** GetParallelTo(p, q, r) = p + 100 (q - r): a second point of the parallel to rq through p. */
  const parallelTo = (p, q, r) => pt(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));

  /** InsideTest.IsInside(p, q, r): p is on the segment qr (given p, q, r on one line). */
  function isInside(p, q, r) {
    return (p.x - q.x) * (p.x - r.x) + (p.y - q.y) * (p.y - r.y) <= 0;
  }

  /** java.awt.Polygon.contains(x, y) for int vertices (the JDK's own crossing count). */
  function polygonContains(xs, ys, x, y) {
    const n = xs.length;
    if (n <= 2) return false;
    const minx = Math.min(...xs), maxx = Math.max(...xs);
    const miny = Math.min(...ys), maxy = Math.max(...ys);
    if (!(x >= minx && x < maxx && y >= miny && y < maxy)) return false;
    let hits = 0;
    let lastx = xs[n - 1], lasty = ys[n - 1];
    for (let i = 0; i < n; i++) {
      const curx = xs[i], cury = ys[i];
      if (cury !== lasty) {
        let leftx = 0, skip = false, test1 = 0, test2 = 0;
        if (curx < lastx) {
          if (x >= lastx) skip = true; else leftx = curx;
        } else {
          if (x >= curx) skip = true; else leftx = lastx;
        }
        if (!skip) {
          if (cury < lasty) {
            if (y < cury || y >= lasty) skip = true;
            else if (x < leftx) { hits++; skip = true; }
            else { test1 = x - curx; test2 = y - cury; }
          } else {
            if (y < lasty || y >= cury) skip = true;
            else if (x < leftx) { hits++; skip = true; }
            else { test1 = x - lastx; test2 = y - lasty; }
          }
        }
        if (!skip && test1 < (test2 / (lasty - cury)) * (lastx - curx)) hits++;
      }
      lastx = curx; lasty = cury;
    }
    return (hits & 1) !== 0;
  }

  const mid = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** VerifiedCompute: the midline and the three feet, for corners already labelled. */
  function labelled(A, B, C) {
    const Ma = mid(A, C), Mb = mid(B, C);
    const H = nearestPoint(C, Ma, Mb);
    const Ha = nearestPoint(A, Ma, Mb);
    const Hb = nearestPoint(B, Ma, Mb);
    const noDraw = [H, Ha, Hb].some((p) => Number.isNaN(p.x));
    return { A, B, C, Ma, Mb, H, Ha, Hb, noDraw };
  }

  /**
   * The applet's Compute(): label the corners as dragged, and when none of
   * the three tests passes (a foot inside the triangle, or H between Ha and
   * Hb), relabel by comparing angles: if the
   * angle at Cm is more than the angle at Am, A, B, C become Bm, Cm, Am;
   * otherwise Cm, Am, Bm.
   */
  function relabel(state) {
    const Am = state.A, Bm = state.B, Cm = state.C;
    const g = labelled(Am, Bm, Cm);
    const xs = [Am, Bm, Cm].map((q) => jround(q.x));
    const ys = [Am, Bm, Cm].map((q) => jround(q.y));
    const goodFit = (p) => polygonContains(xs, ys, jround(p.x), jround(p.y));
    if (goodFit(g.Ha) || goodFit(g.Hb) || isInside(g.H, g.Ha, g.Hb)) return g;
    return angleAt(Am, Cm, Bm) > angleAt(Bm, Am, Cm)
      ? labelled(Bm, Cm, Am)
      : labelled(Cm, Am, Bm);
  }

  const tri = (a, b, c, color) => ({ pts: [a, b, c], color });
  const quad = (a, b, c, d, color) => ({ pts: [a, b, c, d], color });

  /**
   * Everything the picture needs: the relabelled corners with the midline and
   * feet; `plan` (1: H between Ha and Hb, so the cap is cut along C-H; 2: Hb
   * between Ha and H; 3: the mirror image; 0: nothing to draw); `P`, the
   * extra point of plans 2 and 3; `fills`, the coloured pieces in the
   * applet's drawing order (only shown when "colorful"); and `lines`, the
   * applet's lines in order, each "ink" or "cut" (the pink ones).
   */
  function compute(state) {
    const g = relabel(state);
    const { A, B, C, Ma, Mb, H, Ha, Hb } = g;
    const out = { ...g, plan: 0, P: null, fills: [], lines: [] };
    if (g.noDraw) return out;
    const L = (a, b, kind) => out.lines.push({ a, b, kind });
    if (isInside(H, Ha, Hb)) {
      out.plan = 1;
      out.fills.push(
        tri(C, Ma, H, "red"), tri(A, Ma, Ha, "red"),
        tri(C, Mb, H, "blue"), tri(B, Mb, Hb, "blue"),
        quad(A, Ma, Mb, B, "pink"));
      L(Ma, Mb, "ink"); L(C, H, "ink");
      L(Ha, Ma, "cut"); L(Hb, Mb, "cut"); L(A, Ha, "cut"); L(B, Hb, "cut");
    } else if (isInside(Hb, Ha, H)) {
      out.plan = 2;
      const P = intersect(A, parallelTo(A, B, C), H, Ha);
      out.P = P;
      out.fills.push(
        tri(C, Ma, Mb, "red"), tri(A, P, Ma, "red"), tri(A, Ha, P, "blue"),
        tri(B, Hb, Mb, "blue"), quad(A, Ma, Hb, B, "pink"));
      L(Ma, Mb, "ink"); L(B, Hb, "ink");
      L(A, P, "cut"); L(A, Ha, "cut"); L(Ha, Ma, "cut");
    } else {
      out.plan = 3;
      const P = intersect(B, parallelTo(B, A, C), H, Hb);
      out.P = P;
      out.fills.push(
        tri(C, Ma, Mb, "blue"), tri(B, P, Mb, "blue"), tri(B, Hb, P, "red"),
        tri(A, Ha, Ma, "red"), quad(A, Ha, Mb, B, "pink"));
      L(Ma, Mb, "ink"); L(A, Ha, "ink");
      L(B, P, "cut"); L(B, Hb, "cut"); L(Hb, Mb, "cut");
    }
    out.fills = out.fills.filter((f) => f.pts.every((p) => !Number.isNaN(p.x) && !Number.isNaN(p.y)));
    out.lines = out.lines.filter((l) => !Number.isNaN(l.a.x + l.a.y + l.b.x + l.b.y));
    return out;
  }

  const area = (pts) => {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      s += p.x * q.y - q.x * p.y;
    }
    return Math.abs(s) / 2;
  };

  /**
   * The three pieces the triangle is cut into, with where each one goes:
   * { from, to, how } where how is "stay", "turn" (half a turn about
   * `center`) or "slide" (by `vector`). Null when there is nothing to draw.
   */
  function pieces(state) {
    const g = compute(state);
    const { A, B, C, Ma, Mb, H, Ha, Hb, P } = g;
    if (g.plan === 1) {
      return [
        { from: [C, Ma, H], to: [A, Ma, Ha], how: "turn", center: Ma },
        { from: [C, Mb, H], to: [B, Mb, Hb], how: "turn", center: Mb },
        { from: [A, Ma, Mb, B], to: [A, Ma, Mb, B], how: "stay" },
      ];
    }
    if (g.plan === 2) {
      return [
        { from: [C, Mb, Ma], to: [A, P, Ma], how: "turn", center: Ma },
        { from: [B, Hb, Mb], to: [A, Ha, P], how: "slide", vector: pt(A.x - B.x, A.y - B.y) },
        { from: [A, Ma, Hb, B], to: [A, Ma, Hb, B], how: "stay" },
      ];
    }
    if (g.plan === 3) {
      return [
        { from: [C, Ma, Mb], to: [B, P, Mb], how: "turn", center: Mb },
        { from: [A, Ha, Ma], to: [B, Hb, P], how: "slide", vector: pt(B.x - A.x, B.y - A.y) },
        { from: [A, Ha, Mb, B], to: [A, Ha, Mb, B], how: "stay" },
      ];
    }
    return null;
  }

  function inTriangle(p, a, b, c) {
    const e = 1e-6;
    const d1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const d2 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x);
    const d3 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x);
    return !((d1 < -e || d2 < -e || d3 < -e) && (d1 > e || d2 > e || d3 > e));
  }

  /** What the status line says: the triangle's area against the rectangle's. */
  function summary(state) {
    const g = compute(state);
    if (g.plan === 0 || area([g.A, g.B, g.C]) < 0.5) return null;
    const ps = pieces(state);
    const rectangleArea = area([g.A, g.Ha, g.Hb, g.B]);
    const to = ps.reduce((sum, p) => sum + area(p.to), 0);
    const from = ps.reduce((sum, p) => sum + area(p.from), 0);
    const eps = 1e-6 * (1 + rectangleArea);
    const inTri = (q) => inTriangle(q, g.A, g.B, g.C);
    const inRect = (q) => inTriangle(q, g.A, g.Ha, g.Hb) || inTriangle(q, g.A, g.Hb, g.B);
    return {
      plan: g.plan,
      // true when the three pieces lie inside the triangle and their images
      // fill the rectangle exactly (see the maths: false for some obtuse triangles)
      tiles: Math.abs(to - rectangleArea) <= eps && Math.abs(from - area([g.A, g.B, g.C])) <= eps
        && ps.every((p) => p.from.every(inTri) && p.to.every(inRect)),
      triangleArea: area([g.A, g.B, g.C]),
      rectangleArea,
      base: dist(g.A, g.B),
      height: dist(g.C, nearestPoint(g.C, g.A, g.B)),
    };
  }

  return {
    BOARD, start, withVertex, withShift, withColorful, withHint,
    relabel, compute, pieces, summary, area, polygonContains, jround,
  };
})();

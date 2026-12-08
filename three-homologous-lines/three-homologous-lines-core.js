"use strict";

/*
 * Three Homologous Lines, from Alexander Bogomolny's applet ThreeHomologousLines.
 *
 * Three directly similar figures are represented by three directed segments
 * A1B1, A2B2, A3B3. For each pair of segments, the center of the spiral
 * similarity mapping one to the other is O1 (A2B2 -> A3B3), O2 (A3B3 -> A1B1),
 * and O3 (A1B1 -> A2B2). The lines through the three segments meet pairwise at
 * D1, D2, D3. The theorem states that triangles D1D2D3 and O1O2O3 are in
 * perspective: the three lines D1O1, D2O2, D3O3 concur at a point U that lies
 * on the circle of similitude (the circumcircle of O1O2O3). Moreover, the two
 * Miquel/Pivot points V (of circles D1A2A3, D2A3A1, D3A1A2) and W (of circles
 * D1B2B3, D2B3B1, D3B1B2) also lie on that same circle.
 *
 * The construction is a transcription of ThreeHomologousLinesCanvas.Compute():
 * pairwise line intersections for D[i], GetSpiSimU() via the second
 * intersection of the two circles through D[i] for O[i], Average() of the three
 * pairwise intersections for U, V and W, and BestCircle() through U and the two
 * farthest centers O[i].
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeHomologousLinesCore, so the page loads it with a
 * plain <script> and the logic test loads it in Node. The state is plain data,
 * so it can be saved and handed to the tutor as it is.
 */
const ThreeHomologousLinesCore = (() => {
  // The applet's <APPLET WIDTH=400 HEIGHT=300> and 5-px hit radius.
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's Average(): ordinary centroid of three points. */
  const average = (a, b, c) => pt((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);

  /** GeoSDoub.Intersect for two lines given by pairs of points. */
  function intersectLines(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - b * d;
    if (!(Math.abs(det) >= EPS)) return null;
    return pt((b * f - c * e) / det, (c * d - a * f) / det);
  }

  /** GeoSDoub.FindCircumcenter, determinant form. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!(Math.abs(d) >= EPS)) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
  }

  /** ThreeHomologousLinesCanvas.GetCircle: circumcenter and average radius. */
  function circle(a, b, c) {
    if (!a || !b || !c) return null;
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!Number.isFinite(radius) || radius < EPS) return null;
    return { center, radius };
  }

  /** GeoSDoub.Intersect for two circles: returns 0 or 2 points. */
  function intersectCircles(c1, c2) {
    if (!c1 || !c2) return [];
    const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return [];
    const sum = c1.radius + c2.radius;
    const diff = Math.abs(c1.radius - c2.radius);
    if (d > sum + 1e-6 || d < diff - 1e-6) return [];
    const a = (c1.radius * c1.radius - c2.radius * c2.radius + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, c1.radius * c1.radius - a * a));
    const bx = c1.center.x + (dx * a) / d;
    const by = c1.center.y + (dy * a) / d;
    return [
      pt(bx - (dy * h) / d, by + (dx * h) / d),
      pt(bx + (dy * h) / d, by - (dx * h) / d),
    ];
  }

  /**
   * ThreeHomologousLinesCanvas.Other: given the two intersection points of two
   * circles that already meet at `ref`, return the other intersection point.
   */
  function otherPoint(pts, ref) {
    if (!pts || pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    return distance(pts[0], ref) < distance(pts[1], ref) ? pts[1] : pts[0];
  }

  /**
   * ThreeHomologousLinesCanvas.GetSpiSimU: the spiral similarity center of
   * segment (a1, b1) -> (a2, b2) as the second intersection of circles
   * (a1, a2, d) and (b1, b2, d), where d is the intersection of lines a1b1
   * and a2b2.
   */
  function getSpiSim(a1, a2, b1, b2, d) {
    const cA = circle(a1, a2, d);
    const cB = circle(b1, b2, d);
    const pts = intersectCircles(cA, cB);
    const center = pts.length ? otherPoint(pts, d) : null;
    return { center, cA, cB };
  }

  /**
   * ThreeHomologousLinesCanvas.BestCircle: circle through U and the two
   * farthest centers O[i], O[j]. Falls back to circle(O[0], O[1], O[2]) when
   * U is unavailable.
   */
  function bestCircle(O, U) {
    if (!O[0] || !O[1] || !O[2]) return null;
    if (!U) return circle(O[0], O[1], O[2]);
    let i = 0, j = 1;
    let maxD = distance(O[0], O[1]);
    const d02 = distance(O[0], O[2]);
    if (d02 > maxD) { j = 2; maxD = d02; }
    const d12 = distance(O[1], O[2]);
    if (d12 > maxD) { i = 1; j = 2; }
    return circle(U, O[i], O[j]) || circle(O[0], O[1], O[2]);
  }

  /** The initial segments built in ThreeHomologousLinesCanvas.init() for 400x300. */
  function start() {
    const { width: w, height: h } = APPLET;
    const x0 = w / 2;
    const y0 = h / 2 - 40;
    const r = Math.floor(Math.min(w, h) / 3);
    let ang = 1.0471975511965976; // PI / 3

    const A0 = pt(x0, y0);
    const B0 = pt(x0 + r * Math.cos(ang), y0 + r * Math.sin(ang));

    ang += 0.8975979010256552; // 2 * PI / 7
    let dx = (r / 2) * Math.cos(ang);
    let dy = (r / 2) * Math.sin(ang);
    ang += 2.019595277307724; // 9 * PI / 14
    const A1 = pt(A0.x + dx, A0.y + dy);
    const B1 = pt(A1.x + ((2 * r) / 3) * Math.cos(ang), A1.y + ((2 * r) / 3) * Math.sin(ang) + 5);

    ang += 1.7951958020513104; // 4 * PI / 7
    dx = ((2 * r) / 3) * Math.cos(ang);
    dy = ((2 * r) / 3) * Math.sin(ang);
    ang += 2.243994752564138; // 5 * PI / 7
    const A2 = pt(A0.x + dx, A0.y + dy);
    const B2 = pt(A2.x + (r / 2) * Math.cos(ang), A2.y + (r / 2) * Math.sin(ang));

    return {
      A: [A0, A1, A2],
      B: [B0, B1, B2],
      showNames: false,
      showTriangle: false,
      showCircle: false,
      showPerspective: false,
      showLines: false,
      showCenters: false,
      showHintA: false,
      showHintB: false,
    };
  }

  /**
   * Drag an endpoint ("A1".."A3", "B1".."B3") or translate a whole segment by
   * its midpoint ("M1".."M3"). Clamped inside the canvas with a small margin.
   */
  function withPoint(state, name, p) {
    const m = /^([ABM])([123])$/.exec(name);
    if (!m) return state;
    const kind = m[1], idx = Number(m[2]) - 1;
    const loX = APPLET.margin, hiX = APPLET.width - APPLET.margin;
    const loY = APPLET.margin, hiY = APPLET.height - APPLET.margin;
    const A = state.A.slice();
    const B = state.B.slice();

    if (kind === "A") {
      A[idx] = pt(clamp(p.x, loX, hiX), clamp(p.y, loY, hiY));
    } else if (kind === "B") {
      B[idx] = pt(clamp(p.x, loX, hiX), clamp(p.y, loY, hiY));
    } else {
      const mid = midpoint(A[idx], B[idx]);
      let dx = p.x - mid.x, dy = p.y - mid.y;
      const minX = Math.min(A[idx].x, B[idx].x), maxX = Math.max(A[idx].x, B[idx].x);
      const minY = Math.min(A[idx].y, B[idx].y), maxY = Math.max(A[idx].y, B[idx].y);
      dx = clamp(dx, loX - minX, hiX - maxX);
      dy = clamp(dy, loY - minY, hiY - maxY);
      A[idx] = pt(A[idx].x + dx, A[idx].y + dy);
      B[idx] = pt(B[idx].x + dx, B[idx].y + dy);
    }
    return { ...state, A, B };
  }

  /** The eight checkboxes of ThreeHomologousLinesPanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /**
   * ThreeHomologousLinesCanvas.Compute(), transcribed. A null point, line or
   * circle means two segments are parallel, degenerate, or coincident.
   */
  function compute(state) {
    const { A, B } = state;
    const midpoints = [0, 1, 2].map((i) => midpoint(A[i], B[i]));
    const sides = [0, 1, 2].map((i) => (distance(A[i], B[i]) > EPS ? { p: A[i], q: B[i] } : null));

    const D = [null, null, null];
    const O = [null, null, null];
    const circles = [[null, null], [null, null], [null, null]];

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const k = (i + 2) % 3;
      if (sides[j] && sides[k]) {
        D[i] = intersectLines(A[j], B[j], A[k], B[k]);
      }
      if (D[i]) {
        const res = getSpiSim(A[j], A[k], B[j], B[k], D[i]);
        circles[i] = [res.cA, res.cB];
        O[i] = res.center;
      }
    }

    const cevians = [0, 1, 2].map((i) =>
      O[i] && D[i] && distance(O[i], D[i]) > EPS ? { p: O[i], q: D[i] } : null
    );

    const u01 = cevians[0] && cevians[1] ? intersectLines(cevians[0].p, cevians[0].q, cevians[1].p, cevians[1].q) : null;
    const u12 = cevians[1] && cevians[2] ? intersectLines(cevians[1].p, cevians[1].q, cevians[2].p, cevians[2].q) : null;
    const u20 = cevians[2] && cevians[0] ? intersectLines(cevians[2].p, cevians[2].q, cevians[0].p, cevians[0].q) : null;
    const U = u01 && u12 && u20 ? average(u01, u12, u20) : (u01 || u12 || u20 || null);

    const v01 = circles[0][0] && circles[1][0] ? otherPoint(intersectCircles(circles[0][0], circles[1][0]), A[2]) : null;
    const v12 = circles[1][0] && circles[2][0] ? otherPoint(intersectCircles(circles[1][0], circles[2][0]), A[0]) : null;
    const v20 = circles[2][0] && circles[0][0] ? otherPoint(intersectCircles(circles[2][0], circles[0][0]), A[1]) : null;
    const V = v01 && v12 && v20 ? average(v01, v12, v20) : (v01 || v12 || v20 || null);

    const w01 = circles[0][1] && circles[1][1] ? otherPoint(intersectCircles(circles[0][1], circles[1][1]), B[2]) : null;
    const w12 = circles[1][1] && circles[2][1] ? otherPoint(intersectCircles(circles[1][1], circles[2][1]), B[0]) : null;
    const w20 = circles[2][1] && circles[0][1] ? otherPoint(intersectCircles(circles[2][1], circles[0][1]), B[1]) : null;
    const W = w01 && w12 && w20 ? average(w01, w12, w20) : (w01 || w12 || w20 || null);

    const circleP = bestCircle(O, U);
    const simCircle = circle(O[0], O[1], O[2]);
    const labelCenter = average(midpoints[0], midpoints[1], midpoints[2]);

    return {
      A, B, midpoints, sides, D, O, circles, cevians,
      u01, u12, u20, U,
      v01, v12, v20, V,
      w01, w12, w20, W,
      circleP, simCircle, labelCenter,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    midpoint, distance, average,
    intersectLines, circumcenter, circle, intersectCircles, otherPoint, getSpiSim, bestCircle,
  };
})();

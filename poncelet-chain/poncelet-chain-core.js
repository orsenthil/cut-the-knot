"use strict";

/*
 * Poncelet Chain — the construction behind Alexander Bogomolny's Java applet
 * PonceletChain (the cut-the-knot page still embeds it twice, at 600 by 460).
 *
 * The applet keeps two circles, each as a draggable centre and a draggable
 * point on its circumference, plus a red starting point P on the big circle.
 * From P it draws a tangent to the small circle, follows that line to the big
 * circle, draws another tangent from there, and so on. If the last line comes
 * back to P the broken line is a polygon: Poncelet's porism says that moving P
 * then gives infinitely many polygons for the same two circles.
 *
 * The routines below follow PonceletChainCanvas.java bytecode, including the
 * quirks of its shared geometry library: FindTangentPoint picks one of the two
 * tangent points by GeoSDoub.FindOrientation; CrossCircleAndLine prefers the
 * intersection more than one pixel past the tangent point; Intersect treats a
 * determinant under one pixel as parallel; InsideSegment calls the chain
 * "closed" when a crossing lands within three pixels of the first segment's
 * ends; and the chain stops after 51 segments.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */

const PonceletChainCore = (() => {
  // The applet's <APPLET WIDTH=600 HEIGHT=460>. Reset() uses min(w,h)/6 for
  // the small radius, twice that for the big one, and offsets the small
  // centre 30 pixels to the left of the big one.
  const WIDTH = 600;
  const HEIGHT = 460;
  const OFFSET = 30;
  const SIXTH = Math.min(WIDTH, HEIGHT) / 6;
  const LIMIT = 50;             // DrawChain: stop when count > 50
  const EDGE = 0.001;           // keep handles just inside the board

  const HANDLES = ["innerCenter", "innerPoint", "outerCenter", "outerPoint", "p"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
  }

  /** GeoSDoub.FindOrientation: +1 when c is left of the directed line a->b. */
  function orientation(a, b, c) {
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return cross > 0 ? 1 : -1;
  }

  /** The position Reset() builds for a 600 by 460 applet. */
  function start(options) {
    const o = options || {};
    const innerCenter = { x: WIDTH / 2 - OFFSET, y: HEIGHT / 2 };
    const innerPoint = { x: innerCenter.x + SIXTH, y: innerCenter.y };
    const outerCenter = { x: WIDTH / 2, y: HEIGHT / 2 };
    const outerPoint = { x: outerCenter.x + 2 * SIXTH, y: outerCenter.y };
    const p = { x: outerCenter.x, y: outerCenter.y - 2 * SIXTH };
    const s = { innerCenter, innerPoint, outerCenter, outerPoint, p };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    return s;
  }

  /** MoveableCircle.GetRadius: distance from its centre to its blue point. */
  function radii(s) {
    return { inner: dist(s.innerCenter, s.innerPoint), outer: dist(s.outerCenter, s.outerPoint) };
  }

  /**
   * GeoSDoub.Intersect(DoubCircle, DoubCircle), transcribed from the bytecode.
   * IntersectCirclesX solves x = m*y + b when |dx| > 1 (so its first root has
   * the larger y); IntersectCirclesY solves y = m*x + b when |dy| > 1 (first
   * root has the larger x). Coincident centres give two copies of c1.
   */
  function circleIntersections(c1, r1, c2, r2) {
    if (Math.abs(c1.x - c2.x) > 1) {
      const m = -(c1.y - c2.y) / (c1.x - c2.x);
      const b = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
        - r1 * r1 + r2 * r2) / (2 * (c1.x - c2.x));
      const k = b - c1.x;
      const a = 1 + m * m;
      const bb = 2 * (m * k - c1.y);
      const c = k * k + c1.y * c1.y - r1 * r1;
      const d = bb * bb - 4 * a * c;
      if (d < 0) return null;
      const root = Math.sqrt(d);
      const y1 = (-bb + root) / (2 * a), y2 = (-bb - root) / (2 * a);
      return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
    }
    if (Math.abs(c1.y - c2.y) > 1) {
      const m = -(c1.x - c2.x) / (c1.y - c2.y);
      const b = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x
        - r1 * r1 + r2 * r2) / (2 * (c1.y - c2.y));
      const k = b - c1.y;
      const a = 1 + m * m;
      const bb = 2 * (m * k - c1.x);
      const c = k * k + c1.x * c1.x - r1 * r1;
      const d = bb * bb - 4 * a * c;
      if (d < 0) return null;
      const root = Math.sqrt(d);
      const x1 = (-bb + root) / (2 * a), x2 = (-bb - root) / (2 * a);
      return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
    }
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }

  /** PonceletChainCanvas.FindTangentPoint: the tangent heading clockwise. */
  function findTangentPoint(circle, from) {
    const r = circle.r;
    const h2 = sqDist(circle.center, from) - r * r;
    if (h2 <= 0) return null;                 // the point is inside/on the circle
    const hits = circleIntersections(circle.center, r, from, Math.sqrt(h2));
    if (!hits) return null;
    return orientation(circle.center, from, hits[0]) > 0 ? hits[1] : hits[0];
  }

  /**
   * PonceletChainCanvas.CrossCircleAndLine. Its second and third arguments are
   * cur and the tangent point, but the bytecode puts the tangent point at the
   * base of the parametrisation: q = tangent + t*(tangent - cur). The far
   * crossing is kept when it is more than one pixel from cur.
   */
  function crossCircleAndLine(circle, cur, tangent) {
    const dx = tangent.x - cur.x, dy = tangent.y - cur.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 0.1) return null;
    const b = 2 * ((tangent.x - circle.center.x) * dx + (tangent.y - circle.center.y) * dy);
    const c = sqDist(tangent, circle.center) - circle.r * circle.r;
    const disc = b * b - 4 * len2 * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    let t = (-b + root) / (2 * len2);
    let q = { x: tangent.x + t * dx, y: tangent.y + t * dy };
    if (dist(cur, q) > 1) return q;
    t = (-b - root) / (2 * len2);
    return { x: tangent.x + t * dx, y: tangent.y + t * dy };
  }

  /** GeoSDoub.Intersect(DoubPoint x4): |det| < 1 means parallel. */
  function lineIntersection(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * PonceletChainCanvas.InsideSegment. It sets the applet's IsClosed field as
   * a side effect when the crossing is within three pixels of either end.
   */
  function insideSegment(i, a, b, mark) {
    const ab = dist(a, b), ac = dist(a, i), bc = dist(b, i);
    if (ab < 3 || ac < 3) mark.closed = true;
    return Math.abs(bc - ab - ac) < 2;
  }

  function segmentsCross(a, b, c, d, mark) {
    const i = lineIntersection(a, b, c, d);
    if (!finite(i)) return false;
    return insideSegment(i, a, b, mark) && insideSegment(i, c, d, mark);
  }

  /**
   * PonceletChainCanvas.DrawChain: vertices of the tangent polygon and the
   * applet's own closed flag. stops is "closed", "crossed", "no-tangent",
   * "no-crossing" or "limit".
   */
  function chain(s) {
    const r = radii(s);
    const inner = { center: s.innerCenter, r: r.inner };
    const outer = { center: s.outerCenter, r: r.outer };
    const mark = { closed: false };
    const points = [copy(s.p)];
    let first = null, count = 0, stops = null;
    let cur = copy(s.p);
    for (;;) {
      const tangent = findTangentPoint(inner, cur);
      if (!tangent) { stops = "no-tangent"; break; }
      const next = crossCircleAndLine(outer, cur, tangent);
      if (!next) { stops = "no-crossing"; break; }
      points.push(next);
      if (count === 0) {
        first = { a: cur, b: next };
        count = 1;
      } else if (count === 1) {
        count = 2;
      } else {
        count++;
        if (segmentsCross(first.a, first.b, cur, next, mark)) {
          stops = mark.closed ? "closed" : "crossed";
          break;
        }
        if (count > LIMIT) { stops = "limit"; break; }
      }
      cur = next;
    }
    return { points, edges: points.length - 1, closed: mark.closed, stops };
  }

  /** CTKMoveableDoub.RestrictToCircle: radial projection of a dragged point. */
  function projectOnCircle(p, center, radius) {
    const d = dist(center, p);
    if (!finite(p) || !Number.isFinite(radius) || d < 1e-9) return copy(center);
    return add(center, mul(sub(p, center), radius / d));
  }

  /** MoveableCircle.UpdateBPoints: keep the red point on a changed circle. */
  function updateBoundary(s) {
    const next = {};
    for (const name of HANDLES) next[name] = copy(s[name]);
    next.p = projectOnCircle(s.p, s.outerCenter, radii(s).outer);
    return next;
  }

  /** A concentric pair with r/R = cos(pi/n): a regular n-gon closes. */
  function polygonPreset(n) {
    const sides = Math.round(n);
    if (!Number.isFinite(sides) || sides < 3 || sides > 12) return start();
    const center = { x: WIDTH / 2, y: HEIGHT / 2 };
    const outer = 180;
    const inner = outer * Math.cos(Math.PI / sides);
    return {
      innerCenter: copy(center),
      innerPoint: { x: center.x + inner, y: center.y },
      outerCenter: copy(center),
      outerPoint: { x: center.x + outer, y: center.y },
      p: { x: center.x, y: center.y - outer },
    };
  }

  /** The moves the page's controls and handles can ask for. */
  function move(s, action) {
    if (!action) return null;
    if (action.type === "reset") return start();
    if (action.type === "polygon") return polygonPreset(action.n);
    if (action.type !== "handle" || !HANDLES.includes(action.name)) return null;
    const q = clampPoint(action.point);
    if (!q) return null;
    const next = {};
    for (const name of HANDLES) next[name] = copy(s[name]);
    if (action.name === "innerCenter" || action.name === "outerCenter") {
      // The applet drags the centre point itself; the blue point stays put,
      // so GetRadius() silently changes too.
      next[action.name] = q;
    } else if (action.name === "innerPoint") {
      next.innerPoint = q;
    } else if (action.name === "outerPoint") {
      next.outerPoint = q;
      next.p = projectOnCircle(s.p, s.outerCenter, dist(s.outerCenter, q));
    } else if (action.name === "p") {
      next.p = projectOnCircle(q, s.outerCenter, radii(s).outer);
    }
    return updateBoundary(next);
  }

  /** The page is an illustration: a closed polygon is the explored moment. */
  function result(s) {
    return chain(s).closed ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, HANDLES, LIMIT,
    add, sub, mul, dot, dist, sqDist, finite, copy, clamp, clampPoint,
    orientation, radii, start, circleIntersections, findTangentPoint,
    crossCircleAndLine, lineIntersection, insideSegment, segmentsCross,
    chain, projectOnCircle, updateBoundary, polygonPreset, move, result,
  };
})();

"use strict";

/*
 * Lemoine, from Alexander Bogomolny's applet Lemoine.
 *
 * A triangle ABC with draggable corners. The applet constructs one point from
 * it: each corner is reflected in the opposite side, the corner and its
 * reflection are joined, and that line meets the side at the foot of the
 * altitude; two altitudes meet at the orthocenter. The applet's class is
 * called Lemoine, but the point it actually builds is the orthocenter, not the
 * Lemoine (symmedian) point, and the port says so.
 *
 * Clicking the canvas starts two walks. Each step drops a perpendicular from
 * the last point onto one side line, in the applet's fixed order, and the
 * applet draws the little triangle that each new point makes with two corners.
 * Three projections in a row have rank one, so each walk settles into a
 * three-point cycle, one point per side.
 *
 * This file is a transcription of LemoineCanvas.ComputeLemoine, DrawIterations,
 * CollectIterations, ClearVector and DrawCircle, and of the GeoSDoub helpers
 * they call (FindOrientation, ComputeAngle, Rotate, Intersect,
 * ReflectPointInLine, FindAngleBisector, NearestPoint, FindCircumcenter). It
 * has no DOM and defines one global, LemoineCore.
 */
const LemoineCore = (() => {
  /* GeoSDoub.Intersect returns a NaN point when |det| < 1 (screen pixels). */
  const PARALLEL = 1;

  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  function sqDist(p, q) {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  }

  function dist(p, q) {
    return Math.sqrt(sqDist(p, q));
  }

  /* GeoSDoub.FindOrientation: 1 when r is left of p->q, -1 otherwise. */
  function orientation(p, q, r) {
    const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + (p.x * q.y - q.x * p.y);
    return v > 0 ? 1 : -1;
  }

  /* GeoSDoub.ComputeAngle: the angle at p in the triangle p q r, in radians. */
  function angleAt(p, q, r) {
    const a = sqDist(p, q), b = sqDist(p, r), c = sqDist(q, r);
    return Math.acos(((a + b - c) / 2) / Math.sqrt(a) / Math.sqrt(b));
  }

  /* GeoSDoub.Rotate: turn p about center by angle, clockwise when orient is 1. */
  function rotate(center, p, angle, orient) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = p.x - center.x, dy = p.y - center.y;
    return {
      x: center.x + c * dx - orient * s * dy,
      y: center.y + orient * s * dx + c * dy,
    };
  }

  /* GeoSDoub.Intersect: where line ab meets line cd, or a NaN point. */
  function intersect(a, b, c, d) {
    const D1 = a.y - b.y, D2 = b.x - a.x, D3 = a.x * b.y - a.y * b.x;
    const D4 = c.y - d.y, D5 = d.x - c.x, D6 = c.x * d.y - c.y * d.x;
    const X = D2 * D6 - D5 * D3;
    const Y = D3 * D4 - D6 * D1;
    const D = D1 * D5 - D4 * D2;
    if (Math.abs(D) < PARALLEL) return { x: NaN, y: NaN };
    return { x: X / D, y: Y / D };
  }

  /* GeoSDoub.ReflectPointInLine(p, a, b): the mirror image of p in line ab. */
  function reflectInLine(p, a, b) {
    const angle = angleAt(b, p, a);
    const orient = orientation(b, p, a);
    return rotate(b, p, 2 * angle, orient);
  }

  /*
   * The applet names the side line by its midpoint and the foot of the angle
   * bisector. On an isosceles triangle those two points are the same, so the
   * line has no direction and the applet's arithmetic gives NaN (it would do
   * so for its own starting equilateral triangle if the corners were not
   * truncated to whole pixels). The side's own endpoints name the same line,
   * so they are used when the two points fall within 0.1 of each other.
   */
  function reflectInSide(p, q, r, bisectorFoot) {
    const m = midpoint(q, r);
    if (sqDist(m, bisectorFoot) < 0.01) return reflectInLine(p, q, r);
    return reflectInLine(p, m, bisectorFoot);
  }

  /* GeoSDoub.FindAngleBisector(p, q, r): where p's bisector meets line qr. */
  function angleBisectorFoot(p, q, r) {
    const half = angleAt(p, q, r) / 2;
    const orient = orientation(p, q, r);
    const s = rotate(p, q, half, orient);
    return intersect(p, s, q, r);
  }

  /*
   * GeoSDoub.NearestPoint(p, a, b): the perpendicular foot of p on line ab,
   * except that a point already within 0.1 of a is returned unchanged.
   */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /* GeoSDoub.FindCircumcenter. */
  function circumcenter(p0, p1, p2) {
    const m01 = midpoint(p0, p1), m12 = midpoint(p1, p2);
    const d1 = { x: m01.x + (p1.y - p0.y), y: m01.y - (p1.x - p0.x) };
    const d2 = { x: m12.x + (p2.y - p1.y), y: m12.y - (p2.x - p1.x) };
    return intersect(m01, d1, m12, d2);
  }

  /* DrawCircle: the circle through the last three positive walk points. */
  function circleThrough(p0, p1, p2) {
    const center = circumcenter(p0, p1, p2);
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    return { center, radius: dist(center, p0) };
  }

  /* m_Lines: BC, CA, AB in the applet's order. */
  const SIDES = [[1, 2], [2, 0], [0, 1]];

  /*
   * LemoineCanvas.ComputeLemoine, step for step: the bisector feet and side
   * midpoints give the side lines, the reflections give the altitude feet,
   * and two altitudes meet at the point the applet calls Lemoine.
   */
  function center(abc) {
    const [A, B, C] = abc;
    const footA = angleBisectorFoot(A, B, C);   // bisector from A, on BC
    const footB = angleBisectorFoot(B, A, C);   // from B, on CA
    const footC = angleBisectorFoot(C, B, A);   // from C, on AB
    const mirrorA = reflectInSide(A, B, C, footA);  // A across BC
    const altA = intersect(mirrorA, A, B, C);       // foot of the altitude from A
    const mirrorB = reflectInSide(B, C, A, footB);  // B across CA
    const altB = intersect(mirrorB, B, A, C);
    const mirrorC = reflectInSide(C, A, B, footC);  // C across AB
    const altC = intersect(mirrorC, C, A, B);
    void altC; // the applet computes it too and never uses it
    return intersect(altA, A, altB, B);
  }

  /* The applet's half-turn: each corner reflected through the point. */
  function reflectedTriangle(abc, p) {
    return abc.map((q) => ({ x: 2 * p.x - q.x, y: 2 * p.y - q.y }));
  }

  /* ClearVector: past 24 points keep only the last Which + 4. */
  function trim(points, which) {
    if (points.length <= 24) return points.slice();
    return points.slice(points.length - (which + 4));
  }

  /* CollectIterations: one projection per walk, on this step's side lines. */
  function collect(walks, abc, which) {
    const neg = trim(walks.neg, which);
    const pos = trim(walks.pos, which);
    const negSide = SIDES[which];
    const posSide = SIDES[which === 1 ? 2 : which === 2 ? 1 : 0];
    const negLast = neg[neg.length - 1];
    const posLast = pos[pos.length - 1];
    neg.push(nearestPoint(negLast, abc[negSide[0]], abc[negSide[1]]));
    pos.push(nearestPoint(posLast, abc[posSide[0]], abc[posSide[1]]));
    return { neg, pos };
  }

  /* DrawIterations: collect, then Which = (Which + 1) % 3. */
  function step(state) {
    if (!state.walks) return state;
    const walks = collect(state.walks, state.ABC, state.which);
    return Object.assign({}, state, { walks, which: (state.which + 1) % 3 });
  }

  /*
   * GetPoint(i): the three starting corners, an equilateral triangle on a
   * circle of radius min(width, height) / 3, A up-left, B right, C down-left.
   */
  function start(options) {
    const width = (options && options.width) || 480;
    const height = (options && options.height) || 360;
    const r = Math.min(width, height) / 3;
    const ABC = [0, 1, 2].map((i) => ({
      x: width / 2 + r * Math.cos(((i - 1) * 2 * Math.PI) / 3),
      y: height / 2 + r * Math.sin(((i - 1) * 2 * Math.PI) / 3),
    }));
    return {
      ABC,
      point: { x: width / 2 + r / 3, y: height / 2 + r / 3 },
      walks: null,
      which: 0,
      show: { red: true, blue: false, pointCircle: false, reflection: false },
    };
  }

  /*
   * The applet's transitions: dragging a corner clears the walks, clicking a
   * new spot restarts them there, the checkboxes only change what is drawn.
   */
  function move(state, action) {
    switch (action.type) {
      case "vertex": {
        const ABC = state.ABC.map((p, i) =>
          i === action.index ? { x: action.point.x, y: action.point.y } : p);
        return Object.assign({}, state, { ABC, walks: null, which: 0 });
      }
      case "point": {
        const point = { x: action.point.x, y: action.point.y };
        if (!state.walks) return Object.assign({}, state, { point });
        return Object.assign({}, state, {
          point, walks: { neg: [point], pos: [point] }, which: 0,
        });
      }
      case "start": {
        const point = action.point || state.point;
        return Object.assign({}, state, {
          point, walks: { neg: [point], pos: [point] }, which: 0,
        });
      }
      case "step":
        return step(state);
      case "toggle":
        return Object.assign({}, state, {
          show: Object.assign({}, state.show, { [action.name]: action.on }),
        });
      case "reset":
        return start(action.options);
      default:
        return state;
    }
  }

  /* The blue circle, or null while there are fewer than three blue points. */
  function walkCircle(state) {
    if (!state.walks) return null;
    const pos = state.walks.pos;
    if (pos.length < 3) return null;
    return circleThrough(pos[pos.length - 1], pos[pos.length - 2], pos[pos.length - 3]);
  }

  /*
   * True once both walks hardly move any more: the three-step map has reached
   * its fixed cycle, so the last point is close to the one three steps back.
   */
  function settled(state) {
    if (!state.walks) return false;
    const neg = state.walks.neg, pos = state.walks.pos;
    if (neg.length < 4 || pos.length < 4) return false;
    return dist(neg[neg.length - 1], neg[neg.length - 4]) < 0.25 &&
      dist(pos[pos.length - 1], pos[pos.length - 4]) < 0.25;
  }

  return {
    SIDES, start, move, step, center, reflectedTriangle, walkCircle, settled,
    nearestPoint, intersect, reflectInLine, angleBisectorFoot, circumcenter,
    rotate, orientation, angleAt, midpoint, dist, sqDist, trim,
  };
})();

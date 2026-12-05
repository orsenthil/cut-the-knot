"use strict";

/*
 * Simpson — the geometry behind Alexander Bogomolny's applet Simpson, on the
 * cut-the-knot page "Simson Line: What is it?". The live page now shows a
 * GeoGebra figure (28 November 2015); a 2010 Wayback capture still embeds the
 * Java applet, whose byte code is transcribed here.
 *
 * Drag the triangle ABC and the point P. Dropping perpendiculars from P onto
 * the three sides gives the feet A', B', C'. They form a triangle unless P is
 * on the circumcircle of ABC, when they lie on one straight line: the Simson
 * line. The two checkboxes of the original panel — "Perpendiculars to sides"
 * and "Pedal Triangle" — reveal the right-angle marks and the pedal figure.
 *
 * The one idea the code relies on is SimpsonCanvas.DrawPerp together with
 * GeoSDoub.NearestPoint and FindCircumcenter: each foot is the orthogonal
 * projection onto the whole side line (with the applet's snap near a side's
 * first endpoint), the circumcentre is the intersection of two shifted
 * perpendicular bisectors, and the radius is the mean of the three distances.
 * The applet draws its red circle when |Dist(P,O) − r| < 1; the same test picks
 * the extended Simson line instead of the pedal triangle.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SimpsonCore, so the page loads it with a plain
 * <script> and porting/check-simpson.mjs loads it in Node. Positions are plain
 * data, and functions return a new position without changing what they got.
 */
const SimpsonCore = (() => {
  const VIEW = { width: 400, height: 250 }; // applet parameters: 400 / 250 "seems optimal"
  const START_ANGLES = { A: -1.6, B: -4.0, C: -0.2 }; // SimpsonCanvas.init
  const ON_CIRCLE = 1; // DrawPerp: abs(Dist(P, circle) - circle.r) < 1
  const FOOT_SNAP = 0.1; // GeoSDoub.NearestPoint: SqDist(A,P) < 0.1 returns P
  const NAMES = ["A", "B", "C", "P"];
  const OPTION_KEYS = ["showNames", "showPerps", "showPedal"];
  const EDGE = 8; // keep a dragged handle inside the viewBox

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: lines through p,q and r,s; |det| < 1 gives NaN. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter, then SimpsonCanvas.GetCircle's mean radius. */
  function circumcircle(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const u = { x: m1.x + b.y - a.y, y: m1.y - b.x + a.x };
    const v = { x: m2.x + c.y - b.y, y: m2.y - c.x + b.x };
    const center = intersect(m1, u, m2, v);
    const r = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { x: center.x, y: center.y, r };
  }

  /** GeoSDoub.NearestPoint(P,X,Y): the foot on the infinite line XY. */
  function nearestPoint(p, x, y) {
    if (sqDist(x, p) < FOOT_SNAP) return copy(p);
    const dx = y.x - x.x, dy = y.y - x.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return copy(x);
    const t = (dx * (p.x - x.x) + dy * (p.y - x.y)) / len2;
    return { x: x.x + dx * t, y: x.y + dy * t };
  }

  /**
   * DoubLine.SetBounds + Draw: extend a line to the edges of the rectangle.
   * Used for the Simson line, which the applet draws right across the canvas.
   */
  function clipLine(p, q, rect) {
    const width = rect ? rect.width : VIEW.width;
    const height = rect ? rect.height : VIEW.height;
    const x0 = rect && rect.x ? rect.x : 0;
    const y0 = rect && rect.y ? rect.y : 0;
    if (Math.abs(q.x - p.x) < 0.1) {
      return [{ x: p.x, y: y0 }, { x: p.x, y: y0 + height }];
    }
    const slope = (q.y - p.y) / (q.x - p.x);
    if (Math.abs(slope) < 1) {
      return [
        { x: x0, y: p.y + slope * (x0 - p.x) },
        { x: x0 + width, y: p.y + slope * (x0 + width - p.x) },
      ];
    }
    return [
      { x: p.x + (y0 - p.y) / slope, y: y0 },
      { x: p.x + (y0 + height - p.y) / slope, y: y0 + height },
    ];
  }

  /** The opening picture: three points at fixed angles, P at the centroid. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    const cx = width / 2, cy = height / 2;
    const radius = Math.floor(Math.min(width, height) / 3); // Java integer division
    const onCircle = (a) => ({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
    const A = onCircle(START_ANGLES.A);
    const B = onCircle(START_ANGLES.B);
    const C = onCircle(START_ANGLES.C);
    const state = {
      A: copy(A), B: copy(B), C: copy(C),
      P: { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 },
      showNames: false, // the applet's ShowNames parameter, not a checkbox
      showPerps: false,
      showPedal: false,
      moves: 0,
      explored: false,
    };
    for (const name of NAMES) {
      if (o[name] && finite(o[name])) {
        state[name] = {
          x: clamp(o[name].x, EDGE, width - EDGE),
          y: clamp(o[name].y, EDGE, height - EDGE),
        };
      }
    }
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /** Everything the drawing needs, in SimpsonCanvas.DrawPerp's order. */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C, P = state.P;
    const sides = [[B, C], [C, A], [A, B]];
    const feet = [
      nearestPoint(P, B, C), // A'
      nearestPoint(P, C, A), // B'
      nearestPoint(P, A, B), // C'
    ];
    const circle = circumcircle(A, B, C);
    const onCircle = finite(circle) && Math.abs(dist(P, circle) - circle.r) < ON_CIRCLE;
    return {
      feet, sides, circle, onCircle,
      simson: onCircle ? clipLine(feet[0], feet[1]) : null,
      area: finite(circle) && feet.every(finite)
        ? cross(feet[0], feet[1], feet[2]) : NaN,
    };
  }

  /** Signed area of the pedal triangle divided by the circumradius. */
  function lineError(state) {
    const d = compute(state);
    return d.area / (finite(d.circle) && d.circle.r > 0 ? d.circle.r : 1);
  }

  /** Angle at v between vp and vq, in radians (unsigned, 0 when degenerate). */
  function angleAt(v, p, q) {
    const a = { x: p.x - v.x, y: p.y - v.y };
    const b = { x: q.x - v.x, y: q.y - v.y };
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (n === 0) return NaN;
    return Math.acos(clamp((a.x * b.x + a.y * b.y) / n, -1, 1));
  }

  /** Put the result of an exploration into the shared status line. */
  function afterAction(state) {
    return { ...state, moves: state.moves + 1, explored: true };
  }

  /** A new position with one of the four draggable points moved. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !p || !finite(p)) return state;
    return afterAction({
      ...state,
      [name]: {
        x: clamp(p.x, EDGE, VIEW.width - EDGE),
        y: clamp(p.y, EDGE, VIEW.height - EDGE),
      },
    });
  }

  /** A new position with one of the applet's three switches changed. */
  function withOption(state, name, value) {
    if (!OPTION_KEYS.includes(name)) return state;
    return afterAction({ ...state, [name]: Boolean(value) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, START_ANGLES, ON_CIRCLE, FOOT_SNAP, NAMES, OPTION_KEYS, EDGE,
    start, compute, lineError, angleAt, afterAction, withPoint, withOption, result,
    copy, dist, sqDist, midpoint, cross, finite, clamp,
    intersect, circumcircle, nearestPoint, clipLine,
  };
})();

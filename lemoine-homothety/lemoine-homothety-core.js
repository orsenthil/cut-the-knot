"use strict";

/*
 * Lemoine Homothety, from Alexander Bogomolny's LemoineHomothety applet
 * (embedded on the page "Tucker Circles Through Homothety").
 *
 * A triangle ABC has a Lemoine point K. Stretch ABC from K by a factor T:
 * A' = K + T (A - K), and likewise B' and C'. The sides of the two triangles
 * cross in six points. Tucker's theorem says the six lie on one circle for
 * every T, and the applet draws that circle, the two hexagons through the six
 * points and the triangle of perpendicular feet from K to the doubled image.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, LemoineHomothetyCore. Every construction is
 * a transcription of the applet's own arithmetic (GeoSDoub in CTKGeometry),
 * guards and thresholds included, so the picture and the logic test agree
 * with the Java where the Java is well defined. Positions are plain data.
 */
const LemoineHomothetyCore = (() => {
  "use strict";

  // The applet tag on the page is WIDTH=680 HEIGHT=550; the panel takes some
  // of that height. The page here picks its own drawing size.
  const WIDTH = 680;
  const HEIGHT = 550;

  // The scrollbar runs from -500 to 500 and T = value / 125.
  const T_MIN = -4;
  const T_MAX = 4;
  const T_STEP = 1 / 125;
  const T_START = -0.5;          // the canvas field's initial value

  const PARALLEL_SCALE = 100;    // GeoSDoub.GetParallelTo
  const INTERSECT_EPS = 1;       // GeoSDoub.Intersect: |det| < 1 means parallel
  const NEAREST_GUARD = 0.1;     // GeoSDoub.NearestPoint: SqDist(p, a) < 0.1
  const DEGENERATE = 5;          // DrawHomothetic's average-side threshold

  const SHOW_NAMES = ["homothety", "circle", "tucker", "triangle"];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pt = (x, y) => ({ x: x, y: y });
  const copyPoint = (p) => pt(p.x, p.y);

  /* --------------------------------------------------- GeoSDoub, line by line */

  /** GeoSDoub.SqDist and Dist. */
  function sqDist(p, q) {
    return (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  }
  function distance(p, q) {
    return Math.sqrt(sqDist(p, q));
  }

  function midpoint(p, q) {
    return pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  }

  /** GeoSDoub.FindOrientation: 1 when ABC turns one way, -1 otherwise. */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle: the angle at a, by the cosine rule. */
  function angle(a, b, c) {
    const cosine = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2 /
      distance(a, b) / distance(a, c);
    // The applet feeds the cosine straight to Math.acos. In an equilateral
    // triangle the two rays can be the same and rounding pushes the value a
    // hair above 1, which acos turns into NaN; clamping only undoes that.
    return Math.acos(Math.max(-1, Math.min(1, cosine)));
  }

  /** GeoSDoub.Rotate: turn p about o, counter-clockwise if turn is 1. */
  function rotate(o, p, radians, turn) {
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return pt(
      o.x + c * (p.x - o.x) - turn * s * (p.y - o.y),
      o.y + turn * s * (p.x - o.x) + c * (p.y - o.y),
    );
  }

  /**
   * GeoSDoub.Intersect(p, q, a, b): the crossing of lines pq and ab.
   * The Java writes the determinant in its own order and treats |det| < 1 as
   * parallel (the coordinates are pixels, so 1 is a tiny threshold).
   */
  function intersect(p, q, a, b) {
    const e = p.y - q.y;
    const f = q.x - p.x;
    const g = a.y - b.y;
    const h = b.x - a.x;
    const i = p.x * q.y - p.y * q.x;
    const j = a.x * b.y - a.y * b.x;
    const det = e * h - g * f;
    if (Math.abs(det) < INTERSECT_EPS) return pt(NaN, NaN);
    return pt((f * j - h * i) / det, (i * g - j * e) / det);
  }

  /** GeoSDoub.NearestPoint(p, a, b): the foot of the perpendicular, or p. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (sqDist(p, a) < NEAREST_GUARD) return copyPoint(p);
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return pt(a.x + dx * t, a.y + dy * t);
  }

  /** GeoSDoub.GetParallelTo(p, m, v) = p + 100 (m - v). */
  function parallelPoint(p, m, v) {
    return pt(p.x + PARALLEL_SCALE * (m.x - v.x),
      p.y + PARALLEL_SCALE * (m.y - v.y));
  }

  /** GeoSDoub.FindAngleBisector(a, b, c): the bisector at a meets bc. */
  function angleBisectorPoint(a, b, c) {
    const half = angle(a, b, c) / 2;
    const turn = orientation(a, b, c);
    return intersect(a, rotate(a, b, half, turn), b, c);
  }

  /**
   * GeoSDoub.ReflectPointInLine(p, a, b): turn p about b by twice the angle
   * pba, which mirrors it in the line ab.
   */
  function reflectInLine(p, a, b) {
    return rotate(b, p, 2 * angle(b, p, a), orientation(b, p, a));
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors, as the Java. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b);
    const m2 = midpoint(b, c);
    const p1 = pt(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
    const p2 = pt(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
    return intersect(m1, p1, m2, p2);
  }

  /** GetCircle: the applet's centre and its averaged radius. */
  function circumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    const radius = (distance(center, a) + distance(center, b) +
      distance(center, c)) / 3;
    return { center: center, radius: radius };
  }

  /** Homothetic(p, q, t) = p + t (q - p): the image of q seen from p. */
  function homothetic(p, q, t) {
    return pt(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y));
  }

  /* -------------------------------------------- the applet's constructions */

  /**
   * ShowLemoine(): the Lemoine point K.
   *
   * Reflect the midpoint of BC in the angle bisector at A: the median's mirror
   * is the A-symmedian. Do the same at B and C, then cross the A- and
   * B-symmedians. (The applet builds the C one too and never uses it.)
   */
  function lemoinePoint(a, b, c) {
    const ma = midpoint(b, c);
    const mb = midpoint(c, a);
    const mc = midpoint(a, b);
    const bisA = angleBisectorPoint(a, b, c);
    const bisB = angleBisectorPoint(b, c, a);
    const bisC = angleBisectorPoint(c, a, b);
    const ra = reflectInLine(ma, bisA, a);
    const rb = reflectInLine(mb, bisB, b);
    const rc = reflectInLine(mc, bisC, c);
    const fa = intersect(ra, a, b, c);          // foot of the A-symmedian
    const fb = intersect(rb, b, c, a);          // foot of the B-symmedian
    // The applet also crosses the C-symmedian (rc, c, a, b) and never uses it.
    void rc;
    return intersect(fa, a, fb, b);
  }

  /**
   * The symmedian point by its barycentric coordinates a² : b² : c² (the
   * side lengths squared opposite A, B and C). Written independently of the
   * applet's construction: no angles, rotations or intersections.
   */
  function symmedianPoint(a, b, c) {
    const wa = sqDist(b, c);
    const wb = sqDist(c, a);
    const wc = sqDist(a, b);
    const sum = wa + wb + wc;
    return pt((wa * a.x + wb * b.x + wc * c.x) / sum,
      (wa * a.y + wb * b.y + wc * c.y) / sum);
  }

  /** DrawLong: the line the applet draws is p q, or through p parallel to ab. */
  function longLine(p, q, a, b) {
    return distance(p, q) < DEGENERATE
      ? [copyPoint(p), parallelPoint(p, a, b)]
      : [copyPoint(p), copyPoint(q)];
  }

  /** The six crossings of the side lines, with the applet's tiny-triangle fix. */
  function tuckerPoints(a, b, c, ap, bp, cp) {
    const average = (distance(ap, bp) + distance(bp, cp) + distance(cp, ap)) / 3;
    const small = average < DEGENERATE;
    const p9 = parallelPoint(ap, a, b);
    const p10 = parallelPoint(bp, b, c);
    const p11 = parallelPoint(cp, c, a);
    return {
      average: average,
      small: small,
      P14: small ? intersect(ap, p9, a, c) : intersect(ap, bp, a, c),
      P15: small ? intersect(cp, p11, b, c) : intersect(ap, cp, b, c),
      P16: small ? intersect(bp, p10, a, b) : intersect(bp, cp, a, b),
      P17: small ? intersect(ap, p9, b, c) : intersect(ap, bp, b, c),
      P18: small ? intersect(cp, p11, a, b) : intersect(ap, cp, a, b),
      P19: small ? intersect(bp, p10, a, c) : intersect(bp, cp, a, c),
    };
  }

  /**
   * DrawHomothetic(): everything the picture of the stretched triangle uses.
   * A' = K + T(A - K), and the six crossings above; the red circle goes
   * through P14 P15 P16 and the blue one through P17 P18 P19.
   */
  function homotheticScene(a, b, c, t) {
    const k = lemoinePoint(a, b, c);
    const ap = homothetic(k, a, t);
    const bp = homothetic(k, b, t);
    const cp = homothetic(k, c, t);
    const six = tuckerPoints(a, b, c, ap, bp, cp);
    const redCircle = circumcircle(six.P14, six.P15, six.P16);
    const blueCircle = circumcircle(six.P17, six.P18, six.P19);
    return {
      K: k,
      A2: ap, B2: bp, C2: cp,
      six: six,
      redCircle: redCircle,
      blueCircle: blueCircle,
      longLines: [longLine(ap, bp, a, b), longLine(bp, cp, b, c), longLine(cp, ap, c, a)],
      // The two hexagons, in the order the applet joins the six points.
      tuckerHexagon: [[six.P15, six.P18], [six.P17, six.P14], [six.P19, six.P16],
        [six.P18, six.P14], [six.P19, six.P15], [six.P17, six.P16]],
      originalHexagon: [[six.P15, six.P17], [six.P17, six.P14], [six.P14, six.P19],
        [six.P19, six.P16], [six.P16, six.P18], [six.P18, six.P15]],
      homothetyLines: [[a, k], [b, k], [c, k]],
      imageLines: [[a, ap], [b, bp], [c, cp]],
    };
  }

  /**
   * DrawOriginalTriangle(): double the image about K, take the feet of the
   * perpendiculars from K to its sides, and join each foot to the midpoint of
   * the opposite side of that foot triangle.
   */
  function pedalScene(k, ap, bp, cp) {
    const a2 = homothetic(k, ap, 2);
    const b2 = homothetic(k, bp, 2);
    const c2 = homothetic(k, cp, 2);
    const p = nearestPoint(k, b2, c2);
    const q = nearestPoint(k, a2, c2);
    const r = nearestPoint(k, a2, b2);
    return {
      feet: [p, q, r],
      sides: [[p, q], [q, r], [r, p]],
      medians: [[p, midpoint(q, r)], [q, midpoint(p, r)],
        [r, midpoint(q, p)]],
    };
  }

  /** One render's worth of everything: the scene plus the optional parts. */
  function picture(state) {
    const a = state.ABC[0], b = state.ABC[1], c = state.ABC[2];
    const scene = homotheticScene(a, b, c, state.T);
    scene.pedal = pedalScene(scene.K, scene.A2, scene.B2, scene.C2);
    scene.show = state.show;
    return scene;
  }

  /* -------------------------------------------------------- the position */

  /** GetPoint(i): the applet's starting triangle, radius min(w,h)/4. */
  function defaultTriangle(width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    const radius = Math.min(Math.trunc(w / 4), Math.trunc(h / 4));
    const center = pt(Math.trunc(w / 2), Math.trunc(h / 2));
    const step = 2 * Math.PI / 3;
    const vertices = [];
    for (let i = 0; i < 3; i++) {
      vertices.push(pt(center.x + radius * Math.cos(step * i),
        center.y + radius * Math.sin(step * i)));
    }
    return vertices;
  }

  function clampT(t) {
    const n = Number(t);
    return Number.isFinite(n) ? clamp(n, T_MIN, T_MAX) : T_START;
  }

  /** The position a new picture starts from: MIDPOINT is not set on the page. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const abc = Array.isArray(o.ABC) && o.ABC.length === 3
      ? o.ABC.map(copyPoint) : defaultTriangle(width, height);
    const show = { homothety: false, circle: false, tucker: false, triangle: false };
    if (o.show) SHOW_NAMES.forEach((name) => { show[name] = !!o.show[name]; });
    return { ABC: abc, T: o.T === undefined ? T_START : clampT(o.T), show: show };
  }

  /** Drag one of A, B, C. */
  function moveVertex(state, index, p) {
    if (index < 0 || index > 2) return state;
    const abc = state.ABC.map(copyPoint);
    abc[index] = copyPoint(p);
    return { ABC: abc, T: state.T, show: { ...state.show } };
  }

  /** Move the coefficient, as the scrollbar does: integer steps of 1/125. */
  function setT(state, t) {
    return { ABC: state.ABC.map(copyPoint), T: clampT(t), show: { ...state.show } };
  }

  /** Tick one of the four boxes the page's applet shows. */
  function toggle(state, name, on) {
    if (!(name in state.show)) return state;
    return {
      ABC: state.ABC.map(copyPoint),
      T: state.T,
      show: { ...state.show, [name]: !!on },
    };
  }

  /** Reset the triangle to the applet's start, keeping the boxes as they are. */
  function reset(state, options) {
    const fresh = start(options);
    return { ABC: fresh.ABC, T: T_START, show: { ...state.show } };
  }

  /** The applet has no win or loss: it is a picture to explore. */
  function result() {
    return null;
  }

  /** One entry point for the page and the tests. */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "vertex") {
      const i = ["A", "B", "C"].indexOf(m.name);
      return i < 0 ? null : moveVertex(state, i, m.point);
    }
    if (m.type === "T") return setT(state, m.value);
    if (m.type === "toggle") return toggle(state, m.name, m.on);
    if (m.type === "reset") return reset(state, m.options);
    return null;
  }

  return {
    WIDTH, HEIGHT, T_MIN, T_MAX, T_STEP, T_START, DEGENERATE,
    start, defaultTriangle, move, moveVertex, setT, toggle, reset, result,
    picture, lemoinePoint, symmedianPoint, homotheticScene, tuckerPoints,
    pedalScene, circumcenter, circumcircle, homothetic, angleBisectorPoint,
    reflectInLine, rotate, angle, orientation, intersect, nearestPoint,
    parallelPoint, distance, sqDist, midpoint,
  };
})();

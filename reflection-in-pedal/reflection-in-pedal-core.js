"use strict";

/*
 * Reflection In Pedal — the geometry of Alexander Bogomolny's Java applet
 * ReflectionInPedal (cut-the-knot.org/Curriculum/Geometry/ReflectionInPedal.shtml;
 * the live page still embeds the applet this port follows).
 *
 * A triangle ABC and a point P are draggable. The feet Pa, Pb, Pc of the
 * perpendiculars from P to BC, CA, AB form P's pedal triangle. Reflect B in
 * Pc and C in Pb: the circle through A and those two images has the same
 * radius as the circle through the analogous images for B and for C. The
 * proof behind the applet is that each of those three circles is the mirror
 * image, in the midpoint of AP (or BP, CP), of the circle centred at the
 * circumcenter O of ABC that passes through P. Hence all three radii equal
 * OP. Ap is the reflection of Pa in the midpoint Ma of BC; because OMa is
 * perpendicular to BC, P, Pa, Ap and X = P + Ap - Pa form a rectangle whose
 * midline passes through O, and X lies on the circle centred at O through P.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data. The opening points, the four checkboxes,
 * the 5-pixel hit radius, the 0.1 and 1 pixel guards, the unguarded
 * circumcentre calculation and the stale-circle behaviour all come from the
 * applet's bytecode (ReflectionInPedalCanvas.init/Compute, GeoSDoub.NearestPoint,
 * GeoSDoub.FindCircumcenter and GeoSDoub.Intersect).
 */

const ReflectionInPedalCore = (() => {
  // ReflectionInPedalCanvas.init() uses the raw canvas width and height.
  // The applet's suggested size is 400 by 300, which is this board.
  const WIDTH = 400;
  const HEIGHT = 300;
  // BetterMover.AddMoveable(point, 5): the applet's drag/hit radius in canvas
  // pixels. The SVG handles are drawn larger so a fingertip can reach them.
  const HIT_RADIUS = 5;
  const HANDLES = ["A", "B", "C", "P"];
  const OPTION_KEYS = ["names", "midpoints", "circumcircle", "rectangles"];
  const DEFAULTS = {
    names: true,       // both the canvas field and the panel checkbox
    midpoints: false,
    circumcircle: false,
    rectangles: false,
  };
  // Keep the handles inside the picture at phone width.
  const PAD = 12;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const reflectPointInPoint = (p, c) => ({ x: 2 * c.x - p.x, y: 2 * c.y - p.y });

  /** GeoSDoub.NearestPoint(p, a, b): project onto the *line* a-b, not a segment. */
  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    // Inside 0.1 of the first endpoint the applet returns the point itself.
    if (dist(a, p) ** 2 < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.Intersect: NaN for a determinant of absolute value below 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors, then Intersect. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const p1 = { x: m1.x + b.y - a.y, y: m1.y + a.x - b.x };
    const p2 = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
    return intersect(m1, p1, m2, p2);
  }

  /**
   * GetCircle: the centre is FindCircumcenter and, faithfully to the applet,
   * the radius is the *average* of the three centre distances.
   */
  function circleThrough(a, b, c) {
    const center = circumcenter(a, b, c);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius, valid: finite(center) && Number.isFinite(radius) };
  }

  /** ReflectionInPedalCanvas.init(): A, B, C and P before the first repaint. */
  function initialPoints() {
    const A = { x: WIDTH / 2, y: HEIGHT / 5 };
    const B = { x: (1 * WIDTH) / 3, y: (2 * HEIGHT) / 3 };
    const C = { x: (3 * WIDTH) / 4, y: (2 * HEIGHT) / 3 };
    const bary = {
      x: (A.x + B.x + C.x) / 3,
      y: (A.y + B.y + C.y) / 3,
    };
    const P = { x: bary.x - 20, y: bary.y - 40 };
    return { A, B, C, P };
  }

  const clampPoint = (p) => ({
    x: Math.min(WIDTH - PAD, Math.max(PAD, p.x)),
    y: Math.min(HEIGHT - PAD, Math.max(PAD, p.y)),
  });

  /**
   * ReflectionInPedalCanvas.Compute(), in board units. Circles that the
   * applet does not recompute keep their previous value; that is what
   * `cache` is for. The validity flags say whether this frame made a new one.
   */
  function geometry(s) {
    const A = s.A, B = s.B, C = s.C, P = s.P;
    const circle = circleThrough(A, B, C);
    const circleP = { center: { ...circle.center }, radius: dist(circle.center, P) };
    const O = circle.center;

    // Compute calls NearestPoint(P, B, C), (P, C, A) and (P, A, B).
    const Pa = foot(P, B, C), Pb = foot(P, C, A), Pc = foot(P, A, B);
    const Ab = reflectPointInPoint(A, Pc), Ac = reflectPointInPoint(A, Pb);
    const Ba = reflectPointInPoint(B, Pc), Bc = reflectPointInPoint(B, Pa);
    const Ca = reflectPointInPoint(C, Pb), Cb = reflectPointInPoint(C, Pa);

    const Am = midpoint(A, P), Bm = midpoint(B, P), Cm = midpoint(C, P);
    const Ma = midpoint(B, C), Mb = midpoint(C, A), Mc = midpoint(A, B);
    const Ap = reflectPointInPoint(Pa, Ma), Bp = reflectPointInPoint(Pb, Mb);
    const Cp = reflectPointInPoint(Pc, Mc);
    const X = { x: P.x + Ap.x - Pa.x, y: P.y + Ap.y - Pa.y };
    const Y = { x: P.x + Bp.x - Pb.x, y: P.y + Bp.y - Pb.y };
    const Z = { x: P.x + Cp.x - Pc.x, y: P.y + Cp.y - Pc.y };

    // Compute's `Dist(point, image) > 1` guards: no new circle otherwise.
    const tryA = dist(A, Ba) > 1 && dist(A, Ca) > 1;
    const tryB = dist(B, Ab) > 1 && dist(B, Cb) > 1;
    const tryC = dist(C, Ac) > 1 && dist(C, Bc) > 1;
    const ca = tryA ? circleThrough(A, Ba, Ca) : null;
    const cb = tryB ? circleThrough(B, Cb, Ab) : null;
    const cc = tryC ? circleThrough(C, Ac, Bc) : null;
    const previous = s.cache || {};
    const keep = (candidate, old) => (candidate && candidate.valid ? candidate : old || null);
    const CircleA = keep(ca, previous.A);
    const CircleB = keep(cb, previous.B);
    const CircleC = keep(cc, previous.C);

    return {
      A, B, C, P,
      circle, circleP, O, OP: circleP.radius,
      Pa, Pb, Pc, Ab, Ac, Ba, Bc, Ca, Cb,
      Am, Bm, Cm, Ma, Mb, Mc, Ap, Bp, Cp, X, Y, Z,
      CircleA, CircleB, CircleC,
      made: { A: !!(ca && ca.valid), B: !!(cb && cb.valid), C: !!(cc && cc.valid) },
      candidate: { A: ca, B: cb, C: cc },
    };
  }

  function withCaches(s) {
    const g = geometry(s);
    return { ...s, cache: { A: g.CircleA, B: g.CircleB, C: g.CircleC } };
  }

  /** The opening picture, with the panel's four checkbox states. */
  function start(options) {
    const o = options || {};
    const s = {
      ...initialPoints(),
      showNames: o.showNames === undefined ? DEFAULTS.names : !!o.showNames,
      showMidpoints: o.showMidpoints === undefined ? DEFAULTS.midpoints : !!o.showMidpoints,
      showCircumcircles: o.showCircumcircles === undefined ? DEFAULTS.circumcircle : !!o.showCircumcircles,
      showRectangles: o.showRectangles === undefined ? DEFAULTS.rectangles : !!o.showRectangles,
      moves: 0,
      explored: false,
      cache: null,
    };
    return withCaches(s);
  }

  /** A drag, one of the four checkbox toggles, and the page's Reset button. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "toggle", key })),
      { type: "reset" },
    ];
  }

  /** A new position after a move, or null when the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = { ...state };
      next[m.name] = clampPoint(m.point);
    } else if (m.type === "toggle") {
      const field = {
        names: "showNames",
        midpoints: "showMidpoints",
        circumcircle: "showCircumcircles",
        rectangles: "showRectangles",
      }[m.key];
      if (!field) return null;
      next = { ...state, [field]: m.value === undefined ? !state[field] : !!m.value };
    } else if (m.type === "reset") {
      // The applet has no Reset; this button restores its opening picture and
      // keeps the four checkbox states, as the other illustrated ports do.
      next = {
        ...start({
          showNames: state.showNames,
          showMidpoints: state.showMidpoints,
          showCircumcircles: state.showCircumcircles,
          showRectangles: state.showRectangles,
        }),
        explored: true,
      };
    } else return null;
    return {
      ...withCaches(next),
      moves: m.type === "reset" ? 0 : (state.moves || 0) + 1,
      explored: true,
    };
  }

  /** Nothing can be won: the illustration counts as explored after one move. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, HIT_RADIUS, PAD, HANDLES, OPTION_KEYS, DEFAULTS,
    dist, finite, sub, add, dot, cross, midpoint, reflectPointInPoint,
    foot, intersect, circumcenter, circleThrough, initialPoints, clampPoint,
    geometry, start, legalMoves, move, result,
  };
})();

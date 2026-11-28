"use strict";

/*
 * Reflections of a Line Through the Orthocenter — Alexander Bogomolny's applet
 * OrthoReflections (cut-the-knot.org/Curriculum/Geometry/OrthoReflections.shtml).
 *
 * Draw a triangle ABC, its orthocenter H and any line through H. Reflect that
 * line in the three sidelines. The page's claim, due to L. Carnot (1801), is
 * that the three reflected lines meet in one point Q on the circumcircle. The
 * key construction is that the reflection of H in a sideline (K_a, K_b, K_c)
 * is itself on the circumcircle, so each reflected line is the line through
 * the crossing T of the original line with that sideline and the matching K.
 *
 * The arithmetic follows the applet's bytecode literally: GeoSDoub.Intersect
 * uses determinants with a one-unit tolerance, FindAltitude builds a point at
 * (a.x + c.y - b.y, a.y - c.x + b.x), GetCircle averages the three distances
 * from FindCircumcenter, ReflectPointInLine rotates the point about the second
 * endpoint by twice ComputeAngle, and GetParallelTo puts a point 100
 * base-lengths away when the moving line misses a sideline. The logic test
 * transcribes all of those methods a second time and compares them on
 * thousands of triangles and lines.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, OrthoReflectionsCore, so the page loads it with a plain <script>
 * and porting/check-ortho-reflections.mjs can load it in Node. Positions are
 * plain data (four draggable points and two display flags), so the page and
 * the tutor can share them. Functions never change the position they are given.
 */
const OrthoReflectionsCore = (() => {
  const WIDTH = 400;     // the applet's parameter default: a 400 by 300 canvas
  const HEIGHT = 300;
  const PAD = 12;        // room for a handle and its label
  const MIN_GAP = 20;    // two corners closer than this make a thin triangle
  const MIN_LINE = 8;    // the moving line needs some distance from H
  const NAMES = ["A", "B", "C", "M"];
  const OPTION_KEYS = ["names", "altitudes"];

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => point(
    clamp(p.x, PAD, WIDTH - PAD),
    clamp(p.y, PAD, HEIGHT - PAD),
  );

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), from javap. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  }

  /** GeoSDoub.FindAltitude(a,b,c): the foot of the altitude from a on bc. */
  function altitudeFoot(a, b, c) {
    const q = point(a.x + c.y - b.y, a.y - (c.x - b.x));
    return intersect(a, q, b, c);
  }

  /** GeoSDoub.FindCircumcenter(a,b,c), through two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const ab = midpoint(a, b), bc = midpoint(b, c);
    const p = point(ab.x + (b.y - a.y), ab.y - (b.x - a.x));
    const q = point(bc.x + (c.y - b.y), bc.y - (c.x - b.x));
    return intersect(ab, p, bc, q);
  }

  /** Canvas.GetCircle(a,b,c): the circumcenter and the mean of the three radii. */
  function getCircle(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!finite(o)) return null;
    return { c: o, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** Canvas.Extend(H,Ha): 2*Ha - H, the mirror image of H in line BC. */
  const extend = (p, q) => point(2 * q.x - p.x, 2 * q.y - p.y);

  /** GeoSDoub.ComputeAngle(v,p,q): the angle at v, as Math.acos does it. */
  function angleAt(v, p, q) {
    const cos = ((sqDist(v, p) + sqDist(v, q) - sqDist(p, q)) / 2)
      / (dist(v, p) * dist(v, q));
    return Math.acos(cos);
  }

  /** GeoSDoub.FindOrientation(p0,p1,p2): +1 for a positive cross product. */
  const orientation = (p0, p1, p2) => cross(sub(p1, p0), sub(p2, p0)) > 0 ? 1 : -1;

  /** GeoSDoub.Rotate(centre,p,angle,sign), with screen y pointing down. */
  function rotate(centre, p, angle, sign) {
    const c = Math.cos(angle), s = sign * Math.sin(angle);
    const u = sub(p, centre);
    return point(centre.x + c * u.x - s * u.y, centre.y + s * u.x + c * u.y);
  }

  /**
   * GeoSDoub.ReflectPointInLine(p,a,b): rotate p about b by twice the angle
   * at b between p and a. This is the mirror image of p in line a-b.
   */
  function reflect(p, a, b) {
    return rotate(b, p, 2 * angleAt(b, p, a), orientation(b, p, a));
  }

  /** GeoSDoub.GetParallelTo(H,P,Q): a point 100 side-lengths from H. */
  const parallelPoint = (h, p, q) => point(h.x + 100 * (p.x - q.x), h.y + 100 * (p.y - q.y));

  /* The applet's Canvas.init(): centre (200,150), radius min(w,h)/4, and the
   * three angular offsets -1.6, -4 and -0.2 radians. Its fourth point starts
   * at (width*Math.random(), 10); we use a fixed 0.6 of the width so that a
   * new illustration is reproducible. */
  function opening() {
    const cx = WIDTH / 2, cy = HEIGHT / 2, r = Math.min(WIDTH, HEIGHT) / 4;
    const at = (t) => point(cx + r * Math.cos(t), cy + r * Math.sin(t));
    return { A: at(-1.6), B: at(-4), C: at(-0.2), M: point(0.6 * WIDTH, 10) };
  }

  const rawOpening = opening();
  const DEFAULT = {
    A: clampPoint(rawOpening.A), B: clampPoint(rawOpening.B),
    C: clampPoint(rawOpening.C), M: clampPoint(rawOpening.M),
  };

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const s = {
      A: clampPoint(finite(o.A) ? o.A : DEFAULT.A),
      B: clampPoint(finite(o.B) ? o.B : DEFAULT.B),
      C: clampPoint(finite(o.C) ? o.C : DEFAULT.C),
      M: clampPoint(finite(o.M) ? o.M : DEFAULT.M),
      names: o.names === undefined ? false : !!o.names,
      altitudes: !!o.altitudes,
      moves: 0,
      explored: false,
    };
    return s;
  }

  function reset(state) {
    const s = start({ names: state.names, altitudes: state.altitudes });
    s.explored = state.explored;
    return s;
  }

  /** Move one dot, tick one of the applet's two boxes, or reset the picture. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (m.name !== "M" && NAMES.slice(0, 3).some((n) => n !== m.name && dist(p, state[n]) < MIN_GAP)) return null;
      if (m.name === "M") {
        const g = compute(state);
        if (!g.degenerate && dist(p, g.H) < MIN_LINE) return null;
      }
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = reset(state);
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A small arrow-key step for one dot. */
  function nudge(state, name, dx, dy) {
    const p = state && state[name];
    return finite(p) ? move(state, { type: "point", name, point: add(p, point(dx, dy)) }) : null;
  }

  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** A demo has nothing to win: a move counts as exploring it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  const twiceArea = (a, b, c) => cross(sub(b, a), sub(c, a));

  /**
   * The whole construction at a position. Sides are named a=BC, b=CA, c=AB,
   * matching the applet's K_a, K_b, K_c. `lines` holds the two points of each
   * reflected line: T (where the original line crosses the sideline, or the
   * applet's far-away stand-in) and K (the mirror image of H). Q is found the
   * same way the applet finds it, from the first two lines it draws (c and a).
   */
  function compute(state) {
    if (!state || ![state.A, state.B, state.C, state.M].every(finite)) {
      return { degenerate: true, reason: "points" };
    }
    const { A, B, C, M } = state;
    if (Math.abs(twiceArea(A, B, C)) < 1e-6) return { degenerate: true, reason: "line" };

    const circle = getCircle(A, B, C);
    if (!circle || !(circle.r > 1e-9)) return { degenerate: true, reason: "circle" };

    // Canvas.Draw: feet, orthocenter and the three mirrors of H.
    const feet = { a: altitudeFoot(A, B, C), b: altitudeFoot(B, C, A), c: altitudeFoot(C, A, B) };
    if (![feet.a, feet.b, feet.c].every(finite)) return { degenerate: true, reason: "feet" };
    const H = intersect(A, feet.a, B, feet.b);
    if (!finite(H)) return { degenerate: true, reason: "orthocenter" };
    const K = {
      a: extend(H, feet.a),
      b: extend(H, feet.b),
      c: extend(H, feet.c),
    };

    // Canvas.DrawReflection: the line through M and H, reflected in each side.
    const ends = { a: [B, C], b: [C, A], c: [A, B] };
    const sides = {}, lines = {}, mirrors = {};
    for (const key of ["a", "b", "c"]) {
      const [P, Q] = ends[key];
      const crossing = intersect(M, H, P, Q);
      const T = finite(crossing) ? crossing : parallelPoint(H, P, Q);
      // The applet's K on the reflected line comes from ReflectPointInLine.
      mirrors[key] = reflect(H, P, Q);
      if (!finite(T) || !finite(mirrors[key])) return { degenerate: true, reason: "reflection" };
      lines[key] = { T, K: mirrors[key] };
      sides[key] = { P, Q, foot: feet[key], T, K: K[key], mirror: mirrors[key] };
    }

    // Canvas.DrawReflections intersects the first two lines it draws: c then a.
    const Q = intersect(lines.c.T, lines.c.K, lines.a.T, lines.a.K);
    const Qab = intersect(lines.a.T, lines.a.K, lines.b.T, lines.b.K);
    const Qbc = intersect(lines.b.T, lines.b.K, lines.c.T, lines.c.K);
    const pairs = { ca: Q, ab: Qab, bc: Qbc };
    const found = Object.values(pairs).filter(finite);

    return {
      degenerate: false,
      A, B, C, M, circle, feet, H, K, mirrors, sides, lines,
      Q, pairs,
      // The smaller angle at C, used by the page's angle chase.
      angleC: angleAt(C, A, B),
    };
  }

  /** Signed twice the area, exposed for the test's orientation checks. */
  function angle(v, p, q) {
    return angleAt(v, p, q);
  }

  /** The angle between two lines at v, in [0, PI/2]. */
  function lineAngle(v, p, q) {
    const u = sub(p, v), w = sub(q, v);
    return Math.atan2(Math.abs(cross(u, w)), Math.abs(dot(u, w)));
  }

  /**
   * How far the drawing is from the page's claims. Every entry is zero when
   * the theorem holds; the logic test checks them over exact and random
   * configurations, including obtuse triangles and lines parallel to a side.
   */
  function residuals(state, g) {
    if (!state || g.degenerate) return null;
    const { A, B, C, circle, H, feet, K, mirrors, sides, pairs } = g;
    const O = circle.c;
    const scale = Math.max(1, dist(A, B), dist(B, C), dist(C, A));
    const lineDist = (p, x, y) => Math.abs(cross(sub(p, x), sub(y, x))) / (dist(x, y) || 1);
    const kGap = Math.max(...["a", "b", "c"].map((k) => Math.abs(dist(O, K[k]) - circle.r)));
    const qGaps = Object.values(pairs).filter(finite).map((p) => Math.abs(dist(O, p) - circle.r));
    const qGap = qGaps.length ? Math.max(...qGaps) : NaN;
    const qPoints = Object.values(pairs).filter(finite);
    const concur = qPoints.length === 3
      ? Math.max(dist(qPoints[0], qPoints[1]), dist(qPoints[1], qPoints[2]))
      : NaN;
    // The page's alpha and beta are the (smaller) angles the moving line makes
    // with BC and AC, not whichever ray happens to point at a named corner.
    const alpha = finite(sides.a.T) ? lineAngle(sides.a.T, B, H) : NaN;
    const beta = finite(sides.b.T) ? lineAngle(sides.b.T, C, H) : NaN;
    const ab = pairs.ab;
    const angleGap = finite(ab) && finite(sides.a.T) && finite(sides.b.T)
      ? Math.abs(Math.sin(angleAt(ab, sides.a.T, sides.b.T)) - Math.sin(2 * g.angleC))
      : NaN;
    return {
      // K_a, K_b, K_c lie on the circumcircle, and the two ways of finding K agree.
      kOnCircle: kGap / scale,
      kAgrees: Math.max(...["a", "b", "c"].map((k) => dist(K[k], mirrors[k]))) / scale,
      // The common point Q lies on the same circle, and all three pairs agree.
      qOnCircle: qGap / scale,
      concur: concur / scale,
      // Feet of the altitudes and H really lie on the altitudes.
      altitudes: Math.max(
        lineDist(feet.a, B, C), lineDist(feet.b, C, A), lineDist(feet.c, A, B),
        lineDist(H, A, feet.a), lineDist(H, B, feet.b), lineDist(H, C, feet.c),
      ) / scale,
      // The page's (1): alpha + beta + angle C = 180 degrees in its figure.
      angleSum: Number.isFinite(alpha + beta) ? Math.abs(alpha + beta + g.angleC - Math.PI) : NaN,
      // Its angle chase: angle T_a Q T_b = 2(90 - C), modulo 180 degrees.
      angleChase: angleGap,
    };
  }

  /** The status line: what the drawing shows, in plain words. */
  function describe(state) {
    const g = compute(state);
    if (g.degenerate) {
      return g.reason === "line"
        ? "The three corners lie on one line; move one to make a triangle."
        : "Move the four dots to draw the construction.";
    }
    const r = residuals(state, g);
    const worst = Math.max(r.kOnCircle, r.qOnCircle, r.concur);
    const seen = Object.values(g.pairs).filter(finite).length;
    return `The three reflected lines meet at Q; K and Q sit on the circle (largest gap ${worst.toFixed(4)} board units, ${seen} of 3 crossings drawn).`;
  }

  return {
    WIDTH, HEIGHT, PAD, MIN_GAP, MIN_LINE, NAMES, OPTION_KEYS, DEFAULT,
    point, add, sub, mul, dot, cross, sqDist, dist, midpoint, finite, clamp,
    clampPoint, intersect, altitudeFoot, circumcenter, getCircle, extend,
    angleAt, orientation, rotate, reflect, parallelPoint, twiceArea,
    angle, lineAngle,
    start, reset, move, nudge, legalMoves, result, compute, residuals, describe,
  };
})();

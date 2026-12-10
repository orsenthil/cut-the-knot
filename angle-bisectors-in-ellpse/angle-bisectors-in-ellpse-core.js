"use strict";

/*
 * Angle Bisectors in Ellipse, from Alexander Bogomolny's applet
 * AngleBisectorsInEllpse.
 *
 * Two points A and B slide on an ellipse with foci E and F. The tangents at
 * A and B meet in S. For each focus, the line to S bisects the angle between
 * the radii to A and B: angle AES equals angle SEB, and likewise at F.
 *
 * The proof the picture is built on: reflect F in the tangent at A to get M
 * and in the tangent at B to get N. Then A lies on EM and B lies on EN, and
 * EM = EA + AF and EN = EB + BF are both the constant focal sum, so M and N
 * lie on the circle centred at E drawn by the hint. In triangle MFN the two
 * tangents are perpendicular bisectors of FM and FN, so their meeting point
 * S is the circumcentre and lies on the perpendicular bisector of MN — which,
 * in the isosceles triangle MEN, is also the bisector of angle MEN, the same
 * angle as AEB.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, AngleBisectorsInEllpseCore, so the page
 * loads it with a plain script and the check script loads it in Node. The
 * position is plain data. Functions take a position and return a new one;
 * they do not change what they are given.
 *
 * The arithmetic follows the applet's shared ellipse helpers: a tangent is
 * built by stretching to a radius-1000 circle and back, line intersections
 * use Cramer coefficients with the "|det| < 1 means NaN" guard, a dragged
 * point is snapped back by its signed angle, and a dragged rectangle corner
 * mirrors the other three about the fixed centre. Where those rules leave
 * no finite point (parallel or coincident tangents), the point is null here
 * rather than a NaN the drawing would have to guess at.
 */
const AngleBisectorsInEllpseCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const CX = WIDTH / 2;   // the ellipse centre, fixed when the ellipse is made
  const CY = HEIGHT / 2;
  const EPS = 1e-9;

  /* The two starting points: EllipseAt at these angles in the applet's init. */
  const START_ANGLES = [-2.356194490192345, -1.4279966607226333];
  const POINTS = ["A", "B"];
  const CORNERS = ["V0", "V1", "V2", "V3"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** Centre and signed half-axes from the four rectangle corners. */
  function ellipseFrom(V) {
    const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
    return {
      center,
      inf: { x: center.x + 200, y: center.y },
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** EllipseAt(t): centre + (A cos t, B sin t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** FindOrientation: +1 for a left turn from a through b to c, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** ComputeSignedAngle(a, b, c): the signed angle at a from ab to ac. */
  function signedAngle(a, b, c) {
    const cosv = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    const angle = Math.acos(Math.max(-1, Math.min(1, cosv)));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /**
   * KeepOnEllipse: slide a dragged point back onto the ellipse. The point is
   * normalised to the unit circle, the signed angle is taken from there, and
   * EllipseAt puts it on the curve. At the exact centre the normalised point
   * is the centre itself and the angle is undefined; angle 0 is used instead
   * of letting NaN into the picture.
   */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  /** KeepAllOnEllipse, in the order the mover holds the points (A, then B). */
  function keepAllOnEllipse(e, points) {
    return points.map((p) => keepOnEllipse(e, p));
  }

  /**
   * MaintainRect: the dragged corner is mirrored across both centre lines,
   * so the centre never moves and the rectangle stays a rectangle.
   */
  function maintainRect(V, index, p) {
    const center = ellipseFrom(V).center;
    const dx = center.x - p.x, dy = center.y - p.y;
    const v = V.map(copy);
    v[index] = copy(p);
    const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
    if (index === 0) {
      set(1, center.x + dx, center.y - dy);
      set(2, center.x + dx, center.y + dy);
      set(3, center.x - dx, center.y + dy);
    } else if (index === 1) {
      set(0, center.x + dx, center.y - dy);
      set(2, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y + dy);
    } else if (index === 2) {
      set(0, center.x + dx, center.y + dy);
      set(1, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y - dy);
    } else if (index === 3) {
      set(0, center.x - dx, center.y + dy);
      set(1, center.x + dx, center.y + dy);
      set(2, center.x + dx, center.y - dy);
    }
    return v;
  }

  /** DoubCircle(0,0,1000).Tangent(u): a point on the tangent direction at u. */
  function circleTangent(u) {
    const len = dist(u, { x: 0, y: 0 });
    if (Math.abs(len - 1000) > 1) return null;
    return { x: u.x + u.y, y: u.y - u.x };
  }

  /** TangentAt(p): stretch p onto the radius-1000 circle, tangent there, stretch back. */
  function tangentAt(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return null;
    const u = {
      x: ((p.x - e.center.x) / e.A) * 1000,
      y: ((p.y - e.center.y) / e.B) * 1000,
    };
    const t = circleTangent(u);
    if (!t) return null;
    const q = {
      x: e.center.x + (t.x * e.A) / 1000,
      y: e.center.y + (t.y * e.B) / 1000,
    };
    return { p: copy(p), q };
  }

  /**
   * Intersect of the lines pq and rs, in the applet's Cramer form. A
   * determinant whose absolute value is below 1 gives NaN, NaN there; the
   * caller here turns that into "no such point".
   */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** NearestPoint: the foot of the perpendicular from p to the line ab. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < 0.1) return copy(p);
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** ReflectPointInLine: p mirrored in the line through a and b. */
  function reflectPointInLine(p, a, b) {
    const f = nearestPoint(p, a, b);
    return { x: 2 * f.x - p.x, y: 2 * f.y - p.y };
  }

  /** Foci: on the longer half-axis, at distance sqrt(big^2 - small^2) from the centre. */
  function foci(e) {
    const aa = Math.abs(e.A), bb = Math.abs(e.B);
    const big = aa > bb ? aa : bb;
    const small = aa > bb ? bb : aa;
    const c = Math.sqrt(big * big - small * small);
    if (aa > bb) {
      return [
        { x: e.center.x - c, y: e.center.y },
        { x: e.center.x + c, y: e.center.y },
      ];
    }
    return [
      { x: e.center.x, y: e.center.y - c },
      { x: e.center.x, y: e.center.y + c },
    ];
  }

  /** Unsigned angle at vertex between the rays to p and to q, in degrees. */
  function angleDeg(vertex, p, q) {
    const ax = p.x - vertex.x, ay = p.y - vertex.y;
    const bx = q.x - vertex.x, by = q.y - vertex.y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (!la || !lb) return null;
    const cosv = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
    return (Math.acos(cosv) * 180) / Math.PI;
  }

  /** The opening position: width/5 by height/5 corners, A and B at the starting angles. */
  function start(options) {
    const o = options || {};
    const V = o.V ? o.V.map(copy) : [
      { x: CX - WIDTH / 5, y: CY + HEIGHT / 5 },
      { x: CX + WIDTH / 5, y: CY + HEIGHT / 5 },
      { x: CX + WIDTH / 5, y: CY - HEIGHT / 5 },
      { x: CX - WIDTH / 5, y: CY - HEIGHT / 5 },
    ];
    const e = ellipseFrom(V);
    return {
      V,
      A: o.A ? copy(o.A) : pointAt(e, START_ANGLES[0]),
      B: o.B ? copy(o.B) : pointAt(e, START_ANGLES[1]),
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showStatement: o.showStatement === undefined ? true : !!o.showStatement,
      showHint: o.showHint === undefined ? false : !!o.showHint,
      explored: !!o.explored,
    };
  }

  /**
   * Compute(): both tangents, their meeting point S (null when they are
   * parallel or the same line), the foci E and F, the feet of the foci on
   * the tangents, the reflections M and N of F in the two tangents, and the
   * circle centred at E through M.
   */
  function compute(state) {
    const e = ellipseFrom(state.V);
    const TA = tangentAt(e, state.A);
    const TB = tangentAt(e, state.B);
    const rawS = TA && TB ? intersect(TA.p, TA.q, TB.p, TB.q) : { x: NaN, y: NaN };
    const S = finite(rawS) ? rawS : null;
    const F = foci(e);
    const foot = (p, line) => (line ? nearestPoint(p, line.p, line.q) : null);
    const Feet = [
      [foot(F[0], TA), foot(F[0], TB)],
      [foot(F[1], TA), foot(F[1], TB)],
    ];
    const M = TA ? reflectPointInLine(F[1], TA.p, TA.q) : null;
    const N = TB ? reflectPointInLine(F[1], TB.p, TB.q) : null;
    return {
      ellipse: e,
      TA, TB,
      Sraw: rawS,
      S,
      F,
      E: F[0],
      Ffocus: F[1],
      Feet,
      G: [M, N],
      M, N,
      bigCircle: M ? { center: copy(F[0]), radius: dist(F[0], M) } : null,
    };
  }

  /** The statement and the proof's claims, measured on the current picture. */
  function claims(state) {
    const g = compute(state);
    const major = Math.max(Math.abs(g.ellipse.A), Math.abs(g.ellipse.B));
    if (!g.S || !g.M || !g.N) {
      return {
        hasS: false, S: g.S, geometry: g, major,
        angleE: null, angleF: null, angleEdiff: null, angleFdiff: null,
        EM: g.M ? dist(g.E, g.M) : null, EN: g.N ? dist(g.E, g.N) : null,
      };
    }
    const angleE1 = angleDeg(g.E, state.A, g.S);
    const angleE2 = angleDeg(g.E, g.S, state.B);
    const angleF1 = angleDeg(g.Ffocus, state.A, g.S);
    const angleF2 = angleDeg(g.Ffocus, g.S, state.B);
    return {
      hasS: true,
      S: g.S,
      geometry: g,
      major,
      angleE: angleE1,
      angleE2,
      angleEdiff: Math.abs(angleE1 - angleE2),
      angleF: angleF1,
      angleF2,
      angleFdiff: Math.abs(angleF1 - angleF2),
      EM: dist(g.E, g.M),
      EN: dist(g.E, g.N),
      SM: dist(g.S, g.M),
      SN: dist(g.S, g.N),
      SF: dist(g.S, g.Ffocus),
      focalSumA: dist(g.E, state.A) + dist(g.Ffocus, state.A),
      focalSumB: dist(g.E, state.B) + dist(g.Ffocus, state.B),
    };
  }

  /** PointIsGood: a corner drag is refused within 10 units of either centre line. */
  function pointIsGood(p) {
    return Math.abs(p.x - CX) > 10 && Math.abs(p.y - CY) > 10;
  }

  /** Drag A or B along the ellipse; the point is snapped back onto the curve. */
  function movePoint(state, name, p) {
    if (!POINTS.includes(name) || !finite(p)) return state;
    const next = {
      V: state.V.map(copy),
      A: copy(state.A),
      B: copy(state.B),
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
      explored: true,
    };
    next[name] = keepOnEllipse(ellipseFrom(next.V), p);
    return next;
  }

  /** Drag a rectangle corner: mirror the frame, then re-snap A and B. */
  function moveCorner(state, name, p) {
    if (!CORNERS.includes(name) || !finite(p) || !pointIsGood(p)) return state;
    const index = Number(name.slice(1));
    const V = maintainRect(state.V, index, p);
    const snapped = keepAllOnEllipse(ellipseFrom(V), [state.A, state.B]);
    return {
      V,
      A: snapped[0],
      B: snapped[1],
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
      explored: true,
    };
  }

  /** One of the three Show options. */
  function option(state, name, value) {
    if (name !== "showNames" && name !== "showStatement" && name !== "showHint") return state;
    const next = {
      V: state.V.map(copy),
      A: copy(state.A),
      B: copy(state.B),
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
      explored: true,
    };
    next[name] = !!value;
    return next;
  }

  /** Back to the opening picture, keeping the Show choices and the explored mark. */
  function reset(state) {
    if (!state) return start();
    return start({
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
      explored: state.explored,
    });
  }

  /** The status line. A demo has no winner; it reports the picture, or why S is missing. */
  function describe(state) {
    const g = compute(state);
    if (!g.TA || !g.TB) {
      return "One of the touching lines could not be drawn here. Drag a dot back onto the ellipse.";
    }
    if (!g.S) {
      if (dist(state.A, state.B) < EPS) {
        return "A and B have come together, so the touching line is the same for both " +
          "and there is no meeting point S. Drag a dot apart.";
      }
      return "The touching lines at A and B are parallel here, so they never meet " +
        "and there is no point S. Drag a dot to move on.";
    }
    const c = claims(state);
    const one = (n) => n.toFixed(1);
    return "At E, angles AES and SEB are both " + one(c.angleE) +
      " degrees; at F, both are " + one(c.angleF) + " degrees. " +
      "Drag A, B or a corner to test another picture.";
  }

  /** An illustration cannot be won or lost; it counts as done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* Template-shaped adapters: the opening position and the legal moves. */
  function legalMoves(state) {
    return POINTS.concat(CORNERS);
  }

  function move(state, name, p) {
    if (POINTS.includes(name)) return movePoint(state, name, p);
    if (CORNERS.includes(name)) return moveCorner(state, name, p);
    return null;
  }

  return {
    WIDTH, HEIGHT, CX, CY, EPS, START_ANGLES, POINTS, CORNERS, finite, dist, copy,
    start, ellipseFrom, pointAt, orientation, signedAngle, keepOnEllipse,
    keepAllOnEllipse, maintainRect, circleTangent, tangentAt, intersect,
    nearestPoint, reflectPointInLine, foci, angleDeg, compute, claims,
    pointIsGood, movePoint, moveCorner, option, reset, describe, result,
    legalMoves, move,
  };
})();

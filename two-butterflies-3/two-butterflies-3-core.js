"use strict";

/*
 * Two Butterflies 3 — Alexander Bogomolny's applet TwoButterflies3
 * (cut-the-knot.org/Curriculum/Geometry/TwoButterflies3.shtml; the live page
 * now shows only a picture, so this follows the applet bytecode in
 * classes.zip).
 *
 * Two quadrilaterals ("butterflies") live on two different circles. The
 * blue points P0..P3 ride on the blue circle and the red points Q0..Q3 on
 * the red circle. In the applet's order the blue sides are P0P1, P1P3,
 * P3P2, P2P0 (and likewise for red); each side is drawn out to meet the
 * black line. The black line is the radical axis of the two circles: the
 * line through their intersection points when they meet, and its
 * replacement when they do not. The blue meeting points PP and the red
 * ones QQ are the dots of the applet's message "Try to overlay blue and
 * red dots on black line".
 *
 * The centre C and rim point B of each circle are Fix(2) points in the
 * applet: they slide only left-right along the middle row, and dragging
 * either rebuilds that circle (centre C, radius BC) with its four points
 * carried round at the same polar angle (UpdateCircle/PlaceOnCircle).
 * Dragging a butterfly point projects it back onto its circle
 * (RestrictToCircle, CTKMoveableDoub.Fix(3)).
 *
 * AreTheyTouching() runs first: when an end of one horizontal diameter
 * coincides in x with an end of the other (the circles tangent on the
 * centre row) the black line is the vertical common tangent through
 * that x. Otherwise RadicalAxis.GetIt supplies the line: through the
 * two circle intersections when there are any, else the power line.
 * Finished() then checks only the first three blue dots, each within
 * 1.3 board units of a distinct red dot; the theorem says the fourth
 * pair then matches too.
 *
 * This file is the geometry and nothing else: no document, no window,
 * no storage. It defines one global, TwoButterflies3Core. The position
 * is plain data; every function returns a new position.
 */

const TwoButterflies3Core = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const ROW = HEIGHT / 2;
  /* init(): blue circle centred (w/2, h/2) radius min(w,h)/3; red circle
   * centred 30px to its right with radius 0.9 of the blue radius. */
  const P_CENTER = { x: WIDTH / 2, y: ROW };
  const P_RADIUS = Math.min(WIDTH, HEIGHT) / 3;
  const Q_CENTER = { x: WIDTH / 2 + 30, y: ROW };
  const Q_RADIUS = 0.9 * P_RADIUS;
  /* The applet scatters the eight points at (random + i) * pi/2, one in
   * each quadrant of its circle. The port starts from fixed angles in
   * the same four quadrants, in degrees from east, y down. */
  const P_ANGLES = [31, 101, 220, 317];
  const Q_ANGLES = [43, 111, 259, 329];
  /* The applet's side order around each quadrilateral: 0-1, 1-3, 3-2, 2-0. */
  const PAIRS = [[0, 1], [1, 3], [3, 2], [2, 0]];
  const MATCH_TOL = 1.3;   /* Finished()/FindMatch: Dist < 1.3 */
  const TOUCH_TOL = 0.1;   /* AreTheyTouching: |dx| < 0.1 */
  const DET_MIN = 1;       /* GeoSDoub.Intersect: |det| < 1 gives NaN */
  const EPS = 1e-9;

  const point = (x, y) => ({ x, y });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const onCircleAt = (c, r, deg) => {
    const a = deg * Math.PI / 180;
    return point(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  };

  /** The circle a side lives on: centre C, rim point B on the centre row. */
  function circleOf(s, side) {
    if (side === "P") return { center: point(s.CP.x, s.CP.y), radius: dist(s.CP, s.BP) };
    return { center: point(s.CQ.x, s.CQ.y), radius: dist(s.CQ, s.BQ) };
  }

  /** CTKMoveableDoub.Fix(3) / RestrictToCircle: project back onto the circle. */
  function projectOnCircle(p, circle) {
    const dx = p.x - circle.center.x, dy = p.y - circle.center.y;
    const len = Math.hypot(dx, dy);
    if (!(len > EPS)) return point(circle.center.x + circle.radius, circle.center.y);
    return point(circle.center.x + circle.radius * dx / len,
      circle.center.y + circle.radius * dy / len);
  }

  /** GeoSDoub.Intersect, literally: NaN (here null) when |det| < 1. */
  function intersectLines(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < DET_MIN) return null;
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** The two crossings of two circles, or null (both points when tangent). */
  function circleCircle(c1, r1, c2, r2) {
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (!(d > EPS)) return null;
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    if (h2 < -1e-9) return null;
    const h = Math.sqrt(Math.max(0, h2));
    const bx = c1.x + a * dx / d, by = c1.y + a * dy / d;
    const ox = -dy * h / d, oy = dx * h / d;
    return [point(bx + ox, by + oy), point(bx - ox, by - oy)];
  }

  /**
   * The black line, as the applet draws it: AreTheyTouching() first, then
   * RadicalAxis.GetIt. Returns {p, q, kind} or null (concentric circles).
   * The segment length follows the applet's construction in each case,
   * because GeoSDoub.Intersect's |det| < 1 test depends on it.
   */
  function radicalLine(s, cp, cq) {
    const a1 = s.BP.x, a2 = 2 * s.CP.x - s.BP.x;
    const b1 = s.BQ.x, b2 = 2 * s.CQ.x - s.BQ.x;
    let tx = null;
    if (Math.abs(a1 - b1) < TOUCH_TOL || Math.abs(a1 - b2) < TOUCH_TOL) tx = a1;
    else if (Math.abs(a2 - b1) < TOUCH_TOL || Math.abs(a2 - b2) < TOUCH_TOL) tx = a2;
    if (tx !== null) {
      return { p: point(tx, s.BP.y), q: point(tx, s.BP.y - 100), kind: "touching" };
    }

    const dx = cq.center.x - cp.center.x, dy = cq.center.y - cp.center.y;
    const d = Math.hypot(dx, dy);
    if (!(d >= 0.1)) return null; /* GetIt: centre distance < 0.1 gives null */

    const hits = circleCircle(cp.center, cp.radius, cq.center, cq.radius);
    if (hits && dist(hits[0], hits[1]) > 3) {
      return { p: hits[0], q: hits[1], kind: "chord" };
    }

    /* The power line: points whose powers differ by nothing, through the
     * point of the centre line at s = (d^2 + Rp^2 - Rq^2) / 2d^2, in the
     * direction (dy, -dx) of GetIt's final step (length d). */
    const t = (d * d + cp.radius * cp.radius - cq.radius * cq.radius) / (2 * d * d);
    const base = point(cp.center.x + t * dx, cp.center.y + t * dy);
    const gx = cp.center.x - cq.center.x, gy = cp.center.y - cq.center.y;
    return { p: base, q: point(base.x + gy, base.y - gx), kind: "power" };
  }

  /** Finished(): first three blue dots, greedy distinct matches under 1.3. */
  function appletFinished(PP, QQ) {
    if (!PP[0]) return { finished: false, matched: 0 };
    const left = QQ.slice();
    let matched = 0;
    for (let i = 0; i < 3; i++) {
      let at = -1;
      for (let j = 0; j < left.length; j++) {
        if (PP[i] && left[j] && dist(PP[i], left[j]) < MATCH_TOL) { at = j; break; }
      }
      if (at < 0) return { finished: false, matched };
      left.splice(at, 1);
      matched++;
    }
    return { finished: true, matched };
  }

  /** The geometry the applet's Draw() computes, as plain data. */
  function compute(s) {
    const circleP = circleOf(s, "P");
    const circleQ = circleOf(s, "Q");
    const radical = radicalLine(s, circleP, circleQ);
    const PP = PAIRS.map(([i, j]) =>
      (radical ? intersectLines(s.P[i], s.P[j], radical.p, radical.q) : null));
    const QQ = PAIRS.map(([i, j]) =>
      (radical ? intersectLines(s.Q[i], s.Q[j], radical.p, radical.q) : null));
    const gaps = PAIRS.map((_, k) =>
      (PP[k] && QQ[k] ? dist(PP[k], QQ[k]) : NaN));
    const fin = appletFinished(PP, QQ);
    const defined = Boolean(radical) && PP.every(finite) && QQ.every(finite);
    return {
      circleP, circleQ, radical,
      radicalKind: radical ? radical.kind : null,
      PP, QQ, gaps,
      defined,
      finished: fin.finished,
      firstThreeMatched: fin.matched,
      fourthGap: gaps[3],
      allCorresponding: gaps.every((g) => Number.isFinite(g) && g < MATCH_TOL),
    };
  }

  /** The position a new game starts from (the applet scatters points at random). */
  function start(options) {
    const o = options || {};
    const rowPt = (p, fallback) => (finite(p) ? point(p.x, ROW) : point(fallback.x, fallback.y));
    const CP = rowPt(o.CP, P_CENTER);
    const CQ = rowPt(o.CQ, Q_CENTER);
    const BP = rowPt(o.BP, point(CP.x - P_RADIUS, ROW));
    const BQ = rowPt(o.BQ, point(CQ.x + Q_RADIUS, ROW));
    const s = { width: WIDTH, height: HEIGHT, rowY: ROW, CP, BP, CQ, BQ, P: [], Q: [], explored: Boolean(o.explored) };
    const cp = circleOf(s, "P"), cq = circleOf(s, "Q");
    const pAngles = o.pAngles || P_ANGLES;
    const qAngles = o.qAngles || Q_ANGLES;
    s.P = (o.P || pAngles.map((a) => onCircleAt(cp.center, cp.radius, a)))
      .map((p) => projectOnCircle(p, cp));
    s.Q = (o.Q || qAngles.map((a) => onCircleAt(cq.center, cq.radius, a)))
      .map((p) => projectOnCircle(p, cq));
    s.explored = s.explored || compute(s).finished;
    return s;
  }

  /** UpdateCircle: carry a side's points to their new circle, same polar angle. */
  function carryPoints(points, oldCircle, newCircle) {
    return points.map((p) => {
      const dx = p.x - oldCircle.center.x, dy = p.y - oldCircle.center.y;
      const len = Math.hypot(dx, dy);
      if (!(len > EPS)) return point(newCircle.center.x + newCircle.radius, newCircle.center.y);
      return point(newCircle.center.x + newCircle.radius * dx / len,
        newCircle.center.y + newCircle.radius * dy / len);
    });
  }

  function clone(s) {
    return {
      width: s.width, height: s.height, rowY: s.rowY,
      CP: point(s.CP.x, s.CP.y), BP: point(s.BP.x, s.BP.y),
      CQ: point(s.CQ.x, s.CQ.y), BQ: point(s.BQ.x, s.BQ.y),
      P: s.P.map((p) => point(p.x, p.y)), Q: s.Q.map((p) => point(p.x, p.y)),
      explored: Boolean(s.explored),
    };
  }

  /** A new position after one move. Unknown moves are refused. */
  function move(s, m) {
    if (!s || !m || !finite(m.point) && m.type !== "reset") return null;
    if (m.type === "reset") return start({});
    if (m.type === "point" && /^[PQ][1-4]$/.test(m.name || "")) {
      const side = m.name[0];
      const index = Number(m.name[1]) - 1;
      if (!Array.isArray(s[side]) || !s[side][index]) return null;
      const next = clone(s);
      next[side][index] = projectOnCircle(m.point, circleOf(s, side));
      next.explored = s.explored || compute(next).finished;
      return next;
    }
    if (m.type === "handle" && ["BP", "CP", "BQ", "CQ"].includes(m.name)) {
      const side = m.name[1] === "P" ? "P" : "Q";
      const next = clone(s);
      /* Fix(2): the y coordinate never changes. */
      next[m.name] = point(m.point.x, s[m.name].y);
      const freshCircle = circleOf(next, side);
      const sameSide = side === "P" ? "P" : "Q";
      next[sameSide] = carryPoints(s[sameSide], circleOf(s, side), freshCircle);
      next.explored = s.explored || compute(next).finished;
      return next;
    }
    return null;
  }

  /** The page's claims for one position, plus an honest done flag. */
  function claims(s) {
    const g = compute(s);
    return {
      defined: g.defined,
      finished: g.finished,
      fourthGap: g.fourthGap,
      gaps: g.gaps,
      done: Boolean(s.explored) || g.finished,
    };
  }

  function result(s) {
    return claims(s).done ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, ROW, P_CENTER, P_RADIUS, Q_CENTER, Q_RADIUS,
    P_ANGLES, Q_ANGLES, PAIRS, MATCH_TOL, TOUCH_TOL,
    start, move, compute, claims, result,
    circleOf, projectOnCircle, intersectLines, circleCircle,
    radicalLine, appletFinished, carryPoints, finite, dist, onCircleAt,
  };
})();

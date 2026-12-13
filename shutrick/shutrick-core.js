"use strict";

/*
 * Shutrick's touching circles - the geometry behind Alexander Bogomolny's
 * applet Shutrick (cut-the-knot.org/Curriculum/Geometry/FourTouchingCircles2.shtml).
 *
 * Four points A, B, C, D sit on one circle. The tangent to the circle at each
 * point is drawn; neighbouring tangents meet at AB, BC, CD, DA. The circle
 * centred at AB through A and B, the one centred at BC through B and C, and
 * so on, form a chain: each touches the next at the shared point. Every one of
 * them is orthogonal to the original circle, because the tangent from AB to
 * that circle has length equal to the radius AB-A: OA perpendicular A-AB, so
 * OAB^2 = OA^2 + AAB^2. The touching points A, B, C, D are concyclic (they lie
 * on the original circle) - the "four touching circles" theorem in the special
 * case this applet draws. The applet's own page notes the theorem needs the
 * number of outside touches to be even; here it always is.
 *
 * The one idea the code relies on is ShutrickCanvas.Compute: tangents from
 * GetTangent(DoubPoint), tangent intersections from GeoSDoub.Intersect with
 * the applet's 35000 limit, the four circles from the mean of the two distances
 * (DoubCircle(DoubPoint, double)), and common tangents from GetTangent(c1, c2)
 * with its external/internal split. The port keeps the same formulas and the
 * same order, so porting/check-shutrick.mjs can compare it with a second,
 * literal transcription over a whole grid of drawings.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ShutrickCore, so the page loads it with a
 * plain <script> and the check loads it in Node. Positions are plain data.
 */

const ShutrickCore = (() => {
  // The applet's canvas proportions: radius = floor(min(width, height) / 5).
  const VIEW = { width: 400, height: 300 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.floor(Math.min(VIEW.width, VIEW.height) / 5);
  // ShutrickCanvas.init: A, D, C then B at these angles. The bytecode also
  // draws Math.random() * PI for B and never uses it, so the picture is fixed.
  const INIT_ANGLES = { A: 0, B: 4.5, C: 2.9, D: 1.2 };
  const NAMES = ["A", "B", "C", "D"];
  const OPTION_KEYS = ["showNames", "showCenters", "showTangents"];
  // ShutrickCanvas.Compute: an intersection this far out is not accepted.
  const LIMIT = 35000;

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const pointOnCircle = (c, angle) => ({ x: c.x + c.r * Math.cos(angle), y: c.y + c.r * Math.sin(angle) });

  /** CTKMoveableDoub's circle restriction: slide p onto the circle. */
  function projectOnCircle(p, circle) {
    if (!finite(circle) || !(circle.r > 0)) return copy(p);
    const d = dist(p, circle);
    if (!(d > 0)) return { x: circle.x + circle.r, y: circle.y };
    return {
      x: circle.x + ((p.x - circle.x) * circle.r) / d,
      y: circle.y + ((p.y - circle.y) * circle.r) / d,
    };
  }

  /**
   * GeoSDoub.Intersect: lines through (p1,p2) and (p3,p4), in the applet's
   * own ax+by+c form. It returns a point with NaN coordinates when the lines
   * are parallel (|determinant| < 1); null means the applet would have no point.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter, then GetCircle's mean radius. */
  function circumcircle(a, b, c) {
    const midAB = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const midBC = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p = { x: midAB.x + (b.y - a.y), y: midAB.y - (b.x - a.x) };
    const q = { x: midBC.x + (c.y - b.y), y: midBC.y - (c.x - b.x) };
    const o = intersect(midAB, p, midBC, q);
    if (!finite(o)) return { x: NaN, y: NaN, r: NaN };
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** ShutrickCanvas.GetTangent(DoubPoint): the tangent line at p, as two points. */
  function tangentLine(p, circle) {
    return {
      p: copy(p),
      q: { x: p.x - (p.y - circle.y), y: p.y + (p.x - circle.x) },
    };
  }

  /** The applet's acceptance test for a tangent intersection. */
  const accepted = (p) => finite(p) && Math.abs(p.x) < LIMIT && Math.abs(p.y) < LIMIT;

  /** ShutrickCanvas.Compute's tangent intersection, with the applet's limit. */
  function centerOf(t1, t2) {
    const p = intersect(t1.p, t1.q, t2.p, t2.q);
    return accepted(p) ? p : null;
  }

  /** DoubCircle(DoubPoint, double) for the circle through p and q. */
  function touchingCircle(center, p, q) {
    if (!center) return null;
    return { x: center.x, y: center.y, r: (dist(center, p) + dist(center, q)) / 2 };
  }

  /** DoubCircle.Tangent(Q): a second point of a tangent from Q, or null. */
  function tangentFromPoint(circle, q) {
    const d = Math.hypot(circle.x - q.x, circle.y - q.y);
    if (Math.abs(d - circle.r) > 1) return null;
    return { x: q.x + (circle.y - q.y), y: q.y - (circle.x - q.x) };
  }

  /** ShutrickCanvas.GetExternalTangent. */
  function externalTangent(c1, c2) {
    const sum = c1.r + c2.r;
    const p = {
      x: c1.x + ((c2.x - c1.x) * c1.r) / sum,
      y: c1.y + ((c2.y - c1.y) * c1.r) / sum,
    };
    const q = tangentFromPoint(c1, p);
    return q ? { p, q } : null;
  }

  /** ShutrickCanvas.GetInternalTangent. */
  function internalTangent(c1, c2) {
    const diff = Math.abs(c1.r - c2.r);
    const small = c1.r >= c2.r ? c2 : c1;
    const big = c1.r >= c2.r ? c1 : c2;
    const smallR = c1.r >= c2.r ? c2.r : c1.r;
    const p = {
      x: small.x + ((small.x - big.x) * smallR) / diff,
      y: small.y + ((small.y - big.y) * smallR) / diff,
    };
    const q = tangentFromPoint(small, p);
    return q ? { p, q } : null;
  }

  /** ShutrickCanvas.GetTangent(DoubCircle, DoubCircle): a common tangent. */
  function commonTangent(c1, c2) {
    if (!c1 || !c2) return null;
    if (c1.r < 0.1 || c2.r < 0.1) return null;
    const d = dist(c1, c2);
    if (d < c1.r || d < c2.r) return internalTangent(c1, c2);
    return externalTangent(c1, c2);
  }

  /** The opening picture: four points on one circle, options off. */
  function start(options) {
    const o = options || {};
    let circle;
    if (o.circle) {
      circle = { x: o.circle.x, y: o.circle.y, r: o.circle.r };
    } else {
      const base = { x: CENTER.x, y: CENTER.y, r: RADIUS };
      circle = circumcircle(
        pointOnCircle(base, INIT_ANGLES.A),
        pointOnCircle(base, INIT_ANGLES.B),
        pointOnCircle(base, INIT_ANGLES.C),
      );
    }
    const state = {
      circle,
      showNames: Boolean(o.showNames),
      showCenters: Boolean(o.showCenters),
      showTangents: Boolean(o.showTangents),
      moves: 0,
      explored: false,
    };
    for (const name of NAMES) {
      const p = o[name] ? o[name] : pointOnCircle(circle, INIT_ANGLES[name]);
      state[name] = projectOnCircle(p, circle);
    }
    return state;
  }

  /**
   * The whole construction, straight from ShutrickCanvas.Compute: the four
   * tangents, their four intersections, the four touching circles and the
   * four common tangents. A value that cannot exist is null.
   */
  function compute(state) {
    const circle = state.circle;
    const tangents = {};
    for (const name of NAMES) tangents[name] = tangentLine(state[name], circle);
    const centers = {
      AB: centerOf(tangents.A, tangents.B),
      BC: centerOf(tangents.B, tangents.C),
      CD: centerOf(tangents.C, tangents.D),
      DA: centerOf(tangents.D, tangents.A),
    };
    const circles = {
      A: touchingCircle(centers.AB, state.A, state.B),
      B: touchingCircle(centers.BC, state.B, state.C),
      C: touchingCircle(centers.CD, state.C, state.D),
      D: touchingCircle(centers.DA, state.D, state.A),
    };
    const commonTangents = {
      AB: commonTangent(circles.A, circles.B),
      BC: commonTangent(circles.B, circles.C),
      CD: commonTangent(circles.C, circles.D),
      DA: commonTangent(circles.D, circles.A),
    };
    // The contact at A joins circle D and circle A; at B, A and B; and so on.
    const contacts = {
      A: contact(state.A, circles.D, circles.A),
      B: contact(state.B, circles.A, circles.B),
      C: contact(state.C, circles.B, circles.C),
      D: contact(state.D, circles.C, circles.D),
    };
    return { tangents, centers, circles, commonTangents, contacts };
  }

  /** How two touching circles meet at their shared point. */
  function contact(point, c1, c2) {
    if (!c1 || !c2) return null;
    const d = dist(c1, c2);
    const external = Math.abs(d - (c1.r + c2.r)) <= Math.abs(d - Math.abs(c1.r - c2.r));
    return {
      point: copy(point),
      external,
      between: (point.x - c1.x) * (point.x - c2.x) + (point.y - c1.y) * (point.y - c2.y) <= 0,
    };
  }

  const SIDES = [["AB", "BC"], ["BC", "CD"], ["CD", "DA"], ["DA", "AB"]];
  const TOUCHES = [["AB", "B"], ["BC", "C"], ["CD", "D"], ["DA", "A"]];

  /**
   * The page's statements as residuals: zero means the claim holds.
   *  - concyclic: A, B, C, D lie on the circle (the page's theorem (A));
   *  - orthogonal: every touching circle is orthogonal to it (d^2 = R^2 + r^2);
   *  - touchError: neighbours really touch (d = r1 + r2 or |r1 - r2|);
   *  - external: how many touches are outside touches (the page says even);
   *  - pitot: sums of opposite sides of the quadrilateral of centres agree;
   *  - incircle: each side of that quadrilateral is tangent to the circle;
   *  - tangentAtContact: the common tangent passes through the contact point.
   */
  function claims(state) {
    const d = compute(state);
    const c = state.circle;
    const points = NAMES.map((n) => state[n]);
    const circles = NAMES.map((n) => d.circles[n]);
    const centers = [d.centers.AB, d.centers.BC, d.centers.CD, d.centers.DA];
    const contacts = ["A", "B", "C", "D"].map((n) => d.contacts[n]);
    const out = {
      concyclic: 0,
      orthogonal: 0,
      equalTangent: 0,
      touchError: 0,
      collinear: 0,
      external: 0,
      pitot: NaN,
      incircle: 0,
      tangentAtContact: 0,
    };
    for (const p of points) out.concyclic = Math.max(out.concyclic, Math.abs(dist(p, c) - c.r));
    for (let i = 0; i < 4; i++) {
      const circle = circles[i];
      if (!circle) continue;
      out.orthogonal = Math.max(out.orthogonal, Math.abs(dist(circle, c) ** 2 - c.r ** 2 - circle.r ** 2));
    }
    const pairs = [["AB", state.A, state.B], ["BC", state.B, state.C], ["CD", state.C, state.D], ["DA", state.D, state.A]];
    for (const [key, p, q] of pairs) {
      const center = d.centers[key];
      if (!center) continue;
      out.equalTangent = Math.max(out.equalTangent, Math.abs(dist(center, p) - dist(center, q)));
    }
    for (const ct of contacts) {
      if (!ct) continue;
      if (ct.external) out.external += 1;
    }
    for (let i = 0; i < 4; i++) {
      const a = circles[i], b = circles[(i + 1) % 4];
      const ct = contacts[(i + 1) % 4]; // contact B joins A and B, ...
      if (!a || !b || !ct) continue;
      const target = ct.external ? a.r + b.r : Math.abs(a.r - b.r);
      out.touchError = Math.max(out.touchError, Math.abs(dist(a, b) - target));
    }
    if (contacts.every(Boolean)) {
      out.collinear = Math.max(...contacts.map((ct, i) => {
        const c1 = circles[(i + 3) % 4], c2 = circles[i];
        const cross = (ct.point.x - c1.x) * (ct.point.y - c2.y) - (ct.point.y - c1.y) * (ct.point.x - c2.x);
        return Math.abs(cross) / (dist(c1, c2) || 1);
      }));
    }
    if (centers.every(Boolean)) {
      const side = (i) => dist(centers[i], centers[(i + 1) % 4]);
      // Pitot is the convex circumscribed quadrilateral's identity: it needs
      // every contact point to lie between its two centres.
      if (contacts.every((ct) => ct && ct.external)) {
        out.pitot = Math.abs(side(0) + side(2) - side(1) - side(3));
      }
      for (const [i, j] of SIDES) {
        const p = d.centers[i], q = d.centers[j];
        const len = dist(p, q);
        if (!(len > 1e-9)) continue; // the two tangents meet in one point
        const distance = Math.abs((q.x - p.x) * (c.y - p.y) - (q.y - p.y) * (c.x - p.x)) / len;
        out.incircle = Math.max(out.incircle, Math.abs(distance - c.r));
      }
      if (!Number.isFinite(out.incircle)) out.incircle = NaN;
    }
    for (const [key, name] of TOUCHES) {
      const line = d.commonTangents[key];
      const ct = d.contacts[name];
      if (!line || !ct || !finite(line.p) || !finite(line.q)) continue;
      const len = dist(line.p, line.q);
      if (!(len > 0)) continue;
      const distance = Math.abs((line.q.x - line.p.x) * (ct.point.y - line.p.y) - (line.q.y - line.p.y) * (ct.point.x - line.p.x)) / len;
      out.tangentAtContact = Math.max(out.tangentAtContact, distance);
    }
    return out;
  }

  /** The moves a player can make: drag a point, tick a box, or reset. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null when the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      next = { ...state, [m.name]: projectOnCircle(m.point, state.circle) };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = start({
        circle: state.circle,
        showNames: state.showNames,
        showCenters: state.showCenters,
        showTangents: state.showTangents,
      });
      next.explored = state.explored;
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as played once it is changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** What the status line says, from the current drawing. */
  function describe(state) {
    const d = compute(state);
    if (!["AB", "BC", "CD", "DA"].every((n) => d.centers[n])) {
      return "Move the points apart: two tangents are parallel, so a circle is missing.";
    }
    const outside = ["A", "B", "C", "D"].filter((n) => d.contacts[n] && d.contacts[n].external).length;
    const phrase = outside === 4 ? "every touch is an outside touch"
      : outside === 0 ? "every touch is an inside touch"
        : `${outside} of the 4 touches ${outside === 1 ? "is an outside touch" : "are outside touches"}`;
    return `The four circles touch in a ring: ${phrase}, and the touching points stay on the big circle.`;
  }

  return {
    VIEW, CENTER, RADIUS, INIT_ANGLES, NAMES, OPTION_KEYS, LIMIT,
    pointOnCircle, projectOnCircle, intersect, circumcircle, tangentLine,
    tangentFromPoint, externalTangent, internalTangent, commonTangent,
    start, compute, claims, legalMoves, move, result, describe,
  };
})();

"use strict";

/*
 * Tangent Cups, from Alexander Bogomolny's applet TangentCups.
 *
 * Two circles have four handles: Om and P set the left circle (centre Om,
 * radius OP), R and Qm set the right circle (centre Qm, radius QmR). The applet
 * builds two pairs of common tangents the old Java way: it intersects an
 * auxiliary circle (radius |r1 - r2| for the outer pair, r1 + r2 for the inner
 * pair) with the circle on the segment between the centres, then uses the
 * perpendicular at that intersection to lay down the tangent lines. The four
 * crossings of an outer and an inner tangent are the "cups". From each cup the
 * two segments to its tangency points on the nearer circle are equal, and all
 * eight such segments have the same length.
 *
 * The handles can point to either side of their centres. The applet decides
 * which pair goes first from the product of the two signed x offsets (or from
 * the circles intersecting), and dragging any handle vertically moves all four
 * handles to the same y. Both quirks are kept here. There is nothing to win:
 * this is an illustration, so result() is always null.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentCupsCore, so the page loads it with a
 * plain <script> and porting/check-tangent-cups.mjs loads it in Node. The
 * position is plain data, and every function returns a new position.
 */
const TangentCupsCore = (() => {
  // The Java canvas was 400 by 300; the SVG board uses the same coordinates.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 6; // handles stay this far inside the board
  const HANDLES = ["Om", "P", "Qm", "R"];
  const EPS = 1e-9;

  const copy = (p) => ({ x: p.x, y: p.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Foot of the perpendicular from p onto the line through a and b. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < EPS) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / d2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /**
   * GeoSDoub.Intersect(circle, circle): null when there are no crossings,
   * otherwise one or two points (a tangency gives the same point twice).
   */
  function circleIntersections(c1, r1, c2, r2) {
    if (Math.abs(c1.x - c2.x) <= 1 && Math.abs(c1.y - c2.y) <= 1) {
      return [copy(c1), copy(c1)]; // the Java's near-concentric shortcut
    }
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS || d > r1 + r2 + EPS || d < Math.abs(r1 - r2) - EPS) return null;
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    if (h2 < -EPS) return null;
    const h = Math.sqrt(Math.max(0, h2));
    const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
    if (h < EPS) return [base, copy(base)];
    return [
      { x: base.x - (dy * h) / d, y: base.y + (dx * h) / d },
      { x: base.x + (dy * h) / d, y: base.y - (dx * h) / d },
    ];
  }

  /** GeoSDoub.Intersect(line, line): NaN means parallel in the applet. */
  function lineIntersection(l, m) {
    const r = sub(l.b, l.a), s = sub(m.b, m.a);
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < EPS) return null;
    const t = ((m.a.x - l.a.x) * s.y - (m.a.y - l.a.y) * s.x) / den;
    return { x: l.a.x + r.x * t, y: l.a.y + r.y * t };
  }

  /** Perp(A, T0) in the applet: a unit vector at right angles to A T0. */
  function perp(a, t0, smallIsQ) {
    const d = dist(a, t0) || 1;
    return smallIsQ
      ? { x: (a.y - t0.y) / d, y: -(a.x - t0.x) / d }
      : { x: -(a.y - t0.y) / d, y: (a.x - t0.x) / d };
  }

  /**
   * The applet's ExternalTangents() / InternalTangents(), in one function.
   * `kind` is "external" (auxiliary radius |r1 - r2|) or "internal" (r1 + r2).
   */
  function tangentPair(kind, O, Q, r1, r2) {
    const smallIsQ = r1 > r2;
    const big = smallIsQ ? O : Q;
    const small = smallIsQ ? Q : O;
    const rBig = Math.max(r1, r2), rSmall = Math.min(r1, r2);
    const auxR = kind === "external" ? Math.abs(r1 - r2) : r1 + r2;
    const mid = { x: (O.x + Q.x) / 2, y: (O.y + Q.y) / 2 };
    const hits = circleIntersections(big, auxR, mid, dist(O, Q) / 2);
    if (!hits) return null;
    const T0 = hits[0].y <= hits[1].y ? hits[0] : hits[1];
    const S0 = hits[0].y <= hits[1].y ? hits[1] : hits[0];
    const v = perp(small, T0, smallIsQ);
    const T1 = { x: big.x + rBig * v.x, y: big.y + rBig * v.y };
    const S1 = { x: big.x + rBig * v.x, y: big.y - rBig * v.y };
    const T2 = kind === "external"
      ? { x: small.x - rSmall * v.x, y: small.y + rSmall * v.y }
      : { x: small.x - rSmall * v.x, y: small.y - rSmall * v.y };
    const S2 = kind === "external"
      ? { x: small.x - rSmall * v.x, y: small.y - rSmall * v.y }
      : { x: small.x - rSmall * v.x, y: small.y + rSmall * v.y };
    const end1 = kind === "external"
      ? { x: small.x + rSmall * v.x, y: small.y + rSmall * v.y }
      : T2;
    const end2 = kind === "external"
      ? { x: small.x + rSmall * v.x, y: small.y - rSmall * v.y }
      : S2;
    return {
      lines: [{ a: T1, b: end1 }, { a: S1, b: end2 }],
      T0, S0, T1, S1, T2, S2,
    };
  }

  /** The position a new picture starts from (the applet's init on 400x300). */
  function start() {
    const step = Math.floor(WIDTH / 10); // 40 on the Java canvas
    const cy = Math.floor(HEIGHT / 2);
    const Om = { x: 3 * step, y: cy };
    return {
      Om: copy(Om),
      P: { x: Om.x + 2 * step, y: cy },
      R: { x: WIDTH - step, y: cy },
      Qm: { x: WIDTH - step - 1.6 * step, y: cy },
      showStatement: false,
    };
  }

  /** The opening radii and centre distance, straight from start(). */
  function normalise(s) {
    const O = s.Om.x < s.Qm.x ? s.Om : s.Qm;
    const Q = s.Om.x < s.Qm.x ? s.Qm : s.Om;
    const r1 = dist(O, s.P), r2 = dist(Q, s.R);
    const d = dist(O, Q);
    const overlap = !!circleIntersections(O, r1, Q, r2);
    const external = (s.P.x - O.x) * (s.R.x - Q.x) > 0 || overlap;
    return { O, Q, r1, r2, d, overlap, external };
  }

  /**
   * Everything the applet's Compute() works out: the two circles, the four
   * tangent lines, their tangency points, the four cups and the eight marked
   * segments. Points are null when the construction has no crossing.
   */
  function compute(s) {
    const n = normalise(s);
    const { O, Q, r1, r2, d, external } = n;
    const figure = {
      O: copy(O), Q: copy(Q), r1, r2, d, external,
      K: null, noDraw: false, fourCups: false,
      line1: null, line2: null, line3: null, line4: null,
      U1: null, U2: null, V1: null, V2: null,
      S1: null, S2: null, T1: null, T2: null,
      C13: null, C14: null, C23: null, C24: null,
      segments: [], commonLength: null,
    };

    // K is the inner centre of similitude, used only at exact tangency.
    if (r1 + r2 > EPS && Math.abs(d - r1 - r2) < 1) {
      figure.K = {
        x: (r2 * O.x + r1 * Q.x) / (r1 + r2),
        y: (r2 * O.y + r1 * Q.y) / (r1 + r2),
      };
    }

    // Compute()'s first auxiliary circles decide the applet's NoDraw flag.
    const aux = circleIntersections(
      r1 > r2 ? O : Q, external ? Math.abs(r1 - r2) : r1 + r2,
      { x: (O.x + Q.x) / 2, y: (O.y + Q.y) / 2 }, d / 2,
    );
    if (!aux || d < r1 || d < r2) {
      figure.noDraw = true;
      return figure;
    }

    const pair12 = tangentPair(external ? "external" : "internal", O, Q, r1, r2);
    if (!pair12) {
      figure.noDraw = true;
      return figure;
    }
    figure.line1 = pair12.lines[0];
    figure.line2 = pair12.lines[1];
    figure.U1 = nearestPoint(O, figure.line1.a, figure.line1.b);
    figure.U2 = nearestPoint(O, figure.line2.a, figure.line2.b);
    figure.V1 = nearestPoint(Q, figure.line1.a, figure.line1.b);
    figure.V2 = nearestPoint(Q, figure.line2.a, figure.line2.b);

    if (figure.K) {
      // Two coincident vertical lines at the tangency point of the circles.
      figure.line3 = { a: figure.K, b: { x: figure.K.x, y: 0 } };
      figure.line4 = figure.line3;
    } else {
      const pair34 = tangentPair("internal", O, Q, r1, r2);
      if (!pair34) {
        figure.noDraw = true;
        return figure;
      }
      figure.line3 = r1 > r2 ? pair34.lines[0] : pair34.lines[1];
      figure.line4 = r1 > r2 ? pair34.lines[1] : pair34.lines[0];
    }
    figure.S1 = nearestPoint(O, figure.line3.a, figure.line3.b);
    figure.S2 = nearestPoint(O, figure.line4.a, figure.line4.b);
    figure.T1 = nearestPoint(Q, figure.line3.a, figure.line3.b);
    figure.T2 = nearestPoint(Q, figure.line4.a, figure.line4.b);

    // FindIntersection() keeps the old value when the lines are parallel.
    figure.C13 = lineIntersection(figure.line1, figure.line3) || figure.C13;
    figure.C23 = lineIntersection(figure.line2, figure.line3) || figure.C23;
    figure.C14 = lineIntersection(figure.line1, figure.line4) || figure.C14;
    figure.C24 = lineIntersection(figure.line2, figure.line4) || figure.C24;
    if (!figure.C13 || !figure.C14 || !figure.C23 || !figure.C24) return figure;

    figure.fourCups = true;
    // ShowStatement() in the applet, in the same order.
    figure.segments = [
      { from: figure.C13, to: figure.U1, circle: "O", line: "line1", name: "C13-U1" },
      { from: figure.C13, to: figure.S1, circle: "O", line: "line3", name: "C13-S1" },
      { from: figure.C14, to: figure.V1, circle: "Q", line: "line1", name: "C14-V1" },
      { from: figure.C14, to: figure.T2, circle: "Q", line: "line4", name: "C14-T2" },
      { from: figure.C23, to: figure.V2, circle: "Q", line: "line2", name: "C23-V2" },
      { from: figure.C23, to: figure.T1, circle: "Q", line: "line3", name: "C23-T1" },
      { from: figure.C24, to: figure.U2, circle: "O", line: "line2", name: "C24-U2" },
      { from: figure.C24, to: figure.S2, circle: "O", line: "line4", name: "C24-S2" },
    ];
    figure.commonLength = dist(figure.C13, figure.U1);
    return figure;
  }

  /** Where a dragged handle may go: inside the board with a small margin. */
  function clampPoint(q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /**
   * Move one handle. The applet's UpdatePoints() copies the moved handle's y
   * to all four handles, so the two circles keep their centres on one level.
   */
  function move(s, name, q) {
    if (!HANDLES.includes(name)) return s;
    const at = clampPoint(q);
    const next = {};
    for (const h of HANDLES) next[h] = { x: s[h].x, y: at.y };
    next[name].x = at.x;
    return Object.assign({}, s, next);
  }

  /** The only checkbox the applet has. */
  function option(s, name, value) {
    if (name !== "showStatement") return s;
    return Object.assign({}, s, { showStatement: !!value });
  }

  function legalMoves() {
    return HANDLES.slice();
  }

  /** An illustration: it never ends in a win or a loss. */
  function result() {
    return null;
  }

  /** The status line under the board. */
  function describe(f, s) {
    if (f.noDraw) {
      return "One circle is inside the other, or the centres are too close: there are no four common tangents to mark.";
    }
    if (!f.fourCups) {
      return "The circles nearly touch, so the two inner tangents fall on one line and there are no four corners.";
    }
    const text = "Four common tangents make four corners. " +
      (f.external ? "The outer tangent pair is drawn first." : "The inner tangent pair is drawn first.");
    if (s && s.showStatement) {
      return text + " The eight marked segments are all " + f.commonLength.toFixed(1) + " units long.";
    }
    return text + " Tick Show statement to mark the eight equal segments.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, start, normalise, compute,
    clampPoint, move, option, legalMoves, result, describe,
    dist, nearestPoint, circleIntersections, lineIntersection,
  };
})();

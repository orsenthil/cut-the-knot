"use strict";

/*
 * Tangent and the Geometric Mean, from Alexander Bogomolny's applet
 * TangentGeoMean. A, B and P lie on a circle; Q is the foot of the
 * perpendicular from P to the chord AB, and R and S the feet of the
 * perpendiculars from P to the tangents at A and B. The invariant the
 * applet illustrates is PQ² = PR·PS: PQ is the geometric mean of PR and PS.
 *
 * The construction follows the applet's Compute() in order: reject the
 * figure when any two of A, B, P are less than 2 units apart; find the
 * circumcentre as the intersection of two perpendicular bisectors; set the
 * circle's radius to the average of its three distances; draw the tangents
 * through A and B; drop perpendiculars from P to AB and to those tangents;
 * then build the two auxiliary circles through A,P,R and B,P,S. The four
 * checkboxes are the applet's four "Show" boxes: names starts on, the other
 * three start off. There is no win, loss or computer player: this is a demo.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentGeoMeanCore, so the page loads it
 * with a plain <script> and porting/check-tangent-geo-mean.mjs loads it in
 * Node. The position is plain data and every function returns a new value.
 */
const TangentGeoMeanCore = (() => {
  // The applet's parameter defaults are WIDTH=400 and HEIGHT=300.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 12;
  const MIN_SEPARATION = 2; // Compute() refuses the figure below this distance
  const EPS = 1e-9;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Intersection of the infinite lines a-b and c-d; null if parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < EPS) return null;
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
    const p = { x: a.x + r.x * t, y: a.y + r.y * t };
    return finite(p) ? p : null;
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors, as the applet does. */
  function circumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const u1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const u2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, u1, m2, u2);
  }

  /** GeoSDoub.NearestPoint: the foot on the infinite line a-b. */
  function foot(p, a, b) {
    if (dot(sub(a, p), sub(a, p)) < 0.1) return { x: p.x, y: p.y };
    const v = sub(b, a);
    const t = dot(sub(p, a), v) / dot(v, v);
    return { x: a.x + v.x * t, y: a.y + v.y * t };
  }

  /** DoubCircle.Tangent: a second point on the tangent at x to circle(O, r). */
  function tangentEnd(x, o, r) {
    if (Math.abs(dist(o, x) - r) > 1) return null;
    return { x: x.x + (o.y - x.y), y: x.y - (o.x - x.x) };
  }

  /** The applet's GetCircumcircle: centre by construction, radius averaged. */
  function circle(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!o) return null;
    return { o, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** The opening figure: A=(3W/8, 3H/5), B=(3W/4, 3H/5), P=(9W/20, H/5). */
  function start(options) {
    const o = options || {};
    return {
      A: o.A ? { x: o.A.x, y: o.A.y } : { x: (WIDTH * 3) / 8, y: (HEIGHT * 3) / 5 },
      B: o.B ? { x: o.B.x, y: o.B.y } : { x: (WIDTH * 3) / 4, y: (HEIGHT * 3) / 5 },
      P: o.P ? { x: o.P.x, y: o.P.y } : { x: (WIDTH * 9) / 20, y: HEIGHT / 5 },
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showPremise: !!o.showPremise,
      showStatement: !!o.showStatement,
      showHint: !!o.showHint,
    };
  }

  /** Everything the applet's Draw() builds, in the same order as Compute(). */
  function compute(s) {
    const { A, B, P } = s;
    if (dist(A, B) < MIN_SEPARATION || dist(A, P) < MIN_SEPARATION || dist(B, P) < MIN_SEPARATION) {
      return { noDraw: true };
    }
    const main = circle(A, B, P);
    if (!main || !finite(main.o) || !(main.r > 0) || !Number.isFinite(main.r)) return { noDraw: true };
    const { o: O, r: R } = main;
    const At = tangentEnd(A, O, R);
    const Bt = tangentEnd(B, O, R);
    if (!At || !Bt || !finite(At) || !finite(Bt)) return { noDraw: true };
    const Q = foot(P, A, B);
    const Rf = foot(P, A, At);
    const S = foot(P, B, Bt);
    if (!finite(Q) || !finite(Rf) || !finite(S)) return { noDraw: true };
    const circleA = circle(A, P, Rf);
    const circleB = circle(B, P, S);
    return {
      noDraw: false, A, B, P, O, radius: R, At, Bt, Q, R: Rf, S,
      circleA, circleB,
      // Q's position along A->B, used when the chord has to be extended.
      tQ: dot(sub(Q, A), sub(B, A)) / dot(sub(B, A), sub(B, A)),
    };
  }

  /** A dragged point stays on the board, so its handle never disappears. */
  function clampPoint(q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  function move(s, name, q) {
    if (!["A", "B", "P"].includes(name)) return s;
    return Object.assign({}, s, { [name]: clampPoint(q) });
  }

  function option(s, name, value) {
    if (!["showNames", "showPremise", "showStatement", "showHint"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** The angle between two lines through v, in [0, pi/2]: independent of ray direction. */
  function lineAngle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const na = Math.hypot(a.x, a.y), nb = Math.hypot(b.x, b.y);
    if (!na || !nb) return 0;
    const x = Math.atan2(a.x * b.y - a.y * b.x, dot(a, b));
    const y = x < 0 ? x + Math.PI : x;
    return Math.min(y, Math.PI - y);
  }

  /** Plain-language description of the figure; a demo has no win or loss. */
  function describe(f, s) {
    if (f.noDraw) {
      return "A, B and P are too close together (less than 2 units apart), so there is no figure to measure.";
    }
    const pq = dist(f.P, f.Q), pr = dist(f.P, f.R), ps = dist(f.P, f.S);
    let text = "PQ = " + pq.toFixed(1) + ", PR = " + pr.toFixed(1) + ", PS = " + ps.toFixed(1) +
      ". PQ × PQ = PR × PS: PQ is the geometric mean.";
    if (s && s.showHint && f.circleA && f.circleB) {
      text += " The hint circles run through A, P, R and through B, P, S: both quadrilaterals are cyclic.";
    }
    if (s && s.showStatement) {
      text += " The matching angle marks show the two similar triangles PRQ and PQS.";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_SEPARATION,
    start, compute, clampPoint, move, option, describe,
    circumcenter, foot, tangentEnd, dist, lineAngle,
  };
})();

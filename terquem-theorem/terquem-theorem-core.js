"use strict";

/*
 * Terquem's Theorem, from Alexander Bogomolny's applet TerquemTheorem.
 *
 * Move a point M inside (or outside) triangle ABC. The cevians through M meet
 * the lines BC, CA and AB at D, E and F. The circle through D, E and F meets
 * those three lines again at D', E' and F'. Terquem's theorem says that AD',
 * BE' and CF' meet at one point M'. The proof is Ceva's theorem plus the three
 * power-of-a-point equations for A, B and C.
 *
 * The bytecode labels D on BC, E on CA and F on AB (Intersect(A,M,B,C) etc.);
 * the page's opening sentence lists AB, BC, AC for D, E, F, which disagrees
 * with both the applet and the page's own power equations. This file follows
 * the applet and the proof.
 *
 * The construction is exact line/circle geometry: GeoSDoub.Intersect for the
 * points, the average of the three centre distances for the circle's radius
 * (DoubCircle), and the intersection that is not the known point for D', E',
 * F'. Nothing here touches the DOM or storage; one global, plain data in and
 * out, so the page and porting/check-terquem-theorem.mjs can both use it.
 */
const TerquemTheoremCore = (() => {
  // The Java canvas was 400 by 300; init() placed the four movable points as
  // (2w/5, h/5), (w/8, 6h/7), (6w/7, 8h/9) and the barycenter of the three.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sq = (p) => dot(p, p);
  const dist = (p, q) => Math.sqrt(sq(sub(p, q)));
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Intersect(p1,p2,p3,p4): four line coefficients and two quotients. */
  function intersect(a, b, c, d) {
    const a4 = a.y - b.y, a6 = b.x - a.x, a8 = a.x * b.y - a.y * b.x;
    const c4 = c.y - d.y, c6 = d.x - c.x, c8 = c.x * d.y - c.y * d.x;
    const den = a4 * c6 - c4 * a6;
    if (!Number.isFinite(den) || Math.abs(den) < 1) return null; // the applet's own guard
    const p = { x: (a6 * c8 - c6 * a8) / den, y: (a8 * c4 - c8 * a4) / den };
    return finite(p) ? p : null;
  }

  /** GeoSDoub.FindCircumcenter, written without the intermediate perpendiculars. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-9) return null;
    const a2 = sq(a), b2 = sq(b), c2 = sq(c);
    const o = {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
    return finite(o) ? o : null;
  }

  /**
   * GeoSDoub.Intersect(circle, line) followed by the canvas's Other(). The
   * line is solved as x = m*y + b unless it is nearly horizontal, when it is
   * y = m*x + b. Other() takes entry 1 only when entry 0 is within one pixel
   * of the known point: a faithful quirk, which occasionally returns the
   * known point itself when the two crossings are very close together.
   */
  function otherIntersection(centre, radius, known, p, q) {
    let first, second;
    if (Math.abs(p.y - q.y) > 1) {
      const m = (p.x - q.x) / (p.y - q.y), b = q.x - m * q.y;
      const A = m * m + 1;
      const B = m * (b - centre.x) - centre.y;
      const Cc = centre.y * centre.y + (b - centre.x) ** 2 - radius * radius;
      const disc = B * B - A * Cc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      first = { x: m * ((-B + root) / A) + b, y: (-B + root) / A };
      second = { x: m * ((-B - root) / A) + b, y: (-B - root) / A };
    } else if (Math.abs(p.x - q.x) > 1) {
      const m = (p.y - q.y) / (p.x - q.x), b = q.y - m * q.x;
      const A = m * m + 1;
      const B = m * (b - centre.y) - centre.x;
      const Cc = centre.x * centre.x + (b - centre.y) ** 2 - radius * radius;
      const disc = B * B - A * Cc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      first = { x: (-B + root) / A, y: m * ((-B + root) / A) + b };
      second = { x: (-B - root) / A, y: m * ((-B - root) / A) + b };
    } else {
      return null;
    }
    return dist(first, known) < 1 ? second : first;
  }

  /** The position a new drawing starts from. */
  function start(options) {
    const o = options || {};
    const fallback = {
      A: { x: Math.floor((2 * WIDTH) / 5), y: Math.floor(HEIGHT / 5) },
      B: { x: Math.floor(WIDTH / 8), y: Math.floor((6 * HEIGHT) / 7) },
      C: { x: Math.floor((6 * WIDTH) / 7), y: Math.floor((8 * HEIGHT) / 9) },
    };
    const A = finite(o.A) ? { x: o.A.x, y: o.A.y } : fallback.A;
    const B = finite(o.B) ? { x: o.B.x, y: o.B.y } : fallback.B;
    const C = finite(o.C) ? { x: o.C.x, y: o.C.y } : fallback.C;
    const barycenter = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    const M = finite(o.M) ? { x: o.M.x, y: o.M.y } : barycenter;
    return {
      A, B, C, M,
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showPremise: !!o.showPremise,
      showStatement: !!o.showStatement,
    };
  }

  const empty = (s) => ({
    valid: false, A: s.A, B: s.B, C: s.C, M: s.M,
    D: null, E: null, F: null, O: null, R: 0,
    Dp: null, Ep: null, Fp: null, Mp: null,
  });

  /**
   * Everything the applet's Compute() works out. The four x/y guard tests are
   * its own (a leftover from screen-space drawing); when one fires the Java
   * canvas simply keeps its previous picture, while here the figure is hidden.
   */
  function compute(s) {
    const { A, B, C, M } = s;
    if (Math.abs(A.y - B.y) < 1 || Math.abs(B.x - C.x) < 1 ||
        Math.abs(C.x - M.x) < 1 || Math.abs(M.x - B.x) < 1) return empty(s);

    const D = intersect(A, M, B, C);
    const E = intersect(B, M, C, A);
    const F = intersect(C, M, A, B);
    if (!D || !E || !F) return empty(s);

    const O = circumcenter(D, E, F);
    if (!O) return empty(s);
    // GetCircle() averages the three distances; for a true circumcenter they agree.
    const R = (dist(O, D) + dist(O, E) + dist(O, F)) / 3;
    const Dp = otherIntersection(O, R, D, B, C);
    const Ep = otherIntersection(O, R, E, C, A);
    const Fp = otherIntersection(O, R, F, A, B);
    const Mp = Dp && Ep ? intersect(A, Dp, B, Ep) : null;
    return {
      valid: !!(Dp && Ep && Fp && Mp && finite(Mp)),
      A, B, C, M, D, E, F, O, R, Dp, Ep, Fp, Mp,
    };
  }

  /** Where a dragged handle may go. */
  function clampPoint(s, name, q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  function move(s, name, q) {
    if (!["A", "B", "C", "M"].includes(name) || !finite(q)) return s;
    return Object.assign({}, s, { [name]: clampPoint(s, name, q) });
  }

  function option(s, name, value) {
    if (!["showNames", "showPremise", "showStatement"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** Signed ratio XP/XQ along the line P--Q, with t = XP/PQ. */
  function ratio(x, p, q) {
    const u = sub(q, p), uu = sq(u);
    if (uu < 1e-12) return NaN;
    const t = dot(sub(x, p), u) / uu;
    return Math.abs(1 - t) < 1e-12 ? NaN : t / (1 - t);
  }

  /** AF/BF * BD/CD * CE/AE, directed along AB, BC and CA. */
  function ceva(f, primed) {
    if (!f.valid) return NaN;
    const D = primed ? f.Dp : f.D, E = primed ? f.Ep : f.E, F = primed ? f.Fp : f.F;
    return ratio(F, f.A, f.B) * ratio(D, f.B, f.C) * ratio(E, f.C, f.A);
  }

  /** The three power-of-a-point equations, as signed dot products. */
  function power(f) {
    if (!f.valid) return null;
    const prod = (p, x, xp, y, yp) => dot(sub(x, p), sub(xp, p)) - dot(sub(y, p), sub(yp, p));
    return {
      A: prod(f.A, f.F, f.Fp, f.E, f.Ep),
      B: prod(f.B, f.D, f.Dp, f.F, f.Fp),
      C: prod(f.C, f.E, f.Ep, f.D, f.Dp),
    };
  }

  /** How far M' is from the line CF', scaled to be about one at board sizes. */
  function concurrency(f) {
    if (!f.valid) return NaN;
    const a = sub(f.Mp, f.C), b = sub(f.Fp, f.C);
    return Math.abs(cross(a, b)) / (Math.sqrt(sq(a) * sq(b)) || 1);
  }

  /** The status line: this is a demo, so there is no win or loss to announce. */
  function describe(f, state) {
    if (!f.valid) return "These four points make the drawing degenerate. Move M, or press Reset.";
    const p = power(f), gap = concurrency(f);
    let text = "D, E, F and D', E', F' lie on the circle; AD', BE' and CF' meet at M' " +
      "(off the third line by " + gap.toExponential(1) + ").";
    text += " Ceva " + ceva(f, false).toFixed(3) + " and " + ceva(f, true).toFixed(3) + ".";
    if (p) {
      text += " Power checks " + p.A.toExponential(1) + ", " + p.B.toExponential(1) +
        ", " + p.C.toExponential(1) + ".";
    }
    if (state && state.showPremise) text += " Ring at M, where the first cevians meet.";
    if (state && state.showStatement) text += " Ring at M', where the new cevians meet.";
    return text;
  }

  return {
    WIDTH, HEIGHT, MARGIN, start, compute, clampPoint, move, option,
    intersect, circumcenter, otherIntersection, ratio, ceva, power,
    concurrency, describe, dist,
  };
})();

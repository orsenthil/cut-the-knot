"use strict";

/*
 * Napoleon Bollobas — Alexander Bogomolny's applet NapoleonBollobas, which
 * illustrates the third (complex-number) proof of Napoleon's theorem from
 * Bollobás, The Art of Mathematics: Coffee Time in Memphis, pp. 124-125.
 *
 * The page's claim: the centroids A', B', C' of the equilateral triangles
 * A''BC, AB''C and ABC'', erected all on the same side of the sides of any
 * triangle ABC, themselves form an equilateral triangle.  With j = e^(i pi/3)
 * and a = CA', b = AB', c = BC' the page also claims A'B = ja, B'C = jb,
 * C'A = jc, a + b + c = 0 and A'B' = j A'C'.
 *
 * This is the applet's arithmetic and nothing else: no document, no window,
 * no storage.  One global, NapoleonBollobasCore, with plain-data positions in
 * SVG viewBox units.  The bytecode's Compute() is followed literally:
 *   Ap = GeoSDoub.Rotate(B, C, pi/3, -1), Bp = Rotate(C, A, ...), Cp = Rotate(A, B, ...)
 *   Aq = CTKGeometryPlus.Barycenter(Ap, B, C), Bq = Barycenter(A, Bp, C),
 *   Cq = Barycenter(A, B, Cp)
 * including its guard that leaves the stored apexes untouched whenever one
 * of the original vertices comes within 2 pixels of the opposite apex.
 *
 * GeoSDoub.Rotate(p, q, angle, -1) is a counterclockwise turn by angle in
 * mathematical coordinates; SVG's y axis points down, so in board units
 * R(v) = (cos(a)*vx + sin(a)*vy, -sin(a)*vx + cos(a)*vy).
 */
const NapoleonBollobasCore = (() => {
  const VIEW = { x: 0, y: 0, width: 420, height: 300 };
  const PAD = 18;                 // room for the handles and their labels
  const ANGLE = 1.0471975511965976; // the applet's ldc2_w: pi / 3
  const GUARD = 2;                // the applet's Dist(...) < 2 early return
  const J = { re: Math.cos(ANGLE), im: Math.sin(ANGLE) };

  const point = (x, y) => ({ x, y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** GeoSDoub.Rotate(p, q, r, s) with s = -1, transcribed from the bytecode. */
  function rotate(p, q, r, s) {
    const co = Math.cos(r), si = Math.sin(r);
    return point(
      p.x + co * (q.x - p.x) - s * si * (q.y - p.y),
      p.y + s * si * (q.x - p.x) + co * (q.y - p.y),
    );
  }

  /** Multiplication by the page's j = e^(i pi/3), in board (y-down) units. */
  function timesJ(v) {
    return point(J.re * v.x + J.im * v.y, -J.im * v.x + J.re * v.y);
  }

  /** CTKGeometryPlus.Barycenter(p, q, r): the ordinary centroid of three points. */
  function barycenter(p, q, r) {
    return point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  }

  function clamp(p) {
    if (!finite(p)) return null;
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /**
   * The applet's init(): width*9/14, height/5+15; 2*width/3, height/2+15;
   * 5*width/12, 3*height/5+15.  Its canvas is replaced by our viewBox.
   */
  function initialTriangle() {
    const w = VIEW.width, h = VIEW.height, L4 = 15;
    return [
      point((w * 9) / 14, h / 5 + L4),
      point((2 * w) / 3, h / 2 + L4),
      point((5 * w) / 12, (3 * h) / 5 + L4),
    ];
  }

  /**
   * Compute() without its cache: the three apexes, their centroids, the six
   * vectors the page writes a, ja, b, jb, c, jc, and measurements of its
   * identities.  `apexOverride` is the frozen apex triple from a stale cache.
   */
  function compute(A, B, C, apexOverride) {
    if (![A, B, C].every(finite)) return null;
    const apex = apexOverride
      ? apexOverride.map((p) => point(p.x, p.y))
      : [
        rotate(B, C, ANGLE, -1), // A'' on BC
        rotate(C, A, ANGLE, -1), // B'' on CA
        rotate(A, B, ANGLE, -1), // C'' on AB
      ];
    const centers = [
      barycenter(apex[0], B, C),  // A'
      barycenter(A, apex[1], C),  // B'
      barycenter(A, B, apex[2]),  // C'
    ];
    const [Aq, Bq, Cq] = centers;
    const a = point(Aq.x - C.x, Aq.y - C.y); // CA'
    const b = point(Bq.x - A.x, Bq.y - A.y); // AB'
    const c = point(Cq.x - B.x, Cq.y - B.y); // BC'
    const ja = point(B.x - Aq.x, B.y - Aq.y); // A'B
    const jb = point(C.x - Bq.x, C.y - Bq.y); // B'C
    const jc = point(A.x - Cq.x, A.y - Cq.y); // C'A
    const sum = point(a.x + b.x + c.x, a.y + b.y + c.y);
    const sides = [dist(Aq, Bq), dist(Bq, Cq), dist(Cq, Aq)];
    const scale = Math.max(1, dist(A, B), dist(B, C), dist(C, A));
    const tol = 1e-8 * scale;
    const vecClose = (p, q) => dist(p, q) <= tol;
    const spread = (xs) => Math.max(...xs) - Math.min(...xs);
    const error = {
      sum: Math.hypot(sum.x, sum.y),
      rotateA: dist(ja, timesJ(a)),
      rotateB: dist(jb, timesJ(b)),
      rotateC: dist(jc, timesJ(c)),
      napoleonSide: spread(sides),
      napoleonTurn: dist(point(Bq.x - Aq.x, Bq.y - Aq.y),
        timesJ(point(Cq.x - Aq.x, Cq.y - Aq.y))),
      erectedSides: Math.max(
        spread([dist(apex[0], B), dist(B, C), dist(C, apex[0])]),
        spread([dist(apex[1], C), dist(C, A), dist(A, apex[1])]),
        spread([dist(apex[2], A), dist(A, B), dist(B, apex[2])]),
      ),
    };
    const claims = {
      erectedEquilateral: error.erectedSides <= tol,
      vectorSum: error.sum <= tol,
      rotatedVectors: Math.max(error.rotateA, error.rotateB, error.rotateC) <= tol,
      napoleonEquilateral: error.napoleonSide <= tol && error.napoleonTurn <= tol,
    };
    return {
      A, B, C, apex, centers,
      vectors: { a, b, c, ja, jb, jc, sum },
      sides, error, claims, tol,
      signedArea: ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2,
    };
  }

  /** The applet's early return: any stored apex within 2 px of its vertex. */
  function frozenBy(A, B, C, cache) {
    if (!cache || !cache.apex || cache.apex.length !== 3) return false;
    return dist(A, cache.apex[0]) < GUARD
      || dist(B, cache.apex[1]) < GUARD
      || dist(C, cache.apex[2]) < GUARD;
  }

  /** What paint() would show, using the applet's cached apexes when frozen. */
  function geometry(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const frozen = frozenBy(state.A, state.B, state.C, state.cache);
    const g = compute(state.A, state.B, state.C, frozen ? state.cache.apex : null);
    return Object.assign({}, g, { frozen });
  }

  /** paint()'s side effect on the cached apexes, made explicit and pure. */
  function refresh(state) {
    if (!state) return state;
    const g = geometry(state);
    if (!g || g.frozen) return state;
    return Object.assign({}, state, {
      cache: { apex: g.apex.map((p) => point(p.x, p.y)) },
    });
  }

  /** The Java panel has two unchecked checkboxes; nothing can be won here. */
  function start(options) {
    const o = options || {};
    const [A, B, C] = initialTriangle();
    return {
      A, B, C,
      options: { names: !!o.names, emphasis: !!o.emphasis },
      explored: false,
      cache: null,
    };
  }

  function move(state, name, p) {
    if (!state || !["A", "B", "C"].includes(name)) return state;
    const q = clamp(p);
    if (!q) return state;
    return Object.assign({}, state, { [name]: q, explored: true });
  }

  function setOption(state, name, value) {
    if (!state || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!value }),
      explored: true,
    });
  }

  function reset(state) {
    const names = state ? state.options.names : false;
    const emphasis = state ? state.options.emphasis : false;
    const explored = state ? state.explored : false;
    return refresh(Object.assign(start({ names, emphasis }), { explored }));
  }

  /** The illustration has no win, loss or end. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move A, B or C.";
    if (g.frozen) return "Diagram held still while a corner sits on an apex.";
    if (state.options.emphasis) {
      return "The three sides of A'B'C' form an equilateral triangle.";
    }
    return "The six arrows close up in pairs: Napoleon's triangle stays equilateral.";
  }

  return {
    VIEW, PAD, ANGLE, GUARD,
    point, rotate, timesJ, barycenter, clamp, initialTriangle,
    compute, frozenBy, geometry, refresh,
    start, move, setOption, reset, result, describe,
  };
})();

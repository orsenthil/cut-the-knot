"use strict";

/*
 * Napoleon Properties — Alexander Bogomolny's applet NapoleonProperties, from
 * the page "Some Properties of Napoleon's Configuration".
 *
 * The page's headline claim is the First Property: the centre of Napoleon's
 * equilateral triangle A'B'C' is the very same point as the centre of the
 * original triangle ABC.  The applet also draws the supporting configuration:
 * Fermat's point where AA'', BB'' and CC'' meet, the three circumcircles, the
 * medians of both triangles and the midpoints used to construct the equilateral
 * triangles.  Every point below is a literal transcription of the applet's
 * Compute() and GetCircle() bytecode: Rotate(B,C,pi/3,-1), Barycenter, Midpoint
 * and Intersect with its |det| < 1 guard.
 *
 * The live cut-the-knot page now shows only still pictures of these properties,
 * not the Java applet; the geometry here comes from classes.zip.  It is a
 * picture, not a game, so there is no win, loss or finishing move.  No document,
 * no window: one global, NapoleonPropertiesCore, with plain data positions in
 * SVG viewBox units.  The page only draws and takes input.
 */

const NapoleonPropertiesCore = (() => {
  const VIEW = { x: 0, y: 0, width: 420, height: 300 };
  const PAD = 16;
  const TURN = 1.0471975511965976; // the applet's pi/3 constant
  const DIRECTION = -1; // the applet always calls Rotate(P, Q, pi/3, -1)

  const point = (x, y) => ({ x, y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const barycenter = (p, q, r) =>
    point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  const cross = (p, q, r) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  function clamp(p) {
    if (!finite(p)) return null;
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /* -------------------------- the applet's arithmetic, from the bytecode */

  /** GeoSDoub.Rotate(centre, q, angle, sign): turn q about centre. */
  function rotate(centre, q, angle, sign) {
    const co = Math.cos(angle), si = Math.sin(angle);
    return point(
      centre.x + co * (q.x - centre.x) - sign * si * (q.y - centre.y),
      centre.y + sign * si * (q.x - centre.x) + co * (q.y - centre.y),
    );
  }

  /** The call made in Compute(): Rotate(B,C,pi/3,-1) and its two siblings. */
  function appletRotate(centre, q, sign) {
    return rotate(centre, q, TURN, sign === undefined ? DIRECTION : sign);
  }

  /**
   * GeoSDoub.Intersect of lines (a,b) and (c,d).  The applet returns NaN
   * coordinates when |det| < 1; here that case is null, which the page skips.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
    const q = point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
    return finite(q) ? q : null;
  }

  /** A tolerance-free intersection, only for measuring the claims. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const den = rx * sy - ry * sx;
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    const q = point(a.x + rx * t, a.y + ry * t);
    return finite(q) ? q : null;
  }

  /** GeoSDoub.FindCircumcenter, written out from the determinant formula. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const aa = a.x * a.x + a.y * a.y;
    const bb = b.x * b.x + b.y * b.y;
    const cc = c.x * c.x + c.y * c.y;
    const q = point(
      (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d,
      (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d,
    );
    return finite(q) ? q : null;
  }

  /**
   * Compute() with the applet's fixed -pi/3 turn.  A caller may pass sign=+1
   * for the inner equilateral triangles the page also describes; the page
   * never offers that as an option, so the UI always uses the default.
   */
  function compute(a, b, c, sign) {
    if (![a, b, c].every(finite)) return null;
    const dir = sign === undefined ? DIRECTION : sign;

    const Ap = appletRotate(b, c, dir); // tip of the equilateral triangle on BC
    const Bp = appletRotate(c, a, dir); // on CA
    const Cp = appletRotate(a, b, dir); // on AB

    /* Aq, Bq, Cq are the centres of Napoleon's triangle (also circumcentres
     * of the equilateral triangles, and centres of the three circles). */
    const Aq = barycenter(Ap, b, c);
    const Bq = barycenter(a, Bp, c);
    const Cq = barycenter(a, b, Cp);

    const Am = midpoint(b, c), Bm = midpoint(c, a), Cm = midpoint(a, b);
    const Na = midpoint(Bq, Cq), Nb = midpoint(Cq, Aq), Nc = midpoint(Aq, Bq);
    const G = barycenter(a, b, c);

    /* The applet averages the three Intersect results instead of solving a
     * concurrent system: that average is its Fermat point. */
    const iab = intersect(a, Ap, b, Bp);
    const ibc = intersect(b, Bp, c, Cp);
    const ica = intersect(c, Cp, a, Ap);
    const F = iab && ibc && ica ? barycenter(iab, ibc, ica) : null;

    /* GetCircle(): circumcentre, then the average of its three distances. */
    const rawCircles = [
      circumcenter(Ap, b, c),
      circumcenter(a, Bp, c),
      circumcenter(a, b, Cp),
    ];
    const circles = [
      [Ap, b, c], [a, Bp, c], [a, b, Cp],
    ].map((tri, i) => {
      const centre = rawCircles[i];
      if (!centre) return null;
      const radius = (dist(centre, tri[0]) + dist(centre, tri[1]) + dist(centre, tri[2])) / 3;
      return { centre, radius, setColor: "blue" };
    });

    /* Measurements used by the logic test and by the spoken status line. */
    const napG = barycenter(Aq, Bq, Cq);
    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, a));
    const tol = 1e-6 * scale;
    const centroidError = dist(G, napG);
    const sides = [dist(Aq, Bq), dist(Bq, Cq), dist(Cq, Aq)];
    const equilateralError = Math.max(...sides) - Math.min(...sides);

    const precise = [
      lineIntersection(a, Ap, b, Bp),
      lineIntersection(b, Bp, c, Cp),
      lineIntersection(c, Cp, a, Ap),
    ];
    let concurrencyError = Infinity;
    if (precise.every(finite)) {
      concurrencyError = Math.max(dist(precise[0], precise[1]),
        dist(precise[1], precise[2]), dist(precise[0], precise[2]));
    }

    let bisectorError = Infinity;
    if (F && finite(F)) {
      const pairs = [[a, Bq, Cq], [b, Cq, Aq], [c, Aq, Bq]];
      bisectorError = Math.max(...pairs.map(([v, p, q]) => {
        const m = midpoint(F, v);
        const span = dist(p, q);
        if (!span) return Infinity;
        return Math.max(
          Math.abs((F.x - v.x) * (q.x - p.x) + (F.y - v.y) * (q.y - p.y)) / span,
          Math.abs((m.x - p.x) * (q.y - p.y) - (m.y - p.y) * (q.x - p.x)) / span,
        );
      }));
    }

    let circleError = Infinity;
    if (F && circles.every(Boolean)) {
      circleError = Math.max(...circles.map((cir) => Math.abs(dist(F, cir.centre) - cir.radius)));
    }

    /* The medians really do meet at G (the applet draws Cq to Nb by a slip;
     * the mathematical median to the side AqBq ends at Nc).  Measuring the
     * distance from G to each line also handles the symmetric case where two
     * medians are the same line, so the pairwise intersections coincide. */
    const distanceToLine = (p, u, v) => {
      const len = dist(u, v);
      return len ? Math.abs(cross(u, v, p)) / len : dist(p, u);
    };
    const medianError = Math.max(
      distanceToLine(G, a, Am), distanceToLine(G, b, Bm), distanceToLine(G, c, Cm),
      distanceToLine(G, Aq, Na), distanceToLine(G, Bq, Nb), distanceToLine(G, Cq, Nc),
    );

    const KA = barycenter(a, Bp, Cp);
    const KB = barycenter(Ap, b, Cp);
    const KC = barycenter(Ap, Bp, c);
    const hexagon = [Aq, KC, Bq, KA, Cq, KB];
    const hexRadii = hexagon.map((p) => dist(p, G));
    const hexSides = hexagon.map((p, i) => dist(p, hexagon[(i + 1) % 6]));
    const hexagonError = Math.max(
      Math.max(...hexRadii) - Math.min(...hexRadii),
      Math.max(...hexSides) - Math.min(...hexSides),
    );

    const D = midpoint(Ap, Bp), E = midpoint(Ap, Cp);
    const deSides = [dist(a, D), dist(D, E), dist(E, a)];
    const extraError = Math.max(...deSides) - Math.min(...deSides);

    /* With y growing down, this fixed turn builds outward equilateral
     * triangles while cross(A,B,C) and the turn have opposite signs. */
    const outer = cross(a, b, c) * dir < 0;

    return {
      A: a, B: b, C: c,
      Ap, Bp, Cp, Aq, Bq, Cq,
      Am, Bm, Cm, Na, Nb, Nc, KA, KB, KC, D, E, G, F,
      circles, hexagon, precise,
      outer,
      valid: !!F,
      sides, scale, tol,
      measures: {
        centroidError, equilateralError, concurrencyError,
        bisectorError, circleError, medianError, hexagonError, extraError,
      },
    };
  }

  /* -------------------------------------------------- state and input */

  /** The applet's own starting triangle: w*9/14, h/5+15, and so on. */
  function initialTriangle() {
    const w = VIEW.width, h = VIEW.height, off = 15;
    return [
      point((w * 9) / 14, h / 5 + off),
      point((w * 2) / 3, h / 2 + off),
      point((w * 5) / 12, (h * 3) / 5 + off),
    ];
  }

  /** The four "Show" checkboxes of the applet's panel all start unchecked. */
  function start(options) {
    const o = options || {};
    const [A, B, C] = initialTriangle();
    return {
      A, B, C,
      options: {
        names: o.names === undefined ? false : !!o.names,
        construction: o.construction === undefined ? false : !!o.construction,
        medians: o.medians === undefined ? false : !!o.medians,
        fermat: o.fermat === undefined ? false : !!o.fermat,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start();
    s.explored = !!state && !!state.explored;
    return s;
  }

  function move(state, name, p) {
    const q = clamp(p);
    if (!state || !["A", "B", "C"].includes(name) || !q) return state;
    return Object.assign({}, state, { [name]: q, explored: true });
  }

  function setOption(state, name, value) {
    if (!state || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!value }),
      explored: true,
    });
  }

  function geometry(state) {
    return state ? compute(state.A, state.B, state.C) : null;
  }

  /* An illustration: no win, no loss and no finishing move. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move A, B or C to make a triangle.";
    if (!g.valid) {
      return "The three lines do not cross here. Move a corner to make a new triangle.";
    }
    const which = g.outer ? "outer" : "inner";
    const m = g.measures;
    const same = m.centroidError <= g.tol;
    const lines = m.concurrencyError <= g.tol;
    const side = m.bisectorError <= g.tol;
    const rings = m.circleError <= g.tol;
    const bits = [
      same
        ? `The ${which} Napoleon triangle has the same centre as ABC (off by ${m.centroidError.toFixed(2)}).`
        : `The two centres are ${m.centroidError.toFixed(2)} apart.`,
      lines ? "The three lines meet at one point." : "The three lines nearly meet.",
      side ? "Its sides cut the lines to that point in half at right angles." : "The perpendicular bisectors are close.",
    ];
    if (rings) bits.push("The three circles pass through that point too.");
    return bits.join(" ");
  }

  return {
    VIEW, PAD, TURN, DIRECTION, point, finite, dist, midpoint, barycenter,
    cross, clamp, rotate, appletRotate, intersect, lineIntersection,
    circumcenter, compute, initialTriangle, start, reset, move, setOption,
    geometry, result, describe,
  };
})();

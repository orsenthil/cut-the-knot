"use strict";

/*
 * Napoleon's Relatives — Alexander Bogomolny's applet NapoleonRelative, whose
 * page "Napoleon's Relatives" still embeds the Java applet. It is not the
 * classical Napoleon theorem: there the centres Ac, Bc, Cc of equilateral
 * triangles on the sides of ABC form an equilateral triangle. Here the apexes
 * Ap, Bp, Cp of those outer triangles are joined; the midpoints of their sides
 * are Am = (Bp+Cp)/2, Bm = (Cp+Ap)/2, Cm = (Ap+Bp)/2. The three triangles
 * ABmCm, AmBCm, AmBmC are equilateral, and the centres A*, B*, C* of *those*
 * triangles form the small red triangle A*B*C*, which is equilateral too.
 *
 * Every construction step is transcribed from NapoleonRelativeCanvas.Compute:
 * GeoSDoub.Rotate(p, q, pi/3, -1) and CTKGeometryPlus.Barycenter/Midpoint.
 * The applet computes Ac, Bc, Cc but never draws them — that is a leftover
 * from the Napoleon-sibling code; they are kept here only to check the intro.
 * The panel's CheckboxGroup selects one of the three relative triangles to
 * highlight (ABmCm at the start) and a separate "names" checkbox shows names.
 * It is an illustration: no win, no loss and no finishing move.
 *
 * No document, no window, no storage: one global, NapoleonRelativeCore, with
 * plain-data positions in the Java canvas's 640 by 460 viewBox units.
 */

const NapoleonRelativeCore = (() => {
  const VIEW = { width: 640, height: 460 };
  const PAD = 12;
  const WHICH_NAMES = ["ABmCm", "AmBCm", "AmBmC"];
  const RELATIVE_KEYS = ["ABmCm", "AmBCm", "AmBmC"];

  const point = (x, y) => ({ x, y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q, r) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  /** Twice the ordinary area, signed by the winding of the three points. */
  const signedDoubleArea = (p, q, r) => cross(p, q, r);
  const area = (p, q, r) => Math.abs(cross(p, q, r)) / 2;

  /** GeoSDoub.Rotate(centre, moving, angle, orientation), from its bytecode. */
  function rotate(centre, moving, radians, orientation) {
    const co = Math.cos(radians), si = Math.sin(radians);
    const s = orientation === undefined || orientation < 0 ? -1 : 1;
    return point(
      centre.x + co * (moving.x - centre.x) - s * si * (moving.y - centre.y),
      centre.y + s * si * (moving.x - centre.x) + co * (moving.y - centre.y),
    );
  }

  /** CTKGeometryPlus.Midpoint(p, q) and Barycenter(p, q, r). */
  function midpoint(p, q) {
    return point((p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  function barycenter(p, q, r) {
    return point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  }

  function clamp(p) {
    return point(
      Math.max(PAD, Math.min(VIEW.width - PAD, p.x)),
      Math.max(PAD, Math.min(VIEW.height - PAD, p.y)),
    );
  }

  /** The canvas's init(): integer division of width and height, then +15 in y. */
  function initialTriangle() {
    const w = VIEW.width, h = VIEW.height;
    return [
      point(Math.trunc((w * 10) / 14), Math.trunc(h / 5) + 15),
      point(Math.trunc((w * 2) / 3), Math.trunc(h / 2) + 15),
      point(Math.trunc((w * 5) / 12), Math.trunc((h * 3) / 5) + 15),
    ];
  }

  function normalize(name, raw) {
    if (name === "names") return !!raw;
    if (name !== "which") return raw;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(2, Math.round(n)));
  }

  function start(options) {
    const o = options || {};
    const [A, B, C] = initialTriangle();
    return {
      A, B, C,
      options: {
        which: normalize("which", o.which === undefined ? 0 : o.which),
        names: normalize("names", o.names === undefined ? false : o.names),
      },
      explored: false,
    };
  }

  /** Reset restores the applet's starting triangle and first radio choice. */
  function reset(state) {
    const s = start({ names: state ? state.options.names : undefined });
    if (state) s.explored = !!state.explored;
    return s;
  }

  function move(state, name, p) {
    if (!state || !["A", "B", "C"].includes(name) || !finite(p)) return state;
    return Object.assign({}, state, { [name]: clamp(p), explored: true });
  }

  function setOption(state, name, value) {
    if (!state || !state.options || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: normalize(name, value) }),
      explored: true,
    });
  }

  const sideLengths = (tri) => [dist(tri[0], tri[1]), dist(tri[1], tri[2]), dist(tri[2], tri[0])];
  const spread = (xs) => Math.max(...xs) - Math.min(...xs);

  /**
   * NapoleonRelativeCanvas.Compute(), line for line. `orientation` is the
   * applet's final argument to Rotate: -1 as compiled, +1 for the reversed
   * orientation described at the end of the page.
   */
  function compute(a, b, c, orientation) {
    if (![a, b, c].every(finite)) return null;
    const s = orientation === undefined || orientation < 0 ? -1 : 1;
    const t = 1.0471975511965976; // the applet's exact double for 60 degrees

    const Ap = rotate(b, c, t, s);
    const Bp = rotate(c, a, t, s);
    const Cp = rotate(a, b, t, s);
    const Ac = barycenter(Ap, b, c);
    const Bc = barycenter(a, Bp, c);
    const Cc = barycenter(a, b, Cp);
    const Am = midpoint(Bp, Cp);
    const Bm = midpoint(Cp, Ap);
    const Cm = midpoint(Ap, Bp);
    const Aq = barycenter(a, Bm, Cm);
    const Bq = barycenter(Am, b, Cm);
    const Cq = barycenter(Am, Bm, c);

    const relatives = [[a, Bm, Cm], [Am, b, Cm], [Am, Bm, c]];
    const star = [Aq, Bq, Cq];
    const napoleon = [Ac, Bc, Cc];
    const apexes = [Ap, Bp, Cp];
    const middles = [Am, Bm, Cm];
    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, a));
    const tol = 1e-7 * scale;
    const relativeSides = relatives.map(sideLengths);
    const starSides = sideLengths(star);
    const napoleonSides = sideLengths(napoleon);

    return {
      A: a, B: b, C: c, Ap, Bp, Cp, Ac, Bc, Cc, Am, Bm, Cm, Aq, Bq, Cq,
      apexes, middles, relatives, star, napoleon,
      whichTriangles: RELATIVE_KEYS,
      /* The six spokes GeoSDoub.DrawLine draws in Draw(). */
      spokes: [[Ap, b], [Ap, c], [Bp, c], [Bp, a], [Cp, a], [Cp, b]],
      /* Three dashed medians inside the highlighted relative triangle. */
      medians: (which) => {
        const [p, q, r] = relatives[Math.max(0, Math.min(2, Math.round(which)))];
        return [[midpoint(p, q), r], [midpoint(q, r), p], [midpoint(r, p), q]];
      },
      relativeSides, starSides, napoleonSides,
      baseArea: area(a, b, c),
      starArea: area(Aq, Bq, Cq),
      starSignedDoubleArea: signedDoubleArea(Aq, Bq, Cq),
      baseSignedDoubleArea: signedDoubleArea(a, b, c),
      measures: { tol, scale, areaTol: 1e-7 * scale * scale },
      claims: {
        relativesEquilateral: relativeSides.every((ss) => spread(ss) <= tol),
        starEquilateral: spread(starSides) <= tol,
        /* The intro's classical theorem: the applet computes but never draws it. */
        napoleonEquilateral: spread(napoleonSides) <= tol,
        /* The page notes ABmCm and ABC have the same orientation; true when
         * the outer triangles are drawn outwardly for ABC's winding. */
        sameOrientationAsABC: cross(a, Bm, Cm) * cross(a, b, c) > 0,
      },
    };
  }

  /** The picture the page's checkbox group is showing (the applet rotates -1). */
  function geometry(state) {
    if (!state) return null;
    return compute(state.A, state.B, state.C, -1);
  }

  /** The two A*B*C* triangles the page's last sentence compares. */
  function areaPair(a, b, c) {
    const one = compute(a, b, c, -1), two = compute(a, b, c, 1);
    if (!one || !two) return null;
    return {
      signedSum: (one.starSignedDoubleArea + two.starSignedDoubleArea) / 2,
      baseSigned: signedDoubleArea(a, b, c) / 2,
      ordinarySum: one.starArea + two.starArea,
      ordinaryBase: area(a, b, c),
      differentStars: dist(one.Aq, two.Aq) > 1e-7 * Math.max(1, dist(a, b)),
    };
  }

  /** The status line: say which triangle is highlighted and what still holds. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Drag A, B or C to make a triangle.";
    const name = WHICH_NAMES[state.options.which];
    const good = g.claims.relativesEquilateral && g.claims.starEquilateral;
    return good
      ? `${name} is highlighted; all three midpoint triangles and A*B*C* are equilateral.`
      : `${name} is highlighted; drag the corners to make the equilateral triangles exact.`;
  }

  /* An illustration, not a game: no win, no loss and no finishing move. */
  function result(state) {
    return null;
  }

  return {
    VIEW, PAD, WHICH_NAMES, RELATIVE_KEYS,
    point, finite, dist, cross, signedDoubleArea, area, clamp,
    rotate, midpoint, barycenter, sideLengths, spread,
    initialTriangle, normalize, start, reset, move, setOption,
    compute, geometry, areaPair, describe, result,
  };
})();

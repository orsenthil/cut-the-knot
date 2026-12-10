"use strict";

/*
 * Varignon — joining the midpoints of a quadrilateral's sides.
 *
 * Drag the corners A, B, C, D of a quadrilateral.  E, F, G, H are the
 * midpoints of AB, BC, CD, DA, and the figure EFGH is always a
 * parallelogram: EF joins the midpoints of sides AB and BC of triangle
 * ABC, so it is parallel to the diagonal AC and half as long, and GH does
 * the same in triangle ADC.  Likewise FG and EH are parallel to BD and
 * half as long.  Two consequences follow for any four corners:
 *
 *   perimeter(EFGH) = AC/2 + BD/2 + AC/2 + BD/2 = AC + BD,
 *   signed area(EFGH) = (1/2) signed area(ABCD)
 *     (a shoelace identity: cross(c-a, d-b) is the doubled signed area).
 *
 * For a convex or concave (simple) quadrilateral the signed areas are,
 * up to sign, the ordinary areas, so the area of EFGH is exactly half the
 * area of ABCD.  For a crossed (bow-tie) quadrilateral the signed
 * identity still holds, but the two lobe areas add up to more than the
 * absolute signed area, so "half the area" needs that signed reading.
 * The two bimedians EG and FH (the diagonals of EFGH) also bisect each
 * other at the mean of the four corners.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, VarignonCore, so the page loads it with
 * a plain <script> and porting/check-varignon.mjs loads it in Node.
 * Positions are plain data in the SVG viewBox units.
 */
const VarignonCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 14;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  /* MidPoint in the applet: component-wise (p + q) / 2.0, no tricks. */
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** Keep a corner inside the board, with room for its label and handle. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Signed shoelace area of a polygon given as a list of points. */
  function signedAreaOf(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      s += p.x * q.y - q.x * p.y;
    }
    return s / 2;
  }

  /** Polygon perimeter as a sum of side lengths. */
  function perimeterOf(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      s += dist(pts[i], pts[(i + 1) % pts.length]);
    }
    return s;
  }

  function orient(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /** Do open segments p-r and q-s cross at an interior point of both? */
  function properCross(p, r, q, s) {
    const d1 = orient(q, s, p);
    const d2 = orient(q, s, r);
    const d3 = orient(p, r, q);
    const d4 = orient(p, r, s);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))
      && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  /**
   * "convex", "concave", "crossed" or "degenerate" for corners A, B, C, D
   * taken in that order.  Degenerate means a repeated corner, a missing
   * point, or a zero-length diagonal or quadrilateral area.
   */
  function classify(a, b, c, d) {
    const cs = [a, b, c, d];
    if (!cs.every(finitePoint)) return "degenerate";
    for (let i = 0; i < 4; i++) {
      if (dist(cs[i], cs[(i + 1) % 4]) < 1e-12) return "degenerate";
    }
    if (dist(a, c) < 1e-12 || dist(b, d) < 1e-12) return "degenerate";
    if (properCross(a, b, c, d) || properCross(b, c, d, a)) return "crossed";
    if (Math.abs(signedAreaOf(cs)) < 1e-12) return "degenerate";
    const turns = [
      orient(a, b, c), orient(b, c, d), orient(c, d, a), orient(d, a, b),
    ];
    const pos = turns.every((t) => t > 1e-12);
    const neg = turns.every((t) => t < -1e-12);
    if (pos || neg) return "convex";
    if (turns.some((t) => Math.abs(t) <= 1e-12)) return "degenerate";
    return "concave";
  }

  /*
   * Start corners: on the 400x300 board, centre (200, 150), radius
   * min(400, 300) / 3 = 100, at the angles 0, 1, 2.5 and 5.0 radians for
   * A, B, C, D respectively — the applet's starting positions on its
   * canvas.  The "Show Diagonals" box starts unchecked.
   */
  function start(options) {
    const o = options || {};
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const r = Math.min(VIEW.width, VIEW.height) / 3;
    const at = (ang) => point(cx + r * Math.cos(ang), cy + r * Math.sin(ang));
    return {
      A: at(0), B: at(1), C: at(2.5), D: at(5.0),
      options: {
        showDiagonals: o.showDiagonals === undefined ? false : !!o.showDiagonals,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  function move(state, name, p) {
    if (!Object.prototype.hasOwnProperty.call(state, name) || !finitePoint(p)) return state;
    return Object.assign({}, state, { [name]: clamp(point(p.x, p.y)), explored: true });
  }

  function setOption(state, name, on) {
    if (!state.options || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /**
   * Everything drawn from the four corners: the side midpoints
   * E (AB), F (BC), G (CD), H (DA), the two bimedians EG and FH with their
   * common midpoint O, the diagonals AC and BD, plus the measures behind
   * the claims.  Returns null only for a missing or non-finite corner;
   * repeated or collinear corners still give the (degenerate) algebra.
   */
  function compute(a, b, c, d) {
    const cs = [a, b, c, d];
    if (!cs.every(finitePoint)) return null;

    const E = midpoint(a, b);
    const F = midpoint(b, c);
    const G = midpoint(c, d);
    const H = midpoint(d, a);
    const O = point((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);

    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a),
      dist(a, c), dist(b, d));
    const tol = 1e-9 * scale;

    const ef = sub(F, E); // (c - a) / 2
    const fg = sub(G, F); // (d - b) / 2
    const gh = sub(H, G); // == ef, opposite direction around EFGH
    const he = sub(E, H); // == fg

    const quadSigned = signedAreaOf(cs);
    const varSigned = signedAreaOf([E, F, G, H]);
    const quadPerimeterDiagonalSum = dist(a, c) + dist(b, d);
    const varPerimeter = perimeterOf([E, F, G, H]);

    const measures = {
      /* Opposite sides of EFGH as vectors: EF == HG and FG == EH. */
      parallelogramError: Math.max(dist(ef, sub(G, H)), dist(fg, sub(H, E))),
      /* Each side is parallel to a diagonal: cross products vanish. */
      sideDiagonalCrossError: Math.max(
        Math.abs(cross(ef, sub(c, a))) / scale,
        Math.abs(cross(fg, sub(d, b))) / scale,
        Math.abs(cross(gh, sub(c, a))) / scale,
        Math.abs(cross(he, sub(d, b))) / scale,
      ),
      /* Side lengths against half the diagonal they run parallel to. */
      sideLengthError: Math.max(
        Math.abs(dist(E, F) - dist(a, c) / 2),
        Math.abs(dist(F, G) - dist(b, d) / 2),
        Math.abs(dist(G, H) - dist(a, c) / 2),
        Math.abs(dist(H, E) - dist(b, d) / 2),
      ),
      perimeterError: Math.abs(varPerimeter - quadPerimeterDiagonalSum),
      signedAreaError: Math.abs(varSigned - quadSigned / 2),
      /* The bimedians EG and FH share the midpoint O = corner mean. */
      bimedianError: Math.max(
        dist(midpoint(E, G), O), dist(midpoint(F, H), O),
      ),
      tol: tol,
    };

    const kind = classify(a, b, c, d);
    const claims = {
      parallelogram: measures.parallelogramError <= tol,
      sidesParallelToDiagonals: measures.sideDiagonalCrossError <= tol,
      sidesHalfTheDiagonals: measures.sideLengthError <= tol,
      perimeterEqualsDiagonalSum: measures.perimeterError <= tol,
      signedAreaHalf: measures.signedAreaError <= tol * scale,
      bimediansBisectEachOther: measures.bimedianError <= tol,
      /* Ordinary (unsigned) areas: only meaningful for a simple figure. */
      areaHalf: kind === "convex" || kind === "concave"
        ? Math.abs(Math.abs(varSigned) - Math.abs(quadSigned) / 2) <= tol * scale
        : null,
    };

    return {
      A: a, B: b, C: c, D: d,
      E: E, F: F, G: G, H: H, O: O,
      kind: kind,
      quadSignedArea: quadSigned,
      varignonSignedArea: varSigned,
      quadArea: Math.abs(quadSigned),
      varignonArea: Math.abs(varSigned),
      quadPerimeter: perimeterOf(cs),
      varignonPerimeter: varPerimeter,
      diagonalSum: quadPerimeterDiagonalSum,
      varignonDiagonalSum: dist(E, G) + dist(F, H),
      measures: measures,
      claims: claims,
      tol: tol,
    };
  }

  function geometry(state) {
    return compute(state.A, state.B, state.C, state.D);
  }

  /* An illustration has no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move a corner so the four points make a quadrilateral.";
    let text = "Joining the side midpoints always makes a parallelogram. "
      + "Its perimeter equals the two diagonals of ABCD added together, and its area is half of ABCD’s.";
    if (g.kind === "crossed") {
      text = "This middle figure is crossed, so signed areas are the ones that halve; "
        + "the parallelogram and its perimeter still hold.";
    } else if (g.kind === "degenerate") {
      text = "The four corners are squashed flat or on top of each other; "
        + "the midpoint figure still keeps its perimeter rule.";
    }
    if (state.options && state.options.showDiagonals) {
      text += " The diagonals AC and BD are the directions its sides run parallel to.";
    }
    return text;
  }

  return {
    VIEW: VIEW, PAD: PAD,
    point: point, add: add, sub: sub, mul: mul, cross: cross,
    dist: dist, midpoint: midpoint, clamp: clamp,
    signedAreaOf: signedAreaOf, perimeterOf: perimeterOf, classify: classify,
    start: start, reset: reset, move: move, setOption: setOption,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();

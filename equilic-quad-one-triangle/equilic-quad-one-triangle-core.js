"use strict";

/*
 * Equilic Quadrilateral I: One Triangle. Alexander Bogomolny's applet
 * EuilicQuad1Tri (the spelling is the applet's own).
 *
 * A and B are fixed on a circle with the arc from A to B above them equal to
 * two thirds of it. S slides round the circle. D is on the line from A to S
 * and C on the line from B to S, both the same signed distance from A and B,
 * so AD = BC. While S is on the long arc the two sides lean at 60 degrees to
 * each other: ABCD is "equilic". The equilateral triangle CDQ is built on CD.
 *
 * The key idea: a 60-degree turn that carries D onto C also carries the ray
 * DA onto the ray CB, so it carries A onto B. Its centre is Q, so ABQ is
 * equilateral too, and Q never moves.
 *
 * This file is geometry and state only: no document, no window, no storage.
 * It defines one global, EquilicQuadOneTriangleCore. Points are plain data in
 * the SVG's 400 by 300 viewBox, and every function returns a new state.
 */

const EquilicQuadOneTriangleCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 12;                                  // keeps a dragged pointer on the board
  /* init(): centre (w/2, 11h/20), radius min(w,h)/2.7. */
  const CIRCLE = { c: { x: 200, y: 165 }, r: 300 / 2.7 };
  const A_ANGLE = 2.6179938779914944;              // 150 degrees
  const B_ANGLE = 0.5235987755982988;              // 30 degrees
  const S_ANGLE = 5.711986642890533;               // 20 pi / 11
  const SIXTY = 1.0471975511965976;
  const HANDLES = ["S", "C", "D"];
  const OPTIONS = ["names", "construction", "hint"];

  const point = (x, y) => ({ x, y });
  const dist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (p) => point(
    Math.max(PAD, Math.min(VIEW.width - PAD, p.x)),
    Math.max(PAD, Math.min(VIEW.height - PAD, p.y)),
  );

  /** FromCircle(circle, angle). */
  function fromCircle(angle) {
    return point(CIRCLE.c.x + CIRCLE.r * Math.cos(angle),
      CIRCLE.c.y + CIRCLE.r * Math.sin(angle));
  }

  /** LocatePoint(length, p, q): walk `length` from p towards q (negative: away). */
  function locate(length, p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const k = length / Math.sqrt(dx * dx + dy * dy);
    return point(p.x + k * dx, p.y + k * dy);
  }

  /** GeoSDoub.Rotate(centre, p, angle, orientation). */
  function rotate(centre, p, angle, orientation) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return point(centre.x + cs * dx - orientation * sn * dy,
      centre.y + orientation * sn * dx + cs * dy);
  }

  /** GeoSDoub.NearestPoint(p, a, b), with its 0.1 squared-distance guard. */
  function nearestOnLine(p, a, b) {
    if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return point(p.x, p.y);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return point(a.x + t * dx, a.y + t * dy);
  }

  /** InsideTest.IsInside(a, b, c): the angle at a between b and c is 90 or more. */
  function inside(a, b, c) {
    return (a.x - b.x) * (a.x - c.x) + (a.y - b.y) * (a.y - c.y) <= 0;
  }

  /** CTKMoveableDoub on a circle: the pointer is pushed out along the radius. */
  function onCircle(p) {
    const n = dist(p, CIRCLE.c);
    if (!(n > 0)) return null;
    return point((p.x - CIRCLE.c.x) * CIRCLE.r / n + CIRCLE.c.x,
      (p.y - CIRCLE.c.y) * CIRCLE.r / n + CIRCLE.c.y);
  }

  const A = fromCircle(A_ANGLE);
  const B = fromCircle(B_ANGLE);

  function build(S, length, options, explored) {
    return {
      S, length,
      C: locate(length, B, S),
      D: locate(length, A, S),
      options: Object.assign({}, options),
      explored,
    };
  }

  /** The applet's init(). Names start ticked, as in the page's `Show=1` copy. */
  function start(options) {
    const o = options || {};
    const S = fromCircle(S_ANGLE);
    return build(S, Math.min(dist(A, S), dist(B, S)) / 2, {
      names: o.names === undefined ? true : !!o.names,
      construction: !!o.construction,
      hint: !!o.hint,
    }, false);
  }

  /** Back to the starting picture; the three boxes stay as they are. */
  function reset(state) {
    return Object.assign(start(state.options), { explored: state.explored });
  }

  /**
   * Drag S, C or D to p. S is held on the circle. C slides on the line BS and D
   * on the line AS, and dragging either sets the shared signed length, as
   * UpgradeDistance() does. S is refused within a unit of A or B, where one of
   * the two lines would no longer exist.
   */
  function move(state, name, p) {
    if (!HANDLES.includes(name) || !finite(p)) return state;
    if (name === "S") {
      const S = onCircle(p);
      if (!S || dist(S, A) < 1 || dist(S, B) < 1) return state;
      return build(S, state.length, state.options, true);
    }
    const from = name === "C" ? B : A;
    const q = nearestOnLine(p, from, state.S);
    const signed = (inside(from, q, state.S) ? -1 : 1) * dist(from, q);
    return build(state.S, signed, state.options, true);
  }

  function setOption(state, name, on) {
    if (!OPTIONS.includes(name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /** Everything one repaint needs, measured. */
  function view(state) {
    const { S, C, D, length } = state;
    /* Compute(): Q = Rotate(D, C, 60 degrees, -1). */
    const Q = rotate(D, C, SIXTY, -1);
    const ab = dist(A, B), aq = dist(A, Q), bq = dist(B, Q);
    const equilateral = Math.abs(aq - ab) < 1e-6 && Math.abs(bq - ab) < 1e-6;
    return {
      A, B, S, C, D, Q, length, circle: CIRCLE,
      ab, aq, bq, equilateral,
      /* Screen y grows downwards: the long arc is the one above AB. */
      longArc: S.y < A.y,
      /* The drawing's own three boxes: the hint hides the construction. */
      showConstruction: state.options.construction && !state.options.hint,
      showHint: state.options.hint,
      /* ShowNames(): C and D lose their letters next to Q. */
      nameC: dist(C, Q) > 10,
      nameD: dist(D, Q) > 10,
    };
  }

  /** The status line: what is true in the picture on screen. */
  function describe(state) {
    const v = view(state);
    const sizes = `AB = ${Math.round(v.ab)}, AQ = ${Math.round(v.aq)}, BQ = ${Math.round(v.bq)}.`;
    if (v.equilateral && v.longArc) {
      return `Triangle ABQ is equilateral and Q is the middle of the long arc. ${sizes}`;
    }
    if (v.equilateral && Math.abs(state.length) > 1) {
      return `A rare case: ABCD is not equilic, yet triangle ABQ is equilateral, below AB. ${sizes}`;
    }
    if (v.equilateral) {
      return `C and D are at B and A, so triangle ABQ is the equilateral one. ${sizes}`;
    }
    return `S is below AB, so ABCD is not equilic and ABQ is not equilateral. ${sizes}`;
  }

  /* A picture, not a game: nothing to win or lose. */
  function result() {
    return null;
  }

  return {
    VIEW, PAD, CIRCLE, A, B, HANDLES, OPTIONS,
    A_ANGLE, B_ANGLE, S_ANGLE,
    point, dist, clamp, fromCircle, locate, rotate, nearestOnLine, inside, onCircle,
    start, reset, move, setOption, view, describe, result,
  };
})();

"use strict";

/*
 * Morley Zsolt — Alexander Bogomolny's applet MorleyZsolt, G. Kiss Zsolt's
 * backward proof of Morley's theorem (2006).
 *
 * The applet starts from an arbitrary triangle, cuts each corner into three
 * with GeoSDoub's trisectors, and calls the three intersections of neighbouring
 * trisectors the Morley points. Round each corner and the two Morley points next
 * to it with a circle (its radius is the *mean* of the three distances, as in
 * GetCircumcircle), then cut that circle with each of the two sides at the
 * corner. The point farther from the corner is a vertex of one of the three
 * isosceles trapezoids erected on the Morley triangle. Those six points recover
 * the equilateral triangle behind the picture: the three chords from the far
 * points to the Morley points all have the Morley side's length.
 *
 * There is no win and no loss: the six radio buttons are the proof's steps and
 * Reset throws a fresh triangle. Everything here is plain data; no document,
 * no window, no storage. One global, MorleyZsoltCore, so the page loads it with
 * a plain <script> and porting/check-morley-zsolt.mjs evaluates it in Node.
 */
const MorleyZsoltCore = (() => {
  const WIDTH = 400;    // the applet's "(400 seems optimal)"
  const HEIGHT = 250;   // the applet's "(250 seems optimal)"
  const STEPS = 6;      // Step0 ... Step5 radio buttons
  const TAU = 2 * Math.PI;
  const STEP_NAMES = [
    "Morley's triangle",
    "Equal chords on the sides",
    "Angles of each trapezoid",
    "A cyclic pentagon",
    "Three circles and the outer lines",
    "The trisectors return",
  ];
  const STEP_NOTES = [
    "The three inner corners come from neighbouring trisectors. Their triangle is equilateral.",
    "Each side is cut where a circle through a corner meets it again; the three marked chords equal the inner side.",
    "The little triangles between a corner and two cut points are isosceles: their apex is 60 - 2b degrees.",
    "Two angles at the cut points add to 180 degrees, so the five points lie on one circle.",
    "Equal chords of that circle cut off equal angles at the corner, which is trisected.",
    "Follow the trisectors back: the equilateral triangle really is the one Morley found.",
  ];

  const pt = (x, y) => ({ x: x, y: y });
  const copy = (p) => pt(p.x, p.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const valid = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.ComputeAngle: the law of cosines at the *first* point. */
  function angle(a, b, c) {
    const cos = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * Math.sqrt(sqDist(a, b)) * Math.sqrt(sqDist(a, c)));
    return Math.acos(cos);
  }

  /** GeoSDoub.FindOrientation, including its `s <= 0 gives -1` branch. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: the orientation multiplies the sine term. */
  function rotate(p, q, turn, orient) {
    const cs = Math.cos(turn), sn = Math.sin(turn);
    return pt(p.x + cs * (q.x - p.x) - orient * sn * (q.y - p.y),
      p.y + orient * sn * (q.x - p.x) + cs * (q.y - p.y));
  }

  /**
   * GeoSDoub.Intersect of two lines. The coefficients are exactly DoubLine's
   * a1 x + b1 y + c1 = 0; a determinant under 1 gives NaN,NaN in Java.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors. */
  function circumcenter(p, q, r) {
    const m1 = pt((p.x + q.x) / 2, (p.y + q.y) / 2);
    const m2 = pt((q.x + r.x) / 2, (q.y + r.y) / 2);
    return intersect(m1, pt(m1.x + q.y - p.y, m1.y - (q.x - p.x)),
      m2, pt(m2.x + r.y - q.y, m2.y - (r.x - q.x)));
  }

  /** MorleyZsoltCanvas.GetCircumcircle: centre plus the *mean* radius. */
  function circumcircle(p, q, r) {
    const c = circumcenter(p, q, r);
    return { c: c, r: (dist(c, p) + dist(c, q) + dist(c, r)) / 3 };
  }

  /**
   * GeoSDoub.Intersect(DoubLine, DoubCircle): the two roots of the quadratic,
   * in the applet's order. The steep-line branch writes x as a function of y.
   * Returns null for a missing discriminant or a line shorter than one unit
   * in both coordinates (the Java code returns null there).
   */
  function circleLine(circle, p, q) {
    const c = circle.c, r = circle.r;
    if (Math.abs(p.y - q.y) > 1) {
      const m = (p.x - q.x) / (p.y - q.y);
      const b = q.x - m * q.y;
      const a = m * m + 1;
      const bb = m * (b - c.x) - c.y;
      const cc = c.y * c.y + (b - c.x) ** 2 - r * r;
      const d = bb * bb - a * cc;
      if (d < 0) return null;
      const root = Math.sqrt(d);
      const t1 = (-bb + root) / a, t2 = (-bb - root) / a;
      return [pt(m * t1 + b, t1), pt(m * t2 + b, t2)];
    }
    if (Math.abs(p.x - q.x) > 1) {
      const m = (p.y - q.y) / (p.x - q.x);
      const b = q.y - m * q.x;
      const a = m * m + 1;
      const bb = m * (b - c.y) - c.x;
      const cc = c.x * c.x + (b - c.y) ** 2 - r * r;
      const d = bb * bb - a * cc;
      if (d < 0) return null;
      const root = Math.sqrt(d);
      const t1 = (-bb + root) / a, t2 = (-bb - root) / a;
      return [pt(t1, m * t1 + b), pt(t2, m * t2 + b)];
    }
    return null;
  }

  /** GetCross: among the two crossings take the one farther from the corner. */
  function farCross(circle, p, q) {
    const hits = circleLine(circle, p, q);
    if (!hits) return null;
    return dist(hits[0], p) < 1 ? hits[1] : hits[0];
  }

  /** The fixed triangle set up by MorleyZsoltCanvas.init. */
  function initialVertices(width, height) {
    return [pt(width / 8, height * 7 / 8),
      pt(width * 7 / 8, height * 7 / 8),
      pt(width * 2 / 5, height / 8)];
  }

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const vertices = Array.isArray(o.vertices) && o.vertices.length === 3
      ? o.vertices.map(copy) : initialVertices(width, height);
    const step = Number.isInteger(o.step) ? clamp(o.step, 0, STEPS - 1) : 0;
    return { width: width, height: height, vertices: vertices, step: step };
  }

  /* MorleyZsoltCanvas.PointIsEligible: strict inside of the drawing area. */
  function eligible(state, p) {
    return p.x > 0 && p.y > 0 && p.x < state.width && p.y < state.height;
  }

  /** Dragging ignores points outside the canvas; the options never change. */
  function moveVertex(state, i, p) {
    if (!Number.isInteger(i) || i < 0 || i > 2 || !valid(p) || !eligible(state, p)) return state;
    const vertices = state.vertices.map(copy);
    vertices[i] = copy(p);
    return Object.assign({}, state, { vertices: vertices });
  }

  /* The applet's Reset(true): MoveableDoub positions from ResetAngles, then
     Step0. One jitter is drawn for all three vertices, radius = 2*min/5. */
  function reset(state, rng) {
    const random = typeof rng === "function" ? rng : Math.random;
    const radius = Math.floor(Math.min(state.width, state.height) * 2 / 5);
    const cx = Math.floor(state.width / 2), cy = Math.floor(state.height / 2);
    const jitter = Math.PI / 8 * random() - Math.PI / 4;
    const vertices = [];
    for (let i = -1; i <= 1; i++) {
      const a = 2.0943951023931953 * i + jitter;
      vertices.push(pt(cx + radius * Math.cos(a), cy + radius * Math.sin(a)));
    }
    return Object.assign({}, state, { vertices: vertices, step: 0 });
  }

  /** The radio buttons map straight to Step = 0 ... 5. */
  function setStep(state, step) {
    const value = clamp(Math.round(Number(step) || 0), 0, STEPS - 1);
    return value === state.step ? state : Object.assign({}, state, { step: value });
  }

  /** MorleyZsoltCanvas.Compute, with the six crossing points kept. */
  function compute(state) {
    const V = state.vertices.map(copy);
    const angles = [angle(V[0], V[1], V[2]), angle(V[1], V[2], V[0]),
      angle(V[2], V[0], V[1])];
    const k = 1 / 3;                       // m_N is fixed at 3 in this applet
    const thirds = angles.map((a) => a * k);
    const orient = orientation(V[0], V[1], V[2]);
    const rays = [
      rotate(V[0], V[1], thirds[0], orient), rotate(V[0], V[2], thirds[0], -orient),
      rotate(V[1], V[2], thirds[1], orient), rotate(V[1], V[0], thirds[1], -orient),
      rotate(V[2], V[0], thirds[2], orient), rotate(V[2], V[1], thirds[2], -orient),
    ];
    const morleys = [
      intersect(V[0], rays[0], V[1], rays[3]),
      intersect(V[1], rays[2], V[2], rays[5]),
      intersect(V[2], rays[4], V[0], rays[1]),
    ];
    const circles = [
      circumcircle(V[0], morleys[2], morleys[0]),
      circumcircle(V[1], morleys[0], morleys[1]),
      circumcircle(V[2], morleys[1], morleys[2]),
    ];
    const pairs = [[0, 1], [1, 0], [1, 2], [2, 1], [2, 0], [0, 2]];
    const crosses = pairs.map(([i, j]) => farCross(circles[i], V[i], V[j]));
    /* DrawStep4's three blue lines: V[(i+1)%3][0] to V[i][1]. */
    const outerLines = [0, 1, 2].map((i) =>
      [crosses[2 * ((i + 1) % 3)], crosses[2 * i + 1]]);
    /* DrawSectors pairs a corner with its two trisector intersections. */
    const sectorPairs = [[V[0], morleys[0]], [V[0], morleys[2]],
      [V[1], morleys[0]], [V[1], morleys[1]],
      [V[2], morleys[1]], [V[2], morleys[2]]];
    const chords = [0, 1, 2].map((i) => ({
      from: crosses[2 * i], to: morleys[i],
      length: crosses[2 * i] && valid(morleys[i]) ? dist(crosses[2 * i], morleys[i]) : NaN,
    }));
    const morleySides = [0, 1, 2].map((i) =>
      valid(morleys[i]) && valid(morleys[(i + 1) % 3])
        ? dist(morleys[i], morleys[(i + 1) % 3]) : NaN);
    const drawable = morleys.every(valid) && crosses.every(valid) &&
      circles.every((c) => valid(c.c) && Number.isFinite(c.r));
    return {
      vertices: V, angles: angles, thirds: thirds, orientation: orient,
      rays: rays, morleys: morleys, circles: circles, crosses: crosses,
      crossPairs: [[crosses[0], crosses[1]], [crosses[2], crosses[3]],
        [crosses[4], crosses[5]]],
      outerLines: outerLines, sectors: sectorPairs, chords: chords,
      morleySides: morleySides, drawable: drawable, step: state.step,
    };
  }

  /** A short status line: which step of the proof is on screen. */
  function describe(state) {
    const g = compute(state);
    const head = `Step ${state.step + 1}/6 — ${STEP_NAMES[state.step]}.`;
    if (!g.drawable) return head + " Some lines are undefined for this triangle.";
    const collapsed = g.crossPairs.some(([p, q]) => dist(p, q) < 1e-6);
    const spread = Math.max.apply(null, g.morleySides) - Math.min.apply(null, g.morleySides);
    const tail = spread < 1e-6
      ? " The three marked chords match the inner side."
      : " The inner triangle is not equilateral.";
    return head + " " + STEP_NOTES[state.step] + tail +
      (collapsed ? " Two cut points coincide: the line through them is not defined." : "");
  }

  /** An illustration: no play ever ends in a win, loss or "done". */
  function result() { return null; }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, STEPS: STEPS, STEP_NAMES: STEP_NAMES,
    pt: pt, copy: copy, dist: dist, sqDist: sqDist, valid: valid,
    angle: angle, orientation: orientation, rotate: rotate, intersect: intersect,
    circumcenter: circumcenter, circumcircle: circumcircle,
    circleLine: circleLine, farCross: farCross,
    initialVertices: initialVertices, start: start, eligible: eligible,
    moveVertex: moveVertex, reset: reset, setStep: setStep,
    compute: compute, describe: describe, result: result,
  };
})();

"use strict";

/*
 * Morley Circles — Alexander Bogomolny's applet MorleyCircles.
 *
 * Three corner points make a triangle. From each corner two rays are drawn,
 * each turned a fraction r of that corner's angle away from a side. The rays
 * from neighbouring corners meet in three points: the Morley triangle. At
 * r = 1/3 that inner triangle is equilateral, and the lines joining the
 * centres of six surrounding triangles meet at its centre.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MorleyCirclesCore, so the page loads it with
 * a plain <script> and porting/check-morley-circles.mjs can load it in Node.
 * The position is plain data, ready for Track.state and the tutor.
 *
 * Kept from the bytecode, even where it looks odd: the fraction is
 * Denominator/Numerator (the applet's clickable numbers show it that way),
 * Numerator ranges 3..100 and Denominator 1..100 with no order constraint;
 * an "incircle" radius is the mean distance from the incenter to the three
 * vertices, not the inradius; GeoSDoub.Intersect returns NaN when the line
 * determinant is under 1; FindOrientation returns +1 when the cross product
 * (b-a) x (c-a) is positive; circumcircle radii are the mean distance to the
 * three vertices while incircle radii are the mean distance to the three sides.
 */
const MorleyCirclesCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  // ResetAngles uses min(width/3, height/3) and angles -2PI/3, 0, 2PI/3.
  const RADIUS = Math.min(VIEW.width, VIEW.height) / 3;
  const STEP = 2.0943951023931953;
  const SIXTY = Math.PI / 3; // the applet writes 1.0471975511965976
  const PAD = 10;
  const LIMITS = { numerator: [3, 100], denominator: [1, 100] };
  const DEFAULTS = {
    numerator: 3, denominator: 1, which: 0, extendLines: false,
    showTriangles: false, showNapoleon: false, showCircles: false, whichLines: 0,
  };
  const LINE_NAMES = [
    "Opposite centres (Q A, Q B, Q C to O A, O B, O C)",
    "Outer centres to the opposite corners",
    "Inner centres to their own corner",
    "Outer centres to the Morley points",
    "Inner centres to the Morley points",
  ];

  const point = (x, y) => ({ x: x, y: y });
  const sub = (a, b) => point(a.x - b.x, a.y - b.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sqDist = (a, b) => dot(sub(a, b), sub(a, b));
  const dist = (a, b) => Math.sqrt(sqDist(a, b));
  const polar = (c, r, a) => point(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  const valid = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function homeVertices() {
    return [-1, 0, 1].map((i) => polar(CENTER, RADIUS, STEP * i));
  }

  function clampPoint(p) {
    return point(
      clamp(p.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD),
      clamp(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD),
    );
  }

  /** A fresh drawing with the applet's default fraction and unchecked boxes. */
  function start(options) {
    const o = options || {};
    const vertices = Array.isArray(o.vertices) && o.vertices.length === 3
      ? o.vertices.map((p) => clampPoint(point(p.x, p.y))) : homeVertices();
    const s = {
      vertices: vertices,
      numerator: 3, denominator: 1,
      which: 0, extendLines: false, showTriangles: false,
      showNapoleon: false, showCircles: false, whichLines: 0,
      explored: false,
    };
    for (const key of Object.keys(DEFAULTS)) {
      if (Object.prototype.hasOwnProperty.call(o, key)) s[key] = o[key];
    }
    s.numerator = clamp(Math.round(s.numerator), LIMITS.numerator[0], LIMITS.numerator[1]);
    s.denominator = clamp(Math.round(s.denominator), LIMITS.denominator[0], LIMITS.denominator[1]);
    s.which = s.which ? 1 : 0;
    s.whichLines = clamp(Math.round(s.whichLines), 0, 4);
    for (const key of ["extendLines", "showTriangles", "showNapoleon", "showCircles"]) {
      s[key] = !!s[key];
    }
    s.explored = !!s.explored;
    return s;
  }

  /** The clickable number at the bottom of the applet: denominator / numerator. */
  function fraction(state) {
    return state.denominator / state.numerator;
  }

  fraction.limits = LIMITS;
  fraction.label = (state) => state.denominator + "/" + state.numerator;

  /** Clicking or dragging a number changes only the fraction, never the corners. */
  function setFraction(state, denominator, numerator) {
    const next = start(state);
    next.denominator = clamp(Math.round(denominator), LIMITS.denominator[0], LIMITS.denominator[1]);
    next.numerator = clamp(Math.round(numerator), LIMITS.numerator[0], LIMITS.numerator[1]);
    return next;
  }

  /** Dragging one corner (or moving it with the arrow keys) keeps the options. */
  function moveVertex(state, i, p) {
    if (!state || !Number.isInteger(i) || i < 0 || i > 2 || !p
        || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    const next = start(state);
    next.vertices[i] = clampPoint(point(p.x, p.y));
    next.explored = true;
    return next;
  }

  function setOption(state, key, value) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return state;
    const next = start(state);
    next[key] = key === "which" || key === "whichLines" ? Math.round(value) : !!value;
    next.which = next.which ? 1 : 0;
    next.whichLines = clamp(next.whichLines, 0, 4);
    return next;
  }

  /** The applet's Reset(true), which also rebuilds the three corner points. */
  function reset(state) {
    const next = start(state);
    next.vertices = homeVertices();
    return next;
  }

  /* GeoSDoub.ComputeAngle: the law of cosines at the first point. */
  function computeAngle(a, b, c) {
    const num = sqDist(a, b) + sqDist(a, c) - sqDist(b, c);
    return Math.acos(num / (2 * dist(a, b) * dist(a, c)));
  }

  /* GeoSDoub.FindOrientation: cross((b-a),(c-a)), +1 when it is positive. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /* GeoSDoub.Rotate(p about q): orientation multiplies the sine term. */
  function rotate(p, q, angle, orient) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return point(
      p.x + cs * (q.x - p.x) - orient * sn * (q.y - p.y),
      p.y + orient * sn * (q.x - p.x) + cs * (q.y - p.y),
    );
  }

  /* GeoSDoub.Intersect of two lines: NaN coordinates if abs(det) < 1. */
  function intersectLines(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /* GeoSDoub.FindIncenter: the intersection of two interior angle bisectors. */
  function findIncenter(p, q, r) {
    const angleP = computeAngle(p, q, r) / 2;
    const angleQ = computeAngle(q, r, p) / 2;
    const orient = orientation(p, q, r);
    return intersectLines(
      p, rotate(p, q, angleP, orient), q, rotate(q, r, angleQ, orient),
    );
  }

  /* GeoSDoub.FindCircumcenter: perpendicular bisectors of pq and qr. */
  function findCircumcenter(p, q, r) {
    const m1 = point((p.x + q.x) / 2, (p.y + q.y) / 2);
    const m2 = point((q.x + r.x) / 2, (q.y + r.y) / 2);
    return intersectLines(
      m1, point(m1.x + (q.y - p.y), m1.y - (q.x - p.x)),
      m2, point(m2.x + (r.y - q.y), m2.y - (r.x - q.x)),
    );
  }

  /* GeoSDoub.NearestPoint: the orthogonal projection onto the whole line. */
  function nearestOnLine(p, a, b) {
    if (sqDist(a, p) < 0.1) return p;
    const ab = sub(b, a);
    const t = dot(ab, sub(p, a)) / dot(ab, ab);
    return point(a.x + ab.x * t, a.y + ab.y * t);
  }

  /** DrawCircle: incenter or circumcenter, plus the applet's mean radius. */
  function circleCenter(kind, p, q, r) {
    return kind === "circumcenter" ? findCircumcenter(p, q, r) : findIncenter(p, q, r);
  }

  function circle(kind, p, q, r) {
    const c = circleCenter(kind, p, q, r);
    if (!valid(c)) return null;
    let radius;
    if (kind === "circumcenter") {
      radius = (dist(c, p) + dist(c, q) + dist(c, r)) / 3;
    } else {
      radius = (dist(c, nearestOnLine(c, q, r)) + dist(c, nearestOnLine(c, p, r))
        + dist(c, nearestOnLine(c, p, q))) / 3;
    }
    if (!Number.isFinite(radius)) return null;
    return { c: c, r: radius, kind: kind };
  }

  /** DrawNapoleon: equilateral apexes on the three sides of a centre-triangle. */
  function napoleon(a, b, c) {
    return {
        base: [a, b, c],
        apexBC: rotate(c, b, SIXTY, 1),
        apexCA: rotate(a, c, SIXTY, 1),
        apexAB: rotate(b, a, SIXTY, 1),
      };
  }

  /** The five radio choices, mapped straight from DrawCircles' switch. */
  function selectedLines(g) {
    const V = g.vertices, M = g.morleys, C = g.circles;
    switch (g.whichLines) {
      case 1: return [[C.QA.c, V[0]], [C.QB.c, V[1]], [C.QC.c, V[2]]];
      case 2: return [[C.OA.c, V[0]], [C.OB.c, V[1]], [C.OC.c, V[2]]];
      case 3: return [[C.QA.c, M[1]], [C.QB.c, M[2]], [C.QC.c, M[0]]];
      case 4: return [[C.OA.c, M[1]], [C.OB.c, M[2]], [C.OC.c, M[0]]];
      default: return [[C.QA.c, C.OA.c], [C.QB.c, C.OB.c], [C.QC.c, C.OC.c]];
    }
  }

  /** Heron's formula in PrintArea, for the triangle cut out by the three lines. */
  function areaOfLines(lines) {
    const p = intersectLines(lines[0][0], lines[0][1], lines[1][0], lines[1][1]);
    const q = intersectLines(lines[1][0], lines[1][1], lines[2][0], lines[2][1]);
    const r = intersectLines(lines[2][0], lines[2][1], lines[0][0], lines[0][1]);
    if (!valid(p) || !valid(q) || !valid(r)) return NaN;
    const a = dist(p, q), b = dist(q, r), c = dist(r, p);
    const s = (a + b + c) / 2;
    return Math.sqrt(s * (s - a) * (s - b) * (s - c));
  }

  /** The whole construction for one position. */
  function geometry(state) {
    if (!state) return null;
    const V = state.vertices.map((p) => point(p.x, p.y));
    const f = fraction(state);
    const angles = [computeAngle(V[0], V[1], V[2]),
      computeAngle(V[1], V[2], V[0]), computeAngle(V[2], V[0], V[1])];
    const orient = orientation(V[0], V[1], V[2]);
    const a = angles[0] * f, b = angles[1] * f, c = angles[2] * f;
    // The six rays, in the applet's exact order.
    const rays = [
      rotate(V[0], V[1], a, orient), rotate(V[0], V[2], a, -orient),
      rotate(V[1], V[2], b, orient), rotate(V[1], V[0], b, -orient),
      rotate(V[2], V[0], c, orient), rotate(V[2], V[1], c, -orient),
    ];
    const M = [
      intersectLines(V[0], rays[0], V[1], rays[3]),
      intersectLines(V[1], rays[2], V[2], rays[5]),
      intersectLines(V[2], rays[4], V[0], rays[1]),
    ];
    const kind = state.which === 0 ? "incenter" : "circumcenter";
    // QA is the centre of BCA', QB of CAB', QC of ABC'; OA of AB'C', etc.
    const circles = {
      QA: circle(kind, V[1], V[2], M[1]),
      OA: circle(kind, V[0], M[0], M[2]),
      QB: circle(kind, V[2], V[0], M[2]),
      OB: circle(kind, V[1], M[1], M[0]),
      QC: circle(kind, V[0], V[1], M[0]),
      OC: circle(kind, V[2], M[2], M[1]),
    };
    const g = {
      vertices: V, morleys: M, rays: rays, angles: angles, orientation: orient,
      fraction: f, whichLines: state.whichLines, circles: circles,
    };
    if (Object.values(circles).some((cc) => !cc)) {
      return Object.assign(g, { lines: [], napoleons: [], area: NaN, drawable: false });
    }
    g.lines = selectedLines(g);
    g.napoleons = [napoleon(circles.QA.c, circles.QB.c, circles.QC.c),
      napoleon(circles.OA.c, circles.OB.c, circles.OC.c)];
    g.area = areaOfLines(g.lines);
    g.drawable = true;
    return g;
  }

  /* An illustration, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g || !g.drawable || g.morleys.some((p) => !valid(p))) {
      return "Drag a corner to draw the inner triangle.";
    }
    const m = g.morleys;
    const sides = [dist(m[0], m[1]), dist(m[1], m[2]), dist(m[2], m[0])];
    const spread = Math.max.apply(null, sides) - Math.min.apply(null, sides);
    const equilateral = spread < 1e-6;
    const label = fraction.label(state);
    const text = equilateral
      ? `At ${label}: the inner triangle is equilateral.`
      : `At ${label}: the inner triangle is not equilateral.`;
    return text + " The six dots are the centres of the six triangles around it.";
  }

  return {
    VIEW: VIEW, CENTER: CENTER, RADIUS: RADIUS, STEP: STEP, SIXTY: SIXTY,
    PAD: PAD, LIMITS: LIMITS, DEFAULTS: DEFAULTS, LINE_NAMES: LINE_NAMES,
    point: point, sub: sub, dot: dot, dist: dist, sqDist: sqDist, polar: polar,
    valid: valid, clamp: clamp, homeVertices: homeVertices, clampPoint: clampPoint,
    start: start, fraction: fraction, setFraction: setFraction,
    moveVertex: moveVertex, setOption: setOption, reset: reset,
    computeAngle: computeAngle, orientation: orientation, rotate: rotate,
    intersectLines: intersectLines, findIncenter: findIncenter,
    findCircumcenter: findCircumcenter, nearestOnLine: nearestOnLine,
    circle: circle, napoleon: napoleon, selectedLines: selectedLines,
    areaOfLines: areaOfLines, geometry: geometry, result: result, describe: describe,
  };
})();

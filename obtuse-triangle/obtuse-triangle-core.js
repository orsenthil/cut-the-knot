"use strict";

/*
 * ObtuseTriangle — Alexander Bogomolny's "Eight Selections in Six Sectors"
 * illustration (cut-the-knot.org/Curriculum/Geometry/ObtuseTriangle.shtml).
 *
 * Three points A, B, C sit on a circle and their antipodes A', B', C' are
 * drawn too. Choosing one point from each of the three pairs gives eight
 * triangles. The old page's claim is that, for three distinct points with no
 * antipodal pair, exactly six of those eight triangles are obtuse and two are
 * acute; probability 6/8 = 3/4. The applet labels a chosen triangle with
 * CheckAngles() ("obtuse", "right" or "acute") and offers a Show-hint checkbox
 * that draws the three associated semicircles.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, ObtuseTriangleCore. The board is the applet's
 * suggested 400x300 canvas: centre (200,150), radius min(W/2,H/2)/3 = 100;
 * screen y grows downwards, so a mathematical angle t is (cx + r cos t,
 * cy - r sin t), exactly the applet's CreatePointOnCircle(). The signed angle
 * is GeoSDoub.ComputeSignedAngle() from the bytecode.
 */

const ObtuseTriangleCore = (() => {
  const VIEW = { width: 400, height: 300 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.min(VIEW.width, VIEW.height) / 3; // 100
  const CIRCLE = { c: CENTER, r: RADIUS };
  // DoubPoint(Circle.x + 200, Circle.y): the reference ray for the hint arcs.
  const X = { x: CENTER.x + 200, y: CENTER.y };
  // The applet's init(): A at pi/3, B at pi, C at -pi/3 (an equilateral start).
  const START_ANGLES = { A: Math.PI / 3, B: Math.PI, C: -Math.PI / 3 };
  // The Choice's nine entries: blank, then the eight triples in Triples[].
  const CHOICES = ["", "ABC", "A'BC", "AB'C", "ABC'", "A'B'C", "AB'C'", "A'BC'", "A'B'C'"];
  const TRIPLE_NAMES = CHOICES.slice(1);
  // The eight flag triples, in the applet's Triples[][] order (1 = antipode).
  const TRIPLE_FLAGS = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1],
    [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1],
  ];
  const WORDS = ["obtuse", "acute", "right"];
  const RIGHT_EPS = 0.005; // IsRight() in the applet
  const HALF_PI = Math.PI / 2;

  const point = (x, y) => ({ x, y });
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqdist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

  /** CreatePointOnCircle(circle, t): screen y is cy - r sin t. */
  function pointOnCircle(circle, t) {
    return point(circle.c.x + circle.r * Math.cos(t), circle.c.y - circle.r * Math.sin(t));
  }

  /** The mathematical angle of a point about the circle, in [0, 2pi). */
  function angleOf(p, circle) {
    const t = Math.atan2(circle.c.y - p.y, p.x - circle.c.x);
    return t < 0 ? t + 2 * Math.PI : t;
  }

  /** Antipode(MoveablePoint): reflection through the centre. */
  function antipode(p, circle) {
    return point(2 * circle.c.x - p.x, 2 * circle.c.y - p.y);
  }

  /**
   * GeoSDoub.ComputeSignedAngle(o, p, q): law-of-cosines angle at o, with the
   * sign of the screen cross product. CheckAngles only uses its absolute
   * value; FillSemicircle uses the sign.
   */
  function signedAngle(o, p, q) {
    const den = 2 * Math.sqrt(sqdist(o, p)) * Math.sqrt(sqdist(o, q));
    if (!den) return 0;
    const cos = (sqdist(o, p) + sqdist(o, q) - sqdist(p, q)) / den;
    const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
    const cross = q.x * (o.y - p.y) + q.y * (p.x - o.x) + o.x * p.y - p.x * o.y;
    return cross > 0 ? angle : -angle;
  }

  /** CTKMoveableDoub.RestrictToCircle: slide a dragged point onto the rim. */
  function project(p, circle) {
    const c = (circle || CIRCLE).c;
    const R = (circle || CIRCLE).r;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return pointOnCircle(CIRCLE, START_ANGLES.A);
    const d = point(p.x - c.x, p.y - c.y);
    const len = Math.hypot(d.x, d.y);
    if (len < 1e-12) return pointOnCircle(CIRCLE, START_ANGLES.A);
    return point(c.x + R * d.x / len, c.y + R * d.y / len);
  }

  /** IsObtuse() and IsRight() from the applet's bytecode. */
  function isObtuse(p, q, r) {
    return Math.abs(signedAngle(p, q, r)) > HALF_PI;
  }
  function isRight(p, q, r) {
    return Math.abs(Math.abs(signedAngle(p, q, r)) - HALF_PI) < RIGHT_EPS;
  }

  /** CheckAngles(p, q, r), including its vertex order and early returns. */
  function classifyTriangle(p, q, r) {
    if (isObtuse(p, q, r)) return "obtuse";
    if (isRight(p, q, r)) return "right";
    if (isObtuse(q, r, p)) return "obtuse";
    if (isRight(q, r, p)) return "right";
    if (isObtuse(r, p, q)) return "obtuse";
    if (isRight(r, p, q)) return "right";
    return "acute";
  }

  /** The opening picture; options are kept for symmetry with the other ports. */
  function start(options) {
    return {
      A: pointOnCircle(CIRCLE, START_ANGLES.A),
      B: pointOnCircle(CIRCLE, START_ANGLES.B),
      C: pointOnCircle(CIRCLE, START_ANGLES.C),
      selection: -1,
      hint: false,
      explored: false,
      options: options || {},
    };
  }

  /** Back to the applet's three starting points, remembering the visit. */
  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /** Drag A, B or C; the point stays on the circle, as the applet enforces. */
  function move(state, name, p) {
    if (["A", "B", "C"].indexOf(name) < 0) return state;
    return Object.assign({}, state, { [name]: project(p), explored: true });
  }

  /** The Choice: index 0 is blank (Selection = -1), 1..8 are Triples[0..7]. */
  function setSelection(state, index) {
    if (!Number.isInteger(index) || index < -1 || index >= TRIPLE_NAMES.length) return state;
    return Object.assign({}, state, { selection: index - 1, explored: true });
  }

  /** The applet's checkbox is enabled only when a triple is selected. */
  function setHint(state, on) {
    if (state.selection < 0) return state;
    return Object.assign({}, state, { hint: !!on, explored: true });
  }

  /** Both arrangements of the six points, in the applet's Triples[][] order. */
  function triples(state) {
    const p = { A: state.A, B: state.B, C: state.C,
      "A'": antipode(state.A, CIRCLE), "B'": antipode(state.B, CIRCLE), "C'": antipode(state.C, CIRCLE) };
    const names = ["A", "B", "C"];
    const primed = ["A'", "B'", "C'"];
    return TRIPLE_FLAGS.map((flags) => flags.map((flag, i) => p[flag ? primed[i] : names[i]]));
  }

  /** All the drawn objects and the classification of the selected triangle. */
  function geometry(state) {
    const all = triples(state);
    const words = all.map((t) => classifyTriangle(t[0], t[1], t[2]));
    const counts = { obtuse: 0, acute: 0, right: 0 };
    for (const word of words) counts[word]++;
    const i = state.selection;
    return {
      circle: CIRCLE, X: X, A: state.A, B: state.B, C: state.C,
      Ap: antipode(state.A, CIRCLE), Bp: antipode(state.B, CIRCLE), Cp: antipode(state.C, CIRCLE),
      triples: all, names: TRIPLE_NAMES, words: words, counts: counts,
      selection: i,
      selected: i < 0 ? null : {
        name: TRIPLE_NAMES[i], points: all[i], word: words[i],
        angles: all[i].map((p, k) => signedAngle(p, all[i][(k + 1) % 3], all[i][(k + 2) % 3])),
      },
    };
  }

  /** Count the four points in general position: no coincidences, no diameters. */
  function isGeneral(state, eps) {
    const e = eps === undefined ? 1e-9 : eps;
    const ts = [angleOf(state.A, CIRCLE), angleOf(state.B, CIRCLE), angleOf(state.C, CIRCLE)]
      .sort((a, b) => a - b);
    for (let i = 0; i < 3; i++) {
      const gap = Math.abs(ts[i] - ts[(i + 1) % 3]);
      const sep = Math.min(gap, 2 * Math.PI - gap);
      if (sep < e || Math.abs(sep - Math.PI) < e) return false;
    }
    return true;
  }

  /**
   * FillSemicircle(g, vertex, circle), transcribed from the bytecode: the
   * associated half-disc is centred on the vertex's antipode. Its diameter
   * endpoints are PointOnCircle(circle, alpha) and PointOnCircle(circle,
   * alpha + pi), where alpha = ComputeSignedAngle(centre, antipode, X) - pi/2.
   */
  function semicircle(vertex, circle) {
    const c = (circle || CIRCLE).c;
    const R = (circle || CIRCLE).r;
    const q = antipode(vertex, circle || CIRCLE);
    const signed = signedAngle(c, q, X);
    const alpha = signed - HALF_PI;
    return {
      antipode: q,
      alpha: alpha,
      degrees: Math.round(alpha * 180 / Math.PI), // the applet's a(double)
      from: pointOnCircle(circle || CIRCLE, alpha),
      to: pointOnCircle(circle || CIRCLE, alpha + Math.PI),
    };
  }

  /** The status line; the one-word verdict is exactly the applet's Announce. */
  function describe(state) {
    const g = geometry(state);
    let text;
    if (g.selected) {
      text = `${g.selected.name}: ${g.selected.word}. `;
    } else {
      text = "";
    }
    text += `Of the eight triangles, ${g.counts.obtuse} are obtuse, ${g.counts.acute} acute`;
    if (g.counts.right) text += `, ${g.counts.right} right`;
    return text + ".";
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  return {
    VIEW: VIEW, CENTER: CENTER, RADIUS: RADIUS, CIRCLE: CIRCLE, X: X,
    START_ANGLES: START_ANGLES, CHOICES: CHOICES, TRIPLE_NAMES: TRIPLE_NAMES,
    TRIPLE_FLAGS: TRIPLE_FLAGS, WORDS: WORDS, RIGHT_EPS: RIGHT_EPS,
    point: point, sub: sub, dot: dot, dist: dist, sqdist: sqdist,
    pointOnCircle: pointOnCircle, angleOf: angleOf, antipode: antipode,
    signedAngle: signedAngle, project: project,
    isObtuse: isObtuse, isRight: isRight, classifyTriangle: classifyTriangle,
    start: start, reset: reset, move: move, setSelection: setSelection, setHint: setHint,
    triples: triples, geometry: geometry, isGeneral: isGeneral,
    semicircle: semicircle, describe: describe, result: result,
  };
})();

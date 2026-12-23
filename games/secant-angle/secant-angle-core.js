"use strict";

/*
 * Secant Angle, from Alexander Bogomolny's applet SecantAngle.
 *
 * Two lines from a point A cross a circle. B and C are points on the circle
 * that the player drags; D and E are the second places where the lines AB and
 * AC meet the circle. As in the applet's ComputePoints, when B would lie
 * between A and D the two names change places, so that outside the circle B and
 * C are always the farther points. When A is on the circle, D and E are A.
 *
 * The idea the page rests on is that the intercepted arcs are fixed by one
 * rule about the sides of a chord: arc BC is the arc on the other side of the
 * line BC from A; arc DE is on the other side of line DE when A is inside the
 * circle and on A's side when A is outside. Then angle A is half the sum of
 * the arcs inside, half their difference outside.
 *
 * Angles are screen angles (y grows downwards, so positive is clockwise).
 * No document, no window, no storage. One global: SecantAngleCore.
 */
const SecantAngleCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 320;
  const CENTER = { x: 200, y: 160 };
  const RADIUS = 93;
  // The applet starts A at R + 50 pixels, with R about 146 on its 600 x 550 page.
  const START_DISTANCE = RADIUS + 32;
  const MARGIN = 12;       // how close to the board's edge A may go
  const ON_CIRCLE = 0.5;   // A this close to the circle is on it
  const TANGENT = 2;       // the applet's test for "B and D have run together"
  const TOUCH = 0.75;      // A this close to B or C leaves no secant to draw
  const SNAP = 4;          // a pointer drag this close to a special place sticks
  const TWO_PI = Math.PI * 2;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function pointOnCircle(theta) {
    return { x: CENTER.x + RADIUS * Math.cos(theta), y: CENTER.y + RADIUS * Math.sin(theta) };
  }

  const angleOf = (p) => Math.atan2(p.y - CENTER.y, p.x - CENTER.x);

  function projectToCircle(p) {
    if (dist(p, CENTER) < 1e-9) return pointOnCircle(Math.PI / 2);
    return pointOnCircle(angleOf(p));
  }

  function clampA(p) {
    return { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
  }

  const onCircle = (A) => Math.abs(dist(A, CENTER) - RADIUS) < ON_CIRCLE;

  /** The second place where the line through A and the circle point P meets the circle. */
  function otherPoint(A, P) {
    const d = sub(P, A);
    const len2 = dot(d, d);
    if (len2 < 1e-12) return copy(P);
    const t = dot(sub(CENTER, A), d) / len2;
    return { x: 2 * (A.x + t * d.x) - P.x, y: 2 * (A.y + t * d.y) - P.y };
  }

  /** The two crossing points of line AP, the farther one from A first when A is outside. */
  function secant(A, P) {
    if (onCircle(A)) return [copy(P), copy(A)];
    const Q = otherPoint(A, P);
    // P strictly between A and Q: the names change places, as in the applet.
    if (dot(sub(P, A), sub(Q, P)) > 0) return [Q, copy(P)];
    return [copy(P), Q];
  }

  /** All five points. A point A within ON_CIRCLE of the circle is put on it. */
  function points(state) {
    const A = onCircle(state.A) ? projectToCircle(state.A) : copy(state.A);
    const [B, D] = secant(A, state.B);
    const [C, E] = secant(A, state.C);
    return { A, B, C, D, E };
  }

  /**
   * The arc from P to Q on the far side of chord PQ from A (far = true) or on
   * A's side. start and sweep are screen angles; measure is |sweep|. If A is on
   * the line PQ itself (the two secants make one straight line through an inside
   * point), both arcs are taken the same way round, so that they complete each
   * other.
   */
  function arc(P, Q, A, far) {
    const start = angleOf(P);
    if (dist(P, Q) < 1e-6) return { start, sweep: 0, measure: 0 };
    let ccw = angleOf(Q) - start;
    while (ccw < 0) ccw += TWO_PI;
    while (ccw >= TWO_PI) ccw -= TWO_PI;
    const chord = sub(Q, P);
    const sideA = cross(chord, sub(A, P)) / Math.hypot(chord.x, chord.y);
    let forward = true;
    if (Math.abs(sideA) > 1e-6) {
      const mid = pointOnCircle(start + ccw / 2);
      const same = cross(chord, sub(mid, P)) * sideA > 0;
      forward = far ? !same : same;
    }
    const sweep = forward ? ccw : ccw - TWO_PI;
    return { start, sweep, measure: Math.abs(sweep) };
  }

  /** The angle at v between the rays to p and q, in [0, PI]; null if a ray has no length. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    if (Math.hypot(a.x, a.y) < 1e-6 || Math.hypot(b.x, b.y) < 1e-6) return null;
    return Math.atan2(Math.abs(cross(a, b)), dot(a, b));
  }

  /** What the applet draws of line AB: from A to B if D lies between them (or is B), else from D to B. */
  function lineEnds(A, B, D) {
    const between = dist(D, B) < 1 || dot(sub(D, A), sub(D, B)) <= 0;
    return [between ? A : D, B];
  }

  /** Everything the picture and the status line need. Angles are in radians. */
  function compute(state) {
    const { A, B, C, D, E } = points(state);
    const d = dist(A, CENTER);
    const position = onCircle(A) ? "on" : d < RADIUS ? "inside" : "outside";
    const touching = dist(A, B) < TOUCH ? "B" : dist(A, C) < TOUCH ? "C" : null;
    const g = {
      A, B, C, D, E, position, touching,
      tangentB: position === "outside" && dist(B, D) < TANGENT,
      tangentC: position === "outside" && dist(C, E) < TANGENT,
      oneLine: false,
      // The applet names A, B, C, D, E only while they are apart.
      names: {
        B: dist(A, B) > 1,
        C: dist(A, C) > 1,
        D: dist(D, E) > 5 && dist(B, D) > 5,
        E: dist(D, E) > 5 && dist(C, E) > 5,
      },
      arcBC: { start: angleOf(B), sweep: 0, measure: 0 },
      arcDE: { start: angleOf(D), sweep: 0, measure: 0 },
      angleA: null, angleD: null, angleC: null, formula: null, directed: null,
      lines: [lineEnds(A, B, D), lineEnds(A, C, E)],
    };
    if (touching) return g;

    g.arcBC = arc(B, C, A, true);
    if (position !== "on") g.arcDE = arc(D, E, A, position === "inside");
    g.oneLine = Math.abs(cross(sub(B, A), sub(C, A))) / (dist(A, B) * dist(A, C)) < 1e-6;
    g.angleA = angleAt(A, B, C);
    g.formula = position === "inside"
      ? (g.arcBC.measure + g.arcDE.measure) / 2
      : (g.arcBC.measure - g.arcDE.measure) / 2;
    // Angle BDC. When line AB only touches the circle, D is B, and the angle is
    // the one between BC and the tangent carried on past B.
    g.angleD = dist(B, D) < 1e-3
      ? angleAt(B, C, { x: 2 * B.x - A.x, y: 2 * B.y - A.y })
      : angleAt(D, B, C);
    // Angle DCA, which is angle DCE. With A on the circle D is A: nothing left.
    g.angleC = position === "on" ? 0 : angleAt(C, D, A);
    g.directed = {
      angle: Math.atan2(cross(sub(B, A), sub(C, A)), dot(sub(B, A), sub(C, A))),
      bc: g.arcBC.sweep,
      de: g.arcDE.sweep,
    };
    return g;
  }

  /** The two points where a line from an outside point A only touches the circle. */
  function tangentPoints(A) {
    const d = dist(A, CENTER);
    if (d <= RADIUS + ON_CIRCLE) return [];
    const base = angleOf(A), half = Math.acos(RADIUS / d);
    return [pointOnCircle(base + half), pointOnCircle(base - half)];
  }

  function settle(state) {
    const p = points(state);
    return { ...state, A: p.A, B: p.B, C: p.C };
  }

  /**
   * An opening picture. options.u is three numbers in [0, 1], the applet's three
   * Math.random() calls: A starts outside at 135 degrees, B on the circle at
   * 225 and C at 0, each shifted by up to 22.5 degrees either way. options.A,
   * B, C place the points directly.
   */
  function start(options) {
    const o = options || {};
    const u = o.u || [0.5, 0.5, 0.5];
    const jitter = (i) => (Math.PI / 4) * u[i] - Math.PI / 8;
    const angle = (3 * Math.PI) / 4 + jitter(0);
    const A = finite(o.A) ? copy(o.A) : {
      x: CENTER.x + START_DISTANCE * Math.cos(angle),
      y: CENTER.y + START_DISTANCE * Math.sin(angle),
    };
    const B = finite(o.B) ? projectToCircle(o.B) : pointOnCircle((5 * Math.PI) / 4 + jitter(1));
    const C = finite(o.C) ? projectToCircle(o.C) : pointOnCircle(TWO_PI + jitter(2));
    const flag = (key) => (typeof o[key] === "boolean" ? o[key] : true);
    return settle({
      A, B, C,
      showNames: flag("showNames"),
      showArcs: flag("showArcs"),
      showAngles: flag("showAngles"),
      moves: 0,
      explored: false,
    });
  }

  const TOGGLES = { names: "showNames", arcs: "showArcs", angles: "showAngles" };
  const PRESETS = ["onCircle", "tangent", "diameter"];

  /** The moves open from this position. */
  function legalMoves(state) {
    return [
      ...["A", "B", "C"].map((which) => ({ type: "point", which, point: copy(state[which]) })),
      ...Object.keys(TOGGLES).map((which) => ({ type: "toggle", which, value: !state[TOGGLES[which]] })),
      ...PRESETS.map((which) => ({ type: "preset", which })),
      { type: "new", u: [0.5, 0.5, 0.5] },
    ];
  }

  function dragPoint(state, m) {
    if (!["A", "B", "C"].includes(m.which) || !finite(m.point)) return null;
    if (m.which === "A") {
      let A = clampA(m.point);
      if (m.snap && Math.abs(dist(A, CENTER) - RADIUS) <= SNAP) A = projectToCircle(A);
      return { ...state, A };
    }
    let P = projectToCircle(m.point);
    if (m.snap) {
      for (const T of tangentPoints(state.A)) if (dist(P, T) <= SNAP) P = T;
    }
    return { ...state, [m.which]: P };
  }

  /** A moved straight out from the circle if it is not outside it already. */
  function outsideA(A) {
    if (tangentPoints(A).length && dist(A, CENTER) > RADIUS + 12) return copy(A);
    const angle = dist(A, CENTER) < 1e-9 ? (3 * Math.PI) / 4 : angleOf(A);
    return clampA({
      x: CENTER.x + START_DISTANCE * Math.cos(angle),
      y: CENTER.y + START_DISTANCE * Math.sin(angle),
    });
  }

  function preset(state, which) {
    if (which === "onCircle") {
      // Straight out (or in) to the circle, then on round it until B and C are clear.
      let angle = dist(state.A, CENTER) < 1e-9 ? Math.PI / 2 : angleOf(state.A);
      for (let i = 0; i < 72; i++) {
        const A = pointOnCircle(angle);
        if (dist(A, state.B) > 20 && dist(A, state.C) > 20) return { ...state, A };
        angle += Math.PI / 36;
      }
      return null;
    }
    const A = outsideA(state.A);
    const [t0, t1] = tangentPoints(A);
    let B = dist(t0, state.B) <= dist(t1, state.B) ? t0 : t1;
    if (which === "diameter") {
      return { ...state, A, B, C: { x: 2 * CENTER.x - B.x, y: 2 * CENTER.y - B.y } };
    }
    // If line AC already touches at that very point, take the other tangent.
    if (dist(secant(A, state.C)[0], B) < TANGENT * 4) B = B === t0 ? t1 : t0;
    return { ...state, A, B };
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      next = dragPoint(state, m);
    } else if (m.type === "toggle") {
      const key = TOGGLES[m.which];
      if (key) next = { ...state, [key]: typeof m.value === "boolean" ? m.value : !state[key] };
    } else if (m.type === "preset") {
      if (PRESETS.includes(m.which)) next = preset(state, m.which);
    } else if (m.type === "new") {
      const u = m.u;
      if (Array.isArray(u) && u.length === 3 && u.every((v) => v >= 0 && v <= 1)) {
        const fresh = start({ u });
        next = { ...state, A: fresh.A, B: fresh.B, C: fresh.C };
      }
    }
    if (!next) return null;
    return settle({ ...next, moves: (state.moves || 0) + 1, explored: true });
  }

  /** A picture has no win or loss: it counts as explored once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, RADIUS, MARGIN,
    start, legalMoves, move, result, compute, points,
    projectToCircle, pointOnCircle, tangentPoints, clampA,
  };
})();

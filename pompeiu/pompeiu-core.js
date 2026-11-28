"use strict";

/*
 * Pompeiu — the geometry behind Alexander Bogomolny's Java applet Pompeiu.
 * The live cut-the-knot page (Curriculum/Geometry/Pompeiu.shtml) now shows a
 * GeoGebra picture; an archived 2013 snapshot embeds the Java applet twice
 * (ShowNames 0 and 1) at 400 by 400. The applet's own getParameterInfo calls
 * 400 by 250 optimal, which is the board used here.
 *
 * The applet puts A, B, C at angles 0, 120 and 240 degrees on a circle of
 * radius min(width, height)/4 about (width/2, height/2 - 20), and P at the
 * centroid shifted 20 pixels to the right. Each redraw rotates A and P by
 * +60 degrees about B (GeoSDoub.Rotate with sign 1), producing A' and P'.
 * The rotation sends C to A, so AP' = CP, BP' = BP and PP' = BP; therefore
 * the sides of triangle APP' are exactly AP, BP and CP (Pompeiu's theorem).
 * P can be dragged freely; when it lands on the circumcircle the triangle
 * flattens and the longest of the three lengths is the sum of the other two
 * (van Schooten's theorem).
 *
 * The circumcircle is built once in init() and never rebuilt: moving A, B or
 * C leaves the orange circle where it started. That is a faithful quirk.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data so the page and the tutor can share them.
 * Rotate, Intersect and FindCircumcenter are transcribed from the bytecode.
 */

const PompeiuCore = (() => {
  // The applet's getParameterInfo: WIDTH 400 "(400 seems optimal)", HEIGHT 250.
  const WIDTH = 400;
  const HEIGHT = 250;
  // PointIsEligible: x > rect.x + 2, y > rect.y, x < width, y < height - 2.
  const MIN_X = 2;
  const MIN_BOTTOM = 2;
  const EDGE = 1e-6;
  // PompeiuCanvas.Compute: GeoSDoub.Rotate(B, A|P, Math.PI/3, 1).
  const TURN = Math.PI / 3;
  // init: angles 0, 2*Math.PI/3, 2*(2*Math.PI/3) for A, B, C.
  const STEP = (2 * Math.PI) / 3;

  const HANDLES = ["A", "B", "C", "P"];
  const TOGGLES = ["names", "hint1", "hint2"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const lerp = (p, q, t) => ({ x: (1 - t) * p.x + t * q.x, y: (1 - t) * p.y + t * q.y });

  /** GeoSDoub.Rotate(pivot, point, angle, sign), in raw (y-down) coordinates. */
  function rotate(pivot, point, angle, sign) {
    const s = sign === undefined ? 1 : sign;
    const c = Math.cos(angle), sn = Math.sin(angle);
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    return {
      x: pivot.x + c * dx - s * sn * dy,
      y: pivot.y + s * sn * dx + c * dy,
    };
  }

  /** GeoSDoub.Intersect(p, q, r, s): |det| < 1 means NaN, as in the applet. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /**
   * GetCircumcircle(A,B,C): GeoSDoub.FindCircumcenter via the two
   * perpendicular bisectors, then the mean of its three distances as radius.
   */
  function circumcircle(A, B, C) {
    const M1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const M2 = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
    const N1 = { x: M1.x + B.y - A.y, y: M1.y - (B.x - A.x) };
    const N2 = { x: M2.x + C.y - B.y, y: M2.y - (C.x - B.x) };
    const center = intersect(M1, N1, M2, N2);
    const radius = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
    return { center, radius };
  }

  /** The opening triangle and P, straight from PompeiuCanvas.init(). */
  function opening() {
    const halfW = WIDTH / 2;
    const halfH = HEIGHT / 2 - 20;
    const r = Math.min(WIDTH, HEIGHT) / 4;
    const corners = [0, STEP, 2 * STEP].map((a) => ({
      x: halfW + r * Math.cos(a),
      y: halfH + r * Math.sin(a),
    }));
    const A = corners[0], B = corners[1], C = corners[2];
    const P = { x: (A.x + B.x + C.x) / 3 + 20, y: (A.y + B.y + C.y) / 3 };
    return { A, B, C, P };
  }

  function eligible(p) {
    return finite(p) && p.x > MIN_X && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - MIN_BOTTOM;
  }

  /** Geom's keyboard clamp; keeps a point inside PointIsEligible's region. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - MIN_BOTTOM - EDGE, Math.max(MIN_X + EDGE, p.x)),
      y: Math.min(HEIGHT - MIN_BOTTOM - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** The position a new picture starts from; options are for the logic test. */
  function start(options) {
    const o = options || {};
    const p = opening();
    for (const name of HANDLES) {
      if (finite(o[name])) p[name] = clampPoint(o[name]);
    }
    // The circle belongs to the picture as it was first drawn; dragging a
    // corner later does not move it (the applet rebuilds it only in init).
    const circle = circumcircle(p.A, p.B, p.C);
    return {
      ...p,
      circle,
      names: o.names === undefined ? true : !!o.names,
      hint1: !!o.hint1,
      hint2: !!o.hint2,
      moves: 0,
      explored: false,
    };
  }

  /** GeoSDoub.ComputeAngle(v, p, q): the angle at v, in radians. */
  function angle(v, p, q) {
    if (!finite(v) || !finite(p) || !finite(q)) return NaN;
    const a = dist(v, p), b = dist(v, q), c = dist(p, q);
    if (!a || !b) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b))));
  }

  /** Everything that is drawn, and the measurements the page talks about. */
  function compute(state) {
    const Ap = rotate(state.B, state.A, TURN, 1);
    const Pp = rotate(state.B, state.P, TURN, 1);
    const lengths = {
      AP: dist(state.A, state.P),
      BP: dist(state.B, state.P),
      CP: dist(state.C, state.P),
    };
    const sides = [lengths.AP, lengths.BP, lengths.CP];
    const longest = Math.max(...sides);
    // Positive slack means a genuine triangle; zero is van Schooten's case.
    const slack = longest - (sides.reduce((a, b) => a + b, 0) - longest);
    const circleOk = finite(state.circle.center) && Number.isFinite(state.circle.radius) &&
      state.circle.radius > 0;
    const radial = circleOk ? Math.abs(dist(state.P, state.circle.center) - state.circle.radius) : NaN;
    const centroid = {
      x: Math.round((state.A.x + state.B.x + state.C.x) / 3),
      y: Math.round((state.A.y + state.B.y + state.C.y) / 3),
    };
    const collinear = Math.abs(cross(sub(state.P, state.A), sub(Pp, state.A)));
    return {
      Ap, Pp, centroid, lengths, sides, longest, slack, radial,
      // A pointer on a phone lands within a fraction of a board unit; the
      // drawn circle is a stroke, so treat that as "on" for the status line.
      onCircle: circleOk && radial < 0.5,
      collinear: collinear < 1e-6 * Math.max(1, dist(state.A, Pp) * dist(state.A, state.P)),
      collinearCross: collinear,
      angleApPB: angle(Pp, state.A, state.B),
      angleAPB: angle(state.P, state.A, state.B),
      circleOk,
    };
  }

  /** The twelve segments Draw() lays down, in the applet's own order. */
  function segments(s) {
    const g = compute(s);
    return [
      ["tri", s.A, s.B], ["tri", s.B, s.C], ["tri", s.C, s.A],
      ["spoke", s.P, s.A], ["spoke", s.P, s.B], ["spoke", s.P, s.C],
      ["pompeiu", s.A, g.Ap], ["aux", s.B, g.Ap],
      ["pompeiu", s.P, g.Pp], ["aux", g.Pp, g.Ap],
      ["pompeiu", g.Pp, s.A], ["aux", g.Pp, s.B],
    ];
  }

  /** The five tick marks of ShowHint2 (LineID.Mark), in bytecode order. */
  function hintMarks(s, g) {
    return [
      { id: 1, a: s.A, b: s.P },
      { id: 2, a: s.B, b: s.P },
      { id: 2, a: g.Pp, b: s.P },
      { id: 3, a: g.Pp, b: s.A },
      { id: 3, a: s.C, b: s.P },
    ];
  }

  /** The eight angle arcs of ShowHint1, in bytecode order. */
  function hintAngles(s, g) {
    return [
      [s.A, s.B, s.C], [s.B, s.C, s.A], [s.C, s.A, s.B],
      [s.A, s.B, g.Ap], [s.B, g.Ap, s.A], [g.Ap, s.A, s.B],
      [s.P, g.Pp, s.B], [g.Pp, s.P, s.B],
    ];
  }

  /** The moves a player can make: four drags, three toggles and a new picture. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...TOGGLES.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /**
   * A drag, a checkbox toggle or a new picture. A drag outside PointIsEligible
   * is refused, exactly as the applet's mouse handlers refuse it.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !eligible(m.point)) return null;
      next = { ...state, [m.name]: { x: m.point.x, y: m.point.y } };
      // Deliberately no circle recompute: only init() builds the circle.
    } else if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name)) return null;
      next = { ...state, [m.name]: !state[m.name] };
    } else if (m.type === "reset") {
      const fresh = start({
        names: state.names, hint1: state.hint1, hint2: state.hint2,
      });
      next = fresh;
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win; it counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MIN_X, MIN_BOTTOM, EDGE, TURN, STEP, HANDLES, TOGGLES,
    start, opening, compute, segments, hintMarks, hintAngles, legalMoves, move,
    result, rotate, intersect, circumcircle, angle, dist, finite, eligible,
    clampPoint, sub, dot, cross, lerp,
  };
})();

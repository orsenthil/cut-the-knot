"use strict";

/*
 * Pythagoras' Theorem Solely By Sliding — Alexander Bogomolny's applet
 * Pyth69PWW (cut-the-knot.org/pythagoras/Pyth69PWW.shtml; the live page still
 * embeds the Java applet and its text is only three sentences). The proof was
 * suggested by Kevin "Starfox" Arima.
 *
 * A right triangle ABC is drawn with its right angle at C. Squares are built
 * on all three sides. Three copies of ABC are coloured yellow, pink and blue:
 * at first they lie against the two shorter sides and inside the hypotenuse
 * square; after a slide they lie against the other edges. Each copy moves by
 * one rigid translation, so its shape never changes. The surrounding pentagon
 * is (two leg squares + three copies) at one end of the slide and
 * (hypotenuse square + the same three copies) at the other, which is exactly
 * the identity a² + b² = c².
 *
 * The bytecode's own quirks are kept: GeoSDoub.Intersect treats |det| < 1 as
 * "parallel", C is dragged on the circumcircle of A, B, C, and dragging A or
 * B reconstructs C from the remembered angle at A. An orientation flip swaps
 * A and B. There is no win or loss: a picture counts as explored once the
 * player moves a handle, presses Move, or changes an option.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, Pyth69PWWCore, so a bare <script> loads it in the page and
 * porting/check-pyth-69-pww.mjs loads it in Node. Positions are plain data.
 */

const Pyth69PWWCore = (() => {
  // The live page uses WIDTH=450, HEIGHT=400; the south panel takes 22px, so
  // the canvas the applet's init() sees is 450 x 378. getParameterInfo says
  // "400 will do" by "300 will do" for the optional BCOLOR/FCOLOR colours.
  const WIDTH = 450;
  const HEIGHT = 378;
  const ANGLE_A = Math.PI / 6;       // the applet's constructor: 30 degrees
  const HALF_PI = Math.PI / 2;
  const PARALLEL_EPS = 1;            // GeoSDoub.Intersect: |det| < 1 is NaN
  const EDGE = 2;                    // keep a handle just inside the canvas
  const COLOURS = ["yellow", "pink", "bluish"];
  const TRIANGLE_NAMES = ["yellow", "pink", "bluish"];

  // Complete=1 is an applet parameter, not a page control; the live page does
  // not set it. It changes the opening triangle and draws A-B-Cr in blue.
  const OPEN = {
    plain: { A: { x: WIDTH / 3.8, y: (HEIGHT * 7) / 8 }, B: { x: WIDTH - WIDTH / 3.8, y: (HEIGHT * 7) / 8 } },
    complete: { A: { x: WIDTH / 3, y: (HEIGHT * 3) / 4 }, B: { x: (WIDTH * 2) / 3, y: (HEIGHT * 3) / 4 } },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Rotate(p, q, theta, dir): rotate q about p, screen y points down. */
  function rotate(p, q, theta, dir) {
    const co = Math.cos(theta), si = Math.sin(theta);
    return {
      x: p.x + co * (q.x - p.x) - dir * si * (q.y - p.y),
      y: p.y + dir * si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /** GeoSDoub.Intersect: two lines by their coefficients; |det| < 1 means NaN. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p, a, b): foot of the perpendicular, unclamped. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
    const d = sub(b, a);
    const t = dot(sub(p, a), d) / dot(d, d);
    return add(a, mul(d, t));
  }

  /** GeoSDoub.ComputeAngle(p, q, r): the angle at p (law of cosines). */
  function computeAngle(p, q, r) {
    const num = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / 2;
    return Math.acos(num / (dist(p, q) * dist(p, r)));
  }

  /** GeoSDoub.FindOrientation: 1 when A-B-C turns left, -1 otherwise. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.FindCircumcenter, including the |det| < 1 parallel cut-off. */
  function circumcenter(a, b, c) {
    const ab = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const bc = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p = { x: ab.x + (b.y - a.y), y: ab.y - (b.x - a.x) };
    const q = { x: bc.x + (c.y - b.y), y: bc.y - (c.x - b.x) };
    return intersect(ab, p, bc, q);
  }

  /** The circumcircle the applet uses to restrict a drag of C. */
  function circumcircle(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!finite(o)) return null;
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return { centre: o, radius: r };
  }

  /** GeoSDoub.Intersect(A, S1, B, S2) from ComputeC: C keeps a right angle at C. */
  function computeC(a, b, angleAtA) {
    const s1 = rotate(a, b, angleAtA, -1);
    const s2 = rotate(b, a, HALF_PI - angleAtA, 1);
    return intersect(a, s1, b, s2);
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /**
   * Every point of Compute(): the three outer square corners (Ap/Bp on AB,
   * Aq/Cq on BC, Bq/Cp on CA), the two perpendicular feet M, Mp and the
   * crossing Mq of the two outer square edges. Cr is the fourth corner of the
   * A-C-B rectangle, used when Complete=1.
   */
  function geometry(s) {
    const { A, B, C } = s;
    const Cq = rotate(B, C, HALF_PI, 1);
    const Aq = rotate(C, B, HALF_PI, -1);
    const Bq = rotate(C, A, HALF_PI, 1);
    const Cp = rotate(A, C, HALF_PI, -1);
    const Ap = rotate(B, A, HALF_PI, 1);
    const Bp = rotate(A, B, HALF_PI, -1);
    const M = nearestPoint(C, A, B);
    const Mp = nearestPoint(C, Ap, Bp);
    const Mq = intersect(Cp, Bq, Aq, Cq);
    const Cr = { x: A.x + B.x - C.x, y: A.y + B.y - C.y };
    return { Cq, Aq, Bq, Cp, Ap, Bp, M, Mp, Mq, Cr,
      noDraw: !finite(C) || !finite(Mq) };
  }

  /** The three triangles exactly as Compute()/Step() build them. */
  function triangleSet(s, moveIn) {
    const g = geometry(s);
    if (moveIn) {
      return [
        { name: "yellow", V: [s.C, g.Aq, g.Mq], Target: [s.B, g.Cq, g.Ap] },
        { name: "pink", V: [s.C, g.Bq, g.Mq], Target: [s.A, g.Cp, g.Bp] },
        { name: "bluish", V: [s.A, s.B, s.C], Target: [g.Bp, g.Ap, g.Mq] },
      ];
    }
    return [
      { name: "yellow", V: [s.B, g.Cq, g.Ap], Target: [s.C, g.Aq, g.Mq] },
      { name: "pink", V: [s.A, g.Cp, g.Bp], Target: [s.C, g.Bq, g.Mq] },
      { name: "bluish", V: [g.Bp, g.Ap, g.Mq], Target: [s.A, s.B, s.C] },
    ];
  }

  /** SlidingTriangle.Move: one linear interpolation, t = IStep/MStep. */
  function slideAt(anim, step) {
    const t = step / anim.mstep;
    return anim.triangles.map((tri) => tri.V.map((p, i) => ({
      x: p.x + t * (tri.Target[i].x - p.x),
      y: p.y + t * (tri.Target[i].y - p.y),
    })));
  }

  /** The plain-data opening position of the applet, with optional overrides. */
  function start(options) {
    const o = options || {};
    const complete = o.complete === true;
    const opening = complete ? OPEN.complete : OPEN.plain;
    const A = finite(o.A) ? clampPoint(o.A) : { ...opening.A };
    const B = finite(o.B) ? clampPoint(o.B) : { ...opening.B };
    const angle = Number.isFinite(o.angle) ? o.angle : ANGLE_A;
    const s = {
      A, B, C: computeC(A, B, angle), angle,
      moveIn: true, running: false, step: 0, mstep: -1, anim: null,
      showNames: o.showNames === true, complete,
      moves: 0, explored: false,
    };
    return s;
  }

  /** Lengths a = BC, b = AC, c = AB, triangle area and the frame's area. */
  function polygonArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      sum += cross(points[i], points[(i + 1) % points.length]);
    }
    return Math.abs(sum) / 2;
  }

  /** The pentagon A-B-Cq-Mq-Cp drawn by Draw() as the picture's frame. */
  function frame(s) {
    const g = geometry(s);
    return [s.A, s.B, g.Cq, g.Mq, g.Cp];
  }

  function facts(s) {
    const g = geometry(s);
    const a = dist(s.B, s.C), b = dist(s.A, s.C), c = dist(s.A, s.B);
    return {
      a, b, c,
      triangleArea: polygonArea([s.A, s.B, s.C]),
      squareLegs: a * a + b * b,
      squareHyp: c * c,
      frameArea: polygonArea(frame(s)),
      rightDot: dot(sub(s.A, s.C), sub(s.B, s.C)),
      noDraw: g.noDraw,
    };
  }

  function legalMoves(state) {
    return [
      ...["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] })),
      { type: "move" }, { type: "tick" }, { type: "stop" },
      { type: "toggle", option: "showNames" },
      { type: "toggle", option: "complete" },
      { type: "reset" },
    ];
  }

  /**
   * Apply a move and return a new position, or null when it is not allowed.
   * Dragging C reads the new angle at A; dragging A or B keeps the old one.
   * A, B and C are always put back into the applet's chosen orientation.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      let p = clampPoint(m.point);
      if (!p) return null;
      if (m.name === "C") {
        const circle = circumcircle(state.A, state.B, state.C);
        if (circle && circle.radius > 0) {
          const u = sub(p, circle.centre);
          const len = Math.hypot(u.x, u.y);
          if (len > 0) p = add(circle.centre, mul(u, circle.radius / len));
        }
      }
      next = { ...state, [m.name]: p };
      if (m.name === "C") {
        next.angle = computeAngle(next.A, next.B, next.C);
      } else {
        next.C = computeC(next.A, next.B, next.angle);
      }
      if (orientation(next.A, next.B, next.C) === 1) {
        const t = next.A;
        next.A = next.B;
        next.B = t;
      }
    } else if (m.type === "move") {
      if (state.running) return null;
      const triangles = triangleSet(state, state.moveIn);
      const reversed = triangleSet(state, !state.moveIn);
      next = {
        ...state,
        moveIn: !state.moveIn,
        running: true,
        step: 0,
        mstep: Math.floor(dist(state.A, state.B) / 4), // (int)(|AB|/4)
        anim: {
          mstep: Math.floor(dist(state.A, state.B) / 4),
          triangles: triangles.map((tri, i) => ({ V: tri.V, Target: reversed[i].V })),
        },
      };
    } else if (m.type === "tick") {
      if (!state.running) return null;
      const step = state.step + 1;
      next = { ...state, step, running: step <= state.mstep };
      if (!next.running) next.anim = null; // Step finally clears SPara's work
    } else if (m.type === "stop") {
      // mousePressed on empty canvas calls Reset(): stop, no re-enable of Move.
      next = { ...state, running: false, step: 0, mstep: -1, anim: null };
    } else if (m.type === "toggle") {
      if (!["showNames", "complete"].includes(m.option)) return null;
      next = m.option === "complete"
        // Changing this applet parameter is like reloading with the other
        // value: the opening triangle and the 30-degree angle come back.
        ? start({ complete: !state.complete, showNames: state.showNames })
        : { ...state, showNames: !state.showNames };
    } else if (m.type === "reset") {
      // There is no Reset in the applet; this restores the opening picture,
      // keeping the two switches as the other illustrated ports do.
      next = start({ complete: state.complete, showNames: state.showNames });
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it is done as soon as it is explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, ANGLE_A, HALF_PI, PARALLEL_EPS, EDGE, OPEN, COLOURS, TRIANGLE_NAMES,
    add, sub, mul, dot, cross, sqDist, dist, finite, clampPoint,
    rotate, intersect, nearestPoint, computeAngle, orientation, circumcenter, circumcircle,
    computeC, geometry, triangleSet, slideAt, frame, polygonArea, facts,
    start, legalMoves, move, result,
  };
})();

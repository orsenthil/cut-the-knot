"use strict";

/*
 * Pythagoras' Theorem By Sheer Shearing — Alexander Bogomolny's applet
 * PyhtI47PWW (https://www.cut-the-knot.org/pythagoras/PyhtI47PWW.shtml).
 * The live page still embeds the Java applet, with the same Proof 69 text.
 *
 * A right triangle ABC has its hypotenuse AB horizontal at the bottom and its
 * right angle at C. Squares are drawn on all three sides. Pressing Move shears
 * the square on each leg into a parallelogram on the same leg and between the
 * same parallels (Euclid I.35), then shears the parallelograms into the two
 * rectangles that tile the square on the hypotenuse. Further presses reverse
 * the journey: squares -> parallelograms -> rectangles -> parallelograms ->
 * squares, for ever. Dragging A or B rebuilds the triangle with the same angle
 * at A; dragging C keeps C on its circumcircle and changes that angle.
 *
 * Every routine below is transcribed from PyhtI47PWWCanvas, its SlidingPara
 * inner class, PyhtI47PWWPanel and the GeoSDoub helpers they call. In
 * particular Rotate(p,q,angle,flag) turns q about p; Intersect returns NaN
 * when |determinant| < 1; NearestPoint has the applet's 0.1² "already there"
 * shortcut; FindOrientation counts a zero cross product as -1. The Move button
 * is disabled for 21 twenty-millisecond thread ticks (t = IStep/MStep, with
 * MStep = 20), and the panel's Up flag alternates Step1 and Step2 while Step2
 * flips MoveIn.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */

const PyhtI47PWWCore = (() => {
  // The page embeds the applet at 450 by 400. Canvas.init places A at
  // (width/3.8, height*7/8) and B at (width - width/3.8, height*7/8);
  // AngleA starts at 0.5235987755982988 radians (30 degrees).
  const WIDTH = 450;
  const HEIGHT = 400;
  const ANGLE_A = 0.5235987755982988;
  const QUARTER = 1.5707963267948966;
  const HALF_PI_PARALLEL = 1;     // GeoSDoub.Intersect's pixel-scale cutoff
  const STEPS = 20;               // SlidingPara.MStep
  const EDGE = 10;                // presentation clamp for the three handles

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const nanPoint = () => ({ x: NaN, y: NaN });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerpPoint = (p, q, t) => ({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
  const area = (points) => {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
      twice += cross(points[i], points[(i + 1) % points.length]);
    }
    return Math.abs(twice) / 2;
  };

  /** GeoSDoub.Rotate(p,q,angle,flag): q turns about p, flag reverses the sense. */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    return {
      x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
      y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < HALF_PI_PARALLEL) return nanPoint();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,a,b), including the SqDist(a,p) < 0.1 shortcut. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.FindOrientation: cross > 0 is +1, zero and negative are -1. */
  const orientation = (a, b, c) => (cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1);

  /** GeoSDoub.ComputeAngle(a,b,c): the angle at a (law of cosines). */
  function computeAngle(a, b, c) {
    const num = sqDist(a, b) + sqDist(a, c) - sqDist(b, c);
    const den = 2 * dist(a, b) * dist(a, c);
    return Math.acos(clamp(num / den, -1, 1));
  }

  /** GeoSDoub.FindCircumcenter via two rotated midpoint normals. */
  function circumcenter(a, b, c) {
    const midAB = scale(add(a, b), 0.5);
    const midBC = scale(add(b, c), 0.5);
    const n1 = {
      x: midAB.x + b.y - a.y,
      y: midAB.y - (b.x - a.x),
    };
    const n2 = {
      x: midBC.x + c.y - b.y,
      y: midBC.y - (c.x - b.x),
    };
    return intersect(midAB, n1, midBC, n2);
  }

  /** PyhtI47PWWCanvas.ComputeC: the right triangle with angle ANGLE at A. */
  function computeC(a, b, angle) {
    const armA = rotate(a, b, angle, -1);
    const armB = rotate(b, a, QUARTER - angle, 1);
    return intersect(a, armA, b, armB);
  }

  /** All the points PyhtI47PWWCanvas.Compute builds from A, B and C. */
  function compute(state) {
    const A = copy(state.A), B = copy(state.B);
    // The applet keeps C as a field: ComputeC only runs when A or B is
    // dragged. After dragging C itself the displayed C is the one on the
    // circumcircle, so use the saved point rather than rebuilding it.
    const C = state.C ? copy(state.C) : computeC(A, B, state.angle);
    const Ap = rotate(B, A, QUARTER, 1);
    const Bp = rotate(A, B, QUARTER, -1);
    const Cq = rotate(B, C, QUARTER, 1);
    const Aq = rotate(C, B, QUARTER, -1);
    const Bq = rotate(C, A, QUARTER, 1);
    const Cp = rotate(A, C, QUARTER, -1);
    const M = nearestPoint(C, A, B);
    const Mp = nearestPoint(C, Ap, Bp);
    const Mq = intersect(Cp, Bq, Aq, Cq);
    // NoDraw in the applet only tests C; a nearly parallel pair of far edges
    // makes Mq NaN and leaves the middle slide invisible instead.
    const noDraw = !finite(C);
    const midValid = finite(Mq);

    // The applet's three quadrilateral configurations. Compute calls
    // SetColor(Yellow) then SetColor(Pink), so shape 0 (on leg BC) is
    // yellow and shape 1 (on leg AC) is pink.
    const outer = [[B, C, Aq, Cq], [A, C, Bq, Cp]];
    const mid = [[B, C, Mq, Ap], [A, C, Mq, Bp]];
    const inner = [[B, M, Mp, Ap], [A, M, Mp, Bp]];

    return {
      A, B, C, Ap, Bp, Aq, Bq, Cp, Cq, M, Mp, Mq, noDraw, midValid,
      outer, mid, inner,
      squares: [[A, B, Ap, Bp], outer[0], outer[1]],
      triangle: [A, B, C],
      area: {
        hyp: sqDist(A, B),
        legB: area(outer[0]),
        legA: area(outer[1]),
        midB: area(mid[0]),
        midA: area(mid[1]),
        rectB: area(inner[0]),
        rectA: area(inner[1]),
      },
    };
  }

  /** The shape pair on screen now: fixed at the start, sliding after Move. */
  function shapes(state) {
    const g = compute(state);
    if (state.step < 0 || !state.anim) return g.outer;
    const t = Math.min(state.istep, STEPS) / STEPS;
    return state.anim.from.map((quad, i) =>
      quad.map((p, k) => lerpPoint(p, state.anim.to[i][k], t)));
  }

  /** The opening picture, exactly as PyhtI47PWWCanvas.init builds it. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const A = { x: width / 3.8, y: (height * 7) / 8 };
    const B = { x: width - A.x, y: A.y };
    return {
      A, B,
      C: computeC(A, B, ANGLE_A),
      angle: ANGLE_A,
      step: -1,            // -1 before the first Move; then 0,1,2,3 round the cycle
      istep: 0,            // SlidingPara IStep: Move runs while IStep <= MStep
      moveIn: true,        // PyhtI47PWWCanvas's MoveIn flag
      up: true,            // PyhtI47PWWPanel's Up flag
      anim: null,          // frozen from/to quads for the current slide
      showNames: false,    // the applet's "Show names" checkbox
      explored: false,
      roundTrips: 0,
    };
  }

  /** Reset restores the opening picture but keeps the Show names choice. */
  function reset(state) {
    const fresh = start();
    fresh.showNames = state.showNames;
    return fresh;
  }

  /** True while the applet's thread keeps the Move button disabled. */
  const busy = (state) => state.step >= 0 && state.istep <= STEPS;

  /**
   * One "Move" press. Panel.actionPerformed alternates Step1 and Step2 with
   * Up; Step1 starts from the outer or inner pair according to MoveIn, Step2
   * starts from the middle pair and flips MoveIn after choosing its target.
   */
  function pressMove(state) {
    if (busy(state)) return state;
    const g = compute(state);
    const step = state.up ? (state.moveIn ? 0 : 2) : (state.moveIn ? 1 : 3);
    const from = step === 0 ? g.outer : step === 1 ? g.mid : step === 2 ? g.inner : g.mid;
    const to = step === 0 || step === 2 ? g.mid : step === 1 ? g.inner : g.outer;
    const next = Object.assign({}, state, {
      step,
      istep: 0,
      anim: { from: from.map((q) => q.map(copy)), to: to.map((q) => q.map(copy)) },
      up: !state.up,
      moveIn: step === 1 ? false : step === 3 ? true : state.moveIn,
      explored: true,
      roundTrips: state.roundTrips + (step === 3 ? 1 : 0),
    });
    return next;
  }

  /** One thread tick: ComputeMove, then IStep++. */
  function tick(state) {
    if (!busy(state)) return state;
    return Object.assign({}, state, { istep: state.istep + 1 });
  }

  /** Drag handling from UpgradePoints: C rides on its circumcircle. */
  function pointAt(state, name, requested) {
    const p = {
      x: clamp(requested.x, EDGE, WIDTH - EDGE),
      y: clamp(requested.y, EDGE, HEIGHT - EDGE),
    };
    const A = copy(state.A), B = copy(state.B);
    let next = Object.assign({}, state);
    if (name === "A" || name === "B") {
      if (name === "A") next.A = p;
      else next.B = p;
      // UpgradePoints calls ComputeC after moving A or B.
      const C = computeC(next.A, next.B, state.angle);
      next.C = C;
    } else if (name === "C") {
      // mousePressed restricted C to the circle from GetCircle(A,B,C).
      const g = compute(state);
      const centre = circumcenter(A, B, g.C);
      const radius = finite(centre)
        ? (dist(centre, A) + dist(centre, B) + dist(centre, g.C)) / 3
        : 0;
      let C = p;
      if (radius > 0 && sqDist(centre, p) > 1e-12) {
        const u = sub(p, centre);
        const k = radius / Math.hypot(u.x, u.y);
        C = { x: centre.x + u.x * k, y: centre.y + u.y * k };
      }
      next.C = C;
      next.angle = computeAngle(A, C, B);
    }
    // UpgradePoints finally swaps A and B if FindOrientation(A,B,C) == 1.
    if (orientation(next.A, next.B, next.C) === 1) {
      const tmp = next.A;
      next.A = next.B;
      next.B = tmp;
    }
    next.explored = true;
    return next;
  }

  /**
   * Apply one plain-data action. Refused actions return the same position.
   * "tick" is called by the page's animation frame while Move is busy.
   */
  function move(state, action) {
    if (!state || !action) return state;
    switch (action.type) {
      case "move": return pressMove(state);
      case "tick": return tick(state);
      case "point": {
        if (!["A", "B", "C"].includes(action.name) || !finite(action.point)) return state;
        return pointAt(state, action.name, action.point);
      }
      case "names": return Object.assign({}, state, { showNames: !!action.on, explored: true });
      case "reset": return reset(state);
      default: return state;
    }
  }

  /** The record only needs to know that an illustration has been explored. */
  const result = (state) => (state.explored ? "done" : null);

  /** Words for the status line: the computer here is the geometry itself. */
  function describe(state) {
    const g = compute(state);
    let text;
    if (state.step < 0) {
      text = "Two colored squares stand on the legs of the right triangle. Press Move to slide them.";
    } else if (state.step === 0) {
      text = busy(state)
        ? "Shearing: each leg square is sliding into a parallelogram on the same base and between the same parallels, so its area is unchanged."
        : "The leg squares have become parallelograms with exactly the same areas.";
    } else if (state.step === 1) {
      text = busy(state)
        ? "Sliding inward: the two parallelograms are becoming the two rectangles inside the square on the slanted side."
        : "The two rectangles now fill the square on the slanted side: a² + b² = c².";
    } else if (state.step === 2) {
      text = busy(state)
        ? "Sliding back out through the same-area parallelograms."
        : "Back to the two parallelograms on the legs.";
    } else {
      text = busy(state)
        ? "The parallelograms are returning to the original leg squares."
        : "Back to the two leg squares. A full round trip is complete.";
    }
    if (g.noDraw) text += " A line has run off the board; press Reset.";
    if (state.showNames) text += " Names are shown.";
    return text;
  }

  return {
    WIDTH, HEIGHT, ANGLE_A, STEPS, EDGE,
    start, reset, compute, shapes, busy, move, result, describe,
    rotate, intersect, nearestPoint, orientation, computeAngle,
    circumcenter, computeC, area, finite, copy, dist, sqDist, clamp,
  };
})();

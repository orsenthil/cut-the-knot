"use strict";

/*
 * Shearing and Translation in Pythagorean Pants — Alexander Bogomolny's
 * applet PythI47PWWUnfolded (https://www.cut-the-knot.org/pythagoras/PythI47PWWUnfolded.shtml).
 * The live page still embeds the Java applet at 450 by 400, with FCOLOR=000000
 * and BCOLOR=ffffff; its text calls this the unfolded variant of Proof 69 and
 * says to keep pressing Move.
 *
 * A right triangle ABC has its hypotenuse AB horizontal at the bottom and its
 * right angle at C. The two squares on the legs are drawn "unfolded": their
 * far corners are Aq, Cq, Bq and Cp, and the six black edges are A-Cp, Cp-Bq,
 * A-Aq, Aq-Cq, Cq-B and B-Bq. The square on the hypotenuse is A-B-Ap-Bp.
 * Pressing Move slides the two colored leg squares into parallelograms whose
 * top corners are As and Bs (the bytecode's Intersect puts them on Ap and Bp),
 * then into the two rectangles Ap-Mp-M-B and Bp-Mp-M-A inside the hypotenuse
 * square. The reverse slides return them. A and B rebuild the triangle at the
 * same angle at A; C is restricted to its circumcircle and changes that angle.
 *
 * Every routine here is transcribed from PythI47PWWUnfoldedCanvas, its
 * SlidingPara inner class, PythI47PWWUnfoldedPanel and the GeoSDoub helpers.
 * As in the bytecode: Rotate(p,q,angle,flag) turns q about p and flag reverses
 * the sense; Intersect returns NaN when |det| < 1; NearestPoint has the 0.1²
 * "already there" shortcut; FindOrientation counts a zero cross product as -1.
 * The panel's Up flag alternates Step1 and Step2, Step2 flips MoveIn, and the
 * Move button stays disabled for 21 thread ticks on the outward slides and
 * 41 on the inward slides (the applet's MStep is 20 or 40).
 *
 * This is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */

const PythI47PWWUnfoldedCore = (() => {
  // The live page embeds the applet at 450 by 400. Canvas.init puts A at
  // (width/2.5, height/2) and B at (width - width/2.5, height/2), unlike the
  // parent Proof 69 applet's (width/3.8, height*7/8). The opening angle at A
  // is 30 degrees in both.
  const WIDTH = 450;
  const HEIGHT = 400;
  const ANGLE_A = 0.5235987755982988;
  const QUARTER = 1.5707963267948966;
  const PARALLEL_CUTOFF = 1;   // GeoSDoub.Intersect's pixel-scale cutoff
  const OUT_TICKS = 20;        // Step1 with MoveIn, Step2 without it
  const IN_TICKS = 40;         // Step2 with MoveIn, Step1 without it
  const EDGE = 10;             // presentation clamp for the three handles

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
    if (Math.abs(det) < PARALLEL_CUTOFF) return nanPoint();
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
    const n1 = { x: midAB.x + b.y - a.y, y: midAB.y - (b.x - a.x) };
    const n2 = { x: midBC.x + c.y - b.y, y: midBC.y - (c.x - b.x) };
    return intersect(midAB, n1, midBC, n2);
  }

  /** Canvas.ComputeC: the right triangle with angle ANGLE_A at A. */
  function computeC(a, b, angle) {
    const armA = rotate(a, b, angle, -1);
    const armB = rotate(b, a, QUARTER - angle, 1);
    return intersect(a, armA, b, armB);
  }

  /** All the points Canvas.Compute builds from A, B and C. */
  function compute(state) {
    const A = copy(state.A), B = copy(state.B);
    // C is a field in the applet: ComputeC only runs when A or B is dragged.
    // After dragging C itself the displayed C is the one on the circumcircle.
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
    // The unfolded applet uses As/Bs where Proof 69 uses Ap/Bp. They land on
    // the same points, but here they really are intersections.
    const As = intersect(Ap, B, Mq, Cq);
    const Bs = intersect(Bp, A, Mq, Cp);
    const noDraw = !finite(C);
    const midValid = finite(Mq) && finite(As) && finite(Bs);

    // Compute calls SetColor(Yellow) then SetColor(Pink), so shape 0 is
    // yellow (on leg BC) and shape 1 is pink (on leg AC).
    const outer = [[B, C, Aq, Cq], [A, C, Bq, Cp]];
    const mid = [[B, C, Mq, As], [A, C, Mq, Bs]];
    // Step2's target and Step1's restart use the reversed corner order seen
    // in the bytecode; the resting rectangles use the Compute order.
    const innerSlide = [[Ap, Mp, M, B], [Bp, Mp, M, A]];
    const innerRest = [[B, M, Mp, Ap], [A, M, Mp, Bp]];

    return {
      A, B, C, Ap, Bp, Aq, Bq, Cp, Cq, M, Mp, Mq, As, Bs,
      noDraw, midValid,
      outer, mid, innerSlide, innerRest,
      squares: [[A, B, Ap, Bp]],
      // The six black edges of the unfolded Bride's Chair.
      unfold: [[A, Cp, Bq, B], [A, Aq, Cq, B]],
      guides: [[Aq, Mq], [Mq, Bq], [Mq, Mp], [A, Bs], [B, As]],
      dotNames: ["M", "Mp", "Mq", "Ap", "Aq", "Bp", "Bq", "Cp", "Cq", "As", "Bs"],
      triangle: [A, B, C],
      area: {
        hyp: sqDist(A, B),
        legB: area(outer[0]),
        legA: area(outer[1]),
        midB: area(mid[0]),
        midA: area(mid[1]),
        rectB: area(innerSlide[0]),
        rectA: area(innerSlide[1]),
      },
    };
  }

  /** The colored shapes on screen now: resting, or frozen during a slide. */
  function shapes(state) {
    const g = compute(state);
    if (!state.anim) return state.moveIn ? g.outer : g.innerRest;
    const t = state.mstep > 0 ? Math.min(state.istep, state.mstep) / state.mstep : 1;
    return state.anim.from.map((quad, i) =>
      quad.map((p, k) => lerpPoint(p, state.anim.to[i][k], t)));
  }

  /** The opening picture, exactly as Canvas.init builds it on the live page. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const A = { x: width / 2.5, y: height / 2 };
    const B = { x: width - A.x, y: A.y };
    return {
      A, B,
      C: computeC(A, B, ANGLE_A),
      angle: ANGLE_A,
      step: -1,            // -1 at rest; 0..3 round the Move cycle
      istep: 0,            // SlidingPara's thread counter
      mstep: 0,            // the 20 or 40 ticks this slide will take
      moveIn: true,        // Canvas.MoveIn
      up: true,            // Panel.Up: true calls Step1, false calls Step2
      anim: null,          // frozen from/to quads for the running slide
      showNames: false,    // the applet's "Show names" checkbox
      lastDrag: null,      // most recently dragged handle, for the status line
      explored: false,
      roundTrips: 0,
    };
  }

  /**
   * The applet's Reset is triggered by a click that misses every handle: it
   * drops SPara, stops the thread and clears IStep/MStep. It does not move A,
   * B or C and does not flip MoveIn, so the resting picture follows MoveIn.
   */
  function reset(state) {
    return Object.assign({}, state, {
      step: -1, istep: 0, mstep: -1, anim: null, lastDrag: null,
    });
  }

  /** True while the animation thread keeps the Move button disabled. */
  const busy = (state) => !!state.anim && state.istep <= state.mstep;

  /**
   * One Move press. The panel alternates Step1 and Step2 with Up; Step1
   * starts from the outer squares or the inner rectangles according to
   * MoveIn, Step2 starts from the middle parallelograms and flips MoveIn.
   */
  function pressMove(state) {
    if (busy(state)) return state;
    const g = compute(state);
    const step = state.up ? (state.moveIn ? 0 : 2) : (state.moveIn ? 1 : 3);
    const from = step === 0 ? g.outer : step === 2 ? g.innerSlide : g.mid;
    const to = step === 0 || step === 2 ? g.mid : step === 1 ? g.innerSlide : g.outer;
    const next = Object.assign({}, state, {
      step,
      istep: 0,
      mstep: step === 0 || step === 3 ? OUT_TICKS : IN_TICKS,
      anim: { from: from.map((q) => q.map(copy)), to: to.map((q) => q.map(copy)) },
      up: !state.up,
      moveIn: step === 1 ? false : step === 3 ? true : state.moveIn,
      explored: true,
      roundTrips: state.roundTrips + (step === 3 ? 1 : 0),
    });
    return next;
  }

  /** One thread tick: ComputeMove moves each quad, then IStep++. */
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
      const C = computeC(next.A, next.B, state.angle);
      next.C = C;
    } else if (name === "C") {
      // mousePressed restricted C to GetCircle(A,B,C)'s circumcircle.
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
    next.lastDrag = name;
    next.explored = true;
    return next;
  }

  /** Apply one plain-data action. Refused actions return the same position. */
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

  /** The record only needs to know that this illustration has been explored. */
  const result = (state) => (state.explored ? "done" : null);

  /** Words for the status line: the "computer" here is the geometry. */
  function describe(state) {
    const g = compute(state);
    let text;
    if (state.step < 0) {
      text = state.moveIn
        ? "The two colored squares stand on the legs of the right triangle. Press Move to slide them."
        : "The two rectangles wait inside the square on the slanted side. Press Move to slide them out.";
    } else if (state.step === 0) {
      text = busy(state)
        ? "Shearing: each leg square is sliding into a parallelogram on the same base and between the same parallels, so its area is unchanged."
        : "The leg squares have become parallelograms with exactly the same areas.";
    } else if (state.step === 1) {
      text = busy(state)
        ? "Sliding inward: the two parallelograms are becoming rectangles inside the square on the slanted side."
        : "The two rectangles now fill the square on the slanted side: a² + b² = c².";
    } else if (state.step === 2) {
      text = busy(state)
        ? "Sliding back out through the same-area parallelograms."
        : "Back to the two parallelograms on the legs.";
    } else {
      text = busy(state)
        ? "The parallelograms are returning to the unfolded leg squares."
        : "Back to the two leg squares. A full round trip is complete.";
    }
    if (state.lastDrag === "A" || state.lastDrag === "B") {
      text += " Point " + state.lastDrag + " moved; C was rebuilt so the angle at C stays a right angle.";
    } else if (state.lastDrag === "C") {
      text += " Point C moved around its circle; the angle at A is now " +
        Math.round((state.angle * 180) / Math.PI) + " degrees, and AC still meets BC at a right angle.";
    }
    if (g.noDraw) text += " A line has run off the board; press Reset.";
    if (state.showNames) text += " Names are shown.";
    return text;
  }

  return {
    WIDTH, HEIGHT, ANGLE_A, QUARTER, OUT_TICKS, IN_TICKS, EDGE,
    start, reset, compute, shapes, busy, move, result, describe,
    rotate, intersect, nearestPoint, orientation, computeAngle,
    circumcenter, computeC, area, finite, copy, dist, sqDist, clamp,
  };
})();

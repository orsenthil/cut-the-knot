"use strict";

/*
 * Mirror Sphere, from Alexander Bogomolny's applet MirrorSphere.
 *
 * An observer stands inside a spherical mirror. One blue dot is the eye on
 * the vertical diameter; the other is the spot on the sphere being stared at.
 * The applet draws the sight line from the eye to that spot, then follows the
 * spot around the sphere with the rule in DrawReflection: rotate the current
 * surface point about the centre by ComputeSignedAngle(previous, current,
 * centre) and take the second intersection of the joining chord with the
 * circle. Each new segment is tested against the observer's body segment; if
 * it crosses, the ray stops there. That closed path is the answer to the
 * page's question "a reflection, but of what?": for many (not all) choices it
 * comes back to the observer's own body.
 *
 * The Java geometry helpers (GeoSDoub, DoubCircle, DoubLine, CTKMoveableDoub)
 * are transcribed literally below, including their quirks: the signed angle
 * is negative on a left turn, the line intersection returns NaN when its
 * determinant is smaller than 1, and the crossing test uses "between" with a
 * one-unit horizontal/vertical tolerance.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, MirrorSphereCore, so the page loads it with
 * a plain <script> and porting/check-mirror-sphere.mjs loads it in Node. The
 * position is plain data (numbers and plain points), so it can be saved and
 * handed to the tutor as it is. Every setter returns a new position.
 */
const MirrorSphereCore = (() => {
  // The Java canvas is 400 by 250 ("400 seems optimal", "(250 seems optimal)").
  // Circle: centre (W/2, H/2), radius min(W, H) / 3. Body: bottom to top of
  // that circle. Head: DoubLine.CreateMidPoint(0.3) from Bottom to Top. The
  // gaze point starts at a random angle in [pi/2 - pi/10, pi/2 + pi/10]; we
  // use 80 degrees so the opening picture is the same on every visit.
  const WIDTH = 400;
  const HEIGHT = 250;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 3;
  const BOTTOM = { x: CENTER.x, y: CENTER.y + RADIUS };
  const TOP = { x: CENTER.x, y: CENTER.y - RADIUS };
  const HEAD_T = 0.3;
  const DEFAULT_ANGLE = (80 * Math.PI) / 180;
  const DEFAULT_MAX_IT = 500; // the applet's MaxIt parameter
  const MAX_IT_LIMIT = 1000; // page cap, so a redraw stays quick

  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  // GeoSDoub.SqDist / Dist / FindOrientation / ComputeSignedAngle.
  const sqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const dist = (a, b) => Math.sqrt(sqDist(a, b));
  function orientation(a, b, c) {
    const v = b.x * (c.y - a.y) + c.x * (a.y - b.y) + a.x * (b.y - c.y);
    return v > 0 ? 1 : -1;
  }
  function signedAngle(a, b, c) {
    const t = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2 / dist(a, b) / dist(a, c);
    return orientation(a, b, c) === 1 ? Math.acos(t) : -Math.acos(t);
  }

  // GeoSDoub.Rotate(p, c, angle, dir): dir = 1 is counter-clockwise in the
  // applet's y-down canvas because of the sign before the sin term.
  function rotate(p, c, angle, dir) {
    const co = Math.cos(angle), si = Math.sin(angle);
    return {
      x: c.x + co * (p.x - c.x) - dir * si * (p.y - c.y),
      y: c.y + dir * si * (p.x - c.x) + co * (p.y - c.y),
    };
  }

  // MirrorSphereCanvas.SecondPoint: where the chord from p1 towards p2 meets
  // the circle again. With p2 on the circle this is p2 itself, but the applet
  // recomputes it from the chord (and divides by zero if the points coincide).
  function secondPoint(p1, p2, c) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const t = (-2 * (dx * (p1.x - c.x) + dy * (p1.y - c.y))) / (dx * dx + dy * dy);
    return { x: p1.x + t * dx, y: p1.y + t * dy };
  }

  // GeoSDoub.Intersect(a,b,c,d), written in the applet's own determinants.
  // The threshold of 1 is deliberate: a near-parallel pair gives NaN.
  function intersect(a, b, c, d) {
    const l4 = a.y - b.y, l6 = b.x - a.x, l8 = a.x * b.y - a.y * b.x;
    const l10 = c.y - d.y, l12 = d.x - c.x, l14 = c.x * d.y - c.y * d.x;
    const l16 = l6 * l14 - l12 * l8;
    const l18 = l8 * l10 - l14 * l4;
    const l20 = l4 * l12 - l10 * l6;
    return Math.abs(l20) < 1
      ? { x: NaN, y: NaN }
      : { x: l16 / l20, y: l18 / l20 };
  }

  const vertical = (a, b) => Math.abs(a.x - b.x) < 1;
  const horizontal = (a, b) => Math.abs(a.y - b.y) < 1;

  // MirrorSphereCanvas.Between(a, b, c): is b strictly between a and c,
  // tested on x when a and c are nearly level and on y otherwise?
  function between(a, b, c) {
    return horizontal(a, c)
      ? (c.x - b.x) * (a.x - b.x) < 0
      : (c.y - b.y) * (a.y - b.y) < 0;
  }

  /** The point on the sphere at an angle measured as in the applet's init. */
  function onSphere(angle) {
    return { x: CENTER.x + RADIUS * Math.cos(angle), y: CENTER.y - RADIUS * Math.sin(angle) };
  }

  /** DoubLine.CreateMidPoint(t): m_1 * t + m_2 * (1 - t), m_1 = Bottom.
   *  The order of these two products matters at the centre: the Java cosine
   *  law there gives a tiny nonzero angle instead of exactly zero. */
  function onBody(t) {
    return {
      x: BOTTOM.x * t + TOP.x * (1 - t),
      y: BOTTOM.y * t + TOP.y * (1 - t),
    };
  }

  function angleOf(p) {
    return Math.atan2(-(p.y - CENTER.y), p.x - CENTER.x);
  }

  function heightOf(p) {
    return (p.y - TOP.y) / (BOTTOM.y - TOP.y);
  }

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const angle = o.angle === undefined ? DEFAULT_ANGLE : o.angle;
    const t = o.t === undefined ? HEAD_T : o.t;
    const maxIt = o.maxIt === undefined ? DEFAULT_MAX_IT : clamp(Math.round(o.maxIt), 1, MAX_IT_LIMIT);
    return {
      angle,
      t,
      up: onSphere(angle),
      head: onBody(t),
      maxIt,
      showRadii: o.showRadii !== false,
    };
  }

  /** Set the gaze point from a board point, gliding it along the circle. */
  function setAngle(state, angle) {
    const next = { ...state, angle };
    next.up = onSphere(angle);
    return next;
  }

  function moveUp(state, p) {
    return setAngle(state, angleOf(p));
  }

  /** Set the eye's position, gliding it along the vertical diameter. */
  function setHeight(state, t) {
    const next = { ...state, t: clamp(t, -0.25, 1.25) };
    next.head = onBody(next.t);
    return next;
  }

  function moveHead(state, p) {
    return setHeight(state, heightOf(p));
  }

  function setMaxIt(state, n) {
    return { ...state, maxIt: clamp(Math.round(n), 1, MAX_IT_LIMIT) };
  }

  function setShowRadii(state, on) {
    return { ...state, showRadii: !!on };
  }

  function move(state, name, p) {
    return name === "head" ? moveHead(state, p) : moveUp(state, p);
  }

  /** The applet's random starting angle: sign * pi * random / 10 + pi/2. */
  function randomAngle(rand) {
    const r = rand || Math.random;
    return Math.PI / 2 + (r() < 0.5 ? 1 : -1) * (Math.PI * r()) / 10;
  }

  /*
   * MirrorSphereCanvas.DrawReflection, as one piece of data. `segments` are
   * the red lines the applet draws (the first is the eye-to-spot sight line);
   * `radii` are the light-grey lines from the centre to each bounce. When a
   * segment meets the body, the applet moves its end to that crossing point
   * and stops, and that is where the traced sight line ends.
   */
  function trace(state) {
    const c = CENTER;
    const head = state.head;
    let current = state.up;
    let q = rotate(current, c, signedAngle(current, head, c), 1);
    let next = secondPoint(current, q, c);
    let stop = false;
    let count = 0;
    let hit = null;
    let hitAt = null;
    const segments = [{ from: copy(head), to: copy(current) }];
    const radii = [];

    while (!stop && count < state.maxIt) {
      count++;
      // The bytecode increments its counter and tests it before drawing, so
      // MaxIt = 1 draws only the sight line: no reflection segment at all.
      if (count >= state.maxIt) break;
      if (!vertical(current, next)) {
        const cross = intersect(current, next, head, BOTTOM);
        if (between(current, cross, next) && between(head, cross, BOTTOM)) {
          next = cross;
          stop = true;
          hit = copy(cross);
          hitAt = count;
        }
      }
      segments.push({ from: copy(current), to: copy(next) });
      if (stop) break;
      radii.push({ from: copy(c), to: copy(next) });
      current = next;
      const angle = signedAngle(current, copy(segments[segments.length - 1].from), c);
      q = rotate(current, c, angle, 1);
      next = secondPoint(current, q, c);
    }

    return {
      center: copy(c),
      head: copy(head),
      up: copy(state.up),
      segments,
      radii,
      path: [copy(head), ...segments.map((s) => copy(s.to))],
      hit,
      hitAt,
      bounces: count,
      stoppedByLimit: !stop && count >= state.maxIt,
      degenerate: segments.slice(1).some((s) => !finite(s.to)),
    };
  }

  /** The line under the stage. No "win"/"lose": this is an illustration. */
  function describe(f) {
    if (f.degenerate) {
      return "These two points line up exactly, so the construction has no next spot. Move the gaze point a little.";
    }
    if (f.hit) {
      return `The red path reaches your body after ${f.hitAt} reflection${f.hitAt === 1 ? "" : "s"}: this is a reflection of yourself.`;
    }
    // The bytecode's counter includes the step at which MaxIt stops the loop;
    // count the segments actually drawn for the player's message.
    const drawn = Math.max(0, f.segments.length - 1);
    return `The red path has ${drawn} reflection${drawn === 1 ? "" : "s"} and has not reached your body yet. Try raising your eye or moving the gaze point.`;
  }

  function geometry() {
    return {
      width: WIDTH, height: HEIGHT,
      center: copy(CENTER), radius: RADIUS,
      bottom: copy(BOTTOM), top: copy(TOP),
      defaultAngle: DEFAULT_ANGLE, defaultT: HEAD_T,
      maxIt: DEFAULT_MAX_IT, maxItLimit: MAX_IT_LIMIT,
    };
  }

  return {
    start, setAngle, moveUp, setHeight, moveHead, move, setMaxIt,
    setShowRadii, randomAngle, trace, describe, geometry,
    // Exposed so the check can test the applet's primitives directly as well.
    helpers: { signedAngle, rotate, secondPoint, intersect, between, vertical, horizontal, onSphere, onBody },
  };
})();

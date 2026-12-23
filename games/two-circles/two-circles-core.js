"use strict";

/*
 * Two Circles - Alexander Bogomolny's TwoCircles applet, the picture in his
 * August 1998 column "Mathematics || Computers (Or Is It &&?)"
 * (cut-the-knot.org/ctk/cwru.shtml).
 *
 * A big circle of radius R holds two smaller circles whose radii add up to R:
 * each touches the big circle and they touch each other. Both roll without
 * slipping inside the big circle, each carrying the points the player has
 * clicked, and every point leaves a trail on both circles. Click the point
 * where the two small circles touch and the two trails land on the same curve:
 * that is the Double Generation Theorem (Daniel Bernoulli, 1725).
 *
 * The applet's rule, one step at a time (CTKCycloid / cCTKCycloid.updateCC):
 * both small-circle centres turn 2 degrees about the big centre, and a point
 * on a circle of radius r turns by -(R/r)*2 degrees about that circle's centre
 * (the applet turns the whole picture 2 degrees back, so the point ends up
 * turning -(R/r - 1)*2 degrees in all): rolling without slipping. Dragging
 * circle 1's centre sets r1 from its distance to the big centre and puts
 * circle 2 opposite it with r2 = R - r1, so the tangencies survive.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoCirclesCore. The position is plain data
 * (numbers, booleans, arrays, plain objects), so it can be saved and handed to
 * the tutor as it is. Functions take a position and return a new one; they do
 * not change what they are given.
 */
const TwoCirclesCore = (() => {
  /* The applet's suggested canvas (getParameterInfo: WIDTH 390, HEIGHT 350).
   * Its own canvas was whatever the enclosing page left it; the rules below
   * depend only on this size through bigRadius(). */
  const VIEW = { width: 390, height: 350 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };

  /* CTKCycloid's constants. */
  const MAX_POINTS = 50;
  const DELTA_DEG = 2;
  const MARGIN = 10;
  const START_R = 30; // m_r, before the first hCTKCycloid is built

  /* CTKCyCanvas.m_Rr and the two delays of CTKCyPanel. */
  const START_RATIO = 2;
  const SLOW_MS = 100;
  const FAST_MS = 10;

  /* The applet gives every clicked point a random colour; the port cycles
   * through a fixed set instead, so a point keeps its colour in both themes. */
  const HUES = 6;

  const DEG = Math.PI / 180;
  const OPTIONS = ["rods", "circlesOn", "fast"];

  /**
   * hCTKCycloid's constructor: the big radius is half the height, less the
   * margin and the starting small radius, then cut down to a multiple of 24.
   */
  function bigRadius(height) {
    const raw = Math.floor(height / 2) - MARGIN - START_R;
    return Math.floor(raw / 24) * 24;
  }

  const R = bigRadius(VIEW.height); // 120 on the 390x350 board

  /** One rolling circle: radius, centre, and the points it carries. */
  function rollingCircle(r, second) {
    return {
      r,
      cx: CENTER.x,
      cy: CENTER.y + (second ? -(R - r) : R - r),
      points: [],
    };
  }

  /** The position a fresh picture starts from: two equal circles, at rest. */
  function start(options) {
    const o = options || {};
    const ratio = o.ratio || START_RATIO;
    // cCTKCycloid: m_Rr = GetRatio(second) = ratio or ratio/(ratio-1).
    const r1 = Math.floor(R / ratio);
    const r2 = Math.floor(R / (ratio / (ratio - 1)));
    return {
      R,
      center: { x: CENTER.x, y: CENTER.y },
      circles: [rollingCircle(r1, false), rollingCircle(r2, true)],
      time: 0,
      running: false,
      fast: false,
      rods: true,
      circlesOn: true,
      nextHue: 0,
      explored: false,
    };
  }

  /**
   * One animation step, CTKCycloid.update -> cCTKCycloid.updateCC(-1) for both
   * circles: a point turns -a about its own centre (a = (R/r)*2 degrees), then
   * the centre and the point turn 2 degrees about the big centre.
   */
  function step(state) {
    const O = state.center;
    const dT = DELTA_DEG * DEG;
    const cosD = Math.cos(dT);
    const sinD = Math.sin(dT);
    const circles = state.circles.map((cy) => {
      const a = dT * state.R / cy.r;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const points = cy.points.map((p) => {
        const dx = p.x - cy.cx;
        const dy = p.y - cy.cy;
        // RotateInternal(i, sin(-a), cos(a)) about the small centre.
        const rx = cy.cx + dx * cosA + dy * sinA;
        const ry = cy.cy - dx * sinA + dy * cosA;
        // Then the same +2 degrees about the big centre as the centre itself.
        const ax = rx - O.x;
        const ay = ry - O.y;
        return { ...p, x: O.x + ax * cosD - ay * sinD, y: O.y + ax * sinD + ay * cosD };
      });
      const bx = cy.cx - O.x;
      const by = cy.cy - O.y;
      return {
        ...cy,
        cx: O.x + bx * cosD - by * sinD,
        cy: O.y + bx * sinD + by * cosD,
        points,
      };
    });
    return { ...state, circles, time: state.time + 1 };
  }

  /**
   * CTKCyCanvas.mouseReleased: a click more than 2 (Manhattan) from circle 1's
   * centre attaches that point to both circles, up to 50 of them.
   */
  function addPoint(state, p) {
    const c1 = state.circles[0];
    if (Math.abs(p.x - c1.cx) + Math.abs(p.y - c1.cy) <= 2) return state;
    if (c1.points.length >= MAX_POINTS) return state;
    const hue = state.nextHue % HUES;
    const circles = state.circles.map((cy) => ({
      ...cy,
      points: cy.points.concat([{ x: p.x, y: p.y, hue }]),
    }));
    return { ...state, circles, nextHue: state.nextHue + 1, explored: true };
  }

  /**
   * hCTKCycloid.UpdateCenter / cCTKCycloid.SetRadius, literally: put the
   * centre on the ray it already has, at distance R - r from the big centre.
   * The applet does this in Java floats; doubles are within a pixel here.
   */
  function setRadius(cy, radius, R0) {
    const f2 = ((cy.cx - CENTER.x) / (R0 - cy.r)) * (R0 - radius);
    const f3 = ((cy.cy - CENTER.y) / (R0 - cy.r)) * (R0 - radius);
    return {
      ...cy,
      cx: Math.trunc(CENTER.x + f2),
      cy: Math.trunc(CENTER.y + f3),
      r: radius,
    };
  }

  /**
   * cCTKCycloid.ResetCenter: circle 2 goes opposite the offered point, at
   * distance R - r2 from the big centre (the applet truncates to ints).
   */
  function resetCenter(cy, p, R0) {
    const dx = p.x - CENTER.x;
    const dy = p.y - CENTER.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    return {
      cx: Math.trunc(CENTER.x - (dx / d) * (R0 - cy.r)),
      cy: Math.trunc(CENTER.y - (dy / d) * (R0 - cy.r)),
    };
  }

  /**
   * CTKCyCanvas.mouseDragged: drag circle 1's centre to p. r1 becomes
   * R - |p - O| and circle 2 is re-placed opposite with r2 = R - r1.
   * The applet's limit is r1 > 0; the port keeps both radii at least 1 so a
   * circle never vanishes (a point exactly on O would divide by zero there).
   */
  function dragCenter(state, p) {
    const q = { x: Math.round(p.x), y: Math.round(p.y) };
    const d = Math.sqrt((q.x - CENTER.x) ** 2 + (q.y - CENTER.y) ** 2);
    const r1 = state.R - Math.trunc(d);
    if (r1 <= 0 || r1 >= state.R) return state;
    const c2 = resetCenter(state.circles[1], q, state.R);
    const second = setRadius({ ...state.circles[1], cx: c2.cx, cy: c2.cy }, state.R - r1, state.R);
    return {
      ...state,
      circles: [{ ...state.circles[0], r: r1, cx: q.x, cy: q.y }, second],
      explored: true,
    };
  }

  /** CTKCyCanvas.reset: clear the trails and put both centres back on the
   * vertical diameter. The radii (and so the dragged ratio) stay. */
  function reset(state) {
    const circles = state.circles.map((cy, i) => ({
      ...cy,
      cx: CENTER.x,
      cy: CENTER.y + (i === 0 ? state.R - cy.r : -(state.R - cy.r)),
      points: [],
    }));
    return { ...state, circles, time: 0 };
  }

  function setRunning(state, on) {
    // Watching the animation is exploring the picture.
    return { ...state, running: !!on, explored: state.explored || !!on };
  }

  /** The panel's Rods / Circles boxes and its Fast / Slow radio. */
  function setOption(state, key, value) {
    if (OPTIONS.indexOf(key) < 0) return state;
    return { ...state, [key]: !!value };
  }

  /** The applet's thread sleeps 100ms (Slow, the default) or 10ms (Fast). */
  function delay(state) {
    return state.fast ? FAST_MS : SLOW_MS;
  }

  /** The point where the two small circles touch, on the segment of centres. */
  function touchPoint(state) {
    const [c1, c2] = state.circles;
    const len = Math.hypot(c2.cx - c1.cx, c2.cy - c1.cy);
    if (!len) return { x: c1.cx, y: c1.cy };
    const t = c1.r / len;
    return { x: c1.cx + (c2.cx - c1.cx) * t, y: c1.cy + (c2.cy - c1.cy) * t };
  }

  /** A compact plain-data position for the player's record and the tutor. */
  function position(state) {
    const round = (v) => Math.round(v * 100) / 100;
    return {
      R: state.R,
      center: { x: state.center.x, y: state.center.y },
      radii: state.circles.map((c) => c.r),
      centers: state.circles.map((c) => ({ x: round(c.cx), y: round(c.cy) })),
      points: state.circles[0].points.map((p) => ({ x: round(p.x), y: round(p.y), hue: p.hue })),
      time: state.time,
      running: state.running,
      fast: state.fast,
    };
  }

  /** What the status line says. It does not change from step to step. */
  function describe(state) {
    const [c1, c2] = state.circles;
    const ratio = state.R / c1.r;
    const whole = Math.round(ratio);
    let shape;
    if (c1.r === c2.r) {
      shape = "Equal radii: a point on a circle runs along a diameter (Copernicus' theorem); a point inside traces an ellipse.";
    } else if (Math.abs(ratio - whole) < 1e-9) {
      shape = `Ratio ${whole}: a point on a circle traces a ${whole}-cusped hypocycloid.`;
    } else {
      shape = `Ratio ${ratio.toFixed(2)}.`;
    }
    const moving = state.running ? "Rolling." : "Press Start to roll the circles.";
    return `Radii ${c1.r} and ${c2.r} in a circle of radius ${state.R}. ${shape} ${moving}`;
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  return {
    VIEW, CENTER, R, MAX_POINTS, DELTA_DEG, MARGIN, START_R, START_RATIO,
    SLOW_MS, FAST_MS, HUES, OPTIONS, DEG, bigRadius,
    start, step, addPoint, dragCenter, reset, setRunning, setOption, delay,
    touchPoint, position, describe, result,
  };
})();

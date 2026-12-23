"use strict";

/*
 * Rendezvous — the geometry behind Alexander Bogomolny's Java applet
 * Rendezvous (cut-the-knot.org/Curriculum/Geometry/Rendezvous.shtml; the live
 * page still embeds that applet). The page describes Anderson's and Fatland's
 * proofs of the two-traveller case of the four-travellers problem.
 *
 * The applet puts the common END of two velocity vectors at the crossroads O;
 * their START points A0, A1 are the arrow tips, so Velocity() = Start - End
 * gives v_i = A_i - O. Each traveller T_i is created at DoubLine(-1) on its
 * road, i.e. at 2*O - A_i. Hence |T_i - O| = |v_i| and the two arrival times
 * are equal at the start. Dragging a traveller changes its distance without
 * changing its speed; dragging a velocity tip changes the speed. The animated
 * dots move by v_i/100 every 20 ms (Start() and run()), with the #1 and #2
 * frames subtracting the resting traveller's velocity from everything.
 *
 * The key facts tested in porting/check-rendezvous.mjs:
 *   d1/v1 = d2/v2  <=>  d1/d2 = v1/v2  <=>  T0, T1 and the relative-velocity
 *   line are collinear, when the velocity vectors are not parallel.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * All positions are plain data (points are {x, y}), so they can be handed to
 * the player's record and to the tutor as they are.
 */

const RendezvousCore = (() => {
  // RendezvousCanvas.init() uses a 400 by 300 canvas by default; Reset() gives
  // each velocity the length Math.min(width,height)/8 and a random direction.
  // The opening here keeps those lengths but fixes the two angles, so the page
  // opens reproducibly instead of at a new random position on every load.
  const WIDTH = 400;
  const HEIGHT = 300;
  const VECTOR_LENGTH = Math.min(WIDTH, HEIGHT) / 8;
  const OPENING_CENTER = { x: 215, y: 150 };
  const OPENING_ANGLES = [2.2, 4.2];
  // The SVG zooms into the middle of the 400 by 300 applet canvas to make the
  // two short velocity arrows readable; board coordinates stay in applet units.
  const VIEW = { x: 120, y: 60, w: 200, h: 150 };
  // Start(): the animation divides each velocity by 100 and run() sleeps 20 ms.
  const ANIM_SCALE = 100;
  const ANIM_MS = 20;
  const FRAMES = ["stationary", "one", "two"];
  const LABELS = { stationary: "stationary", one: "#1", two: "#2" };
  const CONTROL_LABELS = { go: " Let them go", stop: "     Stop" };
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const close = (a, b, tol = EPS) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

  /** CTKMoveableDoub.RestrictToLine: the perpendicular foot on the whole line. */
  function projectOnLine(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return null;
    const d = sub(b, a);
    const dd = dot(d, d);
    if (!(dd > 0)) return null;
    return add(a, scale(d, dot(sub(p, a), d) / dd));
  }

  /** The applet's DoubLine(-1): (1 - t)*End + t*Start with t = -1. */
  function mirroredTraveler(a, o) {
    return { x: 2 * o.x - a.x, y: 2 * o.y - a.y };
  }

  /** A fresh diagram: the deterministic counterpart of RendezvousCanvas.Reset(). */
  function start(options = {}) {
    const center = finite(options.center) ? copy(options.center) : copy(OPENING_CENTER);
    const A = OPENING_ANGLES.map((theta) => add(center, {
      x: VECTOR_LENGTH * Math.cos(theta),
      y: VECTOR_LENGTH * Math.sin(theta),
    }));
    return {
      O: center,
      A,
      T: A.map((a) => mirroredTraveler(a, center)),
      frame: FRAMES.includes(options.frame) ? options.frame : "stationary",
      fixLines: !!options.fixLines,
      showNames: !!options.showNames,
      running: false,
      tick: 0,
      explored: false,
      moves: 0,
    };
  }

  /** Velocity(), straight from the bytecode: Start - End. */
  function velocity(s, i) {
    return sub(s.A[i], s.O);
  }

  /**
   * Everything the page draws and the maths section talks about, in board
   * units. `rel` is the segment joining the two velocity tips, which is also
   * v0 - v1; `times` are the two times to the crossroads.
   */
  function geometry(s) {
    const v0 = velocity(s, 0);
    const v1 = velocity(s, 1);
    const rel = sub(v0, v1);
    const speeds = [len(v0), len(v1)];
    const distances = [dist(s.T[0], s.O), dist(s.T[1], s.O)];
    const times = [speeds[0] > EPS ? distances[0] / speeds[0] : Infinity,
      speeds[1] > EPS ? distances[1] / speeds[1] : Infinity];
    const finiteTimes = times.every(Number.isFinite);
    const meeting = finiteTimes && close(times[0], times[1], 1e-7);
    const sep = sub(s.T[1], s.T[0]);
    const relLen = len(rel);
    const crossRel = cross(sep, rel);
    const collinear = relLen > EPS && Math.abs(crossRel) <= 1e-7 * Math.max(1, relLen * len(sep));
    // The same test with the relative velocity reduced to its angle: Fatland
    // needs only the direction of the line, never the length of the arrow.
    const unitRel = relLen > EPS ? scale(rel, 1 / relLen) : { x: 0, y: 0 };
    const crossUnit = cross(sep, unitRel);
    const angleOnly = relLen > EPS &&
      Math.abs(crossUnit) <= 1e-7 * Math.max(1, len(sep));
    // Triangle O-A0-A1 and triangle O-T0-T1 have three matching side ratios
    // exactly when the two time-to-crossroads values agree.
    const sidesA = [speeds[0], speeds[1], dist(s.A[0], s.A[1])];
    const sidesT = [distances[0], distances[1], dist(s.T[0], s.T[1])];
    const similar = meeting && sidesA.every((a, i) => close(sidesT[i], a * times[0], 1e-7));
    return {
      O: s.O, A: s.A, T: s.T, v: [v0, v1], rel, endpointsLine: [s.A[0], s.A[1]],
      relativeLines: [0, 1].map((i) => [copy(s.T[i]), add(s.T[i], rel)]),
      speeds, distances, times, meeting, collinear, angleOnly, crossRel, similar,
      ratios: {
        distance: distances[1] > EPS ? distances[0] / distances[1] : Infinity,
        speed: speeds[1] > EPS ? speeds[0] / speeds[1] : Infinity,
      },
    };
  }

  /** MovingDot lists from Start(): a dot is either free (pos) or follows a point. */
  function movingDots(s, ticks = s.tick || 0) {
    const v0 = velocity(s, 0);
    const v1 = velocity(s, 1);
    // Dir is already v/100; Move() adds it once per tick.
    const step = (dir) => scale(dir, ticks);
    const free = (pos, dir, id) => ({ pos: add(pos, step(dir)), dir, id });
    const follow = (base, dir) => ({ pos: add(base, step(dir)), dir, base });
    if (s.frame === "two") {
      const rel = sub(v0, v1);
      const drift = scale(v1, -1 / ANIM_SCALE);
      return [
        free(s.T[0], scale(rel, 1 / ANIM_SCALE), "1"),
        free(s.T[1], { x: 0, y: 0 }, "2"),
        follow(s.A[0], drift), follow(s.A[1], drift), follow(s.O, drift),
      ];
    }
    if (s.frame === "one") {
      const rel = sub(v1, v0);
      const drift = scale(v0, -1 / ANIM_SCALE);
      return [
        free(s.T[0], { x: 0, y: 0 }, "1"),
        free(s.T[1], scale(rel, 1 / ANIM_SCALE), "2"),
        follow(s.A[0], drift), follow(s.A[1], drift), follow(s.O, drift),
      ];
    }
    return [
      free(s.T[0], scale(v0, 1 / ANIM_SCALE), "1"),
      free(s.T[1], scale(v1, 1 / ANIM_SCALE), "2"),
    ];
  }

  /** KeepTravelersOn(): after a vector or crossing drag, snap T onto its road. */
  function keepTravelersOn(s) {
    const T = s.A.map((a, i) => projectOnLine(s.T[i], s.O, a) || copy(s.T[i]));
    return { ...s, T };
  }

  /** Stop(): copy the moving dots back onto the travellers, then snap to roads. */
  function stop(s) {
    if (!s.running) return { ...s };
    const dots = movingDots(s);
    const T = [copy(dots.find((d) => d.id === "1").pos), copy(dots.find((d) => d.id === "2").pos)];
    return keepTravelersOn({ ...s, T, running: false, tick: 0 });
  }

  /** The moves a player can make: the applet's drags and three options. */
  function legalMoves(s) {
    return [
      { type: "velocity", index: 0, point: s.A[0] },
      { type: "velocity", index: 1, point: s.A[1] },
      { type: "traveler", index: 0, point: s.T[0] },
      { type: "traveler", index: 1, point: s.T[1] },
      { type: "crossing", point: s.O },
      { type: "translate", delta: { x: 0, y: 0 } },
      { type: "frame", value: s.frame === "stationary" ? "one" : s.frame === "one" ? "two" : "stationary" },
      { type: "fixLines", value: !s.fixLines },
      { type: "names", value: !s.showNames },
      { type: "animate" }, { type: "stop" }, { type: "tick", n: 1 },
      { type: "reset" },
    ];
  }

  /** Apply one move immutably; an impossible drag returns null. */
  function move(s, m) {
    if (!s || !m) return null;
    let next = null;
    if (m.type === "velocity") {
      const i = m.index;
      if (i !== 0 && i !== 1 || !finite(m.point)) return null;
      let target = copy(m.point);
      if (s.fixLines) {
        // FixLines(true) restricts each velocity tip to its own road.
        target = projectOnLine(target, s.O, s.A[i]);
        if (!target) return null;
      }
      const A = s.A.map(copy);
      A[i] = target;
      next = keepTravelersOn({ ...s, A });
    } else if (m.type === "traveler") {
      const i = m.index;
      if (i !== 0 && i !== 1 || !finite(m.point)) return null;
      const p = projectOnLine(m.point, s.O, s.A[i]);
      if (!p) return null;
      const T = s.T.map(copy);
      T[i] = p;
      next = { ...s, T };
    } else if (m.type === "crossing") {
      // FixLines removes the shared vector end from the draggable set.
      if (s.fixLines || !finite(m.point)) return null;
      next = keepTravelersOn({ ...s, O: copy(m.point) });
    } else if (m.type === "translate") {
      if (s.fixLines || !finite(m.delta)) return null;
      const d = m.delta;
      const shift = (p) => add(p, d);
      next = { ...s, O: shift(s.O), A: s.A.map(shift), T: s.T.map(shift) };
    } else if (m.type === "frame") {
      if (!FRAMES.includes(m.value)) return null;
      next = { ...s, frame: m.value, running: false, tick: 0 };
    } else if (m.type === "fixLines" || m.type === "names") {
      const key = m.type === "fixLines" ? "fixLines" : "showNames";
      next = { ...s, [key]: m.value === undefined ? !s[key] : !!m.value };
    } else if (m.type === "animate") {
      next = { ...s, running: true, tick: 0 };
    } else if (m.type === "stop") {
      next = stop(s);
    } else if (m.type === "tick") {
      if (!s.running) return null;
      const n = m.n === undefined ? 1 : m.n;
      if (!Number.isFinite(n) || n < 0) return null;
      next = { ...s, tick: s.tick + n };
    } else if (m.type === "reset") {
      next = {
        ...start({ frame: s.frame, fixLines: s.fixLines, showNames: s.showNames }),
        explored: s.explored,
      };
    } else return null;
    if (!next) return null;
    return { ...next, moves: (s.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won or lost here; the picture counts as explored. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, VIEW, VECTOR_LENGTH, OPENING_CENTER, OPENING_ANGLES,
    ANIM_SCALE, ANIM_MS, FRAMES, LABELS, CONTROL_LABELS, EPS,
    add, sub, scale, dot, cross, len, dist, finite, copy, close,
    projectOnLine, mirroredTraveler, start, velocity, geometry, movingDots,
    keepTravelersOn, stop, legalMoves, move, result,
  };
})();

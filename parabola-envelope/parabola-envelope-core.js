"use strict";

/*
 * Parabola Envelope — the geometry in Alexander Bogomolny's Java applet
 * ParabolaEnvelope (cut-the-knot.org/Curriculum/Geometry/ParabolaEnvelope.shtml).
 *
 * The applet fixes a focus F above a horizontal line and draws, for equally
 * spaced points T on that line, the line through T perpendicular to FT. Those
 * lines are tangents to a parabola whose apex is T0 = the point of the line
 * below F. The key identity is that reflection of F in such a tangent lands
 * on the mirror line of F across the given line: FA' is isosceles and the
 * tangent is the perpendicular bisector of FA', so its midpoint T is on the
 * given line. The envelope is therefore the focus/directrix parabola.
 *
 * This file holds the geometry only: no document, no window, no storage. It
 * defines one global, ParabolaEnvelopeCore, and every position is plain data in
 * board units (the applet's 400 x 300 canvas), so the page and the tutor can
 * share it. Nothing here draws: the page renders the returned segments.
 */

const ParabolaEnvelopeCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const A_START = 50;          // ParabolaEnvelopeCanvas constructor: A = 50
  const DH_START = -10;        // ... Dh = -10
  const N_START = 5;           // ... N = 5, and the scrollbar's intended value
  const N_MIN = 1;             // scrollbar's intended minimum
  const N_MAX = 10;            // scrollbar's intended maximum
  const A_MIN = 16;            // handles stay on the board and leave room to draw
  const A_MAX = 200;
  const T_MIN = -180;          // x offset of the highlighted T from the centre
  const T_MAX = 180;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const finite = (v) => Number.isFinite(v);
  const round = Math.round;    // the applet uses Math.round, not Math.trunc
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** The x-axis of the picture: y = H - A - Dh. */
  function axisY(s) {
    return s.h - s.A - s.Dh;
  }

  /** The focus drawn by DrawFocus: (W/2, H - 2A - Dh). */
  function focus(s) {
    return { x: s.w / 2, y: axisY(s) - s.A };
  }

  /** The mirror of the given line across which F is reflected when folded. */
  function directrixY(s) {
    return axisY(s) + s.A;
  }

  /** DrawLines: t_k = round(k * W / (3N)), for k = -N .. N. */
  function step(s) {
    return s.w / (3 * s.N);
  }

  function offsets(s) {
    const out = [];
    const d = step(s);
    for (let k = -s.N; k <= s.N; k++) out.push(round(k * d));
    return out;
  }

  /**
   * The three points of one tangent, in board units. `foot` is T on the given
   * line, `end` is the second point used by DrawLine, and `touch` is where the
   * line meets the parabola (the foot of the perpendicular from F).
   */
  function tangent(s, offset) {
    const y = axisY(s);
    return {
      foot: { x: s.w / 2 + offset, y },
      end: { x: s.w / 2 + offset - s.A, y: y + offset },
      touch: { x: s.w / 2 + 2 * offset, y: y - (offset * offset) / s.A },
    };
  }

  /** The focus-to-T segment of DrawFocalLine. */
  function focalSegment(s, offset) {
    return { a: focus(s), b: { x: s.w / 2 + offset, y: axisY(s) } };
  }

  /** A point of the parabola at horizontal offset u from the apex. */
  function parabolaPoint(s, u) {
    return { x: s.w / 2 + u, y: axisY(s) - (u * u) / (4 * s.A) };
  }

  /**
   * DoubLine.Draw's clipping of an infinite line to the canvas rectangle,
   * transcribed from the applet's helper class: vertical if |dx| < 0.1,
   * otherwise by slope, using the same branches and Math.round calls.
   */
  function clipLine(p, q, bounds) {
    const b = bounds || { x: 0, y: 0, width: WIDTH, height: HEIGHT };
    if (Math.abs(p.x - q.x) < 0.1) {
      const x = round(p.x);
      return [{ x, y: b.y }, { x, y: b.y + b.height }];
    }
    const m = (q.y - p.y) / (q.x - p.x);
    if (Math.abs(m) < 1) {
      const y1 = round(p.y + m * (b.x - p.x));
      const y2 = round(p.y + m * (b.x + b.width - p.x));
      return [{ x: b.x, y: y1 }, { x: b.x + b.width, y: y2 }];
    }
    const x1 = round(p.x + (b.y - p.y) / m);
    const x2 = round(p.x + (b.y + b.height - p.y) / m);
    return [{ x: x1, y: b.y }, { x: x2, y: b.y + b.height }];
  }

  /** The complete picture at one position, ready for the SVG page. */
  function compute(s) {
    const offs = offsets(s);
    return {
      w: s.w, h: s.h,
      axisY: axisY(s),
      focus: focus(s),
      directrixY: directrixY(s),
      apex: { x: s.w / 2, y: axisY(s) },
      step: step(s),
      tangents: offs.map((t) => tangent(s, t)),
      focalSegments: offs.map((t) => focalSegment(s, t)),
      current: tangent(s, s.t),
      currentFocal: focalSegment(s, s.t),
    };
  }

  /* ------------------------------------------------------------- positions */

  /** The opening position, with the applet's A, Dh, N and unchecked box. */
  function start(options) {
    const o = options || {};
    const s = {
      w: finite(o.w) && o.w > 0 ? o.w : WIDTH,
      h: finite(o.h) && o.h > 0 ? o.h : HEIGHT,
      A: A_START,
      Dh: DH_START,
      N: N_START,
      focal: false,
      t: 2 * round(WIDTH / (3 * N_START)),
      moves: 0,
      explored: false,
    };
    if (finite(o.A)) s.A = clamp(o.A, A_MIN, A_MAX);
    if (finite(o.Dh)) s.Dh = o.Dh;
    if (finite(o.N)) s.N = clamp(Math.round(o.N), N_MIN, N_MAX);
    if (typeof o.focal === "boolean") s.focal = o.focal;
    if (finite(o.t)) s.t = clamp(o.t, T_MIN, T_MAX);
    return s;
  }

  /** The moves a player can make: the two handles and the two applet controls. */
  function legalMoves(s) {
    return [
      { type: "focus", point: focus(s) },
      { type: "foot", point: tangent(s, s.t).foot },
      { type: "n", n: s.N === N_MAX ? N_MIN : s.N + 1 },
      { type: "focal", value: !s.focal },
      { type: "reset" },
    ];
  }

  /**
   * Apply a move and return a new position, or null for a move the picture
   * cannot accept. Dragging the focus keeps the given line fixed: A becomes
   * the new distance to it and Dh absorbs the rest, exactly as the two fields
   * A and Dh together locate the line and focus in the applet.
   */
  function move(s, m) {
    if (!s || !m) return null;
    const next = { ...s };
    if (m.type === "focus") {
      const p = m.point;
      if (!p || !finite(p.x) || !finite(p.y)) return null;
      // The applet's A and Dh are ints, and its line feet are Math.round'ed.
      next.A = round(clamp(axisY(s) - p.y, A_MIN, A_MAX));
      next.Dh = next.h - next.A - axisY(s);
    } else if (m.type === "foot") {
      const p = m.point;
      if (!p || !finite(p.x) || !finite(p.y)) return null;
      next.t = round(clamp(p.x - next.w / 2, T_MIN, T_MAX));
    } else if (m.type === "n") {
      if (!finite(m.n) || m.n < N_MIN || m.n > N_MAX || Math.round(m.n) !== m.n) return null;
      next.N = m.n;
    } else if (m.type === "focal") {
      if (typeof m.value !== "boolean") return null;
      next.focal = m.value;
    } else if (m.type === "reset") {
      return { ...start(), moves: (s.moves || 0) + 1, explored: true };
    } else {
      return null;
    }
    next.moves = (s.moves || 0) + 1;
    next.explored = true;
    return next;
  }

  /** An illustration has nothing to win or lose: one change explores it. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, A_START, DH_START, N_START, N_MIN, N_MAX, A_MIN, A_MAX, T_MIN, T_MAX,
    clamp, finite, round, distance,
    axisY, focus, directrixY, step, offsets, tangent, focalSegment,
    parabolaPoint, clipLine, compute, start, legalMoves, move, result,
  };
})();

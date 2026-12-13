"use strict";

/*
 * Tri Iteration, from Alexander Bogomolny's applet TriIteration.
 *
 * A point jumps half way toward A, then half way toward B, then half way
 * toward C, and repeats A, B, C forever. However it starts it is drawn into a
 * 3-cycle of points, and that little triangle has exactly 1/7 of ABC's area.
 *
 * The key idea: one whole lap (toward A, B then C) sends p to
 *     (p + A + 2B + 4C) / 8,
 * a contraction by 1/8. Its only fixed point is (A + 2B + 4C)/7, and the other
 * two resting spots are the same formula cycled - so the limit triangle is
 * (A+2B+4C)/7, (B+2C+4A)/7, (C+2A+4B)/7, a 1/7-scale affine copy of ABC.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TriIterationCore. The position is plain data
 * (numbers, booleans, arrays and plain objects), so it can be saved and handed
 * to the tutor as it is. Every function returns a new position; none changes
 * the one it is given.
 *
 * Transcribed from TriIterationCanvas (init, Reset, GetPoint, update,
 * run, mousePressed, mouseDragged, mouseReleased, PointIsEligible,
 * ShowIterations, CollectIterations, DrawTwo, DrawHint, DrawIterations) and
 * TriIterationPanel. Screen y grows downwards, as in Java.
 */
const TriIterationCore = (() => {
  /** The applet's canvas on its cut-the-knot page: <APPLET ... WIDTH=460 HEIGHT=300>. */
  const W = 460, H = 300;
  /** CollectIterations() trims the trail once it holds more than 12 points. */
  const TRIM = 12;
  /** run() repaints, then sleeps 100 ms. */
  const DELAY = 100;
  /** The vertices' names, in the order the walk visits them. */
  const NAMES = ["A", "B", "C"];

  /**
   * GetPoint(i): Java int division for min(W,H)/3, the angle 2*PI*(i-1)/3
   * multiplied before the division by 3, and (int) truncation of cos and sin.
   */
  function vertex(w, h, i) {
    const r = Math.trunc(Math.min(w, h) / 3);
    const angle = (6.283185307179586 * (i - 1)) / 3;
    return {
      x: Math.trunc(w / 2) + Math.trunc(r * Math.cos(angle)),
      y: Math.trunc(h / 2) + Math.trunc(r * Math.sin(angle)),
    };
  }

  /** init() followed by Reset(): the equilateral triangle, no walk yet. */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : W;
    const h = Number.isFinite(o.height) ? o.height : H;
    return {
      width: w,
      height: h,
      vertices: [vertex(w, h, 0), vertex(w, h, 1), vertex(w, h, 2)],
      iterates: null, // the applet's Vector: null until the player clicks
      which: 0,       // the vertex the next step heads for
      count: 0,       // steps taken since the walk began
      running: false, // the applet's animation thread
      hint: false,    // the panel's "Show hint" checkbox
      selected: null, // the vertex being dragged, or null
    };
  }

  /** The panel's checkbox: ShowHint(boolean). */
  function setHint(s, on) {
    return { ...s, hint: Boolean(on) };
  }

  /** PointIsEligible: the 2-pixel strip at the left/top edges and the bottom two rows are out. */
  function eligible(s, p) {
    return Boolean(p) && p.x > 2 && p.y > 0 && p.x < s.width && p.y < s.height - 2;
  }

  /** mousePressed on a vertex: it becomes the dragged dot and the trail is cleared. */
  function press(s, i) {
    if (i !== 0 && i !== 1 && i !== 2) return s;
    return { ...s, selected: i, iterates: null };
  }

  /** CTKMoveableDoub.UpdateLocation on the dragged vertex. */
  function move(s, i, p) {
    const vertices = s.vertices.slice();
    vertices[i] = { x: p.x, y: p.y };
    return { ...s, vertices };
  }

  /** mouseDragged: only the selected dot moves, and only inside the eligible area. */
  function drag(s, p) {
    if (s.selected === null || !eligible(s, p)) return s;
    return move(s, s.selected, p);
  }

  /**
   * mouseReleased: inside the eligible area a selected vertex is moved one
   * last time, otherwise a walk starts from the release point; afterwards the
   * selection is cleared whatever happened.
   */
  function release(s, p) {
    let next = s;
    if (eligible(s, p)) {
      if (s.selected !== null) {
        next = move(next, s.selected, p);
      } else {
        next = {
          ...next,
          iterates: [{ x: p.x, y: p.y }],
          which: 0,
          count: 0,
          running: true,
        };
      }
    }
    return { ...next, selected: null };
  }

  /**
   * CollectIterations() followed by the Which increment in ShowIterations().
   * Past 12 points the trail keeps only the last Which+1, then the new
   * midpoint toward vertex Which joins them.
   */
  function step(s) {
    if (!s.iterates || s.iterates.length === 0) return s;
    let points = s.iterates;
    if (points.length > TRIM) {
      points = points.slice(points.length - s.which - 1);
    }
    const last = points[points.length - 1];
    const v = s.vertices[s.which];
    const next = { x: (last.x + v.x) / 2, y: (last.y + v.y) / 2 };
    return {
      ...s,
      iterates: points.concat([next]),
      which: (s.which + 1) % 3,
      count: s.count + 1,
    };
  }

  function advance(s, k) {
    let next = s;
    for (let i = 0; i < k; i++) next = step(next);
    return next;
  }

  /** Reset(): the triangle is rebuilt and the thread stops. (The trail goes too.) */
  function reset(s) {
    return {
      ...s,
      vertices: [vertex(s.width, s.height, 0), vertex(s.width, s.height, 1), vertex(s.width, s.height, 2)],
      iterates: null,
      which: 0,
      count: 0,
      running: false,
      selected: null,
    };
  }

  /** One whole lap: half way to A, then B, then C - written as the applet does it. */
  function lap(s, p) {
    let q = { x: p.x, y: p.y };
    for (let i = 0; i < 3; i++) {
      q = { x: (q.x + s.vertices[i].x) / 2, y: (q.y + s.vertices[i].y) / 2 };
    }
    return q;
  }

  /** The resting spot just before the walk heads for vertex i: (V_i + 2V_i+1 + 4V_i+2)/7. */
  function limitPoint(s, i) {
    const k = ((Math.trunc(i) % 3) + 3) % 3;
    const a = s.vertices[k], b = s.vertices[(k + 1) % 3], c = s.vertices[(k + 2) % 3];
    return { x: (a.x + 2 * b.x + 4 * c.x) / 7, y: (a.y + 2 * b.y + 4 * c.y) / 7 };
  }

  /** The page's limiting triangle, one point for each heading. */
  function cycle(s) {
    return [0, 1, 2].map((i) => limitPoint(s, i));
  }

  /** The point where the cevian from vertex i meets the opposite side: (V_i+1 + 2V_i+2)/3. */
  function cevianFoot(s, i) {
    const k = ((Math.trunc(i) % 3) + 3) % 3;
    const b = s.vertices[(k + 1) % 3], c = s.vertices[(k + 2) % 3];
    return { x: (b.x + 2 * c.x) / 3, y: (b.y + 2 * c.y) / 3 };
  }

  /** DrawTwo/DrawHint: from each vertex, lines to the two trisection points of the opposite side. */
  function hintSegments(s) {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const v = s.vertices[i];
      const b = s.vertices[(i + 1) % 3], c = s.vertices[(i + 2) % 3];
      out.push({ from: v, to: { x: (b.x + 2 * c.x) / 3, y: (b.y + 2 * c.y) / 3 } });
      out.push({ from: v, to: { x: (2 * b.x + c.x) / 3, y: (2 * b.y + c.y) / 3 } });
    }
    return out;
  }

  /**
   * DrawIterations with the hint off: each trail point is joined to the
   * vertex it was heading for (the (k-1) mod 3 rule in the bytecode).
   */
  function fanSegments(s) {
    if (!s.iterates) return [];
    const out = [];
    for (let k = 1; k < s.iterates.length; k++) {
      out.push({ from: s.iterates[k], to: s.vertices[(k - 1) % 3] });
    }
    return out;
  }

  /** run(): 100 ms between frames. */
  function delay(s) {
    void s;
    return DELAY;
  }

  /** The position handed to Track.state: plain data, no growing trail. */
  function position(s) {
    const last = s.iterates && s.iterates.length ? s.iterates[s.iterates.length - 1] : null;
    return {
      A: { ...s.vertices[0] },
      B: { ...s.vertices[1] },
      C: { ...s.vertices[2] },
      hint: s.hint,
      which: s.which,
      count: s.count,
      running: s.running,
      point: last ? { ...last } : null,
      trail: s.iterates ? s.iterates.map((p) => ({ x: p.x, y: p.y })) : null,
    };
  }

  /** One line for the screen-reader status. */
  function describe(s) {
    if (!s.iterates) {
      return "Click or tap the board to start the walk; drag A, B or C to move a corner.";
    }
    const p = s.iterates[s.iterates.length - 1];
    const head = s.count === 0 ? "Walk started" : `After ${s.count} step${s.count === 1 ? "" : "s"}`;
    return `${head}: the point is at (${Math.round(p.x)}, ${Math.round(p.y)}), next heading for ${NAMES[s.which]}.`;
  }

  /** An illustration has no win, loss or end: there is always another step. */
  function result(s) {
    void s;
    return null;
  }

  return {
    W, H, TRIM, DELAY, NAMES,
    vertex, start, setHint, eligible, press, move, drag, release, step, advance,
    reset, lap, limitPoint, cycle, cevianFoot, hintSegments, fanSegments,
    delay, position, describe, result,
  };
})();

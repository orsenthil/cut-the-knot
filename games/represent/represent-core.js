"use strict";

/*
 * represent-core.js -- Alexander Bogomolny's applet "A Puzzle And Its
 * Representation" (cut-the-knot.org/SimpleGames/CommonThing.shtml, the first
 * applet on "A Thing In Common").
 *
 * The star {N/Q} is drawn on the left: vertex k sits at angle k * Q * 360/N,
 * so walking from one vertex to the next along the polygon marches Q steps
 * around the circle. The same vertices, relabelled in the order the thread
 * visits them, form the plain N-gon loop drawn on the right (the applet's
 * "Hint" picture). The page's puzzle: put a coin on a vertex by dragging along
 * an edge from one vertex to another -- the coin lands on the far end. A
 * vertex whose two neighbours already carry coins can never receive one, so
 * the aim is to fill N-1 vertices, leaving exactly one empty.
 *
 * The key idea is that a drag starts at an empty vertex and fills one of its
 * two neighbours, so the coins always grow from the ends of the filled block:
 * from a single block of k coins (1 <= k <= N-2) exactly two moves keep the
 * picture "one block of coins, one block of gaps", and those two moves are the
 * only safe ones. Filling a vertex inside the gap splits it in two and can
 * block the game early.
 *
 * This file is the puzzle's logic and geometry and nothing else: no document,
 * no window, no storage. It defines one global, RepresentCore, so the page
 * loads it with a plain <script> and porting/check-represent.mjs loads it in
 * Node. The position is plain data (numbers, arrays, booleans) and every
 * function returns a new position instead of changing the one it is given.
 */
const RepresentCore = (() => {
  /* The applet's own constants: the constructor's N = 8, Q = 3, and the
     limits CTKNumberLim.SetLimits(3, 17) and (1, 16) in reset(). */
  const MIN_N = 3;
  const MAX_N = 17;
  const MIN_Q = 1;
  const MAX_Q = 16;
  const DEFAULT_N = 8;
  const DEFAULT_Q = 3;

  /* The applet's 2*PI literal, and a hit radius in the page's viewBox units
     (the applet used 10 pixels on a canvas about 1.5 times as large). */
  const TWO_PI = 6.283185307179586;
  const DEFAULT_THRESHOLD = 8;

  /** Euclid's algorithm, as the applet's recursive gcd. */
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function coprime(n, q) {
    return gcd(n, q) === 1;
  }

  /* reset() set Blank when gcd(N, Q) != 1 and then refused every drag. */
  function blank(n, q) {
    return !coprime(n, q);
  }

  function clampInt(v, lo, hi) {
    v = Math.round(Number(v));
    if (!Number.isFinite(v)) return lo;
    return Math.max(lo, Math.min(hi, v));
  }

  /** The smallest r with r*Q = 1 (mod N), or 1 when there is none. */
  function reciprocal(n, q) {
    for (let r = 1; r < n; r++) if ((r * q) % n === 1) return r;
    return 1;
  }

  const neighbours = (n, i) => [(i + 1) % n, (i + n - 1) % n];

  /* ------------------------------------------------------------ positions */

  /** A fresh position. Options may set n, q and the applet's Hint checkbox. */
  function start(options) {
    const o = options || {};
    const n = clampInt(o.n == null ? DEFAULT_N : o.n, MIN_N, MAX_N);
    let q = clampInt(o.q == null ? DEFAULT_Q : o.q, MIN_Q, MAX_Q);
    if (q > n - 1) q = n - 1;
    return {
      n,
      q,
      reached: [],
      moves: 0,
      hint: !!o.hint,
      explored: false,
    };
  }

  function resetTo(state, n, q) {
    return {
      n,
      q,
      reached: [],
      moves: 0,
      hint: state.hint,
      explored: state.explored,
    };
  }

  /* mousePressed on the N control: N is clamped, then Q is pulled down to
     N-1 if it no longer fits. Both controls are redrawn and reset() runs. */
  function setN(state, n) {
    n = clampInt(n, MIN_N, MAX_N);
    let q = state.q;
    if (q > n - 1) q = n - 1;
    return resetTo(state, n, q);
  }

  /* mousePressed on the Q control: Q is clamped, then N is pushed up so that
     Q <= N-1 (Q = 16 makes N = 17). */
  function setQ(state, q) {
    q = clampInt(q, MIN_Q, MAX_Q);
    let n = state.n;
    if (q > n - 1) n = q + 1;
    return resetTo(state, n, q);
  }

  /** The Reset button: clear the coins, keep N, Q and Hint. */
  function reset(state) {
    return resetTo(state, state.n, state.q);
  }

  /** The Hint checkbox: show or hide the loop picture. */
  function setHint(state, on) {
    return {
      n: state.n,
      q: state.q,
      reached: state.reached,
      moves: state.moves,
      hint: !!on,
      explored: state.explored,
    };
  }

  /** "{N/Q}", the label the applet draws in the lower right corner. */
  function symbol(state) {
    return "{" + state.n + "/" + state.q + "}";
  }

  /* ---------------------------------------------------------------- coins */

  function isReached(state, i) {
    return state.reached.indexOf(i) >= 0;
  }

  /** ReachedArray: 1 at a vertex with a coin, 0 elsewhere. */
  function flags(state) {
    const f = new Array(state.n).fill(0);
    for (const i of state.reached) if (i >= 0 && i < state.n) f[i] = 1;
    return f;
  }

  /* IsPoint() returns null when the pressed dot already carries a coin, and
     GetEndPoint() only offers the two neighbours of the start; the coin is
     added to the far end on release. So a move is "from an empty dot to an
     empty neighbour". */
  function canPlace(state, from, to) {
    if (blank(state.n, state.q)) return false;
    if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
    if (from < 0 || from >= state.n || to < 0 || to >= state.n) return false;
    if (from === to) return false;
    if (isReached(state, from) || isReached(state, to)) return false;
    return to === (from + 1) % state.n || to === (from + state.n - 1) % state.n;
  }

  /** The position after placing a coin at `to`, or null if the move is not allowed. */
  function place(state, from, to) {
    if (!canPlace(state, from, to)) return null;
    return {
      n: state.n,
      q: state.q,
      reached: state.reached.concat([to]),
      moves: state.moves + 1,
      hint: state.hint,
      explored: true,
    };
  }

  /** Every move the applet would accept: from an empty dot to an empty neighbour. */
  function legalMoves(state) {
    const out = [];
    if (blank(state.n, state.q)) return out;
    for (let from = 0; from < state.n; from++) {
      if (isReached(state, from)) continue;
      for (const to of neighbours(state.n, from)) {
        if (!isReached(state, to)) out.push({ from, to });
      }
    }
    return out;
  }

  /* CheckFinished(): the eyes go wide exactly when no two coins are adjacent,
     cyclically. The method itself always returns false; only the eyes react. */
  function isIndependent(state) {
    const f = flags(state);
    for (let i = 0; i < state.n; i++) if (f[i] && f[(i + 1) % state.n]) return false;
    return true;
  }

  /** The page's object: N-1 coins placed, so one vertex is left empty. */
  function goal(state) {
    return state.reached.length === state.n - 1;
  }

  function stuck(state) {
    return legalMoves(state).length === 0;
  }

  /** "done" when the page's object is reached or the position is a dead end. */
  function result(state) {
    if (blank(state.n, state.q)) return null;
    if (goal(state)) return "done";
    if (state.moves > 0 && stuck(state)) return "done";
    return null;
  }

  /** One plain sentence about the position, for #status. */
  function describe(state) {
    const n = state.n;
    const q = state.q;
    const k = state.reached.length;
    if (blank(n, q)) {
      return "N = " + n + " and Q = " + q + " share a factor, so the star is " +
        gcd(n, q) + " separate polygons, not one thread. Change N or Q.";
    }
    if (goal(state)) {
      return "All " + (n - 1) + " coins are down: that is the most possible, and the last empty dot has coins on both sides.";
    }
    if (state.moves > 0 && stuck(state)) {
      return "No more moves: every empty dot has coins on both sides. Press Reset to try again.";
    }
    if (k === 0) {
      return "Drag from a dot to a dot next to it to put a coin there. The goal is " + (n - 1) + " coins.";
    }
    if (isIndependent(state)) {
      return k + " of " + n + " coins down, and no two coins touch.";
    }
    return k + " of " + n + " coins down.";
  }

  /* -------------------------------------------------------------- geometry */

  const sqDist = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const dist = (a, b) => Math.sqrt(sqDist(a, b));

  /*
   * reset()'s geometry, in viewBox units: two circles of radius
   * min(width/6, (height-60)/3), centred at (width/4, (height+60)/2) and
   * (3*width/4, (height+60)/2). The left dots sit at angle k*step*Q (the star),
   * the right dots at angle k*step (the loop). Java truncated each coordinate
   * to an int, and so does this.
   */
  function layout(n, q, width, height) {
    const step = TWO_PI / n;
    const radius = Math.min(Math.trunc(width / 6), Math.trunc((height - 60) / 3));
    const cxL = Math.trunc(width / 4);
    const cxR = Math.trunc((3 * width) / 4);
    const cy = Math.trunc((height + 60) / 2);
    const leftDots = [];
    const rightDots = [];
    for (let k = 0; k < n; k++) {
      const angle = k * step;
      leftDots.push({
        x: Math.trunc(cxL + radius * Math.cos(angle * q)),
        y: Math.trunc(cy + radius * Math.sin(angle * q)),
      });
      rightDots.push({
        x: Math.trunc(cxR + radius * Math.cos(angle)),
        y: Math.trunc(cy + radius * Math.sin(angle)),
      });
    }
    return {
      step,
      radius,
      leftCenter: { x: cxL, y: cy },
      rightCenter: { x: cxR, y: cy },
      leftDots,
      rightDots,
    };
  }

  /* GeoSDoub.Dist(point, line): the perpendicular distance to the line
     through a and b; zero when the point is within sqrt(0.1) of a. */
  function lineDist(p, a, b) {
    if (sqDist(p, a) < 0.1) return 0;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / Math.sqrt(dx * dx + dy * dy);
  }

  /* GeoSDoub.NearestPoint(p, a, b): the projection of p onto the infinite
     line through a and b (the applet did not clamp it to the segment). */
  function nearestOnLine(p, a, b) {
    if (sqDist(p, a) < 0.1) return { x: p.x, y: p.y };
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /*
   * GetEndPoint(): after the cursor has been dragged at least `threshold`
   * away from the pressed dot, the end is whichever of the two edges out of
   * it is nearer to the cursor (distance to the line). An exact tie, or a
   * cursor still too close to the start, gives -1 (the applet's null).
   */
  function edgeChoice(state, startDot, cursor, width, height, threshold) {
    const t = threshold == null ? DEFAULT_THRESHOLD : threshold;
    const g = layout(state.n, state.q, width, height);
    const p = g.leftDots[startDot];
    if (dist(p, cursor) < t) return -1;
    const c1 = (startDot + 1) % state.n;
    const c2 = (startDot + state.n - 1) % state.n;
    const d1 = lineDist(cursor, p, g.leftDots[c1]);
    const d2 = lineDist(cursor, p, g.leftDots[c2]);
    if (d1 < d2) return c1;
    if (d2 < d1) return c2;
    return -1;
  }

  /* mousePressed: a drag starts only on an empty dot and only when the star
     is a single thread (the applet's Blank). */
  function press(state, dot) {
    if (blank(state.n, state.q)) return null;
    if (!Number.isInteger(dot) || dot < 0 || dot >= state.n) return null;
    if (isReached(state, dot)) return null;
    return { start: dot, end: -1, moving: null, endPoint: null };
  }

  /*
   * mouseDragged: the first drag event far enough from the start chooses the
   * end and keeps it (the applet locked EndPoint once it was set); after that
   * the moving point is the cursor projected onto the start-end line.
   */
  function drag(state, d, cursor, width, height, threshold) {
    if (!d) return null;
    if (d.end < 0) {
      const end = edgeChoice(state, d.start, cursor, width, height, threshold);
      const g = layout(state.n, state.q, width, height);
      return {
        start: d.start,
        end,
        moving: { x: cursor.x, y: cursor.y },
        endPoint: end >= 0 ? g.leftDots[end] : null,
      };
    }
    const g = layout(state.n, state.q, width, height);
    return {
      start: d.start,
      end: d.end,
      moving: nearestOnLine(cursor, g.leftDots[d.start], g.leftDots[d.end]),
      endPoint: d.endPoint,
    };
  }

  /*
   * mouseReleased: the coin is placed when the moving point is within the
   * threshold of the chosen end and that end is still empty. Returns the new
   * position and the vertex filled (-1 when nothing happened).
   */
  function release(state, d, threshold) {
    const t = threshold == null ? DEFAULT_THRESHOLD : threshold;
    if (!d || d.end < 0 || !d.moving || !d.endPoint) return { state, placed: -1 };
    if (dist(d.moving, d.endPoint) >= t) return { state, placed: -1 };
    if (isReached(state, d.end)) return { state, placed: -1 };
    const next = place(state, d.start, d.end);
    return next ? { state: next, placed: d.end } : { state, placed: -1 };
  }

  return {
    MIN_N, MAX_N, MIN_Q, MAX_Q, DEFAULT_N, DEFAULT_Q, DEFAULT_THRESHOLD,
    gcd, coprime, blank, reciprocal, neighbours,
    start, reset, setN, setQ, setHint, symbol,
    isReached, flags, canPlace, place, legalMoves, isIndependent, goal, stuck, result, describe,
    layout, lineDist, nearestOnLine, edgeChoice,
    press, drag, release,
  };
})();

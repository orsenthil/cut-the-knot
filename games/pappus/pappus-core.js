"use strict";

/*
 * Pappus — the geometry behind Alexander Bogomolny's Java applet Pappus
 * (cut-the-knot.org/pythagoras/Pappus.shtml; the page still embeds the applet).
 *
 * The applet starts with two lines: A,C on one and a,c on the other. A point B
 * rides on AC at t = 1/2 and a point b rides on ac at t = 1/3. Dragging an
 * endpoint keeps those parameters and moves B and b with their lines; dragging
 * B or b projects it back onto its line and updates the parameter. Six further
 * lines join an upper point to a lower one. Their crossings 1 = Bc∩bC,
 * 2 = Ac∩aC and 3 = Ab∩aB always lie on one line (Pappus' theorem). The applet's
 * Pappus/Dual radio pair only swaps which of the nine points and nine lines
 * carry visible names; the picture itself does not change.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them. The
 * intersection routine follows GeoSDoub.Intersect from the bytecode, including
 * its |determinant| < 1 parallel test; the exact variant is used for the
 * theorem's residuals in the logic test.
 */

const PappusCore = (() => {
  // The applet's getParameterInfo calls 400 by 250 optimal; RandomPoint uses
  // these four positions, and CreateMidPoint receives 1/(i+2) for i = 0, 1.
  const WIDTH = 400;
  const HEIGHT = 250;
  const MIN_X = 2;            // PointIsEligible: x > rect.x + 2
  const MIN_BOTTOM = 2;       // ... and y < rect.height - 2
  const EDGE = 1e-6;          // strict inequalities, kept strict after clamping
  const PARALLEL_EPS = 1;     // GeoSDoub.Intersect

  const ENDS = ["A", "C", "a", "c"];
  const MIDS = ["B", "b"];
  const HANDLES = ["A", "C", "a", "c", "B", "b"];
  const MODES = ["pappus", "dual"];
  const T = { B: 1 / 2, b: 1 / 3 };
  // The order of DoubLine objects in Reset(): two base lines, six joins,
  // then the Pappus line made in DrawPappusLine().
  const LINE_NAMES = ["A", "a", "B", "C", "c", "2", "b", "3", "1"];
  const POINT_NAMES = ["A", "B", "C", "a", "b", "c", "1", "2", "3"];
  const JOIN_NAMES = ["B", "C", "c", "2", "b", "3"];

  const START = {
    A: { x: WIDTH / 3, y: HEIGHT / 4 + 20 },
    C: { x: (2 * WIDTH) / 3, y: HEIGHT / 4 },
    a: { x: WIDTH / 3, y: (3 * HEIGHT) / 4 - 10 },
    c: { x: (2 * WIDTH) / 3, y: (3 * HEIGHT) / 4 },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const lerp = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(MIN_X + EDGE, p.x)),
      y: Math.min(HEIGHT - MIN_BOTTOM - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** DoubLine.CreateMidPoint(t): t*p + (1-t)*q. */
  function along(p, q, t) {
    return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
  }

  /** DoubLine.UpdateMidPoint(p): project p onto the line and recover its t. */
  function projectParameter(p, first, second) {
    const d = sub(first, second);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    return -dot(d, sub(second, p)) / len2;
  }

  /** Keep the two riders where their stored parameters put them. */
  function riders(s) {
    return {
      B: along(s.A, s.C, s.tB),
      b: along(s.a, s.c, s.tb),
    };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of ENDS) s[name] = { ...START[name] };
    s.tB = T.B;
    s.tb = T.b;
    for (const name of ENDS) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (Number.isFinite(o.tB)) s.tB = o.tB;
    if (Number.isFinite(o.tb)) s.tb = o.tb;
    Object.assign(s, riders(s));
    s.mode = MODES.includes(o.mode) ? o.mode : MODES[0];
    s.explored = false;
    s.moves = 0;
    return s;
  }

  /** The six joins, in the exact order in which Reset() adds m_Line2. */
  function joins(s) {
    return [
      { name: "B", a: s.A, b: s.c },
      { name: "C", a: s.A, b: s.b },
      { name: "c", a: s.C, b: s.a },
      { name: "2", a: s.C, b: s.b },
      { name: "b", a: s.B, b: s.a },
      { name: "3", a: s.B, b: s.c },
    ];
  }

  /**
   * The whole construction at one position, in board units. `crossings`
   * uses the page's labels: 1 = Bc∩bC, 2 = Ac∩aC, 3 = Ab∩aB. The applet
   * builds the same points in the order 3, 1, 2 and draws its magenta line
   * through 3 and 1, leaving 2 as the point that must land on it.
   */
  function compute(s) {
    const base = [
      { name: "A", a: s.A, b: s.C },
      { name: "a", a: s.a, b: s.c },
    ];
    const j = joins(s);
    const at = (i, k) => j[i][k];
    const third = intersect(at(1, "a"), at(1, "b"), at(4, "a"), at(4, "b"));
    const first = intersect(at(3, "a"), at(3, "b"), at(5, "a"), at(5, "b"));
    const second = intersect(at(0, "a"), at(0, "b"), at(2, "a"), at(2, "b"));
    const crossing = (p) => ({ point: p, nan: !finite(p) });
    const crossings = { "3": crossing(third), "1": crossing(first), "2": crossing(second) };
    const pappusLine = {
      name: "1",
      a: third,
      b: first,
      nan: !finite(third) || !finite(first),
    };
    const lines = [
      ...base,
      ...j,
      { name: "1", a: pappusLine.a, b: pappusLine.b, nan: pappusLine.nan },
    ];
    return { base, joins: j, crossings, pappusLine, lines, LINE_NAMES, POINT_NAMES };
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Independent (non-applet) measurements of the page's claim: the exact
   * crossings and how far point 2 is from the line through points 3 and 1.
   */
  function residuals(s) {
    const c = [
      intersectExact(s.A, s.b, s.a, s.B),             // 3 = Ab ∩ aB
      intersectExact(s.A, s.c, s.a, s.C),             // 2 = Ac ∩ aC
      intersectExact(s.B, s.c, s.b, s.C),             // 1 = Bc ∩ bC
    ];
    const scale = Math.max(1, ...[s.A, s.B, s.C, s.a, s.b, s.c].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y))));
    const collinearity = c.every(Boolean)
      ? distanceToLine(c[1], c[0], c[2]) / scale : Infinity;
    return { crossings: { "3": c[0], "2": c[1], "1": c[2] }, collinearity, scale };
  }

  /** The moves a player can make: six handles, two label views, new picture. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...MODES.map((mode) => ({ type: "mode", mode })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state };
      if (m.name === "B" || m.name === "b") {
        // UpdateMidPoint: dragging the rider changes t, then snaps it back
        // onto its base line (the applet does not clamp t to a segment).
        const first = m.name === "B" ? next.A : next.a;
        const second = m.name === "B" ? next.C : next.c;
        const t = projectParameter(p, first, second);
        if (t === null) return null;
        if (m.name === "B") next.tB = t;
        else next.tb = t;
        Object.assign(next, riders(next));
      } else {
        next[m.name] = p;
        // UpdateEndPoints: the riders keep their t when an end moves.
        Object.assign(next, riders(next));
      }
    } else if (m.type === "mode") {
      if (!MODES.includes(m.mode)) return null;
      next = { ...state, mode: m.mode };
    } else if (m.type === "reset") {
      // Reset() rebuilds the four corners and both t values but never
      // touches the canvas's m_WantDual radio choice.
      next = { ...start(), mode: state.mode };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MIN_X, MIN_BOTTOM, EDGE, PARALLEL_EPS,
    ENDS, MIDS, HANDLES, MODES, T, START, LINE_NAMES, POINT_NAMES, JOIN_NAMES,
    start, compute, joins, riders, residuals, legalMoves, move, result,
    intersect, intersectExact, along, projectParameter, distanceToLine,
    clampPoint, add, sub, mul, dot, cross, dist, finite,
  };
})();

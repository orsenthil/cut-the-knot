"use strict";

/*
 * Steiner's Chain, from Alexander Bogomolny's applet SteinerChain.
 *
 * There are two circles, A inside B, and a point P in the ring between them.
 * A first circle goes through P and touches both A and B. Each next circle
 * touches A, B and the circle before it. The chain goes on until a new circle
 * comes back to the first one; it "closes" if that last circle just touches it.
 *
 * Each step is a problem of Apollonius: find a circle tangent to three given
 * circles (P counts as a circle of radius 0). With signs s0, s1, s2 the
 * wanted circle (centre x, y and signed radius t) satisfies
 *     (x - xi)^2 + (y - yi)^2 = (t - si Ri)^2,   i = 0, 1, 2.
 * Subtracting the first equation from the other two leaves two linear
 * equations, so x and y are linear in t, and the first equation becomes a
 * quadratic in t. That is the applet's ApolloniusCircle class, with the signs
 * (1, -1, 1) it always uses.
 *
 * Three changes to the applet, all needed for the puzzle its page states:
 *  - When the three centres are on one line (always so for concentric A and B
 *    at the first step) the applet's equations have determinant 0 and it drew
 *    nothing. solveCollinear handles it.
 *  - The applet's pixel tolerances (stop within 3, "closed" within 2) are
 *    shrunk for circles smaller than 6 units, where they could end a chain
 *    after three tiny circles and call it closed.
 *  - Where the applet could loop for ever (circles that touch, specks smaller
 *    than a pixel) the chain stops, with a reason.
 *
 * No document, no window: one global, SteinerChainCore.
 */
const SteinerChainCore = (() => {
  const VIEW = { x: 100, y: 15, width: 440, height: 430 };
  const KEYS = ["p", "b2", "b1", "c2", "c1"];
  const SIGNS = [1, -1, 1];
  const STOP = 3;     // the chain ends when a new circle is this near the first
  const CLOSE = 2;    // the applet's eyes opened within this much of touching
  const SMALL = 6;    // below this radius both tolerances shrink in proportion
  const SAME = 1;     // two centres closer than this are the same circle
  const LIMIT = 600;  // most circles ever drawn
  const EXACT = 0.01; // a gap this small is called touching

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finiteCircle = (c) =>
    Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r) && c.r < 1e7 &&
    Math.abs(c.x) < 1e7 && Math.abs(c.y) < 1e7;

  /* ----------------------------------------------------------- Apollonius */

  /**
   * For centres on (or all but on) one line, where the applet's formulas divide
   * by zero. The same two linear equations in (x, y, t), measured from the
   * first centre, are solved as a point plus a multiple k of a direction; k
   * then comes from the quadratic.
   */
  function solveCollinear(ci, signs) {
    const [c0, c1, c2] = ci;
    const row = (c, s) => {
      const dx = c.x - c0.x, dy = c.y - c0.y;
      return {
        m: [-2 * dx, -2 * dy, 2 * (s * c.r - signs[0] * c0.r)],
        f: c.r * c.r - c0.r * c0.r - dx * dx - dy * dy,
      };
    };
    const p = row(c1, signs[1]), q = row(c2, signs[2]);
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const n = [
      p.m[1] * q.m[2] - p.m[2] * q.m[1],
      p.m[2] * q.m[0] - p.m[0] * q.m[2],
      p.m[0] * q.m[1] - p.m[1] * q.m[0],
    ];
    const pp = dot(p.m, p.m), qq = dot(q.m, q.m), pq = dot(p.m, q.m);
    const gram = dot(n, n);
    if (!(gram > 1e-12 * pp * qq)) return null; // the two equations say the same
    const al = (p.f * qq - q.f * pq) / gram, be = (q.f * pp - p.f * pq) / gram;
    const base = [0, 1, 2].map((i) => al * p.m[i] + be * q.m[i]);
    // x^2 + y^2 = (t - s0 R0)^2
    const t0 = base[2] - signs[0] * c0.r;
    const a = n[0] * n[0] + n[1] * n[1] - n[2] * n[2];
    const b = 2 * (base[0] * n[0] + base[1] * n[1] - t0 * n[2]);
    const c = base[0] * base[0] + base[1] * base[1] - t0 * t0;
    let disc = b * b - 4 * a * c;
    if (Math.abs(a) < 1e-12 * gram || disc < -1e-9 * b * b) return null;
    disc = Math.sqrt(Math.max(0, disc));
    return [(-b + disc) / 2 / a, (-b - disc) / 2 / a].map((k) => ({
      x: c0.x + base[0] + k * n[0],
      y: c0.y + base[1] + k * n[1],
      r: Math.abs(base[2] + k * n[2]),
    }));
  }

  /** The applet's ApolloniusCircle.Compute: two circles, or null. */
  function solve(ci, signs) {
    const s = signs || SIGNS;
    const [c0, c1, c2] = ci;
    const A1 = 2 * (c1.x - c0.x), A2 = 2 * (c2.x - c0.x);
    const B1 = 2 * (c1.y - c0.y), B2 = 2 * (c2.y - c0.y);
    const info = (c) => c.x * c.x + c.y * c.y - c.r * c.r;
    const o = info(c0), D1 = o - info(c1), D2 = o - info(c2);
    const K = A1 * B2 - A2 * B1;
    if (Math.abs(K) < 0.01) return solveCollinear(ci, s);
    const G = (B1 * D2 - B2 * D1) / K;
    const I = -(A1 * D2 - A2 * D1) / K;
    const E1 = 2 * (s[0] * c0.r - s[1] * c1.r);
    const E2 = 2 * (s[0] * c0.r - s[2] * c2.r);
    const mx = (B1 * E2 - B2 * E1) / K;
    const my = -(A1 * E2 - A2 * E1) / K;
    const a = mx * mx + my * my - 1;
    if (Math.abs(a) < 0.001) return null;
    const b = 2 * (mx * G + my * I - mx * c0.x - my * c0.y + s[0] * c0.r);
    const c = G * G + I * I - 2 * G * c0.x - 2 * I * c0.y + o;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [(-b + root) / 2 / a, (-b - root) / 2 / a].map((t) => ({
      x: mx * t + G, y: my * t + I, r: Math.abs(t),
    }));
  }

  /* ------------------------------------------------------------- the chain */

  const tolerance = (base, p, q) => base * Math.min(1, Math.min(p.r, q.r) / SMALL);

  /**
   * The chain through p between circles a (inner) and b (outer), built as the
   * applet's update() builds it. end: "back" (a circle came back to the
   * first), "broken" (no next circle), "stuck" or "long".
   */
  function chain(a, b, p) {
    const used = [];
    const wasUsed = (c) => used.some((u) => dist(c, u) < SAME);
    const next = (from) => {
      const both = solve([a, b, from]);
      if (!both) return null;
      const pick = wasUsed(both[0]) ? both[1] : both[0];
      return finiteCircle(pick) ? pick : null;
    };
    let current = next({ x: p.x, y: p.y, r: 0 });
    if (!current) return { circles: used, end: "broken" };
    used.push(current);
    for (;;) {
      const c = next(current);
      if (!c) return { circles: used, end: "broken" };
      if (wasUsed(c)) return { circles: used, end: "stuck" };
      used.push(c);
      current = c;
      if (used.length >= 3) {
        const first = used[0];
        if (dist(first, c) < first.r + c.r + tolerance(STOP, first, c)) {
          return { circles: used, end: "back" };
        }
      }
      if (used.length >= LIMIT) return { circles: used, end: "long" };
    }
  }

  /* ------------------------------------------------------------ the theory */

  /**
   * How many chain circles fit in one full turn between circle a and circle b
   * around it, as a real number, or null when a is not strictly inside b.
   * With the inversive distance cosh d = (R^2 + r^2 - e^2) / (2Rr),
   * the count is PI / asin(tanh(d / 2)). A whole number means the chain closes.
   */
  function perTurn(a, b) {
    const e = dist(a, b);
    if (!(a.r > 0) || !(e + a.r < b.r)) return null;
    const cosh = (b.r * b.r + a.r * a.r - e * e) / (2 * b.r * a.r);
    const half = Math.sqrt((cosh - 1) / (cosh + 1)); // tanh(d / 2)
    return Math.PI / Math.asin(Math.min(1, half));
  }

  /** Everything the page shows, from the five points. */
  function compute(state) {
    const a = { x: state.c1.x, y: state.c1.y, r: dist(state.c1, state.b1) };
    const b = { x: state.c2.x, y: state.c2.y, r: dist(state.c2, state.b2) };
    const n = perTurn(a, b);
    const inRing = n !== null && dist(state.p, a) > a.r + 1e-9 && dist(state.p, b) < b.r - 1e-9;
    const built = chain(a, b, state.p);
    const circles = built.circles;
    let gap = null;
    if (built.end === "back") {
      const first = circles[0], last = circles[circles.length - 1];
      gap = dist(first, last) - first.r - last.r;
    }
    const closed = gap !== null &&
      Math.abs(gap) < tolerance(CLOSE, circles[0], circles[circles.length - 1]);
    return {
      a, b, perTurn: n, nested: n !== null, inRing,
      circles, end: built.end, gap, closed,
      exact: closed && Math.abs(gap) < EXACT,
    };
  }

  /** The status line, in words that match the picture. */
  function describe(state) {
    const d = compute(state);
    const count = d.circles.length;
    const circlesWord = count === 1 ? "1 circle" : `${count} circles`;
    if (!d.nested) {
      return "Circle A is not completely inside circle B, so there is no ring. " +
        (count ? "The circles still drawn are not a Steiner chain. " : "") +
        "Move or resize A or B.";
    }
    if (!d.inRing) {
      return "P is not inside the ring between A and B. " +
        (count ? "The circles still drawn are not a Steiner chain in the ring. " : "") +
        "Drag P into the ring.";
    }
    if (d.end === "long") {
      return `The ring is so narrow somewhere that the chain was cut off after ${circlesWord}.`;
    }
    if (d.end !== "back") {
      return `The chain stops after ${circlesWord}: the next one cannot be worked out. Move P or a circle.`;
    }
    const turn = `(These two circles have room for ${d.perTurn.toFixed(3)} circles in one turn.)`;
    const size = Math.abs(d.gap) < 0.1 ? "less than 0.1" : Math.abs(d.gap).toFixed(1);
    if (d.exact) return `The chain closes: ${circlesWord}, and the last one touches the first.`;
    if (d.closed) {
      return `Very nearly closed: ${circlesWord}, but the last one ` +
        (d.gap < 0 ? `overlaps the first by ${size}` : `misses the first by ${size}`) +
        ` units. ${turn}`;
    }
    return `The chain does not close: circle ${count} ` +
      (d.gap < 0 ? `overlaps the first by ${size} units. ` : `stops ${size} units short of the first. `) +
      turn;
  }

  /* -------------------------------------------------------------- position */

  /** The applet's Reset on its 640 by 450 canvas. */
  function start() {
    return {
      c1: { x: 300, y: 225 }, b1: { x: 420, y: 225 },
      c2: { x: 320, y: 235 }, b2: { x: 513, y: 235 },
      p: { x: 480, y: 225 },
      moves: 0, explored: false,
    };
  }

  const inside = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A whole-pixel point kept on the board. */
  function clampPoint(p) {
    return {
      x: inside(Math.round(p.x), VIEW.x + 4, VIEW.x + VIEW.width - 4),
      y: inside(Math.round(p.y), VIEW.y + 4, VIEW.y + VIEW.height - 4),
    };
  }

  function changed(state, patch) {
    const same = Object.keys(patch).every((k) => patch[k].x === state[k].x && patch[k].y === state[k].y);
    if (same) return state;
    return Object.assign({}, state, patch, { moves: state.moves + 1, explored: true });
  }

  /** Drag one point. Dragging a centre leaves the rim point, so the size changes. */
  function withPoint(state, key, p) {
    if (!KEYS.includes(key) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    return changed(state, { [key]: clampPoint(p) });
  }

  /** Drag a whole circle (1 is A, 2 is B) by (dx, dy), keeping its size. */
  function withCircle(state, which, dx, dy) {
    if ((which !== 1 && which !== 2) || !Number.isFinite(dx) || !Number.isFinite(dy)) return state;
    const c = state["c" + which], r = state["b" + which];
    const limit = (v, u, w, lo, hi) => inside(v, Math.min(0, lo - Math.min(u, w)), Math.max(0, hi - Math.max(u, w)));
    const mx = limit(Math.round(dx), c.x, r.x, VIEW.x + 4, VIEW.x + VIEW.width - 4);
    const my = limit(Math.round(dy), c.y, r.y, VIEW.y + 4, VIEW.y + VIEW.height - 4);
    return changed(state, {
      ["c" + which]: { x: c.x + mx, y: c.y + my },
      ["b" + which]: { x: r.x + mx, y: r.y + my },
    });
  }

  /** Which circle a press at p takes hold of, as in the applet: A, else B. */
  function circleAt(state, p) {
    if (dist(p, state.c1) < dist(state.c1, state.b1)) return 1;
    if (dist(p, state.c2) < dist(state.c2, state.b2)) return 2;
    return 0;
  }

  return {
    VIEW, KEYS, SIGNS, LIMIT, EXACT,
    solve, chain, perTurn, compute, describe,
    start, clampPoint, withPoint, withCircle, circleAt,
  };
})();

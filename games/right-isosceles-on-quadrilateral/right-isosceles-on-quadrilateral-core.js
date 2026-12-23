"use strict";

/*
 * Right Isosceles Triangles on a Quadrilateral: the logic of Alexander
 * Bogomolny's applet RIsoscelesOnQuadri, transcribed from its bytecode.
 *
 * On each side of a quadrilateral ABCD sits a right isosceles triangle whose
 * long side is that side; its right-angle corner (the "apex") is the centre of
 * the square on the side. The apexes are P (on AB), Q (BC), R (CD) and S (DA).
 * With "Same orientation" ticked all four are on the same hand of their sides;
 * unticked, Q and S swap to the other hand.
 *
 * Key idea: with the corners as complex numbers and u = C - A, v = D - B, the
 * segments PR and QS are fixed mixtures of u and v. With all four on the same
 * hand, QS is PR turned by a quarter turn, so they are equal and
 * perpendicular. With Q and S swapped, PR and QS share their midpoint.
 *
 * No document, no window, no storage: one global. A position is plain data in
 * the applet's screen coordinates (y grows downwards).
 */
const RightIsoscelesOnQuadrilateralCore = (() => {
  // The page gives the applet 400 x 400, and the checkbox panel and imprint
  // take the bottom of that; 350 is the height chosen here for the canvas.
  const WIDTH = 400;
  const HEIGHT = 350;
  const COINCIDENT = 1;     // Compute(): apexes closer than this have "met"
  const MARK = 10;          // new RightAngle(10)
  const CORNERS = ["A", "B", "C", "D"];
  // init()'s angles for the four corners on the opening circle.
  const ANGLES = { A: 0.1, B: 5.235987755982989, C: 4.1887902047863905, D: 1.727875959474386 };
  const OPTIONS = ["same", "names", "hint"];

  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** PointIsEligible: a drag is followed only strictly inside these bounds. */
  function eligible(p) {
    return isPoint(p) && p.x > 2 && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - 2;
  }

  /** The nearest whole-unit edge of the eligible area, for the page's handles. */
  function clampPoint(p) {
    if (!isPoint(p)) return null;
    return {
      x: Math.max(3, Math.min(WIDTH - 1, p.x)),
      y: Math.max(1, Math.min(HEIGHT - 3, p.y)),
    };
  }

  /** init(): circle about (w/2, h/2 + 20) of radius min(w, h) / 3, an int. */
  function initialCorners() {
    const r = Math.floor(Math.min(WIDTH, HEIGHT) / 3);
    const cx = WIDTH / 2, cy = HEIGHT / 2 + 20;
    const out = {};
    for (const n of CORNERS) {
      out[n] = { x: cx + r * Math.cos(ANGLES[n]), y: cy + r * Math.sin(ANGLES[n]) };
    }
    return out;
  }

  /*
   * "Same orientation" starts ticked. The page's first applet leaves the names
   * off and its second one (beside the explanation) turns them on; the port
   * starts with them on, because the status line speaks of P, Q, R and S.
   */
  function start() {
    return Object.assign(initialCorners(), { same: true, names: true, hint: false });
  }

  function midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  /** GetVertex(a, b, k): step from the midpoint by half of AB turned a quarter. */
  function apex(a, b, k) {
    const m = midpoint(a, b);
    return { x: m.x + (a.y - m.y) * k, y: m.y - (a.x - m.x) * k };
  }

  /** The point where the lines AC and BD cross, or null if they have none. */
  function crossing(a, c, b, d) {
    const ux = c.x - a.x, uy = c.y - a.y, vx = d.x - b.x, vy = d.y - b.y;
    const den = ux * vy - uy * vx;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((b.x - a.x) * vy - (b.y - a.y) * vx) / den;
    return { x: a.x + ux * t, y: a.y + uy * t };
  }

  /** RightAngle.Mark: the corner drawn at v between the arms to p and q. */
  function rightAngleMark(v, p, q) {
    const dp = dist(v, p), dq = dist(v, q);
    if (dp < 2 || dq < 2) return null;
    const a = { x: (p.x - v.x) * MARK / dp, y: (p.y - v.y) * MARK / dp };
    const b = { x: (q.x - v.x) * MARK / dq, y: (q.y - v.y) * MARK / dq };
    return [
      { x: v.x + b.x, y: v.y + b.y },
      { x: v.x + a.x + b.x, y: v.y + a.y + b.y },
      { x: v.x + a.x, y: v.y + a.y },
    ];
  }

  /** Compute(): the apexes and the applet's Finished flag. */
  function compute(s) {
    const { A, B, C, D } = s;
    const k = s.same ? -1 : 1;
    const P = apex(A, B, -1), Q = apex(B, C, k), R = apex(C, D, -1), S = apex(D, A, k);
    const gapPR = dist(P, R), gapQS = dist(Q, S);
    const meetPR = gapPR < COINCIDENT, meetQS = gapQS < COINCIDENT;
    const finished = meetPR || (!s.same && meetQS);
    return {
      P, Q, R, S, gapPR, gapQS, meetPR, meetQS, finished,
      // Draw(): the diagonals and their right-angle marks appear when finished.
      X: finished ? crossing(A, C, B, D) : null,
    };
  }

  /** ShowNames(): which names are written, and where. */
  function labels(s) {
    const g = compute(s);
    const out = CORNERS.map((n) => ({ key: n, text: n, at: s[n] }));
    const pair = (a, b, met) => {
      if (g.finished && met) out.push({ key: a, text: `${a}, ${b}`, at: g[a] });
      else out.push({ key: a, text: a, at: g[a] }, { key: b, text: b, at: g[b] });
    };
    pair("P", "R", g.meetPR);
    pair("Q", "S", g.meetQS);
    return out;
  }

  /** The next position, or null for a move the applet would not make. */
  function move(s, m) {
    if (!s || !m) return null;
    if (m.type === "corner") {
      const p = { x: m.x, y: m.y };
      if (!CORNERS.includes(m.name) || !eligible(p)) return null;
      return Object.assign({}, s, { [m.name]: p });
    }
    if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      return Object.assign({}, s, { [m.name]: m.value });
    }
    if (m.type === "reset") return Object.assign({}, s, initialCorners());
    return null;
  }

  /** The line under the picture. The applet itself prints no messages. */
  function describe(s) {
    const g = compute(s);
    const n = (x) => (x < 10 ? x.toFixed(1) : String(Math.round(x)));
    if (g.finished) {
      const tail = "AC and BD are now (within a hair) equally long and at right angles.";
      if (s.same) return `P and R meet, and so do Q and S. ${tail}`;
      if (g.meetPR && g.meetQS) return `P and R meet, and so do Q and S. ${tail}`;
      if (g.meetPR) return `P and R meet, halfway between Q and S, all on one line. ${tail}`;
      return `Q and S meet, halfway between P and R, all on one line. ${tail}`;
    }
    if (s.same) {
      return `PR and QS are equally long and at right angles. P to R: ${n(g.gapPR)}.`;
    }
    return `PR and QS have the same middle point. P to R: ${n(g.gapPR)}. Q to S: ${n(g.gapQS)}.`;
  }

  return {
    WIDTH, HEIGHT, COINCIDENT, MARK, CORNERS, ANGLES, OPTIONS,
    dist, eligible, clampPoint, initialCorners, start, midpoint, apex, crossing,
    rightAngleMark, compute, labels, move, describe,
  };
})();

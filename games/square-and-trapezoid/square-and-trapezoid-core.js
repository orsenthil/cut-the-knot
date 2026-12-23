"use strict";

/*
 * Square, Similarity and Slopes, from Alexander Bogomolny's applet
 * SquareAndTrapezoid.
 *
 * ABCD is a square and E slides along the line AB. F is where DE meets BC,
 * G is where AF meets CE, and the claim is that BG is perpendicular to DE.
 * The applet also marks H, where BG meets DE, and on request the points L
 * and M where AG and BG meet the line CD, which the proof uses.
 *
 * The idea the code relies on: measured in sides of the square from A, with
 * E = (e, 0), every point has a simple formula (k = e^2 - e + 1):
 *   F = (1, (e-1)/e)          G = (e^2/k, e(e-1)/k)
 *   H = (e(e+1), e(e-1)) / (e^2+1)
 *   L = (e/(e-1), 1)          M = (1 + 1/e, 1)
 * so G - B is a multiple of (1, e) and E - D = (e, -1): the dot product is 0.
 * porting/check-square-and-trapezoid.mjs compares these with the applet's own
 * line intersections.
 *
 * No document, no window. One global, SquareAndTrapezoidCore. The position is
 * plain data: { x, y, d, names, statement, extra }, where (x, y) is the corner
 * A in board units (y downwards), d = E.x - A.x, and the three flags are the
 * applet's three checkboxes.
 */
const SquareAndTrapezoidCore = (() => {
  const WIDTH = 500;          // the applet is 500 wide
  const HEIGHT = 460;         // about the height of its canvas
  const SIDE = 108;           // min(width/2, canvasHeight/2) / 2.2, in whole units
  const MARGIN = 8;           // E and the square stay this far inside the sides
  const TOP = 14;             // room above C and D
  const NEAR = 1;             // the applet stops computing with E this close to A or B
  const MARK_MIN = 2;         // RightAngle.Mark draws nothing for shorter arms
  const OPTIONS = ["names", "statement", "extra"];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (v, other) => (Number.isFinite(v) ? v : other);

  /** The applet's opening picture: A an eighth across, E two thirds of a side
      beyond B. Names start on here; the other two boxes start off. */
  function start() {
    return {
      x: WIDTH / 8,
      y: (WIDTH - SIDE) / 2 + SIDE,
      d: SIDE + (2 * SIDE) / 3,
      names: true,
      statement: false,
      extra: false,
    };
  }

  /** E dragged to board x-coordinate px. It only moves along the line AB. */
  function dragE(state, px) {
    const d = clamp(finite(px, state.x + state.d), MARGIN, WIDTH - MARGIN) - state.x;
    return Object.assign({}, state, { d });
  }

  /** The square (and E with it) shifted by (dx, dy), as far as the board allows. */
  function moveSquare(state, dx, dy) {
    const lo = Math.max(MARGIN, MARGIN - state.d);
    const hi = Math.min(WIDTH - MARGIN - SIDE, WIDTH - MARGIN - state.d);
    return Object.assign({}, state, {
      x: clamp(state.x + finite(dx, 0), lo, hi),
      y: clamp(state.y + finite(dy, 0), SIDE + TOP, HEIGHT - TOP),
    });
  }

  /** One of the three checkboxes. */
  function option(state, name, value) {
    if (!OPTIONS.includes(name)) return state;
    return Object.assign({}, state, { [name]: !!value });
  }

  /** "A" or "B" when E is on that corner (within one unit), otherwise null. */
  function degenerate(state) {
    if (Math.abs(state.d) < NEAR) return "A";
    if (Math.abs(state.d - SIDE) < NEAR) return "B";
    return null;
  }

  /** Which of the three configurations the applet draws. */
  function placeOfE(state) {
    const on = degenerate(state);
    if (on) return "at-" + on;
    if (state.d > SIDE) return "beyond-B";
    if (state.d > 0) return "between";
    return "beyond-A";
  }

  const ratio = (state) => state.d / SIDE;

  /** All the points in board units. With E on A or B the derived points are null. */
  function points(state) {
    const at = (u, v) => ({ x: state.x + u * SIDE, y: state.y - v * SIDE });
    const p = {
      A: at(0, 0), B: at(1, 0), C: at(1, 1), D: at(0, 1),
      E: { x: state.x + state.d, y: state.y },
      F: null, G: null, H: null, L: null, M: null,
    };
    if (degenerate(state)) return p;
    const e = ratio(state);
    const k = e * e - e + 1;
    const n = e * e + 1;
    p.F = at(1, (e - 1) / e);
    p.G = at((e * e) / k, (e * (e - 1)) / k);
    p.H = at((e * (e + 1)) / n, (e * (e - 1)) / n);
    p.L = at(e / (e - 1), 1);
    p.M = at(1 + 1 / e, 1);
    return p;
  }

  /** Is p between a and b? (For three points of one line.) */
  const between = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

  /** The two outer points of three points on a line, as the applet draws them. */
  function span(p, q, r) {
    if (between(q, p, r)) return [p, r];
    if (between(r, p, q)) return [p, q];
    return [q, r];
  }

  const LINES = [["A", "B", "E"], ["B", "C", "F"], ["C", "D"], ["D", "A"],
    ["C", "E"], ["A", "F", "G"], ["D", "E", "F"], ["B", "G", "H"]];

  /** The eight solid segments, as pairs of points. With E on A or B only the
      ones that need no derived point are left (shorter, or missing: null). */
  function segments(state) {
    const p = points(state);
    return LINES.map((names) => {
      const known = names.map((n) => p[n]).filter(Boolean);
      if (known.length === 3) return span(known[0], known[1], known[2]);
      return known.length === 2 ? known : null;
    });
  }

  const EXTRA = {
    "beyond-B": ["CL", "GL", "EL", "GM"],
    "between": ["CM", "AL", "EL", "BM", "LD"],
    "beyond-A": ["HM", "EL", "DM"],
  };

  /** The dashed segments of the "extra" box, named by their ends. */
  function extraSegments(state) {
    return EXTRA[placeOfE(state)] || [];
  }

  /** Whether the right-angle corner at H is big enough to draw. */
  function canMark(state) {
    const p = points(state);
    if (!p.H) return false;
    const far = (q) => Math.hypot(p.H.x - q.x, p.H.y - q.y) >= MARK_MIN;
    return far(p.B) && far(p.E);
  }

  /** The angle between the lines BG and DE in degrees, or null. */
  function angle(state) {
    const p = points(state);
    if (!p.G) return null;
    const ux = p.G.x - p.B.x, uy = p.G.y - p.B.y;
    const vx = p.E.x - p.D.x, vy = p.E.y - p.D.y;
    return (Math.atan2(Math.abs(ux * vy - uy * vx), Math.abs(ux * vx + uy * vy)) * 180) / Math.PI;
  }

  const inside = (q) => q.x >= 0 && q.x <= WIDTH && q.y >= 0 && q.y <= HEIGHT;

  /** The names of the derived points that lie off the board. */
  function offBoard(state) {
    const p = points(state);
    const wanted = state.extra ? ["F", "G", "H", "L", "M"] : ["F", "G", "H"];
    return wanted.filter((n) => p[n] && !inside(p[n]));
  }

  const list = (names) => (names.length < 2 ? names.join("")
    : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

  /** The status line. */
  function describe(state) {
    const where = placeOfE(state);
    if (where === "at-A") {
      return "E is on A: DE runs along DA, parallel to BC, so there is no point F. Move E off the corner.";
    }
    if (where === "at-B") {
      return "E is on B: F and G both fall on B, so there is no line BG. Move E off the corner.";
    }
    const e = ratio(state).toFixed(2).replace("-", "−");
    const place = where === "beyond-B" ? "E is on AB extended beyond B"
      : where === "between" ? "E is on the side AB"
        : "E is on AB extended beyond A";
    let text = place + " (AE = " + (where === "beyond-A" ? e.replace("−", "") : e) +
      " × AB). BG and DE meet at H at " + angle(state).toFixed(1) + "°.";
    if (state.statement && !canMark(state)) {
      text += " H is too close to a corner to draw the right-angle mark.";
    }
    const off = offBoard(state);
    if (off.length) {
      text += " Off the board: " + list(off) + ".";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, SIDE, MARGIN, TOP, OPTIONS,
    start, dragE, moveSquare, option, degenerate, placeOfE, ratio,
    points, span, segments, extraSegments, canMark, angle, offBoard, describe,
  };
})();

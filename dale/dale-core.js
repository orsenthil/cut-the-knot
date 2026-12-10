"use strict";

/*
 * Dale, from Alexander Bogomolny's applet Dale.
 *
 * Six points are built from three positive numbers a, b and c:
 *
 *   1: (a, 1/b)      2: (1/a, b)
 *   3: (bc, b)       4: (1/(bc), 1/b)
 *   5: (1/a, c/a)    6: (a, a/c)
 *
 * They are the intersections of the six lines x = a, x = 1/a, y = b,
 * y = 1/b, y = cx and y = x/c. Every dot can be dragged inside the
 * picture; dragging one dot reads a, b and c off the dragged dot and
 * two reference dots, exactly as the applet's UpdateRelatedDots does
 * for each dot, and then rebuilds all six points from the new a, b, c.
 * (Rebuilding all six gives the same result as the applet's per-dot
 * updates: the dots it leaves alone depend only on the numbers that
 * the drag did not change, and the dragged dot's other coordinate is
 * reset to the value its defining line requires.)
 *
 * The surprise the picture is built to show: the three segments
 * 1-2, 3-4 and 5-6 always pass through one point,
 *   Q = ((abc + 1)/(a + bc), (ab + c)/(a + bc)).
 * On segment 1-2, Q is the fraction a/(a+bc) of the way from 1 to 2;
 * on each of the other two it is the fraction bc/(a+bc) of the way
 * along. For a, b, c > 0 those fractions lie between 0 and 1, so Q is
 * on the segments themselves, not just on their lines.
 *
 * Position (plain data): { a, b, c, points } with the six points as
 * { x, y } in maths coordinates. One global, DaleCore, no DOM.
 */
const DaleCore = (() => {
  const A0 = 1.8, B0 = 1.8, C0 = 2.0;   // the starting numbers
  const X_MAX = 4.5, Y_MAX = 2.7;       // the picture's maths ranges

  const finite = (v) => typeof v === "number" && Number.isFinite(v);

  /** The six points determined by a, b and c. */
  function pointsFrom(a, b, c) {
    return [
      { x: a, y: 1 / b },
      { x: 1 / a, y: b },
      { x: b * c, y: b },
      { x: 1 / (b * c), y: 1 / b },
      { x: 1 / a, y: c / a },
      { x: a, y: a / c },
    ];
  }

  function stateFrom(a, b, c) {
    return { a, b, c, points: pointsFrom(a, b, c) };
  }

  /**
   * The starting position. start({ a, b, c }) uses the given numbers
   * when all three are finite and non-zero; anything else gives the
   * applet's opening picture.
   */
  function start(options) {
    const o = options || {};
    if (finite(o.a) && finite(o.b) && finite(o.c) && o.a !== 0 && o.b !== 0 && o.c !== 0) {
      return stateFrom(o.a, o.b, o.c);
    }
    return stateFrom(A0, B0, C0);
  }

  /** Inside the picture: strictly right of and above the axes, not past the far edges. */
  function eligible(p) {
    return Boolean(p) && finite(p.x) && finite(p.y) &&
      p.x > 0 && p.y > 0 && p.x <= X_MAX && p.y <= Y_MAX;
  }

  /**
   * The position after dragging dot `index` (0 to 5) to maths point p,
   * or null when the drag is not allowed: a dot that is not there, a
   * point outside the picture, or a reference dot that would force a
   * zero or infinite a, b or c.
   *
   * Which numbers a drag changes, dot by dot (the applet's switch):
   *   1: a from its x;            b, c unchanged
   *   2: a from 1/x;              b from 1/y of dot 1; c unchanged
   *   3: b from its y;            a, c unchanged
   *   4: b from 1/y;              a, c unchanged
   *   5: a from 1/x, c from y/x;  b unchanged
   *   6: a from its x, c from x/y; b unchanged
   */
  function dragPoint(state, index, p) {
    if (!state || !Array.isArray(state.points) || state.points.length !== 6) return null;
    if (!Number.isInteger(index) || index < 0 || index > 5 || !eligible(p)) return null;
    const pts = state.points;
    for (const q of pts) if (!q || !finite(q.x) || !finite(q.y)) return null;

    let a, b, c;
    switch (index) {
      case 0:
        a = p.x; b = pts[1].y; c = pts[4].y / pts[4].x; break;
      case 1:
        a = 1 / p.x; b = 1 / pts[0].y; c = pts[4].y / pts[4].x; break;
      case 2:
        a = pts[0].x; b = p.y; c = pts[4].y / pts[4].x; break;
      case 3:
        a = pts[0].x; b = 1 / p.y; c = pts[4].y / pts[4].x; break;
      case 4:
        a = 1 / p.x; b = pts[1].y; c = p.y / p.x; break;
      default:
        a = p.x; b = pts[1].y; c = p.x / p.y; break;
    }
    if (!finite(a) || !finite(b) || !finite(c) || a === 0 || b === 0 || c === 0) return null;
    return stateFrom(a, b, c);
  }

  /**
   * The common point of the three joining lines, Q above, or null when
   * a + bc = 0 (then the three lines are parallel and have no finite
   * common point) or the numbers are not usable.
   */
  function meetPoint(state) {
    if (!state || !finite(state.a) || !finite(state.b) || !finite(state.c)) return null;
    const d = state.a + state.b * state.c;
    if (d === 0 || !finite(d)) return null;
    return { x: (state.a * state.b * state.c + 1) / d, y: (state.a * state.b + state.c) / d };
  }

  /** An illustration has neither a win nor a loss. */
  function result(/* state */) {
    return null;
  }

  return { A0, B0, C0, X_MAX, Y_MAX, start, pointsFrom, eligible, dragPoint, meetPoint, result };
})();

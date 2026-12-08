"use strict";

/*
 * Thebault's Problem I, from Alexander Bogomolny's applet Thebault1.
 *
 * Drag any corner of a parallelogram. On each side stands a square; the four
 * square centres are E (on AB), F (on BC), G (on CD) and H (on DA). Thebault's
 * theorem says EFGH is a square, whether the four squares point inside or
 * outside the parallelogram. The invariant is a quarter turn: the vector from
 * one centre to the next is the old half-diagonal turned through 90 degrees.
 *
 * The applet's canvas was 400 by 300. init() put A=(w/2-w/4+w/9, h/2-h/10),
 * B=(w/2+w/4+w/9, h/2-h/10), C=(w/2+w/4-w/9, h/2+h/10),
 * D=(w/2-w/4-w/9, h/2+h/10), with names hidden. There were no menus: dragging
 * a corner translated the next corner by the same vector (TranslateT), so the
 * figure stayed a parallelogram. DrawSquare always rotated the far endpoint
 * about the near one by -pi/2, which puts its squares on the outside of the
 * opening figure; the page proves both sides, so this port adds an Inside
 * choice and a "show both" box.
 *
 * Everything here is DOM-free plain data: one global, no window or document,
 * so the page and porting/check-thebault-1.mjs can both use it.
 */
const Thebault1Core = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;
  const NAMES = ["A", "B", "C", "D"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sq = (p) => dot(p, p);
  const dist = (p, q) => Math.sqrt(sq(sub(p, q)));
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({ x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) });

  /** The position a new figure starts from. Options are plain data. */
  function start(options) {
    const o = options || {};
    const w = WIDTH, h = HEIGHT;
    const fallback = {
      A: { x: w / 2 - w / 4 + w / 9, y: h / 2 - h / 10 },
      B: { x: w / 2 + w / 4 + w / 9, y: h / 2 - h / 10 },
      C: { x: w / 2 + w / 4 - w / 9, y: h / 2 + h / 10 },
      D: { x: w / 2 - w / 4 - w / 9, y: h / 2 + h / 10 },
    };
    const p = {};
    for (const name of NAMES) p[name] = finite(o[name]) ? clampPoint(o[name]) : fallback[name];
    return {
      ...p,
      side: o.side === "in" ? "in" : "out",
      both: !!o.both,
      showNames: !!o.showNames,
    };
  }

  /** The four corners a player can take hold of. */
  function legalMoves(state) {
    return NAMES.slice();
  }

  /**
   * The applet's mouseDragged: after moving a corner, TranslateT moves the
   * *next* corner by the same vector, so the opposite corners still balance.
   * A is followed by B, B by C, C by D and D by A.
   */
  function move(state, name, point) {
    const i = NAMES.indexOf(name);
    if (i < 0 || !finite(point)) return state;
    const at = clampPoint(point);
    const nxt = NAMES[(i + 1) % 4];
    const afterNext = NAMES[(i + 2) % 4];
    const last = NAMES[(i + 3) % 4];
    // TranslateT(selected, next, after-next, last): next = selected + after-next - last.
    const shifted = add(at, sub(state[afterNext], state[last]));
    return { ...state, [name]: at, [nxt]: shifted };
  }

  /** Options are independent of the figure, exactly as the page's two cases are. */
  function option(state, key, value) {
    if (key === "side") return { ...state, side: value === "out" ? "out" : "in" };
    if (key === "both") return { ...state, both: !!value };
    if (key === "showNames") return { ...state, showNames: !!value };
    return state;
  }

  /** An illustration never ends in a win or a loss. */
  function result(state) {
    return null;
  }

  /**
   * DrawSquare's quarter turn, in screen coordinates (y grows downwards).
   * GeoSDoub.Rotate(P, V, pi/2, -1) puts the far endpoint at P + (dy, -dx),
   * so DrawSquare's fourth point is q + (dy, -dx): outside the opening
   * parallelogram. The other sign gives the inside squares.
   */
  function square(p, q, side) {
    const d = sub(q, p);
    const n = side === "out" ? { x: d.y, y: -d.x } : { x: -d.y, y: d.x };
    const r = add(q, n);
    const centre = { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 };
    return { centre, vertices: [p, q, r, add(p, n)] };
  }

  /** One of the two families of four squares and their four centres. */
  function family(s, side) {
    const edges = [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"]];
    const squares = edges.map(([p, q]) => square(s[p], s[q], side));
    const centres = squares.map((x) => x.centre);
    const sides = centres.map((c, i) => dist(c, centres[(i + 1) % 4]));
    const diagonals = [dist(centres[0], centres[2]), dist(centres[1], centres[3])];
    const O = { x: (s.A.x + s.C.x) / 2, y: (s.A.y + s.C.y) / 2 };
    return {
      squares, centres, sides, diagonals,
      E: centres[0], F: centres[1], G: centres[2], H: centres[3],
      area: sq(sub(centres[1], centres[0])),
      isSquare: Math.max(...sides) - Math.min(...sides) < 1e-6 &&
        Math.abs(diagonals[0] - diagonals[1]) < 1e-6 &&
        Math.abs(dot(sub(centres[1], centres[0]), sub(centres[3], centres[0]))) < 1e-6,
      O,
    };
  }

  /** Everything the page needs to draw and to describe: no DOM, no storage. */
  function compute(s) {
    const O = { x: (s.A.x + s.C.x) / 2, y: (s.A.y + s.C.y) / 2 };
    const area = Math.abs(cross(sub(s.B, s.A), sub(s.D, s.A)));
    const inside = family(s, "in");
    const outside = family(s, "out");
    return {
      A: s.A, B: s.B, C: s.C, D: s.D, O,
      // A pixel of pointer rounding must not turn a flattened figure back
      // into a "square": the board is measured in screen pixels.
      valid: area > 1,
      area,
      sideArea: sq(sub(s.D, s.A)) + sq(sub(s.B, s.A)),
      inside, outside,
      shown: s.both ? [inside, outside] : [s.side === "out" ? outside : inside],
      side: s.side, both: s.both, showNames: s.showNames,
    };
  }

  /** The line under the board: words, not classes; demos have no ending. */
  function describe(f, s) {
    if (!f.valid) return "The four corners lie in a straight line, so the squares cannot make a new square.";
    if (f.both) {
      return "Both sets of centres make a square. Their areas add up to " +
        Math.round(f.sideArea) + " square pixels, the area of the squares on two sides.";
    }
    const part = f.side === "out" ? "Outside" : "Inside";
    const word = f.shown[0].isSquare ? "still make a square" : "do not make a square";
    return part + " squares: their four centres " + word + ". Drag a corner to try another shape.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, NAMES,
    start, legalMoves, move, option, result, compute, describe,
    square, family, add, sub, dot, cross, sq, dist, clampPoint,
  };
})();

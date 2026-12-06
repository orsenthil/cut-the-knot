"use strict";

/*
 * Square Rectangle, from Alexander Bogomolny's applet SquareRectangle.
 *
 * A square ABCD stands on a line, with a third point U further along the same
 * line. On the segment from D to U a rectangle DEFU of the same area as the
 * square is built, and both shapes are cut into the same pieces: each piece of
 * the square slides, without turning, to its place in the rectangle.
 *
 * The idea the code relies on: with s = AB, w = AU and d = DU, the rectangle
 * is d long and s*s/d wide. Its other long side EF crosses the square's side AD
 * a distance t = s*s/w below D. Cuts parallel to DU, spaced t apart going down
 * the square, make strips; strip number i slides i*s to the right. The little
 * corner above DU is split by the perpendicular from C to DU.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SquareRectangleCore. Positions are in board units,
 * y pointing down, as on the applet's canvas.
 */
const SquareRectangleCore = (() => {
  const VIEW = { x: -28, y: 10, width: 648, height: 328 };
  const BASE = 220;        // the height of the line carrying A, B and U
  const MIN_SIDE = 50;     // shortest and longest side of the square
  const MAX_SIDE = 180;
  const A_MIN = 95;        // keeps the rectangle's corner E on the board
  const U_MIN = 10;
  const X_MAX = 590;
  const SLACK = 3;         // the applet cuts only when U.x > B.x + 3
  const COLORS = 9;        // the applet's palette, used round and round
  const TINY = 6;          // a piece with less area than this can't be seen
  const EPS = 1e-9;

  /* The applet's opening picture on its 600 wide canvas: A at w/5, B at 2w/5
     and U at 4.5w/5. */
  const START = { a: 120, b: 240, u: 540 };

  const NAMES = { A: "a", B: "b", U: "u" };

  function start(keep) {
    return {
      a: START.a, b: START.b, u: START.u, colorful: false,
      explored: !!(keep && keep.explored), moves: 0,
    };
  }

  /** How far a point may slide along the line, as [low, high]. */
  function range(state, name) {
    if (name === "A") return [Math.max(A_MIN, state.b - MAX_SIDE), state.b - MIN_SIDE];
    if (name === "B") return [state.a + MIN_SIDE, Math.min(X_MAX, state.a + MAX_SIDE)];
    return [U_MIN, X_MAX];
  }

  /** A, B and U slide only along their line, as in the applet. */
  function move(state, name, x) {
    const key = NAMES[name];
    if (!key || !Number.isFinite(x)) return state;
    const [lo, hi] = range(state, name);
    const to = Math.max(lo, Math.min(hi, Math.round(x)));
    if (to === state[key]) return state;
    return Object.assign({}, state, { [key]: to, explored: true, moves: state.moves + 1 });
  }

  function setColorful(state, on) {
    if (!!on === state.colorful) return state;
    return Object.assign({}, state, { colorful: !!on, explored: true, moves: state.moves + 1 });
  }

  const pt = (x, y) => ({ x, y });
  const shifted = (poly, v) => poly.map((p) => pt(p.x + v.x, p.y + v.y));

  /** Drops corners that fall on top of the one before (whole-number cases). */
  function tidy(poly) {
    return poly.filter((p, i) => {
      const q = poly[(i + poly.length - 1) % poly.length];
      return Math.hypot(p.x - q.x, p.y - q.y) > 1e-7;
    });
  }

  function area(poly) {
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return Math.abs(sum) / 2;
  }

  /**
   * The whole picture. `cut` is false while U is not far enough to the right
   * of B; then only the square is drawn. Otherwise `pieces` holds each piece
   * as it lies in the square and in the rectangle, `shift` the slide between
   * the two and `color` its palette number (null for the piece that is already
   * in both shapes and stays put).
   */
  function figure(state) {
    const s = state.b - state.a;
    const w = state.u - state.a;
    const A = pt(state.a, BASE), B = pt(state.b, BASE), U = pt(state.u, BASE);
    const C = pt(state.b, BASE - s), D = pt(state.a, BASE - s);
    const out = { s, w, A, B, C, D, U, cut: state.u > state.b + SLACK, pieces: [], lines: [] };
    if (!out.cut || !(s > 0)) { out.cut = false; return out; }

    const d2 = w * w + s * s;
    const k = (s * s) / d2;
    const across = pt(-s * k, w * k);          // from D to E: s*s/d long, square to DU
    const E = pt(D.x + across.x, D.y + across.y);
    const F = pt(U.x + across.x, U.y + across.y);
    const t = (s * s) / w;
    const m = w / s;
    const n = Math.ceil(m - EPS);              // lines parallel to DU that meet AD
    const along = (s * w) / d2;
    const foot = pt(D.x + along * w, D.y + along * s);   // from C onto DU
    const Sc = pt(U.x - s, BASE);              // where EF meets the base line

    const left = [];                           // on AD
    const right = [];                          // on BC, or on AB once below B
    for (let i = 0; i < n; i++) {
      left.push(pt(A.x, D.y + i * t));
      const y = D.y + (i + 1) * t;
      right.push(y > BASE + EPS ? pt(A.x + (w - i * s), BASE) : pt(B.x, y));
    }

    const add = (name, color, square, shift) => {
      const sq = tidy(square);
      out.pieces.push({ name, color, square: sq, rect: shifted(sq, shift), shift });
    };
    add("stays", null,
      n > 2 ? [D, left[1], right[1], right[0]] : [D, left[1], right[1], B, right[0]], pt(0, 0));
    add("left tip", 0, [C, foot, right[0]], pt(-s, 0));
    add("right tip", 1, [D, C, foot], pt(w - s, s));
    for (let i = 1; i <= n - 3; i++) {
      add("strip", i + 1, [left[i], left[i + 1], right[i + 1], right[i]], pt(i * s, 0));
    }
    if (n > 2) {
      add("last strip", n - 1,
        [left[n - 2], left[n - 1], right[n - 1], B, right[n - 2]], pt((n - 2) * s, 0));
    }
    add("corner", n, [A, left[n - 1], right[n - 1]], pt((n - 1) * s, 0));

    /* The applet's lines, apart from the square itself. */
    const line = (p, q, kind) => out.lines.push({ p, q, kind });
    line(U, D, "rect"); line(D, E, "rect"); line(E, F, "rect"); line(F, U, "rect");
    line(B, U, "base");
    line(C, foot, "cut");
    for (let i = 2; i < n; i++) line(left[i], right[i], "cut");
    for (let i = 1; i <= n - 1 - 1; i++) {
      const x = B.x + i * s;
      const onDU = pt(x, D.y + (i + 1) * t);
      const low = i === n - 2 ? pt(x, BASE) : pt(x, D.y + (i + 2) * t);
      line(low, onDU, "cut");
    }

    Object.assign(out, {
      E, F, Sa: E, Sb: foot, Sc, t, m, strips: n,
      length: Math.sqrt(d2),
      width: (s * s) / Math.sqrt(d2),
      ratio: 1 + m * m,                        // length : width of the rectangle
      tiny: out.pieces.filter((p) => area(p.square) < TINY).length,
    });
    return out;
  }

  /** What the status line says about the picture. */
  function status(state) {
    const f = figure(state);
    if (!f.cut) {
      return (state.u > state.b ? "U is only just past B" : "U is not to the right of B") +
        ", so only the square is drawn. Slide U further right.";
    }
    const total = f.pieces.length;
    let text = "The square and the slanted rectangle have the same area. The rectangle is " +
      f.ratio.toFixed(2) + " times as long as it is wide. " + total + " pieces: one stays put and the other " +
      (total - 1) + " slide into new places without turning.";
    if (f.tiny) {
      text += f.tiny === 1 ? " One piece is too small to see here." : " " + f.tiny + " pieces are too small to see here.";
    }
    if (!state.colorful) text += " Tick Colorful to see which piece goes where.";
    else {
      text += " Pieces of one color match; the plain one stays.";
      if (total - 1 > COLORS) text += " The nine colors repeat.";
    }
    return text;
  }

  return {
    VIEW, BASE, MIN_SIDE, MAX_SIDE, A_MIN, U_MIN, X_MAX, SLACK, COLORS, TINY,
    start, range, move, setColorful, figure, status, area,
  };
})();

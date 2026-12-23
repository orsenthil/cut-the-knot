"use strict";

/*
 * Two Triples of Similar Triangles, from Alexander Bogomolny's applet SimTri.
 *
 * Nine points sit in a 3 by 3 grid, points[i][j]: row i is the triangle
 * A(i+1) B(i+1) C(i+1) and column j is the triangle X1 X2 X3 for X = A, B, C.
 * All three rows keep one shape (the page's triangle ABC) and all three
 * columns keep another (its triangle 123), each with the same orientation.
 *
 * The applet's highlight switch says which of the two shapes a drag changes.
 * With ABC highlighted, the dragged corner reshapes its own row, and the same
 * corner of the other two rows moves to copy that shape. With 123 highlighted
 * the same happens with rows and columns swapped. The other shape survives
 * because the rebuilt column is a fixed complex combination of the two columns
 * that did not move.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, SimTriCore. The position is plain data and
 * every function returns a new one.
 */
const SimTriCore = (() => {
  /*
   * The page embedded the applet at 600 by 450; the canvas was what the CTK
   * imprint and the row of checkboxes left of that, taken here as 600 by 420.
   */
  const WIDTH = 600;
  const HEIGHT = 420;
  const MODES = ["abc", "123"];
  const LETTERS = ["A", "B", "C"];

  /* Two corners closer than this give no side to copy a shape from. */
  const NO_SIDE = 1e-6;
  /* A corner sent further than this from the origin is refused. */
  const FAR = 1e6;
  /* Below these, in board units, the picture shows a dot or a flat triangle. */
  const DOT = 2;
  const FLAT = 1.5;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (z, w) => ({ x: z.x * w.x - z.y * w.y, y: z.x * w.y + z.y * w.x });
  const div = (z, w) => {
    const d = w.x * w.x + w.y * w.y;
    return { x: (z.x * w.x + z.y * w.y) / d, y: (z.y * w.x - z.x * w.y) / d };
  };
  const len = (p) => Math.hypot(p.x, p.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /**
   * SimTriCanvas.UpdatePoint(a, b, c, d, e, f): the new d that makes triangle
   * d e f directly similar to a b c. The applet turns f about e through the
   * signed angle at b and scales by |ab|/|bc|; as complex numbers that is
   * d = e + (f - e)(a - b)/(c - b). Returns null when b and c coincide.
   */
  function follow(a, b, c, e, f) {
    const side = sub(c, b);
    if (len(side) < NO_SIDE) return null;
    return add(e, mul(sub(f, e), div(sub(a, b), side)));
  }

  /** The opening figure: SimTriCanvas.init(), in the same order. */
  function start(options) {
    const w = Math.trunc((options && options.width) || WIDTH);
    const h = Math.trunc((options && options.height) || HEIGHT);
    const int = (v) => Math.trunc(v);
    const center = { x: int(w / 2), y: int(h / 2) };
    const at = (x, y) => ({ x: int(x), y: int(y) });
    const twice = (p) => ({ x: 2 * p.x - center.x, y: 2 * p.y - center.y });
    const row1 = [at(w / 2, (h * 6) / 11), twice(at((w * 3) / 4, (h * 2) / 5)),
      twice(at((w * 5) / 6, (h * 19) / 35))];
    const row2 = [twice(at(w / 6, (h * 5) / 11)), at(w / 3, (h * 6) / 11), null];
    row2[2] = follow(row1[2], row1[0], row1[1], row2[0], row2[1]);
    const row3 = [at(w / 6, h / 7), null, null];
    // B3 and C3 copy the shape of column A.
    row3[1] = follow(row3[0], row2[0], row1[0], row2[1], row1[1]);
    row3[2] = follow(row3[0], row2[0], row1[0], row2[2], row1[2]);
    const points = [row1, row2, row3].map((row) =>
      row.map((p) => ({ x: (p.x + center.x) / 2, y: (p.y + center.y) / 2 })));
    return { width: w, height: h, points, mode: "abc", moves: 0, explored: false, refused: null };
  }

  const copy = (points) => points.map((row) => row.map((p) => ({ x: p.x, y: p.y })));

  /** The grid with rows and columns exchanged. */
  const transpose = (points) => [0, 1, 2].map((j) => [0, 1, 2].map((i) => points[i][j]));

  /** Drag in "abc" mode: rows i+1 and i+2 move their corner j to copy row i. */
  function dragRows(points, i, j, p) {
    const next = copy(points);
    next[i][j] = { x: p.x, y: p.y };
    const n = (j + 1) % 3, m = (j + 2) % 3;
    for (const k of [(i + 1) % 3, (i + 2) % 3]) {
      const q = follow(next[i][j], next[i][n], next[i][m], next[k][n], next[k][m]);
      if (!q) return { reason: "side" };
      if (!finite(q) || Math.abs(q.x) > FAR || Math.abs(q.y) > FAR) return { reason: "far" };
      next[k][j] = q;
    }
    return { points: next };
  }

  /**
   * Move point (row i, column j) to p, as SimTriCanvas.mouseDragged does.
   * Where the applet would divide by zero (the other two corners of the
   * highlighted triangle coincide) or throw a corner absurdly far away, the
   * points stay put and `refused` says why.
   */
  function withPoint(state, i, j, p) {
    if (![0, 1, 2].includes(i) || ![0, 1, 2].includes(j) || !finite(p)) return state;
    const flip = state.mode === "123";
    const r = flip
      ? dragRows(transpose(state.points), j, i, p)
      : dragRows(state.points, i, j, p);
    if (r.reason) return { ...state, refused: r.reason };
    return {
      ...state,
      points: flip ? transpose(r.points) : r.points,
      moves: state.moves + 1, explored: true, refused: null,
    };
  }

  /** The applet's two checkboxes: which shape is highlighted, and changed. */
  function withMode(state, mode) {
    if (!MODES.includes(mode) || mode === state.mode) return state;
    return { ...state, mode, explored: true, refused: null };
  }

  /** Back to the opening figure. The applet had no such button. */
  function reset(state) {
    return { ...start({ width: state.width, height: state.height }), explored: state.explored };
  }

  const pointName = (i, j) => LETTERS[j] + (i + 1);
  const rows = (state) => state.points;
  const columns = (state) => transpose(state.points);
  const rowName = (i) => `A${i + 1}B${i + 1}C${i + 1}`;
  const columnName = (j) => `${LETTERS[j]}1${LETTERS[j]}2${LETTERS[j]}3`;

  const longestSide = (t) => Math.max(len(sub(t[0], t[1])), len(sub(t[1], t[2])), len(sub(t[2], t[0])));

  /** "dot", "flat" or "triangle", as the picture shows it. */
  function kind(t) {
    const long = longestSide(t);
    if (long < DOT) return "dot";
    const u = sub(t[1], t[0]), v = sub(t[2], t[0]);
    return Math.abs(u.x * v.y - u.y * v.x) / long < FLAT ? "flat" : "triangle";
  }

  /** The three angles in degrees, at corners 0, 1 and 2. */
  function angles(t) {
    return [0, 1, 2].map((k) => {
      const u = sub(t[(k + 1) % 3], t[k]), v = sub(t[(k + 2) % 3], t[k]);
      return Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y)) * 180 / Math.PI;
    });
  }

  /**
   * How far the triangles of a family are from being directly similar, in
   * board units: each is rebuilt from two of its corners and the shape of the
   * family's largest triangle, and compared with its third corner.
   */
  function mismatch(family) {
    let ref = family[0];
    for (const t of family) if (longestSide(t) > longestSide(ref)) ref = t;
    // The corners p, q of the longest side of the reference, and the third, r.
    let best = 0;
    for (const k of [1, 2]) {
      if (len(sub(ref[(k + 1) % 3], ref[k])) > len(sub(ref[(best + 1) % 3], ref[best]))) best = k;
    }
    const p = best, q = (best + 1) % 3, r = (best + 2) % 3;
    if (len(sub(ref[q], ref[p])) < NO_SIDE) return 0;
    return Math.max(...family.map((t) => len(sub(t[r], follow(ref[r], ref[p], ref[q], t[p], t[q])))));
  }

  /** Is triangle u a slid copy of triangle t? */
  const slid = (t, u) => [1, 2].every((k) => len(sub(sub(u[k], t[k]), sub(u[0], t[0]))) < DOT);

  function analyse(state) {
    const r = rows(state), c = columns(state);
    const offBoard = [];
    state.points.forEach((row, i) => row.forEach((p, j) => {
      if (p.x < 0 || p.y < 0 || p.x > state.width || p.y > state.height) offBoard.push(pointName(i, j));
    }));
    const biggest = (family) => family.reduce((a, b) => (longestSide(b) > longestSide(a) ? b : a));
    const family = (list, names) => {
      const ref = biggest(list);
      return {
        kinds: list.map(kind),
        shape: kind(ref),
        angles: kind(ref) === "dot" ? null : angles(ref),
        // Two corners on the same spot leave the angles there meaningless.
        paired: kind(ref) !== "dot" && [0, 1, 2].some((k) => len(sub(ref[(k + 1) % 3], ref[k])) < DOT),
        mismatch: mismatch(list),
        dots: names.filter((_, k) => kind(list[k]) === "dot"),
      };
    };
    return {
      rows: family(r, [0, 1, 2].map(rowName)),
      columns: family(c, [0, 1, 2].map(columnName)),
      slidRows: slid(r[0], r[1]),
      slidColumns: slid(c[0], c[1]),
      offBoard,
    };
  }

  const list = (names) => names.length < 2
    ? names.join("")
    : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];

  /** The status line, in words. */
  function describe(state) {
    const a = analyse(state);
    const abc = state.mode === "abc";
    const out = [];
    if (state.refused === "side") {
      out.push("That corner did not move: the other two corners of its highlighted triangle " +
        "sit on top of each other, so there is no side to copy. Move one of those two, or press Reset.");
    } else if (state.refused === "far") {
      out.push("That corner did not move: it would have thrown another corner enormously far away.");
    }
    out.push(abc
      ? "ABC is highlighted: dragging changes the shape of the blue triangles."
      : "123 is highlighted: dragging changes the shape of the red triangles.");
    const dots = a.rows.dots.concat(a.columns.dots);
    if (dots.length) {
      out.push(`${list(dots)} ${dots.length > 1 ? "have each" : "has"} shrunk to a dot, ` +
        "so there is no shape to see there.");
    }
    const whole = (f) => f.shape !== "dot";
    if (whole(a.rows) && whole(a.columns)) {
      out.push(dots.length
        ? "The other blue triangles still match one another, and so do the other red ones."
        : "The three blue triangles have one shape and the three red triangles have another.");
    }
    if (a.rows.shape === "flat") out.push("The blue shape is flat: each blue triangle's corners lie on a line.");
    if (a.columns.shape === "flat") out.push("The red shape is flat: each red triangle's corners lie on a line.");
    if (a.slidRows && !a.rows.dots.length) {
      out.push("A1B1C1 and A2B2C2 are slid copies, so A3B3C3 is a slid copy too.");
    }
    if (a.offBoard.length) {
      out.push(`${list(a.offBoard)} ${a.offBoard.length > 1 ? "are" : "is"} off the board.`);
    }
    return out.join(" ");
  }

  /** An illustration has no win, loss or finish condition of its own. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, MODES, DOT, FLAT, follow, start, withPoint, withMode, reset, transpose,
    pointName, rowName, columnName, rows, columns, kind, angles, mismatch, analyse, describe, result,
  };
})();

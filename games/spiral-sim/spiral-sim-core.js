"use strict";

/*
 * Miquel's Point of a 4-line via Spiral Similarity, from Alexander Bogomolny's
 * applet SpiralSim.
 *
 * Four points A, B, C, D can be dragged. A spiral similarity (a turn and a
 * stretch about one centre O) takes segment AB onto CD, with A going to C and
 * B to D. The applet builds O like this: P is where the lines AB and CD cross,
 * and O is the second point where the circles ACP and BDP meet. Doing the same
 * with AC and BD (they cross at Q) gives the very same O.
 *
 * The idea the code relies on: with the points read as complex numbers, the
 * fixed point of the map z -> C + (D - C)/(B - A) * (z - A) is
 *   O = (A*D - B*C) / (A + D - B - C),
 * which stays accurate where intersecting two nearly tangent circles does not.
 * Swapping B and C leaves it unchanged, which is why both pictures share O.
 *
 * Logic only: no document, no window. It defines one global, SpiralSimCore.
 */
const SpiralSimCore = (() => {
  const WIDTH = 600;
  const HEIGHT = 450;
  const NAMES = ["A", "B", "C", "D"];
  const WHICH = ["abcd", "acbd", "both"];
  /* Relative tolerance for "exactly parallel" and the like. */
  const EPS = 1e-9;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, q) => ({ x: p.x * q.x - p.y * q.y, y: p.x * q.y + p.y * q.x });
  const div = (p, q) => {
    const n = q.x * q.x + q.y * q.y;
    return { x: (p.x * q.x + p.y * q.y) / n, y: (p.y * q.x - p.x * q.y) / n };
  };
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const same = (p, q) => dist(p, q) < 1e-7;
  const parallel = (u, v) => Math.abs(cross(u, v)) <= EPS * len(u) * len(v);

  /** Where line ab meets line cd; null if either has no direction or they are parallel. */
  function lineMeet(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    if (len(u) < 1e-7 || len(v) < 1e-7 || parallel(u, v)) return null;
    const t = cross(sub(c, a), v) / cross(u, v);
    return { x: a.x + u.x * t, y: a.y + u.y * t };
  }

  /** Circle through three points, or null if they are in line or not distinct. */
  function circleThrough(p, q, r) {
    const u = sub(q, p), v = sub(r, p);
    if (same(p, q) || same(p, r) || same(q, r) || parallel(u, v)) return null;
    const k = 2 * cross(u, v);
    const uu = dot(u, u), vv = dot(v, v);
    const c = { x: p.x + (v.y * uu - u.y * vv) / k, y: p.y + (u.x * vv - v.x * uu) / k };
    return { type: "circle", c, r: (dist(c, p) + dist(c, q) + dist(c, r)) / 3 };
  }

  /** Circle through q that touches, at p, the line through p with direction t. */
  function circleTouching(p, t, q) {
    const n = { x: -t.y, y: t.x };
    const w = sub(q, p);
    const nw = dot(n, w);
    if (Math.abs(nw) <= EPS * len(n) * len(w)) return null;
    const s = dot(w, w) / (2 * nw);
    return { type: "circle", c: { x: p.x + n.x * s, y: p.y + n.y * s }, r: Math.abs(s) * len(n) };
  }

  /*
   * The applet's circle through P, X and Y, where X lies on the first line and
   * Y on the second. When P is at infinity the circle is the line XY. When P
   * lands on X (or Y) the three points are only two, and the circle is the
   * limit: it touches that point's own line there. (The applet drew nothing.)
   */
  function circleOf(P, x, y, lineX, lineY) {
    if (same(x, y)) return null;
    if (!P) return { type: "line", a: x, b: y };
    if (same(P, x)) {
      const k = circleTouching(x, lineX, y);
      return k && Object.assign(k, { touches: "x" });
    }
    if (same(P, y)) {
      const k = circleTouching(y, lineY, x);
      return k && Object.assign(k, { touches: "y" });
    }
    return circleThrough(P, x, y) || { type: "line", a: x, b: y };
  }

  /**
   * Everything about the spiral similarity that takes a to c and b to d.
   * kind: "short"       one of the segments ab, cd has no length;
   *       "translation" ab and cd are equal and point the same way: no centre;
   *       "spiral"      there is exactly one centre O.
   */
  function analyse(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    const out = { kind: "spiral", P: null, O: null, ratio: null, turn: null,
      parallel: false, collinear: false, tangent: false, circles: [null, null] };
    if (len(u) < 1e-7 || len(v) < 1e-7) {
      out.kind = "short";
      // A segment shrunk onto a point: everything collapses onto c (ratio 0).
      return out;
    }
    out.parallel = parallel(u, v);
    out.collinear = out.parallel && parallel(u, sub(c, a)) && parallel(u, sub(d, a));
    out.P = lineMeet(a, b, c, d);
    const m = div(v, u);
    out.ratio = len(m);
    out.turn = Math.atan2(m.y, m.x) * 180 / Math.PI;
    const den = sub(u, v);
    if (len(den) <= 1e-7) {
      out.kind = "translation";
      out.ratio = 1;
      out.turn = 0;
    } else {
      // O = (a*d - b*c) / (a + d - b - c), measured from a to keep digits.
      const B = sub(b, a), C = sub(c, a), D = sub(d, a);
      const O = div(mul(B, C), add(B, sub(C, D)));
      out.O = add(a, O);
    }
    if (!out.collinear) {
      out.circles = [circleOf(out.P, a, c, u, v), circleOf(out.P, b, d, u, v)];
    }
    if (out.O && out.P) out.tangent = dist(out.O, out.P) <= 1e-6;
    return out;
  }

  /** The applet's starting picture; rnd in [0, 1) places D, as Math.random did. */
  function start(rnd) {
    const cx = WIDTH / 2, cy = HEIGHT / 2, r = Math.floor(Math.min(WIDTH, HEIGHT) / 4);
    const at = (angle) => ({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
    const A = at(-1.6), B = at(-0.2), C = at(-4.0);
    const k = circleThrough(A, B, C);
    const t = (rnd === undefined ? 0.5 : rnd) * 3.141592653589793;
    const D = { x: k.c.x + (k.r - 20) * Math.cos(t), y: k.c.y + (k.r - 20) * Math.sin(t) };
    const round = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) });
    return { A: round(A), B: round(B), C: round(C), D: round(D), which: "abcd", names: false };
  }

  function setPoint(state, name, p) {
    if (NAMES.indexOf(name) < 0 || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    const clamp = (v, hi) => Math.max(12, Math.min(hi - 12, Math.round(v)));
    return Object.assign({}, state, { [name]: { x: clamp(p.x, WIDTH), y: clamp(p.y, HEIGHT) } });
  }

  function option(state, key, value) {
    if (key === "which" && WHICH.indexOf(value) >= 0) return Object.assign({}, state, { which: value });
    if (key === "names") return Object.assign({}, state, { names: !!value });
    return state;
  }

  /** The diagrams on show: "abcd" maps A->C, B->D; "acbd" maps A->B, C->D. */
  function diagrams(state) {
    const { A, B, C, D } = state;
    const out = [];
    if (state.which !== "acbd") {
      out.push(Object.assign({ id: "abcd", from: "AB", to: "CD", cross: "P",
        ends: [A, B, C, D], circleNames: ["ACP", "BDP"], pairs: ["AC", "BD"] }, analyse(A, B, C, D)));
    }
    if (state.which !== "abcd") {
      out.push(Object.assign({ id: "acbd", from: "AC", to: "BD", cross: "Q",
        ends: [A, C, B, D], circleNames: ["ABQ", "CDQ"], pairs: ["AB", "CD"] }, analyse(A, C, B, D)));
    }
    return out;
  }

  const onBoard = (p) => p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;

  /* A number to two or three places that never rounds a near miss onto `mark`. */
  function number(x, places, mark, before, after) {
    const s = x.toFixed(places);
    if (Math.abs(x - mark) > 1e-9 && Number(s) === mark) {
      return (x > mark ? "just over " : "just under ") + before + mark + after;
    }
    return before + s + after;
  }

  function turnWords(turn) {
    const t = Math.abs(turn);
    if (t < 1e-7) return "no turn";
    if (Math.abs(t - 180) < 1e-7) return "a half turn";
    const size = number(t, 1, t < 90 ? 0 : 180, "", "°");
    // The board's y axis points down, so a positive angle looks clockwise.
    return "a turn of " + size + (turn > 0 ? " clockwise" : " anticlockwise");
  }

  function sentence(g) {
    const [a, b, c, d] = g.ends;
    if (g.kind === "short") {
      return "Segment " + (same(a, b) ? g.from : g.to) + " has shrunk to a point, so there is no spiral similarity of " +
        g.from + " onto " + g.to + " to build. Pull its ends apart.";
    }
    if (g.kind === "translation" && same(a, c) && same(b, d)) {
      return g.from + " and " + g.to + " are the same segment, end for end: nothing has to move (the identity), " +
        "so every point stays put and no single centre O is picked out.";
    }
    if (g.kind === "translation") {
      return g.from + " and " + g.to + " are equal, parallel and point the same way: " + g.from +
        " only has to slide onto " + g.to + " (a translation), so there is no centre O.";
    }
    const stretch = Math.abs(g.ratio - 1) < 1e-9 ? "no stretch (a pure rotation)"
      : "a stretch of " + number(g.ratio, 3, 1, "×", "");
    let s = "O turns " + g.from + " onto " + g.to + ": " + turnWords(g.turn) + " and " + stretch + ".";
    const straight = Math.abs(g.turn) < 1e-7 || Math.abs(Math.abs(g.turn) - 180) < 1e-7;
    if (straight && Math.abs(g.ratio - 1) >= 1e-9) s += " That is a pure central similarity.";
    if (g.collinear) {
      s += " All four points are on one line, so there are no two circles to cross.";
    } else if (g.parallel) {
      s += " " + g.from + " and " + g.to + " are parallel, so " + g.cross + " is infinitely far away and the circles flatten into the lines " +
        g.pairs[0] + " and " + g.pairs[1] + (g.circles[0] && g.circles[1] ? ", which cross at O." : ".");
    } else {
      const missing = g.circles.map((k, i) => (k ? null : g.circleNames[i])).filter(Boolean);
      const names = g.id === "abcd" ? ["A", "B", "C", "D"] : ["A", "C", "B", "D"];
      const hit = [a, b, c, d].findIndex((p) => same(g.P, p));
      if (missing.length) {
        s += " Two corners of circle " + missing.join(" and ") + " fall on one spot, so it cannot be drawn.";
      } else if (hit >= 0) {
        s += " " + g.cross + " sits on " + names[hit] + ", so a circle there is drawn touching that line.";
      }
      if (g.tangent) {
        s += missing.length ? " O is at " + g.cross + "." : " The circles only touch, at " + g.cross + ", so O = " + g.cross + ".";
      } else if (!missing.length) {
        s += " The circles " + g.circleNames[0] + " and " + g.circleNames[1] + " cross at " + g.cross + " and at O" +
          (dist(g.O, g.P) < 6 ? ", very close together but not the same point." : ".");
      }
      if (!onBoard(g.P)) s += " " + g.cross + " is off the picture.";
    }
    if (!onBoard(g.O)) s += " O is off the picture.";
    return s;
  }

  /** The line under the picture. */
  function describe(state) {
    const list = diagrams(state);
    if (list.length === 1) return sentence(list[0]);
    const [g, h] = list;
    let first = sentence(g), second = sentence(h), tail = "";
    if (g.O && h.O && dist(g.O, h.O) <= 1e-6 * (1 + len(g.O))) {
      const off = " O is off the picture.";
      first = first.replace(off, "");
      second = second.replace(off, "");
      tail = " It is the same O both times" + (onBoard(g.O) ? "." : ", off the picture.");
    }
    return first + " " + second + tail;
  }

  return { WIDTH, HEIGHT, NAMES, WHICH, start, setPoint, option, analyse, diagrams, describe,
    lineMeet, circleThrough, circleTouching, onBoard, dist };
})();

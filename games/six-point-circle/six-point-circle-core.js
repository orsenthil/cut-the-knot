"use strict";

/*
 * Six Point Circle, from Alexander Bogomolny's applet SixPointCircle.
 *
 * In a triangle ABC with orthocentre H, each of the quadrilaterals ABCH,
 * BCAH and CABH has perpendicular diagonals, so its side midpoints are the
 * corners of a rectangle. The circle round that rectangle also passes through
 * two altitude feet, which makes six points. Any two of the three circles
 * share a diameter, so there is only one circle, and it holds nine points:
 * the side midpoints M_A, M_B, M_C, the feet H_A, H_B, H_C and the midpoints
 * A_H, B_H, C_H of AH, BH, CH.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, SixPointCircleCore, so the page loads it
 * with a plain <script> and porting/check-six-point-circle.mjs loads it in
 * Node. The position is plain data (three corners, the chosen quadrilateral
 * and the names switch); every function returns a new value and leaves what it
 * was given untouched.
 *
 * Points are named in plain text with an underscore before a subscript.
 */
const SixPointCircleCore = (() => {
  /* The applet was 500 by 400 with its controls under the canvas. */
  const WIDTH = 500;
  const HEIGHT = 350;

  /* Corners closer than this to one line count as being on it. With corners on
     whole board units this happens only when they really are in line. */
  const FLAT = 0.001;
  /* Two of the points are at the same place when closer than this. */
  const SAME = 1e-7;

  const NINE = ["M_A", "M_B", "M_C", "H_A", "H_B", "H_C", "A_H", "B_H", "C_H"];

  /* SixPointCircleCanvas.DrawFat and DrawThin: the red outline and the blue
     diameters of each choice. `six` are the ends of the diameters' triples. */
  const VIEWS = {
    ABCH: {
      label: "ABCH",
      outline: ["A", "B", "C", "H"],
      diameters: [["M_A", "A_H"], ["M_C", "C_H"]],
      on: ["A_H", "M_A", "H_A", "C_H", "M_C", "H_C"],
    },
    BCAH: {
      label: "BCAH",
      outline: ["B", "C", "A", "H"],
      diameters: [["M_B", "B_H"], ["M_A", "A_H"]],
      on: ["B_H", "M_B", "H_B", "A_H", "M_A", "H_A"],
    },
    CABH: {
      label: "CABH",
      outline: ["C", "A", "B", "H"],
      diameters: [["M_C", "C_H"], ["M_B", "B_H"]],
      on: ["C_H", "M_C", "H_C", "B_H", "M_B", "H_B"],
    },
    All3: {
      label: "All 3",
      outline: ["A", "B", "C"],
      diameters: [["M_A", "A_H"], ["M_B", "B_H"], ["M_C", "C_H"]],
      on: NINE,
    },
  };

  /* SixPointCircleCanvas.DrawAltitudes: the thin grey lines, in its order. */
  const GREY = [
    ["B", "H_A"], ["C", "H_A"], ["B", "H_C"], ["A", "H_C"], ["A", "H_B"], ["C", "H_B"],
    ["A", "H"], ["B", "H"], ["C", "H"], ["H", "H_A"], ["H", "H_B"], ["H", "H_C"],
  ];

  const copy = (p) => ({ x: p.x, y: p.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  /** Foot of the perpendicular from p to the line bc (b itself when b = c). */
  function foot(p, b, c) {
    const d = sub(c, b), len = dot(d, d);
    if (!len) return copy(b);
    const t = dot(sub(p, b), d) / len;
    return { x: b.x + d.x * t, y: b.y + d.y * t };
  }

  /** The opening triangle: SixPointCircleCanvas.init() on its canvas. */
  function start(options) {
    const w = options && options.width ? options.width : WIDTH;
    const h = options && options.height ? options.height : HEIGHT;
    return {
      points: [
        { x: Math.trunc(w / 2 - 40), y: 20 },
        { x: 20, y: h - 40 },
        { x: w - 40, y: h - 40 },
      ],
      view: "ABCH",
      names: false,
    };
  }

  function setVertex(state, k, p) {
    if (![0, 1, 2].includes(k) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    const points = state.points.map(copy);
    points[k] = copy(p);
    return { ...state, points };
  }

  function option(state, key, value) {
    if (key === "view") {
      return Object.prototype.hasOwnProperty.call(VIEWS, value) ? { ...state, view: value } : state;
    }
    if (key === "names") return { ...state, names: Boolean(value) };
    return state;
  }

  /** Twice the area over the longest side: the triangle's smallest height. */
  function thinness(A, B, C) {
    const longest = Math.max(dist(A, B), dist(B, C), dist(C, A));
    return longest ? Math.abs(cross(sub(B, A), sub(C, A))) / longest : 0;
  }

  /**
   * Everything the picture shows. When the corners are in line (or two of them
   * coincide) there is no orthocentre and no circle: `flat` is true, and only
   * the corners, side midpoints and feet are given.
   */
  function construct(state) {
    const [A, B, C] = state.points.map(copy);
    const points = {
      A, B, C,
      M_A: mid(B, C), M_B: mid(C, A), M_C: mid(A, B),
      H_A: foot(A, B, C), H_B: foot(B, C, A), H_C: foot(C, A, B),
    };
    if (thinness(A, B, C) < FLAT) return { flat: true, points, N: null, r: null };

    /* H solves (H-A).(C-B) = 0 and (H-B).(A-C) = 0, written relative to A. */
    const b = sub(B, A), c = sub(C, A), a = sub(C, B);
    const first = 0;                 /* (H-A).a = 0 */
    const second = dot(b, c);        /* (H-A).c = b.c */
    const det = cross(a, c);
    const H = {
      x: A.x + (first * c.y - second * a.y) / det,
      y: A.y + (a.x * second - c.x * first) / det,
    };
    points.H = H;
    points.A_H = mid(H, A);
    points.B_H = mid(H, B);
    points.C_H = mid(H, C);

    /* As in Compute(): the centre is the circumcentre of M_A M_B M_C, and the
       radius is the mean of its three distances to them. */
    const N = circumcentre(points.M_A, points.M_B, points.M_C);
    const r = (dist(N, points.M_A) + dist(N, points.M_B) + dist(N, points.M_C)) / 3;
    points.N = N;
    return { flat: false, points, N, r };
  }

  /** Circumcentre of a triangle that is not flat. */
  function circumcentre(P, Q, R) {
    const q = sub(Q, P), r = sub(R, P);
    const d = 2 * cross(q, r);
    const qq = dot(q, q), rr = dot(r, r);
    return { x: P.x + (r.y * qq - q.y * rr) / d, y: P.y + (q.x * rr - r.x * qq) / d };
  }

  /** The name of the corner with a right angle, or null. */
  function rightAngleAt(state) {
    const p = state.points;
    for (let k = 0; k < 3; k++) {
      const u = sub(p[(k + 1) % 3], p[k]), v = sub(p[(k + 2) % 3], p[k]);
      const size = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
      if (size && Math.abs(dot(u, v)) <= 1e-12 * size) return "ABC"[k];
    }
    return null;
  }

  /** The nine names, grouped by the place they are at. */
  function places(con) {
    const groups = [];
    for (const name of NINE) {
      const p = con.points[name];
      if (!p) continue;
      const g = groups.find((x) => dist(con.points[x[0]], p) < SAME);
      if (g) g.push(name); else groups.push([name]);
    }
    return groups;
  }

  const inside = (p) => p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;

  /** Which of H, N and the nine points lie outside the board. */
  function offBoard(con) {
    return ["H", "N", ...NINE].filter((n) => con.points[n] && !inside(con.points[n]));
  }

  /** The part of segment pq inside the board (with a margin), or null. */
  function clipSegment(p, q, margin) {
    const m = margin === undefined ? 20 : margin;
    const d = sub(q, p);
    let lo = 0, hi = 1;
    const axes = [[p.x, d.x, -m, WIDTH + m], [p.y, d.y, -m, HEIGHT + m]];
    for (const [s, delta, min, max] of axes) {
      if (delta === 0) {
        if (s < min || s > max) return null;
        continue;
      }
      let a = (min - s) / delta, z = (max - s) / delta;
      if (a > z) { const t = a; a = z; z = t; }
      lo = Math.max(lo, a);
      hi = Math.min(hi, z);
    }
    if (lo > hi) return null;
    const at = (t) => ({ x: p.x + d.x * t, y: p.y + d.y * t });
    return [lo === 0 ? copy(p) : at(lo), hi === 1 ? copy(q) : at(hi)];
  }

  /**
   * The circle as points to join up. A very large circle (a nearly flat
   * triangle) is given only as the arc that can pass near the board, so that
   * the drawing never handles a huge radius.
   */
  function circlePoints(N, r) {
    const out = [];
    const huge = r > 2000;
    const centre = { x: WIDTH / 2, y: HEIGHT / 2 };
    const middle = huge ? Math.atan2(centre.y - N.y, centre.x - N.x) : 0;
    const half = huge ? Math.min(Math.PI, 900 / r) : Math.PI;
    const steps = 360;
    for (let i = 0; i <= steps; i++) {
      const t = middle - half + (2 * half * i) / steps;
      out.push({ x: N.x + r * Math.cos(t), y: N.y + r * Math.sin(t) });
    }
    return { closed: !huge, points: out };
  }

  const list = (names) => names.length < 2 ? names.join("")
    : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];

  /** What the picture shows, in words, for the status line. */
  function describe(state) {
    const con = construct(state);
    if (con.flat) {
      return "A, B and C lie in a straight line, so there is no point H and no circle. " +
        "Move a corner off the line.";
    }
    const view = VIEWS[state.view];
    const lines = view.diameters.map((d) => d[0] + " to " + d[1]);
    const out = [];
    if (state.view === "All3") {
      out.push("All 3: the circle holds all nine points. The blue lines " + list(lines) +
        " cross at its centre N.");
    } else {
      out.push(view.label + ": its circle goes through " + view.on.slice(0, 3).join(", ") +
        " and " + view.on.slice(3).join(", ") + ". The blue lines " + list(lines) + " go right across it.");
    }
    const groups = places(con);
    const shared = groups.filter((g) => g.length > 1);
    const right = rightAngleAt(state);
    if (right) out.push("The angle at " + right + " is a right angle, so H sits on " + right + ".");
    if (shared.length) {
      out.push("The nine points fill only " + groups.length + " places: " +
        shared.map((g) => g.join(" = ")).join("; ") + ".");
    } else {
      const near = groups.some((g, i) => groups.slice(i + 1).some((h) =>
        dist(con.points[g[0]], con.points[h[0]]) < 6));
      out.push("The nine points are in nine different places" +
        (near ? ", though some dots overlap." : "."));
    }
    const off = offBoard(con).filter((n) => n !== "N");
    if (off.length) out.push("Off the board: " + list(off) + ".");
    return out.join(" ");
  }

  /**
   * Where to write the names. `items` are {text, at, away}: the anchor and an
   * optional point the label should lean away from. Each label takes the first
   * of sixteen spots round its anchor that covers the fewest other labels,
   * dots and board edges. Returns the label centres, in the same order.
   */
  function layoutLabels(items, sizeOf, dots) {
    const boxes = [];
    const overlap = (a, b) =>
      Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
      Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const dotBoxes = dots.map((p) => ({ x0: p.x - 6, y0: p.y - 6, x1: p.x + 6, y1: p.y + 6 }));
    return items.map((item) => {
      const size = sizeOf(item);
      const base = item.away
        ? Math.atan2(item.at.y - item.away.y, item.at.x - item.away.x) : -Math.PI / 2;
      let best = null;
      for (let ring = 0; ring < 3; ring++) {
        for (let i = 0; i < 16; i++) {
          const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
          const t = base + turn;
          const gap = 12 + ring * 13;
          const cx = item.at.x + Math.cos(t) * (gap + size.w / 2 - 3);
          const cy = item.at.y + Math.sin(t) * (gap + size.h / 2 - 3);
          const x = Math.max(size.w / 2 + 1, Math.min(WIDTH - size.w / 2 - 1, cx));
          const y = Math.max(size.h / 2 + 1, Math.min(HEIGHT - size.h / 2 - 1, cy));
          const box = { x0: x - size.w / 2, y0: y - size.h / 2, x1: x + size.w / 2, y1: y + size.h / 2 };
          let cost = ring * 20 + Math.abs(turn) * 4 + Math.hypot(x - cx, y - cy) * 3;
          for (const other of boxes) cost += overlap(box, other) * 3;
          for (const other of dotBoxes) cost += overlap(box, other) * 2;
          if (!best || cost < best.cost) best = { cost, x, y, box };
        }
      }
      boxes.push(best.box);
      return { x: best.x, y: best.y };
    });
  }

  /** An illustration has no win, loss or finish condition of its own. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, NINE, VIEWS, GREY,
    start, setVertex, option, construct, circumcentre, foot, thinness, rightAngleAt,
    places, offBoard, clipSegment, circlePoints, describe, layoutLabels, result,
  };
})();

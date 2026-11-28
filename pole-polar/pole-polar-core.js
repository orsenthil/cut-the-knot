"use strict";

/*
 * Poles and polars with respect to a circle — Alexander Bogomolny's applet
 * PolePolar (cut-the-knot.org/Curriculum/Geometry/PolePolar.shtml).
 *
 * A pole is a point and its polar is a line. For a circle with centre O and
 * radius R, the inverse of a pole P is P' on ray OP with OP·OP' = R²; the
 * polar is the line through P' perpendicular to OP. Going the other way, the
 * pole of a line is the inverse of the foot of the perpendicular from O to
 * that line. Applet methods: Inversion.Invert, GetPolar, GetPerp, GetPole and
 * GeoSDoub.NearestPoint.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, PolePolarCore, so the page loads it with a
 * plain <script> and porting/check-pole-polar.mjs can load it in Node. Every
 * position is plain data in board units, and no function changes its input.
 */

const PolePolarCore = (() => {
  /* The applet's canvas is 600 by 450; the SVG uses the same 4:3 shape at a
   * scale of 2/3, so all of its pixel constants divide by 1.5. */
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 12;                 // room for a handle on the edge
  const R0 = 50;                  // applet: floor(min(600, 450) / 6) / 1.5
  const EDGE = 20 / 3;            // applet's new-polar endpoints at y = 10 and h - 10
  const COLORS = [
    "#cc3333", "#339933", "#333399", "#cc3333", "#2e7d32",
    "#1a56db", "#d32f2f", "#b2868e", "#c026d3", "#b27300",
  ];

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** The starting circle: applet O = (w/2 * 4/7, h/2), A = O - (r, 0). */
  function start() {
    const o = point(VIEW.width / 2 * 4 / 7, VIEW.height / 2);
    return {
      O: o,
      A: point(o.x - R0, o.y),
      items: [],
      nextId: 1,
      explored: false,
    };
  }

  function reset(state) {
    const s = start();
    s.explored = state.explored;
    return s;
  }

  /** Applet AddPole(): a random point inside a margin of min(w, h)/5. */
  function addPole(state, rand) {
    const r = rand || Math.random;
    const margin = Math.min(VIEW.width, VIEW.height) / 5;
    const p = point(
      margin + r() * (VIEW.width - 2 * margin),
      margin + r() * (VIEW.height - 2 * margin),
    );
    const item = { id: state.nextId, type: "pole", point: p, color: state.items.length % COLORS.length };
    return {
      O: state.O, A: state.A,
      items: state.items.concat([item]),
      nextId: state.nextId + 1,
      explored: true,
    };
  }

  /** Applet AddPolar(): both new endpoints sit on the top and bottom edges. */
  function addPolar(state, rand) {
    const r = rand || Math.random;
    const margin = Math.min(VIEW.width, VIEW.height) / 5;
    const x1 = margin + r() * (VIEW.width - 2 * margin);
    const x2 = margin + r() * (VIEW.width - 2 * margin);
    const item = {
      id: state.nextId, type: "line",
      a: point(x1, EDGE), b: point(x2, VIEW.height - EDGE),
      color: state.items.length % COLORS.length,
    };
    return {
      O: state.O, A: state.A,
      items: state.items.concat([item]),
      nextId: state.nextId + 1,
      explored: true,
    };
  }

  /** Applet Remove(): a stack, so the newest pair goes away first. */
  function removeLast(state) {
    if (!state.items.length) return state;
    return Object.assign({}, state, { items: state.items.slice(0, -1) });
  }

  /** Handle names in the order they are drawn, for keyboard navigation. */
  function handleNames(state) {
    const names = ["O", "A"];
    for (const item of state.items) {
      if (item.type === "pole") names.push("P" + item.id);
      else names.push("L" + item.id + "a", "L" + item.id + "b");
    }
    return names;
  }

  /** Move one draggable point ("O", "A", "P<id>", "L<id>a" or "L<id>b"). */
  function move(state, name, q) {
    if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return null;
    const p = clamp(point(q.x, q.y));
    if (name === "O") return Object.assign({}, state, { O: p, explored: true });
    if (name === "A") return Object.assign({}, state, { A: p, explored: true });
    const m = /^(?:P(\d+)|L(\d+)([ab]))$/.exec(name);
    if (!m) return null;
    const id = Number(m[1] || m[2]);
    const index = state.items.findIndex((it) => it.id === id);
    if (index < 0) return null;
    const old = state.items[index];
    let item;
    if (m[1]) {
      if (old.type !== "pole") return null;
      item = Object.assign({}, old, { point: p });
    } else {
      if (old.type !== "line") return null;
      item = Object.assign({}, old, (m[3] === "a" ? { a: p } : { b: p }));
    }
    const items = state.items.slice();
    items[index] = item;
    return Object.assign({}, state, { items: items, explored: true });
  }

  /** The circle through A, with centre O. Moving A resizes it. */
  function circle(state) {
    return { c: state.O, r: dist(state.O, state.A) };
  }

  /** Inversion.Invert(circle, point): P' = O + R²/OP² · (P - O). */
  function invert(c, p) {
    const v = sub(p, c.c);
    const d2 = dot(v, v);
    if (d2 < 1e-18) return null; // the centre has no inverse
    const k = c.r * c.r / d2;
    return add(c.c, mul(v, k));
  }

  /** GetPerp(P', O): rotate P' - O by 90° about O and join the two points.
   *  The applet calls GetPerp(inverse, Circle), in that order: its first
   *  argument is the point, the second the circle whose centre is used. */
  function polarLine(c, p) {
    const inverse = invert(c, p);
    if (!inverse) return null;
    const other = point(inverse.x + c.c.y - inverse.y, inverse.y - (c.c.x - inverse.x));
    return { a: inverse, b: other, through: inverse };
  }

  /** GeoSDoub.NearestPoint(O, a, b): the foot on the infinite line. */
  function nearestPoint(p, a, b) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (len2 < 0.1) return null; // the applet's SqDist < 0.1 early return
    const t = dot(sub(p, a), v) / len2;
    return add(a, mul(v, t));
  }

  /** GetPole(line): invert the foot of the perpendicular from O. */
  function poleOfLine(c, a, b) {
    const foot = nearestPoint(c.c, a, b);
    if (!foot) return null;
    return invert(c, foot); // null when the line runs through O
  }

  /** Where an infinite line cuts a circle: 0, 1 or 2 points. */
  function lineCircle(c, a, b) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (len2 < 1e-18) return [];
    const w = sub(a, c.c);
    const t = -dot(w, v) / len2;
    const foot = add(a, mul(v, t));
    const h2 = c.r * c.r - dot(sub(foot, c.c), sub(foot, c.c));
    if (h2 < -1e-8 * Math.max(1, c.r * c.r)) return [];
    const h = Math.sqrt(Math.max(0, h2));
    const u = mul(v, 1 / Math.sqrt(len2));
    return h < 1e-5 * Math.max(1, c.r) ? [foot] : [add(foot, mul(u, h)), sub(foot, mul(u, h))];
  }

  /** The two points where a pole outside the circle touches it. */
  function contactPoints(c, p) {
    const line = polarLine(c, p);
    return line ? lineCircle(c, line.a, line.b) : [];
  }

  function relation(c, p) {
    const d = dist(c.c, p);
    const eps = 1e-7 * Math.max(1, c.r);
    if (d < c.r - eps) return "inside";
    if (d > c.r + eps) return "outside";
    return "on";
  }

  /** Everything the page needs to draw, in plain data. */
  function geometry(state) {
    const c = circle(state);
    return state.items.map((item) => {
      if (item.type === "pole") {
        return {
          id: item.id, type: item.type, color: item.color,
          point: item.point, pole: item.point,
          line: polarLine(c, item.point),
          contact: contactPoints(c, item.point),
          relation: relation(c, item.point),
        };
      }
      return {
        id: item.id, type: item.type, color: item.color,
        a: item.a, b: item.b, line: { a: item.a, b: item.b },
        pole: poleOfLine(c, item.a, item.b), contact: [], relation: null,
      };
    });
  }

  /* A picture, not a game: no win, no loss and no last move. */
  function result() {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g.length) {
      return "Add a pole or a polar line; the circle will draw its partner.";
    }
    const last = g[g.length - 1];
    const what = g.length === 1 ? "1 pair" : g.length + " pairs";
    if (last.type === "line") {
      return last.pole
        ? `${what}. The filled dot is the pole of the line; drag either end to move it.`
        : `${what}. A line through the centre has no pole on the page.`;
    }
    if (last.relation === "inside") {
      return `${what}. This pole is inside the circle, so its polar stays outside.`;
    }
    if (last.relation === "on") {
      return `${what}. This pole is on the circle, so its polar just touches it there.`;
    }
    return `${what}. This pole is outside; its polar cuts the circle at the two tangent points.`;
  }

  return {
    VIEW: VIEW, PAD: PAD, R0: R0, EDGE: EDGE, COLORS: COLORS,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross, dist: dist,
    clamp: clamp, start: start, reset: reset,
    addPole: addPole, addPolar: addPolar, removeLast: removeLast,
    handleNames: handleNames, move: move, circle: circle,
    invert: invert, polarLine: polarLine, nearestPoint: nearestPoint,
    poleOfLine: poleOfLine, lineCircle: lineCircle, contactPoints: contactPoints,
    relation: relation, geometry: geometry, result: result, describe: describe,
  };
})();

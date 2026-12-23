"use strict";

/*
 * Pascal Lines, from Alexander Bogomolny's Java applet PascalLines
 * (cut-the-knot.org/Curriculum/Geometry/PascalLines.shtml; the live page still
 * embeds the applet). Six draggable points are held on one circle. The applet
 * lets you reorder them into a hexagon, colour up to three hexagons red, green
 * and blue, and watch the three crossings of opposite sides fall on a straight
 * Pascal line. The Steiner and Kirkman checkboxes choose two particular triples
 * of hexagons whose Pascal lines meet in one point.
 *
 * The key idea of this file is a literal transcription of the applet's
 * DrawSteiner/DrawKirkman, DrawConfiguration and Cross: the sides of the
 * hexagon are paired (side 1 with side 4, side 2 with side 5, side 3 with side
 * 6), the three crossings are found with GeoSDoub.Intersect, and the Pascal
 * line is drawn through the pair of crossings more than 10 pixels apart.
 * Cross averages the finite pairwise intersections of the three Pascal lines,
 * which is the common point when they concur.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage, one global. A position is plain data (numbers, strings, arrays and
 * plain objects), so the page and the tutor can share it. Functions never
 * change the position they are given.
 */
const PascalLinesCore = (() => {
  const WIDTH = 420;
  const HEIGHT = 300;
  const CENTRE = { x: WIDTH / 2, y: HEIGHT / 2 };
  // The applet puts A, D, B, F, C, E at radians 0, 1.2, 2.5, 3.1, 4.9, 5.5
  // on a circle of radius min(width, height) / 8. The board is drawn larger
  // here for legibility; the angles and the order of the points are unchanged.
  const RADIUS = (Math.min(WIDTH, HEIGHT) * 0.35);
  const START_ANGLES = { A: 0, B: 2.5, C: 4.9, D: 1.2, E: 5.5, F: 3.1 };
  const LABELS = ["A", "B", "C", "D", "E", "F"];
  const COLORS = ["red", "green", "blue"];
  const MODES = ["steiner", "kirkman"];

  // P[0..5] are the six hexagon slots. Q[0..5] are the draggable points
  // labelled A..F. Reset sets P[i] = Q[i]; Permute sets P[i] = Q[perm[i]].
  const HEXAGONS = {
    steiner: {
      red: [0, 1, 2, 3, 4, 5],   // ABCDEF
      green: [0, 3, 4, 1, 2, 5], // ADEBCF
      blue: [0, 3, 2, 5, 4, 1],  // ADCFEB
    },
    kirkman: {
      red: [0, 1, 5, 3, 2, 4],   // ABFDCE
      green: [0, 4, 5, 1, 3, 2], // AEFBDC
      blue: [0, 1, 3, 5, 4, 2],  // ABDFEC
    },
  };
  const HEX_NAMES = {
    steiner: { red: "ABCDEF", green: "ADEBCF", blue: "ADCFEB" },
    kirkman: { red: "ABFDCE", green: "AEFBDC", blue: "ABDFEC" },
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect(P,P,P,P): the applet's |determinant| < 1 cut-off. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection with a scale-free cut-off, for the logic test. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    const scale = Math.max(1, Math.hypot(r.x, r.y), Math.hypot(s.x, s.y));
    if (Math.abs(den) < 1e-12 * scale * scale) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.FindCircumcenter: meet the two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const p = midpoint(a, b), q = midpoint(b, c);
    const u = { x: p.x + (b.y - a.y), y: p.y + (a.x - b.x) };
    const v = { x: q.x + (c.y - b.y), y: q.y + (b.x - c.x) };
    return intersect(p, u, q, v);
  }

  /** PascalLinesCanvas.GetCircle: radius is the average of three distances. */
  function circle3(a, b, c) {
    const centre = circumcenter(a, b, c);
    return { c: centre, r: (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3 };
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** Line coefficients through a and b, normalised for determinant tests. */
  function lineCoefficients(a, b) {
    const aa = a.y - b.y, bb = b.x - a.x, cc = a.x * b.y - b.x * a.y;
    const n = Math.hypot(aa, bb);
    if (!Number.isFinite(n) || !n) return null;
    return [aa / n, bb / n, cc / n];
  }

  /** GeoSDoub.Intersect of the three Pascal lines; Cross()'s averaged dot. */
  function crossPoint(l1, l2, l3) {
    const xs = [
      intersect(l1.a, l1.b, l2.a, l2.b),
      intersect(l2.a, l2.b, l3.a, l3.b),
      intersect(l3.a, l3.b, l1.a, l1.b),
    ];
    const good = xs.filter(finite);
    if (!good.length) return { point: { x: NaN, y: NaN }, count: 0, intersections: xs };
    const sum = good.reduce((acc, p) => add(acc, p), { x: 0, y: 0 });
    return { point: mul(sum, 1 / good.length), count: good.length, intersections: xs };
  }

  function isPermutation(perm) {
    return Array.isArray(perm) && perm.length === 6 &&
      [...perm].sort((a, b) => a - b).every((v, i) => v === i);
  }

  /** The six points in the order of one hexagon slot list. */
  function hexagon(state, color) {
    const order = HEXAGONS[state.mode][color];
    return order.map((slot) => state.points[LABELS[state.perm[slot]]]);
  }

  /** The letter names of one hexagon's six vertices, in slot order. */
  function hexagonNames(state, color) {
    return HEXAGONS[state.mode][color].map((slot) => LABELS[state.perm[slot]]).join("");
  }

  /**
   * PascalLinesCanvas.DrawConfiguration: build six sides, find the three
   * crossings of opposite sides, and join the two that are more than 10 units
   * apart. When none is far enough apart the bytecode falls back to its third
   * and second crossings, which is reproduced here.
   */
  function pascalLine(hex) {
    const p = hex;
    const x0 = intersect(p[0], p[1], p[3], p[4]); // AB meets DE
    const x1 = intersect(p[1], p[2], p[4], p[5]); // BC meets EF
    const x2 = intersect(p[2], p[3], p[5], p[0]); // CD meets FA
    let u, v;
    if (finite(x0) && finite(x1) && dist(x0, x1) > 10) { u = x0; v = x1; }
    else if (finite(x0) && finite(x2) && dist(x0, x2) > 10) { u = x0; v = x2; }
    else { u = x2; v = x1; }
    return {
      a: u, b: v, crossings: [x0, x1, x2], chosen: [u, v],
      degenerate: !finite(u) || !finite(v) || dist(u, v) < 1e-9,
    };
  }

  /** The starting picture. Circumcircle from A, C, E as in the applet. */
  function start(options) {
    const o = options || {};
    const centre = o.center ? copy(o.center) : copy(CENTRE);
    const radius = Number.isFinite(o.radius) ? o.radius : RADIUS;
    const angles = {};
    for (const name of LABELS) {
      angles[name] = Number.isFinite(o.angles && o.angles[name])
        ? o.angles[name] : START_ANGLES[name];
    }
    const points = {};
    for (const name of LABELS) {
      points[name] = {
        x: centre.x + radius * Math.cos(angles[name]),
        y: centre.y + radius * Math.sin(angles[name]),
      };
    }
    const state = {
      points,
      circle: circle3(points.A, points.C, points.E),
      perm: isPermutation(o.perm) ? [...o.perm] : [0, 1, 2, 3, 4, 5],
      mode: MODES.includes(o.mode) ? o.mode : MODES[0],
      colors: {
        red: o.colors ? o.colors.red !== false : true,
        green: !!(o.colors && o.colors.green),
        blue: !!(o.colors && o.colors.blue),
      },
      showNames: !!(o.showNames),
      showHexagon: o.showHexagon === undefined ? true : !!o.showHexagon,
      moves: 0,
      explored: false,
    };
    return state;
  }

  /** A state with given points on a circle, for the exhaustive logic test. */
  function fromPoints(points, options) {
    const o = options || {};
    return {
      points: Object.fromEntries(LABELS.map((n) => [n, copy(points[n])])),
      circle: circle3(points.A, points.C, points.E),
      perm: isPermutation(o.perm) ? [...o.perm] : [0, 1, 2, 3, 4, 5],
      mode: MODES.includes(o.mode) ? o.mode : MODES[0],
      colors: {
        red: o.colors ? o.colors.red !== false : true,
        green: !!(o.colors && o.colors.green),
        blue: !!(o.colors && o.colors.blue),
      },
      showNames: !!o.showNames,
      showHexagon: o.showHexagon === undefined ? true : !!o.showHexagon,
      moves: 0,
      explored: false,
    };
  }

  /** The whole figure: three hexagons, their lines, crossings and common dot. */
  function compute(state) {
    const hexes = {}, lines = {}, triples = null;
    for (const color of COLORS) {
      hexes[color] = hexagon(state, color);
      lines[color] = pascalLine(hexes[color]);
    }
    const allOn = COLORS.every((color) => state.colors[color]);
    const meeting = allOn ? crossPoint(lines.red, lines.green, lines.blue) : null;
    return {
      hexes, lines, meeting,
      // DrawSteiner's quirk: one colour on draws its hexagon, all three draw
      // all three, and exactly two colours on draws no hexagon at all.
      hexesShown: allOn || COLORS.filter((color) => state.colors[color]).length === 1
        ? COLORS.filter((color) => state.colors[color]) : [],
    };
  }

  /** PointIsEligible: a drag is refused just inside the canvas border. */
  function eligible(p) {
    return finite(p) && p.x > 2 && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - 2;
  }

  /** The applet's RestrictToCircle: slide the pointer radially onto the circle. */
  function onCircle(state, p) {
    if (!finite(p)) return null;
    const dx = p.x - state.circle.c.x, dy = p.y - state.circle.c.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-12) return null;
    return {
      x: state.circle.c.x + state.circle.r * dx / d,
      y: state.circle.c.y + state.circle.r * dy / d,
    };
  }

  const moved = (state, patch) => ({
    ...state, ...patch, moves: (state.moves || 0) + 1, explored: true,
  });

  /** Drag one of the six labelled points; the circle itself never changes. */
  function movePoint(state, name, p) {
    if (!LABELS.includes(name) || !eligible(p)) return null;
    const snapped = onCircle(state, p);
    if (!snapped) return null;
    return moved(state, { points: { ...state.points, [name]: snapped } });
  }

  /** Permute(): P[i] = Q[perm[i]], with 0-based indices here. */
  function permute(state, perm) {
    if (!isPermutation(perm)) return null;
    return moved(state, { perm: [...perm] });
  }

  /** Reset(): restore the slot order but keep the mode and display options. */
  function reset(state) {
    return moved(state, { perm: [0, 1, 2, 3, 4, 5] });
  }

  /** One of the applet's checkboxes, or the Steiner/Kirkman radio pair. */
  function setOption(state, key, value) {
    if (key === "mode") {
      if (!MODES.includes(value)) return null;
      return moved(state, { mode: value });
    }
    if (key === "showNames" || key === "showHexagon") {
      return moved(state, { [key]: !!value });
    }
    if (COLORS.includes(key)) {
      return moved(state, { colors: { ...state.colors, [key]: !!value } });
    }
    return null;
  }

  /** Every input the page offers, in plain data. */
  function legalMoves(state) {
    return [
      ...LABELS.map((name) => ({ type: "point", name, point: copy(state.points[name]) })),
      { type: "permute" },
      { type: "reset" },
      ...MODES.map((mode) => ({ type: "option", key: "mode", value: mode })),
      ...COLORS.map((color) => ({ type: "option", key: color, value: !state.colors[color] })),
      { type: "option", key: "showNames", value: !state.showNames },
      { type: "option", key: "showHexagon", value: !state.showHexagon },
    ];
  }

  /** Apply a move from legalMoves(); null means the applet would refuse it. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") return movePoint(state, m.name, m.point);
    if (m.type === "permute") return permute(state, m.perm || [0, 1, 2, 3, 4, 5]);
    if (m.type === "reset") return reset(state);
    if (m.type === "option") return setOption(state, m.key, m.value);
    return null;
  }

  /** An illustration cannot be won: it is finished once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Turn any slot order into the one representative among rotations/reversals. */
  function canonicalHexagon(order) {
    const i = order.indexOf(0);
    const forward = order.slice(i).concat(order.slice(0, i));
    const rev = [...forward].reverse();
    const j = rev.indexOf(0);
    const backward = rev.slice(j).concat(rev.slice(0, j));
    return forward.join("") <= backward.join("") ? forward : backward;
  }

  /** All 6! slot orders and the 60 different hexagons they describe. */
  function allPermutations() {
    const out = [];
    const walk = (prefix, rest) => {
      if (!rest.length) { out.push(prefix); return; }
      for (let i = 0; i < rest.length; i++) {
        walk(prefix.concat(rest[i]), rest.filter((_, k) => k !== i));
      }
    };
    walk([], [0, 1, 2, 3, 4, 5]);
    return out;
  }

  function allHexagons() {
    const seen = new Set();
    for (const p of allPermutations()) seen.add(canonicalHexagon(p).join(""));
    return [...seen].sort().map((s) => [...s].map(Number));
  }

  /** Each Steiner/Kirkman triple after every relabelling of the six points. */
  function theoremTriples(kind) {
    if (!HEXAGONS[kind]) return [];
    const base = COLORS.map((color) => HEXAGONS[kind][color]);
    const hexIds = new Map(allHexagons().map((h, i) => [h.join(""), i]));
    const triples = new Set();
    for (const relabel of allPermutations()) {
      const t = base.map((h) => hexIds.get(canonicalHexagon(h.map((i) => relabel[i])).join("")))
        .sort((a, b) => a - b);
      triples.add(t.join(","));
    }
    return [...triples].map((s) => s.split(",").map(Number)).sort((a, b) =>
      a.join("").localeCompare(b.join("")));
  }

  /** A sentence for #status: what is drawn, and whether the lines meet. */
  function describe(state, g) {
    const figure = g || compute(state);
    const names = COLORS.filter((color) => state.colors[color]);
    const hexNames = names.map((color) => hexagonNames(state, color)).join(", ");
    const head = `${state.mode === "steiner" ? "Steiner" : "Kirkman"} view: ${names.length} Pascal ` +
      `line${names.length === 1 ? "" : "s"} shown for ${hexNames}.`;
    if (names.length !== 3) return head + " Tick another colour to see the three-line theorem.";
    return finite(figure.meeting.point)
      ? head + " All three lines meet at the marked point."
      : head + " The three lines are too close to parallel to mark their meeting point.";
  }

  return {
    WIDTH, HEIGHT, CENTRE, RADIUS, START_ANGLES, LABELS, COLORS, MODES,
    HEXAGONS, HEX_NAMES,
    start, fromPoints, compute, hexagon, hexagonNames, pascalLine, crossPoint, circle3,
    circumcenter, intersect, intersectExact, distanceToLine, lineCoefficients,
    eligible, onCircle, movePoint, permute, reset, setOption, legalMoves, move,
    result, canonicalHexagon, allPermutations, allHexagons, theoremTriples,
    describe, add, sub, mul, dot, cross, dist, finite, midpoint, copy, clamp,
  };
})();

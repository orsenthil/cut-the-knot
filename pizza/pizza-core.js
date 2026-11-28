"use strict";

/*
 * Pizza, from Alexander Bogomolny's applet Pizza (PizzaCanvas).
 *
 * Three draggable points make a triangle. On each side the applet fills a
 * semicircle whose diameter is that side, lying on the side away from the
 * third point. Its CheckColors method compares the three squared side lengths:
 * if the largest exceeds the sum of the other two the big circle wins, if the
 * sum exceeds it by more than 3% the two smaller circles win, and otherwise
 * the picture is treated as a tie. The same comparison is the law of cosines
 * test for an obtuse, acute or right triangle in the pizzeria story.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, PizzaCore, so the page loads it with a
 * plain <script> and porting/check-pizza.mjs loads it in Node. Positions are
 * plain data and every function returns a new value.
 */
const PizzaCore = (() => {
  // The live page embeds the applet at 500x450; init() uses width/2, height/2
  // and min(width, height)/5 for the three starting points.
  const WIDTH = 500;
  const HEIGHT = 450;
  const EDGE = 14;
  const TOLERANCE = 0.03;

  // CheckColors()'s ColorScheme: row 0 = large side wins (obtuse), row 1 =
  // two smaller sides win (acute), row 2 = tie. Columns are the sorted rank
  // of a side (shortest, middle, longest). The applet uses red for row 0's
  // longest and row 1's two shorter sides, blue for the loser, dark green
  // for a tie; the page gives those roles the names below.
  const SCHEME = [
    ["other", "other", "winner"],
    ["winner", "winner", "other"],
    ["same", "same", "same"],
  ];
  const KINDS = ["large", "pair", "tie"];

  const HANDLES = ["A", "B", "C"];
  const SIDES = [
    { name: "AB", p: "A", q: "B", away: "C" },
    { name: "BC", p: "B", q: "C", away: "A" },
    { name: "CA", p: "C", q: "A", away: "B" },
  ];

  const PRESETS = {
    acute: {
      label: "Acute triangle",
      points: {
        A: { x: 250, y: 115 },
        B: { x: 345.26, y: 280 },
        C: { x: 154.74, y: 280 },
      },
    },
    right: {
      label: "Right triangle",
      points: {
        A: { x: 170, y: 135 },
        B: { x: 350, y: 135 },
        C: { x: 170, y: 375 },
      },
    },
    obtuse: {
      label: "Obtuse triangle",
      points: {
        A: { x: 250, y: 120 },
        B: { x: 80, y: 280 },
        C: { x: 420, y: 280 },
      },
    },
  };

  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.FindOrientation: +1 when cross(c-a, b-a) is positive, else -1. */
  function orientation(a, b, c) {
    const cross = (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x);
    return cross > 0 ? 1 : -1;
  }

  /** Sort.SortIt's ascending order, with ties kept as equal doubles. */
  function sort3(values) {
    return values.slice().sort((a, b) => a - b);
  }

  /** PizzaCanvas.init(): three points at angles -1.6, -4.0 and -0.2. */
  function initialPoints(width = WIDTH, height = HEIGHT) {
    const cx = width / 2;
    const cy = height / 2;
    const step = Math.min(width, height) / 5;
    return {
      A: { x: cx + step * Math.cos(-1.6), y: cy + step * Math.sin(-1.6) },
      B: { x: cx + step * Math.cos(-4.0), y: cy + step * Math.sin(-4.0) },
      C: { x: cx + step * Math.cos(-0.2), y: cy + step * Math.sin(-0.2) },
    };
  }

  function start() {
    return { ...initialPoints(), preset: null, moves: 0 };
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  function legalMoves() {
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      ...Object.keys(PRESETS).map((name) => ({ type: "preset", name })),
      { type: "reset" },
    ];
  }

  /** A refused move returns null and leaves the caller's state untouched. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "reset") return { ...start(), moves: state.moves + 1 };
    if (m.type === "preset") {
      if (!Object.prototype.hasOwnProperty.call(PRESETS, m.name)) return null;
      return { ...PRESETS[m.name].points, preset: m.name, moves: state.moves + 1 };
    }
    if (m.type !== "point" || !HANDLES.includes(m.name)) return null;
    const p = clampPoint(m.point);
    if (!p) return null;
    return { ...state, [m.name]: p, preset: null, moves: state.moves + 1 };
  }

  /** This is an illustration: the first change counts as explored. */
  function result(state) {
    return state && state.moves > 0 ? "done" : null;
  }

  /**
   * CheckColors(): squared sides, sorted; compare the largest with the sum of
   * the two smaller, allowing a 3% band around equality. For each original
   * side the applet takes the colour of the first equal sorted entry.
   */
  function evaluate(a, b, c) {
    const squares = [sqDist(a, b), sqDist(b, c), sqDist(c, a)];
    const sorted = sort3(squares);
    const smallSum = sorted[0] + sorted[1];
    const tolerance = smallSum * TOLERANCE;
    let kindIndex;
    if (smallSum - sorted[2] < 0) kindIndex = 0;
    else if (smallSum > sorted[2] + tolerance) kindIndex = 1;
    else kindIndex = 2;
    const ranks = squares.map((s) => sorted.indexOf(s));
    return {
      squares,
      sorted,
      smallSum,
      tolerance,
      kind: KINDS[kindIndex],
      kindIndex,
      ranks,
      colors: squares.map((s, i) => SCHEME[kindIndex][ranks[i]]),
    };
  }

  /** GeoSDoub.ComputeSignedAngle, as used by DrawSemicircle. */
  function signedAngle(vertex, p, q) {
    const d1 = sqDist(vertex, p), d2 = sqDist(vertex, q), d3 = sqDist(p, q);
    const cosine = (d1 + d2 - d3) / (2 * dist(vertex, p) * dist(vertex, q));
    return orientation(vertex, p, q) > 0 ? Math.acos(cosine) : -Math.acos(cosine);
  }

  /**
   * DrawSemicircle(g, p, q, away, colour): a half-disc on diameter pq, in the
   * half-plane away from `away`. The Java start angle is the signed angle at
   * the midpoint from q towards the point 200 units to its right, plus pi
   * when A,B,C have negative orientation; fillArc then sweeps 180 degrees.
   */
  function arcInfo(p, q, away) {
    const center = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const radius = dist(p, q) / 2;
    const reference = { x: center.x + 200, y: center.y };
    const signed = radius ? signedAngle(center, q, reference) : 0;
    const startRad = orientation(p, q, away) > 0 ? signed : signed + Math.PI;
    const startDeg = Math.round((startRad * 180) / Math.PI);
    return { center, radius, startDeg, sweepDeg: 180 };
  }

  /** The three semicircles in the applet's drawing order AB, BC, CA. */
  function semicircles(state) {
    const e = evaluate(state.A, state.B, state.C);
    return SIDES.map((side, i) => ({
      side: side.name,
      ...arcInfo(state[side.p], state[side.q], state[side.away]),
      rank: e.ranks[i],
      squared: e.squares[i],
      color: e.colors[i],
    }));
  }

  /** The pizzeria comparison: area is pi*r^2, so compare r^2 directly. */
  function pizzaDecision(rSmall, rMedium, rLarge) {
    const pair = rSmall * rSmall + rMedium * rMedium;
    const large = rLarge * rLarge;
    // A square root followed by a square can differ by one ulp, so treat an
    // equality this close as the exact tie the formula describes.
    const roundoff = 1e-12 * Math.max(1, pair, large);
    return large > pair + roundoff ? "large" : large < pair - roundoff ? "pair" : "tie";
  }

  return {
    WIDTH, HEIGHT, EDGE, TOLERANCE, HANDLES, SIDES, PRESETS, KINDS,
    sqDist, dist, finite, orientation, sort3,
    initialPoints, start, clampPoint, legalMoves, move, result,
    evaluate, signedAngle, arcInfo, semicircles, pizzaDecision,
  };
})();

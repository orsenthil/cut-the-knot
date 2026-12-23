"use strict";

/*
 * Two Color Coloring, from Alexander Bogomolny's applet TwoColorColoring.
 *
 * Straight lines cut the plane (here, a board) into regions. Every line has
 * a chosen side: the side for which the cross product
 *   (x2 - x1)(y - y1) - (y2 - y1)(x - x1)
 * is positive, for a direction from the first end to the second. Drawing a
 * line toggles the colour on its chosen side, so a point's colour is the
 * parity of the number of chosen sides containing it: even is one colour
 * and odd is the other. Crossing any one line flips exactly one of those
 * choices, so two regions sharing a side always differ.
 *
 * The board cells are built the same way, one line at a time: start with the
 * whole board in the even colour, split every convex cell by the next line,
 * and toggle the colour of the piece on that line's chosen side. Each piece
 * stays convex, because it is a convex polygon cut by a straight line.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoColorColoringCore, so the page loads it
 * with a plain <script> and porting/check-two-color-coloring.mjs loads it in
 * Node. Positions are plain data and can be handed to Track.state as they are.
 */
const TwoColorColoringCore = (() => {
  // The applet panel spins the number of lines from 1 to 40, starting at 1.
  // Its canvas is 500 by 450, and Reset puts the first end of each fresh line
  // in the top 40 rows and the second end in the bottom 40 rows.
  const WIDTH = 500;
  const HEIGHT = 450;
  const BAND = 40;
  const MIN_LINES = 1;
  const MAX_LINES = 40;
  const HIT_RADIUS = 5; // a pointer within 5 units of a line grabs it
  const BOUNDS = Object.freeze({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
  const EPS = 1e-9;

  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /**
   * The signed side of a point: the cross product of the line's direction
   * with the direction to the point. Positive is the line's chosen side;
   * zero is on the line itself, which belongs to neither side.
   */
  function sideValue(line, p) {
    return (line.p2.x - line.p1.x) * (p.y - line.p1.y) -
      (line.p2.y - line.p1.y) * (p.x - line.p1.x);
  }

  /** Orientation +1 when the point is strictly on the chosen side, else -1. */
  function orientation(a, b, p) {
    return sideValue({ p1: a, p2: b }, p) > 0 ? 1 : -1;
  }

  /** A point is in the chosen half plane when its side value is positive. */
  function contains(line, p) {
    return sideValue(line, p) > 0;
  }

  /** 0 for the first colour, 1 for the second: the parity of chosen sides. */
  function colorAt(lines, p) {
    let parity = 0;
    for (const line of lines) if (contains(line, p)) parity ^= 1;
    return parity;
  }

  /** Shoelace area, with the sign dropped (zero for a point or a segment). */
  function area(polygon) {
    let sum = 0;
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum) / 2;
  }

  function clean(polygon) {
    const out = [];
    for (const p of polygon) {
      const q = out[out.length - 1];
      if (!q || Math.hypot(p.x - q.x, p.y - q.y) > EPS) out.push(copy(p));
    }
    if (out.length > 1) {
      const first = out[0], last = out[out.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) <= EPS) out.pop();
    }
    return out;
  }

  /**
   * Sutherland-Hodgman clip of a convex polygon to one closed side of a line:
   * side +1 keeps the chosen side, side -1 keeps the other. On the line
   * itself both sides keep the point, so split pieces share an edge.
   */
  function clipSide(polygon, line, side) {
    if (polygon.length === 0) return [];
    const out = [];
    for (let i = 0; i < polygon.length; i++) {
      const cur = polygon[i], next = polygon[(i + 1) % polygon.length];
      const vc = side * sideValue(line, cur);
      const vn = side * sideValue(line, next);
      if (vc >= 0) out.push(cur);
      if ((vc >= 0) !== (vn >= 0)) {
        const t = vc / (vc - vn);
        out.push({ x: cur.x + (next.x - cur.x) * t, y: cur.y + (next.y - cur.y) * t });
      }
    }
    return clean(out);
  }

  /**
   * The board cut by every line, as convex cells with a colour each.
   * Adding a line toggles the cells on its chosen side, which is the
   * induction step: neighbours inside either piece already differ, and the
   * two pieces of a cut cell now differ from each other. A line whose ends
   * coincide has no chosen side and cuts nothing.
   */
  function cells(lines, bounds) {
    const box = bounds || BOUNDS;
    let pieces = [{
      polygon: clean([
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x + box.width, y: box.y + box.height },
        { x: box.x, y: box.y + box.height },
      ]),
      colour: 0,
    }];
    for (const line of lines) {
      if (line.p1.x === line.p2.x && line.p1.y === line.p2.y) continue;
      const next = [];
      for (const piece of pieces) {
        const chosen = clipSide(piece.polygon, line, 1);
        if (chosen.length >= 3 && area(chosen) > EPS) {
          next.push({ polygon: chosen, colour: piece.colour ^ 1 });
        }
        const other = clipSide(piece.polygon, line, -1);
        if (other.length >= 3 && area(other) > EPS) {
          next.push({ polygon: other, colour: piece.colour });
        }
      }
      pieces = next;
      if (pieces.length === 0) break;
    }
    return pieces.map((piece) => ({
      polygon: piece.polygon,
      colour: piece.colour,
      area: area(piece.polygon),
    }));
  }

  /** The part of the infinite line inside the board, or null if it misses. */
  function clippedSegment(line, bounds) {
    const box = bounds || BOUNDS;
    const dx = line.p2.x - line.p1.x, dy = line.p2.y - line.p1.y;
    if (!dx && !dy) return null;
    let lo = -Infinity, hi = Infinity;
    for (const [start, delta, min, max] of [
      [line.p1.x, dx, box.x, box.x + box.width],
      [line.p1.y, dy, box.y, box.y + box.height],
    ]) {
      if (delta === 0) {
        if (start < min || start > max) return null;
      } else {
        let t = (min - start) / delta, u = (max - start) / delta;
        if (t > u) { const tmp = t; t = u; u = tmp; }
        lo = Math.max(lo, t);
        hi = Math.min(hi, u);
      }
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) return null;
    return [
      { x: line.p1.x + dx * lo, y: line.p1.y + dy * lo },
      { x: line.p1.x + dx * hi, y: line.p1.y + dy * hi },
    ];
  }

  /**
   * Put the two ends on the border of the drawing rectangle, without changing
   * which side of the line is chosen. A nearly vertical line is put on the
   * top and bottom borders (with the usual small overshoot).
   */
  function squeeze(line, bounds) {
    const box = bounds || BOUNDS;
    const p1 = line.p1, p2 = line.p2;
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    let a, b;
    if (Math.abs(p2.x - p1.x) < 0.1) {
      a = { x: p2.x, y: box.y - 5 };
      b = { x: p2.x, y: box.y + box.height + 5 };
    } else {
      const seg = clippedSegment(line, box);
      if (!seg) return { p1: copy(p1), p2: copy(p2) };
      a = seg[0];
      b = seg[1];
    }
    if (orientation(a, b, centre) !== orientation(p1, p2, centre)) {
      const tmp = a; a = b; b = tmp;
    }
    return { p1: a, p2: b };
  }

  /** Fresh lines: first end in the top band, second end in the bottom band. */
  function randomLine(rng, bounds) {
    const box = bounds || BOUNDS;
    const rand = rng || Math.random;
    const raw = {
      p1: { x: box.x + rand() * box.width, y: box.y + rand() * BAND },
      p2: { x: box.x + rand() * box.width, y: box.y + box.height - BAND + rand() * BAND },
    };
    return squeeze(raw, box);
  }

  /** The position a new picture starts from. `options.rng` may be seeded. */
  function start(options) {
    const o = options || {};
    const n = clamp(Math.round(Number(o.n) || MIN_LINES), MIN_LINES, MAX_LINES);
    const lines = [];
    for (let i = 0; i < n; i++) lines.push(randomLine(o.rng));
    return {
      n,
      lines,
      showNames: !!o.showNames,
      selected: 0,
      slide: false,
      moves: 0,
      explored: { lines: false, options: false },
    };
  }

  /** The number-of-lines spin: keep the earlier lines, add or drop at the end. */
  function setCount(state, n, rng) {
    const value = Math.round(Number(n));
    if (!Number.isFinite(value)) return state;
    const count = clamp(value, MIN_LINES, MAX_LINES);
    if (count === state.n) return state;
    const lines = state.lines.slice(0, count);
    for (let i = lines.length; i < count; i++) lines.push(randomLine(rng));
    return {
      ...state,
      n: count,
      lines,
      selected: Math.min(state.selected, count - 1),
      moves: state.moves + 1,
      explored: { ...state.explored, options: true },
    };
  }

  /**
   * Which part of a grabbed line moves: near an end it swings about the other
   * end (within the first or last tenth of the segment), and in the middle it
   * slides. A pointer more than HIT_RADIUS from the line grabs nothing.
   */
  function hitMotion(line, p) {
    const a = line.p1, b = line.p2;
    const dx = a.x - b.x, dy = a.y - b.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    const ux = a.x - p.x, uy = a.y - p.y;
    const t = ((b.x - a.x) * (p.x - a.x) + (b.y - a.y) * (p.y - a.y)) / len2;
    const projection = ux * dx + uy * dy;
    const dist2 = ux * ux + uy * uy - (projection * projection) / len2;
    if (Math.sqrt(Math.max(0, dist2)) >= HIT_RADIUS) return null;
    if (t < 0.1) return "rotate1";
    if (t > 0.9) return "rotate2";
    return "translate";
  }

  function clampPoint(p, bounds) {
    const box = bounds || BOUNDS;
    return {
      x: clamp(p.x, box.x, box.x + box.width),
      y: clamp(p.y, box.y, box.y + box.height),
    };
  }

  function replaceLine(state, index, line) {
    if (index < 0 || index >= state.lines.length) return state;
    const lines = state.lines.slice();
    lines[index] = line;
    return {
      ...state,
      lines,
      selected: index,
      moves: state.moves + 1,
      explored: { ...state.explored, lines: true },
    };
  }

  /** Swing one end around the other, then settle both ends on the border. */
  function moveEnd(state, index, which, p, bounds) {
    const line = state.lines[index];
    if (!line) return state;
    const q = clampPoint(p, bounds);
    const next = which === "p2"
      ? { p1: line.p1, p2: q }
      : { p1: q, p2: line.p2 };
    return replaceLine(state, index, squeeze(next, bounds));
  }

  /** Slide the line parallel to itself, keeping the same chosen side. */
  function translate(state, index, dx, dy, bounds) {
    const line = state.lines[index];
    if (!line) return state;
    const raw = {
      p1: clampPoint({ x: line.p1.x + dx, y: line.p1.y + dy }, bounds),
      p2: clampPoint({ x: line.p2.x + dx, y: line.p2.y + dy }, bounds),
    };
    return replaceLine(state, index, squeeze(raw, bounds));
  }

  /** A pointer grab on a line: rotate at an end, slide in the middle. */
  function dragAt(state, index, p) {
    const line = state.lines[index];
    if (!line) return null;
    const motion = hitMotion(line, p);
    if (!motion) return null;
    if (motion === "rotate1") return moveEnd(state, index, "p1", p);
    if (motion === "rotate2") return moveEnd(state, index, "p2", p);
    return translate(state, index, 0, 0); // the pointer handler supplies the delta
  }

  /** The picture is explored once a line has moved and an option has changed. */
  function result(state) {
    return state && state.explored.lines && state.explored.options ? "done" : null;
  }

  /** Dispatch used by the page's controls. */
  function move(state, m) {
    if (!state || !m) return state;
    switch (m.type) {
      case "new": {
        const fresh = start({ n: state.n, rng: m.rng, showNames: state.showNames });
        return { ...fresh, slide: state.slide, explored: { ...state.explored } };
      }
      case "count": return setCount(state, m.value, m.rng);
      case "showNames": return { ...state, showNames: !!m.value, moves: state.moves + 1,
        explored: { ...state.explored, options: true } };
      case "select": {
        const i = ((Math.round(m.value) % state.n) + state.n) % state.n;
        return { ...state, selected: i };
      }
      case "slide": return { ...state, slide: !!m.value };
      case "end": return moveEnd(state, m.index === undefined ? state.selected : m.index, m.which, m.point, m.bounds);
      case "translate": return translate(state, m.index === undefined ? state.selected : m.index, m.dx, m.dy, m.bounds);
      default: return state;
    }
  }

  return {
    WIDTH, HEIGHT, BAND, MIN_LINES, MAX_LINES, HIT_RADIUS, BOUNDS,
    copy, clamp, clampPoint, sideValue, orientation, contains, colorAt,
    area, clean, clipSide, cells, clippedSegment, squeeze, randomLine,
    start, setCount, hitMotion, moveEnd, translate, dragAt, result, move,
  };
})();

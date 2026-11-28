"use strict";

/*
 * PolyAddition — the construction in Alexander Bogomolny's Java applet
 * PolyAddition (cut-the-knot.org/Curriculum/Geometry/PolyAddition.shtml; the
 * live page still embeds PolyAddition.class).
 *
 * Two blue, convex polygons (Left, Right) are drawn around x = W/5 and
 * x = 4W/5 on a board W by H. Every vertex of one polygon is added to every
 * vertex of the other, with the origin O subtracted; Wrap() then gift-wraps
 * those pairwise sums into the red polygon. Its corner labels are the two
 * addends' indices written together, left first ("ij"). The three checkboxes
 * show the names, replace Right by its reflection in O, and draw the two
 * supporting lines in the cursor's direction for each of the three polygons.
 *
 * The gift-wrap is transcribed literally from PolyAdditionCanvas.Wrap and
 * Theta, including the odd angle measure |dy|/(|dx|+|dy|) and the top-right
 * starting corner. The scrollbars run 3..9 sides: their AWT maximum of 10
 * less the visible amount of 1 is 9, matching the page's "between 3 and 9".
 * Changing a side count calls the applet's Reset(), so both polygons start
 * over; the origin does not move. There is no win or loss: the first change
 * marks the picture explored.
 *
 * No document, no window, no storage. One global, plain-data positions.
 */

const PolyAdditionCore = (() => {
  const WIDTH = 480;              // the page embeds the applet at 640x520;
  const HEIGHT = 330;             // its canvas is 640x440, scaled by 3/4 here
  const EDGE = 8;                 // keep a dragged handle inside the SVG
  const MIN_SIDES = 3;            // Scrollbar(..., value, 1, 3, 10): 10 - 1 = 9
  const MAX_SIDES = 9;
  const RADIUS = Math.min(WIDTH, HEIGHT) / 8;
  const TWO_PI = 6.283185307179586;

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  function sides(n, fallback) {
    return Number.isFinite(n) ? Math.max(MIN_SIDES, Math.min(MAX_SIDES, Math.round(n))) : fallback;
  }

  /** PolyAdditionCanvas.Reset(): a regular n-gon at (cx, cy), rounded. */
  function polygon(cx, cy, n, radius) {
    const step = TWO_PI / n;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push({
        x: Math.round(cx + radius * Math.cos(step * i)),
        y: Math.round(cy + radius * Math.sin(step * i)),
      });
    }
    return out;
  }

  /** MakeCentral(): each point becomes 2*O - point, keeping its index. */
  function reflect(points, origin) {
    return points.map((p) => ({
      x: 2 * origin.x - p.x,
      y: 2 * origin.y - p.y,
    }));
  }

  /** PolyAdditionCanvas.Theta(p,q): direction from p to q, in its own measure. */
  function theta(p, q) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    let t = dx === 0 && dy === 0 ? 0 : ay / (ax + ay);
    if (dx < 0) t = 2 - t;
    else if (dy < 0) t = 4 + t;
    return t * 90;
  }

  /**
   * PolyAdditionCanvas.Wrap(): gift-wrap the pairwise sums. `points` holds
   * nLeft*nR entries in row-major order, each with x, y and a label "ij".
   * The last slot of the applet's array is a moving copy of the starting
   * corner; it is recreated here so the swap sequence is the same.
   */
  function wrap(points) {
    if (!points.length) return [];
    const arr = points.map((p) => ({ x: p.x, y: p.y, label: p.label }));
    const count = arr.length;
    let start = 0;
    for (let k = 1; k < count; k++) {
      const yk = arr[k].y, ys = arr[start].y;
      if (yk < ys || (yk === ys && arr[k].x > arr[start].x)) start = k;
    }
    arr[count] = arr[start];       // the extra slot the applet keeps
    let top = -1;
    let lowest = 0;
    let chosen;
    do {
      top++;
      const tmp = arr[top];
      arr[top] = arr[start];
      arr[start] = tmp;
      start = count;
      const previous = lowest;
      lowest = 360;
      for (let j = top + 1; j <= count; j++) {
        const angle = theta(arr[top], arr[j]);
        if (angle > previous || (top > 0 && angle !== theta(arr[top - 1], arr[top]))) {
          if (angle < lowest) {
            start = j;
            lowest = angle;
          }
        }
      }
      chosen = start;
    } while (chosen !== count && top < count);
    return arr.slice(0, top + 1);
  }

  /** The Right polygon the sum actually uses (the reflection in central mode). */
  function effectiveRight(s) {
    return s.central ? reflect(s.left, s.origin) : s.right;
  }

  /**
   * All pairwise sums, then their wrapped hull. `sums[i*nR+j]` has the name
   * "ij", left index first, exactly as the applet's Wrap sets it.
   */
  function sumsOf(s) {
    const right = effectiveRight(s);
    const sums = [];
    for (let i = 0; i < s.left.length; i++) {
      for (let j = 0; j < right.length; j++) {
        const p = s.left[i], q = right[j];
        sums.push({
          x: p.x + q.x - s.origin.x,
          y: p.y + q.y - s.origin.y,
          label: "" + i + j,
        });
      }
    }
    return sums;
  }

  /**
   * DrawSupportingLines(): the cursor sets the normal n = O - cursor; for
   * each polygon take the vertices smallest and largest along n and put a
   * line through each, in the direction (n.y, -n.x).
   */
  function supportLines(s, points, hull) {
    const n = sub(s.origin, s.pointer);
    if (Math.hypot(n.x, n.y) < 1e-9) return [];
    const dir = { x: n.y, y: -n.x };
    const sets = [
      { name: "left", points: s.left },
      { name: "right", points: effectiveRight(s) },
      { name: "sum", points: hull },
    ];
    const out = [];
    for (const set of sets) {
      if (!set.points.length) continue;
      let lo = Infinity, hi = -Infinity, loAt = null, hiAt = null;
      set.points.forEach((p) => {
        const d = dot(p, n);
        if (d < lo) { lo = d; loAt = p; }
        if (d > hi) { hi = d; hiAt = p; }
      });
      if (loAt) out.push({ name: set.name, side: "near", point: loAt, dir });
      if (hiAt && hiAt !== loAt) out.push({ name: set.name, side: "far", point: hiAt, dir });
    }
    return out;
  }

  /** The whole picture at one position, in board units. */
  function compute(s) {
    const sums = sumsOf(s);
    const hull = wrap(sums);
    return {
      left: s.left,
      right: effectiveRight(s),
      origin: s.origin,
      sums,
      hull,
      support: s.supporting ? supportLines(s, s.left, hull) : [],
    };
  }

  /** Regenerate both polygons, as every scrollbar change's Reset() does. */
  function seeded(s) {
    const next = { ...s };
    next.left = polygon(WIDTH / 5, HEIGHT / 2, next.nLeft, RADIUS);
    next.right = polygon((4 * WIDTH) / 5, HEIGHT / 2, next.nRight, RADIUS);
    next.spare = copyPoints(next.right);
    return next;
  }

  const copyPoints = (ps) => ps.map(copy);

  /** The opening picture: 3 sides left, 4 right, both flags off. */
  function start(options) {
    const o = options || {};
    let s = {
      nLeft: sides(o.nLeft, 3),
      nRight: sides(o.nRight, 4),
      origin: { x: WIDTH / 2, y: HEIGHT / 2 },
      labels: false,
      central: false,
      supporting: false,
      pointer: { x: WIDTH / 2 + 100, y: HEIGHT / 2 + 100 },
      left: [],
      right: [],
      spare: [],
      moves: 0,
      explored: false,
    };
    s = seeded(s);
    if (finite(o.origin)) s.origin = clampPoint(o.origin);
    if (finite(o.pointer)) s.pointer = clampPoint(o.pointer);
    if (Array.isArray(o.left) && o.left.length >= MIN_SIDES && o.left.length <= MAX_SIDES &&
        o.left.every(finite)) {
      s.left = o.left.map(clampPoint);
      s.nLeft = s.left.length;
    }
    if (Array.isArray(o.right) && o.right.length >= MIN_SIDES && o.right.length <= MAX_SIDES &&
        o.right.every(finite)) {
      s.right = o.right.map(clampPoint);
      s.spare = copyPoints(s.right);
      s.nRight = s.right.length;
    }
    if (typeof o.labels === "boolean") s.labels = o.labels;
    if (typeof o.supporting === "boolean") s.supporting = o.supporting;
    if (typeof o.central === "boolean") s.central = o.central;
    return s;
  }

  /** Every handle and option a player can reach from this position. */
  function legalMoves(s) {
    const out = [
      { type: "point", which: "O" },
      ...s.left.map((_, i) => ({ type: "point", which: "L" + i })),
    ];
    if (!s.central) {
      for (let i = 0; i < s.nRight; i++) out.push({ type: "point", which: "R" + i });
      out.push({ type: "count", side: "right", n: 3 }, { type: "count", side: "right", n: 9 });
    }
    out.push(
      { type: "point", which: "pointer" },
      { type: "count", side: "left", n: 3 }, { type: "count", side: "left", n: 9 },
      { type: "labels" }, { type: "central" }, { type: "supporting" }, { type: "reset" },
    );
    return out;
  }

  /** The next position after a move, or null if the applet would ignore it. */
  function move(s, m) {
    if (!s || !m) return null;
    const next = { ...s, moves: s.moves + 1, explored: true };
    if (m.type === "point") {
      const p = clampPoint(m.point);
      if (!p) return null;
      if (m.which === "O") next.origin = p;
      else if (m.which === "pointer") next.pointer = p;
      else {
        const match = /^([LR])(\d+)$/.exec(m.which);
        if (!match) return null;
        const list = match[1] === "L" ? "left" : "right";
        if (list === "right" && s.central) return null;   // right is not draggable
        const i = Number(match[2]);
        if (i >= s[list].length) return null;
        next[list] = s[list].map(copy);
        next[list][i] = p;
        if (list === "left" && s.central) next.spare = copyPoints(s.spare);
      }
    } else if (m.type === "count") {
      if (m.side !== "left" && m.side !== "right") return null;
      if (m.side === "right" && s.central) return null;   // scrollbar disabled
      const n = sides(m.n, 0);
      if (!n) return null;
      next[m.side === "left" ? "nLeft" : "nRight"] = n;
      return { ...seeded(next), moves: next.moves, explored: true };
    } else if (m.type === "labels" || m.type === "supporting") {
      if (typeof m.value !== "boolean") return null;
      next[m.type] = m.value;
    } else if (m.type === "central") {
      if (typeof m.value !== "boolean") return null;
      if (m.value === s.central) return next;
      if (m.value) {
        next.spare = copyPoints(s.right);
        next.right = reflect(s.left, s.origin);            // kept for the record
      } else {
        next.right = copyPoints(s.spare);
      }
      next.central = m.value;
    } else if (m.type === "reset") {
      return { ...seeded(next), moves: next.moves, explored: true };
    } else {
      return null;
    }
    if (next.central) next.right = reflect(next.left, next.origin);
    return next;
  }

  /** "done" once the player has changed something; illustration, no winner. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_SIDES, MAX_SIDES, RADIUS,
    copy, add, sub, dot, finite, clampPoint, sides,
    polygon, reflect, theta, wrap, sumsOf, effectiveRight, supportLines,
    compute, seeded, start, legalMoves, move, result,
  };
})();

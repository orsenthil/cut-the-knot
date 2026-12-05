"use strict";

/*
 * Sperner's Lemma, from Alexander Bogomolny's applet "Sperner".
 *
 * A triangle is cut into smaller triangles by adding dots, and every dot
 * carries a letter A, B or C. A small triangle whose three corners carry three
 * different letters is "complete". The lemma: if the three big corners differ
 * and every dot on a side uses a letter from one end of that side, the number
 * of complete triangles is odd, so it is never zero. The idea the code relies
 * on is the parity behind it: for any labelling, the number of complete
 * triangles is odd exactly when the number of AB edges on the outline is odd.
 *
 * click(), insert(), findAndRemoveAdjacent(), tooClose(), inNode() and
 * contains() transcribe the applet's mouseClicked, AddLinksAndTriangles,
 * FindAndRemoveAdjacentTriangle, TooClose, InNode and
 * java.awt.Polygon.contains, with one repair (see click). judge() and snap()
 * are additions: the applet only counts.
 *
 * No document, no window, no storage: one global, SpernerCore. A position is
 * plain data { nodes: [[x, y, letter]], tris: [[i, j, k]], letter }, with the
 * letter 0, 1 or 2 for A, B or C. Nodes 0, 1 and 2 are the big corners.
 */
const SpernerCore = (() => {
  const LETTERS = ["A", "B", "C"];
  /* The applet is 400 pixels wide; its canvas is taken to be 430 high. */
  const WIDTH = 400;
  const HEIGHT = 430;
  const R = 8;        // the radius of a dot, and of the area that changes its letter
  const NEAR = 2;     // a new dot closer than this to an edge splits that edge
  const REACH = 8;    // how far snap() looks for a side

  const MSG_OUTSIDE = "Please point inside the original triangle";
  const MSG_CROWDED = "There is no room for a dot there. Try a little farther from the corner.";
  const msgCount = (n) => `Total number of complete triangles is ${n}`;

  /** The applet's Reset(): the original triangle, labelled A, B, C. */
  function start(letter) {
    const margin = 25;
    const cx = Math.trunc(WIDTH / 2), cy = Math.trunc(HEIGHT / 2);
    const half = Math.min(cx - margin, cy - margin);
    const tall = Math.trunc(Math.fround(half) * Math.sqrt(3) / 2);
    return {
      nodes: [
        [cx + half, cy, 0],
        [cx - half, cy - tall - Math.trunc(margin / 2), 1],
        [cx - half, cy + tall, 2],
      ],
      tris: [[0, 1, 2]],
      letter: validLetter(letter) ? letter : 0,
    };
  }

  const validLetter = (l) => l === 0 || l === 1 || l === 2;
  const copy = (s) => ({ nodes: s.nodes.map((n) => n.slice()), tris: s.tris.map((t) => t.slice()), letter: s.letter });

  /** The letter the next dot will get. */
  function setLetter(state, letter) {
    if (!validLetter(letter)) return state;
    const next = copy(state);
    next.letter = letter;
    return next;
  }

  /** The first dot within R of (x, y), or -1. */
  function inNode(state, x, y) {
    return state.nodes.findIndex((n) => (x - n[0]) * (x - n[0]) + (y - n[1]) * (y - n[1]) < R * R);
  }

  /** java.awt.Polygon.contains for a triangle: half the boundary is inside. */
  function contains(pts, x, y) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    if (x < Math.min(...xs) || x >= Math.max(...xs) || y < Math.min(...ys) || y >= Math.max(...ys)) return false;
    let hits = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const curx = pts[i][0], cury = pts[i][1], lastx = pts[j][0], lasty = pts[j][1];
      if (cury === lasty) continue;
      let leftx;
      if (curx < lastx) {
        if (x >= lastx) continue;
        leftx = curx;
      } else {
        if (x >= curx) continue;
        leftx = lastx;
      }
      let t1, t2;
      if (cury < lasty) {
        if (y < cury || y >= lasty) continue;
        if (x < leftx) { hits++; continue; }
        t1 = x - curx; t2 = y - cury;
      } else {
        if (y < lasty || y >= cury) continue;
        if (x < leftx) { hits++; continue; }
        t1 = x - lastx; t2 = y - lasty;
      }
      if (t1 < (t2 / (lasty - cury)) * (lastx - curx)) hits++;
    }
    return (hits & 1) !== 0;
  }

  const corners = (state, tri) => tri.map((i) => state.nodes[i]);

  /** The first small triangle holding (x, y), or -1. */
  function findTriangle(state, x, y) {
    return state.tris.findIndex((t) => contains(corners(state, t), x, y));
  }

  /** Distance from point n to the line through a and b. */
  function lineDistance(a, b, n) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    if (!len2) return Math.hypot(n[0] - a[0], n[1] - a[1]);
    const t = (dx * (n[0] - a[0]) + dy * (n[1] - a[1])) / len2;
    const ex = a[0] - n[0] + dx * t, ey = a[1] - n[1] + dy * t;
    return Math.sqrt(ex * ex + ey * ey); // as the applet: exactly 2 is not close
  }

  const tooClose = (a, b, n) => lineDistance(a, b, n) < NEAR;

  /**
   * Removes from `tris` the other triangle on the edge tri[i]-tri[j] and
   * returns its third corner, or -1 if that edge is on the outline.
   */
  function findAndRemoveAdjacent(tris, tri, i, j) {
    for (let t = 0; t < tris.length; t++) {
      const other = tris[t];
      const a = other.indexOf(tri[i]);
      if (a === -1) continue;
      const b = other.indexOf(tri[j]);
      if (b === -1) continue;
      const third = other[3 - a - b];
      if (third !== tri[3 - i - j]) {
        tris.splice(t, 1);
        return third;
      }
    }
    return -1;
  }

  /** Changes the letter of dot `i`: A to B to C to A. */
  function cycle(state, i) {
    if (!state.nodes[i]) return state;
    const next = copy(state);
    next.nodes[i][2] = (next.nodes[i][2] + 1) % 3;
    return next;
  }

  /**
   * The applet's insertion of a new dot into triangle `at`. The edges listed
   * in `close` (0, 1, 2 for the edges 0-1, 1-2, 2-0 of that triangle) are
   * treated as running through the dot: an inner edge splits its neighbour
   * too, an outline edge bends to pass through the dot.
   */
  function insert(state, at, x, y, close) {
    const next = copy(state);
    const old = next.tris.splice(at, 1)[0];
    next.nodes.push([x, y, next.letter]);
    const n = next.nodes.length - 1;
    const event = { type: "added", node: n, sides: 0, splits: 0 };
    [[0, 1], [1, 2], [2, 0]].forEach(([i, j], e) => {
      if (close.includes(e)) {
        const w = findAndRemoveAdjacent(next.tris, old, i, j);
        if (w === -1) { event.sides++; return; }
        event.splits++;
        next.tris.push([old[i], w, n]);
        next.tris.push([old[j], w, n]);
      } else {
        next.tris.push([old[i], old[j], n]);
      }
    });
    return { state: next, event };
  }

  /** Twice the signed area of the triangle on three dots. */
  function cross(state, a, b, c) {
    const p = state.nodes[a], q = state.nodes[b], r = state.nodes[c];
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  }

  /**
   * Is this still a triangulation, as the page defines one? Every triangle has
   * some area, an inner edge has exactly two triangles, lying on opposite
   * sides of it, every dot is a corner of some triangle, and the outline is
   * one loop through the three big corners.
   */
  function proper(state) {
    const across = new Map();
    const used = new Set();
    for (const t of state.tris) {
      if (!cross(state, t[0], t[1], t[2])) return false;
      for (let k = 0; k < 3; k++) {
        const a = Math.min(t[k], t[(k + 1) % 3]), b = Math.max(t[k], t[(k + 1) % 3]);
        const key = a + "," + b;
        const side = Math.sign(cross(state, a, b, t[(k + 2) % 3]));
        if (!across.has(key)) across.set(key, side);
        else if (across.get(key) === -side) across.set(key, 0);
        else return false;
        used.add(t[k]);
      }
    }
    return used.size === state.nodes.length && sides(state) !== null;
  }

  /** The edges of triangle `at` that the new dot is within NEAR of. */
  function closeEdges(state, at, x, y) {
    const t = state.tris[at];
    return [0, 1, 2].filter((e) => tooClose(state.nodes[t[e]], state.nodes[t[(e + 1) % 3]], [x, y]));
  }

  /**
   * One press at (x, y), as the applet's mouseClicked. Returns
   * { state, event }: event.type is "cycled" (a dot changed its letter),
   * "added" (a new dot; event.sides counts outline edges it now lies on and
   * event.splits the inner edges it split), "outside" or "crowded" (nothing
   * changed).
   *
   * In thin corners the applet's edge rule can leave triangles that overlap,
   * are doubled or lose a dot. Only then this differs from it: the rule is
   * applied to as many of the close edges as still gives a triangulation
   * (event.eased is set), and the dot is refused if none does.
   */
  function click(state, x, y) {
    x = Math.trunc(x);
    y = Math.trunc(y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { state, event: { type: "outside" } };
    const hit = inNode(state, x, y);
    if (hit >= 0) return { state: cycle(state, hit), event: { type: "cycled", node: hit } };
    const at = findTriangle(state, x, y);
    if (at < 0) return { state, event: { type: "outside" } };
    const close = closeEdges(state, at, x, y);
    // All the close edges first (the applet's own result), then fewer.
    const choices = [];
    for (let mask = (1 << close.length) - 1; mask >= 0; mask--) {
      choices.push(close.filter((_, k) => mask & (1 << k)));
    }
    choices.sort((a, b) => b.length - a.length);
    for (let c = 0; c < choices.length; c++) {
      const result = insert(state, at, x, y, choices[c]);
      if (!proper(result.state)) continue;
      if (c) result.event.eased = true;
      return result;
    }
    return { state, event: { type: "crowded" } };
  }

  /** The applet's GoodTriangle: three different letters. */
  function isComplete(state, tri) {
    const [a, b, c] = tri.map((i) => state.nodes[i][2]);
    return a !== b && b !== c && c !== a;
  }

  /** Indices into state.tris of the complete triangles. */
  function completeList(state) {
    const out = [];
    state.tris.forEach((t, i) => { if (isComplete(state, t)) out.push(i); });
    return out;
  }

  /** The edges of the outline: those that belong to an odd number of triangles. */
  function outline(state) {
    const count = new Map();
    for (const t of state.tris) {
      for (let k = 0; k < 3; k++) {
        const a = Math.min(t[k], t[(k + 1) % 3]), b = Math.max(t[k], t[(k + 1) % 3]);
        const key = a + "," + b;
        count.set(key, (count.get(key) || 0) + 1);
      }
    }
    const out = [];
    for (const [key, c] of count) if (c % 2) out.push(key.split(",").map(Number));
    return out;
  }

  /**
   * The dots along each of the three big sides, from corner to corner, as
   * [side 0-1, side 1-2, side 2-0]; null if the outline is no longer a single
   * loop through the three corners.
   */
  function sides(state) {
    const next = new Map();
    for (const [a, b] of outline(state)) {
      if (!next.has(a)) next.set(a, []);
      if (!next.has(b)) next.set(b, []);
      next.get(a).push(b);
      next.get(b).push(a);
    }
    if ([0, 1, 2].some((c) => !next.has(c))) return null;
    if ([...next.values()].some((v) => v.length !== 2)) return null;
    const loop = [0];
    let prev = 0, cur = next.get(0)[0];
    while (cur !== 0) {
      loop.push(cur);
      const [p, q] = next.get(cur);
      const step = p === prev ? q : p;
      prev = cur;
      cur = step;
      if (loop.length > next.size) return null;
    }
    if (loop.length !== next.size) return null;
    if (loop.indexOf(1) > loop.indexOf(2)) loop.splice(1, loop.length - 1, ...loop.slice(1).reverse());
    const i1 = loop.indexOf(1), i2 = loop.indexOf(2);
    return [loop.slice(0, i1 + 1), loop.slice(i1, i2 + 1), loop.slice(i2).concat(0)];
  }

  /**
   * What the lemma has to say about this labelling:
   *   complete   the number of complete triangles
   *   doors      the number of AB edges on the outline (same parity, always)
   *   repeated   true if two big corners share a letter
   *   offenders  dots on a side with a letter from neither end of it
   *   sperner    true, false, or null if the sides cannot be told apart
   */
  function judge(state) {
    const letter = (i) => state.nodes[i][2];
    const complete = completeList(state).length;
    const doors = outline(state).filter(([a, b]) => letter(a) + letter(b) === 1).length;
    const repeated = new Set([letter(0), letter(1), letter(2)]).size < 3;
    const arcs = sides(state);
    const offenders = [];
    if (arcs && !repeated) {
      for (const arc of arcs) {
        const ends = [letter(arc[0]), letter(arc[arc.length - 1])];
        for (const i of arc.slice(1, -1)) if (!ends.includes(letter(i))) offenders.push(i);
      }
    }
    const sperner = repeated ? false : arcs ? offenders.length === 0 : null;
    return { complete, doors, repeated, offenders, sperner };
  }

  /** The applet's count, followed by what the lemma says about it. */
  function describe(state) {
    const j = judge(state);
    let why;
    if (j.repeated) {
      why = "Not a Sperner labelling: two big corners share a letter.";
    } else if (j.sperner === null) {
      why = "The outline is pinched, so the three sides cannot be told apart.";
    } else if (!j.sperner) {
      const k = j.offenders.length;
      why = `Not a Sperner labelling: ${k} side dot${k === 1 ? " has" : "s have"} a letter from neither end of the side.`;
    } else {
      why = "This is a Sperner labelling, so the number is odd.";
    }
    return `${msgCount(j.complete)}. ${why}`;
  }

  /**
   * A press close to a side of the outline, moved to a nearby point where the
   * new dot counts as being on that side (the applet needs it within 2 units,
   * on the inner side). Any other press is returned unchanged.
   */
  function snap(state, x, y) {
    x = Math.trunc(x);
    y = Math.trunc(y);
    const same = { x, y, snapped: false };
    if (!Number.isFinite(x) || !Number.isFinite(y) || inNode(state, x, y) >= 0) return same;
    let best = null;
    for (const [a, b] of outline(state)) {
      const p = state.nodes[a], q = state.nodes[b];
      const dx = q[0] - p[0], dy = q[1] - p[1], len2 = dx * dx + dy * dy;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, (dx * (x - p[0]) + dy * (y - p[1])) / len2));
      const fx = p[0] + dx * t, fy = p[1] + dy * t;
      const d = Math.hypot(x - fx, y - fy);
      if (d <= REACH && (!best || d < best.d)) best = { d, a, b, p, q, fx, fy };
    }
    if (!best) return same;
    const owner = state.tris.findIndex((t) => t.includes(best.a) && t.includes(best.b));
    const fits = (u, v) => inNode(state, u, v) < 0 && findTriangle(state, u, v) === owner &&
      lineDistance(best.p, best.q, [u, v]) < NEAR;
    if (fits(x, y)) return same;
    let found = null;
    const bx = Math.round(best.fx), by = Math.round(best.fy);
    for (let u = bx - 6; u <= bx + 6; u++) {
      for (let v = by - 6; v <= by + 6; v++) {
        if (!fits(u, v)) continue;
        const d = Math.hypot(u - best.fx, v - best.fy);
        if (!found || d < found.d) found = { d, x: u, y: v };
      }
    }
    return found ? { x: found.x, y: found.y, snapped: true } : same;
  }

  return {
    LETTERS, WIDTH, HEIGHT, R, NEAR, REACH, MSG_OUTSIDE, MSG_CROWDED, msgCount,
    start, setLetter, inNode, contains, findTriangle, lineDistance, tooClose, findAndRemoveAdjacent,
    cycle, insert, proper, closeEdges, click, isComplete, completeList, outline, sides, judge, describe, snap,
  };
})();

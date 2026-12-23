"use strict";

/*
 * Sierpinski Gasket Addressing, from Alexander Bogomolny's applet
 * SierpinskiGasketAddressing ("The Chaos Game: Address Space vs IFS").
 *
 * Pressing A, B or C appends an index to an address. Two views are drawn:
 * the Address view shrinks a triangle towards the corner named by each new
 * digit; the Transform view applies the maps in reverse order, each map
 * sending the whole triangle halfway towards one fixed corner. Both routes
 * end at the same triangle. This is an illustration, so there is no winner:
 * "done" means the visitor has tried all the controls and both views.
 *
 * No document, no window, no storage: the position is plain data so the
 * page can render it and the tutor can read it. Functions return new states.
 */
const SierpinskiGasketAddressingCore = (() => {
  const WIDTH = 360;
  const HEIGHT = 264;
  const CORNERS = ["A", "B", "C"];
  const DIGITS = ["1", "2", "3"];
  const COLORS = 7; // the applet cycles through seven fill colours
  const MAX_FRAME_DEPTH = 5; // 3^5 outlines: enough to see the address grid

  const copy = (p) => ({ x: p.x, y: p.y });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const same = (p, q) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;

  /** A new drawing: the applet's corners at w/12, w-w/12 and (A.x+2B.x)/3. */
  function start(options) {
    const o = options || {};
    const w = o.width === undefined ? WIDTH : o.width;
    const h = o.height === undefined ? HEIGHT : o.height;
    const A = { x: w / 12, y: h - h / 12 };
    const B = { x: w - w / 12, y: h - h / 12 };
    const C = { x: (A.x + 2 * B.x) / 3, y: h / 12 };
    return {
      A: A, B: B, C: C, width: w, height: h,
      address: [], mode: "address", digits: false,
      seen: {
        A: false, B: false, C: false, back: false, reset: false,
        address: true, transform: false, digits: false, letters: true,
      },
    };
  }

  function vertices(s) { return [copy(s.A), copy(s.B), copy(s.C)]; }

  /** mids[i] is halfway from vertex i to the next vertex (Applet GetMidpoints). */
  function midpoints(tri) {
    return [midpoint(tri[0], tri[1]), midpoint(tri[1], tri[2]), midpoint(tri[2], tri[0])];
  }

  /** The corner sub-triangle i: applet Shrink (it edits its first array). */
  function shrink(tri, mids, i) {
    const r = tri.map(copy);
    if (i === 0) { r[1] = copy(mids[0]); r[2] = copy(mids[2]); }
    else if (i === 1) { r[0] = copy(mids[0]); r[2] = copy(mids[1]); }
    else { r[0] = copy(mids[2]); r[1] = copy(mids[1]); }
    return r;
  }

  /** Applet Shrink1, used for the surrounding frames. */
  function shrink1(tri, mids, i) {
    if (i === 0) return [copy(tri[0]), copy(mids[0]), copy(mids[2])];
    if (i === 1) return [copy(mids[0]), copy(tri[1]), copy(mids[1])];
    return [copy(mids[2]), copy(mids[1]), copy(tri[2])];
  }

  /** F_i: homothety with ratio 1/2 about fixed corner i (Triangle.Transform). */
  function transform(tri, fixed, i) { return tri.map((p) => midpoint(p, fixed[i])); }

  /** Apply the maps of an address to a point, in the reverse (transform) order. */
  function iterate(s, symbols, x0) {
    let p = copy(x0);
    for (let i = symbols.length - 1; i >= 0; i--) p = midpoint(p, vertices(s)[symbols[i]]);
    return p;
  }

  /** Address view: one outline and one coloured corner per pressed button. */
  function addressChain(s) {
    let tri = vertices(s);
    const out = [];
    for (let i = 0; i < s.address.length; i++) {
      const mids = midpoints(tri);
      tri = shrink(tri, mids, s.address[i]);
      out.push({ guide: mids, fill: tri, color: (s.address.length - 1 - i) % COLORS });
    }
    return out;
  }

  /** Barycentric coordinates of p in triangle t (1,0,0 at t[0], and so on). */
  function barycentric(t, p) {
    const d = (t[1].y - t[2].y) * (t[0].x - t[2].x) + (t[2].x - t[1].x) * (t[0].y - t[2].y);
    if (Math.abs(d) < 1e-12) return null;
    const a = ((t[1].y - t[2].y) * (p.x - t[2].x) + (t[2].x - t[1].x) * (p.y - t[2].y)) / d;
    const b = ((t[2].y - t[0].y) * (p.x - t[2].x) + (t[0].x - t[2].x) * (p.y - t[2].y)) / d;
    return [a, b, 1 - a - b];
  }

  function inside(tri, p) {
    const w = barycentric(tri, p);
    return !!w && w.every((v) => v >= -1e-9);
  }

  /** Applet DrawFrame: all the small address triangles, one level per digit. */
  function frameTriangles(s, depth) {
    const limit = depth === undefined ? Math.min(s.address.length, MAX_FRAME_DEPTH) : depth;
    const out = [];
    function walk(tri, level) {
      if (level <= 0) return;
      const mids = midpoints(tri);
      out.push(mids);
      for (let k = 0; k < 3; k++) walk(shrink1(tri, mids, k), level - 1);
    }
    walk(vertices(s), limit);
    return out;
  }

  /** Transform view: maps read in reverse; the frames come from the address. */
  function transformChain(s, withFrames) {
    const V = vertices(s);
    let tri = V.map(copy);
    const n = s.address.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      tri = transform(tri, V, s.address[n - i - 1]);
      out.push({ fill: tri.map(copy), color: (n - i - 1) % COLORS });
    }
    return {
      triangles: out,
      frames: withFrames === false ? [] : frameTriangles(s, Math.min(n, MAX_FRAME_DEPTH)),
    };
  }

  /** The text the applet draws along the bottom of its canvas. */
  function addressText(s) {
    const letters = s.address.map((k) => (s.digits ? DIGITS[k] : CORNERS[k])).join("");
    return letters + (s.mode === "address" && s.address.length ? " ..." : "");
  }

  function add(s, k) {
    if (!Number.isInteger(k) || k < 0 || k > 2) return s;
    const seen = Object.assign({}, s.seen);
    seen[CORNERS[k]] = true;
    return Object.assign({}, s, { address: s.address.concat(k), seen: seen });
  }

  function back(s) {
    if (!s.address.length) return s;
    const seen = Object.assign({}, s.seen, { back: true });
    return Object.assign({}, s, { address: s.address.slice(0, -1), seen: seen });
  }

  function reset(s) {
    const seen = Object.assign({}, s.seen, { reset: true });
    return Object.assign({}, s, { address: [], seen: seen });
  }

  function setMode(s, mode) {
    if (mode !== "address" && mode !== "transform") return s;
    const seen = Object.assign({}, s.seen);
    seen[mode] = true;
    return Object.assign({}, s, { mode: mode, seen: seen });
  }

  function setDigits(s, digits) {
    const d = !!digits;
    const seen = Object.assign({}, s.seen);
    seen[d ? "digits" : "letters"] = true;
    return Object.assign({}, s, { digits: d, seen: seen });
  }

  function moveVertex(s, name, p) {
    if (!CORNERS.includes(name)) return s;
    const q = { x: Math.max(8, Math.min(s.width - 8, p.x)), y: Math.max(8, Math.min(s.height - 8, p.y)) };
    return Object.assign({}, s, { [name]: q });
  }

  function moveTriangle(s, dx, dy) {
    const shift = (p) => ({
      x: Math.max(8, Math.min(s.width - 8, p.x + dx)),
      y: Math.max(8, Math.min(s.height - 8, p.y + dy)),
    });
    return Object.assign({}, s, { A: shift(s.A), B: shift(s.B), C: shift(s.C) });
  }

  /** Back is the applet's button, disabled when the address vector is empty. */
  function backEnabled(s) { return s.address.length > 0; }

  /** An illustration has no win or loss: exploration is its ending. */
  function explored(s) {
    const v = s.seen;
    return v.A && v.B && v.C && v.back && v.reset && v.address && v.transform && v.digits && v.letters;
  }
  function result(s) { return explored(s) ? "done" : null; }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, CORNERS: CORNERS, DIGITS: DIGITS, COLORS: COLORS,
    MAX_FRAME_DEPTH: MAX_FRAME_DEPTH,
    start: start, vertices: vertices, midpoints: midpoints, shrink: shrink, shrink1: shrink1,
    transform: transform, iterate: iterate, addressChain: addressChain,
    barycentric: barycentric, inside: inside, frameTriangles: frameTriangles,
    transformChain: transformChain, addressText: addressText,
    add: add, back: back, reset: reset, setMode: setMode, setDigits: setDigits,
    moveVertex: moveVertex, moveTriangle: moveTriangle, backEnabled: backEnabled,
    explored: explored, result: result, same: same,
  };
})();

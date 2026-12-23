"use strict";

/*
 * Structural Constellation, from Alexander Bogomolny's applet
 * StructuralConstellation (his page for Josef Albers's 1953-58 work).
 *
 * The picture is an oblique box drawn from three edge directions: one going
 * left and down (angle AngleLeft), one going right and down (AngleRight) and a
 * vertical one. A second, smaller box sits inside the first (its position
 * along the right-hand direction is MidSize). The applet then draws the
 * outline segment by segment and decides, with a few point-in-polygon tests,
 * which of a handful of extra segments to draw. With the "Truthful" box
 * ticked two of the segments change so that the outline joins up as a real
 * solid; unticked, the two views are forced into one impossible figure.
 *
 * This file is the geometry and nothing else: no document, no window. It
 * defines one global, StructuralConstellationCore. A picture is a list of
 * segments [x1, y1, x2, y2], in the order the applet draws them, in the
 * coordinates of a W x H canvas (the applet's own is 600 x 550). Like Java's
 * drawLine, each coordinate is truncated toward zero and NaN becomes 0.
 */
const StructuralConstellationCore = (() => {
  // Scrollbar(orientation, value, visible=1, min, max): the value runs from
  // min to max - visible, so the largest reachable value is max - 1.
  const RANGES = {
    angleLeft: { min: 5, max: 79, start: 20 },
    angleRight: { min: 5, max: 74, start: 20 },
    width: { min: 5, max: 99, start: 50 },
    length: { min: 5, max: 99, start: 50 },
    height: { min: 5, max: 99, start: 50 },
    mid: { min: 0, max: 99, start: 50 },
  };
  const KEYS = Object.keys(RANGES);
  const APPLET_W = 600;
  const APPLET_H = 550;

  function clamp(key, v) {
    const r = RANGES[key];
    v = Math.round(Number(v));
    if (!(v >= r.min)) v = r.min;
    if (v > r.max) v = r.max;
    return v;
  }

  /** The starting position: every scrollbar where the applet puts it, Truthful off. */
  function start() {
    const s = { truthful: false };
    for (const k of KEYS) s[k] = RANGES[k].start;
    return s;
  }

  /** A copy of the position with one value changed (clamped to its range). */
  function set(state, key, value) {
    const next = Object.assign({}, state);
    if (key === "truthful") next.truthful = !!value;
    else if (RANGES[key]) next[key] = clamp(key, value);
    return next;
  }

  /** MaxH, MaxL, MaxW and the corner B, with Java's integer division. */
  function layout(W, H) {
    const maxH = Math.trunc(H / 4);
    const maxL = Math.trunc(W / 3);
    const maxW = Math.trunc(maxL / 2);
    const bx = Math.trunc((W - 2 * maxL) / 2);
    const by = Math.trunc((H - 3 * maxH) / 2);
    return { maxH, maxL, maxW, bx, by };
  }

  const P = (x, y) => ({ x, y });
  const add = (a, b, c) => P(a.x + b.x - c.x, a.y + b.y - c.y); // a + b - c

  /** GeoSDoub.Intersect: the crossing of line ab with line cd; NaN if nearly parallel. */
  function cross(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const dx = b1 * c2 - b2 * c1;
    const dy = c1 * a2 - c2 * a1;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return P(NaN, NaN);
    return P(dx / det, dy / det);
  }

  /** Java's Math.round followed by l2i (NaN gives 0). */
  function jround(v) {
    return Number.isNaN(v) ? 0 : Math.floor(v + 0.5);
  }

  /** java.awt.Polygon.contains(int, int) for a polygon given as [x, y] pairs. */
  function polyContains(pts, x, y) {
    const n = pts.length;
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const p of pts) {
      if (p[0] < minx) minx = p[0];
      if (p[0] > maxx) maxx = p[0];
      if (p[1] < miny) miny = p[1];
      if (p[1] > maxy) maxy = p[1];
    }
    if (!(x >= minx && y >= miny && x < maxx && y < maxy)) return false;
    let hits = 0;
    let lastx = pts[n - 1][0], lasty = pts[n - 1][1];
    for (let i = 0; i < n; lastx = pts[i][0], lasty = pts[i][1], i++) {
      const curx = pts[i][0], cury = pts[i][1];
      if (cury === lasty) continue;
      let leftx;
      if (curx < lastx) {
        if (x >= lastx) continue;
        leftx = curx;
      } else {
        if (x >= curx) continue;
        leftx = lastx;
      }
      let test1, test2;
      if (cury < lasty) {
        if (y < cury || y >= lasty) continue;
        if (x < leftx) { hits++; continue; }
        test1 = x - curx;
        test2 = y - cury;
      } else {
        if (y < lasty || y >= cury) continue;
        if (x < leftx) { hits++; continue; }
        test1 = x - lastx;
        test2 = y - lasty;
      }
      if (test1 < (test2 / (lasty - cury)) * (lastx - curx)) hits++;
    }
    return (hits & 1) !== 0;
  }

  const contains = (poly, p) => polyContains(poly.map((q) => [jround(q.x), jround(q.y)]), jround(p.x), jround(p.y));

  /**
   * The applet's Draw(): every named point, the three tests and the segments.
   * Returns { points, tests, lines } where lines are [x1, y1, x2, y2] floats.
   */
  function figure(state, W, H) {
    W = W || APPLET_W;
    H = H || APPLET_H;
    const L = layout(W, H);
    const B = P(L.bx, L.by);
    const w = (state.width / 100) * L.maxW;
    const ca = (state.angleLeft * Math.PI) / 180;
    const p6 = P(B.x - w * Math.cos(ca), B.y + w * Math.sin(ca));
    const h = L.maxH * (state.height / 100);
    const p7 = P(p6.x, p6.y + h);
    const p8 = P(B.x, B.y + h);
    const cb = (state.angleRight * Math.PI) / 180;
    const len = (state.length / 100) * L.maxL;
    const p13 = P(B.x + len * Math.cos(cb), B.y + len * Math.sin(cb));
    const p14 = add(p6, p13, B);
    const p15 = add(p7, p13, B);
    const p16 = add(p8, p13, B);
    const m = state.mid / 100;
    const p17 = P(p14.x + m * (p13.x - p14.x), p14.y + m * (p13.y - p14.y));
    const p18 = P(p17.x, p17.y + h);
    const p19 = add(p18, p13, B);
    const p20 = add(p17, p13, B);
    const p21 = add(p20, p6, B);
    const p22 = add(p19, p6, B);
    const p23 = P(p22.x + B.x - p13.x, p22.y + B.y - p13.y);
    const p24 = add(p17, p6, B);
    const p25 = cross(p13, p16, p17, p20);
    const p26 = cross(p24, p23, p7, p15);
    const p27 = cross(p21, p24, p17, p18);
    const p28 = cross(p21, p22, p19, p18);
    const p29 = cross(B, p8, p6, p14);
    const p30 = cross(p8, p16, p14, p15);
    const p31 = cross(p7, p8, p6, p14);
    const p32 = cross(p20, p21, p18, p19);
    const p33 = cross(p7, p8, p14, p15);
    const p34 = cross(p20, p21, p17, p18);
    const t36 = contains([p18, p19, p22, p23], p21);
    const t38 = !contains([p17, p18, p19, p20], p21);
    const t39 = !contains([p17, p18, p19, p20], p16);
    const pts = { B, p6, p7, p8, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24,
      p25, p26, p27, p28, p29, p30, p31, p32, p33, p34 };

    const lines = [];
    const seg = (a, b) => lines.push([a.x, a.y, b.x, b.y]);
    seg(B, p6); seg(p6, p7); seg(p6, p14); seg(B, p13); seg(p7, p15); seg(p14, p15);
    if (state.truthful) { seg(p14, p17); seg(p15, p18); } else { seg(p14, p13); seg(p18, p23); }
    seg(p20, p19); seg(p17, p20); seg(p17, p18); seg(p19, p18); seg(p19, p22); seg(p22, p23);

    // The extra segments depend on three inside/outside tests.
    let branch;
    if (t36) {
      branch = "A";
      seg(p7, p31); seg(p20, p32);
      if (t39) {
        const p40 = cross(p17, p24, p15, p7);
        const p41 = cross(p17, p20, p15, p16);
        seg(p13, p16); seg(p23, p24); seg(p24, p40); seg(p16, p41);
      } else { seg(p13, p25); seg(p23, p26); }
    } else if (t38) {
      branch = "B";
      seg(p7, p33); seg(p20, p34);
      if (t39) {
        const p40 = cross(p17, p24, p6, p7);
        const p41 = cross(p19, p20, p15, p16);
        seg(p13, p16); seg(p23, p24); seg(p24, p40); seg(p16, p41);
      } else { seg(p13, p25); seg(p23, p26); }
    } else {
      branch = "C";
      if (t39) {
        const p40 = cross(p17, p24, p6, p7);
        const p41 = cross(p19, p20, p15, p16);
        seg(p13, p16); seg(p23, p24); seg(p24, p40); seg(p16, p41);
      } else { seg(p13, p25); seg(p23, p26); }
      seg(p7, p8); seg(p8, p30); seg(p8, p29); seg(p21, p28); seg(p21, p27); seg(p20, p21);
    }
    return { points: pts, tests: { t36, t38, t39 }, branch, lines };
  }

  /** Java's d2i: truncate toward zero, NaN to 0, clamp to int range. */
  function d2i(v) {
    if (Number.isNaN(v)) return 0;
    return Math.max(-2147483648, Math.min(2147483647, Math.trunc(v)));
  }

  /** The segments as the applet's drawLine would receive them (integers). */
  function segments(state, W, H) {
    return figure(state, W, H).lines.map((l) => l.map(d2i));
  }

  return { RANGES, KEYS, APPLET_W, APPLET_H, start, set, clamp, layout, figure, segments, cross, polyContains, d2i };
})();

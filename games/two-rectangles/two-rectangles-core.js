"use strict";

/*
 * Two Rectangles, from Alexander Bogomolny's applet TwoRectangles.
 *
 * Two rectangles share one common area. Each rectangle is pinned by two
 * draggable dots, M and N, on the bottom row; the dots are Fix(2) points, so
 * dragging changes only their x coordinate. Ordering M and N by x gives the
 * bottom corners A (left) and B (right). The top corners are then forced by
 * the common area: C = (B.x, B.y - Area / (B.x - A.x)) and D = (A.x, C.y).
 * The area slider (NA) sets Area = ((WIDTH*HEIGHT*NA) / 100) / 3 with integer
 * division at each step, as in Compute().
 *
 * The picture cuts each rectangle's two short sides together. For one
 * rectangle, Setup() decides whether it is wider than it is tall and returns
 * its shorter side; that return value is stored on the *other* rectangle's
 * SlantInfo. So rectangle i is cut using rectangle (1-i)'s short side as the
 * offset along its long side: from B along the bottom (or up the right side)
 * by the other short side, and symmetrically from D. The two corner pieces
 * are right triangles whose legs are the two short sides, and the piece left
 * in the middle is a parallelogram whose slanted sides are the cuts. Its
 * slanted side has length sqrt(s0^2 + s1^2), the same for both rectangles.
 *
 * Degenerate guards: a rectangle whose dots coincide has width zero and an
 * endless height in the formulae; here it is flagged degenerate and its
 * pieces are omitted instead of drawn at infinity. When the two rectangles
 * are the same square the middle parallelogram collapses to the diagonal.
 *
 * No document, no window, no storage: it defines the global
 * TwoRectanglesCore and nothing else.
 */
const TwoRectanglesCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;
  const BASE_Y = HEIGHT - Math.trunc(HEIGHT / 10); // 270, the row the dots sit on

  /* The applet's Scrollbar(0, 50, 10, 10, 100): value 50, visible amount 10,
     minimum 10, declared maximum 100. AWT caps the reachable value at
     maximum - visible, so the slider runs from 10 to 90. */
  const NA_MIN = 10;
  const NA_DECLARED_MAX = 100;
  const NA_VISIBLE = 10;
  const NA_MAX = NA_DECLARED_MAX - NA_VISIBLE; // 90
  const NA_START = 50;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function signedArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum / 2;
  }
  const areaOf = (pts) => Math.abs(signedArea(pts));

  /* GeoSDoub.NearestPoint(p, a, b): the foot of the perpendicular from p to
     the infinite line ab, with the applet's |p-a|^2 < 0.1 guard. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const denom = dx * dx + dy * dy;
    if (denom === 0) return copy(p);
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / denom;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /* The common area for a slider value: ((W*H*NA) / 100) / 3, integer
     division (truncation toward zero) at each step, exactly as Compute(). */
  function commonAreaFor(na) {
    const v = clamp(Math.round(na), NA_MIN, NA_MAX);
    return Math.trunc(Math.trunc((WIDTH * HEIGHT * v) / 100) / 3);
  }

  /* The applet's opening picture on a 400 by 300 canvas:
       unit = W/20 (integer), row = H - H/10,
       M0 = (unit, row), N0 = (M0.x + W/5, row),
       then W/5 is replaced by 3*(W/5)/2,
       M1 = (W - 3W/10 - unit, row), N1 = (M1.x + 3W/10, row). */
  function start(options) {
    const o = options || {};
    const unit = Math.trunc(WIDTH / 20);
    const wide = WIDTH / 5;
    const wide1 = (wide * 3) / 2;
    return {
      M: [
        { x: unit, y: BASE_Y },
        { x: WIDTH - wide1 - unit, y: BASE_Y },
      ],
      N: [
        { x: unit + wide, y: BASE_Y },
        { x: WIDTH - wide1 - unit + wide1, y: BASE_Y },
      ],
      na: o.na === undefined ? NA_START : clamp(Math.round(o.na), NA_MIN, NA_MAX),
      colorful: !!o.colorful,
      hint: !!o.hint,
      explored: !!o.explored,
    };
  }

  const HANDLE_INDEX = { M0: [0, 0], N0: [1, 0], M1: [0, 1], N1: [1, 1] };

  /* One draggable dot moved. M and N are Fix(2): only x changes, clamped to
     the board; the y coordinate (the bottom row) never moves. */
  function movePoint(s, name, p) {
    if (!s || !p || !finitePt(p)) return s;
    const at = HANDLE_INDEX[name];
    if (!at) return s;
    const out = {
      M: [copy(s.M[0]), copy(s.M[1])],
      N: [copy(s.N[0]), copy(s.N[1])],
      na: s.na, colorful: s.colorful, hint: s.hint, explored: true,
    };
    const cur = at[0] === 0 ? out.M[at[1]] : out.N[at[1]];
    cur.x = clamp(p.x, MARGIN, WIDTH - MARGIN);
    return out;
  }

  function setNA(s, na) {
    if (!s || !Number.isFinite(na)) return s;
    return Object.assign({}, s, {
      na: clamp(Math.round(na), NA_MIN, NA_MAX), explored: true,
      M: [copy(s.M[0]), copy(s.M[1])], N: [copy(s.N[0]), copy(s.N[1])],
    });
  }

  function setColorful(s, on) {
    return Object.assign({}, s, { colorful: !!on, explored: true });
  }
  function setHint(s, on) {
    return Object.assign({}, s, { hint: !!on, explored: true });
  }

  /* Restore the opening picture, keeping the slider and tick-box choices. */
  function reset(s) {
    return start({
      na: s ? s.na : NA_START,
      colorful: s ? s.colorful : false,
      hint: s ? s.hint : false,
    });
  }

  /* SlantInfo.Mark's tick counts, from its bytecode: the shorter of the two
     legs gets 1 tick and the longer gets 2 (the first-listed leg wins the
     1 only when it is strictly shorter); the hypotenuse always gets 3. */
  function markTicks(len1, len2) {
    return len1 < len2 ? [1, 2] : [2, 1];
  }

  function compute(s) {
    const commonArea = commonAreaFor(s.na);
    const rects = [];

    for (let i = 0; i < 2; i++) {
      const m = s.M[i], n = s.N[i];
      let A, B;
      if (m.x < n.x) { A = copy(m); B = copy(n); } else { A = copy(n); B = copy(m); }
      const width = B.x - A.x;
      const degenerate = width === 0;
      const height = degenerate ? Infinity : commonArea / width;
      const C = { x: B.x, y: B.y - height };
      const D = { x: A.x, y: C.y };
      /* Setup(): HisLonger says width exceeds height; the returned value is
         the shorter side (height when wider, width otherwise). */
      const hisLonger = width > height;
      const shortSide = hisLonger ? Math.abs(C.y - B.y) : Math.abs(A.x - B.x);
      rects.push({
        index: i, A, B, C, D,
        width, height,
        shortSide,
        longSide: Math.max(width, height),
        square: Math.abs(width - height) < 1e-9,
        hisLonger,
        degenerate,
        otherDist: NaN,
        p: null, q: null,
        triangles: [], central: null, cuts: [], perps: [],
      });
    }

    /* Each rectangle's SlantInfo receives the other's Setup() return. */
    for (let i = 0; i < 2; i++) rects[i].otherDist = rects[1 - i].shortSide;

    for (const r of rects) {
      const other = r.otherDist;
      let triSpecs; // [points, leg1 endpoints, leg2 endpoints, hypotenuse endpoints]
      let perpSpecs;
      if (r.hisLonger) {
        r.p = { x: r.B.x - other, y: r.A.y };
        r.q = { x: r.D.x + other, y: r.C.y };
        triSpecs = [
          [[r.p, r.B, r.C], [r.p, r.B], [r.B, r.C], [r.C, r.p]],
          [[r.q, r.D, r.A], [r.q, r.D], [r.D, r.A], [r.A, r.q]],
        ];
        perpSpecs = [[r.A, r.p, r.C], [r.C, r.q, r.A]];
        r.slantedSides = [[r.p, r.C], [r.q, r.A]];
        r.otherSides = [[r.A, r.p], [r.C, r.q]];
        r.otherSideLength = r.width - other;
      } else {
        r.p = { x: r.B.x, y: r.B.y - other };
        r.q = { x: r.D.x, y: r.D.y + other };
        triSpecs = [
          [[r.p, r.B, r.A], [r.p, r.B], [r.B, r.A], [r.A, r.p]],
          [[r.q, r.D, r.C], [r.q, r.D], [r.D, r.C], [r.C, r.q]],
        ];
        perpSpecs = [[r.A, r.q, r.C], [r.C, r.p, r.A]];
        r.slantedSides = [[r.A, r.p], [r.C, r.q]];
        r.otherSides = [[r.p, r.C], [r.q, r.A]];
        r.otherSideLength = r.height - other;
      }
      r.cuts = r.slantedSides.map(([u, v]) => [copy(u), copy(v)]);

      const finitePieces = !r.degenerate &&
        [r.A, r.B, r.C, r.D, r.p, r.q].every(finitePt);
      if (!finitePieces) {
        r.triangles = [];
        r.central = null;
        r.cuts = [];
        r.perps = [];
        r.centralArea = NaN;
        r.slantedLength = NaN;
        r.centralDistance = NaN;
        continue;
      }

      r.triangles = triSpecs.map(([points, leg1, leg2, hyp]) => {
        const ticks = markTicks(dist(leg1[0], leg1[1]), dist(leg2[0], leg2[1]));
        return {
          points: points.map(copy),
          area: areaOf(points),
          marks: [
            { from: copy(leg1[0]), to: copy(leg1[1]), ticks: ticks[0], length: dist(leg1[0], leg1[1]) },
            { from: copy(leg2[0]), to: copy(leg2[1]), ticks: ticks[1], length: dist(leg2[0], leg2[1]) },
            { from: copy(hyp[0]), to: copy(hyp[1]), ticks: 3, length: dist(hyp[0], hyp[1]) },
          ],
        };
      });

      const centralPoints = [r.p, r.C, r.q, r.A].map(copy);
      r.centralArea = areaOf(centralPoints);
      r.slantedLength = dist(r.slantedSides[0][0], r.slantedSides[0][1]);
      r.centralDistance = r.slantedLength > 0 ? r.centralArea / r.slantedLength : 0;
      r.central = {
        points: centralPoints,
        area: r.centralArea,
        slantedLength: r.slantedLength,
        otherSideLength: r.otherSideLength,
        distance: r.centralDistance,
        slantedSides: r.slantedSides.map(([u, v]) => [copy(u), copy(v)]),
        otherSides: r.otherSides.map(([u, v]) => [copy(u), copy(v)]),
      };

      r.perps = perpSpecs.map(([from, lineFrom, lineTo]) => {
        const foot = nearestPoint(from, lineFrom, lineTo);
        return {
          from: copy(from), foot,
          lineFrom: copy(lineFrom), lineTo: copy(lineTo),
          distance: dist(from, foot),
        };
      });

      r.offBoard = r.C.y < 0 || r.D.y < 0;
    }

    const s0 = rects[0].shortSide, s1 = rects[1].shortSide;
    const degenerate = rects.some((r) => r.degenerate);
    return {
      commonArea,
      rects,
      degenerate,
      squarePair: rects[0].square && rects[1].square,
      shortSides: [s0, s1],
      slantedBase: Number.isFinite(s0) && Number.isFinite(s1)
        ? Math.sqrt(s0 * s0 + s1 * s1) : NaN,
    };
  }

  /** The line under the drawing. An illustration has no winner. */
  function describe(s) {
    const g = compute(s);
    if (g.degenerate) {
      return "One rectangle has shrunk to a line, so its height would run away. Drag its two bottom dots apart sideways; the two rectangles still share one area.";
    }
    const r0 = g.rects[0], r1 = g.rects[1];
    const r = (v) => Math.round(v);
    let text = `Both rectangles have area ${r(g.commonArea)}: ${r(r0.width)} by ${r(r0.height)} and ${r(r1.width)} by ${r(r1.height)}. ` +
      `Each corner triangle has legs ${r(g.shortSides[0])} and ${r(g.shortSides[1])}, so all four match. `;
    if (g.squarePair) {
      text += "The two rectangles are the same square, so the middle piece has shrunk to the diagonal and has area 0. ";
    } else {
      text += `The middle parallelograms both have area ${r(r0.centralArea)} on the common slanted side ${r(g.slantedBase)}: the cuts match. `;
    }
    if (r0.offBoard || r1.offBoard) {
      text += "A top is off the board; widen that rectangle or lower the area to bring it back. ";
    }
    text += "Drag a bottom dot sideways to change a rectangle; the area stays the same.";
    if (s.colorful) text += " Colorful shades the corner triangles and the middle pieces.";
    if (s.hint) text += " Show hint marks matching sides and drops perpendiculars between the slanted cuts.";
    return text;
  }

  /** No win, loss or finish: this is a demonstration the player explores. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, BASE_Y,
    NA_MIN, NA_MAX, NA_DECLARED_MAX, NA_VISIBLE, NA_START,
    clamp, copy, dist, finitePt, signedArea, areaOf, nearestPoint,
    commonAreaFor, markTicks,
    start, movePoint, setNA, setColorful, setHint, reset,
    compute, describe, result,
  };
})();

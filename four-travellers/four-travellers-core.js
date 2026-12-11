"use strict";

/*
 * Four Travellers, from Alexander Bogomolny's applet FourTravellers (shown on
 * the cut-the-knot page "Three Roads, Three Travelers").
 *
 * A triangle ABC stands for three roads meeting in pairs at A, B and C. Three
 * travellers P, Q, R walk along the sides BC, CA, AB, and each pair is joined
 * by a green line (PQ, QR, RP). If every pair meets, the lemma says, then
 * either the roads are concurrent or the three travellers are collinear at
 * every moment. The applet lets you drag the corners, drag a green line (near
 * its middle it stays parallel to itself: that is the motion the travellers
 * really have), and see the "imaginary" points P', Q', R' where the other
 * lines would have to cross their sides. Pressing a line promotes those
 * imaginary points to travellers, and Reset re-deals the travellers.
 *
 * The one idea the geometry uses: a direct similarity is fixed by where it
 * sends two points. If P' lies on CP and Q' on CQ with P'Q' parallel to PQ,
 * then the similarity taking P to P' and Q to Q' is the scaling about C of
 * ratio k = CP'/CP. So a point X with XP' parallel to RP and XQ' parallel to
 * RQ must be the image of R, that is X = C + k (R - C): X is on the line CR,
 * and lies on AB exactly when k = 1, i.e. when P' = P and Q' = Q.
 *
 * This file is logic and nothing else: no document, no window, no storage.
 * It defines one global, FourTravellersCore. The position is plain data.
 * Functions take a position and return a new one; they never change what
 * they are given.
 *
 * Coordinates are the applet's own canvas units (400 by 300), with y running
 * down as on a screen. Every method below is the applet's, transcribed from
 * the bytecode of FourTravellersCanvas (Reset, SmallReset, UpdatePoints,
 * CreateImaginaryLines, the mouse methods) and of the CTKGeometry classes it
 * uses (Intersect, GetParallelTo, MoveableLineAdvanced.Inside/Squeeze).
 */
const FourTravellersCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  // FourTravellersCanvas.Reset: the corners start on this circle about the centre.
  const R = Math.trunc(Math.min(WIDTH, HEIGHT) / 4);            // 75
  const BOUNDS = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  // MoveableLineAdvanced.Inside: how near the line a press must be.
  const REACH = 5;
  // MoveablePoint drawing radius, used for the corners' hit test.
  const POINT_R = 5;
  // FourTravellersCanvas.Di: names closer than this are not drawn.
  const DI = 10;
  const VNAMES = ["A", "B", "C"];        // the corners, opposite the sides
  const NAMES = ["P", "Q", "R"];         // the travellers, on sides 0, 1, 2

  const p = (x, y) => ({ x, y });
  const copy = (q) => (q ? { x: q.x, y: q.y } : null);
  const finite = (q) => !!q && Number.isFinite(q.x) && Number.isFinite(q.y);
  const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

  /** Deterministic uniform random numbers in [0, 1), so a position can be replayed. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** GeoSDoub.Intersect(p1,p2,p3,p4): the crossing point, NaN when |det| < 1. */
  function intersect(a, b, c, d) {
    const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
    const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
    const det = A1 * B2 - A2 * B1;
    if (Math.abs(det) < 1) return p(NaN, NaN);
    return p((B1 * C2 - B2 * C1) / det, (C1 * A2 - C2 * A1) / det);
  }

  /** GeoSDoub.GetParallelTo(p,a,b): p shifted 100 along the direction a-b. */
  function parallelTo(q, a, b) {
    return p(q.x + 100 * (a.x - b.x), q.y + 100 * (a.y - b.y));
  }

  /** GeoSDoub.FindOrientation: the sign of the cross product. */
  function orientation(a, b, c) {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return v > 0 ? 1 : v < 0 ? -1 : 0;
  }

  /** Side i of the triangle: the road opposite V[i], through V[i+1] and V[i+2]. */
  function side(V, i) {
    return [V[(i + 1) % 3], V[(i + 2) % 3]];
  }

  /**
   * MoveableLineAdvanced.Inside: is (x,y) within REACH of the line, and if so
   * which part is grabbed? t is the projection along P1 -> P2: below 0.1 turns
   * about P2, above 0.9 turns about P1, in between slides the line.
   */
  function lineInside(l, x, y) {
    const ax = l.a.x, ay = l.a.y, bx = l.b.x, by = l.b.y;
    const len2 = (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
    const dist2 = (ax - x) * (ax - x) + (ay - y) * (ay - y);
    const proj = (ax - bx) * (ax - x) + (ay - by) * (ay - y);
    const t = proj / len2;
    const d = Math.sqrt(dist2 - (proj * proj) / len2);
    if (d < REACH) return t < 0.1 ? "rot1" : t > 0.9 ? "rot2" : "parallel";
    return null;
  }

  /**
   * MoveableLineAdvanced.SqueezeIn: where the line through p1,p2 leaves the
   * rectangle r, as two points. Literally the applet's method, including its
   * quirks: a vertical line is stretched 5 beyond the top and bottom edges,
   * and a line that misses the rectangle is given two of its corners.
   */
  function squeezeIn(p1, p2, r) {
    const res = [null, null];
    if (Math.abs(p1.x - p2.x) < 0.1) {
      res[0] = p(p2.x, r.y - 5);
      res[1] = p(p2.x, r.y + r.height + 5);
    } else {
      let c1 = p(r.x, r.y);
      let c2 = p(r.x + r.width, r.y);
      let i = 0;
      res[i] = intersect(p1, p2, c1, c2);
      if (!Number.isNaN(res[i].x) && res[i].x >= c1.x && res[i].x <= c2.x) i++;
      c1 = p(r.x + r.width, r.y + r.height);
      res[i] = intersect(p1, p2, c1, c2);
      if (!Number.isNaN(res[i].y) && res[i].y >= c2.y && res[i].y <= c1.y) i++;
      if (i < 2) {
        c2 = p(r.x, r.y + r.height);
        res[i] = intersect(p1, p2, c1, c2);
        if (!Number.isNaN(res[i].x) && res[i].x >= c2.x && res[i].x <= c1.x) i++;
      }
      if (i < 2) {
        c1 = p(r.x, r.y);
        res[i] = intersect(p1, p2, c1, c2);
        if (!Number.isNaN(res[i].y) && res[i].y >= c1.y && res[i].y <= c2.y) i++;
      }
      let j = i;
      while (j < 2) {
        res[j] = p(r.x + j * r.width, r.y + j * r.height);
        j++;
      }
      const mid = p(r.x + Math.trunc(r.width / 2), r.y + Math.trunc(r.height / 2));
      if (orientation(p1, p2, mid) !== orientation(res[0], res[1], mid)) {
        const swap = res[0];
        res[0] = res[1];
        res[1] = swap;
      }
    }
    return res;
  }

  /** MoveableLineAdvanced.Squeeze: pull a line's endpoints on to the bounds. */
  function squeeze(line) {
    const ends = squeezeIn(line.a, line.b, BOUNDS);
    line.a = ends[0];
    line.b = ends[1];
  }

  /** UpdatePoints: traveller i is where line i+1 crosses side i. */
  function updatePoints(s) {
    for (let i = 0; i < 3; i++) {
      const [c, d] = side(s.V, i);
      const l = s.lines[(i + 1) % 3];
      s.T[i] = intersect(l.a, l.b, c, d);
    }
  }

  /** CreateImaginaryLines(d): the two other lines' crossings with their sides. */
  function createImaginaryLines(s, d) {
    for (let k = 0; k < 3; k++) {
      if (k === d) {
        s.S[k] = null;
        continue;
      }
      const j = 3 - k - d;                       // the third index
      const [c, e] = side(s.V, k);
      s.S[k] = intersect(s.lines[j].a, s.lines[j].b, c, e);
    }
  }

  /** FourTravellersCanvas.SmallReset: re-deal the travellers on the sides. */
  function smallReset(s) {
    const n = clone(s);
    const random = rng(n.seed);
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const t = random() / 2 + 0.25;              // between 0.25 and 0.75
      pts.push(p(t * n.V[j].x + (1 - t) * n.V[k].x, t * n.V[j].y + (1 - t) * n.V[k].y));
    }
    // Line i joins L4[i+1] and L5[i+2], and those start equal to pts[i+1], pts[i+2].
    n.lines = [0, 1, 2].map((i) => ({
      a: copy(pts[(i + 1) % 3]),
      b: copy(pts[(i + 2) % 3]),
    }));
    n.lines.forEach((l) => squeeze(l));            // MoveableLineAdvanced.SetBounds
    updatePoints(n);
    n.S = [null, null, null];
    n.seed = (n.seed + 1) >>> 0;
    return n;
  }

  /** A fresh diagram. */
  function start(options) {
    const o = options || {};
    const seed = o.seed === undefined ? 1 : o.seed >>> 0;
    const random = rng(seed);
    const V = [];
    for (let i = 0; i < 3; i++) {
      const angle = ((2 * Math.PI) / 3) * i + 0.2 * Math.PI * random() - 0.1 * Math.PI;
      V.push(p(CENTER.x + R * Math.cos(angle), CENTER.y + R * Math.sin(angle)));
    }
    return smallReset({
      V, lines: [], T: [null, null, null], S: [null, null, null],
      seed: (seed + 1) >>> 0, selected: null, explored: false,
    });
  }

  /** Mover.IsHit on the green lines, topmost first, then on the corners. */
  function press(s, x, y) {
    let n = clone(s);
    n.selected = null;
    for (let i = n.lines.length - 1; i >= 0; i--) {
      const mode = lineInside(n.lines[i], x, y);
      if (mode) {
        n.selected = {
          kind: "line", index: i, mode,
          start: { a: copy(n.lines[i].a), b: copy(n.lines[i].b) },
          press: p(x, y),
        };
        // FourTravellersCanvas.mousePressed: the imaginary points become travellers.
        for (let k = 0; k < 3; k++) {
          if (n.S[k]) {
            n.T[k] = n.S[k];
            n.S[k] = null;
          }
        }
        return n;
      }
    }
    for (let i = 2; i >= 0; i--) {
      if (dist(n.V[i], p(x, y)) < POINT_R) {
        n = smallReset(n);                       // a press on a corner re-deals
        n.selected = { kind: "point", index: i, start: copy(n.V[i]), press: p(x, y) };
        return n;
      }
    }
    if (insideTriangle(n.V, x, y)) {              // MoveablePoly: the triangle itself
      n = smallReset(n);
      n.selected = { kind: "poly", start: n.V.map(copy), press: p(x, y) };
      return n;
    }
    return n;
  }

  /** java.awt.Polygon.contains, on the rounded corners as the applet builds it. */
  function insideTriangle(V, x, y) {
    const pts = V.map((q) => p(Math.round(q.x), Math.round(q.y)));
    let inside = false;
    for (let i = 0, j = 2; i < 3; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  /** CTKMoveableDoub.UpdateLocation: the point follows the pointer by its defect. */
  function moved(start, pressPoint, x, y) {
    return p(start.x + (x - pressPoint.x), start.y + (y - pressPoint.y));
  }

  /** FourTravellersCanvas.mouseDragged: move the grabbed thing. */
  function drag(s, x, y) {
    const sel = s.selected;
    if (!sel) return s;
    const n = clone(s);
    if (sel.kind === "line") {
      const l = n.lines[sel.index];
      if (sel.mode !== "rot2") l.a = moved(sel.start.a, sel.press, x, y);
      if (sel.mode !== "rot1") l.b = moved(sel.start.b, sel.press, x, y);
      createImaginaryLines(n, sel.index);
    } else if (sel.kind === "point") {
      n.V[sel.index] = moved(sel.start, sel.press, x, y);
      updatePoints(n);
    } else {
      n.V = sel.start.map((q) => moved(q, sel.press, x, y));
      updatePoints(n);
    }
    return n;
  }

  /** FourTravellersCanvas.mouseReleased: let go, squeeze, redraw the parallels. */
  function release(s, x, y) {
    const sel = s.selected;
    if (!sel) return s;
    if (sel.kind === "line") {
      const n = drag(s, x, y);          // UpdateLocation runs once more for lines
      squeeze(n.lines[sel.index]);
      createImaginaryLines(n, sel.index);
      n.explored = true;
      n.selected = null;
      return n;
    }
    const n = clone(s);                // points are not moved by the release itself
    updatePoints(n);
    n.selected = null;
    return n;
  }

  /** FourTravellersCanvas.mouseClicked: every line is pulled into the board. */
  function click(s) {
    const n = clone(s);
    n.lines.forEach(squeeze);
    return n;
  }

  /** A deep copy of the plain-data position. */
  function clone(s) {
    return {
      V: s.V.map(copy),
      lines: s.lines.map((l) => ({ a: copy(l.a), b: copy(l.b) })),
      T: s.T.map(copy),
      S: s.S.map(copy),
      seed: s.seed,
      selected: s.selected
        ? {
            kind: s.selected.kind, index: s.selected.index, mode: s.selected.mode,
            start: s.selected.start.a
              ? { a: copy(s.selected.start.a), b: copy(s.selected.start.b) }
              : Array.isArray(s.selected.start) ? s.selected.start.map(copy) : copy(s.selected.start),
            press: copy(s.selected.press),
          }
        : null,
      explored: s.explored,
    };
  }

  /** The part of a position worth keeping: no press, no selection. */
  function position(s) {
    const round = (q) => (finite(q) ? [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10] : null);
    return {
      V: s.V.map(round),
      lines: s.lines.map((l) => [round(l.a), round(l.b)]),
      T: s.T.map(round),
      S: s.S.map(round),
    };
  }

  /** "done" once a line has been let go: the demonstration has been made. */
  function result(s) {
    return s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, R, BOUNDS, REACH, POINT_R, DI, VNAMES, NAMES,
    start, press, drag, release, click, smallReset, lineInside, squeezeIn,
    squeeze, intersect, parallelTo, orientation, side, position, result, rng,
  };
})();

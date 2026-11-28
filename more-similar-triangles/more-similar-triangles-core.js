"use strict";

/*
 * More Similar Triangles, from Alexander Bogomolny's applet MoreSimilarTriangles.
 *
 * A, B, C lie on one straight line; X is off it. ABX and BCY are directly
 * similar triangles. X' is anywhere on line BX and Y' anywhere on line BY.
 * Complete X'Y'Z' with the opposite orientation: the old page claims Z' is
 * always on the line through A, B and C. Nathan Bowler's proof uses the
 * linearity of that completion; the code below uses the applet's own method,
 * which builds the third corner from the two signed base angles of ABX by
 * rotating the new base and intersecting the two rays.
 *
 * This file is only the geometry: no document, no window, no storage. It
 * defines one global, MoreSimilarTrianglesCore. The position is plain data
 * (numbers and point objects), so it can be handed to the tutor as it is.
 * Functions take a position and return a new one; they never change the
 * position they are given.
 */
const MoreSimilarTrianglesCore = (() => {
  /* The applet's page embeds it at 500 by 500; those are its default bounds. */
  const WIDTH = 500;
  const HEIGHT = 500;
  const HANDLES = ["A", "B", "C", "X", "XP", "YP"];
  const div = Math.trunc; /* Java integer division, for positive canvas sizes. */

  const at = (x, y) => ({ x: x, y: y });
  const copy = (p) => at(p.x, p.y);
  const sqDist = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const dist = (a, b) => Math.sqrt(sqDist(a, b));
  const dot = (a, b) => a.x * b.x + a.y * b.y;

  /* GeoSDoub.FindOrientation: > 0 gives 1, zero and negative both give -1. */
  function orientation(a, b, c) {
    const cross = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return cross > 0 ? 1 : -1;
  }

  /* GeoSDoub.ComputeSignedAngle, including the missing clamp on the cosine. */
  function signedAngle(a, b, c) {
    const ab2 = sqDist(a, b), ac2 = sqDist(a, c), bc2 = sqDist(b, c);
    const cos = ((ab2 + ac2 - bc2) / 2) / (Math.sqrt(ab2) * Math.sqrt(ac2));
    const angle = Math.acos(cos);
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /* GeoSDoub.Rotate: the sign is applied to the sine, not to the angle. */
  function rotate(origin, p, angle, sign) {
    const co = Math.cos(angle);
    const si = sign * Math.sin(angle);
    const dx = p.x - origin.x, dy = p.y - origin.y;
    return at(origin.x + co * dx - si * dy, origin.y + si * dx + co * dy);
  }

  /* GeoSDoub.Intersect of the two infinite lines p->p1 and q->q1. */
  function intersect(p, p1, q, q1) {
    const a1 = p.y - p1.y, b1 = p1.x - p.x, c1 = p.x * p1.y - p.y * p1.x;
    const a2 = q.y - q1.y, b2 = q1.x - q.x, c2 = q.x * q1.y - q.y * q1.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return at(NaN, NaN);
    return at((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /* The applet rejects an all-zero intersection as well as a non-finite one. */
  function usable(p) {
    return p !== null && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      !(p.x === 0 && p.y === 0);
  }

  /*
   * MoreSimilarTrianglesCanvas.FindApex(DoubPoint,DoubPoint,int), as a value.
   * The two angles always come from ABX, even when the base is BC, X'Y' or XY.
   * sign = 1 makes a directly similar copy, sign = -1 the opposite one.
   * Returns null when the Java method would have reported failure.
   */
  function apex(A, B, X, p, q, sign) {
    if (dist(p, q) < 0.1) return copy(p); // the applet's own short-cut
    if (dist(A, B) < 0.1) return null;
    const alpha = signedAngle(A, B, X);
    const beta = signedAngle(B, A, X);
    const p1 = rotate(p, q, alpha, sign);
    const q1 = rotate(q, p, beta, sign);
    const r = intersect(p, p1, q, q1);
    return usable(r) ? r : null;
  }

  /* The DoubLine methods used by init() and by a drag: point = a*t + b*(1-t). */
  const onLine = (a, b, t) => at(a.x * t + b.x * (1 - t), a.y * t + b.y * (1 - t));

  /* GeoSDoub.NearestPoint, with DoubLine.SetBounds but not RestrictToSegment. */
  function project(p, a, b, fallbackT) {
    const len2 = sqDist(a, b);
    if (len2 < 0.01) return { point: copy(p), t: fallbackT };
    /* onLine(a,b,t) = b + t(a-b), so the fraction u of the way from a to b
     * is stored as t = 1 - u (DoubLine.UpdateMidPoint's m_T). */
    const u = dot({ x: p.x - a.x, y: p.y - a.y }, { x: b.x - a.x, y: b.y - a.y }) / len2;
    const t = 1 - u;
    return { point: onLine(a, b, t), t: t };
  }

  /* Rebuild every point the canvas recomputes on a drag or a repaint. */
  function derive(s) {
    const builtY = apex(s.A, s.B, s.X, s.B, s.C, 1);
    const y = builtY || copy(s.Y);
    const xPrime = onLine(s.B, s.X, s.tBX);
    const yPrime = onLine(s.B, y, s.tBY);
    const z = apex(s.A, s.B, s.X, s.X, y, -1);
    const zPrime = apex(s.A, s.B, s.X, xPrime, yPrime, -1);
    return {
      width: s.width, height: s.height,
      showNames: s.showNames, showHint: s.showHint,
      A: copy(s.A), B: copy(s.B), C: copy(s.C), X: copy(s.X),
      Y: y, XP: xPrime, YP: yPrime,
      ZP: zPrime || copy(s.ZP), Z: z,
      /* The Java canvas skips the green triangle when FindApex fails, but
       * leaves its old Z′ point in memory. Keep that quirk visible to the UI. */
      complete: builtY !== null && z !== null && zPrime !== null,
      hasY: builtY !== null,
      hasZ: z !== null,
      tBX: s.tBX, tBY: s.tBY,
    };
  }

  /** MoreSimilarTrianglesCanvas.init(), with the old page's 500 by 500 canvas. */
  function start(options) {
    const o = options || {};
    const width = Math.trunc(o.width === undefined ? WIDTH : o.width);
    const height = Math.trunc(o.height === undefined ? HEIGHT : o.height);
    const baseY = div(height * 6 / 7);
    const A = at(div(width / 6), baseY);
    const B = at(div(width * 15 / 36), baseY);
    const C = at(div(width * 3 / 4), baseY);
    const X = at((2 * A.x + 3 * B.x) / 5, baseY * 2 / 3);
    const y = apex(A, B, X, B, C, 1) || at(0, 0);
    const s = {
      width: width, height: height,
      showNames: !!o.showNames, showHint: !!o.showHint,
      A: A, B: B, C: C, X: X, Y: y,
      XP: at(0, 0), YP: at(0, 0), ZP: at(0, 0), Z: null,
      tBX: 0.6, tBY: 0.4,
    };
    return derive(s);
  }

  /**
   * The canvas's mouseDragged()/mouseReleased() update for one dragged dot.
   * A, B and C share a y coordinate (UpgradePointsV); X is free; X' and Y'
   * slide along their lines (RestrictToLine + UpdateMidPoint).
   */
  function move(state, name, p) {
    if (!state || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    if (HANDLES.indexOf(name) < 0) return state;
    const s = {
      width: state.width, height: state.height,
      showNames: state.showNames, showHint: state.showHint,
      A: copy(state.A), B: copy(state.B), C: copy(state.C), X: copy(state.X),
      Y: copy(state.Y), XP: copy(state.XP), YP: copy(state.YP),
      ZP: copy(state.ZP), Z: state.Z ? copy(state.Z) : null,
      tBX: state.tBX, tBY: state.tBY,
    };
    if (name === "A" || name === "B" || name === "C") {
      s[name] = copy(p);
      s.A.y = s.B.y = s.C.y = p.y;
    } else if (name === "X") {
      s.X = copy(p);
    } else if (name === "XP") {
      const q = project(p, s.B, s.X, s.tBX);
      s.XP = q.point;
      s.tBX = q.t;
    } else if (name === "YP") {
      const q = project(p, s.B, s.Y, s.tBY);
      s.YP = q.point;
      s.tBY = q.t;
    }
    return derive(s);
  }

  /** Switch one of the applet's two checkboxes. */
  function toggle(state, key) {
    if (key !== "showNames" && key !== "showHint") return state;
    const s = derive(state);
    s[key] = !s[key];
    return s;
  }

  /* Perpendicular distance of a point from the infinite line through A and B. */
  function fromLine(p, a, b) {
    const len = dist(a, b);
    if (!(len >= 0.1)) return NaN;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  /** The word under the board: the measured miss distance, or the guard case. */
  function describe(state) {
    if (dist(state.XP, state.YP) < 0.1 || dist(state.A, state.B) < 0.1 || !state.complete) {
      return "X′, Y′ or the base A B is too close to make a triangle here. Move a dot apart and the third corner will land on A, B, C again.";
    }
    const err = fromLine(state.ZP, state.A, state.B);
    const word = Number.isFinite(err) && err < 0.01
      ? `Z′ is on the line through A, B and C (off by ${err.toFixed(2)}).`
      : "The third corner cannot be completed here; move the points apart.";
    return `${word} Drag X′ or Y′ and watch it stay there.`;
  }

  /** An illustration has no win, loss or end: it is explored, not finished. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, HANDLES,
    start, move, toggle, derive, describe, result,
    // Exposed for the logic test and for the page's angle hints.
    dist, sqDist, orientation, signedAngle, rotate, intersect, apex,
    onLine, project, fromLine,
  };
})();

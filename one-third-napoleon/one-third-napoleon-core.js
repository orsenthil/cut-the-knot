"use strict";

/*
 * Lean Napoleon's triangles, from Alexander Bogomolny's applet
 * OneThirdNapoleon (the applet on cut-the-knot.org/Curriculum/Geometry/
 * OneThirdNapoleon.shtml). The archived page put two copies of the applet on
 * the page, one with ShowNames=0 and one with ShowNames=1; this port starts
 * from the second and lets the name, premise, statement and hint boxes be
 * toggled exactly as the applet's four checkboxes do.
 *
 * Take a triangle ABC. On the middle third of each side erect an equilateral
 * triangle with the same orientation: KLF on AB, PQG on BC, MND on CA. The
 * applet computes the three new tips as
 *
 *     tip_i = rotate(up_i, down_i, +60 degrees)
 *
 * where up_i and down_i divide side i in the ratios 1:2 and 2:1. The key
 * identity behind the puzzle is that each of those tips is precisely the
 * centroid of an equilateral triangle built on the WHOLE side of ABC, so the
 * three tips A', B', C' form Napoleon's triangle and are always equilateral.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, OneThirdNapoleonCore. A position is plain
 * data and every function returns a new position. The order of the arrays
 * follows the applet: V[0]=A, V[1]=B, V[2]=C and tip[(i+2)%3] is the apex
 * erected on the side starting at V[i].
 */
const OneThirdNapoleonCore = (() => {
  const WIDTH = 400, HEIGHT = 250;      // the applet's "400 seems optimal", "250 seems optimal"
  const UP_COEF = 1 / 3, DOWN_COEF = 2 / 3;
  const ANGLE = Math.PI / 3;            // 1.0471975511965976 in the byte code
  const START = [
    { x: 290, y: 170 }, { x: 110, y: 170 }, { x: 200, y: 40 },
  ];
  const CORNER = { A: 0, B: 1, C: 2 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The position a new diagram starts from. */
  function start(options) {
    const o = options || {};
    const f = o.show || {};
    return {
      points: (o.points || START).map((p) => ({ x: p.x, y: p.y })),
      show: {
        names: f.names === undefined ? true : !!f.names,
        premise: f.premise === undefined ? false : !!f.premise,
        statement: f.statement === undefined ? false : !!f.statement,
        hint: f.hint === undefined ? true : !!f.hint,
      },
      explored: !!o.explored,
    };
  }

  /** Canvas.InSegment: t*p + (1-t)*q, so t=1/3 lies nearer q. */
  function inSegment(p, q, t) {
    return {
      x: t * p.x + (1 - t) * q.x,
      y: t * p.y + (1 - t) * q.y,
    };
  }

  /** GeoSDoub.Rotate(p, q, angle, dir): rotate q about p by dir*angle. */
  function rotate(p, q, angle, dir) {
    const cs = Math.cos(angle), sn = Math.sin(angle) * dir;
    const dx = q.x - p.x, dy = q.y - p.y;
    return {
      x: p.x + cs * dx - sn * dy,
      y: p.y + sn * dx + cs * dy,
    };
  }

  /** Canvas.Midpoint: the centroid of three points. */
  function midpoint3(p, q, r) {
    return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  }

  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /**
   * Canvas.Compute, transcribed from the byte code, plus the inward tips
   * (dir = -1) that the page compares with the outward ones. The outward and
   * inward arrays are indexed [A', B', C'] = [side BC, side CA, side AB].
   */
  function geometry(state) {
    const p = state.points;
    const up = [0, 1, 2].map((i) => inSegment(p[i], p[(i + 1) % 3], UP_COEF));
    const down = [0, 1, 2].map((i) => inSegment(p[i], p[(i + 1) % 3], DOWN_COEF));
    const tips = [null, null, null], inwardTips = [null, null, null];
    for (let i = 0; i < 3; i++) {
      tips[(i + 2) % 3] = rotate(up[i], down[i], ANGLE, 1);
      inwardTips[(i + 2) % 3] = rotate(up[i], down[i], ANGLE, -1);
    }
    const centre = midpoint3(p[0], p[1], p[2]);
    const signedArea = cross(sub(p[1], p[0]), sub(p[2], p[0])) / 2;
    return {
      points: p, up, down, tips, inwardTips, centre,
      signedArea, area: Math.abs(signedArea),
      degenerate: Math.abs(signedArea) < 1e-9,
    };
  }

  /** The five segments marked as equal on each side by Canvas.ShowPremises. */
  function premiseSegments(g) {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      out.push(
        [g.points[i], g.down[i]],
        [g.up[i], g.down[i]],
        [g.up[i], g.points[j]],
        [g.up[i], g.tips[k]],
        [g.down[i], g.tips[k]],
      );
    }
    return out;
  }

  /** Canvas.ShowHint: two dashed median-like lines and two right-angle marks. */
  function hintSegments(g) {
    return [
      [g.points[0], g.tips[2]],   // A to F
      [g.points[0], g.tips[1]],   // A to D
    ];
  }

  /** MoveablePoint: mouse coordinates are ints, clamped inside the canvas. */
  function movePoint(state, name, x, y) {
    const i = CORNER[name];
    if (i === undefined || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const q = {
      x: Math.trunc(clamp(x, 2, WIDTH - 2)),
      y: Math.trunc(clamp(y, 2, HEIGHT - 2)),
    };
    return {
      ...state,
      points: state.points.map((old, k) => (k === i ? q : old)),
      explored: true,
    };
  }

  /** names, premise, statement, hint mirror the applet's four checkboxes. */
  function setFlag(state, key, value) {
    if (!Object.prototype.hasOwnProperty.call(state.show, key)) return state;
    return {
      ...state,
      show: { ...state.show, [key]: !!value },
      explored: true,
    };
  }

  /** Our added Reset restores the triangle and keeps the boxes, as in the
   *  sibling Napoleon port. The applet itself had no reset control. */
  function reset(state) {
    return start({ show: state.show });
  }

  /** The status line: what is drawn and the measured sides of A'B'C'. */
  function describe(state, g) {
    const geom = g || geometry(state);
    if (geom.degenerate) {
      return "Move the corners apart to make a triangle; the three tips need a real base.";
    }
    const [a, b, c] = geom.tips;
    const sides = [distance(a, b), distance(b, c), distance(c, a)];
    const spread = Math.max(...sides) - Math.min(...sides);
    const on = Object.keys(state.show).filter((k) => state.show[k]);
    const shown = on.length
      ? "Showing " + on.join(", ") + ". "
      : "Showing nothing extra. ";
    return shown + `A'B'C' sides ${sides.map((s) => s.toFixed(2)).join(", ")}` +
      (spread < 1e-7 ? " — equal, as the page predicts." : " (not equal).");
  }

  /** Board units, not screen pixels, for the player's record and the tutor. */
  function position(state, g) {
    const geom = g || geometry(state);
    return {
      A: geom.points[0], B: geom.points[1], C: geom.points[2],
      K: geom.down[0], L: geom.up[0],
      P: geom.down[1], Q: geom.up[1],
      M: geom.down[2], N: geom.up[2],
      tips: geom.tips.map((p) => ({ x: p.x, y: p.y })),
      options: { ...state.show },
    };
  }

  return {
    WIDTH, HEIGHT, UP_COEF, DOWN_COEF, ANGLE, START, CORNER,
    start, inSegment, rotate, midpoint3, geometry, premiseSegments,
    hintSegments, movePoint, setFlag, reset, distance, describe, position,
  };
})();

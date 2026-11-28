"use strict";

/*
 * Orthic Axis, from Alexander Bogomolny's applet OrthicAxis.
 *
 * Given a triangle ABC, take the three feet Ha, Hb, Hc of its altitudes
 * (the orthic triangle). The line HaHb crosses AB at L; the perpendicular to
 * AB at L crosses the other two side lines at La (on BC) and Lb (on AC), and
 * those two points are the same distance from L. Turning La and Lb a quarter
 * turn about L puts their images on AB, so the four points are an inscribed
 * square whose opposite vertices lie on AB. Repeating the construction on BC
 * and CA gives M and N; the three centres lie on one line, the orthic axis.
 *
 * The geometry is an exact transcription of the applet's own arithmetic:
 * GeoSDoub.Intersect uses the a1*b2 - a2*b1 determinant with a hard cutoff of
 * 1 (below it Java returns NaN), FindAltitude builds a point one side-length
 * away, Perp swaps and negates the side's direction, and Rotate applies the
 * applet's signed quarter turn. No window, no document, no storage: this file
 * defines just the global OrthicAxisCore so the page and the Node check can
 * both use the same rules.
 */
const OrthicAxisCore = (() => {
  // The page embeds two 500 by 500 applets (Show=0 and Show=1). This port
  // follows the second, explained one: names on, the other three boxes off.
  const WIDTH = 500;
  const HEIGHT = 500;
  const MARGIN = 12;
  const QUARTER = Math.PI / 2;

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /**
   * GeoSDoub.Intersect(p,q,r,s), from its bytecode. It writes each line as
   * a1*x + b1*y = -c1 and returns NaN for a determinant whose absolute value
   * is below 1 - an absolute cutoff, not a relative one.
   */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
  }

  /** GeoSDoub.FindAltitude(p,q,r): the foot of the altitude from p onto qr. */
  function findAltitude(p, q, r) {
    const towards = { x: p.x + r.y - q.y, y: p.y - (r.x - q.x) };
    return intersect(p, towards, q, r);
  }

  /** OrthicAxisCanvas.Perp(a,b,c): a point off a on the perpendicular to bc. */
  function perpPoint(a, b, c) {
    return { x: a.x + b.y - c.y, y: a.y - (b.x - c.x) };
  }

  /** GeoSDoub.Rotate(centre, p, angle, dir), including the applet's dir. */
  function rotate(centre, p, angle, dir) {
    const co = Math.cos(angle), si = dir * Math.sin(angle);
    return {
      x: centre.x + co * (p.x - centre.x) - si * (p.y - centre.y),
      y: centre.y + si * (p.x - centre.x) + co * (p.y - centre.y),
    };
  }

  /**
   * The square construction on one side line XY with opposite vertex Z.
   * centre is on XY; the perpendicular through it meets ZX and ZY at q and p;
   * a quarter turn of those two points about the centre lands on XY.
   */
  function squareAt(centre, x, y, z) {
    const perpendicular = perpPoint(centre, x, y);
    const q = intersect(centre, perpendicular, z, x); // on ZX
    const p = intersect(centre, perpendicular, z, y); // on ZY
    const rotatedP = rotate(centre, p, QUARTER, 1); // on XY
    const rotatedQ = rotate(centre, q, QUARTER, 1); // on XY
    return {
      centre, perpendicular, p, q, rotatedP, rotatedQ,
      valid: [centre, p, q, rotatedP, rotatedQ].every(finite),
    };
  }

  /** The position a new illustration starts from, in applet board units. */
  function start() {
    return {
      A: { x: WIDTH * 4 / 7, y: HEIGHT * 2 / 3 },
      B: { x: WIDTH * 4 / 7, y: HEIGHT * 2 / 5 },
      C: { x: WIDTH / 6, y: HEIGHT * 19 / 24 },
      showNames: true,
      showOrthic: false,
      showAltitudes: false,
      showSquare: false,
    };
  }

  /**
   * Every point of the drawing, in the order the applet's Draw builds them.
   * H is the orthocenter; Ha, Hb, Hc are the three altitude feet; L, M and N
   * are where an orthic side cuts the side line of the remaining vertex.
   */
  function compute(s) {
    const { A, B, C } = s;
    const H = intersect(A, findAltitude(A, B, C), B, findAltitude(B, A, C));
    const Ha = intersect(A, H, B, C);
    const Hb = intersect(B, H, C, A);
    const Hc = intersect(C, H, A, B);
    const L = intersect(A, B, Ha, Hb);
    const M = intersect(B, C, Hb, Hc);
    const N = intersect(C, A, Ha, Hc);
    const squareL = squareAt(L, A, B, C);
    const squareM = squareAt(M, B, C, A);
    const squareN = squareAt(N, C, A, B);
    return {
      A, B, C, H, Ha, Hb, Hc, L, M, N,
      squareL, squareM, squareN,
      orthicValid: [H, Ha, Hb, Hc].every(finite),
      axisValid: [L, M, N].every(finite),
    };
  }

  /** Dragging a vertex keeps its dot inside the board with a small margin. */
  function clampPoint(q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /** Move one named vertex. Nothing else changes until the next compute. */
  function move(s, name, q) {
    if (!["A", "B", "C"].includes(name) || !q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return s;
    return Object.assign({}, s, { [name]: clampPoint(q) });
  }

  /** One of the applet's four checkboxes. */
  function option(s, name, value) {
    if (!["showNames", "showOrthic", "showAltitudes", "showSquare"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** Twice the signed area, for the collinearity claim and for tests. */
  function area2(p, q, r) {
    return cross(sub(q, p), sub(r, p));
  }

  /** The status line: measurements of the page's construction, for readers. */
  function describe(f) {
    if (!f.orthicValid || !finite(f.L)) {
      return "A line pair is parallel here, so the centre L is not defined; the applet extends the two lines instead.";
    }
    const fmt = (n) => n.toFixed(1);
    const scale = Math.max(dist(f.A, f.B), dist(f.B, f.C), dist(f.C, f.A));
    const eq = Math.abs(dist(f.L, f.squareL.p) - dist(f.L, f.squareL.q));
    const line = f.axisValid ? Math.abs(area2(f.L, f.M, f.N)) / scale : NaN;
    const axis = f.axisValid && line < 1e-6
      ? " L, M and N are collinear (the orthic axis)."
      : " Move a corner to see all three centres clearly.";
    return `L is at (${fmt(f.L.x)}, ${fmt(f.L.y)}). Its perpendicular meets AC and BC at distances ` +
      `${fmt(dist(f.L, f.squareL.q))} and ${fmt(dist(f.L, f.squareL.p))} (difference ${eq.toExponential(1)}).` + axis;
  }

  return {
    WIDTH, HEIGHT, MARGIN, QUARTER,
    finite, sub, cross, dist, area2,
    intersect, findAltitude, perpPoint, rotate, squareAt,
    start, compute, clampPoint, move, option, describe,
  };
})();

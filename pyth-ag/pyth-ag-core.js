"use strict";

/*
 * PythAG — A. R. Colburn's proof of the Pythagorean theorem, from Alexander
 * Bogomolny's Java applet PythAG.  The live cut-the-knot page
 * (https://www.cut-the-knot.org/pythagoras/PythAG.shtml) still embeds the
 * applet at 500 x 450 with parameters fcolor=000000, bcolor=ffffff, and the
 * text of the page is unchanged.
 *
 * A, B and C are the corners of a right triangle with its right angle at C:
 * A keeps C's y, B keeps C's x.  On the three sides the applet erects
 * outward squares, then divides the hypotenuse AB into lengths x, y, z by
 * measuring AC from A and BC from B along AB.  Its "hint" draws the five
 * circles of radii x, y, z, a and b and three extra construction lines, the
 * power-of-a-point picture behind y² = 2xz.  The two checkboxes are "names"
 * and "hint"; a Reset button is added here (the applet has none).
 *
 * Every construction step follows PythAGCanvas.Compute/Draw/ShowHint and
 * GeoSDoub.FindOrientation/Rotate/Dist from CTKGeometry.zip.  There is no win
 * or loss: the picture counts as explored after the first change.
 *
 * This file is the logic only: no document, no window, no storage.  It
 * defines one global, PythAGCore, and positions are plain data so the page
 * and the tutor can share them.
 */

const PythAGCore = (() => {
  // The page embeds the applet at WIDTH x HEIGHT; its init() places
  // A = (W - 3W/8, H/2 + H/10), B = (3W/8, H/2 - H/10), C = (B.x, A.y).
  const WIDTH = 500;
  const HEIGHT = 450;
  const EDGE = 9;                       // presentation clamp for handles
  const OPTION_NAMES = ["names", "hint"];
  const HANDLES = ["A", "B", "C"];
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** Keep a dragged handle inside the board (the applet draws on a canvas). */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
  }

  /** GeoSDoub.FindOrientation: sign of (b-a) x (c-a); zero counts as -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.Rotate(p,q,angle,flag): q turns about p.  The flag is the
   * orientation of the triangle, so the squares are erected outwards.
   */
  function rotate(p, q, angle, flag) {
    const co = Math.cos(angle);
    const si = Math.sin(angle) * flag;
    return {
      x: p.x + co * (q.x - p.x) - si * (q.y - p.y),
      y: p.y + si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /**
   * PythAGCanvas.MeasureTo(from,to,len,extend): the point at distance len
   * along the ray from `from` toward `to`, optionally len further past `to`.
   * The Java method divides by the zero distance for a collapsed ray, so its
   * answer is NaN there; the port keeps that quirk.
   */
  function measureTo(from, to, len, extend) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const t = (extend ? len + d : len) / d;
    return { x: from.x + dx * t, y: from.y + dy * t };
  }

  /** PythAGCanvas.AppendToMeasure(a,b,c,len): measure, then translate by c-a. */
  function appendToMeasure(a, b, c, len) {
    const t = measureTo(a, b, len);
    return { x: t.x + c.x - a.x, y: t.y + c.y - a.y };
  }

  /** The point a fresh applet draws; C is the foot of the right angle. */
  function start(options) {
    const o = options || {};
    const padX = Math.floor(WIDTH * 3 / 8);
    const padY = Math.floor(HEIGHT / 10);
    const defaultA = { x: WIDTH - padX, y: HEIGHT / 2 + padY };
    const defaultB = { x: padX, y: HEIGHT / 2 - padY };
    const A = finite(o.A) ? copy(o.A) : defaultA;
    const B = finite(o.B) ? copy(o.B) : defaultB;
    const rawC = finite(o.C) ? o.C : { x: B.x, y: A.y };
    // The drags always keep A.y = C.y and B.x = C.x.
    const C = { x: rawC.x, y: rawC.y };
    return {
      A: { x: A.x, y: C.y },
      B: { x: C.x, y: B.y },
      C: copy(C),
      names: !!o.names,
      hint: !!o.hint,
      moves: 0,
      explored: false,
    };
  }

  /** The three handles, the whole triangle, the two switches and Reset. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape" },
      { type: "toggle", option: "names" },
      { type: "toggle", option: "hint" },
      { type: "reset" },
    ];
  }

  /**
   * Apply one move; a bad move is refused without touching the position.
   * A is Fix(Y_FIXED) and B is Fix(X_FIXED): dragging A changes only A.x and
   * dragging B changes only B.y.  Dragging C moves A.y and B.x with it, as in
   * mouseDragged/mouseReleased.  Dragging the triangle itself moves all three
   * points together (A and B are unfixed on mousePressed, re-fixed on release).
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const raw = clampPoint(m.point);
      if (!raw) return null;
      next = { ...state };
      if (m.name === "A") {
        next.A = { x: raw.x, y: state.A.y };
      } else if (m.name === "B") {
        next.B = { x: state.B.x, y: raw.y };
      } else {
        next.C = raw;
        next.A = { x: state.A.x, y: raw.y };
        next.B = { x: raw.x, y: state.B.y };
      }
    } else if (m.type === "shape") {
      const dx = Number(m.dx), dy = Number(m.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
      next = { ...state };
      for (const name of HANDLES) {
        const p = clampPoint({ x: state[name].x + dx, y: state[name].y + dy });
        if (!p) return null;
        next[name] = p;
      }
    } else if (m.type === "toggle") {
      if (!OPTION_NAMES.includes(m.option)) return null;
      next = { ...state, [m.option]: m.value === undefined ? !state[m.option] : !!m.value };
    } else if (m.type === "reset") {
      next = start({ names: state.names, hint: state.hint });
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no win or loss; it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** PythAGCanvas.Compute: every point, circle and guide in board units. */
  function compute(state) {
    if (!state || !HANDLES.every((n) => finite(state[n]))) return null;
    const { A, B, C } = state;
    const flag = -findOrientation(A, B, C);
    const right = Math.PI / 2;
    const Bc = rotate(C, A, right, flag);
    const Ba = rotate(A, C, right, -flag);
    const Ab = rotate(B, C, right, flag);
    const Ac = rotate(C, B, right, -flag);
    const Ca = rotate(A, B, right, flag);
    const Cb = rotate(B, A, right, -flag);

    // Ap/Bp cut AB into x, y, z: measure b from A and a from B along AB.
    const Bp = measureTo(A, B, dist(A, C));
    const Ap = measureTo(B, A, dist(B, C));
    const mx = dist(A, Ap);                 // x = c - a
    const my = dist(Ap, Bp);                // y = a + b - c
    const mz = dist(Bp, B);                 // z = c - b
    const Aq = measureTo(A, C, mx);
    const Bq = measureTo(B, C, mz);

    // ShowHint's five grey circles.
    const circles = [
      { center: A, r: mx, name: "CAs" },
      { center: B, r: mz, name: "CBs" },
      { center: A, r: mx + my, name: "CAb" },
      { center: B, r: mz + my, name: "CBb" },
      { center: C, r: my, name: "CC" },
    ];

    // Draw()'s eight measuring strips, in the applet's own order.
    const stripArgs = [
      [C, Bc, Bc, my], [C, Bc, A, my], [C, B, Ac, my], [C, Ac, B, my],
      [A, B, Ca, mx], [A, Ca, B, mx],
      [B, A, Cb, mz], [Cb, B, Ca, mz],
    ];
    const strips = stripArgs.map(([p, q, r, len]) => {
      const t = measureTo(p, q, len);
      return [t, { x: t.x + r.x - p.x, y: t.y + r.y - p.y }];
    });

    // The hint's three extra lines, from ExtendLine/AppendToMeasure.
    const t2 = measureTo(A, B, mz, true);
    const t3 = measureTo(A, B, mz + my, true);
    const u = measureTo(B, Cb, mx);
    const v = appendToMeasure(B, t3, u, mz);
    const w = appendToMeasure(B, t3, u, mz + my);
    const hintLines = [[t3, w], [t2, v], [u, w]];
    const hintExtended = [measureTo(A, B, my + mz, true), A];

    const squares = {
      hyp: [A, B, Cb, Ca],
      legA: [B, C, Ac, Ab],
      legB: [C, A, Ba, Bc],
    };
    const points = { A, B, C, Ab, Ac, Ba, Bc, Ca, Cb, Ap, Bp, Aq, Bq };
    const finiteGeometry = [...Object.values(points), ...strips.flat(),
      ...hintLines.flat(), ...hintExtended, ...circles.map((c) => c.center)]
      .every((p) => finite(p)) && Object.values(circles).every((c) => Number.isFinite(c.r));

    const a = dist(B, C);
    const b = dist(A, C);
    const c = dist(A, B);
    return {
      A, B, C, ...points, flag, mx, my, mz, a, b, c,
      circles, strips, hintLines, hintExtended, squares,
      triangle: [A, B, C],
      names: [A, B, C, Ap, Bp, Aq, Bq],
      finiteGeometry,
    };
  }

  /** Signed area of a polygon, for checking the three squares. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) sum += cross(points[i], points[(i + 1) % points.length]);
    return sum / 2;
  }

  /**
   * The page's claims, measured on one position.  `residuals` are all zero
   * exactly when the page's three equations and the Pythagorean theorem hold.
   */
  function facts(state) {
    const g = compute(state);
    if (!g || !g.finiteGeometry) return null;
    const a = g.a, b = g.b, c = g.c;
    const x = g.mx, y = g.my, z = g.mz;
    return {
      a, b, c, x, y, z,
      splitA: y + z, splitB: x + y, splitC: x + y + z,
      equation1: (y + z) ** 2 + (x + y) ** 2 - (x + y + z) ** 2,
      equation2: y * y - 2 * x * z,
      equation3: (x + y) ** 2 - x * (x + 2 * (y + z)),
      pythGap: c * c - (a * a + b * b),
      squareAreas: {
        hyp: Math.abs(signedArea(g.squares.hyp)),
        legA: Math.abs(signedArea(g.squares.legA)),
        legB: Math.abs(signedArea(g.squares.legB)),
      },
      squareSides: {
        hyp: g.squares.hyp.map((p, i) => dist(p, g.squares.hyp[(i + 1) % 4])),
        legA: g.squares.legA.map((p, i) => dist(p, g.squares.legA[(i + 1) % 4])),
        legB: g.squares.legB.map((p, i) => dist(p, g.squares.legB[(i + 1) % 4])),
      },
      /* determinant of the linear system a=y+z, b=x+y, c=x+y+z */
      uniquenessDeterminant: -1,
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, OPTION_NAMES, HANDLES,
    copy, finite, sub, add, cross, dist, clampPoint,
    findOrientation, rotate, measureTo, appendToMeasure,
    start, legalMoves, move, result, compute, signedArea, facts,
  };
})();

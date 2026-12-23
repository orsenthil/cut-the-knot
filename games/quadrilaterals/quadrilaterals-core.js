"use strict";

/*
 * Quadrilaterals — the classification engine behind Alexander Bogomolny's
 * Java applet (cut-the-knot.org/Curriculum/Geometry/Quadrilaterals.shtml).
 * The live page still embeds that applet, so the rules, the opening corners,
 * the three "Show" checkboxes and the exact labels here follow its bytecode.
 *
 * The applet computes four side vectors, four corner angles, the perpendicular
 * bisectors of the sides and the internal bisectors of the corners. It calls a
 * quadrilateral "cyclic" when the four perpendicular bisectors meet at one
 * point (within 0.5 board units) and "inscriptible" when the four angle
 * bisectors do. It then tests right angles (±0.01 rad), equal sides (±1 unit)
 * and parallel unit vectors (±0.005) and prints the most specific name first.
 * Circles, coloured sides and guide lines are drawn from the same tests.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, QuadrilateralsCore, so the page loads it with a plain <script>
 * and porting/check-quadrilaterals.mjs loads it in Node. Positions are plain
 * data (numbers, strings, arrays, objects) and can be handed to the tutor.
 */
const QuadrilateralsCore = (() => {
  // The applet's getParameterInfo calls 400x250 optimal; its init() places
  // the corners with integer division, so B and C are not nice round numbers.
  const WIDTH = 400;
  const HEIGHT = 250;
  const START = {
    A: { x: 80, y: 50 },
    B: { x: Math.floor(WIDTH / 6), y: Math.floor((5 * HEIGHT) / 6) },
    C: { x: Math.floor((5 * WIDTH) / 6), y: Math.floor((4 * HEIGHT) / 5) },
    D: { x: Math.floor((2 * WIDTH) / 3), y: Math.floor(HEIGHT / 4) },
  };

  // QuadrilateralsCanvas fields: EPS, EPS_LINE, EPS_ANGLE, EPS_VEC.
  const EPS = 0.5;
  const EPS_LINE = 1;
  const EPS_ANGLE = 0.01;
  const EPS_VEC = 0.005;
  // GeoSDoub.Intersect rejects a determinant smaller than one pixel.
  const PARALLEL_DET = 1;

  const NAMES = ["A", "B", "C", "D"];
  const SIDE_KEYS = ["AB", "BC", "CD", "DA"];
  const TOGGLES = ["diagonals", "angleBisectors", "perpBisectors"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** PointIsEligible: a corner must stay strictly inside the applet's canvas. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, 2 + 1e-6, WIDTH - 1e-6),
      y: clamp(p.y, 1e-6, HEIGHT - 2 - 1e-6),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d): one pixel determinant cut-off, NaN if parallel. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_DET) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** InsideTest.IsInside(p,a,b): dot(p-a,p-b) <= 0, the Thales disk on ab. */
  function insideDiagonal(p, a, b) {
    if (!finite(p)) return false;
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** GeoSDoub.ComputeAngle(a,b,c), the smaller angle at a, in radians. */
  function angle(a, b, c) {
    const ab2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const ac2 = (c.x - a.x) ** 2 + (c.y - a.y) ** 2;
    const bc2 = (b.x - c.x) ** 2 + (b.y - c.y) ** 2;
    const len = Math.sqrt(ab2) * Math.sqrt(ac2);
    if (!len) return NaN;
    return Math.acos((ab2 + ac2 - bc2) / (2 * len));
  }

  /** GeoSDoub.FindOrientation: the sign of cross(b-a,c-a), +1 when > 0. */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(point, about, radians, sign). */
  function rotate(p, about, theta, sign) {
    const cs = Math.cos(theta), sn = Math.sin(theta) * sign;
    const v = sub(p, about);
    return { x: about.x + cs * v.x - sn * v.y, y: about.y + sn * v.x + cs * v.y };
  }

  /** GeoSDoub.FindAngleBisector(a,b,c), as in the applet's Compute(). */
  function angleBisector(a, b, c) {
    const half = angle(a, b, c) / 2;
    if (!Number.isFinite(half)) return null;
    const turned = rotate(b, a, half, orientation(a, b, c));
    return { a, b: intersect(a, turned, b, c) };
  }

  /** PerpBisector(p,q) in the canvas: through their midpoint, rotated +90 deg. */
  function perpBisector(p, q) {
    const m = midpoint(p, q);
    const v = sub(q, m);
    return { a: m, b: { x: m.x - v.y, y: m.y + v.x } };
  }

  /** DoubLine endpoints; null when the line is unusable. */
  const lineOf = (l) => (l && finite(l.a) && finite(l.b) ? l : null);

  /** GeoSDoub.NearestPoint(p,a,b), for the incircle's radius. */
  function nearestPoint(p, a, b) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (!len2) return { x: a.x, y: a.y };
    return { x: a.x + (v.x * dot(sub(p, a), v)) / len2,
             y: a.y + (v.y * dot(sub(p, a), v)) / len2 };
  }

  /** UnitVector of a side, used by AreParallel. */
  function unit(p, q) {
    const len = dist(p, q);
    const v = sub(q, p);
    return { x: v.x / len, y: v.y / len };
  }

  function areParallel(s, t) {
    const u = unit(s.a, s.b), v = unit(t.a, t.b);
    if (!finite(u) || !finite(v)) return false;
    if (dist(u, v) < EPS_VEC) return true;
    return dist(u, { x: -v.x, y: -v.y }) < EPS_VEC;
  }

  function equalSides(s, t) {
    return Math.abs(dist(s.a, s.b) - dist(t.a, t.b)) < EPS_LINE;
  }

  function isRight(previous, vertex, following) {
    // AngleB.Radians() calls GeoSDoub.ComputeAngle(B, A, C): vertex first.
    const rad = angle(vertex, previous, following);
    return Number.isFinite(rad) && Math.abs(rad - Math.PI / 2) < EPS_ANGLE;
  }

  /** CheckCrosses: intersections of lines 0-1 and 2-3 must agree within EPS. */
  function checkCrosses(lines) {
    if (lines.some((l) => !l || !finite(l.a) || !finite(l.b))) return null;
    const p = intersect(lines[0].a, lines[0].b, lines[1].a, lines[1].b);
    const q = intersect(lines[2].a, lines[2].b, lines[3].a, lines[3].b);
    if (!finite(p) || !finite(q) || dist(p, q) >= EPS) return null;
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      radius: 0,
    };
  }

  /** DiagonalsPerp(): four right angles around AC ∩ BD, plus their markers. */
  function diagonalCross(pts) {
    const crossPoint = intersect(pts[0], pts[2], pts[1], pts[3]);
    const corners = [
      [pts[0], crossPoint, pts[1]],
      [pts[1], crossPoint, pts[2]],
      [pts[2], crossPoint, pts[3]],
      [pts[3], crossPoint, pts[0]],
    ];
    const right = corners.every(([a, b, c]) => isRight(a, b, c));
    return { point: crossPoint, right, corners };
  }

  /** The position a new picture starts from; options may override corners. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of NAMES) {
      s[name] = finite(o[name]) ? clampPoint(o[name]) : { ...START[name] };
    }
    s.show = {};
    for (const key of TOGGLES) {
      s.show[key] = !!(o.show && o.show[key]);
    }
    s.explored = false;
    s.moves = 0;
    return s;
  }

  function copy(s) {
    const next = start({ ...s, show: { ...s.show } });
    next.explored = !!s.explored;
    next.moves = s.moves;
    return next;
  }

  /** The moves a player can make: four corners, four sides, three toggles, reset. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name })),
      ...[0, 1, 2, 3].map((index) => ({ type: "side", index })),
      ...TOGGLES.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /** Apply a move to a fresh position, or return null when it is not legal. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = copy(state);
    next.moves++;
    next.explored = true;
    if (m.type === "reset") {
      const fresh = start({ show: { ...state.show } });
      fresh.explored = true;
      fresh.moves = state.moves + 1;
      return fresh;
    }
    if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name)) return null;
      next.show[m.name] = m.value === undefined ? !state.show[m.name] : !!m.value;
      return next;
    }
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      next[m.name] = clampPoint(m.point);
      return next;
    }
    if (m.type === "side") {
      const i = m.index;
      if (!Number.isInteger(i) || i < 0 || i > 3) return null;
      // MoveableLine.UpdateLocation moves both of its end points by the same
      // delta; unlike a corner drag, a side drag is not clipped to the canvas.
      const before = midpoint(state[NAMES[i]], state[NAMES[(i + 1) % 4]]);
      const delta = sub(m.point, before);
      next[NAMES[i]] = add(state[NAMES[i]], delta);
      next[NAMES[(i + 1) % 4]] = add(state[NAMES[(i + 1) % 4]], delta);
      return next;
    }
    return null;
  }

  /** An illustration has no winner: the picture counts as explored once changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * The whole construction at one position, in board units. `labels` is the
   * applet's own list after "Quadrilateral is"; the rest describes the objects
   * the UI draws. Nothing here touches the DOM.
   */
  function compute(state) {
    const pts = NAMES.map((name) => state[name]);
    const sides = [0, 1, 2, 3].map((i) => ({ a: pts[i], b: pts[(i + 1) % 4] }));
    const angles = [0, 1, 2, 3].map((i) => [pts[(i + 3) % 4], pts[i], pts[(i + 1) % 4]]);
    const perps = [0, 1, 2, 3].map((i) => perpBisector(pts[i], pts[(i + 1) % 4]));
    const bisectors = [0, 1, 2, 3].map((i) =>
      angleBisector(pts[i], pts[(i + 1) % 4], pts[(i + 3) % 4]));

    let incenter = checkCrosses(bisectors);
    let circumcenter = checkCrosses(perps);
    let inscriptible = !!incenter;
    let cyclic = !!circumcenter;

    const right = angles.every((a) => isRight(a[0], a[1], a[2]));
    const equal = equalSides(sides[0], sides[1]) && equalSides(sides[1], sides[2]) &&
      equalSides(sides[2], sides[3]);
    const p02 = areParallel(sides[0], sides[2]);
    const p13 = areParallel(sides[1], sides[3]);

    let square = false, rectangle = false, rhombus = false;
    if (right) { if (equal) square = true; else rectangle = true; }
    if (equal) { if (right) square = true; else rhombus = true; }

    // The applet's isosceles-trapezoid test also asks for a circumcenter.
    let isoTrap = cyclic && ((p02 && equalSides(sides[1], sides[3]) && p13) ||
      (p13 && equalSides(sides[0], sides[2]) && !p02));
    let trapezoid = p02 || p13;
    let parallelogram = p02 && p13;

    const labels = ["Quadrilateral is"];
    const markedSides = { blue: [], magenta: [], all: [] };
    const markedAngles = [];
    const guides = { diagonals: [], angleBisectors: [], perpBisectors: [], parallelSides: [] };
    const circles = [];
    let kiteSides = false;

    function addLines(a, b) {
      guides.parallelSides.push({ a, b });
    }
    function markAllSides() { markedSides.all = [0, 1, 2, 3]; }
    function markAllAngles() { markedAngles.push(0, 1, 2, 3); }
    function addCircumcircle() {
      if (!circumcenter) {
        const u = intersect(perps[0].a, perps[0].b, perps[1].a, perps[1].b);
        const v = intersect(perps[2].a, perps[2].b, perps[3].a, perps[3].b);
        circumcenter = finite(u) && finite(v) ? midpoint(u, v) : null;
      }
      if (circumcenter) {
        const radius = pts.reduce((sum, p) => sum + dist(circumcenter, p), 0) / 4;
        circles.push({ kind: "circum", center: circumcenter, radius });
      }
    }
    function addIncircle() {
      if (!incenter) {
        const center = midpoint(midpoint(pts[0], pts[2]), midpoint(pts[1], pts[3]));
        incenter = center;
      }
      const radius = sides.reduce((sum, s) =>
        sum + dist(incenter, nearestPoint(incenter, s.a, s.b)), 0) / 4;
      circles.push({ kind: "in", center: incenter, radius });
    }
    function prepareTrapezoid(i, j, k, l) {
      addLines(pts[i], pts[j]);
      addLines(pts[k], pts[l]);
    }

    if (square) {
      labels.push("square");
      markAllSides(); markAllAngles();
      addIncircle(); addCircumcircle();
      inscriptible = false; cyclic = false;
      rectangle = false; parallelogram = false; rhombus = false;
      trapezoid = false; isoTrap = false;
    }
    if (rectangle) {
      labels.push("rectangle");
      markAllAngles();
      addCircumcircle();
      cyclic = false; parallelogram = false; rhombus = false;
      trapezoid = false; isoTrap = false;
    }
    if (rhombus) {
      const crossPoint = intersect(pts[0], pts[2], pts[1], pts[3]);
      if (insideDiagonal(crossPoint, pts[0], pts[2]) &&
          insideDiagonal(crossPoint, pts[1], pts[3])) {
        labels.push("rhombus");
        markAllSides();
        addIncircle();
        inscriptible = false; cyclic = false;
      } else {
        rhombus = false;
      }
      parallelogram = false; trapezoid = false; isoTrap = false;
    }
    if (parallelogram) {
      labels.push("parallelogram");
      inscriptible = false; cyclic = false;
      trapezoid = false; isoTrap = false;
      prepareTrapezoid(0, 2, 1, 3);
    }
    if (isoTrap) {
      trapezoid = false; cyclic = false;
      labels.push("isosceles trapezoid");
      addCircumcircle();
      if (p02) { markedSides.blue.push(1, 3); prepareTrapezoid(1, 3, 0, 2); }
      else if (p13) { markedSides.blue.push(0, 2); prepareTrapezoid(0, 2, 1, 3); }
    }
    if (trapezoid) {
      if (p02) prepareTrapezoid(0, 2, 1, 3);
      else if (p13) prepareTrapezoid(1, 3, 0, 2);
      labels.push("trapezoid");
      inscriptible = false; cyclic = false;
    }

    if (cyclic && inscriptible) {
      labels.push("bycentric"); // the applet's own spelling of bicentric
      addCircumcircle(); addIncircle();
    } else if (cyclic) {
      labels.push("cyclic");
      addCircumcircle();
    } else if (inscriptible) {
      if (equalSides(sides[0], sides[1]) && equalSides(sides[2], sides[3])) {
        markedSides.blue.push(0, 1); markedSides.magenta.push(2, 3);
        kiteSides = true;
      } else if (equalSides(sides[1], sides[2]) && equalSides(sides[0], sides[3])) {
        markedSides.blue.push(1, 2); markedSides.magenta.push(3, 0);
        kiteSides = true;
      } else {
        labels.push("inscriptible");
      }
      addIncircle();
    }

    const diag = intersect(pts[0], pts[2], pts[1], pts[3]);
    const crossOnAC = insideDiagonal(diag, pts[0], pts[2]);
    const crossOnBD = insideDiagonal(diag, pts[1], pts[3]);
    const noClass = !kiteSides && !trapezoid && !isoTrap && !rectangle &&
      !parallelogram && !square && !rhombus;

    if (labels.length === 1 && kiteSides) {
      if (crossOnAC && crossOnBD) labels.push("kite");
      else if (crossOnAC !== crossOnBD) labels.push("dart");
      else labels.push("butterfly");
    } else if (noClass) {
      if (crossOnAC && crossOnBD) labels.push("convex");
      else if (crossOnAC !== crossOnBD) labels.push("concave");
      else labels.push("not simple");
    }

    const dc = diagonalCross(pts);
    if (noClass && dc.right) labels.push("orthodiagonal");

    guides.diagonals.push({ a: pts[0], b: pts[2] }, { a: pts[1], b: pts[3] });
    for (const l of bisectors) if (lineOf(l)) guides.angleBisectors.push(l);
    for (const l of perps) if (lineOf(l)) guides.perpBisectors.push(l);

    return {
      labels,
      name: labels.slice(1).join(", ") || "a quadrilateral",
      points: { incenter, circumcenter, diagonal: diag },
      diagonalsRight: dc.right,
      rightCorners: dc.right ? dc.corners : [],
      crossOnAC, crossOnBD,
      sides, angles, markedSides, markedAngles, guides, circles,
      flags: {
        square, rectangle, rhombus, parallelogram, isoTrap, trapezoid,
        cyclic, inscriptible, kiteSides, crossOnAC, crossOnBD,
        allRight: right, allSidesEqual: equal, parallel02: p02, parallel13: p13,
      },
    };
  }

  /** The headline the status line shows for a position. */
  function describe(state) {
    return compute(state).name;
  }

  return {
    WIDTH, HEIGHT, NAMES, SIDE_KEYS, TOGGLES, START,
    EPS, EPS_LINE, EPS_ANGLE, EPS_VEC, PARALLEL_DET,
    start, copy, legalMoves, move, result, compute, describe,
    clampPoint, intersect, insideDiagonal, angle, orientation, rotate,
    angleBisector, perpBisector, nearestPoint, unit, areParallel, equalSides,
    isRight, checkCrosses, diagonalCross, midpoint, dist, dot, cross, sub, add,
    finite,
  };
})();

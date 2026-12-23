"use strict";

/*
 * Pairs of Homologous Lines, from Alexander Bogomolny's applet
 * PairsOfHomologousLines (cut-the-knot.org/Curriculum/Geometry/PairsOfHomologousLines.shtml).
 *
 * Three directly similar triangles are made from one triangle A1A2A3 by two
 * spiral similarities: S0 sends A to B, S1 sends B to C. The crossing points
 * of corresponding side lines give two triangles D0 and D1. The key idea of
 * the port is the applet's own construction: a centre of spiral similarity
 * mapping P->P' and Q->Q' is the second crossing of the two circles through
 * (P,P',X) and (Q,Q',X), where X is the crossing of PP' and QQ'. Applying
 * that three times locates the direct similarity from D0 to D1 on the circle
 * through the three centres of similitude.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global so the page loads it with a plain <script>
 * and the logic test loads it in Node. A position is plain data.
 */
const PairsOfHomologousLinesCore = (() => {
  const RAD = Math.PI / 180;
  const DIAL_RADIUS = 26;      // the applet's dial radius (L5 in Reset)
  const ANGLE_MIN = -180;      // slider range; the applet's dial is a free point
  const ANGLE_MAX = 180;
  const SCALE_MIN = 0.25;      // the applet's GetC = dist(P, centre) / radius
  const SCALE_MAX = 3;

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const average3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });

  /* GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint): the two
     determinant lines, with the applet's absolute tolerance of 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - b1 * a2;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /* GeoSDoub.FindCircumcenter: meet the two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const p = midpoint(a, b), q = midpoint(b, c);
    const u = { x: p.x + (b.y - a.y), y: p.y + (a.x - b.x) };
    const v = { x: q.x + (c.y - b.y), y: q.y + (b.x - c.x) };
    return intersect(p, u, q, v);
  }

  /** GeoSDoub.Intersect(DoubCircle,DoubCircle), including X/Y branch order. */
  function circleCrossings(c1, c2) {
    if (Math.abs(c1.c.x - c2.c.x) > 1) {
      const slope = -(c1.c.y - c2.c.y) / (c1.c.x - c2.c.x);
      const intercept =
        ((c1.c.x * c1.c.x - c2.c.x * c2.c.x) +
          (c1.c.y * c1.c.y - c2.c.y * c2.c.y) -
          (c1.r * c1.r - c2.r * c2.r)) / 2 / (c1.c.x - c2.c.x);
      const b = intercept - c1.c.x;
      const t = slope * b - c1.c.y;
      const rest = b * b + c1.c.y * c1.c.y - c1.r * c1.r;
      const disc = t * t - (1 + slope * slope) * rest;
      if (disc < 0 || !Number.isFinite(disc)) return null;
      const root = Math.sqrt(disc);
      const y1 = (-t + root) / (1 + slope * slope);
      const y2 = (-t - root) / (1 + slope * slope);
      return [{ x: slope * y1 + intercept, y: y1 }, { x: slope * y2 + intercept, y: y2 }];
    }
    if (Math.abs(c1.c.y - c2.c.y) > 1) {
      const slope = -(c1.c.x - c2.c.x) / (c1.c.y - c2.c.y);
      const intercept =
        ((c1.c.y * c1.c.y - c2.c.y * c2.c.y) +
          (c1.c.x * c1.c.x - c2.c.x * c2.c.x) -
          (c1.r * c1.r - c2.r * c2.r)) / 2 / (c1.c.y - c2.c.y);
      const b = intercept - c1.c.y;
      const t = slope * b - c1.c.x;
      const rest = b * b + c1.c.x * c1.c.x - c1.r * c1.r;
      const disc = t * t - (1 + slope * slope) * rest;
      if (disc < 0 || !Number.isFinite(disc)) return null;
      const root = Math.sqrt(disc);
      const x1 = (-t + root) / (1 + slope * slope);
      const x2 = (-t - root) / (1 + slope * slope);
      return [{ x: x1, y: slope * x1 + intercept }, { x: x2, y: slope * x2 + intercept }];
    }
    // GeoSDoub returns two copies of the first centre for coincident centres.
    return [copy(c1.c), copy(c1.c)];
  }

  /** The applet's GetCircle: average of the three measured radii. */
  function getCircle(a, b, c) {
    const cc = circumcenter(a, b, c);
    return { c: cc, r: (dist(cc, a) + dist(cc, b) + dist(cc, c)) / 3 };
  }

  /** Other(): the intersection that is not within 1 unit of the reference. */
  function other(points, ref) {
    if (!points) return null;
    if (dist(points[0], ref) < 1) return points[1];
    return points[0];
  }

  /** Compute()'s GetSpiSim: centre of the spiral similarity P->P', Q->Q'. */
  function getSpiSim(p, pPrime, q, qPrime, x) {
    if (!finite(x)) return null;
    const pts = circleCrossings(getCircle(p, pPrime, x), getCircle(q, qPrime, x));
    const ans = other(pts, x);
    return finite(ans) ? ans : null;
  }

  /** GeoSDoub.Rotate(p, centre, angle, 1) followed by Dial.GetC stretch. */
  function transform(points, dial, centre) {
    const a = dial.angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = dial.scale;
    return points.map((p) => {
      const dx = p.x - centre.x, dy = p.y - centre.y;
      const rx = centre.x + cs * dx - sn * dy;
      const ry = centre.y + sn * dx + cs * dy;
      return { x: centre.x + k * (rx - centre.x), y: centre.y + k * (ry - centre.y) };
    });
  }

  /** A spiral similarity's centre followed by its direct similarity to a point. */
  function applySpiral(centre, angleDeg, scale, p) {
    const a = angleDeg * RAD, cs = Math.cos(a), sn = Math.sin(a);
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return {
      x: centre.x + scale * (cs * dx - sn * dy),
      y: centre.y + scale * (sn * dx + cs * dy),
    };
  }

  /** The starting figure: the applet's 30-degree dials, coefficient 1 each.
      Its random centre positions are fixed here so the picture is repeatable. */
  function start() {
    return {
      A: [{ x: 260, y: 120 }, { x: 350, y: 180 }, { x: 240, y: 260 }],
      centres: [{ x: 220, y: 220 }, { x: 300, y: 220 }],
      dials: [{ angle: 30, scale: 1 }, { angle: 30, scale: 1 }],
    };
  }

  function movePoint(state, name, p) {
    const next = {
      A: state.A.map(copy),
      centres: state.centres.map(copy),
      dials: state.dials.map((d) => ({ ...d })),
    };
    if (name === "centroid") {
      const c = centroid(state.A);
      const shift = sub(p, c);
      next.A = state.A.map((q) => add(q, shift));
    } else if (/^A[012]$/.test(name)) {
      next.A[Number(name[1])] = copy(p);
    } else if (name === "S0" || name === "S1") {
      next.centres[name === "S0" ? 0 : 1] = copy(p);
    } else {
      return state;
    }
    return next;
  }

  function centroid(points) {
    return { x: (points[0].x + points[1].x + points[2].x) / 3,
             y: (points[0].y + points[1].y + points[2].y) / 3 };
  }

  /** Slider changes; the applet's dial had no stops, these keep figures sane. */
  function setDial(state, index, angle, scale) {
    if (index !== 0 && index !== 1) return state;
    const next = {
      A: state.A.map(copy),
      centres: state.centres.map(copy),
      dials: state.dials.map((d) => ({ ...d })),
    };
    let a = Number.isFinite(angle) ? angle : next.dials[index].angle;
    while (a > ANGLE_MAX) a -= 360;
    while (a < ANGLE_MIN) a += 360;
    next.dials[index].angle = a;
    next.dials[index].scale = Number.isFinite(scale)
      ? clamp(scale, SCALE_MIN, SCALE_MAX)
      : next.dials[index].scale;
    return next;
  }

  /** Where the draggable dial control P sits for an angle and coefficient. */
  function controlPoint(state, index) {
    const c = state.centres[index], d = state.dials[index], a = d.angle * RAD;
    return { x: c.x + DIAL_RADIUS * d.scale * Math.cos(a),
             y: c.y + DIAL_RADIUS * d.scale * Math.sin(a) };
  }

  /** Dragging P sets the angle from the east ray and GetC = dist(P,K)/r. */
  function setDialFromControl(state, index, p) {
    const c = state.centres[index];
    const dx = p.x - c.x, dy = p.y - c.y;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return state;
    return setDial(state, index, Math.atan2(dy, dx) / RAD, Math.hypot(dx, dy) / DIAL_RADIUS);
  }

  /** Compute() in full: shapes, D triangles, spiral centres, circles, sightings. */
  function geometry(state) {
    const A = state.A;
    const shapes = [A.map(copy)];
    shapes.push(transform(shapes[0], state.dials[0], state.centres[0]));
    shapes.push(transform(shapes[1], state.dials[1], state.centres[1]));

    // Side[s][t]: line from vertex 0 to vertex 1 (t=0) or vertex 2 (t=1).
    const sides = shapes.map((sh) => [
      [copy(sh[0]), copy(sh[1])],
      [copy(sh[0]), copy(sh[2])],
    ]);
    const D = [[], []];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      for (let t = 0; t < 2; t++) D[t][i] = intersect(sides[j][t][0], sides[j][t][1], sides[k][t][0], sides[k][t][1]);
    }
    if (!D[0].every(finite) || !D[1].every(finite)) return { valid: false, shapes, D };

    // The two centres of similitude of A and C, using the two side crossings.
    const spiral = [
      getSpiSim(shapes[2][0], shapes[0][0], shapes[2][1], shapes[0][1], D[0][1]),
      getSpiSim(shapes[2][0], shapes[0][0], shapes[2][2], shapes[0][2], D[1][1]),
    ];
    if (!spiral[0] || !spiral[1]) return { valid: false, shapes, D, spiral };

    // The applet writes the first centre into both slots (harmless: they are
    // two computations of the same direct-similarity centre) and then averages.
    const O = [copy(state.centres[1]), midpoint(spiral[0], spiral[0]), copy(state.centres[0])];

    const triples = [
      [0, 1], [1, 2], [2, 0],
    ];
    const centres = [];
    for (const [i, j] of triples) {
      const x = intersect(D[0][i], D[0][j], D[1][i], D[1][j]);
      centres.push(getSpiSim(D[0][i], D[1][i], D[0][j], D[1][j], x));
    }
    if (!centres.every((p) => p && finite(p))) return { valid: false, shapes, D, spiral, O, centres };
    const Main = average3(centres[0], centres[1], centres[2]);
    const littleCircles = [0, 1, 2].map((i) => getCircle(D[0][i], D[1][i], Main));
    const circle = getCircle(O[0], O[1], O[2]);

    const perspective = [[], []];
    for (let i = 0; i < 3; i++) {
      for (let t = 0; t < 2; t++) {
        const target = D[t][i];
        perspective[t][i] = dist(O[i], target) > 1 ? [copy(O[i]), copy(target)] : null;
      }
    }
    const meet = (t) => {
      const p = perspective[t];
      if (!p[0] || !p[1] || !p[2]) return null;
      return average3(
        intersect(p[0][0], p[0][1], p[1][0], p[1][1]),
        intersect(p[1][0], p[1][1], p[2][0], p[2][1]),
        intersect(p[2][0], p[2][1], p[0][0], p[0][1]),
      );
    };
    const V = meet(0), W = meet(1);
    const ok = finite(Main) && finite(O[0]) && finite(O[1]) && finite(O[2]) &&
      finite(V) && finite(W) && finite(circle.c) && Number.isFinite(circle.r) &&
      littleCircles.every((c) => finite(c.c) && Number.isFinite(c.r));
    if (!ok) return { valid: false, shapes, D, spiral, O, centres, Main, circle, littleCircles, V, W };
    return {
      valid: true, shapes, D, spiral, O, Main, circle, littleCircles, V, W, perspective,
      sideLines: sides,
    };
  }

  /** The sentence under the picture. There is no win or loss in an illustration. */
  function describe(state, geom) {
    const d0 = state.dials[0], d1 = state.dials[1];
    const turn = (a) => (Math.round(a * 10) / 10).toString().replace("-", "\u2212");
    const head = `B: turn ${turn(d0.angle)}\u00b0, scale ${turn(d0.scale)}; C: turn ${turn(d1.angle)}\u00b0, scale ${turn(d1.scale)}.`;
    if (!geom.valid) return head + " Move a point away from a straight line to bring back the construction.";
    const on = (p) => Math.abs(dist(p, geom.circle.c) - geom.circle.r) < Math.max(0.02, geom.circle.r * 1e-4);
    return head + ` The spiral centre ${on(geom.Main) ? "lies on" : "is off"} the circle of similitude; ` +
      `the sighting points ${on(geom.V) && on(geom.W) ? "lie on" : "are off"} it too.`;
  }

  return {
    start, geometry, describe, movePoint, centroid, setDial, setDialFromControl,
    controlPoint, transform, applySpiral, getSpiSim, getCircle, circleCrossings,
    intersect, DIAL_RADIUS, ANGLE_MIN, ANGLE_MAX, SCALE_MIN, SCALE_MAX,
  };
})();

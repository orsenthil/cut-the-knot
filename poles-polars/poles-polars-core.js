"use strict";

/*
 * Poles and Polars, from Alexander Bogomolny's Java applet PolesPolars
 * (https://www.cut-the-knot.org/Curriculum/Geometry/PolesPolars.shtml; the live
 * page still embeds the applet twice, once with ShowNames=0 and once with
 * ShowNames=1). Four points A, B, C, D slide around a circle. The tangents at
 * them meet successively at A', B', C', D'. The applet draws the two
 * quadrilaterals, their diagonals, the polar axis and a circle through four
 * orthocentres; a drag changes the whole picture at once.
 *
 * The key idea transcribed here is DrawConfiguration: every line is an
 * intersection computed by GeoSDoub.Intersect, which calls any pair of lines
 * with |determinant| < 1 "parallel" and returns NaN. Four tangent crossings
 * have to be finite before anything is drawn. GetTangent, NearestPoint,
 * GetOrthocenter and GetCircumcircle are copied method by method, including
 * the applet's 0.1 "point already on the foot" short-cut.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage, one global. A position is plain data (numbers, strings, arrays and
 * plain objects), so the page and the tutor can share it. Functions never
 * change the position they are given.
 */
const PolesPolarsCore = (() => {
  // The Java canvas is 500 by 450 on the page; getParameterInfo suggests 400
  // by 250. The drawing here is larger than that suggestion for legibility;
  // the applet's radius rule min(width, height)/5 and its starting angles are
  // kept exactly.
  const WIDTH = 480;
  const HEIGHT = 360;
  const CENTRE = { x: WIDTH / 2, y: HEIGHT / 2 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 5;
  const START_ANGLES = {
    A: 0,
    B: Math.PI / 2,
    C: 4.1887902047863905, // 240 degrees
    D: 5.235987755982989,  // 300 degrees
  };
  const HANDLES = ["O", "R", "A", "B", "C", "D"];
  const VERTEX_NAMES = ["A", "B", "C", "D"];
  // AP, BP, CP, DP are the applet's names; on the page they are A', B', C', D'.
  const PRIMED = { AP: "A′", BP: "B′", CP: "C′", DP: "D′" };
  const LABELS = ["O", "A", "B", "C", "D", "A′", "B′", "C′", "D′", "L", "N", "K", "M", "P"];
  const OPTIONS = ["showNames", "showInscribed", "extendLines", "magicAxis"];
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect's |det| < 1 cut-off
  const FOOT_EPS = 0.1;        // GeoSDoub.NearestPoint's SqDist < 0.1 cut-off
  const EDGE = 1e-6;

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** PointIsEligible: the Java applet refuses the first and last two pixels. */
  function eligible(p) {
    return finite(p) && p.x > 2 && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - 2;
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(2 + EDGE, p.x)),
      y: Math.min(HEIGHT - 2 - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the pixel-scale cut-off, for the tests. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.NearestPoint(p,a,b): foot of the perpendicular, with a quirk. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (dot(sub(a, p), sub(a, p)) < FOOT_EPS) return p;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.FindCircumcenter, then the average of the three radii. */
  function circumcircle(a, b, c) {
    const p = mid(a, b), q = mid(b, c);
    const u = { x: p.x + (b.y - a.y), y: p.y - (b.x - a.x) };
    const v = { x: q.x + (c.y - b.y), y: q.y - (c.x - b.x) };
    const centre = intersect(p, u, q, v);
    const radius = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    return { centre, radius };
  }

  /** PolesPolarsCanvas.GetTangent(p): p plus a quarter turn of the radius. */
  function tangentAt(state, p) {
    return {
      a: p,
      b: {
        x: p.x - (p.y - state.center.y),
        y: p.y + (p.x - state.center.x),
      },
    };
  }

  /** Unit normal form of a line, for the polar identities in the logic test. */
  function lineCoefficients(a, b) {
    const aa = a.y - b.y, bb = b.x - a.x, cc = a.x * b.y - b.x * a.y;
    const n = Math.hypot(aa, bb);
    if (!Number.isFinite(n) || n === 0) return null;
    return [aa / n, bb / n, cc / n];
  }

  /** Polar of p in the circle (centre, radius): (p-O).(x-O) = r^2. */
  function polarLine(p, centre, radius) {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const n = Math.hypot(dx, dy);
    if (!n) return null;
    const c = -(dx * centre.x + dy * centre.y + radius * radius);
    return [dx / n, dy / n, c / n];
  }

  /** Signed distance from p to a normalised line [a,b,c]. */
  function lineResidual(line, p) {
    return line ? line[0] * p.x + line[1] * p.y + line[2] : NaN;
  }

  /** Cross ratio (u,v;x,y) along a line, used by the page's harmonic claims. */
  function crossRatio(u, v, x, y, direction) {
    const d = direction || sub(v, u);
    const t = (p) => dot(sub(p, u), d) / dot(d, d);
    return ((t(x) - t(v)) / (t(x) - t(u))) / ((t(y) - t(v)) / (t(y) - t(u)));
  }

  /* ------------------------------------------------------------- positions */

  /** The centre, radius handle and four circle points of a position. */
  function positions(state) {
    const points = { O: copy(state.center) };
    points.R = { x: state.center.x - state.radius, y: state.center.y };
    for (const name of VERTEX_NAMES) {
      const t = state.angles[name];
      points[name] = {
        x: state.center.x + state.radius * Math.cos(t),
        y: state.center.y + state.radius * Math.sin(t),
      };
    }
    return points;
  }

  /** The starting picture: all four checkboxes on, as in the page's second
   *  applet (the Java constructor gives all four the ShowNames parameter). */
  function start(options) {
    const o = options || {};
    const s = {
      center: o.center ? copy(o.center) : copy(CENTRE),
      radius: Number.isFinite(o.radius) && o.radius > 0 ? o.radius : RADIUS,
      angles: {},
      options: {},
      moves: 0,
      explored: false,
    };
    for (const name of VERTEX_NAMES) {
      s.angles[name] = Number.isFinite(o.angles && o.angles[name])
        ? o.angles[name] : START_ANGLES[name];
    }
    // The Java constructor copies the ShowNames parameter into all four
    // checkboxes. The page has one applet with 0 and one with 1; the teaching
    // copy has 1, which is the default here. Passing showNames:false gives the
    // other applet's four unticked boxes.
    for (const key of OPTIONS) {
      s.options[key] = o.options && o.options[key] !== undefined
        ? !!o.options[key] : o.showNames !== false;
    }
    return s;
  }

  /** A state built from four arbitrary plain points (used by the logic test). */
  function fromPoints(points, options) {
    const o = options || {};
    const centre = o.center || CENTRE;
    const angles = {};
    for (const name of VERTEX_NAMES) {
      angles[name] = Math.atan2(points[name].y - centre.y, points[name].x - centre.x);
    }
    const s = start({ center: centre, radius: o.radius, angles, options: o.options });
    // A point set that is not exactly on the circle is still useable: the
    // construction takes the four points as given. Keep them for the tests.
    s.pointsOverride = o.usePoints ? Object.fromEntries(VERTEX_NAMES.map((n) => [n, copy(points[n])])) : null;
    return s;
  }

  /** The four circle points, honouring a plain-point override if present. */
  function vertices(state) {
    if (state.pointsOverride) {
      return Object.fromEntries(VERTEX_NAMES.map((n) => [n, copy(state.pointsOverride[n])]));
    }
    const p = positions(state);
    return Object.fromEntries(VERTEX_NAMES.map((n) => [n, p[n]]));
  }

  /* ---------------------------------------------------------- construction */

  /**
   * PolesPolarsCanvas.DrawConfiguration in data form. When one of the four
   * tangent crossings is NaN or infinite the Java code jumps over the whole
   * block, so this returns valid:false and no constructed points.
   */
  function compute(state) {
    const p = vertices(state);
    const tangents = Object.fromEntries(VERTEX_NAMES.map((n) => [n, tangentAt(state, p[n])]));
    const tA = tangents.A, tB = tangents.B, tC = tangents.C, tD = tangents.D;
    const AP = intersect(tA.a, tA.b, tB.a, tB.b); // tangents at A and B
    const BP = intersect(tB.a, tB.b, tC.a, tC.b); // at B and C
    const CP = intersect(tC.a, tC.b, tD.a, tD.b); // at C and D
    const DP = intersect(tD.a, tD.b, tA.a, tA.b); // at D and A
    const primed = { AP, BP, CP, DP };
    const out = { valid: false, points: p, tangents, primed };
    if (![AP, BP, CP, DP].every(finite)) return out;

    // The four sides of the outer quadrilateral are the tangents at B, C, D, A.
    const sides = { B: tB, C: tC, D: tD, A: tA };
    // N is the pole of BD, L the pole of AC, as in the page's last table.
    const N = intersect(tB.a, tB.b, tD.a, tD.b);
    const L = intersect(tC.a, tC.b, tA.a, tA.b);
    const K = intersect(p.A, p.D, p.B, p.C);
    const M = intersect(p.A, p.B, p.C, p.D);
    const P = intersect(p.A, p.C, p.B, p.D);

    // The applet's extra picture: orthocentres of KMA, KMB, KMC, KMD and the
    // circle through the first three of them.
    const orthocentres = {};
    for (const name of VERTEX_NAMES) {
      const footQ = nearestPoint(p[name], K, M);
      const footK = nearestPoint(M, K, p[name]);
      orthocentres[name] = intersect(p[name], footQ, M, footK);
    }
    const orthocentreCircle = circumcircle(
      orthocentres.A, orthocentres.B, orthocentres.C);

    return {
      valid: true, points: p, tangents, primed, sides, L, N, K, M, P,
      orthocentres, orthocentreCircle,
      // The diagonals of the outer quadrilateral, which the applet draws red.
      primedDiagonals: { AC: { a: AP, b: CP }, BD: { a: BP, b: DP } },
      // The diagonals of the inner quadrilateral, drawn blue.
      diagonals: { AC: { a: p.A, b: p.C }, BD: { a: p.B, b: p.D } },
    };
  }

  /** ShowName's visibility quirks, straight from the applet's conditions. */
  function visibleLabels(state) {
    const o = state.options;
    const shown = new Set(["O", "A", "B", "C", "D", "A′", "B′", "C′", "D′", "P"]);
    if (o.extendLines) { shown.add("L"); shown.add("N"); }
    if (o.showInscribed || o.magicAxis) { shown.add("K"); shown.add("M"); }
    return shown;
  }

  /* ------------------------------------------------------------------ moves */

  const moved = (state, patch) => ({
    ...state, ...patch, moves: (state.moves || 0) + 1, explored: true,
  });

  /**
   * Drag one handle. Moving O translates the circle; dragging R changes the
   * radius and UpdateBPoints snaps A..D radially onto the new circle; dragging
   * a vertex only changes its angle. The four tangent crossings are not
   * draggable.
   */
  function movePoint(state, name, p) {
    if (!HANDLES.includes(name) || !eligible(p)) return null;
    if (name === "O") return moved(state, { center: copy(p) });
    if (name === "R") {
      const radius = dist(p, state.center);
      if (!Number.isFinite(radius) || radius < EDGE) return null;
      return moved(state, { radius, pointsOverride: null });
    }
    const dx = p.x - state.center.x, dy = p.y - state.center.y;
    if (Math.hypot(dx, dy) < EDGE) return null;
    return moved(state, {
      angles: { ...state.angles, [name]: Math.atan2(dy, dx) },
      pointsOverride: null,
    });
  }

  /** The old checkboxes, all independent, exactly as itemStateChanged does. */
  function setOption(state, key, value) {
    if (!OPTIONS.includes(key)) return null;
    return moved(state, { options: { ...state.options, [key]: !!value } });
  }

  /** A modern convenience: put the picture back, keeping the checkboxes. */
  function reset(state) {
    const fresh = start({ options: state.options });
    return moved(state, {
      center: fresh.center, radius: fresh.radius, angles: fresh.angles,
      pointsOverride: null,
    });
  }

  /** An illustration has no win or loss; the first change explores it. */
  function result(state) {
    return state.explored || state.moves > 0 ? "done" : null;
  }

  /** What the status line says, in words a player can follow. */
  function describe(state, figure) {
    const g = figure || compute(state);
    if (!g.valid) {
      return "Two tangents are parallel here, so the outer quadrilateral cannot be drawn. " +
        "Drag a point away to bring it back.";
    }
    const shown = visibleLabels(state);
    const names = shown.has("L") ? " L and N mark the two farther crossings." : "";
    const axis = state.options.magicAxis ? " The dashed line is their polar axis." : "";
    return "The tangents at A, B, C and D meet at A′, B′," +
      " C′ and D′." + names + axis +
      " The red diagonals A′C′ and B′D′ meet at P, the same point as the blue diagonals AC and BD.";
  }

  return {
    WIDTH, HEIGHT, CENTRE, RADIUS, START_ANGLES, HANDLES, VERTEX_NAMES,
    LABELS, OPTIONS, PRIMED, PARALLEL_EPS, FOOT_EPS,
    add, sub, mul, dot, cross, dist, mid, copy, finite,
    eligible, clampPoint, intersect, intersectExact, nearestPoint, circumcircle,
    tangentAt, lineCoefficients, polarLine, lineResidual, crossRatio,
    positions, start, fromPoints, vertices, compute, visibleLabels,
    movePoint, setOption, reset, result, describe,
  };
})();

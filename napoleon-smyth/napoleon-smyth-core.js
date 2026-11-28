"use strict";

/*
 * Napoleon Smyth — Alexander Bogomolny's applet NapoleonSmyth, whose page
 * "Napoleon's Theorem via Two Rotations" still embeds the Java applet.
 *
 * The page's claim: if equilateral triangles are erected on the three sides
 * of any triangle (all outwardly or all inwardly), their centres A', B', C'
 * form an equilateral triangle. Its proof turns two sides of that middle
 * triangle by 30 degrees in opposite directions: B'C' about A into SR, and
 * A'C' about B into PQ. With kappa = sqrt(3)/3 the page states
 *   AS/AC = AB'/AC = AR/AC'' = AC'/AB = BP/BC = BA'/BC = BQ/BC'' = BC'/AB = kappa,
 * so triangles ACC'' ~ ASR and BCC'' ~ BPQ, PQ || CC'' || RS, and
 *   RS = kappa * CC'' = PQ.
 * Since rotation preserves length, B'C' = RS and A'C' = PQ, so B'C' = A'C'
 * and, by the same argument at the other corners, the centre triangle is
 * equilateral.
 *
 * Every point below comes from the applet's own Compute() bytecode:
 *   Napoleons[i] = GeoSDoub.Rotate(V[i], V[(i+1)%3], 60deg, +1)
 *   Centers[i]   = Midpoint(V[i], V[(i+1)%3], Napoleons[i])   (the centroid)
 *   Segments[0]  = Rotate(V[1], Centers[1], angle, -1), Rotate(V[1], Centers[0], angle, -1)
 *   Segments[1]  = Rotate(V[0], Centers[0], angle, +1), Rotate(V[0], Centers[2], angle, +1)
 * The scrollbar is Scrollbar(HORIZONTAL, 0, 5, 0, 35), whose reachable values
 * are 0..30 because Java caps value at maximum - visibleAmount; Angle is
 * value * pi / 180. Rotated segments are drawn when Angle > 0, and the labels
 * P, Q, R, S and the dashed CC'' line only when Angle > 0.523 radians.
 *
 * The applet only builds outward triangles. Passing orientation = -1 to
 * compute() builds the inward triangles of the page's first sentence and
 * reverses the two proof rotations; that extension is used by the logic test
 * to check the page's "either all inwardly or all outwardly" claim.
 *
 * No document, no window, no storage: one global, NapoleonSmythCore, with
 * plain-data positions in the SVG viewBox units.
 */

const NapoleonSmythCore = (() => {
  /* The Java canvas on the page is 640 by 460. */
  const VIEW = { x: 0, y: 0, width: 640, height: 460 };
  const PAD = 12;
  const LIMITS = {
    angle: { min: 0, max: 30, initial: 0, step: 1 },
  };
  const KAPPA = Math.sqrt(3) / 3;
  const SIXTY = Math.PI / 3;
  /* The applet compares its angle with the literal double 0.523, not pi/6. */
  const LABEL_ANGLE = 0.523;
  /* init() uses Math.random(); a fixed draw makes the page repeatable. */
  const INITIAL_DRAW = 0.75;

  const point = (x, y) => ({ x, y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : Infinity);

  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** Distance from p to the infinite line through a and b. */
  function lineDistance(p, a, b) {
    const n = dist(a, b);
    return n > 0 ? Math.abs(cross(a, b, p)) / n : dist(p, a);
  }

  /** Size of the angle (as a sine) between the vectors p->q and r->s. */
  function parallelError(p, q, r, s) {
    const l1 = dist(p, q), l2 = dist(r, s);
    return l1 > 0 && l2 > 0 ? Math.abs(cross(p, q, s) - cross(p, q, r)) / (l1 * l2) : Infinity;
  }

  /* --------------------------- the applet's arithmetic, from the bytecode */

  /** GeoSDoub.Rotate(centre, moving, radians, orientation). */
  function rotate(centre, moving, radians, orientation) {
    const co = Math.cos(radians), si = Math.sin(radians);
    return point(
      centre.x + co * (moving.x - centre.x) - orientation * si * (moving.y - centre.y),
      centre.y + orientation * si * (moving.x - centre.x) + co * (moving.y - centre.y),
    );
  }

  /** NapoleonSmythCanvas.Midpoint: the centroid of the three given points. */
  function midpoint(p, q, r) {
    return point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  }

  /** The initial circle of three points, with Math.random() fixed. */
  function initialTriangle(randomDraw) {
    const draw = randomDraw === undefined ? INITIAL_DRAW : Math.max(0, Math.min(1, Number(randomDraw) || 0));
    const cx = VIEW.x + VIEW.width / 2, cy = VIEW.y + VIEW.height / 2;
    const r = Math.min(VIEW.width, VIEW.height) / 5;
    const turn = (Math.PI / 2 - Math.PI * draw) / 4;
    return [0, 1, 2].map((i) => {
      const t = (-2 * Math.PI / 3) * i + turn;
      return point(cx + r * Math.sin(t), cy - r * Math.cos(t));
    });
  }

  function normalize(name, raw) {
    const lim = LIMITS[name];
    if (!lim) return raw;
    const n = Number(raw);
    if (!Number.isFinite(n)) return lim.initial;
    return Math.round(Math.max(lim.min, Math.min(lim.max, n)));
  }

  /** The state of the illustration: three corners and the one scrollbar. */
  function start(options) {
    const o = options || {};
    const [A, B, C] = initialTriangle(o.draw);
    return {
      A, B, C,
      options: { angle: normalize("angle", o.angle === undefined ? LIMITS.angle.initial : o.angle) },
      explored: false,
    };
  }

  function reset(state) {
    const s = start();
    if (state) s.explored = !!state.explored;
    return s;
  }

  /** Drag a corner. The applet lets A, B and C move and clamps to the canvas. */
  function move(state, name, p) {
    if (!state || !["A", "B", "C"].includes(name) || !finite(p)) return state;
    return Object.assign({}, state, { [name]: clamp(p), explored: true });
  }

  function setOption(state, name, value) {
    if (!state || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: normalize(name, value) }),
      explored: true,
    });
  }

  function legalMoves(state) {
    return state ? ["A", "B", "C"] : [];
  }

  /* An illustration has no win and no loss; #status gets "done" once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * Compute() plus independent measurements of the page's claims. `points`
   * and `segments` are exactly what the applet stores; `measures` and
   * `claims` are the test's reading of the same picture.
   */
  function compute(a, b, c, angleDeg, orientation) {
    if (![a, b, c].every(finite)) return null;
    const deg = Number(angleDeg);
    if (!Number.isFinite(deg)) return null;
    const o = orientation === undefined || orientation >= 0 ? 1 : -1;
    const rad = deg * Math.PI / 180;

    const V = [a, b, c];
    const Napoleons = [0, 1, 2].map((i) => rotate(V[i], V[(i + 1) % 3], SIXTY, o));
    const Centers = [0, 1, 2].map((i) => midpoint(V[i], V[(i + 1) % 3], Napoleons[i]));
    const Segments = [
      [rotate(V[1], Centers[1], rad, -o), rotate(V[1], Centers[0], rad, -o)],
      [rotate(V[0], Centers[0], rad, o), rotate(V[0], Centers[2], rad, o)],
    ];
    const centre = midpoint(a, b, c);
    const showSegments = rad > 0;
    const showLabels = rad > LABEL_ANGLE;

    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, a), dist(a, Napoleons[0]));
    const tol = 1e-7 * scale;
    const [P, Q] = Segments[0];   // image of A'C' about B
    const [R, S] = Segments[1];   // image of C'B' about A
    const C2 = Napoleons[0];      // C'', the apex on AB

    const sides = [dist(Centers[0], Centers[1]), dist(Centers[1], Centers[2]), dist(Centers[2], Centers[0])];
    const centerRatios = [0, 1, 2].map((i) => dist(V[i], Centers[i]) / dist(V[i], V[(i + 1) % 3]));
    const ratios = [
      dist(a, S) / dist(a, c), dist(a, Centers[2]) / dist(a, c),
      dist(a, R) / dist(a, C2), dist(a, Centers[0]) / dist(a, b),
      dist(b, P) / dist(b, c), dist(b, Centers[1]) / dist(b, c),
      dist(b, Q) / dist(b, C2), dist(b, Centers[0]) / dist(b, a),
    ];
    const lines = [
      lineDistance(S, a, c), lineDistance(R, a, C2),
      lineDistance(P, b, c), lineDistance(Q, b, C2),
    ];
    const parallels = [parallelError(P, Q, c, C2), parallelError(R, S, c, C2)];
    const kappaCC = KAPPA * dist(c, C2);
    const RS = dist(R, S), PQ = dist(P, Q);
    const lengthErrors = [Math.abs(RS - kappaCC), Math.abs(PQ - kappaCC)];
    /* Rotation preserves length at every angle, not only at 30 degrees. */
    const rotatedErrors = [Math.abs(PQ - dist(Centers[1], Centers[0])),
      Math.abs(RS - dist(Centers[2], Centers[0]))];

    const measures = {
      sides, centerRatios, ratios, lines, parallels,
      RS, PQ, CC: dist(c, C2), kappaCC, lengthErrors, rotatedErrors,
      angleDeg: deg,
    };
    const claims = {
      centreEquilateral: spread(sides) <= tol,
      vertexToCenter: centerRatios.every((v) => Math.abs(v - KAPPA) <= tol),
      ratios: ratios.every((v) => Math.abs(v - KAPPA) <= tol),
      collinear: lines.every((v) => v <= tol),
      parallel: parallels.every((v) => v <= tol),
      kappaLength: lengthErrors.every((v) => v <= tol),
      rotationLength: rotatedErrors.every((v) => v <= tol),
      showLabels,
      fullProof: showLabels && spread(sides) <= tol && centerRatios.every((v) => Math.abs(v - KAPPA) <= tol)
        && ratios.every((v) => Math.abs(v - KAPPA) <= tol) && lines.every((v) => v <= tol)
        && parallels.every((v) => v <= tol) && lengthErrors.every((v) => v <= tol),
    };

    return {
      A: a, B: b, C: c, V, Napoleons, Centers, Segments, centre,
      P, Q, R, S, C2, orientation: o,
      showSegments, showLabels, showDashed: showLabels,
      measures, claims, kappa: KAPPA,
    };
  }

  function describe(state) {
    if (!state) return "";
    const g = compute(state.A, state.B, state.C, state.options.angle);
    if (!g) return "Move a corner to see the construction.";
    const deg = state.options.angle;
    if (deg === 0) {
      return `Turn ${deg}°: the two blue segments lie on A′C′ and B′C′. Slide Turn towards 30° to see Smyth's proof.`;
    }
    const side = g.measures.sides[0];
    if (!g.showLabels) {
      return `Turn ${deg}°: the blue segments are turning; the centres A′, B′, C′ still make an equal-sided triangle with side ${side.toFixed(1)}.`;
    }
    return `Turn ${deg}°: P, Q, R and S appear. PQ and RS are parallel to CC″ and each is √3/3 of it (${g.measures.PQ.toFixed(1)} units); A′B′C′ stays equal-sided.`;
  }

  return {
    VIEW, PAD, LIMITS, KAPPA, LABEL_ANGLE, INITIAL_DRAW,
    point, finite, dist, cross, spread, clamp, rotate, midpoint, initialTriangle,
    normalize, start, reset, move, setOption, legalMoves, result, compute, describe,
  };
})();

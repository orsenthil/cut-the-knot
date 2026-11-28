"use strict";

/*
 * Napoleon's Theorem by Transformation — Alexander Bogomolny's applet
 * NapoleonByTransformation. Its page (which still embeds the Java applet)
 * states that equilateral triangles erected on the sides of any triangle have
 * centroids forming another equilateral triangle, and gives this proof: the
 * 120° turns about C', A', B' send A→B, B→C, C→A, so their product is the
 * identity; the first two turns are one 240° turn about the third centre, and
 * the resulting isosceles triangles force each angle of A'B'C' to be 60°.
 *
 * Everything geometric here is transcribed from the applet's bytecode:
 * GeoSDoub.Rotate(centre, point, angle, dir) with dir = +1 (Java's y points
 * down, so this looks clockwise on screen), Midpoint() for a centroid, and
 * Compute() for the apexes, centres and the rotated copies of the fourth
 * point. The Rots stack and the four draggable points are plain data.
 *
 * No document, no window, no storage: one global, NapoleonByTransformationCore.
 */

const NapoleonByTransformationCore = (() => {
  /* Applet parameters: WIDTH "(400 seems optimal)", HEIGHT "(250 seems optimal)". */
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const PAD = 6;                        // Mover keeps points on the canvas
  const T60 = 1.0471975511965976;       // applet's 1.0471975511965976d
  const T120 = 2.0943951023931953;      // applet's 2.0943951023931953d
  const ROT_NAMES = ["C′", "A′", "B′"]; // button indices: Zero, One, Two
  const RANDOM = 0.5;                   // the applet draws Math.random() here
  const POINT_NAMES = ["A", "B", "C", "P"];

  const point = (x, y) => ({ x, y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q, r) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  /** Angle at v between rays v→p and v→q, in degrees. */
  function angle(v, p, q) {
    const a = point(p.x - v.x, p.y - v.y), b = point(q.x - v.x, q.y - v.y);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (!n) return NaN;
    const c = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / n));
    return Math.acos(c) * 180 / Math.PI;
  }

  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** GeoSDoub.Rotate(C, P, angle, dir), from its bytecode, dir = +1 by default. */
  function rotate(c, p, radians, dir) {
    const s = dir === undefined ? 1 : dir;
    const co = Math.cos(radians), si = Math.sin(radians);
    return point(
      c.x + co * (p.x - c.x) - s * si * (p.y - c.y),
      c.y + s * si * (p.x - c.x) + co * (p.y - c.y),
    );
  }

  /** NapoleonByTransformationCanvas.Midpoint(): the centroid of three points. */
  function centroid(p, q, r) {
    return point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  }

  /* The applet's init() places V[i] on a circle of radius min(w,h)/5, at
   * angles -2πi/3 + (π/2 - π·random())/4, and P at integer divisions
   * (3w/43, 2h/3). Its random draw is fixed here so every load is the same
   * diagram; the player can then drag all four points anywhere. */
  function initialTriangle() {
    const cx = VIEW.width / 2, cy = VIEW.height / 2;
    const r = Math.min(VIEW.width, VIEW.height) / 5;
    const base = (Math.PI / 2 - Math.PI * RANDOM) / 4;
    return [0, 1, 2].map((i) => {
      const t = base - (2 * Math.PI / 3) * i;
      return point(cx + r * Math.sin(t), cy - r * Math.cos(t));
    });
  }

  function initialP() {
    return point(Math.floor(VIEW.width * 3 / 43), Math.floor(2 * VIEW.height / 3));
  }

  function indexOfRotation(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n < 3 ? n : -1;
  }

  /** A new diagram; the stack of turns is empty, as in the applet's init(). */
  function start() {
    const [A, B, C] = initialTriangle();
    return {
      A, B, C, P: initialP(), rots: [], pMoved: false, explored: false,
    };
  }

  /** Reset is a convenience added by this page; the applet has no such button.
   *  It clears the picture but keeps the flag that says this was explored. */
  function reset(state) {
    const s = start();
    if (state) s.explored = !!state.explored;
    return s;
  }

  /** Drag or arrow-move one of the four points. */
  function move(state, name, p) {
    if (!state || !POINT_NAMES.includes(name) || !finite(p)) return state;
    return Object.assign({}, state, {
      [name]: clamp(p), pMoved: state.pMoved || name === "P", explored: true,
    });
  }

  /** AddRotation(i): push a turn about C' (0), A' (1) or B' (2). */
  function addRotation(state, value) {
    const i = indexOfRotation(value);
    if (!state || i < 0) return state;
    return Object.assign({}, state, {
      rots: state.rots.concat([i]), explored: true,
    });
  }

  /** Pop(): remove the last turn; Pop is disabled in the applet when empty. */
  function pop(state) {
    if (!state || !state.rots.length) return state;
    return Object.assign({}, state, {
      rots: state.rots.slice(0, -1), explored: true,
    });
  }

  /** Intersection of the line a+t·u with the line b+s·v; u and v are directions. */
  function lineIntersectionDir(a, u, b, v) {
    const den = u.x * v.y - u.y * v.x;
    if (Math.abs(den) < 1e-12) return null;
    const t = ((b.x - a.x) * v.y - (b.y - a.y) * v.x) / den;
    return point(a.x + u.x * t, a.y + u.y * t);
  }

  /**
   * NapoleonByTransformationCanvas.Compute(), line for line, plus independent
   * measurements of every claim on the page.
   */
  function geometry(state) {
    if (!state || ![state.A, state.B, state.C, state.P].every(finite)) return null;
    const V = [state.A, state.B, state.C];
    const apexes = [], centres = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      apexes[i] = rotate(V[i], V[j], T60, 1);
      centres[i] = centroid(V[i], V[j], apexes[i]);
    }

    /* Compute()'s Points: the fourth point after every turn in stack order. */
    const path = [];
    let current = state.P;
    const segments = [];
    for (const i of state.rots) {
      const next = rotate(centres[i], current, T120, 1);
      segments.push([centres[i], current, next]);
      path.push(next);
      current = next;
    }

    const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    const tol = 1e-8 * scale;
    const sides = [dist(centres[0], centres[1]), dist(centres[1], centres[2]),
      dist(centres[2], centres[0])];
    const centreAngles = [
      angle(centres[0], centres[1], centres[2]),
      angle(centres[1], centres[2], centres[0]),
      angle(centres[2], centres[0], centres[1]),
    ];

    /* Each single turn carries the next corner of ABC onto the following one. */
    const cornerTurns = [0, 1, 2].map((i) =>
      dist(rotate(centres[i], V[i], T120, 1), V[(i + 1) % 3]) <= tol);

    /* The page's A',B',C' cycle is a full turn: identity. The other two
     * cyclic orders are too; reversed orders are not. */
    const cycles = [[1, 2, 0], [0, 1, 2], [2, 0, 1]];
    const probe = point(V[0].x + 13.7, V[0].y - 8.3);
    const apply = (seq, p) => {
      let q = p;
      for (const i of seq) q = rotate(centres[i], q, T120, 1);
      return q;
    };
    const identities = cycles.map((seq) => dist(apply(seq, probe), probe) <= tol);

    /* Two turns are a 240° rotation about the third centre: it is fixed, and
     * the linear part has the matrix of a 240° turn. */
    const pairs = [[1, 2, 0], [2, 0, 1], [0, 1, 2]];
    const pairClaims = pairs.map(([a, b, fixed]) => {
      const seq = [a, b];
      const fixedImage = apply(seq, centres[fixed]);
      const w0 = apply(seq, probe);
      const w1 = apply(seq, point(probe.x + 1, probe.y));
      return dist(fixedImage, centres[fixed]) <= tol &&
        Math.abs((w1.x - w0.x) - Math.cos(2 * T120)) <= 1e-8 &&
        Math.abs((w1.y - w0.y) - Math.sin(2 * T120)) <= 1e-8;
    });

    /* The page's intermediate point: C' about A' goes to P', then P' about
     * B' comes back to C'; both triangles in the quadrilateral are isosceles
     * with a 120° apex, leaving 30° base angles and 60° at C'. */
    const pPrime = rotate(centres[1], centres[0], T120, 1);
    const returnToC = rotate(centres[2], pPrime, T120, 1);
    const quadAngles = [
      angle(centres[1], centres[0], pPrime),
      angle(centres[2], pPrime, centres[0]),
    ];
    const quadrilateral = dist(returnToC, centres[0]) <= tol &&
      quadAngles.every((a) => Math.abs(a - 120) <= 1e-7);

    /* The other page observation: lines through A' and B' inclined 60° to
     * A'B' meet at the centre about which the two turns compose. */
    const uAB = point(centres[2].x - centres[1].x, centres[2].y - centres[1].y);
    const vBA = point(-uAB.x, -uAB.y);
    const built = lineIntersectionDir(
      centres[1], rotate(point(0, 0), uAB, -T60, 1),
      centres[2], rotate(point(0, 0), vBA, T60, 1),
    );

    const claims = {
      napoleonEquilateral: Math.max(...sides) - Math.min(...sides) <= tol,
      centreAngles60: centreAngles.every((a) => Math.abs(a - 60) <= 1e-7),
      cornerTurns: cornerTurns.every(Boolean),
      tripleIdentity: identities.every(Boolean),
      pairsFixThird: pairClaims.every(Boolean),
      quadrilateral,
      intersectionIsCentre: !!built && dist(built, centres[0]) <= tol,
      /* The page says the erected triangles lie outside ABC. The applet's
       * generated order does, but dragging a corner through the others can
       * reverse it; Napoleon's theorem itself does not care. */
      exterior: [0, 1, 2].every((i) =>
        cross(V[i], V[(i + 1) % 3], V[(i + 2) % 3]) *
        cross(V[i], V[(i + 1) % 3], apexes[i]) < 0),
    };

    return {
      vertices: V, A: V[0], B: V[1], C: V[2], P: state.P,
      apexes, centres, centreNames: ROT_NAMES, rots: state.rots.slice(),
      path, segments, current, sides, centreAngles, pPrime, built,
      claims, measures: { tol, scale },
    };
  }

  /** The status line: what turns were pressed, and what the page's proof says. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Drag A, B, C or P to make a fresh diagram.";
    if (!state.rots.length) {
      return "No turns yet. Press A′ or B′ or C′ to turn the fourth point P about a centre of Napoleon's triangle.";
    }
    const names = state.rots.map((i) => ROT_NAMES[i]).join(" → ");
    if (state.rots.length === 3 && g.claims.tripleIdentity &&
        new Set(state.rots).size === 3) {
      const atB = dist(state.P, state.B) <= g.measures.tol;
      return `${names}: three 120° turns make a full turn, so P comes back where it started${atB ? " — put at B, B stays put" : ""}.`;
    }
    if (state.rots.length === 2 && g.claims.pairsFixThird) {
      const fixed = (state.rots[0] + 2) % 3;
      return `${names}: two 120° turns make one 240° turn, and ${ROT_NAMES[fixed]} stays fixed.`;
    }
    const x = Math.round(g.current.x), y = Math.round(g.current.y);
    return `${names}: P has been turned ${state.rots.length} time${state.rots.length === 1 ? "" : "s"} and is now near (${x}, ${y}).`;
  }

  /* An illustration, not a game: no win, no loss, no finishing move. */
  function result(state) {
    return null;
  }

  return {
    VIEW, PAD, T60, T120, ROT_NAMES, POINT_NAMES,
    point, finite, dist, cross, angle, clamp, rotate, centroid,
    initialTriangle, initialP, start, reset, move, addRotation, pop,
    lineIntersectionDir, geometry, describe, result,
  };
})();

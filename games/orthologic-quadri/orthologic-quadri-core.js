"use strict";

/*
 * Orthologic Quadri — Alexander Bogomolny's applet OrthologicQuadri
 * ("Orthologic Triangles in a Quadrilateral").
 *
 * Drag the four corners of a convex quadrilateral ABCD.  H is the orthocentre
 * of ABC, S of ACD.  Through H draw the line parallel to AD (meeting AB at Q)
 * and the line parallel to CD (meeting BC at P).  The page claims that SH is
 * perpendicular to PQ: the perpendicular to PQ through H passes through S.
 * Darij Grinberg's proof uses Maxwell's theorem on triangles BPQ and ACS.
 * This is a different claim from OrthologicPedal, where the pedal triangle of
 * a point P is orthologic to ABC and the second orthology point is P's
 * isogonal conjugate.  Here there is no pedal triangle and no free point P;
 * P and Q are intersections of parallels through H with the sides.
 *
 * The arithmetic follows OrthologicQuadriCanvas.Compute() from the bytecode,
 * including its quirks: GeoSDoub.Intersect returns NaN when |determinant| < 1,
 * GeoSDoub.GetParallelTo uses a vector 100 times the side, the default corner
 * C uses 2.5 radians in x but 2.4 in y, and a picture with two corners less
 * than one unit apart is not drawn at all.  NoDraw then means "hide", not a
 * win or a loss.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, OrthologicQuadriCore, so the page loads it
 * with a plain <script> and porting/check-orthologic-quadri.mjs loads it in
 * Node.  Positions are plain data in the SVG viewBox units.
 */
const OrthologicQuadriCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 14;
  const EPS = 1;          // GeoSDoub.Intersect's determinant cut-off
  const PARALLEL = 100;   // GeoSDoub.GetParallelTo's vector length
  const TOL = 1e-7;       // tolerance for a unit-free perpendicularity test

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Keep a corner inside the board, with room for its handle and its name. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /*
   * OrthologicQuadriCanvas.init() on the applet's 400x300 canvas:
   *   radius = min(W,H)/3, centre = (W/2, H/2),
   *   A = centre + r*(cos 0,     sin 0)
   *   B = centre + r*(cos -1.6,  sin -1.6)
   *   C = centre + r*(cos 2.5,   sin 2.4)   <-- the x and y angles differ
   *   D = centre + r*(cos 0.4,   sin 0.4)
   * The page embeds the applet twice: once without ShowNames and once with
   * ShowNames=1.  Hint and statement start unchecked in the panel.
   */
  function start(options) {
    const o = options || {};
    const r = Math.min(VIEW.width, VIEW.height) / 3;
    const cx = VIEW.x + VIEW.width / 2;
    const cy = VIEW.y + VIEW.height / 2;
    return {
      A: point(cx + r * Math.cos(0), cy + r * Math.sin(0)),
      B: point(cx + r * Math.cos(-1.6), cy + r * Math.sin(-1.6)),
      C: point(cx + r * Math.cos(2.5), cy + r * Math.sin(2.4)),
      D: point(cx + r * Math.cos(0.4), cy + r * Math.sin(0.4)),
      options: {
        names: o.names === undefined ? true : !!o.names,
        hint: o.hint === undefined ? false : !!o.hint,
        statement: o.statement === undefined ? false : !!o.statement,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = !!state.explored;
    return s;
  }

  function move(state, name, p) {
    if (!"ABCD".includes(name) || name.length !== 1 || !Object.prototype.hasOwnProperty.call(state, name)) {
      return state;
    }
    if (!finite(p)) return state;
    return Object.assign({}, state, { [name]: clamp(point(p.x, p.y)), explored: true });
  }

  function setOption(state, name, on) {
    if (!Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /* GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint). */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < EPS) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /* GeoSDoub.FindAltitude(p,q,r): the line through p perpendicular to qr,
   * given as the two points p and p+(r.y-q.y, q.x-r.x). */
  function findAltitude(p, q, r) {
    const second = point(p.x + r.y - q.y, p.y - (r.x - q.x));
    return intersect(p, second, q, r);
  }

  /* GeoSDoub.GetParallelTo(p,q,r) = p + 100*(q-r). */
  function parallelTo(p, q, r) {
    return point(p.x + PARALLEL * (q.x - r.x), p.y + PARALLEL * (q.y - r.y));
  }

  /* |cos of the angle| between two vectors: 0 means perpendicular. */
  function perpError(u, v) {
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!(nu > 0) || !(nv > 0) || !Number.isFinite(nu * nv)) return NaN;
    return Math.abs(dot(u, v) / (nu * nv));
  }

  /* |sin of the angle| between two vectors: 0 means parallel. */
  function parallelError(u, v) {
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!(nu > 0) || !(nv > 0) || !Number.isFinite(nu * nv)) return NaN;
    return Math.abs(cross(u, v) / (nu * nv));
  }

  function distToLine(p, a, b) {
    const n = dist(a, b);
    if (!(n > 0)) return dist(p, a);
    return Math.abs(cross(sub(p, a), sub(b, a))) / n;
  }

  /**
   * OrthologicQuadriCanvas.Compute() plus the page's claims.  Returns null
   * only when the applet stops at once (two corners under one unit apart);
   * otherwise it returns every point of the construction and `noDraw` when H
   * or S came out NaN.
   */
  function compute(a, b, c, d) {
    const corners = [a, b, c, d];
    if (!corners.every(finite)) return null;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (dist(corners[i], corners[j]) < EPS) return null;
      }
    }

    /* Altitudes of ABC and its orthocentre H. */
    const Ah = findAltitude(a, b, c);
    const Bh = findAltitude(b, c, a);
    const Ch = findAltitude(c, a, b);
    const H = intersect(a, Ah, c, Ch);

    /* Altitudes of ACD and its orthocentre S. */
    const As = findAltitude(a, c, d);
    const Cs = findAltitude(c, d, a);
    const Ds = findAltitude(d, a, c);
    const S = intersect(a, As, c, Cs);

    /* Lines through H parallel to AD and CD (the applet's 100-unit points). */
    const lineAD = [H, parallelTo(H, a, d)];
    const lineCD = [H, parallelTo(H, c, d)];
    const lineHS = [H, S];
    const P = intersect(lineCD[0], lineCD[1], b, c);
    const Q = intersect(lineAD[0], lineAD[1], b, a);
    const T = intersect(H, S, P, Q);

    const noDraw = !finite(H) || !finite(S);
    if (noDraw) {
      return {
        noDraw: true, Ah: Ah, Bh: Bh, Ch: Ch, H: H, As: As, Cs: Cs, Ds: Ds, S: S,
        lineAD: lineAD, lineCD: lineCD, lineHS: lineHS, P: P, Q: Q, T: T,
        claims: {
          perpendicular: false, maxwell: false, altitudes: false,
          parallels: false, onLines: false,
        },
        measures: {}, tol: TOL,
      };
    }

    /* The page's claim, as a unit-free number: dot(SH,PQ) / |SH||PQ|. */
    const sh = sub(S, H), pq = sub(Q, P);
    const perpendicularError = perpError(sh, pq);

    /* Darij Grinberg's proof: the perpendiculars from B,P,Q to AC,AS,CS
     * concur at H, and by Maxwell's theorem so do those from A,C,S to
     * PQ,BQ,BP.  The second concurrence is the same claim in three ways. */
    /* The pairing from the bytecode's points is B->AC, P->AS, Q->CS in
     * BPQ/ACS, so Maxwell's converse gives S->PQ, C->QB, A->BP. */
    const maxwellErrors = [
      perpError(sub(H, b), sub(c, a)),  // BH to AC
      perpError(sub(H, P), sub(a, S)),  // HP to AS
      perpError(sub(H, Q), sub(c, S)),  // HQ to CS
      perpError(sub(H, S), pq),         // S-perpendicular to PQ
      perpError(sub(H, c), sub(Q, b)),  // C-altitude to BQ
      perpError(sub(H, a), sub(P, b)),  // A-altitude to BP (same line as BC)
    ];
    const maxwellError = Math.max.apply(null, maxwellErrors);

    /* A point lies on an altitude line when the two directions are parallel,
     * not when they are perpendicular to each other. */
    const altitudeErrors = [
      parallelError(sub(H, a), sub(Ah, a)),
      parallelError(sub(H, b), sub(Bh, b)),
      parallelError(sub(H, c), sub(Ch, c)),
      parallelError(sub(S, a), sub(As, a)),
      parallelError(sub(S, c), sub(Cs, c)),
      parallelError(sub(S, d), sub(Ds, d)),
    ];
    const altitudeError = Math.max.apply(null, altitudeErrors);

    /* The parallels are true by construction; these check that P and Q are
     * the points the applet computes (on CD-through-H and AD-through-H). */
    const parallelErrors = [
      parallelError(sub(Q, H), sub(a, d)),
      parallelError(sub(P, H), sub(c, d)),
    ];
    const parallelErr = Math.max.apply(null, parallelErrors);

    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a),
      dist(a, c), dist(b, d), dist(H, S), dist(P, Q));
    const lineError = finite(T)
      ? Math.max(distToLine(T, H, S), distToLine(T, P, Q)) / scale
      : NaN;

    return {
      noDraw: false,
      A: a, B: b, C: c, D: d,
      Ah: Ah, Bh: Bh, Ch: Ch, H: H,
      As: As, Cs: Cs, Ds: Ds, S: S,
      lineAD: lineAD, lineCD: lineCD, lineHS: lineHS,
      P: P, Q: Q, T: T,
      measures: {
        perpendicularError: perpendicularError,
        perpendicularDot: dot(sh, pq),
        maxwellError: maxwellError,
        altitudeError: altitudeError,
        parallelError: parallelErr,
        lineError: lineError,
      },
      claims: {
        perpendicular: perpendicularError <= TOL,
        maxwell: maxwellError <= TOL,
        altitudes: altitudeError <= TOL,
        parallels: parallelErr <= TOL,
        onLines: lineError <= TOL,
      },
      tol: TOL,
    };
  }

  function geometry(state) {
    return compute(state.A, state.B, state.C, state.D);
  }

  /* An illustration has no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g || g.noDraw || !finite(g.P) || !finite(g.Q) || !finite(g.T)) {
      return "Move a corner away from the others so the triangles can be drawn.";
    }
    const howNear = g.measures.perpendicularError.toExponential(1);
    let text = "The blue line through the two orthocentres crosses the orange PQ line at a right angle."
      + ` The cosine between them is ${howNear}; zero means exactly a right angle.`;
    if (state.options.statement) text += " The marks at T show the right angle.";
    if (state.options.hint) text += " The grey lines are AD and CD, and the marks show the altitude right angles.";
    if (!g.claims.perpendicular || !g.claims.maxwell) {
      text += " This position is too close to a special case for the drawing to be sure.";
    }
    return text;
  }

  return {
    VIEW: VIEW, PAD: PAD, EPS: EPS, PARALLEL: PARALLEL, TOL: TOL,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, finite: finite, clamp: clamp,
    start: start, reset: reset, move: move, setOption: setOption,
    intersect: intersect, findAltitude: findAltitude, parallelTo: parallelTo,
    perpError: perpError, parallelError: parallelError, distToLine: distToLine,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();

"use strict";

/*
 * Two Pairs of Parallels in a Quadrilateral — Alexander Bogomolny's applet
 * TwoPairsOfParallelsInQuadrilateral.
 *
 * Drag the four corners A, B, C, D of a quadrilateral.  Through A draw the
 * line parallel to CD; where it meets BD call the point E.  Through D draw
 * the line parallel to AB; where it meets AC call the point F.  The drawing
 * joins E to F, and the claim of the figure is that EF is parallel to BC.
 *
 * G is where line EF meets line AB, H is where it meets line CD, M is where
 * AE meets DF, and I (used only in the proofs) is where the diagonals AC
 * and BD meet.  The applet starts on a 400x250 canvas at
 * A=(100,62), B=(80,200), C=(360,180), D=(266,83) — its width/4, height/4
 * and so on, with Java integer division — and offers two checkboxes,
 * "names" and "hint".  The hint marks matching angles for the parallel
 * lines AE||CD (one mark), DF||AB (two marks) and the angles of trapezoid
 * ABMD / AMCD at M (three marks) exactly as the applet's ShowHint did.
 *
 * The key idea tested here is the diagonal-ratio chain: with signed
 * lengths from I, AE||CD in triangle ICD gives IE/ID = IA/IC, DF||AB in
 * triangle IAB gives IF/IA = ID/IB, and multiplying gives IE/IB = IF/IC,
 * which is Thales' theorem read backwards in triangle IBC, so EF||BC.
 * The lengths version of the same figure (ratios (1)-(4) from similar
 * triangles DFH~MFE, AEF~CHF and ABE~MDE) is tested too.
 *
 * This file is the geometry and nothing else: no document, no window.  It
 * defines one global, TwoPairsOfParallelsInQuadrilateralCore, so the page
 * loads it with a plain <script> and the logic test can load it in Node.
 * Positions are plain data in the SVG viewBox units (400x250).
 */

const TwoPairsOfParallelsInQuadrilateralCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const PAD = 16;
  /* The applet labels E, G only when they are more than this many canvas
   * units from B, and F, H only when more than this far from C. */
  const NAME_DIST = 10;
  const PAR_TOL = 1e-7;
  const EPS = 1e-9;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  function unit(v) {
    const n = Math.hypot(v.x, v.y);
    return n > 0 ? point(v.x / n, v.y / n) : point(0, 0);
  }

  function unitFrom(a, b) {
    return unit(sub(b, a));
  }

  function finite(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  /** Intersection of the lines a-b and c-d, or null when they are parallel. */
  function intersect(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return null;
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    if (!(scale > 0) || Math.abs(den) <= 1e-12 * scale) return null;
    const q = add(a, mul(r, cross(sub(c, a), s) / den));
    return finite(q) ? q : null;
  }

  /** A second point on the line through p parallel to the line q-r. */
  function parallelPoint(p, q, r) {
    return add(p, sub(q, r));
  }

  /** Distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const n = dist(a, b);
    return n > 0 ? Math.abs(cross(sub(p, a), sub(b, a))) / n : dist(p, a);
  }

  /** Normalised |sin(angle)| between directions u and v: 0 when parallel. */
  function parallelError(u, v) {
    const a = unit(u), b = unit(v);
    if ((a.x === 0 && a.y === 0) || (b.x === 0 && b.y === 0)) return Infinity;
    return Math.abs(cross(a, b));
  }

  /** InsideTest.IsInside(p,a,b): (p-a).(p-b) <= 0. */
  function isInside(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /*
   * The applet's three-point DrawLine(g, p, q, r): draw p-r when r is
   * "inside" relative to q, else q-r when inside relative to p, else the
   * whole p-q.  For r on the line p-q this draws p-q extended to r when r
   * lies outside the segment, and the whole segment when r lies between.
   */
  function diagonalSegment(p, q, r) {
    if (isInside(q, p, r)) return [p, r];
    if (isInside(p, q, r)) return [q, r];
    return [p, q];
  }

  /** Signed coordinate of p on the ray/line from origin towards `towards`, origin at 0. */
  function signedCoord(origin, towards, p) {
    return dot(sub(p, origin), unitFrom(origin, towards));
  }

  /** Keep a corner inside the board, with room for its label and handle. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /* The hint angles from the applet's ShowHint, as (vertex, first, second,
   * number of marks): angle FCD and EAF once, BDM and ABD twice, MDC, MAD
   * and BAM three times. */
  const HINTS = [
    { vertex: "C", p: "F", q: "D", marks: 1 },
    { vertex: "A", p: "E", q: "F", marks: 1 },
    { vertex: "D", p: "B", q: "M", marks: 2 },
    { vertex: "B", p: "A", q: "D", marks: 2 },
    { vertex: "D", p: "M", q: "C", marks: 3 },
    { vertex: "M", p: "A", q: "D", marks: 3 },
    { vertex: "A", p: "B", q: "M", marks: 3 },
  ];

  /* The applet's start on its suggested 400x250 canvas, using its integer
   * divisions: A=(400/4,250/4), B=(400/5,4*250/5), C=(9*400/10,18*250/25),
   * D=(2*400/3,250/3). */
  function start(options) {
    const o = options || {};
    return {
      A: point(100, 62), B: point(80, 200), C: point(360, 180), D: point(266, 83),
      options: {
        names: o.names === undefined ? true : !!o.names,
        hint: o.hint === undefined ? false : !!o.hint,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  function move(state, name, p) {
    if (!Object.prototype.hasOwnProperty.call(state, name) || !p) return state;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    return Object.assign({}, state, { [name]: clamp(point(p.x, p.y)), explored: true });
  }

  function setOption(state, name, on) {
    const key = name === "showNames" ? "names" : name === "showHint" ? "hint" : name;
    if (!Object.prototype.hasOwnProperty.call(state.options, key)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [key]: !!on }),
      explored: true,
    });
  }

  function closeRatio(x, y) {
    if (x === null || y === null) return null;
    return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y));
  }

  function lenRatio(numer, denom, tolLen) {
    return denom > tolLen ? numer / denom : null;
  }

  /**
   * Every point of the drawing from the four corners.  Returns null when
   * E or F is not defined: the line through A parallel to CD does not
   * meet BD in one point, or the line through D parallel to AB does not
   * meet AC in one point, or a needed pair of corners has collapsed.
   * G, H, M and I inside the result may still be null individually.
   */
  function compute(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return null;
    if (dist(a, b) < EPS || dist(b, c) < EPS || dist(c, d) < EPS
      || dist(b, d) < EPS || dist(a, c) < EPS) return null;

    const E = intersect(a, parallelPoint(a, c, d), b, d);
    const F = intersect(d, parallelPoint(d, a, b), a, c);
    if (!E || !F) return null;

    const efLen = dist(E, F);
    const G = efLen > EPS ? intersect(a, b, E, F) : null;
    const H = efLen > EPS ? intersect(c, d, E, F) : null;
    const M = intersect(a, E, d, F);
    const I = intersect(a, c, b, d);
    const center = point((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);

    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(a, d),
      dist(a, c), dist(b, d), dist(a, E), dist(d, F), efLen);
    const tol = 1e-6 * scale;

    const parallel = {
      aeCD: parallelError(sub(parallelPoint(a, c, d), a), sub(d, c)),
      dfAB: parallelError(sub(parallelPoint(d, a, b), d), sub(b, a)),
      abCD: parallelError(sub(b, a), sub(d, c)),
      efBC: efLen > EPS ? parallelError(sub(F, E), sub(c, b)) : Infinity,
      cdBD: parallelError(sub(d, c), sub(d, b)),
      abAC: parallelError(sub(b, a), sub(c, a)),
      acBD: parallelError(sub(c, a), sub(d, b)),
    };

    const abParallelCD = parallel.abCD <= PAR_TOL;
    const efDefined = efLen > tol;
    const efParallelBC = efDefined && parallel.efBC <= PAR_TOL;

    /* Page ratios (1)-(4) and their conclusion, as ordinary lengths.
     * Each is null when a named point is missing or a denominator is 0. */
    const r1 = [
      M && H ? lenRatio(dist(d, H), dist(F, H), tol) : null,
      M ? lenRatio(dist(E, M), efLen, tol) : null,
    ];
    const r2 = [
      H ? lenRatio(dist(c, H), dist(a, E), tol) : null,
      H ? lenRatio(dist(F, H), efLen, tol) : null,
    ];
    const r3 = [
      H ? lenRatio(dist(d, H), dist(c, H), tol) : null,
      M ? lenRatio(dist(E, M), dist(a, E), tol) : null,
    ];
    const r4 = [
      M ? lenRatio(dist(E, M), dist(a, E), tol) : null,
      lenRatio(dist(d, E), dist(b, E), tol),
    ];
    const ratioConclusion = [
      H ? lenRatio(dist(d, H), dist(c, H), tol) : null,
      lenRatio(dist(d, E), dist(b, E), tol),
    ];
    const pageRatios = {
      r1: closeRatio(r1[0], r1[1]),
      r2: closeRatio(r2[0], r2[1]),
      r3: closeRatio(r3[0], r3[1]),
      r4: closeRatio(r4[0], r4[1]),
      conclusion: closeRatio(ratioConclusion[0], ratioConclusion[1]),
    };
    const applicableRatios = Object.values(pageRatios).filter((v) => v !== null);
    const pageRatiosHold = applicableRatios.length > 0 && applicableRatios.every(Boolean);

    /* Signed diagonal ratios from I, and the homothety scales.  The
     * homothety g centred at I with scale ID/IB sends B to D and (that
     * is the claim) A to F; h with scale IE/ID sends D to E and C to A;
     * their product has scale IE/IB = IF/IC and sends BC to EF. */
    let signed = null;
    let homothety = null;
    if (I) {
      const IB = signedCoord(I, b, b);
      const ID = signedCoord(I, b, d);
      const IE = signedCoord(I, b, E);
      const IC = signedCoord(I, c, c);
      const IA = signedCoord(I, c, a);
      const IF = signedCoord(I, c, F);
      const applicable = Math.abs(IB) > tol && Math.abs(ID) > tol
        && Math.abs(IC) > tol && Math.abs(IA) > tol;
      let kg = null, kh = null, fscale = null;
      let gA = null, hC = null, fB = null, fC = null;
      let maps = null;
      if (applicable) {
        kg = ID / IB;
        kh = IE / ID;
        fscale = kg * kh;
        const usable = Math.abs(kg) > EPS && Math.abs(kh) > EPS && Math.abs(fscale) > EPS;
        gA = add(I, mul(sub(a, I), kg));
        hC = add(I, mul(sub(c, I), kh));
        fB = add(I, mul(sub(b, I), fscale));
        fC = add(I, mul(sub(c, I), fscale));
        maps = usable ? {
          gBtoD: dist(add(I, mul(sub(b, I), kg)), d) <= tol,
          gAtoF: dist(gA, F) <= tol,
          hDtoE: dist(add(I, mul(sub(d, I), kh)), E) <= tol,
          hCtoA: dist(hC, a) <= tol,
          fBtoE: dist(fB, E) <= tol,
          fCtoF: dist(fC, F) <= tol,
        } : null;
      }
      homothety = {
        applicable: applicable,
        kg: kg, kh: kh, fscale: fscale,
        gA: gA, hC: hC, fB: fB, fC: fC,
        maps: maps,
        hold: !applicable || (maps !== null && Object.values(maps).every(Boolean)),
      };
      signed = {
        IB: IB, ID: ID, IE: IE, IC: IC, IA: IA, IF: IF,
        ie_ib: Math.abs(IB) > tol ? IE / IB : null,
        if_ic: Math.abs(IC) > tol ? IF / IC : null,
        chainHold: null,
      };
      if (signed.ie_ib !== null && signed.if_ic !== null
        && Math.abs(ID) > tol && Math.abs(IA) > tol) {
        signed.chainHold = closeRatio(signed.ie_ib, signed.if_ic)
          && closeRatio(IE / ID, IA / IC)
          && closeRatio(IF / IA, ID / IB);
      }
    }

    const claims = {
      efDefined: efDefined,
      efParallelBC: efParallelBC,
      efParallelBCImplication: !efDefined || efParallelBC,
      aeParallelCD: parallel.aeCD <= PAR_TOL,
      dfParallelAB: parallel.dfAB <= PAR_TOL,
      eOnBD: distanceToLine(E, b, d) <= tol,
      fOnAC: distanceToLine(F, a, c) <= tol,
      aOnAE: distanceToLine(a, a, E) <= tol || dist(a, E) <= tol,
      dOnDF: distanceToLine(d, d, F) <= tol || dist(d, F) <= tol,
      gOnEF: !G || (efLen > EPS && distanceToLine(G, E, F) <= tol),
      hOnEF: !H || (efLen > EPS && distanceToLine(H, E, F) <= tol),
      mOnAE: !M || distanceToLine(M, a, E) <= tol || dist(a, E) <= tol,
      mOnDF: !M || distanceToLine(M, d, F) <= tol || dist(d, F) <= tol,
      abParallelCD: abParallelCD,
      // If AB is parallel to CD, then E is B and F is C.
      trapezoidImpliesEB_FC: !abParallelCD
        || (dist(E, b) <= tol && dist(F, c) <= tol),
      pageRatios: pageRatios,
      pageRatiosHold: pageRatiosHold,
      signedChainHold: signed ? signed.chainHold : null,
      homothety: homothety,
      homothetyHold: homothety ? homothety.hold : null,
      // Where the diagonals meet at a finite I away from every corner:
      // the signed chain says IE/IB = IF/IC.  Where I does not exist
      // (AC parallel BD) this is not applicable — and is reported null.
      iExists: !!I,
      acParallelBD: parallel.acBD <= PAR_TOL,
      // Pappus/Pascal needs the two points at infinity for AB and CD to
      // be distinct, i.e. AB not parallel to CD.
      pappusApplicable: efDefined && !abParallelCD,
      pappusImplication: (efDefined && !abParallelCD) ? efParallelBC : true,
    };

    return {
      A: a, B: b, C: c, D: d,
      E: E, F: F, G: G, H: H, M: M, I: I,
      center: center,
      diagAC: diagonalSegment(a, c, F),
      diagBD: diagonalSegment(b, d, E),
      /* Exactly the applet's naming rule for the extra points. */
      labelsVisible: {
        A: true, B: true, C: true, D: true,
        E: dist(b, E) > NAME_DIST,
        G: !!G && dist(b, G) > NAME_DIST,
        F: dist(c, F) > NAME_DIST,
        H: !!H && dist(c, H) > NAME_DIST,
        M: !!M,
      },
      measures: {
        efLen: efLen,
        parallelErrors: parallel,
        ratios: {
          dh_fh: r1[0], em_ef: r1[1],
          ch_ae: r2[0], fh_ef: r2[1],
          dh_ch: r3[0], em_ae: r3[1],
          de_be: r4[1],
        },
        signed: signed,
      },
      claims: claims,
    };
  }

  function geometry(state) {
    if (!state) return null;
    return compute(state.A, state.B, state.C, state.D);
  }

  /* This is an illustration, not a game: no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    if (!state || ![state.A, state.B, state.C, state.D].every(finite)) {
      return "Move a corner so the four points make a quadrilateral.";
    }
    const { A: a, B: b, C: c, D: d } = state;
    const g = compute(a, b, c, d);
    if (g) {
      if (!g.claims.efDefined) {
        return "E and F are the same point here, so line EF has no direction and nothing is drawn for it. Move a corner.";
      }
      if (g.claims.abParallelCD) {
        return "AB is parallel to CD, so E is at B and F is at C: EF is the side BC itself. Drag a corner to break the parallel.";
      }
      return "Line EF is parallel to BC. Drag a corner and watch EF turn to stay parallel.";
    }
    if (dist(a, b) < EPS || dist(b, c) < EPS || dist(c, d) < EPS
      || dist(b, d) < EPS || dist(a, c) < EPS) {
      return "Move the corners apart so the quadrilateral has separate corners.";
    }
    const abDir = sub(b, a);
    if (parallelError(sub(d, c), sub(d, b)) <= PAR_TOL) {
      return "The line through A parallel to CD does not meet BD in just one point, so E is not drawn. Move a corner.";
    }
    if (parallelError(abDir, sub(c, a)) <= PAR_TOL) {
      return "The line through D parallel to AB does not meet AC in just one point, so F is not drawn. Move a corner.";
    }
    return "Move a corner so the two new lines meet the diagonals.";
  }

  return {
    VIEW: VIEW, PAD: PAD, NAME_DIST: NAME_DIST, PAR_TOL: PAR_TOL, HINTS: HINTS,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, unit: unit, unitFrom: unitFrom,
    intersect: intersect, parallelPoint: parallelPoint,
    distanceToLine: distanceToLine, parallelError: parallelError,
    isInside: isInside, diagonalSegment: diagonalSegment,
    signedCoord: signedCoord, clamp: clamp,
    start: start, reset: reset, move: move, setOption: setOption,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();

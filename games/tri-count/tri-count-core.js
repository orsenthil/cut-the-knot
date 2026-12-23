"use strict";

/*
 * Tri Count — the rules, with no DOM.
 *
 * Bogomolny's applet draws an N-gon (N corners) and M extra points inside it.
 * You join any two of the N+M points with straight segments. A segment is
 * refused if it joins a point to itself, is a side of the polygon, or crosses
 * a segment already drawn. When N-3+3M segments have been drawn the picture is
 * a full triangulation: it has N-2+2M triangles, however the points were
 * joined. The core holds that position as plain data (indices, coordinates and
 * option values) so the page can draw it and Node can test it.
 *
 * For the cross test two segments cross properly exactly when each straddles
 * the other's line (see segmentsCross). porting/check-tri-count.mjs solves
 * the same intersection parametrically and compares the two over the whole
 * parameter range.
 *
 * The applet never tested for a repeated segment explicitly: two coincident
 * lines make GeoSDoub.Intersect return NaN, so its bounding-box products all
 * fail and the repeat is refused with the "should not cross" message. This
 * core gives that same refusal directly, without relying on NaN arithmetic.
 */

const TriCountCore = (() => {
  const MIN_N = 4;
  const MAX_N = 40;
  const MIN_M = 0;
  const MAX_M = 20;
  const DEFAULT_N = 5;
  const DEFAULT_M = 2;

  /* Board units. The page's SVG has this same viewBox. */
  const WIDTH = 480;
  const HEIGHT = 360;
  const CX = 240;
  const CY = 180;

  const MESSAGES = {
    same: "A line of zero length? Indeed!",
    crosses: "The segments should not cross.",
    side: "Sides are in your way.",
    finished: "Please reset the board.",
    count: (k) => "Segment Count: " + k,
    total: (k, t) => "Total of " + k + " segments and " + t + " triangles",
  };

  /* Number of segments the applet waits for: N-3+3M. */
  const maxSegments = (n, m) => n - 3 + 3 * m;
  /* Number of triangles in a finished picture: N-2+2M. */
  const triangleCount = (n, m) => n - 2 + 2 * m;
  /* Triangles have 3K sides; N boundary sides are counted once, the rest twice. */
  const segmentFromTriangles = (n, m) => (3 * triangleCount(n, m) - n) / 2;

  function clampInt(value, fallback, lo, hi) {
    const v = Number(value);
    if (!Number.isFinite(v)) return fallback;
    return Math.max(lo, Math.min(hi, Math.floor(v)));
  }

  /* A seeded generator keeps a layout reproducible in the logic test. */
  function random(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /*
   * The applet scatters vertices round a circle and puts each interior point
   * at a random fraction of a chord between two non-neighbouring corners. The
   * modern presentation keeps the idea but uses a seeded rotation and a
   * golden-angle spiral, which cannot loop forever when M is large. These are
   * display coordinates only: none of the counts depend on them.
   */
  function makePoints(n, m, seed) {
    const rnd = random(seed);
    const step = (Math.PI * 2) / n;
    let points = null;
    // Points are rounded to whole board units, like the applet's integer
    // java.awt.Points. A layout is accepted only with every point distinct,
    // no three on one line, and every interior point strictly inside the
    // polygon: then every maximal drawing really is a triangulation, which
    // is what the page's counts rely on. The retry loop keeps drawing from
    // the same seeded stream, so a seed still rebuilds the same layout.
    for (let attempt = 0; attempt < 500; attempt++) {
      const turn = rnd() * Math.PI * 2;
      const trial = [];
      for (let i = 0; i < n; i++) {
        const angle = turn + i * step + (rnd() - 0.5) * step * 0.3;
        const radius = 142 + (rnd() - 0.5) * 7;
        trial.push({ x: Math.round(CX + radius * Math.cos(angle)), y: Math.round(CY + radius * Math.sin(angle)) });
      }
      // Keep every interior point inside the polygon for every N: the disc of
      // the smallest centre-to-edge distance lies inside it, with margin.
      let inner = Infinity;
      for (let i = 0; i < n; i++) {
        const a = trial[i], b = trial[(i + 1) % n];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const dist = Math.abs((b.x - a.x) * (CY - a.y) - (b.y - a.y) * (CX - a.x)) / len;
        inner = Math.min(inner, dist);
      }
      for (let j = 0; j < m; j++) {
        const angle = turn * 0.77 + j * 2.399963229728653;
        const radius = 0.82 * inner * Math.sqrt((j + 0.5) / (m || 1));
        trial.push({
          x: Math.round(CX + radius * Math.cos(angle) + (rnd() - 0.5) * 2),
          y: Math.round(CY + radius * Math.sin(angle) + (rnd() - 0.5) * 2),
        });
      }
      points = trial;
      if (layoutOk(trial, n)) return trial;
    }
    return points;
  }

  const cross3 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  function layoutOk(points, n) {
    const seen = new Set();
    for (const p of points) {
      const key = p.x + "," + p.y;
      if (seen.has(key)) return false;
      seen.add(key);
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        for (let k = j + 1; k < points.length; k++) {
          if (cross3(points[i], points[j], points[k]) === 0) return false;
        }
      }
    }
    for (let j = n; j < points.length; j++) {
      for (let i = 0; i < n; i++) {
        const a = points[i], b = points[(i + 1) % n];
        const centreSide = cross3(a, b, { x: CX, y: CY });
        const pSide = cross3(a, b, points[j]);
        if (pSide === 0 || (pSide > 0) !== (centreSide > 0)) return false;
      }
    }
    return true;
  }

  /** The position a new game starts from. Options are clamped to the applet's ranges. */
  function start(options) {
    const o = options || {};
    const n = clampInt(o.n, DEFAULT_N, MIN_N, MAX_N);
    const m = clampInt(o.m, DEFAULT_M, MIN_M, MAX_M);
    const seed = Number.isFinite(o.seed) ? (o.seed >>> 0) : ((Math.random() * 4294967296) >>> 0);
    return { n: n, m: m, seed: seed, points: makePoints(n, m, seed), segments: [] };
  }

  const ordered = (a, b) => (a < b ? [a, b] : [b, a]);

  /** Adjacent corners of the polygon: that line is a side, not a new segment. */
  function isSide(n, a, b) {
    const gap = Math.abs(a - b);
    return (gap === 1 || gap === n - 1) && a < n && b < n;
  }

  function side(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  /**
   * Proper crossing, as TriCountCanvas.SegmentsCross decides it: the applet
   * solves the two line equations (GeoSDoub.Intersect) and requires the
   * intersection to lie strictly inside both segments. That is exactly the
   * straddle test here: each segment's ends lie on opposite sides of the
   * other's line. Segments meeting at an endpoint, parallel segments and
   * touches at a point are not crossings. The check script works the same
   * question out parametrically (0 < t, u < 1) and compares.
   */
  function segmentsCross(a, b, c, d) {
    const s1 = side(a, b, c);
    const s2 = side(a, b, d);
    const s3 = side(c, d, a);
    const s4 = side(c, d, b);
    return s1 !== 0 && s2 !== 0 && s3 !== 0 && s4 !== 0 && (s1 > 0) !== (s2 > 0) && (s3 > 0) !== (s4 > 0);
  }

  function crosses(state, a, b) {
    const p = state.points[a], q = state.points[b];
    for (const [i, j] of state.segments) {
      if (segmentsCross(p, q, state.points[i], state.points[j])) return true;
    }
    return false;
  }

  function has(state, a, b) {
    const [u, v] = ordered(a, b);
    return state.segments.some((d) => d[0] === u && d[1] === v);
  }

  /** The finished picture is reached at exactly the applet's segment count. */
  function result(state) {
    return state.segments.length >= maxSegments(state.n, state.m) ? "done" : null;
  }

  /** Why a segment may or may not be drawn: the applet's refusals, in order. */
  function classify(state, a, b) {
    if (result(state)) return "finished";
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 ||
        a >= state.points.length || b >= state.points.length) return "missing";
    if (a === b) return "same";
    if (crosses(state, a, b)) return "crosses";
    if (isSide(state.n, a, b)) return "side";
    if (has(state, a, b)) return "crosses"; // coincident lines: the applet's NaN path
    return "ok";
  }

  /** Draw a segment; a refused one leaves the position untouched. */
  function add(state, a, b) {
    if (classify(state, a, b) !== "ok") return null;
    return {
      n: state.n, m: state.m, seed: state.seed, points: state.points,
      segments: state.segments.concat([ordered(a, b)]),
    };
  }

  /** Undo the last segment, as the applet's Take back button does. */
  function takeBack(state) {
    if (!state.segments.length) return null;
    return {
      n: state.n, m: state.m, seed: state.seed, points: state.points,
      segments: state.segments.slice(0, -1),
    };
  }

  /** Every pair that could still be drawn, as [a, b] with a < b. */
  function legalMoves(state) {
    const moves = [];
    if (result(state)) return moves;
    for (let a = 0; a < state.points.length; a++) {
      for (let b = a + 1; b < state.points.length; b++) {
        if (classify(state, a, b) === "ok") moves.push([a, b]);
      }
    }
    return moves;
  }

  /** Counts shown on the page, computed from the position as well as the formula. */
  function counts(state) {
    return {
      segments: state.segments.length,
      maxSegments: maxSegments(state.n, state.m),
      triangles: triangleCount(state.n, state.m),
    };
  }

  return {
    MIN_N: MIN_N, MAX_N: MAX_N, MIN_M: MIN_M, MAX_M: MAX_M,
    DEFAULT_N: DEFAULT_N, DEFAULT_M: DEFAULT_M,
    WIDTH: WIDTH, HEIGHT: HEIGHT,
    MESSAGES: MESSAGES,
    start: start,
    maxSegments: maxSegments,
    triangleCount: triangleCount,
    segmentFromTriangles: segmentFromTriangles,
    makePoints: makePoints,
    isSide: isSide,
    segmentsCross: segmentsCross,
    crosses: crosses,
    has: has,
    classify: classify,
    add: add,
    takeBack: takeBack,
    legalMoves: legalMoves,
    result: result,
    counts: counts,
  };
})();

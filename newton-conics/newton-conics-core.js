"use strict";

/*
 * Newton's construction of conics, from Alexander Bogomolny's applet NewtonConics.
 *
 * A point P slides on a line PQ. Two fixed points A and B are the vertices of
 * two pencils: the ray from A through P is turned through a fixed angle, and so
 * is the ray from B through P. Where the two turned rays meet is X. As P moves,
 * X traces a conic through A and B. If both turns are whole half-turns the line
 * AB corresponds to itself and the "conic" collapses onto the given line PQ.
 *
 * This is the geometry and nothing else: no document, no window, no storage.
 * The arithmetic follows NewtonConicsCanvas.Draw: GeoSDoub.Rotate with sign +1,
 * GeoSDoub.Intersect with its |det| < 1 guard, the integer board divisions in
 * init(), the 0..360 integer angle range from NewtonConicsPanel, and the applet's
 * habit of keeping intersection dots only while P (or the whole line) is dragged.
 * The one global is NewtonConicsCore; porting/check-newton-conics.mjs loads it in
 * Node and compares it with a second, literal transcription of the bytecode.
 */
const NewtonConicsCore = (() => {
  const VIEW = { width: 400, height: 300 };   // NewtonConics' own getParameterInfo
  const K = 0.017453292519943295;            // Math.PI / 180, as a Java double
  const ANGLE_MIN = 0;
  const ANGLE_MAX = 360;
  const DEFAULT_A = 30;                       // NewtonConicsCanvas constructor
  const DEFAULT_B = 60;
  const HANDLES = ["A", "B", "P", "Q", "M"];  // M drags the whole line PQ

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clampAngle = (n) => {
    const v = Math.round(Number(n));
    if (!Number.isFinite(v)) return DEFAULT_A;
    return Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, v));
  };

  /** GeoSDoub.Rotate(pivot, point, degrees, +1). */
  function rotate(pivot, point, degrees) {
    const c = Math.cos(degrees * K), s = Math.sin(degrees * K);
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    return { x: pivot.x + c * dx - s * dy, y: pivot.y + s * dx + c * dy };
  }

  /** GeoSDoub.Intersect: Cramer's rule, with the applet's |det| < 1 NaN guard. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** NewtonConicsCanvas.init(): integer board divisions, then the five points. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    const rnd = o.rng || Math.random;
    const sixth = Math.floor(width / 6);      // Java: int / int
    const quarter = Math.floor(height / 4);
    const P = { x: sixth, y: quarter };
    const Q = { x: width + sixth, y: quarter };
    const A = {
      x: width / 2 - rnd() * sixth / 2,
      y: height / 2 + rnd() * quarter / 6,
    };
    const B = {
      x: width / 2 + rnd() * sixth / 2,
      y: height / 2 + rnd() * quarter / 6,
    };
    return {
      width, height, P, Q, A, B,
      angleA: o.angleA === undefined ? DEFAULT_A : clampAngle(o.angleA),
      angleB: o.angleB === undefined ? DEFAULT_B : clampAngle(o.angleB),
      names: false, showAngles: false,
      lineFree: false, dragging: false, trace: [],
    };
  }

  /** A point at fraction t along the fixed line PQ. */
  function pointOnLine(state, t) {
    return {
      x: state.P.x + (state.Q.x - state.P.x) * t,
      y: state.P.y + (state.Q.y - state.P.y) * t,
    };
  }

  /** The two rays of the construction, for any chosen point of the line. */
  function rays(state, u) {
    const P = u || state.P;
    return {
      a: { p: state.A, q: rotate(state.A, P, state.angleA) },
      b: { p: state.B, q: rotate(state.B, P, state.angleB) },
    };
  }

  /** NewtonConicsCanvas.Draw(): turn both rays and intersect them. */
  function compute(state) {
    const r = rays(state);
    return { rayA: r.a, rayB: r.b, X: intersect(r.a.p, r.a.q, r.b.p, r.b.q) };
  }

  /** The other intersections of the same two pencils, as P walks along PQ. */
  function sweep(state, from, to, count) {
    const lo = from === undefined ? 0.08 : from;
    const hi = to === undefined ? 0.92 : to;
    const n = count === undefined ? 48 : Math.max(2, Math.floor(count));
    const out = [];
    for (let i = 0; i <= n; i++) {
      const u = pointOnLine(state, lo + (hi - lo) * i / n);
      const r = rays(state, u);
      const x = intersect(r.a.p, r.a.q, r.b.p, r.b.q);
      if (finite(x)) out.push(copy(x));
    }
    return out;
  }

  /** The applet adds a dot on every repaint while dragging, and clears it after. */
  function withDot(state, x) {
    if (state.dragging) return { ...state, trace: [...state.trace, copy(x)] };
    return x && finite(x) ? { ...state, trace: [copy(x)] } : { ...state, trace: [] };
  }

  /** Move one of the five draggable objects; fixed endpoints keep their height. */
  function move(state, who, p) {
    if (HANDLES.indexOf(who) < 0 || !finite(p)) return state;
    let s = { ...state };
    if (who === "A" || who === "B") {
      s[who] = copy(p);
      s.dragging = false;                      // only dragging P collects a trail
    } else if (who === "P" || who === "Q") {
      s[who] = { x: p.x, y: state[who].y };     // Fix(2): horizontal only
      s.dragging = true;
    } else {
      const mid = pointOnLine(state, 0.5);
      const dx = p.x - mid.x, dy = p.y - mid.y;
      s.P = { x: state.P.x + dx, y: state.P.y + dy };
      s.Q = { x: state.Q.x + dx, y: state.Q.y + dy };
      s.lineFree = true;
      s.dragging = true;
    }
    return withDot(s, compute(s).X);
  }

  /** mousePressed / mouseReleased: the whole line is free only while held. */
  function beginDrag(state, who) {
    if (who === "P" || who === "Q" || who === "M") return { ...state, dragging: true };
    return state;
  }
  function endDrag(state) {
    return { ...state, dragging: false, lineFree: false, trace: [] };
  }

  /** The two PVNumeric spin boxes, both limited to whole degrees 0..360. */
  function setAngles(state, a, b) {
    return { ...state, angleA: clampAngle(a), angleB: clampAngle(b) };
  }
  function setFlag(state, name, on) {
    if (name !== "names" && name !== "showAngles") return state;
    return { ...state, [name]: Boolean(on) };
  }

  /** The presentation helper's full trail: many P positions, no win or loss. */
  function tracePath(state, count) {
    return { ...state, dragging: false, trace: sweep(state, 0.06, 0.94, count || 64) };
  }

  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  function lineDistance(p, a, b) {
    const len = dist(a, b);
    return len ? Math.abs(cross(a, b, p)) / len : Infinity;
  }

  /** Solve A v = b with partial pivoting, for the least-squares conic fit. */
  function solve(A, b) {
    const n = b.length;
    const a = A.map((row, i) => row.concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let pivot = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
      }
      if (Math.abs(a[pivot][col]) < 1e-14) return null;
      [a[col], a[pivot]] = [a[pivot], a[col]];
      for (let r = col + 1; r < n; r++) {
        const f = a[r][col] / a[col][col];
        for (let c = col; c <= n; c++) a[r][c] -= f * a[col][c];
      }
    }
    const v = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = a[i][n];
      for (let j = i + 1; j < n; j++) sum -= a[i][j] * v[j];
      v[i] = sum / a[i][i];
    }
    return v;
  }

  /**
   * Least-squares a x² + b xy + c y² + d x + e y + 1 = 0, with coordinates
   * centred and scaled so a 400 by 300 board stays well conditioned.
   */
  function fitConic(points) {
    const pts = points.filter(finite);
    if (pts.length < 6) return null;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const sc = Math.max(1, ...pts.map((p) => Math.hypot(p.x - cx, p.y - cy)));
    const rows = pts.map((p) => {
      const x = (p.x - cx) / sc, y = (p.y - cy) / sc;
      return [x * x, x * y, y * y, x, y, -1];
    });
    const A = Array.from({ length: 5 }, (_, i) =>
      Array.from({ length: 5 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
    const b = Array.from({ length: 5 }, (_, i) => rows.reduce((s, r) => s + r[i] * r[5], 0));
    const v = solve(A, b);
    if (!v) return null;
    const [aa, bb, cc, dd, ee] = v;
    const measure = (p) => {
      const x = (p.x - cx) / sc, y = (p.y - cy) / sc;
      const f = aa * x * x + bb * x * y + cc * y * y + dd * x + ee * y + 1;
      const gx = 2 * aa * x + bb * y + dd, gy = bb * x + 2 * cc * y + ee;
      return Math.abs(f) / (Math.hypot(gx, gy) || 1) * sc;
    };
    let maxResidual = 0;
    for (const p of pts) maxResidual = Math.max(maxResidual, measure(p));
    return { maxResidual, discriminant: bb * bb - 4 * aa * cc, distanceTo: measure };
  }

  /** The page's claim, checked on the trail the player can actually see. */
  function classify(state) {
    const pts = state.trace.filter((p) => finite(p) &&
      Math.abs(p.x) <= 4 * state.width && Math.abs(p.y) <= 4 * state.height);
    /* A line is unchanged by a half turn: when both angles are multiples of
       180°, AB corresponds to itself and the intersections stay at P. */
    if (state.angleA % 180 === 0 && state.angleB % 180 === 0) {
      let maxResidual = 0;
      for (const p of pts) maxResidual = Math.max(maxResidual, lineDistance(p, state.P, state.Q));
      return {
        kind: "line", degenerate: true, passes: pts.length >= 4 && maxResidual < 0.5,
        maxResidual, throughA: Infinity, throughB: Infinity, count: pts.length,
      };
    }
    const fit = fitConic(pts);
    const throughA = fit ? fit.distanceTo(state.A) : Infinity;
    const throughB = fit ? fit.distanceTo(state.B) : Infinity;
    return {
      kind: "conic", degenerate: false,
      passes: Boolean(fit && pts.length >= 8 && fit.maxResidual < 0.5 &&
        throughA < 0.5 && throughB < 0.5),
      maxResidual: fit ? fit.maxResidual : Infinity,
      throughA, throughB,
      discriminant: fit ? fit.discriminant : NaN,
      count: pts.length,
    };
  }

  /** A short sentence for #status; there are no win or lose messages. */
  function describe(state) {
    const x = compute(state).X;
    const where = finite(x)
      ? `The crossing is at (${Math.round(x.x)}, ${Math.round(x.y)}).`
      : "The two turned rays are parallel here; the crossing is off the board.";
    return `${where} Angle A ${state.angleA}°, angle B ${state.angleB}°. ${state.trace.length} points in the trail.`;
  }

  /** Plain board data for the player's record and the tutor. */
  function position(state) {
    return {
      P: copy(state.P), Q: copy(state.Q), A: copy(state.A), B: copy(state.B),
      angleA: state.angleA, angleB: state.angleB,
      names: state.names, showAngles: state.showAngles,
      trace: state.trace.slice(-24).map(copy),
    };
  }

  function legalMoves() { return HANDLES.slice(); }
  function result() { return null; }             // an illustration: no win, no loss

  return {
    VIEW, K, ANGLE_MIN, ANGLE_MAX, DEFAULT_A, DEFAULT_B, HANDLES,
    start, pointOnLine, rays, rotate, intersect, compute, sweep, move,
    beginDrag, endDrag, setAngles, setFlag, tracePath, withDot,
    fitConic, classify, describe, position, legalMoves, result,
    copy, finite, dist, lineDistance, clampAngle,
  };
})();

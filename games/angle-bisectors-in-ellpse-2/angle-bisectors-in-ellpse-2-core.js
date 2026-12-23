"use strict";

/*
 * Angle Bisectors in Ellipse II — the geometry behind the illustration.
 *
 * A and B are points on an ellipse with foci E and F. The tangents at A and B
 * meet in S. The claim shown is angle ASE = angle BSF: at S, the two tangent
 * lines are equally inclined to the lines to the foci. A second, outer ellipse
 * through S with the same foci explains it: its tangent at S makes equal
 * angles with SA and SB, and equal angles with SE and SF.
 *
 * The one idea the code relies on: an ellipse is a stretched circle. A tangent
 * to the unit circle at the stretched point, stretched back, is the tangent to
 * the ellipse. The outer ellipse has semi-major axis (|SE| + |SF|) / 2 along
 * the focal axis and the same focal distance as the inner ellipse, so the two
 * ellipses are confocal and S lies on the outer one by construction.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, AngleBisectorsInEllpse2Core, so the page loads it with
 * a plain <script> and porting/check-angle-bisectors-in-ellpse-2.mjs loads it
 * in Node. The position is plain data; functions return new values and never
 * change what they are given.
 */
const AngleBisectorsInEllpse2Core = (() => {
  const EPS = 1e-9;
  const VIEW = { width: 400, height: 300 };
  /* The two angles passed to EllipseAt when the diagram starts. */
  const START_ANGLES = [-2.356194490192345, -1.4279966607226333];
  const POINT_NAMES = ["A", "B"];

  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const copy = (p) => ({ x: p.x, y: p.y });
  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Centre, the reference point 200 right of it, and the signed semi-axes. */
  function ellipseFrom(V) {
    const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
    return {
      center,
      inf: { x: center.x + 200, y: center.y },
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** The four corners of the rectangle with centre c and semi-axes a, b. */
  function rectCorners(c, a, b) {
    return [
      { x: c.x - a, y: c.y + b },
      { x: c.x + a, y: c.y + b },
      { x: c.x + a, y: c.y - b },
      { x: c.x - a, y: c.y - b },
    ];
  }

  /** EllipseAt(t): centre + (A cos t, B sin t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** FindOrientation(a,b,c): +1 for one side of a->b, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** ComputeSignedAngle(a,b,c), used when a dragged point is put back on the ellipse. */
  function signedAngle(a, b, c) {
    const cosv = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    const angle = Math.acos(clampNum(cosv, -1, 1));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** KeepOnEllipse: slide a dragged point back onto the ellipse. */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  function keepAllOnEllipse(e, points) {
    return points.map((p) => keepOnEllipse(e, p));
  }

  /**
   * MaintainRect: the dragged rectangle corner is mirrored across the centre
   * lines, so the ellipse centre never moves and only its semi-axes change.
   */
  function maintainRect(V, index, p) {
    const center = ellipseFrom(V).center;
    const dx = center.x - p.x, dy = center.y - p.y;
    const v = V.map(copy);
    v[index] = copy(p);
    const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
    if (index === 0) {
      set(1, center.x + dx, center.y - dy);
      set(2, center.x + dx, center.y + dy);
      set(3, center.x - dx, center.y + dy);
    } else if (index === 1) {
      set(0, center.x + dx, center.y - dy);
      set(2, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y + dy);
    } else if (index === 2) {
      set(0, center.x + dx, center.y + dy);
      set(1, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y - dy);
    } else if (index === 3) {
      set(0, center.x - dx, center.y + dy);
      set(1, center.x + dx, center.y + dy);
      set(2, center.x + dx, center.y - dy);
    }
    return v;
  }

  const line = (p, q) => ({ p: copy(p), q: copy(q) });

  /**
   * Intersect of two lines through point pairs, by Cramer's rule. A
   * determinant below 1 in absolute value means (nearly) parallel lines and
   * gives a NaN point, exactly the guard used for tangent intersections.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = b1 * a2 - b2 * a1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
  }

  const intersectLines = (l, m) => intersect(l.p, l.q, m.p, m.q);

  /** The tangent-direction point for a point u on the 1000-unit circle. */
  function circleTangent(u) {
    const len = dist(u, { x: 0, y: 0 });
    if (Math.abs(len - 1000) > 1) return null;
    return { x: u.x + u.y, y: u.y - u.x };
  }

  /** TangentAt(p): stretch p to the circle, take its tangent point, stretch back. */
  function tangentAt(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return null;
    const u = {
      x: ((p.x - e.center.x) / e.A) * 1000,
      y: ((p.y - e.center.y) / e.B) * 1000,
    };
    const t = circleTangent(u);
    if (!t) return null;
    const q = {
      x: e.center.x + (t.x * e.A) / 1000,
      y: e.center.y + (t.y * e.B) / 1000,
    };
    return line(p, q);
  }

  /** Foci(e): the two foci, negative major direction first. Null if not real. */
  function foci(e) {
    const aa = Math.abs(e.A), bb = Math.abs(e.B);
    const major = aa > bb ? aa : bb;
    const minor = aa > bb ? bb : aa;
    const alongX = aa > bb;
    const c = Math.sqrt(major * major - minor * minor);
    if (Number.isNaN(c)) return null;
    if (alongX) {
      return [
        { x: e.center.x - c, y: e.center.y },
        { x: e.center.x + c, y: e.center.y },
      ];
    }
    return [
      { x: e.center.x, y: e.center.y - c },
      { x: e.center.x, y: e.center.y + c },
    ];
  }

  /** Angle at v between the rays to p and q, in radians in [0, PI]. */
  function angleAt(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (!nu || !nv) return NaN;
    return Math.acos(clampNum((ux * vx + uy * vy) / (nu * nv), -1, 1));
  }

  /** The smaller angle between the two lines v-p and v-q, in [0, PI/2]. */
  function lineAngleAt(v, p, q) {
    const a = angleAt(v, p, q);
    return Number.isFinite(a) ? Math.min(a, Math.PI - a) : NaN;
  }

  function distToLine(p, a, b) {
    const len = dist(a, b);
    if (len < EPS) return Infinity;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  /**
   * The whole picture from a position: inner ellipse, its two tangents and
   * their meeting point S, the foci E and F, the confocal outer ellipse
   * through S, its tangent at S, and every angle the picture marks.
   * S is null when the tangents are parallel or the construction breaks down.
   */
  function compute(state) {
    const e = ellipseFrom(state.V);
    const A = copy(state.P[0]), B = copy(state.P[1]);
    const tangents = [tangentAt(e, A), tangentAt(e, B)];
    const raw = tangents[0] && tangents[1] ? intersectLines(tangents[0], tangents[1]) : { x: NaN, y: NaN };
    const S = Number.isFinite(raw.x) && Number.isFinite(raw.y) ? raw : null;

    let f = foci(e);
    const fociRaw = f ? [copy(f[0]), copy(f[1])] : null;
    let E = f ? f[0] : null, F = f ? f[1] : null;
    let swapped = false;
    let s = NaN, outer = null, tangentOuter = null, hintRays = null;

    if (S && f) {
      s = (dist(S, f[0]) + dist(S, f[1])) / 2;
      let outerA, outerB;
      if (e.A > e.B) {
        outerB = Math.sqrt(s * s - e.A * e.A + e.B * e.B);
        outerA = s;
      } else {
        outerA = Math.sqrt(s * s + e.A * e.A - e.B * e.B);
        outerB = s;
        const tmp = E; E = F; F = tmp;
        swapped = true;
      }
      if (Number.isFinite(outerA) && Number.isFinite(outerB)) {
        outer = ellipseFrom(rectCorners(e.center, outerA, outerB));
        tangentOuter = tangentAt(outer, S);
        if (tangentOuter) {
          /* Two points on the outer tangent line, one on each side of S,
             made the way the picture makes them: S plus and minus the
             line's direction vector. The first is swapped to lie on A's
             side (angle to SA at most a right angle). */
          const dx = tangentOuter.p.x - tangentOuter.q.x;
          const dy = tangentOuter.p.y - tangentOuter.q.y;
          let first = { x: S.x + dx, y: S.y + dy };
          let second = { x: S.x - dx, y: S.y - dy };
          if (angleAt(S, first, A) > Math.PI / 2) {
            const tmp = first; first = second; second = tmp;
          }
          hintRays = [first, second];
        }
      }
    }

    const angles = { ASE: NaN, BSF: NaN, ASF: NaN, BSE: NaN, hintA: NaN, hintB: NaN,
      tangentSA: NaN, tangentSB: NaN, tangentSE: NaN, tangentSF: NaN };
    if (S && E && F) {
      angles.ASE = angleAt(S, A, E);
      angles.BSF = angleAt(S, B, F);
      angles.ASF = angleAt(S, A, F);
      angles.BSE = angleAt(S, B, E);
      if (tangentOuter) {
        angles.tangentSA = lineAngleAt(S, tangentOuter.q, A);
        angles.tangentSB = lineAngleAt(S, tangentOuter.q, B);
        angles.tangentSE = lineAngleAt(S, tangentOuter.q, E);
        angles.tangentSF = lineAngleAt(S, tangentOuter.q, F);
      }
      if (hintRays) {
        angles.hintA = angleAt(S, hintRays[0], A);
        angles.hintB = angleAt(S, hintRays[1], B);
      }
    }

    return {
      ellipse: e, A, B, tangents, S, rawS: raw,
      fociRaw, E, F, swapped, s, outer, tangentOuter, hintRays, angles,
    };
  }

  /** The starting diagram on a 400x300 board. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    if (o.V && o.P) {
      return {
        view: { width, height }, V: o.V.map(copy), P: o.P.map(copy),
        names: o.names === undefined ? true : !!o.names,
        statement: !!o.statement, hint: !!o.hint, explored: false,
      };
    }
    const cx = width / 2, cy = height / 2;
    const V = rectCorners({ x: cx, y: cy }, width / 5, height / 5);
    const e = ellipseFrom(V);
    return {
      view: { width, height }, V,
      P: START_ANGLES.map((t) => pointAt(e, t)),
      names: true, statement: false, hint: false, explored: false,
    };
  }

  function clamp(p, state) {
    const view = (state && state.view) || VIEW;
    return {
      x: Math.max(6, Math.min(view.width - 6, p.x)),
      y: Math.max(6, Math.min(view.height - 6, p.y)),
    };
  }

  /**
   * A rectangle corner may not be dragged within 10 units of either centre
   * line (figures are integers there, so 11 in board units here), and it
   * stays on its own side of both lines: a corner is never dragged across
   * the centre, so the signed semi-axes keep their starting signs.
   */
  function clampCorner(p, state, index) {
    const q = clamp(p, state);
    const e = ellipseFrom(state.V);
    const dx = q.x - e.center.x, dy = q.y - e.center.y;
    const corner = Number.isInteger(index) && state.V[index] ? state.V[index] : null;
    const sx = corner ? (corner.x - e.center.x < 0 ? -1 : 1) : (dx < 0 ? -1 : 1);
    const sy = corner ? (corner.y - e.center.y < 0 ? -1 : 1) : (dy < 0 ? -1 : 1);
    return {
      x: e.center.x + sx * Math.max(11, Math.abs(dx)),
      y: e.center.y + sy * Math.max(11, Math.abs(dy)),
    };
  }

  /** Move one named handle: V0..V3 reshape the ellipse, A and B slide on it. */
  function move(state, name, p) {
    const next = {
      view: { ...state.view }, V: state.V.map(copy), P: state.P.map(copy),
      names: state.names, statement: state.statement,
      hint: state.hint, explored: state.explored,
    };
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return next;
    if (name[0] === "V") {
      const index = Number(name.slice(1));
      if (!Number.isInteger(index) || index < 0 || index > 3) return next;
      next.V = maintainRect(next.V, index, p);
      next.P = keepAllOnEllipse(ellipseFrom(next.V), next.P);
    } else {
      const index = POINT_NAMES.indexOf(name);
      if (index < 0) return next;
      next.P[index] = keepOnEllipse(ellipseFrom(next.V), p);
    }
    return next;
  }

  /** The claims the picture makes, measured on the current diagram. */
  function claims(state) {
    const g = compute(state);
    const scale = Math.max(1, Math.abs(g.ellipse.A), Math.abs(g.ellipse.B),
      g.S ? dist(g.S, g.ellipse.center) : 0);
    const tol = 1e-6 * scale;
    const tolAng = 1e-6;
    const closeAng = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolAng;
    const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

    const onEllipse = (el, p) => el && finite(p) &&
      Math.abs(((p.x - el.center.x) / el.A) ** 2 + ((p.y - el.center.y) / el.B) ** 2 - 1) < 1e-6;

    let tangentsTouch = Boolean(g.tangents[0] && g.tangents[1]);
    if (tangentsTouch) {
      const touch = (el, p, l) => [l.p, l.q].every((q) =>
        Math.abs(((p.x - el.center.x) * (q.x - el.center.x)) / (el.A * el.A) +
          ((p.y - el.center.y) * (q.y - el.center.y)) / (el.B * el.B) - 1) < 1e-5);
      tangentsTouch = touch(g.ellipse, g.A, g.tangents[0]) && touch(g.ellipse, g.B, g.tangents[1]);
    }

    const sOnBothTangents = Boolean(g.S && g.tangents[0] && g.tangents[1]) &&
      distToLine(g.S, g.tangents[0].p, g.tangents[0].q) < tol &&
      distToLine(g.S, g.tangents[1].p, g.tangents[1].q) < tol;

    let sameFoci = false;
    if (g.outer && g.fociRaw) {
      const of = foci(g.outer);
      if (of) {
        sameFoci = [0, 1].every((i) => [0, 1].some((j) =>
          dist(of[i], g.fociRaw[j]) < tol * 10));
      }
    }

    const hintOrOuter = Boolean(g.tangentOuter && g.outer);
    return {
      valid: Boolean(g.S && g.E && g.F && g.outer && g.tangentOuter),
      tangentsTouch,
      onInnerEllipse: onEllipse(g.ellipse, g.A) && onEllipse(g.ellipse, g.B),
      sOnBothTangents,
      statementEqual: closeAng(g.angles.ASE, g.angles.BSF),
      swappedPairEqual: closeAng(g.angles.ASF, g.angles.BSE),
      hintEqual: closeAng(g.angles.hintA, g.angles.hintB),
      tangentToTangentsEqual: closeAng(g.angles.tangentSA, g.angles.tangentSB),
      tangentToFociEqual: closeAng(g.angles.tangentSE, g.angles.tangentSF),
      outerThroughS: onEllipse(g.outer, g.S),
      outerConfocal: sameFoci,
      outerSemiMajorIsS: Boolean(g.outer) && Number.isFinite(g.s) &&
        Math.abs(Math.max(Math.abs(g.outer.A), Math.abs(g.outer.B)) - g.s) <= tol * 10,
      hintOrOuter,
      geometry: g,
    };
  }

  const deg = (r) => (Number.isFinite(r) ? (r * 180 / Math.PI).toFixed(1) + "°" : "—");

  /** Status text for the illustration; no win or loss is possible. */
  function describe(state) {
    const g = compute(state);
    if (!g.S) {
      return "The two tangents are parallel here, so they never meet. Drag A or B along the ellipse.";
    }
    return `Angle ASE is ${deg(g.angles.ASE)} and angle BSF is ${deg(g.angles.BSF)}. ` +
      "Drag A, B or a corner, then check the angles.";
  }

  /** The position handed to Track, in board units. */
  function position(state) {
    const g = compute(state);
    return {
      V: state.V.map(copy), P: state.P.map(copy),
      ellipse: g.ellipse, outer: g.outer, S: g.S, E: g.E, F: g.F,
      names: state.names, statement: state.statement,
      hint: state.hint, explored: state.explored,
    };
  }

  /** An illustration cannot be won or lost. */
  function result(/* state */) {
    return null;
  }

  return {
    EPS, VIEW, START_ANGLES, POINT_NAMES,
    ellipseFrom, rectCorners, pointAt, orientation, signedAngle,
    keepOnEllipse, keepAllOnEllipse, maintainRect,
    line, intersect, intersectLines, circleTangent, tangentAt, foci,
    angleAt, lineAngleAt, distToLine, compute,
    start, clamp, clampCorner, move, claims, describe, position, result,
    deg,
  };
})();

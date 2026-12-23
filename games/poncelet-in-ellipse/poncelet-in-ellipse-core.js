"use strict";

/*
 * Poncelet in Ellipse — the geometry behind Alexander Bogomolny's Java applet
 * PonceletInEllipse (cut-the-knot.org/Curriculum/Geometry/PonceletInEllipse.shtml;
 * the live page keeps the essay but no longer embeds the applet).
 *
 * The applet draws a red ellipse Γ from the four draggable corners V of a
 * rectangle and a blue ellipse γ inside it. A gap Λ (its scrollbar, 10..360,
 * starting at 40) shrinks γ's bounding rectangle on both sides: γ's semi-axes
 * are |A|-Λ and |B|-Λ. A solid point T on Γ is the first vertex. "Add tangent"
 * takes the last vertex p, finds the tangent from p to γ chosen by
 * FindOrientation(centre, p, touch) == 1, cuts that line with Γ and keeps the
 * intersection that is not p (Other's one-pixel test). Thus a chain of sides
 * wraps around γ. When the last vertex returns to T the polygon closes, and
 * Poncelet's porism says the same closure then works from every starting
 * point. The porism test in porting/check-poncelet-in-ellipse.mjs verifies this
 * at the closing gaps Λ≈57.0815 (triangle) and Λ≈33.5778 (quadrilateral).
 *
 * Logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * arithmetic follows the bytecode literally: CTKEllipse (V, EllipseAt,
 * EllipseUpdated, MaintainRect, KeepOnEllipse, TangentFrom, Intersect, Foci),
 * GeoSDoub (FindOrientation, ComputeSignedAngle) and the canvas's Compute,
 * AddTangent, RecomputeTangents, Other and GetLineCoefs.
 */

const PonceletInEllipseCore = (() => {
  const VIEW = { width: 400, height: 300 };
  const LAMBDA = { min: 10, max: 360, start: 40 };
  const START_ANGLE = -2.356194490192345;      // init(): EllipseAt(-3π/4)
  const OTHER_GAP = 1;                         // Other(): Dist > 1
  const CENTRE_GUARD = 10;                      // PointIsGood
  const EPS = 1e-9;
  const CORNER_NAMES = ["V0", "V1", "V2", "V3"];
  const ACTIONS = ["add", "add5", "remove", "removeAll", "reset"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** CTKEllipse(MoveablePoint[]) and EllipseUpdated. */
  function ellipseFrom(V) {
    const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
    return {
      center,
      inf: { x: center.x + 200, y: center.y },   // CTKEllipse.Inf
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function orientation(a, b, c) {
    return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle, used by CTKEllipse.KeepOnEllipse. */
  function signedAngle(a, b, c) {
    const cosine = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    const angle = Math.acos(clamp(cosine, -1, 1));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** CTKEllipse.KeepOnEllipse: slide a dragged dot back onto the ellipse. */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    /* The applet builds centre+u before taking the signed angle. */
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  /** CTKEllipse.MaintainRect: the other three corners mirror about the centre. */
  function maintainRect(V, index, p) {
    const center = ellipseFrom(V).center;
    const dx = center.x - p.x, dy = center.y - p.y;
    const v = V.map(copy);
    v[index] = copy(p);                     // UpdateLocation moved this corner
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

  /** CTKEllipse.Foci: on the major axis, c² = max(A,B)² - min(A,B)². */
  function foci(e) {
    const a = Math.abs(e.A), b = Math.abs(e.B);
    const hi = Math.max(a, b), lo = Math.min(a, b);
    const c = Math.sqrt(hi * hi - lo * lo);
    if (Number.isNaN(c)) return null;
    const { x, y } = e.center;
    return a > b ? [{ x: x - c, y }, { x: x + c, y }]
                 : [{ x, y: y - c }, { x, y: y + c }];
  }

  /** PonceletInEllipseCanvas.Compute: the four corners of γ from the gap Λ. */
  function innerRectangle(e, lambda) {
    const { x: cx, y: cy } = e.center;
    const a = Math.abs(e.A), b = Math.abs(e.B);
    return [
      { x: cx - a + lambda, y: cy + b - lambda },
      { x: cx + a - lambda, y: cy + b - lambda },
      { x: cx + a - lambda, y: cy - b + lambda },
      { x: cx - a + lambda, y: cy - b + lambda },
    ];
  }

  /** ConvertRect + RectsIntesect: γ must sit strictly inside Γ's box. */
  function bounds(points) {
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }

  function rectContains(outer, inner) {
    return inner.width > 0 && inner.height > 0 &&
      inner.x >= outer.x && inner.y >= outer.y &&
      inner.x + inner.width <= outer.x + outer.width &&
      inner.y + inner.height <= outer.y + outer.height;
  }

  /**
   * CTKEllipse.TangentFrom(p): map p into the circle of radius 1000, take the
   * two tangent points there, and pick the one with FindOrientation == 1.
   * The analytic tangent points satisfy t·u = R² and |t| = R, the same pair
   * GeoSDoub.Intersect(circle, circle) finds in the applet.
   */
  function tangentFrom(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return null;
    const R = 1000;
    const u = { x: (p.x - e.center.x) / e.A * R, y: (p.y - e.center.y) / e.B * R };
    const d2 = u.x * u.x + u.y * u.y;
    if (!(d2 > R * R)) return null;             // p on or inside γ: no tangent
    const s = R * Math.sqrt(d2 - R * R) / d2;
    const base = { x: u.x * R * R / d2, y: u.y * R * R / d2 };
    const perp = { x: -u.y * s, y: u.x * s };
    const candidates = [
      { x: e.center.x + e.A * (base.x + perp.x) / R,
        y: e.center.y + e.B * (base.y + perp.y) / R },
      { x: e.center.x + e.A * (base.x - perp.x) / R,
        y: e.center.y + e.B * (base.y - perp.y) / R },
    ];
    return orientation(e.center, p, candidates[0]) === 1
      ? candidates[0] : candidates[1];
  }

  /** PonceletInEllipseCanvas.GetLineCoefs: a*x + b*y + c = 0 through p and q. */
  function lineCoefs(p, q) {
    const a = q.y - p.y;
    const b = p.x - q.x;
    return [a, b, -p.x * a + p.y * (q.x - p.x)];
  }

  /**
   * CTKEllipse.Intersect(a,b,c): cut Γ with that line in normalized circle
   * coordinates. The applet scales to radius 1000; the unit circle is the
   * same calculation and avoids needless growth of the numbers.
   */
  function intersectLineEllipse(e, a, b, c) {
    const u = a * e.A, v = b * e.B;
    const w = a * e.center.x + b * e.center.y + c;
    const den = u * u + v * v;
    if (!den) return null;
    const foot = { x: -w * u / den, y: -w * v / den };
    const d2 = w * w / den;
    if (d2 > 1) return null;                    // GeoSDoub.Intersect gives null
    const h = Math.sqrt(Math.max(0, 1 - d2));
    const len = Math.sqrt(den);
    const dir = { x: -v / len, y: u / len };
    return [
      { x: e.center.x + e.A * (foot.x + h * dir.x),
        y: e.center.y + e.B * (foot.y + h * dir.y) },
      { x: e.center.x + e.A * (foot.x - h * dir.x),
        y: e.center.y + e.B * (foot.y - h * dir.y) },
    ];
  }

  /** Other(): the crossing that is not the vertex we started from. */
  function other(points, p) {
    return dist(points[0], p) > OTHER_GAP ? points[0] : points[1];
  }

  /** AddTangent's one step of the traverse. */
  function nextVertex(B, S, p) {
    const touch = tangentFrom(S, p);
    if (!touch) return null;
    const hits = intersectLineEllipse(B, ...lineCoefs(p, touch));
    if (!hits) return null;
    return other(hits, p);
  }

  /** The opening picture: Γ's box from Java int division, T at init's angle. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : VIEW.width;
    const height = Number.isFinite(o.height) ? o.height : VIEW.height;
    const cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    const a = Math.trunc(width / 3), b = Math.trunc(height / 3);
    let V = [
      { x: cx - a, y: cy + b }, { x: cx + a, y: cy + b },
      { x: cx + a, y: cy - b }, { x: cx - a, y: cy - b },
    ];
    if (o.V && o.V.length === 4 && o.V.every(finite)) V = o.V.map(copy);
    const lambda = Number.isFinite(o.lambda)
      ? clamp(o.lambda, LAMBDA.min, LAMBDA.max) : LAMBDA.start;
    const B = ellipseFrom(V);
    const T = finite(o.T) ? keepOnEllipse(B, o.T) : pointAt(B, START_ANGLE);
    const s = {
      view: { width, height }, V, T, lambda,
      P: [copy(T)], explored: false, moves: 0,
    };
    return s;
  }

  /** RecomputeTangents(): keep the count, rebuild every side from T. */
  function recompute(state) {
    const g = geometry(state);
    const P = [copy(state.T)];
    for (let i = 1; i < state.P.length; i++) {
      const next = nextVertex(g.B, g.S, P[P.length - 1]);
      if (!next || !finite(next)) break;
      P.push(next);
    }
    return P;
  }

  /** Everything the page needs to draw and read a position. */
  function geometry(state) {
    const B = ellipseFrom(state.V);
    const innerV = innerRectangle(B, state.lambda);
    const S = ellipseFrom(innerV);
    const nested = rectContains(bounds(state.V), bounds(innerV));
    const noTangents = !nested;                 // Compute()'s flag
    const touch = [];
    for (let i = 1; i < state.P.length; i++) {
      const t = tangentFrom(S, state.P[i - 1]);
      if (finite(t)) touch.push(t);
    }
    const sides = touch.length;
    const closed = state.P.length > 2 && sides === state.P.length - 1 &&
      finite(state.P[state.P.length - 1]) &&
      dist(state.P[state.P.length - 1], state.T) <= 1.5;
    return {
      B, S, innerV, foci: foci(B), nested, noTangents,
      vertices: state.P.map(copy), touch, sides, closed,
      closure: finite(state.P[state.P.length - 1])
        ? dist(state.P[state.P.length - 1], state.T) : Infinity,
    };
  }

  /** The handles and buttons the illustration accepts. */
  function legalMoves(state) {
    return [
      ...CORNER_NAMES.map((name, i) => ({ type: "handle", name,
        point: state.V[i] })),
      { type: "handle", name: "T", point: state.T },
      ...ACTIONS.map((name) => ({ type: name })),
      { type: "lambda", value: state.lambda },
    ];
  }

  /**
   * Move a handle, press a button, or set the gap: move(state, name, arg).
   * A {type, point|value} descriptor is accepted too. Null means refused.
   */
  function move(state, name, arg) {
    if (name && typeof name === "object") {
      arg = name.point !== undefined ? name.point
        : name.value !== undefined ? name.value : undefined;
      name = name.type;
    }
    if (!name) return null;
    const next = {
      view: { ...state.view }, V: state.V.map(copy), T: copy(state.T),
      lambda: state.lambda, P: state.P.map(copy),
      explored: state.explored, moves: state.moves + 1,
    };

    if (name === "reset") {
      return { ...start({ width: state.view.width, height: state.view.height,
        lambda: state.lambda }), moves: state.moves + 1 };
    }
    if (name === "lambda") {
      const value = arg;
      if (!Number.isFinite(value)) return null;
      next.lambda = clamp(value, LAMBDA.min, LAMBDA.max);
      next.P = recompute(next);
      next.explored = true;
      return next;
    }
    if (ACTIONS.includes(name)) {
      if (name === "removeAll") {
        next.P = [copy(next.T)];
      } else if (name === "remove") {
        if (next.P.length <= 2) return null;       // Remove stays disabled
        next.P.pop();
      } else {
        const times = name === "add5" ? 5 : 1;
        for (let k = 0; k < times; k++) {
          const g = geometry(next);
          if (g.noTangents) break;                 // AddTangent's guard
          const p = nextVertex(g.B, g.S, next.P[next.P.length - 1]);
          if (!p || !finite(p)) break;             // Intersect gave null
          next.P.push(p);
        }
      }
      next.explored = true;
      return next;
    }

    /* A handle drag: V0..V3 mirror, T slides back onto Γ. */
    const point = arg;
    if (!finite(point)) return null;
    const B = ellipseFrom(state.V);
    if (name[0] === "V") {
      const i = Number(name.slice(1));
      if (!CORNER_NAMES.includes(name)) return null;
      if (Math.abs(point.x - B.center.x) <= CENTRE_GUARD &&
          Math.abs(point.y - B.center.y) <= CENTRE_GUARD) return null;
      next.V = maintainRect(next.V, i, point);
      next.T = keepOnEllipse(ellipseFrom(next.V), next.T);
    } else if (name === "T") {
      next.T = keepOnEllipse(B, point);
    } else {
      return null;
    }
    next.P = recompute(next);                     // EllipseChanged / drag
    next.explored = true;
    return next;
  }

  /** Independent checks of the page's geometric claims on the current picture. */
  function claims(state, previous) {
    const g = geometry(state, previous);
    const scale = Math.max(1, Math.abs(g.B.A), Math.abs(g.B.B),
      Math.abs(g.B.center.x), Math.abs(g.B.center.y));
    const tol = 1e-6 * scale;
    const onEllipse = (e, p) => finite(p) &&
      Math.abs(((p.x - e.center.x) / e.A) ** 2 +
               ((p.y - e.center.y) / e.B) ** 2 - 1) < 1e-6;
    const verticesOnOuter = g.vertices.every((p) => onEllipse(g.B, p));
    const tangentsTouchInner = g.touch.length === g.sides &&
      g.touch.every((t) => onEllipse(g.S, t));
    return {
      geometry: g, tol, verticesOnOuter, tangentsTouchInner,
      nested: g.nested, closed: g.closed, closure: g.closure,
      /* The porism is about closure from every start, tested in check-*.mjs. */
      porism: g.closed && verticesOnOuter && tangentsTouchInner,
    };
  }

  /** What the status line says; there is no win or loss in an illustration. */
  function describe(state) {
    const g = geometry(state);
    if (g.noTangents) {
      return "The small ellipse is no longer inside the big one, so no tangent can be drawn. Lower the gap slider.";
    }
    if (g.closed) {
      return `The chain closed into a ${g.sides === 3 ? "triangle" :
        g.sides === 4 ? "quadrilateral" : g.sides + "-gon"} after ${g.sides} sides. Drag the solid point: it closes again.`;
    }
    if (g.sides === 0) {
      return "Press Add tangent to start a chain around the small ellipse.";
    }
    return `${g.sides} side${g.sides === 1 ? "" : "s"} drawn. Move the gap slider until the last corner meets the solid point, then drag that point.`;
  }

  /** Plain position for the player's record and the tutor. */
  function position(state) {
    const g = geometry(state);
    return {
      view: { ...state.view }, V: state.V.map(copy),
      T: copy(state.T), lambda: state.lambda,
      P: state.P.map(copy),
      innerV: g.innerV.map(copy),
      touch: g.touch.map(copy),
      foci: g.foci ? g.foci.map(copy) : null,
      sides: g.sides, closed: g.closed, closure: g.closure,
      nested: g.nested, noTangents: g.noTangents,
      explored: state.explored, moves: state.moves,
    };
  }

  /** An illustration is done once explored, never won or lost. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    VIEW, LAMBDA, START_ANGLE, OTHER_GAP, CENTRE_GUARD, EPS,
    CORNER_NAMES, ACTIONS,
    copy, dist, sqDist, finite, clamp,
    ellipseFrom, pointAt, orientation, signedAngle, keepOnEllipse,
    maintainRect, foci, innerRectangle, bounds, rectContains,
    tangentFrom, lineCoefs, intersectLineEllipse, other, nextVertex,
    start, geometry, recompute, legalMoves, move, claims, describe,
    position, result,
  };
})();

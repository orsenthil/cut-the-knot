"use strict";

/*
 * Ellipse Descrates — Descartes' picture of a point on an ellipse.
 *
 * An ellipse is fixed by the four corners of its bounding rectangle V0..V3,
 * with centre O and half-axes a and b. Two auxiliary circles are drawn about
 * O: the major circle of radius a and the minor circle of radius b. For a
 * point P = (a cos t, b sin t) on the ellipse (coordinates measured from O),
 * the point A on the major circle straight above or below P and the point B
 * on the minor circle level with P are
 *
 *   A = (a cos t, a sin t),   B = (b cos t, b sin t),
 *
 * so P is built from the two circles' coordinates: P = (A.x, B.y). The
 * triangle ABP is right-angled at P, its hypotenuse AB has midpoint M, and
 * M is also the centre of the circumscribed circle: MA = MB = MP.
 *
 * Turning on conjugate diameters rotates A and B by a quarter turn about O to
 * A' and B', and reads off Q = (A'.x, B'.y) = (-a sin t, b cos t), the point
 * of the ellipse a quarter turn further round the parameter. PP' and QQ' are
 * the conjugate diameters: parallel chords along one have their midpoints on
 * the other.
 *
 * The code follows the construction step by step: cut the vertical through P
 * by the major circle and keep the cut nearer to P; cut the horizontal
 * through P by the minor circle likewise; rotate those two points by 90
 * degrees; mix one's x-coordinate with the other's y-coordinate. P is kept
 * on the ellipse, and the rectangle's corners mirror across the centre
 * lines, exactly as the ellipse class behind the picture does.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, EllipseDescratesCore, so the page loads it with a
 * plain <script> and porting/check-ellipse-descrates.mjs loads it in Node.
 * Positions are plain data; every function returns a new position.
 */
const EllipseDescratesCore = (() => {
  const EPS = 1e-9;
  const VIEW = { width: 400, height: 300 };
  /* EllipseAt(-2.356194490192345) in init: the starting position of P. */
  const START_ANGLE = -2.356194490192345;
  /* CTKEllipse.Inf is 200 units to the right of the centre. */
  const INF_OFFSET = 200;

  const copy = (p) => ({ x: p.x, y: p.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /** CTKEllipse(MoveablePoint[]) and EllipseUpdated. */
  function ellipseFrom(V) {
    return {
      center: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
      inf: { x: (V[0].x + V[1].x) / 2 + INF_OFFSET, y: (V[1].y + V[2].y) / 2 },
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** GeoSDoub.FindOrientation(a,b,c): +1 for a left turn, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle(a,b,c), used by CTKEllipse.KeepOnEllipse. */
  function signedAngle(a, b, c) {
    const ca = sqDist(a, b), cb = sqDist(a, c), ab = sqDist(b, c);
    const cosv = (ca + cb - ab) / (2 * Math.sqrt(ca) * Math.sqrt(cb));
    const angle = Math.acos(Math.max(-1, Math.min(1, cosv)));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** CTKEllipse.KeepOnEllipse: slide a dragged point back onto the ellipse. */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  /** CTKEllipse.MaintainRect: the dragged corner is mirrored across both centre lines. */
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

  /**
   * GeoSDoub.Rotate(centre, point, angle, direction), literally:
   * rotate `point` about `centre`, the sine term scaled by `direction`.
   */
  function rotate(centre, point, angle, direction) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return {
      x: centre.x + cs * (point.x - centre.x) - direction * sn * (point.y - centre.y),
      y: centre.y + direction * sn * (point.x - centre.x) + cs * (point.y - centre.y),
    };
  }

  /** CTKGeometryPlus.Prorate(p, anchor, d): go d units from p towards anchor. */
  function prorate(p, anchor, d) {
    const len = dist(p, anchor);
    if (len < 0.1) return copy(p);
    const k = d / len;
    return { x: p.x + (anchor.x - p.x) * k, y: p.y + (anchor.y - p.y) * k };
  }

  /** P' and Q' are the points opposite P and Q through O. */
  function antipode(e, p) {
    return prorate(p, e.center, 2 * dist(e.center, p));
  }

  /** InsideTest.IsInside(p, a, b): dot(p-a, p-b) <= 0. */
  function inside(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /**
   * CTKGeometryPlus.DrawLine(p, q, r): stroke only one of the three segments
   * joining the three points — p-r when q lies inside p-r, p-q when r lies
   * inside p-q, and q-r otherwise. For the centre with A and B it is the
   * longest side of triangle OAB that gets drawn.
   */
  function drawSpan(p, q, r) {
    if (inside(q, p, r)) return [copy(p), copy(r)];
    if (inside(r, p, q)) return [copy(p), copy(q)];
    return [copy(q), copy(r)];
  }

  /**
   * The vertical through P cut by the major circle (centre O, radius |A|):
   * the two cuts are (P.x, O.y ± root); the nearer to P is kept, the first
   * (the + root) winning a tie. Null when the line misses the circle —
   * impossible for a point of the ellipse, kept for flat rectangles.
   */
  function majorHit(e, P) {
    const R = Math.abs(e.A);
    const disc = R * R - (P.x - e.center.x) ** 2;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const cuts = [
      { x: P.x, y: e.center.y + root },
      { x: P.x, y: e.center.y - root },
    ];
    return dist(cuts[0], P) > dist(cuts[1], P) ? cuts[1] : cuts[0];
  }

  /** The horizontal through P cut by the minor circle (radius |B|), nearer cut kept. */
  function minorHit(e, P) {
    const R = Math.abs(e.B);
    const disc = R * R - (P.y - e.center.y) ** 2;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const cuts = [
      { x: e.center.x + root, y: P.y },
      { x: e.center.x - root, y: P.y },
    ];
    return dist(cuts[0], P) > dist(cuts[1], P) ? cuts[1] : cuts[0];
  }

  /** EllipseDescratesCanvas.Compute, with the same points in the same order. */
  function compute(state) {
    const e = ellipseFrom(state.V);
    const P = copy(state.P);
    const bigCircle = { center: copy(e.center), radius: e.A };
    const smallCircle = { center: copy(e.center), radius: e.B };
    const Pb = majorHit(e, P);
    const Ps = minorHit(e, P);
    if (!Pb || !Ps) {
      return {
        ellipse: e, P, Pb, Ps, M: null, Qb: null, Qs: null, Q: null,
        Pp: null, Qp: null, bigCircle, smallCircle,
        radiusSpan: null, conjugateSpan: null,
      };
    }
    const M = midpoint(Pb, Ps);
    const Qb = rotate(e.center, Pb, Math.PI / 2, 1);
    const Qs = rotate(e.center, Ps, Math.PI / 2, 1);
    const Q = { x: Qb.x, y: Qs.y };
    const Pp = antipode(e, P);
    const Qp = antipode(e, Q);
    return {
      ellipse: e, P, Pb, Ps, M, Qb, Qs, Q, Pp, Qp,
      bigCircle, smallCircle,
      radiusSpan: drawSpan(e.center, Pb, Ps),
      conjugateSpan: drawSpan(e.center, Qb, Qs),
    };
  }

  /**
   * The opening picture: bounding rectangle width/2.5 by height/4 about the
   * centre, and P at the parameter -3π/4. Both boxes start switched off.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    if (o.V && o.P) {
      return {
        view: { width, height }, V: o.V.map(copy), P: copy(o.P),
        names: Boolean(o.names), conjugate: Boolean(o.conjugate),
        explored: Boolean(o.explored),
      };
    }
    const cx = width / 2, cy = height / 2;
    const rx = width / 2.5, ry = height / 4;
    const V = [
      { x: cx - rx, y: cy + ry }, { x: cx + rx, y: cy + ry },
      { x: cx + rx, y: cy - ry }, { x: cx - rx, y: cy - ry },
    ];
    const e = ellipseFrom(V);
    return {
      view: { width, height }, V, P: pointAt(e, START_ANGLE),
      names: Boolean(o.names), conjugate: Boolean(o.conjugate),
      explored: Boolean(o.explored),
    };
  }

  /** Keep a handle inside the drawing area, with a small margin. */
  function clamp(p, state) {
    const view = (state && state.view) || VIEW;
    return {
      x: Math.max(6, Math.min(view.width - 6, p.x)),
      y: Math.max(6, Math.min(view.height - 6, p.y)),
    };
  }

  /**
   * A rectangle corner is not accepted within 10 units of either centre
   * line; this clamp keeps the same 11-unit margin from the centre lines.
   */
  function clampCorner(p, state) {
    const q = clamp(p, state);
    const e = ellipseFrom(state.V);
    const dx = q.x - e.center.x, dy = q.y - e.center.y;
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    return {
      x: e.center.x + sx * Math.max(11, Math.abs(dx)),
      y: e.center.y + sy * Math.max(11, Math.abs(dy)),
    };
  }

  /** Move V0..V3 (reshape, keeping P on the new ellipse) or P (along the ellipse). */
  function move(state, name, p) {
    const next = {
      view: { ...state.view }, V: state.V.map(copy), P: copy(state.P),
      names: state.names, conjugate: state.conjugate, explored: state.explored,
    };
    if (name[0] === "V") {
      const index = Number(name.slice(1));
      if (!Number.isInteger(index) || index < 0 || index > 3) return next;
      next.V = maintainRect(next.V, index, p);
      const e = ellipseFrom(next.V);
      next.P = keepOnEllipse(e, state.P);
    } else if (name === "P") {
      const e = ellipseFrom(next.V);
      next.P = keepOnEllipse(e, p);
    }
    return next;
  }

  /** Normalised parameter of a point of the ellipse: t with P = O + (A cos t, B sin t). */
  function parameterOf(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return NaN;
    return Math.atan2((p.y - e.center.y) / e.B, (p.x - e.center.x) / e.A);
  }

  /** The claims the picture makes, measured on the current diagram. */
  function claims(state) {
    const g = compute(state);
    const e = g.ellipse;
    const a = Math.abs(e.A), b = Math.abs(e.B);
    const O = e.center;
    const scale = 4 * Math.max(1, a, b, O.x, O.y);
    const tol = 1e-5 * scale;
    const near = (x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < tol;
    const samePoint = (p, q) => finite(p) && finite(q) && dist(p, q) < tol;
    const onEllipse = (p) => finite(p) && a > EPS && b > EPS &&
      Math.abs(((p.x - O.x) / e.A) ** 2 + ((p.y - O.y) / e.B) ** 2 - 1) < 1e-5;
    const onCircle = (p, r) => finite(p) && Math.abs(dist(p, O) - Math.abs(r)) < tol;

    const t = parameterOf(e, g.P);
    const hasAB = Boolean(g.Pb && g.Ps && g.M);

    /* P is read off the two circles: x from A, y from B. */
    const fromComponents = hasAB && samePoint({ x: g.Pb.x, y: g.Ps.y }, g.P);
    const aOnMajor = hasAB && onCircle(g.Pb, e.A);
    const bOnMinor = hasAB && onCircle(g.Ps, e.B);
    const pOnEllipse = onEllipse(g.P);

    /* Triangle ABP is right-angled at P, and M is its midpoint. */
    const rightAtP = hasAB &&
      Math.abs(dot(sub(g.Pb, g.P), sub(g.Ps, g.P))) < tol;
    const mMidpoint = hasAB && samePoint(g.M, midpoint(g.Pb, g.Ps));
    const circumcentre = hasAB &&
      near(dist(g.M, g.Pb), dist(g.M, g.Ps)) && near(dist(g.M, g.Ps), dist(g.M, g.P));

    /* OA = a, OB = b, OM = (a+b)/2, MP = |a-b|/2. */
    const oa = hasAB && near(dist(O, g.Pb), a);
    const ob = hasAB && near(dist(O, g.Ps), b);
    const om = hasAB && near(dist(O, g.M), (a + b) / 2);
    const mp = hasAB && near(dist(g.M, g.P), Math.abs(a - b) / 2);

    /*
     * The direction of M->P against the radius OM. In the coordinates of
     * the picture OM has angle t; M->P is ((a-b)/2 cos t, -(a-b)/2 sin t)
     * relative to O, so for a > b its angle is -t, and for a < b it is
     * the opposite ray, angle π - t (wrapped). Undefined when a = b.
     */
    const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    const argM = hasAB ? Math.atan2(g.M.y - O.y, g.M.x - O.x) : NaN;
    const argMP = hasAB ? Math.atan2(g.P.y - g.M.y, g.P.x - g.M.x) : NaN;
    const angleClaim = hasAB && Math.abs(a - b) > EPS &&
      Math.abs(wrap(argMP - (a > b ? -argM : Math.PI - argM))) < 1e-5;

    /* zP = zM + ((a-b)/2)(cos t - i sin t), with zM = ((a+b)/2)(cos t + i sin t). */
    const complexFormula = hasAB && Number.isFinite(t) &&
      samePoint(g.P, {
        x: O.x + ((a + b) / 2) * Math.cos(t) + ((a - b) / 2) * Math.cos(t),
        y: O.y + ((a + b) / 2) * Math.sin(t) - ((a - b) / 2) * Math.sin(t),
      });

    /* Both circles touch the ellipse at its vertices. */
    const vertices = [
      { x: O.x + a, y: O.y, onMajor: true, onMinor: false },
      { x: O.x - a, y: O.y, onMajor: true, onMinor: false },
      { x: O.x, y: O.y + b, onMajor: false, onMinor: true },
      { x: O.x, y: O.y - b, onMajor: false, onMinor: true },
    ];
    const touchAtVertices = a > EPS && b > EPS && vertices.every((v) =>
      onEllipse(v) && onCircle(v, v.onMajor ? e.A : e.B));

    /* The quarter-turn points: A' on the major circle, B' on the minor, Q on the ellipse. */
    const hasQ = Boolean(g.Qb && g.Qs && g.Q);
    const qFromComponents = hasQ && samePoint({ x: g.Qb.x, y: g.Qs.y }, g.Q);
    const qpFormula = hasQ && Number.isFinite(t) && samePoint(g.Q, {
      x: O.x - a * Math.sin(t), y: O.y + b * Math.cos(t),
    });
    const qParamShift = hasQ && Number.isFinite(t) &&
      Math.abs(wrap(parameterOf(e, g.Q) - (t + Math.PI / 2))) < 1e-5;
    const oaPerpOap = hasAB && hasQ &&
      Math.abs(dot(sub(g.Pb, O), sub(g.Qb, O))) < tol;
    const obPerpObp = hasAB && hasQ &&
      Math.abs(dot(sub(g.Ps, O), sub(g.Qs, O))) < tol;
    const qOnEllipse = hasQ && onEllipse(g.Q);
    const qbOnMajor = hasQ && onCircle(g.Qb, e.A);
    const qsOnMinor = hasQ && onCircle(g.Qs, e.B);

    /* P' and Q' are the points opposite P and Q through O. */
    const antipodes = hasQ && finite(g.Pp) && finite(g.Qp) &&
      samePoint(g.Pp, { x: 2 * O.x - g.P.x, y: 2 * O.y - g.P.y }) &&
      samePoint(g.Qp, { x: 2 * O.x - g.Q.x, y: 2 * O.y - g.Q.y }) &&
      onEllipse(g.Pp) && onEllipse(g.Qp);

    /*
     * PP' and QQ' perpendicular: the dot product is (b²-a²) sin t cos t, so
     * it vanishes exactly when a = b or sin(2t) = 0 — the diameters are the
     * axes. Perpendicularity is characterised, not asserted outright.
     */
    const diametersDot = hasQ ? dot(sub(g.P, O), sub(g.Q, O)) : NaN;
    const diametersPerpendicular = hasQ && Math.abs(diametersDot) < tol;
    const perpendicularCharacterised = hasQ && Number.isFinite(t) &&
      (diametersPerpendicular ===
        (Math.abs(a - b) < EPS || Math.abs(Math.sin(2 * t)) < 1e-5));

    /* First theorem of Apollonius for the conjugate pair P, Q. */
    const apollonius1 = hasQ &&
      Math.abs(sqDist(O, g.P) + sqDist(O, g.Q) - (a * a + b * b)) < tol;

    return {
      t, a, b, argM, argMP,
      fromComponents, aOnMajor, bOnMinor, pOnEllipse, rightAtP, mMidpoint,
      circumcentre, oa, ob, om, mp, angleClaim, complexFormula,
      touchAtVertices, qFromComponents, qpFormula, qParamShift,
      oaPerpOap, obPerpObp, qOnEllipse, qbOnMajor, qsOnMinor, antipodes,
      diametersDot, diametersPerpendicular, perpendicularCharacterised,
      apollonius1, geometry: g,
    };
  }

  /** Every measurable claim holds on this diagram. */
  function allClaims(c) {
    return Boolean(c.fromComponents && c.aOnMajor && c.bOnMinor && c.pOnEllipse &&
      c.rightAtP && c.mMidpoint && c.circumcentre && c.oa && c.ob && c.om && c.mp &&
      (Math.abs(c.a - c.b) < EPS || c.angleClaim) &&
      c.complexFormula && c.touchAtVertices && c.qFromComponents && c.qpFormula &&
      c.qParamShift && c.oaPerpOap && c.obPerpObp && c.qOnEllipse && c.qbOnMajor &&
      c.qsOnMinor && c.antipodes && c.perpendicularCharacterised && c.apollonius1);
  }

  /** A plain-English line for the illustration; there is no win or loss. */
  function describe(state) {
    const c = claims(state);
    if (!c.pOnEllipse || !c.fromComponents) {
      return "Move P back onto the oval and try again.";
    }
    if (state.explored) {
      return "A and B come from the two circles, M is the midpoint of AB, and turning on conjugate diameters lands Q a quarter turn further round.";
    }
    return `P is made from A and B: OM is ${Math.round(dist(c.geometry.ellipse.center, c.geometry.M))} and MP is ${Math.round(dist(c.geometry.M, c.geometry.P))}. Press Check the claims to test them.`;
  }

  /** Board-unit position for the player's record and the tutor. */
  function position(state) {
    const g = compute(state);
    const pt = (p) => (finite(p) ? copy(p) : null);
    return {
      V: state.V.map(copy), P: copy(state.P),
      Pb: pt(g.Pb), Ps: pt(g.Ps), M: pt(g.M),
      Qb: pt(g.Qb), Qs: pt(g.Qs), Q: pt(g.Q), Pp: pt(g.Pp), Qp: pt(g.Qp),
      names: state.names, conjugate: state.conjugate, explored: state.explored,
    };
  }

  /** An illustration is "done" once its claims have been checked. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    EPS, VIEW, START_ANGLE, INF_OFFSET,
    copy, dot, dist, sqDist, midpoint, finite, sub,
    ellipseFrom, pointAt, orientation, signedAngle, keepOnEllipse, maintainRect,
    rotate, prorate, antipode, inside, drawSpan, majorHit, minorHit,
    compute, start, clamp, clampCorner, move, parameterOf, claims, allClaims,
    describe, position, result,
  };
})();

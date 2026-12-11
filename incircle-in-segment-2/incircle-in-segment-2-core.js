"use strict";

/*
 * The Inversion Picture behind the Incircle of a Circular Segment, from
 * Alexander Bogomolny's applet IncircleInSegment2.
 *
 * A big circle (centre O, radius R) has a draggable point M on it and a
 * draggable point C inside it. The line MC meets the circle again at L3, and
 * the applet draws:
 *
 *   - the chord M-L3, in blue;
 *   - the inversion of the big circle in the circle centred at M with radius
 *     d = sqrt(|MC| * |ML3|), which is a straight line L8 because the big
 *     circle passes through the centre of inversion M - and that inversion
 *     swaps C and L3, so C lies on L8;
 *   - the circle centred where the radius O-L3 meets the perpendicular to L8
 *     at C: it touches the big circle at L3 and L8 at C, and it is its own
 *     inverse (it is orthogonal to the inversion circle).
 *
 * A second inversion, centred at L5 (the left end of the horizontal chord
 * through C) with radius |L5 M|, sends the big circle to another line and the
 * green circle to another circle; tangency is preserved. The Hint box adds
 * the lines and the circle the applet uses for that half of the picture.
 *
 * The applet's own arithmetic is kept where it matters: its circle-line
 * intersection solves for whichever coordinate is better spread (x by y when
 * |dy| > 1, y by x otherwise, in that order of points), it treats a point
 * within 0.1 of M as M, and its line-line intersection refuses a determinant
 * below 1. No document, no window: one global, plain data positions.
 */
const IncircleInSegment2Core = (() => {
  // The applet's suggested canvas is 400x300 and its circle is small and
  // low-left; the port centres the same figure on a 360x300 board.
  const VIEW = { width: 360, height: 300 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.min(VIEW.width, VIEW.height) / 3;
  // init() picks (Math.random()+3)*PI/4; the page load uses a fixed picture.
  const DEFAULT_ANGLE = 5 * Math.PI / 4;
  // The applet puts C at half the radius from O.
  const C_FRACTION = 0.5;
  // "if the first intersection is this close to M, take the other one".
  const TOUCH = 0.1;
  // GeoSDoub.Intersect rejects a determinant smaller than this.
  const DET_TOL = 1;
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ------------------------------------------------ the applet's primitives */

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint): line-line. */
  function lineIntersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < DET_TOL) return null;
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /**
   * GeoSDoub.Intersect(DoubCircle, DoubLine), as the bytecode writes it:
   * |dy| > 1 solves x = s*y + t (points +root, -root);
   * |dx| > 1 solves y = s*x + t (points -root, +root);
   * otherwise there is no answer.
   */
  function circleLine(c, r, p, q) {
    const dx = p.x - q.x, dy = p.y - q.y;
    if (Math.abs(dy) > 1) {
      const s = dx / dy;
      const t = q.x - s * q.y;
      const a = s * s + 1;
      const lin = s * (t - c.x) - c.y;
      const con = (t - c.x) * (t - c.x) + c.y * c.y - r * r;
      const disc = lin * lin - a * con;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y0 = (-lin + root) / a, y1 = (-lin - root) / a;
      return [pt(s * y0 + t, y0), pt(s * y1 + t, y1)];
    }
    if (Math.abs(dx) > 1) {
      const s = dy / dx;
      const t = q.y - s * q.x;
      const a = s * s + 1;
      const lin = s * (t - c.y) - c.x;
      const con = (t - c.y) * (t - c.y) + c.x * c.x - r * r;
      const disc = lin * lin - a * con;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x0 = (-lin - root) / a, x1 = (-lin + root) / a;
      return [pt(x0, s * x0 + t), pt(x1, s * x1 + t)];
    }
    return null;
  }

  /** IncircleInSegment2Canvas.Perp(p, line): p + a 90-degree turn of the line. */
  function perp(p, m1, m2) {
    return pt(p.x + (m1.y - m2.y), p.y - (m1.x - m2.x));
  }

  /* ------------------------------------------------------------- the state */

  /** The fixed centre, the draggable M and the draggable C. */
  function handles(state) {
    const O = pt(CENTER.x, CENTER.y);
    const s = state || {};
    const M = s.m ? pt(s.m.x, s.m.y) : pt(O.x, O.y + RADIUS);
    const C = s.c ? pt(s.c.x, s.c.y)
      : pt(O.x + RADIUS * C_FRACTION * Math.cos(DEFAULT_ANGLE),
        O.y - RADIUS * C_FRACTION * Math.sin(DEFAULT_ANGLE));
    return { O, M, C };
  }

  /** A fresh picture; `random` follows the applet's initial angle. */
  function start(options) {
    const o = options || {};
    const rng = typeof o.rng === "function" ? o.rng : Math.random;
    const angle = o.angle === undefined
      ? (o.random ? (rng() + 3) * Math.PI / 4 : DEFAULT_ANGLE)
      : Number(o.angle);
    const O = pt(CENTER.x, CENTER.y);
    return {
      m: pt(O.x, O.y + RADIUS),
      c: pt(O.x + RADIUS * C_FRACTION * Math.cos(angle),
        O.y - RADIUS * C_FRACTION * Math.sin(angle)),
      hint: Boolean(o.hint),
      explored: Boolean(o.explored),
    };
  }

  /** AdjustC: a point dragged outside the circle is pulled back onto it. */
  function adjustC(p, O, r) {
    const center = O || CENTER;
    const radius = r === undefined ? RADIUS : r;
    const q = pt(p.x, p.y);
    const d = dist(q, center);
    if (d > radius && d > EPS) {
      return pt(center.x + (q.x - center.x) * radius / d,
        center.y + (q.y - center.y) * radius / d);
    }
    return q;
  }

  /** Keep a drag on the board, with room for the handle. */
  function clampToBoard(p) {
    return pt(clamp(p.x, 12, VIEW.width - 12), clamp(p.y, 12, VIEW.height - 12));
  }

  /** Apply a move; the old state is never changed. */
  function move(state, m) {
    if (!state || !m) return state;
    const h = handles(state);
    switch (m.type) {
      case "point": {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return state;
        if (m.name === "M") {
          return { ...state, m: clampToBoard(pt(m.x, m.y)), explored: true };
        }
        if (m.name === "C") {
          return { ...state, c: adjustC(pt(m.x, m.y), h.O, RADIUS), explored: true };
        }
        return state;
      }
      case "nudge": {
        const from = m.name === "M" ? h.M : m.name === "C" ? h.C : null;
        if (!from) return state;
        return move(state, {
          type: "point", name: m.name,
          x: from.x + (Number(m.dx) || 0), y: from.y + (Number(m.dy) || 0),
        });
      }
      case "hint":
        return { ...state, hint: m.value === undefined ? !state.hint : Boolean(m.value) };
      case "reset":
        return start({ hint: state.hint });
      case "new":
        return { ...start({ random: true, rng: m.rng, hint: state.hint }), explored: true };
      default:
        return state;
    }
  }

  /** Drag M, drag C, the Hint box and the two modern buttons. */
  function legalMoves() {
    return [
      { type: "nudge", name: "M", dx: 2, dy: 0 },
      { type: "nudge", name: "M", dx: -2, dy: 0 },
      { type: "nudge", name: "C", dx: 2, dy: 0 },
      { type: "nudge", name: "C", dx: -2, dy: 0 },
      { type: "hint" }, { type: "reset" }, { type: "new" },
    ];
  }

  /** An illustration: there is no win, loss or finish to report. */
  function result() {
    return null;
  }

  /* --------------------------------------------------------- the picture */

  /**
   * Draw() and DrawInversions() together: every point the page needs, or
   * { degenerate: true } when the chord has collapsed.
   */
  function geometry(state) {
    const h = handles(state);
    const { O, M } = h;
    const C = adjustC(h.C, O, RADIUS);
    const base = { O, M, C, R: RADIUS };

    const pts = circleLine(O, RADIUS, M, C);
    if (!pts) return { ...base, degenerate: true };

    // Draw(): the chord's other end, then the inversion circle at M.
    const L3 = dist(M, pts[0]) < TOUCH ? pts[1] : pts[0];
    const MC = dist(M, C), ML3 = dist(M, L3);
    const d = Math.sqrt(MC * ML3);
    if (!(d > EPS) || !Number.isFinite(d)) {
      return { ...base, L3, degenerate: true };
    }

    // The big circle goes to the line through M + (O-M)*d^2/(2R^2),
    // perpendicular to OM.
    const foot = pt(M.x + (O.x - M.x) * d * d / (2 * RADIUS * RADIUS),
      M.y + (O.y - M.y) * d * d / (2 * RADIUS * RADIUS));
    const dir = pt(-(O.y - M.y), O.x - M.x);
    const lineQ = pt(foot.x + dir.x, foot.y + dir.y);

    // The blue line is M-L3; the green circle is centred where O-L3 meets
    // the perpendicular to the inverted line at C.
    const center = lineIntersect(O, L3, C, perp(C, foot, lineQ));
    if (!center) return { ...base, L3, d, foot, degenerate: true };
    const moving = { center, radius: dist(center, C) };

    // DrawInversions(): invert in the circle at L5 through M, where L5 is
    // the left end of the horizontal chord through C.
    const half2 = RADIUS * RADIUS - (C.y - O.y) * (C.y - O.y);
    const L5 = half2 >= 0 ? pt(O.x - Math.sqrt(half2), C.y) : null;
    if (!L5) return { ...base, L3, d, foot, center, moving, degenerate: false, L5: null };

    const invR = dist(L5, M);
    const P = pt(2 * O.x - L5.x, 2 * O.y - L5.y);
    const kp = invR * invR / (2 * RADIUS * RADIUS);
    const imgFoot = pt(L5.x + (O.x - L5.x) * kp, L5.y + (O.y - L5.y) * kp);
    const imgDir = pt(-(O.y - L5.y), O.x - L5.x);

    const dd = dist(L5, moving.center);
    const denom = dd * dd - moving.radius * moving.radius;
    const k = Math.abs(denom) > EPS ? invR * invR / denom : null;
    const imgCircle = k === null ? null : {
      center: pt(L5.x + (moving.center.x - L5.x) * k,
        L5.y + (moving.center.y - L5.y) * k),
      radius: Math.abs(k) * moving.radius,
    };

    const L12 = lineIntersect(imgFoot, pt(imgFoot.x + imgDir.x, imgFoot.y + imgDir.y),
      pt(0, C.y), pt(1, C.y));
    const hintCircle = { center: M, radius: dist(M, L5) };

    return {
      ...base, degenerate: false,
      L3, d, foot, line: { p: foot, q: lineQ },
      center, moving,
      L5, invR,
      imgLine: { p: imgFoot, dir: imgDir },
      imgCircle, L12, hintCircle,
    };
  }

  /** Plain, board-unit position for the player's record and the tutor. */
  function position(state) {
    const g = geometry(state);
    return {
      M: g.M, C: g.C, hint: Boolean(state.hint), explored: Boolean(state.explored),
      L3: g.L3 || null,
      moving: g.moving ? g.moving : null,
    };
  }

  /** A sentence in words a player can act on; no jargon in #rules, some here. */
  function describe(state) {
    const g = geometry(state);
    if (g.degenerate) {
      return "The picture has collapsed: move M or C apart to draw it again.";
    }
    const text = "The green circle touches the big circle at the far end of the blue chord and the green line at C.";
    return state.hint
      ? `${text} Hint: the dashed purple lines are the applet's construction for a second inversion.`
      : text;
  }

  return {
    VIEW, CENTER, RADIUS, DEFAULT_ANGLE, C_FRACTION, TOUCH, DET_TOL,
    pt, dist, clamp, lineIntersect, circleLine, perp, handles, start,
    adjustC, clampToBoard, move, legalMoves, result, geometry, position, describe,
  };
})();

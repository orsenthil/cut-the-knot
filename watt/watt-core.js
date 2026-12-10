"use strict";

/*
 * Watt's linkage: three rods joined at two hinges, with the middle rod
 * carried between two fixed pivots. A rod never changes length, so each
 * hinge is pinned to a circle round its pivot, and the middle point C is
 * always the same fraction of the way along the middle rod BD. Dragging one
 * hinge forces the other onto the meeting point of two circles, and the
 * assembly is kept on the same side so the rods do not jump. The midpoint's
 * path is the curve Watt used to turn circular motion into a nearly straight
 * line.
 *
 * This file is the mechanism and nothing else: no document, no window, no
 * storage. It defines one global, WattCore, so the page loads it with a
 * plain <script> and porting/check-watt.mjs loads it in Node. The position is
 * plain data (points, numbers, booleans and an array of traced points), so it
 * can be saved and handed to the tutor as it is.
 */

const WattCore = (() => {
  // The applet lays its picture out from the canvas size: the pivots sit a
  // quarter of the smaller side from the middle, and the rods are the gaps
  // between them. 600 x 480 keeps the original's proportions.
  const WIDTH = 600;
  const HEIGHT = 480;
  const MARGIN = 6;

  /* ------------------------------------------------------- tiny vector kit */

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const scale = (p, q, t) => ({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });

  /** Keep a point on the picture, so a dragged dot can never be lost (UI). */
  function clampToBoard(p) {
    return { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
  }

  /**
   * The two points where circles (c1, r1) and (c2, r2) meet: [], [p] when they
   * touch, or [p, q]. GeoSDoub.Intersect returns null instead when the circles
   * are apart or one inside the other; the tolerance only stops a drag that is
   * exactly at the limit from flickering.
   */
  function circleIntersections(c1, r1, c2, r2) {
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    const eps = 1e-9 * Math.max(1, r1 + r2);
    if (!(d > 0) || d > r1 + r2 + eps || d < Math.abs(r1 - r2) - eps) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    const h = h2 > 0 ? Math.sqrt(h2) : 0;
    const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
    if (h === 0) return [base];
    const ux = dx / d, uy = dy / d;
    return [
      { x: base.x - uy * h, y: base.y + ux * h },
      { x: base.x + uy * h, y: base.y - ux * h },
    ];
  }

  /** GeoSDoub.FindOrientation: +1 when r is left of p->q, -1 otherwise. */
  function orientation(p, q, r) {
    const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle(o, p, q): the angle at o from p to q, signed. */
  function signedAngle(o, p, q) {
    const d2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
    const denom = 2 * Math.sqrt(d2(o, p)) * Math.sqrt(d2(o, q));
    if (!(denom > 0)) return 0;
    const cos = (d2(o, p) + d2(o, q) - d2(p, q)) / denom;
    const angle = Math.acos(clamp(cos, -1, 1));
    return orientation(o, p, q) === 1 ? angle : -angle;
  }

  /** The point of the circle nearest p, as CTKMoveableDoub keeps a point on it. */
  function projectToCircle(p, c, r) {
    const d = dist(p, c);
    if (!(d > 0)) return { x: c.x + r, y: c.y };
    return { x: c.x + ((p.x - c.x) * r) / d, y: c.y + ((p.y - c.y) * r) / d };
  }

  /** The foot of the perpendicular from p to the line through a and b. */
  function projectToLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /**
   * Of two circle meetings, the one that keeps the assembly on its side: the
   * same choice the applet makes with ComputeSignedAngle, comparing how far
   * each candidate turns the angle at the second centre from the old angle.
   */
  function keepSide(points, old, centre, other) {
    if (!points.length) return null;
    if (points.length === 1) return copy(points[0]);
    const ref = signedAngle(old, centre, other);
    const a0 = signedAngle(points[0], centre, other);
    const a1 = signedAngle(points[1], centre, other);
    return Math.abs(ref - a0) < Math.abs(ref - a1) ? copy(points[0]) : copy(points[1]);
  }

  /* ------------------------------------------------------- the mechanism */

  /** The four kept lengths, straight from the current points. */
  function distances(s) {
    return { AB: dist(s.A, s.B), BC: dist(s.B, s.C), BD: dist(s.B, s.D), DE: dist(s.D, s.E) };
  }

  /** C sits on BD, the same fraction along it: BC/BD = BCD. */
  function findC(s) {
    return scale(s.B, s.D, s.BCD);
  }

  /** D must be BD from B and DE from E; keep the side it was on. */
  function dFromB(s) {
    const points = circleIntersections(s.B, s.BD, s.E, s.DE);
    return keepSide(points, s.D, s.B, s.E);
  }

  /** B must be BD from D and AB from A; keep the side it was on. */
  function bFromD(s) {
    const points = circleIntersections(s.A, s.AB, s.D, s.BD);
    return keepSide(points, s.B, s.D, s.A);
  }

  /** Recompute the lengths and pull C back to its fraction of BD. */
  function refresh(s) {
    const lengths = distances(s);
    return { ...s, ...lengths };
  }

  /** The opening picture, laid out as the applet's init() does. */
  function initialPicture() {
    const short = Math.min(WIDTH, HEIGHT) / 4;
    const midX = WIDTH / 2, midY = HEIGHT / 2;
    const A = { x: midX - short - short / 2, y: midY + short / 2 };
    const B = { x: midX, y: A.y };
    const C = { x: midX, y: midY };
    const D = { x: midX, y: midY - short / 2 };
    const E = { x: midX + short + short / 2, y: D.y };
    return { A, B, C, D, E };
  }

  /**
   * A mechanism from five points (or fewer: the opening picture fills the
   * rest). The lengths and the fraction BC/BD follow the points, so the
   * result is always a consistent linkage.
   */
  function configure(options) {
    const o = options || {};
    const base = initialPicture();
    const pick = (name) => copy(o[name] || base[name]);
    const A = pick("A"), B = pick("B"), D = pick("D"), E = pick("E");
    const BD = dist(B, D);
    const givenC = o.C ? copy(o.C) : null;
    const BCD = Number.isFinite(o.BCD)
      ? o.BCD
      : givenC && BD > 0 ? dist(B, givenC) / BD : 0.5;
    const C = givenC || scale(B, D, BCD);
    const lengths = { AB: dist(A, B), BC: dist(B, C), BD, DE: dist(D, E) };
    return {
      A, B, C, D, E,
      ...lengths,
      BCD,
      showNames: o.showNames === undefined ? true : !!o.showNames,
      trace: !!o.trace,
      setPoints: !!o.setPoints,
      tracePoints: [],
      explored: false,
      message: "",
    };
  }

  /** The position a new picture starts from. */
  function start(options) { return configure(options || {}); }

  /** Nothing can be won: the demo is explored once the mechanism is moved. */
  const result = (s) => (s && s.explored ? "done" : null);

  function legalMoves(s) {
    if (!s) return [];
    return [
      ...["A", "B", "C", "D", "E"].map((which) => ({ type: "point", which })),
      ...["showNames", "trace", "setPoints"].map((key) => ({ type: "option", key })),
      { type: "clearTrace" },
      { type: "reset" },
    ];
  }

  /** A successful move: remember what happened and that the demo was used. */
  function accept(s, patch, message) {
    return { ...s, ...patch, explored: true, message };
  }

  const round = (v) => Math.round(v);

  /** Drag one point. Returns a new state, or null when the rods cannot follow. */
  function movePoint(s, which, target) {
    if (!["A", "B", "C", "D", "E"].includes(which) || !finite(target)) return null;
    const p = target;

    if (which === "A" || which === "E") {
      let next = { ...s, [which]: p };
      // In the applet, dragging a pivot refreshes the lengths only in the
      // normal mode; in "Set points" mode it just moves.
      if (!s.setPoints) next = refresh(next);
      return accept(next, {}, s.setPoints
        ? `Moved pivot ${which} freely.`
        : `Moved pivot ${which}. The rods are now ${next.AB.toFixed(1)} and ` +
          `${next.DE.toFixed(1)} long.`);
    }

    if (which === "B") {
      if (s.setPoints) {
        const next = refresh({ ...s, B: p, C: findC({ ...s, B: p }) });
        return accept(next, {}, "Moved hinge B freely; the rods changed length.");
      }
      const B = projectToCircle(p, s.A, s.AB);
      const D = dFromB({ ...s, B });
      if (!D) return null;
      const next = refresh({ ...s, B, D, C: findC({ ...s, B, D }) });
      return accept(next, tracePatch(s, next), `Swing B: D followed its circle and C is at ` +
        `(${round(next.C.x)}, ${round(next.C.y)}).`);
    }

    if (which === "D") {
      if (s.setPoints) {
        const next = refresh({ ...s, D: p, C: findC({ ...s, D: p }) });
        return accept(next, {}, "Moved hinge D freely; the rods changed length.");
      }
      const D = projectToCircle(p, s.E, s.DE);
      const B = bFromD({ ...s, D });
      if (!B) return null;
      const next = refresh({ ...s, B, D, C: findC({ ...s, B, D }) });
      return accept(next, tracePatch(s, next), `Swing D: B followed its circle and C is at ` +
        `(${round(next.C.x)}, ${round(next.C.y)}).`);
    }

    // C
    if (s.setPoints) {
      return accept({ ...s, C: p }, {}, "Moved the middle point C off the rod.");
    }
    const C = projectToLine(p, s.B, s.D);
    let next = refresh({ ...s, C });
    if (next.BD > 0) next = { ...next, BCD: next.BC / next.BD };
    return accept(next, {}, `Slid C along the middle rod: it now cuts it at ${next.BCD.toFixed(2)}.`);
  }

  /** The trace remembers C after a hinge drag, when it is switched on. */
  function tracePatch(before, after) {
    if (!before.trace) return {};
    return { tracePoints: [...before.tracePoints, copy(after.C)] };
  }

  /** Tick or untick one of the applet's three boxes. */
  function moveOption(s, key, value) {
    if (typeof value !== "boolean") return null;
    if (key === "showNames") {
      return { ...s, showNames: value, message: value ? "Showing the point names." : "Hiding the point names." };
    }
    if (key === "trace") {
      if (value && s.setPoints) return null;
      return {
        ...s,
        trace: value,
        tracePoints: value ? s.tracePoints : [],
        message: value ? "Tracing C: its path stays on the picture." : "Stopped tracing and cleared the path.",
      };
    }
    if (key === "setPoints") {
      if (value) {
        return {
          ...s, setPoints: true, trace: false, tracePoints: [],
          message: "Set points: every dot moves freely. Dragging B or D shortens or lengthens the rods.",
        };
      }
      return { ...s, setPoints: false, message: "Rods locked again: B and D stay on their circles." };
    }
    return null;
  }

  /** One move. Returns a new state, or null when it is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    if (m.type === "point") return movePoint(s, m.which, m.point);
    if (m.type === "option") return moveOption(s, m.key, m.value);
    if (m.type === "clearTrace") {
      return { ...s, tracePoints: [], message: "Cleared the traced curve." };
    }
    if (m.type === "reset") {
      const fresh = start();
      return { ...fresh, explored: s.explored, message: "Back to the opening picture." };
    }
    return null;
  }

  return {
    WIDTH, HEIGHT, MARGIN,
    start, configure, move, legalMoves, result,
    clampToBoard, circleIntersections, orientation, signedAngle,
    projectToCircle, projectToLine, keepSide,
    distances, findC, dFromB, bFromD, initialPicture,
  };
})();

"use strict";

/*
 * Rusty Compass, from Alexander Bogomolny's RustyCompass applet.
 *
 * A compass stuck at one opening R, and two points A and B. When R is more
 * than half of |AB|, five circles of radius R find a point C with ABC
 * equilateral. D is a meeting point of the circles about A and B; E and F are
 * where the circle about D meets those two; the circles about E and F meet at
 * D and at C. The key idea is that BDE and ADF are equilateral triangles of
 * side R, so C is fixed by two 60-degree turns about D.
 *
 * Only the logic is here: no document, no window, no storage. It defines one
 * global, RustyCompassCore, and the position is plain data. The circle
 * intersections transcribe GeoSDoub.Intersect, including its two branches and
 * the order of the two answers, because that order decides which of the
 * mirror-image points the applet calls D.
 */
const RustyCompassCore = (() => {
  // The page embeds the applet at 500 x 450. Below the canvas are the 50-pixel
  // control panel and the 10-pixel imprint, so the canvas is 500 x 390.
  const APPLET_WIDTH = 500;
  const APPLET_HEIGHT = 450;
  const WIDTH = APPLET_WIDTH;
  const HEIGHT = APPLET_HEIGHT - 50 - 10;
  const EDGE = 10; // how close to the border A and B may be dragged

  // RustyCompass.init: R = min(applet width, height) / 6, then
  // setValues(R, R/5, R/2, 3R). An AWT scrollbar stops at max - visible.
  const R_DEFAULT = Math.floor(Math.min(APPLET_WIDTH, APPLET_HEIGHT) / 6); // 75
  const R_MIN = Math.floor(R_DEFAULT / 2);                                 // 37
  const R_MAX = 3 * R_DEFAULT - Math.floor(R_DEFAULT / 5);                 // 210

  // RustyCompassCanvas.init places A and B using the canvas size.
  const SPREAD = Math.floor(Math.min(WIDTH, HEIGHT) / 6);                  // 65
  const START_A = { x: Math.floor(WIDTH / 2) - SPREAD, y: Math.floor(HEIGHT / 3) };
  const START_B = { x: Math.floor(WIDTH / 2) + SPREAD, y: Math.floor(HEIGHT / 3) };

  const NEAR = 0.1; // the applet's |R - |AB|| test

  const OPTIONS = ["showNames", "showLines", "showMoreLines", "removeCircles"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  function clampRadius(value) {
    const r = Math.round(Number(value));
    if (!Number.isFinite(r)) return R_DEFAULT;
    return Math.max(R_MIN, Math.min(R_MAX, r));
  }

  /** A draggable point: whole pixels, as the applet's mouse gives, on the board. */
  function clampPoint(p) {
    const x = Math.round(Number(p && p.x)), y = Math.round(Number(p && p.y));
    return {
      x: Math.max(EDGE, Math.min(WIDTH - EDGE, Number.isFinite(x) ? x : WIDTH / 2)),
      y: Math.max(EDGE, Math.min(HEIGHT - EDGE, Number.isFinite(y) ? y : HEIGHT / 3)),
    };
  }

  /** The starting picture, or the one described by `options`. */
  function start(options) {
    const o = options || {};
    return {
      A: o.A ? clampPoint(o.A) : copy(START_A),
      B: o.B ? clampPoint(o.B) : copy(START_B),
      R: o.R === undefined ? R_DEFAULT : clampRadius(o.R),
      showNames: !!o.showNames,
      showLines: !!o.showLines,
      showMoreLines: !!o.showMoreLines,
      removeCircles: !!o.removeCircles,
    };
  }

  /**
   * A new position after a move, or null when it is not a move. Moves:
   * {type:"point", name:"A"|"B", point}, {type:"radius", value},
   * {type:"option", name, value}, {type:"reset"}.
   */
  function move(state, m) {
    if (!state || !m) return null;
    const next = start(state);
    if (m.type === "point") {
      if ((m.name !== "A" && m.name !== "B") || !m.point) return null;
      next[m.name] = clampPoint(m.point);
    } else if (m.type === "radius") {
      if (m.value === "" || m.value === null || !Number.isFinite(Number(m.value))) return null;
      next.R = clampRadius(m.value);
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name)) return null;
      next[m.name] = !!m.value;
    } else if (m.type === "reset") {
      return start();
    } else {
      return null;
    }
    return next;
  }

  /* --------------------------- GeoSDoub --------------------------------- */

  /** GeoSDoub.FindOrientation: 1 or -1, the turn p -> a -> b. */
  function orientation(p, a, b) {
    return (a.x - p.x) * (b.y - p.y) - (a.y - p.y) * (b.x - p.x) > 0 ? 1 : -1;
  }

  /* GeoSDoub.IntersectCirclesX: the common chord as x = m*y + c. */
  function intersectX(p, q) {
    const x0 = p.center.x, y0 = p.center.y, x1 = q.center.x, y1 = q.center.y;
    const m = -(y0 - y1) / (x0 - x1);
    const c = (x0 * x0 - x1 * x1 + y0 * y0 - y1 * y1 - p.r * p.r + q.r * q.r) / 2 / (x0 - x1);
    const k = c - x0;
    const a = m * m + 1;
    const b = m * k - y0;
    const disc = b * b - a * (k * k + y0 * y0 - p.r * p.r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [(-b + root) / a, (-b - root) / a].map((y) => ({ x: m * y + c, y }));
  }

  /* GeoSDoub.IntersectCirclesY: the same with x and y exchanged. */
  function intersectY(p, q) {
    const flip = (circle) => ({ center: { x: circle.center.y, y: circle.center.x }, r: circle.r });
    const pts = intersectX(flip(p), flip(q));
    return pts && pts.map((v) => ({ x: v.y, y: v.x }));
  }

  /** GeoSDoub.Intersect for two circles {center, r}. */
  function intersect(p, q) {
    if (Math.abs(p.center.x - q.center.x) > 1) return intersectX(p, q);
    if (Math.abs(p.center.y - q.center.y) > 1) return intersectY(p, q);
    return [copy(p.center), copy(p.center)];
  }

  /** RustyCompassCanvas.Select: the meeting point with the wanted turn. */
  function select(wanted, p, q) {
    const pts = intersect(p, q);
    if (!pts) return null;
    return orientation(pts[0], p.center, q.center) === wanted ? pts[0] : pts[1];
  }

  /* --------------------- the construction, following Draw() ------------- */

  /**
   * Everything the picture needs, in board units. `stage` is "built", "apart"
   * (R under half of AB), "touch" (R exactly half) or "same" (A on B). The two
   * first circles c1 and c2 always exist; the rest only when built.
   */
  function compute(state) {
    const A = state.A, B = state.B, R = state.R;
    const d = dist(A, B);
    const out = {
      A, B, R, d, ready: false,
      c1: { center: copy(A), r: R },
      c2: { center: copy(B), r: R },
    };
    // Intersect cannot tell two centres apart within a pixel each way.
    if (Math.abs(A.x - B.x) <= 1 && Math.abs(A.y - B.y) <= 1) return Object.assign(out, { stage: "same" });
    // Compare squares: for a slanted AB exactly 2R long, hypot can come out a
    // hair short, and the circles would then be taken to cross.
    const over = 4 * R * R - ((A.x - B.x) ** 2 + (A.y - B.y) ** 2);
    if (!(over > 0)) return Object.assign(out, { stage: over === 0 ? "touch" : "apart" });

    const D = copy(intersect(out.c1, out.c2)[0]);
    const c3 = { center: D, r: R };
    const turn = orientation(D, A, B);
    const E = select(turn, c3, out.c2);
    const F = select(turn, out.c1, c3);
    const c4 = { center: copy(E), r: R };
    const c5 = { center: copy(F), r: R };
    // The last two circles meet at D and at its mirror image in EF. When the
    // opening equals AB they only touch, so C is D; the applet skips that case
    // (|R - AB| <= 0.1) and leaves its old circles on the screen.
    const meet = Math.abs(R - d) <= NEAR ? null : intersect(c4, c5);
    const C = meet
      ? copy(dist(meet[0], D) > dist(meet[1], D) ? meet[0] : meet[1])
      : { x: E.x + F.x - D.x, y: E.y + F.y - D.y };
    return Object.assign(out, { ready: true, stage: "built", c3, c4, c5, D, E, F, C });
  }

  /** Is p inside the drawing? */
  const onBoard = (p) => p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;

  const num = (v) => String(Math.round(v * 10) / 10);

  /** The angle at v between the rays to p and q, in degrees. */
  function angleDegrees(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y;
    return Math.abs(Math.atan2(ux * wy - uy * wx, ux * wx + uy * wy)) * 180 / Math.PI;
  }

  /** What the picture shows, in words. The applet itself prints nothing. */
  function describe(state) {
    const g = compute(state);
    const side = num(g.d), R = g.R;
    if (g.stage === "same") return "A and B are on top of each other. Drag one of them away.";
    if (g.stage === "apart") {
      return `Compass ${R} is less than half of AB (${side}), so the circles about A and B do not meet. ` +
        "Open the compass wider or bring A and B closer.";
    }
    if (g.stage === "touch") {
      return `Compass ${R} is exactly half of AB (${side}), so the two circles only touch. ` +
        "Open the compass a little wider.";
    }
    let text = `Compass ${R}, AB ${side}: five equal circles give the yellow point C, and ` +
      `BC is ${num(dist(g.B, g.C))}, CA is ${num(dist(g.C, g.A))}. All three sides match.`;
    if (dist(g.C, g.D) < 1) {
      text += " The compass is about as wide as AB, so C and D are almost one point.";
    } else {
      text += ` Angle BCD is ${num(angleDegrees(g.C, g.B, g.D))}°.`;
    }
    if (!onBoard(g.C)) text += " C is off the edge of the drawing: move A and B to bring it back.";
    return text;
  }

  return {
    start, move, compute, describe, clampPoint, clampRadius,
    intersect, orientation, select, angleDegrees, onBoard,
    OPTIONS,
    constants: {
      APPLET_WIDTH, APPLET_HEIGHT, WIDTH, HEIGHT, EDGE, R_DEFAULT, R_MIN, R_MAX, SPREAD, NEAR,
    },
  };
})();

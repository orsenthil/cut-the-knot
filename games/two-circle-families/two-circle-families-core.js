"use strict";

/*
 * Two Circle Families — from Alexander Bogomolny's applet TwoCircleFamilies.
 *
 * Two foci F1 and F2 carry families of concentric circles whose radii are
 * 1, 2, 3, ... units. A point where one circle from each family cross is at
 * distances equal to the two radii from the foci, so:
 *
 *   - Ellipse:   the applet pairs radii that add to Dist + Shift units.
 *   - Parabola:  a left circle meets a vertical line; the line is chosen so
 *                its distance from a thick directrix equals the radius.
 *   - Hyperbola: the applet pairs radii whose right-minus-left difference
 *                is Shift units (one branch; flipping Shift's sign flips it).
 *
 * The applet laid the picture out on its canvas in pixels: with Unit =
 * u pixels per unit, Dist = d units between the foci and Shift = s units,
 *   x1 = trunc((width - d*u) / 2),  y0 = trunc(height / 2),  x2 = x1 + d*u,
 * and it drew radii u, 2u, ... while the radius stayed below
 * round(sqrt((width - x1)^2 + y0^2)) pixels — the distance from F1 to the
 * far top corner. This core keeps that layout (the applet suggests a
 * 400 by 300 canvas) and the bytecode's pairing loops exactly; the page
 * zooms the result to fit its board, which is presentation only.
 *
 * Options and ranges are the panel's: Unit 5..25 (default 10), Dist 1..50
 * (default 20), Shift -40..40 (default 5), and a choice of Ellipse (0,
 * default), Parabola (1) or Hyperbola (2). The applet had no messages and
 * nothing to win or lose, so this is a demo: result() is "done" once the
 * picture has been explored.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoCircleFamiliesCore. The position is
 * plain data and every function returns a new one.
 */
const TwoCircleFamiliesCore = (() => {
  const MIN_UNIT = 5;
  const MAX_UNIT = 25;
  const DEFAULT_UNIT = 10;
  const MIN_DIST = 1;
  const MAX_DIST = 50;
  const DEFAULT_DIST = 20;
  const MIN_SHIFT = -40;
  const MAX_SHIFT = 40;
  const DEFAULT_SHIFT = 5;
  /* The applet's own codes for its three checkboxes. */
  const ELLIPSE = 0;
  const PARABOLA = 1;
  const HYPERBOLA = 2;
  const WHICHES = ["ellipse", "parabola", "hyperbola"];
  /* getParameterInfo: "WIDTH (400 will do)", "HEIGHT (300 will do)". */
  const VIRTUAL_WIDTH = 400;
  const VIRTUAL_HEIGHT = 300;
  const EPS = 1e-9;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist2 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function intIn(v, fallback, lo, hi) {
    return Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : fallback;
  }

  /** The position a new picture starts from. Options may override the numbers. */
  function start(options) {
    const o = options || {};
    return {
      unit: intIn(o.unit, DEFAULT_UNIT, MIN_UNIT, MAX_UNIT),
      dist: intIn(o.dist, DEFAULT_DIST, MIN_DIST, MAX_DIST),
      shift: intIn(o.shift, DEFAULT_SHIFT, MIN_SHIFT, MAX_SHIFT),
      which: WHICHES.includes(o.which) ? o.which : "ellipse",
      explored: o.explored === true,
    };
  }

  function setUnit(state, value) {
    if (!Number.isFinite(value)) return state;
    return Object.assign({}, state, {
      unit: clamp(Math.round(value), MIN_UNIT, MAX_UNIT), explored: true,
    });
  }

  function setDist(state, value) {
    if (!Number.isFinite(value)) return state;
    return Object.assign({}, state, {
      dist: clamp(Math.round(value), MIN_DIST, MAX_DIST), explored: true,
    });
  }

  function setShift(state, value) {
    if (!Number.isFinite(value)) return state;
    return Object.assign({}, state, {
      shift: clamp(Math.round(value), MIN_SHIFT, MAX_SHIFT), explored: true,
    });
  }

  function setWhich(state, value) {
    if (!WHICHES.includes(value)) return state;
    return Object.assign({}, state, { which: value, explored: true });
  }

  /** A demo: nothing to win; the record sees it once the picture is explored. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /* ---------------------------------------------------------- intersections */

  /**
   * The crossing points of two circles, as the shared GeoSDoub helper
   * returns them: two points (the same point twice when tangent), or none.
   */
  function intersectCircles(c1, r1, c2, r2) {
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (!d || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
    if (h < EPS) return [base, { x: base.x, y: base.y }];
    return [
      { x: base.x - (dy * h) / d, y: base.y + (dx * h) / d },
      { x: base.x + (dy * h) / d, y: base.y - (dx * h) / d },
    ];
  }

  /** Crossings of a circle with the vertical line x = lineX (two, or none). */
  function intersectCircleVerticalLine(centre, r, lineX) {
    const dx = lineX - centre.x;
    if (Math.abs(dx) > r) return [];
    const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
    const p = { x: lineX, y: centre.y + dy };
    const q = { x: lineX, y: centre.y - dy };
    return [p, q];
  }

  /* --------------------------------------------------------------- families */

  /**
   * The applet's Compute(), on a canvas of the given size: the two foci,
   * both radius lists (in pixels, stepping by Unit) and the vertical lines
   * every Unit pixels. Java integer division truncates toward zero.
   */
  function families(state, width, height) {
    const w = width === undefined ? VIRTUAL_WIDTH : width;
    const h = height === undefined ? VIRTUAL_HEIGHT : height;
    const distPx = state.unit * state.dist;
    const x1 = Math.trunc((w - distPx) / 2);
    const y0 = Math.trunc(h / 2);
    const x2 = x1 + distPx;
    const maxRadiusPx = Math.round(Math.hypot(w - x1, y0));
    const radiiPx = [];
    for (let r = state.unit; r < maxRadiusPx; r += state.unit) radiiPx.push(r);
    const lineXs = [];
    for (let x = 0; x < w; x += state.unit) lineXs.push(x);
    const focusIndex = Math.round(x1 / state.unit);
    const sign = state.shift < 0 ? -1 : 1;
    const directrixIndex = focusIndex - 2 * state.shift;
    return {
      width: w, height: h,
      x1: x1, x2: x2, y0: y0, distPx: distPx,
      maxRadiusPx: maxRadiusPx,
      leftCentre: { x: x1, y: y0 },
      rightCentre: { x: x2, y: y0 },
      radiiPx: radiiPx,
      lineXs: lineXs,
      focusIndex: focusIndex, sign: sign,
      directrixIndex: directrixIndex,
      directrixX: directrixIndex * state.unit,
    };
  }

  function insideCanvas(p, fam) {
    return p.x >= 0 && p.x < fam.width && p.y >= 0 && p.y < fam.height;
  }

  /**
   * The applet's three pairing loops, transcribed from the bytecode.
   * Index i means radius (i + 1) units. Ellipse and hyperbola only plot a
   * pair when its first crossing lies in the canvas rectangle (the two
   * crossings share an x and sit symmetrically in y, so both do); parabola
   * plots every crossing its loop reaches.
   */
  function buildPairs(state, fam) {
    const pairs = [];
    const n = fam.radiiPx.length;
    if (state.which === "ellipse") {
      for (let i = 0; i < state.dist + state.shift; i++) {
        const j = state.dist - i + state.shift - 2;
        if (i < 0 || i >= n || j < 0 || j >= n) continue;
        const points = intersectCircles(fam.leftCentre, fam.radiiPx[i],
          fam.rightCentre, fam.radiiPx[j]);
        if (!points.length || !insideCanvas(points[0], fam)) continue;
        pairs.push({
          leftIndex: i, rightIndex: j, lineIndex: null,
          leftRadius: fam.radiiPx[i], rightRadius: fam.radiiPx[j], lineX: null,
          points: points,
        });
      }
    } else if (state.which === "hyperbola") {
      for (let i = 0; i < 3 * state.dist + Math.abs(state.shift); i++) {
        const j = i + state.shift;
        if (i < 0 || i >= n || j < 0 || j >= n) continue;
        const points = intersectCircles(fam.leftCentre, fam.radiiPx[i],
          fam.rightCentre, fam.radiiPx[j]);
        if (!points.length || !insideCanvas(points[0], fam)) continue;
        pairs.push({
          leftIndex: i, rightIndex: j, lineIndex: null,
          leftRadius: fam.radiiPx[i], rightRadius: fam.radiiPx[j], lineX: null,
          points: points,
        });
      }
    } else {
      const s = fam.sign;
      for (let i = 0; ; i++) {
        let j = fam.focusIndex + i * s + s - 2 * state.shift;
        if (s < 0) j -= 2;
        if (j * state.unit > fam.width) break;
        if (j < 0) break;
        if (j >= fam.lineXs.length - 1 || i >= n - 1) continue;
        const points = intersectCircleVerticalLine(fam.leftCentre,
          fam.radiiPx[i + 1], fam.lineXs[j + 1]);
        if (!points.length) continue;
        pairs.push({
          leftIndex: i + 1, rightIndex: null, lineIndex: j + 1,
          leftRadius: fam.radiiPx[i + 1], rightRadius: null,
          lineX: fam.lineXs[j + 1],
          points: points,
        });
      }
    }
    return pairs;
  }

  /** Everything the page draws for one position, in virtual pixels. */
  function layout(state, width, height) {
    const fam = families(state, width, height);
    const pairs = buildPairs(state, fam);
    const points = [];
    for (const pair of pairs) for (const p of pair.points) points.push(p);

    /* Bounds of what the applet drew: left circles always, right circles
       except for the parabola, vertical lines for the parabola. */
    const rMax = fam.radiiPx.length ? fam.radiiPx[fam.radiiPx.length - 1] : 0;
    let minX = fam.x1 - rMax, maxX = fam.x1 + rMax;
    let minY = fam.y0 - rMax, maxY = fam.y0 + rMax;
    if (state.which !== "parabola") {
      minX = Math.min(minX, fam.x2 - rMax);
      maxX = Math.max(maxX, fam.x2 + rMax);
    } else if (fam.lineXs.length) {
      minX = Math.min(minX, 0);
      maxX = Math.max(maxX, fam.lineXs[fam.lineXs.length - 1]);
      minY = Math.min(minY, 0);
      maxY = Math.max(maxY, fam.height);
    }
    return Object.assign({}, fam, {
      pairs: pairs,
      points: points,
      bounds: { minX: minX, maxX: maxX, minY: minY, maxY: maxY },
    });
  }

  /* ------------------------------------------------------------- curve sums */

  /**
   * The constant each mode holds fixed, in units. Ellipse pairs add to
   * Dist + Shift; hyperbola pairs differ (right minus left) by Shift;
   * the parabola's directrix sits -2*Shift units from F1 (up to the
   * applet's rounding of x1/Unit to a whole line).
   */
  function curveInfo(state, lay) {
    const fam = lay || families(state);
    const halfFoci = state.dist / 2;
    return {
      which: state.which,
      code: state.which === "ellipse" ? ELLIPSE
        : state.which === "parabola" ? PARABOLA : HYPERBOLA,
      fociDistUnits: state.dist,
      sumUnits: state.dist + state.shift,
      diffUnits: state.shift,
      absDiffUnits: Math.abs(state.shift),
      ellipseAUnits: (state.dist + state.shift) / 2,
      hyperbolaAUnits: Math.abs(state.shift) / 2,
      halfFociUnits: halfFoci,
      directrixOffsetUnits: (fam.directrixX - fam.x1) / state.unit,
      focusDirectrixUnits: Math.abs(fam.directrixX - fam.x1) / state.unit,
    };
  }

  function distinctPoints(lay) {
    const seen = new Set();
    const out = [];
    for (const p of lay.points) {
      const key = p.x.toFixed(3) + "," + p.y.toFixed(3);
      if (!seen.has(key)) { seen.add(key); out.push(p); }
    }
    return out;
  }

  /** A short status line; the algebra stays in the maths section. */
  function describe(state, lay) {
    const info = curveInfo(state, lay || layout(state));
    const dots = distinctPoints(lay || layout(state));
    const shown = dots.length === 1 ? "1 dot" : dots.length + " dots";
    if (state.which === "ellipse") {
      if (!dots.length) {
        return `Ellipse: no crossing dots fit these families. The two radii would add to ` +
          `${info.sumUnits} units, but the foci are ${state.dist} units apart.`;
      }
      if (state.shift < 0) {
        return `Ellipse settings, Shift ${state.shift}: the radii add to ${info.sumUnits} units, ` +
          `less than the ${state.dist} units between the foci, so the circles cannot meet.`;
      }
      if (state.shift === 0) {
        return `Ellipse settings, Shift 0: each dot's two distances add to ${info.sumUnits} units, ` +
          `exactly the foci distance, so the dots lie on the segment between the foci. ${shown}.`;
      }
      return `Ellipse: each blue dot is ${info.sumUnits} units in total from the two red foci, ` +
        `which are ${state.dist} units apart. ${shown}.`;
    }
    if (state.which === "hyperbola") {
      if (!dots.length) {
        return `Hyperbola: no crossing dots fit these families. The radii would differ by ` +
          `${info.absDiffUnits} units and the foci are ${state.dist} units apart.`;
      }
      if (state.shift === 0) {
        return `Hyperbola settings, Shift 0: each dot is equally far from both foci, ` +
          `so the dots lie on the line halfway between them. ${shown}.`;
      }
      return `Hyperbola: each blue dot's distances to the foci differ by ${info.absDiffUnits} units ` +
        `(right minus left is ${state.shift}), so this is one branch. Flip Shift's sign for the other. ${shown}.`;
    }
    if (!dots.length) {
      return `Parabola: no crossing dots fit these families at Unit ${state.unit}, ` +
        `Dist ${state.dist}, Shift ${state.shift}.`;
    }
    if (state.shift === 0) {
      return `Parabola settings, Shift 0: the directrix passes through the focus, so the curve ` +
        `has collapsed. ${shown} on the axis.`;
    }
    return `Parabola: each blue dot is the same distance from the left red focus and from the ` +
      `thick directrix line. ${shown}.`;
  }

  return {
    MIN_UNIT: MIN_UNIT, MAX_UNIT: MAX_UNIT, DEFAULT_UNIT: DEFAULT_UNIT,
    MIN_DIST: MIN_DIST, MAX_DIST: MAX_DIST, DEFAULT_DIST: DEFAULT_DIST,
    MIN_SHIFT: MIN_SHIFT, MAX_SHIFT: MAX_SHIFT, DEFAULT_SHIFT: DEFAULT_SHIFT,
    ELLIPSE: ELLIPSE, PARABOLA: PARABOLA, HYPERBOLA: HYPERBOLA,
    WHICHES: WHICHES.slice(),
    VIRTUAL_WIDTH: VIRTUAL_WIDTH, VIRTUAL_HEIGHT: VIRTUAL_HEIGHT,
    clamp: clamp, distance: dist2,
    start: start, setUnit: setUnit, setDist: setDist, setShift: setShift,
    setWhich: setWhich, result: result,
    intersectCircles: intersectCircles,
    intersectCircleVerticalLine: intersectCircleVerticalLine,
    families: families, layout: layout, curveInfo: curveInfo,
    distinctPoints: distinctPoints, describe: describe,
  };
})();

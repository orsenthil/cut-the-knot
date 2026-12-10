"use strict";

/*
 * Wundt Block, from Alexander Bogomolny's applet WundtBlock.
 *
 * Two congruent curved strips ("laminas" on the page) sit one below the
 * other. The lower one can look longer and flatter than the upper one,
 * even though the second is only the first moved straight down: it is the
 * first shape translated, so every length and the area agree exactly.
 *
 * One lamina is the region between two circular arcs of the same radius R:
 *   top arc:    centre C,           angles Alpha down to -Alpha + one step
 *   bottom arc: centre C + (0, D),  angles -Alpha*K up to Alpha*K + one step
 * A point at angle t on an arc about centre (cx, cy) is
 * (cx + R sin t, cy - R cos t). The applet walks that outline as a polygon
 * of N = max(20, round(R/3)) steps per arc, and this core walks the same
 * points: the top arc has steps j = 0..N-1 and the bottom arc has steps
 * i = 0..N+1, then the outline closes back to its first point. Both
 * laminas are built by the one routine below from the same parameters, so
 * changing a centre only translates the result.
 *
 * With a w x h canvas the applet sets
 *   R = Rcoef * h,  D = Dcoef * h,  Alpha = pi * AlphaCoef,  K = Kcoef,
 *   X = trunc(w/2),  Y = TopMargin + R,  TopMargin = 10,
 * and puts lamina i at centre (X, Y + i*D). Its four scrollbars give the
 * coefficients as raw/100, raw/100, raw/1000 and raw/100 respectively;
 * AWT stops a scrollbar's value at maximum - visible, hence the reachable
 * raw ranges in LIMITS below.
 *
 * This file is the applet's logic and nothing else: no document, no
 * window, no storage. It defines one global, WundtBlockCore, so the page
 * loads it with a plain <script> and porting/check-wundt-block.mjs loads
 * it in Node. The position is plain data (four raw slider values, two
 * centres, the stacking order and a move count); no function changes its
 * argument.
 */
const WundtBlockCore = (() => {
  // The page embeds the applet at 500 x 400 in total; the drawing canvas
  // is what is left above the south control panel. Our board keeps the
  // 500 width and uses 320 for that canvas height, which is the height
  // R and D are measured from.
  const BOARD = Object.freeze({ width: 500, height: 320 });
  const TOP_MARGIN = 10;

  // WundtBlockCanvas constructor fields.
  const DEFAULTS = Object.freeze({ radius: 200, gap: 15, sweep: 100, lower: 90 });

  // The four AWT scrollbars: Scrollbar(0, value, visible, min, max), and a
  // value can climb only to max - visible.
  const SCROLLBARS = Object.freeze({
    radius: Object.freeze({ value: 200, visible: 2, min: 20, max: 400 }),
    gap: Object.freeze({ value: 15, visible: 5, min: 1, max: 60 }),
    sweep: Object.freeze({ value: 100, visible: 50, min: 20, max: 200 }),
    lower: Object.freeze({ value: 90, visible: 5, min: 80, max: 100 }),
  });
  const LIMITS = Object.freeze({
    radius: Object.freeze([20, 398]),
    gap: Object.freeze([1, 55]),
    sweep: Object.freeze([20, 150]),
    lower: Object.freeze([80, 95]),
  });
  const OPTIONS = Object.freeze(["radius", "gap", "sweep", "lower"]);

  /** Math.round(double), which Java defines as floor(x + 0.5). */
  function javaRound(x) {
    return Math.floor(x + 0.5);
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (v) => typeof v === "number" && Number.isFinite(v);

  /** A raw slider value: an integer inside that scrollbar's reachable range. */
  function clampOption(key, value) {
    const range = LIMITS[key];
    if (!range) return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return clamp(javaRound(n), range[0], range[1]);
  }

  /** R, D, Alpha, K and the step count N for a set of raw slider values. */
  function derived(raw) {
    const R = (raw.radius / 100) * BOARD.height;
    const D = (raw.gap / 100) * BOARD.height;
    const Alpha = Math.PI * (raw.sweep / 1000);
    const K = raw.lower / 100;
    return {
      Rcoef: raw.radius / 100,
      Dcoef: raw.gap / 100,
      AlphaCoef: raw.sweep / 1000,
      Kcoef: K,
      R,
      D,
      Alpha,
      K,
      N: Math.max(20, javaRound(R / 3)),
      X: Math.trunc(BOARD.width / 2),
      Y: TOP_MARGIN + R,
    };
  }

  /**
   * The stacked centres after a Reset: lamina at stacking position i gets
   * centre (X, Y + i*D), in whatever order the laminas currently stack.
   */
  function resetCentres(params, order) {
    const centres = [null, null];
    (order || [0, 1]).forEach((index, i) => {
      centres[index] = { x: params.X, y: params.Y + i * params.D };
    });
    return centres;
  }

  /** The opening position, optionally with raw slider values to start from. */
  function start(options) {
    const raw = { ...DEFAULTS };
    const o = options || {};
    for (const key of OPTIONS) {
      if (o[key] !== undefined) {
        const v = clampOption(key, o[key]);
        if (v !== null) raw[key] = v;
      }
    }
    const params = derived(raw);
    return {
      ...raw,
      centres: resetCentres(params, [0, 1]),
      order: [0, 1],
      moves: 0,
    };
  }

  /**
   * One slider moves. As in the applet's adjustment listener, the picture
   * is then Reset: both laminas go back to the stacked centres for the new
   * parameters, keeping the current stacking order.
   */
  function option(state, key, value) {
    const v = clampOption(key, value);
    if (v === null) return state;
    const raw = { radius: state.radius, gap: state.gap, sweep: state.sweep, lower: state.lower };
    raw[key] = v;
    const params = derived(raw);
    return {
      ...state,
      ...raw,
      centres: resetCentres(params, state.order),
      moves: (state.moves || 0) + 1,
    };
  }

  /** The outline points of one lamina about `centre`, in drawing order. */
  function laminaPoints(params, centre) {
    const { R, D, Alpha, K, N } = params;
    const points = [];
    const stepTop = (2 * Alpha) / N;
    for (let j = 0; j < N; j++) {
      const t = Alpha - j * stepTop;
      points.push({ x: centre.x + R * Math.sin(t), y: centre.y - R * Math.cos(t) });
    }
    const halfLower = Alpha * K;
    const stepLower = (2 * halfLower) / N;
    for (let i = 0; i <= N + 1; i++) {
      const t = -halfLower + i * stepLower;
      points.push({ x: centre.x + R * Math.sin(t), y: centre.y + D - R * Math.cos(t) });
    }
    return points;
  }

  /** The same outline, ready to draw: points plus the facts a page reads. */
  function lamina(state, index) {
    const params = derived(state);
    const centre = state.centres[index];
    const points = laminaPoints(params, centre);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    let twiceArea = 0;
    let perimeter = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      twiceArea += a.x * b.y - b.x * a.y;
      perimeter += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const { R, D, Alpha, K } = params;
    return {
      index,
      centre: { ...centre },
      handle: handlePoint(state, index),
      points,
      bbox: {
        minX, minY, maxX, maxY,
        width: maxX - minX,
        height: maxY - minY,
      },
      area: Math.abs(twiceArea) / 2,
      perimeter,
      // The two arcs of the ideal (un-stepped) lamina.
      topArc: { centre: { ...centre }, radius: R, halfAngle: Alpha },
      bottomArc: { centre: { x: centre.x, y: centre.y + D }, radius: R, halfAngle: Alpha * K },
      topChord: 2 * R * Math.sin(Alpha),
      bottomChord: 2 * R * Math.sin(Alpha * K),
      topArcLength: 2 * R * Alpha,
      bottomArcLength: 2 * R * Alpha * K,
      middleThickness: D,
    };
  }

  /**
   * Where a visible grip for this lamina sits: midway between its two
   * arcs at the centre line, (centre.x, centre.y - R + D/2). Dragging any
   * point of the lamina moves the centre by the same amount, so the grip
   * is just centre + (0, -R + D/2).
   */
  function handleOffset(state) {
    const params = derived(state);
    return { x: 0, y: -params.R + params.D / 2 };
  }

  function handlePoint(state, index) {
    const off = handleOffset(state);
    const c = state.centres[index];
    return { x: c.x + off.x, y: c.y + off.y };
  }

  /** A new position with one lamina moved by (dx, dy); nothing else changes. */
  function moveLamina(state, index, dx, dy) {
    if (!finite(dx) || !finite(dy) || (index !== 0 && index !== 1)) return state;
    const centres = state.centres.map((c, i) =>
      i === index ? { x: c.x + dx, y: c.y + dy } : { ...c });
    return { ...state, centres, moves: (state.moves || 0) + 1 };
  }

  /** A new position with one lamina's grip moved to `p`. */
  function moveHandleTo(state, index, p) {
    if (!p || !finite(p.x) || !finite(p.y)) return state;
    const at = handlePoint(state, index);
    return moveLamina(state, index, p.x - at.x, p.y - at.y);
  }

  /** The grabbed lamina is drawn on top from now on (the mover promotes it). */
  function grab(state, index) {
    if (index !== 0 && index !== 1) return state;
    const order = state.order.filter((i) => i !== index);
    order.push(index);
    if (order.join(",") === state.order.join(",")) return state;
    return { ...state, order };
  }

  /** Point in polygon, even-odd ray cast; the outline is the lamina itself. */
  function pointInPolygon(p, points) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i];
      const b = points[j];
      if ((a.y > p.y) !== (b.y > p.y) &&
          p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
    return inside;
  }

  /**
   * Which lamina, if any, contains the point. The last-drawn lamina is
   * asked first, as in the mover that searches its list backwards.
   */
  function hitTest(state, p) {
    if (!p || !finite(p.x) || !finite(p.y)) return -1;
    for (let s = state.order.length - 1; s >= 0; s--) {
      const index = state.order[s];
      if (pointInPolygon(p, laminaPoints(derived(state), state.centres[index]))) {
        return index;
      }
    }
    return -1;
  }

  /** True when the lower arc of one lamina and the top arc of the next lie on the same circle. */
  function edgesShareCircle(state) {
    const params = derived(state);
    const order = state.order;
    const upper = state.centres[order[0]];
    const lower = state.centres[order[1]];
    return lower.x === upper.x && Math.abs(lower.y - (upper.y + params.D)) < 1e-9;
  }

  /** A plain-English reading of the picture; no win or loss exists here. */
  function describe(state) {
    const a = lamina(state, 0);
    const b = lamina(state, 1);
    const placed = edgesShareCircle(state)
      ? " Their touching edges lie on the same circle just now."
      : " Drag one onto the other and the touching edges can share a circle.";
    return `Both laminas are ${Math.round(a.bbox.width)} units wide and ${Math.round(a.bbox.height)} units tall, ` +
      `with the same area ${Math.round(a.area)}; neither is longer in measure.` + placed;
  }

  /** An illustration has no win and no loss. */
  function result() {
    return null;
  }

  return {
    BOARD, TOP_MARGIN, DEFAULTS, SCROLLBARS, LIMITS, OPTIONS,
    javaRound, clampOption, derived, resetCentres, start, option,
    laminaPoints, lamina, handleOffset, handlePoint,
    moveLamina, moveHandleTo, grab, pointInPolygon, hitTest,
    edgesShareCircle, describe, result,
  };
})();

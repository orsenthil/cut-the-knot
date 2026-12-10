"use strict";

/*
 * Venn: one, two or three coloured circles on a board. Each circle can be
 * On (its interior matters), Off (its exterior matters) or neutral (its
 * contour is drawn but it sets no condition and paints nothing itself).
 * With two or three circles the choices are combined with AND or OR:
 *
 *   AND  a point is painted, in every non-neutral colour, only when it
 *        satisfies every On/Off choice at once (inside each On circle and
 *        outside each Off circle; neutral circles are ignored).
 *   OR   each On/Off circle paints its own side in its own colour,
 *        independently of the others, so overlaps are painted more than once.
 *
 * With one circle AND and OR are the same.
 *
 * The key idea the code relies on is that painting is decided point by
 * point: membership of a point in each disc, plus the mode of each circle,
 * determines exactly which colours cover that point. Circles are plain
 * data {centre, rim}; the radius is the distance between them, so dragging
 * the centre moves the whole circle and dragging the rim resizes it.
 *
 * This file is DOM-free logic only. It defines one global, VennCore.
 */
const VennCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const COLOURS = ["red", "green", "blue"];
  const LABELS = { red: "Red", green: "Green", blue: "Blue" };
  const MODES = ["on", "off", "irr"];
  const MODE_WORDS = { on: "On", off: "Off", irr: "-" };
  const OPERATIONS = ["and", "or", "xor"];

  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const isPoint = (p) => !!p && isNum(p.x) && isNum(p.y);
  const clonePoint = (p) => ({ x: p.x, y: p.y });
  const cloneCircle = (c) => ({ centre: clonePoint(c.centre), rim: clonePoint(c.rim) });

  function cloneState(state) {
    return {
      width: state.width,
      height: state.height,
      count: state.count,
      operation: state.operation,
      modes: { red: state.modes.red, green: state.modes.green, blue: state.modes.blue },
      circles: state.circles.map(cloneCircle),
    };
  }

  /** Distance from centre to rim point: the circle's radius. */
  function radiusOf(circle) {
    return Math.hypot(circle.rim.x - circle.centre.x, circle.rim.y - circle.centre.y);
  }

  /**
   * The starting layout for 1, 2 or 3 circles on a width x height board.
   * One circle sits centred; two sit side by side overlapping; three form
   * a triangle (two above, one below) close enough that each pair overlaps
   * and all three share a small central region.
   */
  function layout(count, width, height) {
    const W = width === undefined ? WIDTH : width;
    const H = height === undefined ? HEIGHT : height;
    const mk = (cx, cy, r) => ({ centre: { x: cx, y: cy }, rim: { x: cx + r, y: cy } });
    if (count === 1) {
      const y = Math.trunc(H / 2);
      const r = Math.round((y * 2) / 3);
      return [mk(Math.trunc(W / 2), y, r)];
    }
    if (count === 2) {
      const y = Math.trunc(H / 2);
      const r = Math.round((y * 2) / 3);
      const off = Math.trunc(r / 3);
      const x1 = Math.trunc(W / 2) - off;
      const x2 = Math.trunc(W / 2) + off;
      return [mk(x1, y, r), mk(x2, y, r)];
    }
    if (count === 3) {
      const t = Math.trunc(H / 3);
      const r = Math.round(((t / 2) * Math.sqrt(3) * 9) / 10);
      const x0 = Math.trunc((W - t) / 2);
      return [
        mk(x0, t, r),
        mk(x0 + t, t, r),
        mk(x0 + Math.trunc(t / 2), 2 * t, r),
      ];
    }
    return [];
  }

  function start(options) {
    const o = options || {};
    const count = o.count === 1 || o.count === 2 || o.count === 3 ? o.count : 1;
    const operation = OPERATIONS.indexOf(o.operation) >= 0 ? o.operation : "or";
    const modes = { red: "irr", green: "irr", blue: "irr" };
    if (o.modes) {
      COLOURS.forEach((c) => {
        if (MODES.indexOf(o.modes[c]) >= 0) modes[c] = o.modes[c];
      });
    }
    let circles;
    if (Array.isArray(o.circles) && o.circles.length === count &&
        o.circles.every((c) => c && isPoint(c.centre) && isPoint(c.rim))) {
      circles = o.circles.map(cloneCircle);
    } else {
      circles = layout(count);
    }
    return { width: WIDTH, height: HEIGHT, count, operation, modes, circles };
  }

  /** Which controls are usable for a given circle count. */
  function enabledFor(count) {
    return {
      red: true,
      green: count >= 2,
      blue: count >= 3,
      operation: count >= 2,
    };
  }

  function presentColours(state) {
    return COLOURS.slice(0, state.count);
  }

  /** The contours always drawn: every circle present, whatever its mode. */
  function contours(state) {
    return presentColours(state);
  }

  function inBoard(state, p) {
    return isPoint(p) && p.x >= 0 && p.x <= state.width && p.y >= 0 && p.y <= state.height;
  }

  /** Strictly inside a disc: distance to the centre less than the radius. */
  function inside(circle, p) {
    if (!isPoint(p)) return false;
    const r = radiusOf(circle);
    const dx = p.x - circle.centre.x;
    const dy = p.y - circle.centre.y;
    return dx * dx + dy * dy < r * r;
  }

  /** Membership of a point in each present disc, in red/green/blue order. */
  function membership(state, p) {
    return state.circles.map((c) => inside(c, p));
  }

  /**
   * The colours painted at a point, in red, green, blue order (the order
   * they are laid down, so overlaps blend). This is the drawing rule:
   * one circle paints its interior (On) or exterior (Off) and neutral
   * paints nothing; but with AND the region built from every On/Off
   * choice is painted again in each non-neutral colour, while with OR
   * each circle paints its own side independently. Any other operation
   * value paints nothing with two or three circles.
   */
  function layersAt(state, p) {
    if (!inBoard(state, p)) return [];
    const present = presentColours(state);
    const ins = membership(state, p);
    const modeOf = (i) => state.modes[present[i]];

    if (state.count === 1) {
      const m = modeOf(0);
      if (m === "on" && ins[0]) return ["red"];
      if (m === "off" && !ins[0]) return ["red"];
      return [];
    }

    if (state.operation === "and") {
      let inRegion = true;
      for (let i = 0; i < present.length; i++) {
        const m = modeOf(i);
        if (m === "on") inRegion = inRegion && ins[i];
        else if (m === "off") inRegion = inRegion && !ins[i];
      }
      if (!inRegion) return [];
      return present.filter((c, i) => modeOf(i) !== "irr");
    }

    if (state.operation === "or") {
      const out = [];
      for (let i = 0; i < present.length; i++) {
        const m = modeOf(i);
        if ((m === "on" && ins[i]) || (m === "off" && !ins[i])) out.push(present[i]);
      }
      return out;
    }

    return [];
  }

  /** Change the number of circles. Positions reset to the new layout. */
  function setCount(state, count) {
    if (count !== 1 && count !== 2 && count !== 3) return null;
    const next = cloneState(state);
    next.count = count;
    next.circles = layout(count, state.width, state.height);
    return next;
  }

  /** Put the current number of circles back to the starting layout. */
  function resetCircles(state) {
    const next = cloneState(state);
    next.circles = layout(state.count, state.width, state.height);
    return next;
  }

  /** Set one circle to On, Off or neutral ("irr"). Absent circles refuse. */
  function setMode(state, colour, mode) {
    const idx = COLOURS.indexOf(colour);
    if (idx < 0 || idx >= state.count) return null;
    if (MODES.indexOf(mode) < 0) return null;
    const next = cloneState(state);
    next.modes[colour] = mode;
    return next;
  }

  /** Combine circles with AND or OR. Needs at least two circles. */
  function setOperation(state, operation) {
    if (state.count < 2) return null;
    if (OPERATIONS.indexOf(operation) < 0) return null;
    const next = cloneState(state);
    next.operation = operation;
    return next;
  }

  /** Move a whole circle: centre and rim travel together, radius kept. */
  function moveCentre(state, index, point) {
    if (index < 0 || index >= state.count || !isPoint(point)) return null;
    const next = cloneState(state);
    const c = next.circles[index];
    const dx = point.x - c.centre.x;
    const dy = point.y - c.centre.y;
    c.centre = clonePoint(point);
    c.rim = { x: c.rim.x + dx, y: c.rim.y + dy };
    return next;
  }

  /** Resize a circle by moving its rim point; the centre stays put. */
  function moveRim(state, index, point) {
    if (index < 0 || index >= state.count || !isPoint(point)) return null;
    const next = cloneState(state);
    next.circles[index].rim = clonePoint(point);
    return next;
  }

  /** A plain sentence describing the current painting, for the status line. */
  function summary(state) {
    const present = presentColours(state);
    const words = present.map((c) => `${LABELS[c]} ${state.modes[c] === "irr" ? "neutral" : MODE_WORDS[state.modes[c]]}`).join(", ");
    let text = `${present.length === 1 ? "One circle" : present.length + " circles"}: ${words}. `;
    if (state.count === 1) {
      text += state.modes.red === "irr"
        ? "Neutral draws only the outline."
        : "With one circle, the AND/OR choice makes no difference.";
    } else if (state.operation === "and") {
      text += "AND: painted only where every On/Off choice holds at once; neutral circles set no condition.";
    } else {
      text += "OR: each On/Off circle paints its own side in its own colour.";
    }
    return text;
  }

  /** A demonstration with nothing to win or lose, so this is always null. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, COLOURS, LABELS, MODES, MODE_WORDS, OPERATIONS,
    layout, start, enabledFor, presentColours, contours,
    inBoard, inside, membership, layersAt,
    setCount, resetCircles, setMode, setOperation,
    moveCentre, moveRim, radiusOf, summary, result,
  };
})();

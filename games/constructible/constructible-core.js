"use strict";

/*
 * Constructible — nested square roots built from semicircles.
 *
 * For a chosen n the picture draws n semicircles, one after another around
 * the origin.  The lengths involved are
 *
 *   d0 = n,  d1 = sqrt(d0) + (n-1),  d2 = sqrt(d1) + (n-2),  ...,
 *   d(n-1) = sqrt(d(n-2)) + 1,
 *
 * and the number the whole construction builds is sqrt(d(n-1)), namely
 * sqrt(1 + sqrt(2 + sqrt(3 + ... + sqrt(n) ...))).  Each step is a
 * geometric-mean step: a semicircle on a diameter running from -1 to d on
 * one axis meets the other axis at distance sqrt(d) from the origin (the
 * two parts of the diameter are 1 and d), and that distance is then lengthened
 * by the next whole number to become the next diameter's far end.
 *
 * This file is the mathematics and nothing else: no document, no window, no
 * storage.  It defines one global, ConstructibleCore, so the page loads it
 * with a plain <script> and porting/check-constructible.mjs loads it in Node.
 * The position is plain data (numbers and booleans), so it can be saved and
 * handed on as it is.
 *
 * Coordinates in geometry() are board units on the applet's 400x400 square:
 * the origin is the centre, one unit is 100/n board units (the axes run the
 * full width), math y points up, screen y points down.
 */

const ConstructibleCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 400 };
  const CENTER = { x: 200, y: 200 };
  const MIN_N = 2;
  const MAX_N = 124;
  const DEFAULT_N = 5;
  const MIN_ACC_EXP = 0;
  const MAX_ACC_EXP = 5;
  const DEFAULT_ACC_EXP = 2;
  // Labels are only drawn below this n: at n = 32 and above they would
  // crowd the picture (the applet's cut-off).
  const LABEL_LIMIT = 32;

  const point = (x, y) => ({ x, y });

  function isIntegerIn(v, lo, hi) {
    return Number.isInteger(v) && v >= lo && v <= hi;
  }

  function normalizeInt(v, lo, hi, fallback) {
    if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  /** The position a new picture starts from: n = 5, accuracy 10^2, labels on. */
  function start(options) {
    const o = options || {};
    return {
      n: normalizeInt(o.n, MIN_N, MAX_N, DEFAULT_N),
      accuracyExp: normalizeInt(o.accuracyExp, MIN_ACC_EXP, MAX_ACC_EXP, DEFAULT_ACC_EXP),
      labels: o.labels === undefined ? true : !!o.labels,
      explored: false,
    };
  }

  /** Back to the opening picture, keeping whether this one has been explored. */
  function reset(state) {
    const s = start({});
    s.explored = !!(state && state.explored);
    return s;
  }

  /**
   * Set one option.  An n or accuracy outside its range, or not a whole
   * number, leaves the state untouched (the typed-entry behaviour).
   */
  function setOption(state, name, value) {
    if (name === "n" && isIntegerIn(value, MIN_N, MAX_N)) {
      return Object.assign({}, state, { n: value, explored: true });
    }
    if (name === "accuracyExp" && isIntegerIn(value, MIN_ACC_EXP, MAX_ACC_EXP)) {
      return Object.assign({}, state, { accuracyExp: value, explored: true });
    }
    if (name === "labels") {
      return Object.assign({}, state, { labels: !!value, explored: true });
    }
    return state;
  }

  /** The "<" / ">" steppers for n: a step past either end does nothing. */
  function changeN(state, delta) {
    if (!Number.isInteger(delta)) return state;
    return setOption(state, "n", state.n + delta);
  }

  /** The "<" / ">" steppers for the accuracy exponent. */
  function changeAccuracy(state, delta) {
    if (!Number.isInteger(delta)) return state;
    return setOption(state, "accuracyExp", state.accuracyExp + delta);
  }

  /** The lengths d0 ... d(n-1) described at the top of this file. */
  function steps(n) {
    if (!Number.isInteger(n) || n < 1) return [];
    const out = [n];
    let d = n;
    for (let i = 0; i < n - 1; i++) {
      d = Math.sqrt(d) + (n - i - 1);
      out.push(d);
    }
    return out;
  }

  /** The finished nested radical sqrt(1 + sqrt(2 + ... + sqrt(n))). */
  function nestedRadical(n) {
    const ds = steps(n);
    return ds.length ? Math.sqrt(ds[ds.length - 1]) : NaN;
  }

  /** The tail sqrt(k + sqrt(k+1 + ... + sqrt(n))) for 1 <= k <= n. */
  function tail(n, k) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || k < 1 || k > n) return NaN;
    let t = Math.sqrt(n);
    for (let j = n - 1; j >= k; j--) t = Math.sqrt(j + t);
    return t;
  }

  /** Accuracy as a plain number: 10^accuracyExp (1, 10, 100, ...). */
  function accuracyOf(state) {
    return Math.pow(10, state.accuracyExp);
  }

  /** The label value: the length rounded to the accuracy, as a number. */
  function labelValue(value, accuracyExp) {
    const acc = Math.pow(10, accuracyExp);
    return Math.round(value * acc) / acc;
  }

  /**
   * The label text: the rounded length with trailing zeros dropped but one
   * decimal place kept, so 5 shows as "5.0" and 5.50... as "5.5".
   */
  function formatLabel(value, accuracyExp) {
    const acc = Math.pow(10, accuracyExp);
    let s = (Math.round(value * acc) / acc).toFixed(accuracyExp);
    if (accuracyExp > 0) {
      s = s.replace(/0+$/, "").replace(/\.$/, ".0");
    } else {
      s += ".0";
    }
    return s;
  }

  /** Whether the arc labels are actually drawn for this state. */
  function labelsVisible(state) {
    return !!state.labels && state.n < LABEL_LIMIT;
  }

  /** A full expression for small n, an abbreviated one for large n. */
  function expression(n) {
    if (!Number.isInteger(n) || n < 1) return "";
    if (n > 6) return "√(1+√(2+…+√" + n + "))";
    let s = "√" + n;
    for (let k = n - 1; k >= 1; k--) s = "√(" + k + "+" + s + ")";
    return s;
  }

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /**
   * Every drawn thing, in board units.  Arcs rotate south, west, north,
   * east, south, ... (screen directions).  angles are screen radians for
   * Geom's arc (y down, clockwise positive), so south is 0..PI, west is
   * PI/2..3PI/2, north is PI..2PI and east is -PI/2..PI/2.
   */
  function geometry(state) {
    const n = state.n;
    const unit = Math.min(VIEW.width, VIEW.height) / (4 * n);
    const toScreen = (m) => point(CENTER.x + m.x * unit, CENTER.y - m.y * unit);
    const ds = steps(n);
    const arcs = ds.map((d, i) => {
      const q = i % 4;
      const root = Math.sqrt(d);
      let centreMath, endsMath, outerMath, interceptMath, startAngle, endAngle, direction;
      if (q === 0) {
        centreMath = point((d - 1) / 2, 0);
        endsMath = [point(-1, 0), point(d, 0)];
        outerMath = point(d, 0);
        interceptMath = point(0, -root);
        startAngle = 0; endAngle = Math.PI; direction = "south";
      } else if (q === 1) {
        centreMath = point(0, (d - 1) / 2);
        endsMath = [point(0, -1), point(0, d)];
        outerMath = point(0, d);
        interceptMath = point(-root, 0);
        startAngle = Math.PI / 2; endAngle = 3 * Math.PI / 2; direction = "west";
      } else if (q === 2) {
        centreMath = point(-(d - 1) / 2, 0);
        endsMath = [point(-d, 0), point(1, 0)];
        outerMath = point(-d, 0);
        interceptMath = point(0, root);
        startAngle = Math.PI; endAngle = 2 * Math.PI; direction = "north";
      } else {
        centreMath = point(0, -(d - 1) / 2);
        endsMath = [point(0, -d), point(0, 1)];
        outerMath = point(0, -d);
        interceptMath = point(root, 0);
        startAngle = -Math.PI / 2; endAngle = Math.PI / 2; direction = "east";
      }
      const outer = toScreen(outerMath);
      // Where the label sits beside the outer end of the diameter.
      const labelOffset = [
        { x: 0, y: 16 },
        { x: 24, y: -4 },
        { x: 0, y: -8 },
        { x: -24, y: 4 },
      ][q];
      return {
        i: i,
        quadrant: q,
        direction: direction,
        d: d,
        root: root,
        centreMath: centreMath,
        endsMath: endsMath,
        outerMath: outerMath,
        interceptMath: interceptMath,
        centre: toScreen(centreMath),
        radius: ((d + 1) / 2) * unit,
        startAngle: startAngle,
        endAngle: endAngle,
        ends: endsMath.map(toScreen),
        outer: outer,
        intercept: toScreen(interceptMath),
        labelAt: point(outer.x + labelOffset.x, outer.y + labelOffset.y),
      };
    });
    return {
      n: n,
      unit: unit,
      centre: CENTER,
      arcs: arcs,
      value: nestedRadical(n),
      lastStep: ds[ds.length - 1],
      labelsVisible: labelsVisible(state),
      accuracy: accuracyOf(state),
      accuracyExp: state.accuracyExp,
      horizontal: [point(0, CENTER.y), point(VIEW.width, CENTER.y)],
      vertical: [point(CENTER.x, 0), point(CENTER.x, VIEW.height)],
    };
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** What the status line says, with the numbers from the current picture. */
  function describe(state) {
    const g = geometry(state);
    const value = g.value.toFixed(4);
    let text = "n = " + state.n + ": " + expression(state.n) + " = " + value
      + ", less than 2. The last length before the final square root is "
      + formatLabel(g.lastStep, state.accuracyExp) + ".";
    if (state.n >= LABEL_LIMIT) {
      text += " Labels are not shown at this size: at n = 32 and above they would crowd the picture.";
    } else if (!state.labels) {
      text += " Labels are off: tick Show labels to see each length.";
    } else {
      text += " Each label is a length just before its square root is taken.";
    }
    return text;
  }

  return {
    VIEW: VIEW, CENTER: CENTER,
    MIN_N: MIN_N, MAX_N: MAX_N, DEFAULT_N: DEFAULT_N,
    MIN_ACC_EXP: MIN_ACC_EXP, MAX_ACC_EXP: MAX_ACC_EXP, DEFAULT_ACC_EXP: DEFAULT_ACC_EXP,
    LABEL_LIMIT: LABEL_LIMIT,
    point: point, dist: dist,
    start: start, reset: reset, setOption: setOption,
    changeN: changeN, changeAccuracy: changeAccuracy,
    steps: steps, nestedRadical: nestedRadical, tail: tail,
    accuracyOf: accuracyOf, labelValue: labelValue, formatLabel: formatLabel,
    labelsVisible: labelsVisible, expression: expression,
    geometry: geometry, result: result, describe: describe,
  };
})();

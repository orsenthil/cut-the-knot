"use strict";

/*
 * RABH — Alexander Bogomolny's "Area of a Circle by Rabbi Abraham bar Hiyya
 * Hanasi" applet (cut-the-knot.org/Curriculum/Geometry/RABH.shtml; the live
 * page still embeds the Java applet with NLayers=25, Thickness=2, Gap=2).
 *
 * The picture starts as concentric rings. The peel control walks through them
 * from the outside in: a ring is first a circle, then a straight middle piece
 * with two curling ends, then a single straight line whose length is its
 * circumference. Fully unrolled, the lines form a triangle of base 2*pi*R and
 * height R, so its area is (1/2)*L*R = pi*R^2.
 *
 * This is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. The layer primitives and their path strings come
 * straight from RABHCanvas.Draw/DrawCurve in the bytecode: Coef and Angles are
 * the applet's own tables, radii are (Thickness+Gap)*(NLayers-i), and q/rem are
 * Step/6 and Step%6 with Java integer division.
 */
const RABHCore = (() => {
  // The Java canvas is centred; the page scales this box to fit a phone.
  const WIDTH = 650;
  const HEIGHT = 380;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;

  // Applet defaults and the page's <param> values agree.
  const DEFAULTS = Object.freeze({ NLayers: 25, T: 2, Gap: 2, Step: 0, rainbow: false });
  const RANGES = Object.freeze({ NLayers: [10, 30], T: [1, 5], Gap: [0, 3] });
  const COEF = Object.freeze([0.1, 0.25, 0.4, 0.6, 0.8]);   // DrawCurve
  const ANGLES = Object.freeze([120, 90, 80, 70, 25]);       // DrawCurve, degrees
  const N_COLORS = 9;                                        // Colors.length
  const N_GRAY = 10;                                         // CSS buckets
  const TRACK = Object.freeze({ x0: 24, x1: WIDTH - 24, y: HEIGHT - 16 });

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const intIn = (v, lo, hi, fallback) =>
    Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : fallback;
  const round = (v) => Math.round(v); // Java Math.round, and the values stay positive

  /** RABHPanel: the scrollbar's maximum follows the layer count (6*N+5). */
  const maxStep = (s) => 6 * intIn(s && s.NLayers, RANGES.NLayers[0], RANGES.NLayers[1], DEFAULTS.NLayers) + 5;

  /** Sanitise an option set the way the applet's spinners and scrollbar do. */
  function sanitize(options) {
    const o = options || {};
    const s = {
      NLayers: intIn(o.NLayers, RANGES.NLayers[0], RANGES.NLayers[1], DEFAULTS.NLayers),
      T: intIn(o.T, RANGES.T[0], RANGES.T[1], DEFAULTS.T),
      Gap: intIn(o.Gap, RANGES.Gap[0], RANGES.Gap[1], DEFAULTS.Gap),
      Step: 0,
      rainbow: typeof o.rainbow === "boolean" ? o.rainbow : DEFAULTS.rainbow,
      moves: intIn(o.moves, 0, Number.MAX_SAFE_INTEGER, 0),
      explored: !!o.explored,
    };
    s.Step = intIn(o.Step, 0, maxStep(s), DEFAULTS.Step);
    return s;
  }

  function start(options) {
    return sanitize(Object.assign({}, DEFAULTS, options || {}));
  }

  /** Everything a player can press: both ends and one step of each option. */
  function legalMoves(state) {
    const s = sanitize(state);
    const opts = (type, lo, hi, now) => [
      { type, value: lo }, { type, value: hi },
      { type, value: clamp(now - 1, lo, hi) },
      { type, value: clamp(now + 1, lo, hi) },
    ];
    return [
      ...opts("layers", RANGES.NLayers[0], RANGES.NLayers[1], s.NLayers),
      ...opts("thickness", RANGES.T[0], RANGES.T[1], s.T),
      ...opts("gap", RANGES.Gap[0], RANGES.Gap[1], s.Gap),
      ...opts("step", 0, maxStep(s), s.Step),
      { type: "colors", value: !s.rainbow },
      { type: "reset" },
    ];
  }

  /**
   * Apply one option change. A repeated value is a no-op (a JSpinner that was
   * not changed fires no event); Reset restores the page's <param> defaults.
   * The applet has no Reset button: this one is a presentation convenience.
   */
  function move(state, m) {
    if (!state || !m) return null;
    const s = sanitize(state);
    let next;
    if (m.type === "reset") {
      next = Object.assign({}, start(), { moves: s.moves + 1, explored: true });
      return next;
    }
    if (m.type === "colors") {
      const value = typeof m.value === "boolean" ? m.value : !s.rainbow;
      next = Object.assign({}, s, { rainbow: value });
    } else if (m.type === "layers") {
      if (!Number.isFinite(m.value)) return null;
      const NLayers = clamp(Math.round(m.value), RANGES.NLayers[0], RANGES.NLayers[1]);
      next = Object.assign({}, s, { NLayers, Step: Math.min(s.Step, 6 * NLayers + 5) });
    } else if (m.type === "thickness") {
      if (!Number.isFinite(m.value)) return null;
      next = Object.assign({}, s, { T: clamp(Math.round(m.value), RANGES.T[0], RANGES.T[1]) });
    } else if (m.type === "gap") {
      if (!Number.isFinite(m.value)) return null;
      next = Object.assign({}, s, { Gap: clamp(Math.round(m.value), RANGES.Gap[0], RANGES.Gap[1]) });
    } else if (m.type === "step") {
      if (!Number.isFinite(m.value)) return null;
      next = Object.assign({}, s, { Step: clamp(Math.round(m.value), 0, maxStep(s)) });
    } else {
      return null;
    }
    if (["NLayers", "T", "Gap", "Step", "rainbow"].every((k) => next[k] === s[k])) return state;
    return Object.assign(next, { moves: s.moves + 1, explored: true });
  }

  /** An illustration has no win or loss: it is finished once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The grayscale swatch i in RABHCanvas.Reset(), clamped to a legal colour. */
  function grayLevel(i, NLayers) {
    const g = 50 + Math.trunc((175 * i) / NLayers);
    return clamp(50 + g, 0, 255);
  }
  function grayBucket(i, NLayers) {
    return clamp(Math.floor((10 * i) / NLayers), 0, N_GRAY - 1);
  }

  /**
   * RABHCanvas.Draw, one drawing primitive per Java call. Every primitive
   * carries the layer number so the UI can give it the applet's colour.
   */
  function pieces(state) {
    const s = sanitize(state);
    const q = Math.floor(s.Step / 6);
    const rem = s.Step % 6;
    const out = [];
    for (let i = 0; i < s.NLayers; i++) {
      const r = (s.T + s.Gap) * (s.NLayers - i);
      const style = {
        i,
        rainbowIndex: i % N_COLORS,
        grayBucket: grayBucket(i, s.NLayers),
        grayLevel: grayLevel(i, s.NLayers),
      };
      const circle = () => out.push(Object.assign({ type: "circle", cx: CX, cy: CY, r }, style));
      const line = (x1, y1, x2, y2) =>
        out.push(Object.assign({ type: "line", x1, y1, x2, y2 }, style));
      const arc = (x, y, w, h, start, sweep) =>
        out.push(Object.assign({ type: "arc", x, y, w, h, start, sweep }, style));

      if (i > q || (i === q && rem === 0)) {
        circle();
      } else if (i < q) {
        // Java: (int)(2*r*Math.PI), then drawLine(O.x-C/2, O.y+r, O.x+C/2, O.y+r).
        const C = Math.trunc(2 * r * Math.PI);
        line(CX - Math.trunc(C / 2), CY + r, CX + Math.trunc(C / 2), CY + r);
      } else {
        // DrawCurve: a straight middle of length C*coef, then two equal arcs
        // whose combined arc length is the rest of the circumference.
        const C = Math.trunc(2 * r * Math.PI);
        const L = round((C * COEF[rem - 1]) / 2);
        const angle = ANGLES[rem - 1];
        const d = ((C - 2 * L) * 180) / Math.PI / angle / 2;
        const x1 = round(CX - L - d);
        const x2 = round(CX + L - d);
        const y = round(CY + r - 2 * d);
        const size = round(2 * d);
        line(CX - L, CY + r, CX + L, CY + r);
        // drawArc(x,y,w,h,-90,-angle) and drawArc(...,-90,+angle): angles are
        // Java's, measured from 3 o'clock with positive towards 6 o'clock.
        arc(x1, y, size, size, -90, -angle);
        arc(x2, y, size, size, -90, angle);
      }
    }
    return out;
  }

  /** Convert one Java drawArc primitive to an SVG path string. */
  function arcPath(p) {
    const rad = p.w / 2;
    const cx = p.x + rad;
    const cy = p.y + p.h / 2;
    const at = (deg) => {
      const t = (deg * Math.PI) / 180;
      return { x: cx + rad * Math.cos(t), y: cy + rad * Math.sin(t) };
    };
    const a = at(p.start), b = at(p.start + p.sweep);
    return `M ${a.x} ${a.y} A ${rad} ${rad} 0 0 ${p.sweep >= 0 ? 1 : 0} ${b.x} ${b.y}`;
  }

  /** A complete SVG path for any primitive from pieces(). */
  function pathFor(p) {
    if (p.type === "circle") {
      return `M ${p.cx - p.r} ${p.cy} A ${p.r} ${p.r} 0 1 0 ${p.cx + p.r} ${p.cy} ` +
        `A ${p.r} ${p.r} 0 1 0 ${p.cx - p.r} ${p.cy} Z`;
    }
    if (p.type === "line") return `M ${p.x1} ${p.y1} L ${p.x2} ${p.y2}`;
    if (p.type === "arc") return arcPath(p);
    return "";
  }

  /** Scale the applet's box so even the largest fully unrolled ring fits. */
  function layoutScale(state) {
    const s = sanitize(state);
    const R = (s.T + s.Gap) * s.NLayers;
    return Math.min(1, (WIDTH - 24) / (2 * Math.PI * R + 24), (HEIGHT - 24) / (2 * R + 24));
  }

  /** Measurements used by the logic test to check the page's claims. */
  function geometry(state) {
    const s = sanitize(state);
    const R = (s.T + s.Gap) * s.NLayers;
    const C = 2 * Math.PI * R;
    const step = s.T + s.Gap;                 // spacing between successive rings
    let discretePerimeter = 0;
    for (let i = 0; i < s.NLayers; i++) discretePerimeter += 2 * Math.PI * step * (s.NLayers - i);
    const discreteArea = discretePerimeter * step;
    const triangleArea = C * R / 2;
    const counts = { circles: 0, lines: 0, curls: 0 };
    for (const p of pieces(s)) {
      if (p.type === "circle") counts.circles++;
      else if (p.type === "line" && p.grayBucket !== undefined) counts.lines++;
    }
    const q = Math.floor(s.Step / 6);
    counts.circles = pieces(s).filter((p) => p.type === "circle").length;
    counts.curls = pieces(s).filter((p) => p.type === "arc").length / 2;
    counts.lines = s.NLayers - counts.circles - counts.curls;
    return {
      radius: R, circumference: C, triangleArea, circleArea: Math.PI * R * R,
      discreteArea, discreteRatio: discreteArea / triangleArea,
      q, rem: s.Step % 6, maxStep: maxStep(s), counts,
      scale: layoutScale(s),
    };
  }

  /**
   * Jacobian of (u,v) = (y*sin(x/y), sgn*y*cos(x/y)). The page prints sgn=+1;
   * its stated polar convention r=-y, phi=x/r gives sgn=-1. Both have |J|=1.
   * `printed` uses the page's literal partials (y where x/y is the derivative).
   */
  function jacobian(x, y, variant) {
    const t = x / y;
    const sin = Math.sin(t), cos = Math.cos(t);
    if (variant === "printed") {
      const ux = cos, uy = sin - y * cos, vx = -sin, vy = cos + y * sin;
      return ux * vy - uy * vx;
    }
    const sign = variant === "polar" ? -1 : 1;
    const ux = cos, uy = sin - t * cos;
    const vx = -sign * sin, vy = sign * (cos + t * sin);
    return ux * vy - uy * vx;
  }

  /** Convert the peel handle's track position to an integer scrollbar value. */
  function stepFromX(x, state) {
    const max = maxStep(state);
    const t = clamp((x - TRACK.x0) / (TRACK.x1 - TRACK.x0), 0, 1);
    return clamp(Math.round(t * max), 0, max);
  }
  /** And back, so a keyboard step always lands on the track. */
  function xFromStep(step, state) {
    const max = maxStep(state);
    return TRACK.x0 + (clamp(step, 0, max) / max) * (TRACK.x1 - TRACK.x0);
  }

  return {
    WIDTH, HEIGHT, CX, CY, TRACK, DEFAULTS, RANGES, COEF, ANGLES, N_COLORS, N_GRAY,
    start, sanitize, legalMoves, move, result, maxStep, pieces, pathFor, arcPath,
    grayLevel, grayBucket, layoutScale, geometry, jacobian, stepFromX, xFromStep, clamp,
  };
})();

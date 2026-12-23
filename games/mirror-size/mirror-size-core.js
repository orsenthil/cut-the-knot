"use strict";

/*
 * Mirror Size, from Alexander Bogomolny's applet MirrorSize ("Mirror on the
 * Wall"). A person — head H, eye E, toe T — stands in front of a vertical
 * wall mirror. Their reflection puts virtual images H', E', T' behind the
 * wall at the same heights. The ray from the eye to H' crosses the mirror at
 * the midpoint of H and E; the ray from the eye to T' crosses it at the
 * midpoint of T and E. The mirror those two rays need is therefore
 * (T.y - H.y)/2 long: half the person's height, independent of how far away
 * they stand and of where their eyes are.
 *
 * The code follows MirrorSizeCanvas.Compute() from the bytecode: it sorts the
 * three markers by height (the applet relabels them top/middle/bottom), puts
 * A and C at the midpoints on the mirror, and reflects with x' = 2m - x.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, MirrorSizeCore, so the page loads it with
 * a plain <script> and porting/check-mirror-size.mjs loads it in Node.
 *
 * The position is plain data (three points and three checkbox booleans), so
 * it can be saved and handed to the tutor as it is. Every function returns a
 * new position and leaves the one it was given untouched.
 */
const MirrorSizeCore = (() => {
  // The Java canvas was 450 by 400. The SVG board is 360 by 240, and the
  // opening points use the applet's own fractions of the canvas: the wall is
  // at width/2, the person at 3*width/4, the head a quarter of the smaller
  // side down, the eye three eighths down, and the toe a quarter above the
  // bottom. The three AWT checkboxes all start unchecked.
  const WIDTH = 360;
  const HEIGHT = 240;
  const MIRROR_X = WIDTH / 2;
  const MARGIN = 12;

  /** Java's Double.compare order for finite numbers (dcmpg in the bytecode). */
  function cmp(a, b) {
    if (Number.isNaN(a)) return 1;
    if (Number.isNaN(b)) return -1;
    return a < b ? -1 : a > b ? 1 : 0;
  }

  /**
   * Compute()'s six-way sort by y. The applet does not keep the names with
   * the handles: whichever marker is highest becomes H, the middle one Y
   * (the eye of the construction) and the lowest T.
   */
  function sortByY(hm, ym, tm) {
    if (cmp(hm.y, ym.y) < 0) {
      if (cmp(tm.y, hm.y) < 0) return { H: tm, Y: hm, T: ym };
      if (cmp(tm.y, ym.y) < 0) return { H: hm, Y: tm, T: ym };
      return { H: hm, Y: ym, T: tm };
    }
    if (cmp(tm.y, ym.y) < 0) return { H: tm, Y: ym, T: hm };
    if (cmp(tm.y, hm.y) < 0) return { H: ym, Y: tm, T: hm };
    return { H: ym, Y: hm, T: tm };
  }

  /** Reflect(p,m,out) in the applet: out.x = 2m - p.x, out.y = p.y. */
  function reflect(p, mirrorX) {
    return { x: 2 * mirrorX - p.x, y: p.y };
  }

  /** The position a new illustration starts from. */
  function start() {
    const unit = Math.min(WIDTH, HEIGHT) / 4;
    const x = 3 * WIDTH / 4;
    return {
      H: { x, y: unit },
      E: { x, y: 3 * unit / 2 },
      T: { x, y: HEIGHT - unit },
      showNames: false,
      showReflections: false,
      fixEyeLevel: false,
    };
  }

  /** Every point of the applet's construction, from a position. */
  function compute(s, mirrorX) {
    const wall = mirrorX === undefined ? MIRROR_X : mirrorX;
    const sorted = sortByY(s.H, s.E, s.T);
    const H = { x: sorted.H.x, y: sorted.H.y };
    const Y = { x: sorted.Y.x, y: sorted.Y.y };
    const T = { x: sorted.T.x, y: sorted.T.y };
    // CH is labelled A and CT is labelled C in the applet; CY is B.
    const CH = { x: wall, y: (H.y + Y.y) / 2 };
    const CY = { x: wall, y: Y.y };
    const CT = { x: wall, y: (T.y + Y.y) / 2 };
    const DH = reflect(H, wall);
    const DY = reflect(Y, wall);
    const DT = reflect(T, wall);
    return {
      H, Y, T, CH, CY, CT, DH, DY, DT,
      mirrorX: wall,
      mirrorLength: Math.abs(CT.y - CH.y),
      span: Math.abs(T.y - H.y),
    };
  }

  /** Intersection of the two infinite lines ab and cd; null if parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /**
   * The page's A and C: E-H' meets E'-H, and E-T' meets E'-T. When the three
   * markers stand on one line, as the applet keeps them, these are exactly
   * the midpoints CH and CT of compute().
   */
  function crossings(f) {
    return {
      A: intersect(f.Y, f.DH, f.DY, f.H),
      C: intersect(f.Y, f.DT, f.DY, f.T),
      headRay: intersect(f.Y, f.DH, { x: f.mirrorX, y: 0 }, { x: f.mirrorX, y: HEIGHT }),
      toeRay: intersect(f.Y, f.DT, { x: f.mirrorX, y: 0 }, { x: f.mirrorX, y: HEIGHT }),
    };
  }

  /** Keep a dragged handle on the board; the eye may be held at its height. */
  function clampPoint(s, name, q) {
    const old = s[name];
    if (!old || !q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return old;
    const y = name === "E" && s.fixEyeLevel ? old.y : q.y;
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, y)),
    };
  }

  /**
   * mouseDragged() in the applet moves the picked point to the pointer and
   * copies its x onto the other two, so the person stays in a vertical line.
   */
  function move(s, name, q) {
    if (!["H", "E", "T"].includes(name) || !q) return s;
    const p = clampPoint(s, name, q);
    if (p === s[name] && p.x === s[name].x && p.y === s[name].y) return s;
    const next = Object.assign({}, s);
    for (const key of ["H", "E", "T"]) next[key] = { x: p.x, y: s[key].y };
    next[name] = p;
    return next;
  }

  /** The applet's three AWT checkboxes; "Fix eye level" calls Fix(2) on E. */
  function option(s, name, value) {
    if (!["showNames", "showReflections", "fixEyeLevel"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** The status line: the two lengths and the two parameters that drop out. */
  function describe(s, f) {
    const gap = Math.abs(s.H.x - f.mirrorX);
    const eyeOffset = Math.abs(s.E.y - s.H.y);
    const sorted = "The top marker is H, the middle one is the eye and the bottom one is T. ";
    return sorted + `Mirror A-C is ${f.mirrorLength.toFixed(1)} units; head to toe is ${f.span.toFixed(1)} units, ` +
      `exactly half. Person ${gap.toFixed(0)} units from the mirror; eye ${eyeOffset.toFixed(1)} units from the head.`;
  }

  return {
    WIDTH, HEIGHT, MIRROR_X, MARGIN,
    cmp, sortByY, reflect, intersect, crossings,
    start, compute, clampPoint, move, option, describe,
  };
})();

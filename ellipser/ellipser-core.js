"use strict";

/*
 * Ellipser: a sliding ladder (a trammel) that draws an ellipse.
 *
 * A rod of fixed length has one end sliding on a horizontal track and the
 * other end on a vertical track through the centre. A drawing point fixed
 * on the rod, at a fraction f of the rod's length from the horizontal end,
 * has coordinates ((1-f)*a, f*b) relative to the centre, where (a, 0) and
 * (0, b) are the two ends and a*a + b*b is the squared rod length. So the
 * point runs round the ellipse with semi-axes (1-f)*len horizontally and
 * f*len vertically; at f = 1/2 that ellipse is a circle of radius len/2.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, EllipserCore, so the page loads it with a
 * plain script and the check script loads it in Node.
 *
 * The arithmetic follows the ladder device faithfully, in whole units:
 * endpoints and the drawing point are whole numbers, the fraction f and the
 * distance along the rod are held as single-precision floats, and the
 * moves use the same guards and clamps the device uses — a moving end is
 * clamped to one rod length from the centre along its track, the other end
 * is rebuilt from the rod length, and a point dragged past the rod's ends
 * is projected back onto the rod. Where an end is within one unit of the
 * centre the two ends swap tracks in the same way the device does it, so
 * the rod keeps its length instead of stalling at the corner.
 *
 * The position is plain data. Functions take a position and return a new
 * one; they do not change what they are given.
 */
const EllipserCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 350;
  const R = 4;              // radius of the round end markers, in board units
  const D = 2 * R + 1;      // their drawn diameter
  const TRACK_PAD = 20;     // the cross tracks run len + this far each way

  const F = Math.fround;    // single-precision float, as in the device
  const trunc = (v) => Math.trunc(v);
  const abs = (v) => Math.abs(v);

  /* Whole-unit point inputs, the way a mouse point arrives. */
  const pt = (p) => ({ x: trunc(p.x), y: trunc(p.y) });

  function clone(s) {
    return {
      width: s.width, height: s.height,
      cx: s.cx, cy: s.cy, len: s.len,
      x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1,
      distFrom0: s.distFrom0, f: s.f, its: s.its,
      drawX: s.drawX, drawY: s.drawY, bNewEllipse: s.bNewEllipse,
      trail: s.trail.map((p) => ({ x: p.x, y: p.y })),
      movedEnd: s.movedEnd, movedMarker: s.movedMarker,
      explored: s.explored,
    };
  }

  /* The drawing point for a rod position: x0 + trunc((x1-x0) * f), and the
     same vertically, all in single precision. */
  function drawPoint(s) {
    return {
      x: s.x0 + trunc(F(F(s.x1 - s.x0) * s.f)),
      y: s.y0 + trunc(F(F(s.y1 - s.y0) * s.f)),
    };
  }

  function cutX(s, v) {
    if (v - s.cx > s.len) return s.cx + s.len;
    if (s.cx - v > s.len) return s.cx - s.len;
    return v;
  }

  function cutY(s, v) {
    if (v - s.cy > s.len) return s.cy + s.len;
    if (s.cy - v > s.len) return s.cy - s.len;
    return v;
  }

  /* The other end's offset from the centre, from the rod length. */
  function otherOffset(s, along) {
    return trunc(Math.sqrt(s.len * s.len - along * along));
  }

  /* Slide end 0 (its = 0). The dominant direction of the drag decides
     which track it is on; the other end is rebuilt to keep the length. */
  function moveOneEnd(s, p) {
    s.bNewEllipse = false;
    const dx = abs(p.x - s.x0), dy = abs(p.y - s.y0);
    if (dx > dy) {
      if (abs(s.y0 - s.cy) <= 1) {
        s.x0 = cutX(s, p.x);
        const t = otherOffset(s, s.x0 - s.cx);
        if (abs(s.cy - s.y1) > 1) {
          s.y1 = s.y1 < s.cy ? s.cy - t : s.cy + t;
        } else {
          s.x1 = s.x1 > s.x0 ? s.x0 + s.len : s.x0 - s.len;
        }
      }
    } else if (dx < dy) {
      if (abs(s.x0 - s.cx) <= 1) {
        s.y0 = cutY(s, p.y);
        const t = otherOffset(s, s.y0 - s.cy);
        if (abs(s.cx - s.x1) > 1) {
          s.x1 = s.x1 < s.cx ? s.cx - t : s.cx + t;
        } else {
          s.y1 = s.y1 > s.y0 ? s.y0 + s.len : s.y0 - s.len;
        }
      }
    }
  }

  /* Slide end 1 (its = 1): the same moves with the ends exchanged. */
  function moveOtherEnd(s, p) {
    s.bNewEllipse = false;
    const dx = abs(p.x - s.x1), dy = abs(p.y - s.y1);
    if (dx > dy) {
      if (abs(s.y1 - s.cy) <= 1) {
        s.x1 = cutX(s, p.x);
        const t = otherOffset(s, s.x1 - s.cx);
        if (abs(s.cy - s.y0) > 1) {
          s.y0 = s.y0 < s.cy ? s.cy - t : s.cy + t;
        } else {
          s.x0 = s.x0 > s.x1 ? s.x1 + s.len : s.x1 - s.len;
        }
      }
    } else if (dx < dy) {
      if (abs(s.x1 - s.cx) <= 1) {
        s.y1 = cutY(s, p.y);
        const t = otherOffset(s, s.y1 - s.cy);
        if (abs(s.cx - s.x0) > 1) {
          s.x0 = s.x0 < s.cx ? s.cx - t : s.cx + t;
        } else {
          s.y0 = s.y0 > s.y1 ? s.y1 + s.len : s.y1 - s.len;
        }
      }
    }
  }

  /* Slide the drawing point along the rod (its = 2). The drag point is
     projected onto the rod; outside the rod's span it is ignored, and the
     fraction is rebuilt from the projected point either way. */
  function moveMidPoint(s, p) {
    const cur = drawPoint(s);
    let nx = cur.x, ny = cur.y;
    if (s.x0 > s.x1) {
      if (p.x >= s.x1 && p.x <= s.x0) {
        nx = p.x;
        const slope = F(F(s.y1 - s.y0) / F(s.x1 - s.x0));
        ny = s.y0 + trunc(F(F(nx - s.x0) * slope));
      }
    } else if (s.x0 < s.x1) {
      if (p.x <= s.x1 && p.x >= s.x0) {
        nx = p.x;
        const slope = F(F(s.y1 - s.y0) / F(s.x1 - s.x0));
        ny = s.y0 + trunc(F(F(nx - s.x0) * slope));
      }
    } else if (s.y0 > s.y1) {
      if (p.y <= s.y1 && p.y >= s.y0) {
        ny = p.y;
        const slope = F(F(s.x1 - s.x0) / F(s.y1 - s.y0));
        nx = s.x0 + trunc(F(F(ny - s.y0) * slope));
      }
    } else if (s.y0 < s.y1) {
      if (p.y <= s.y1 && p.y >= s.y0) {
        ny = p.y;
        const slope = F(F(s.x1 - s.x0) / F(s.y1 - s.y0));
        nx = s.x0 + trunc(F(F(ny - s.y0) * slope));
      }
    }
    const ddx = nx - s.x0, ddy = ny - s.y0;
    s.distFrom0 = F(Math.sqrt(ddx * ddx + ddy * ddy));
    s.f = F(s.distFrom0 / F(s.len));
  }

  /* Which part a press at p grabs, in the device's order: the drawing
     point (2) first, then end 0 (0), then end 1 (1), else nothing (3).
     Near means at most 2 units away measured along both tracks added. */
  function classify(s, p) {
    const d = drawPoint(s);
    if (abs(p.x - d.x) + abs(p.y - d.y) <= 2) return 2;
    if (abs(p.x - s.x0) + abs(p.y - s.y0) <= 2) return 0;
    if (abs(p.x - s.x1) + abs(p.y - s.y1) <= 2) return 1;
    return 3;
  }

  /* One drag step of a grabbed part, then the trail: while a part is
     grabbed the drawing point leaves a line to its new place. The first
     step after a clear starts that line from the last plotted point. */
  function applyDrag(s, p) {
    const before = { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, f: s.f };
    if (s.its === 2) moveMidPoint(s, p);
    else if (s.its === 1) moveOtherEnd(s, p);
    else if (s.its === 0) moveOneEnd(s, p);
    if (s.its !== 3) {
      const cur = drawPoint(s);
      if (!s.trail.length) s.trail.push({ x: s.drawX, y: s.drawY });
      const last = s.trail[s.trail.length - 1];
      if (cur.x !== last.x || cur.y !== last.y) s.trail.push(cur);
      s.drawX = cur.x; s.drawY = cur.y;
    }
    if (s.its === 2 && s.f !== before.f) s.movedMarker = true;
    if ((s.its === 0 || s.its === 1) &&
        (s.x0 !== before.x0 || s.y0 !== before.y0 || s.x1 !== before.x1 || s.y1 !== before.y1)) {
      s.movedEnd = true;
    }
    s.explored = s.movedEnd && s.movedMarker;
    return s;
  }

  /** The opening position: centre (width/5-style half, height/2 + 20), rod
     length height/3, end 0 halfway along the horizontal track to the
     right of the centre and end 1 at (centre x, centre y - len*sqrt(3)/2),
     so the rod starts at sixty degrees and the drawing point is its
     midpoint. */
  function start(options) {
    const o = options || {};
    const width = trunc(o.width === undefined ? WIDTH : o.width) || WIDTH;
    const height = trunc(o.height === undefined ? HEIGHT : o.height) || HEIGHT;
    const cx = trunc(width / 2);
    const cy = trunc(height / 2) + 20;
    const len = trunc(height / 3);
    const x0 = cx + trunc(len / 2);
    const y0 = cy;
    const x1 = cx;
    const y1 = cy - trunc((len * Math.sqrt(3)) / 2);
    const distFrom0 = F(F(len) / 2);
    const f = F(distFrom0 / F(len));
    const s = {
      width, height, cx, cy, len,
      x0, y0, x1, y1,
      distFrom0, f, its: 3,
      drawX: 0, drawY: 0, bNewEllipse: false,
      trail: [], movedEnd: false, movedMarker: false, explored: false,
    };
    const d = drawPoint(s);
    s.drawX = d.x; s.drawY = d.y;
    return s;
  }

  /** A press at p: grab the part found there, or nothing. */
  function checkPoint(state, p) {
    const s = clone(state);
    s.its = classify(s, pt(p));
    return s;
  }

  /** Dragging to p: re-find the part near p (keeping the grabbed part
     when p is near none of them), then move it. */
  function dragTo(state, p) {
    const s = clone(state);
    const q = pt(p);
    const found = classify(s, q);
    if (found !== 3) s.its = found;
    return applyDrag(s, q);
  }

  /** Dragging one named part to p: "A" is end 0, "B" is end 1 and "P" is
     the drawing point. The page uses this for its handles. */
  function moveHandle(state, name, p) {
    const codes = { A: 0, B: 1, P: 2 };
    if (!(name in codes)) return clone(state);
    const s = clone(state);
    s.its = codes[name];
    return applyDrag(s, pt(p));
  }

  /** Letting go: a grabbed drawing point starts a new ellipse, and
     nothing is grabbed any more. */
  function release(state) {
    const s = clone(state);
    if (s.its === 2) s.bNewEllipse = true;
    s.its = 3;
    return s;
  }

  /** Clear the traced line. The rod stays where it is. */
  function clearTrail(state) {
    const s = clone(state);
    s.trail = [];
    return s;
  }

  /** Geometry of a position, for drawing and for the status line. */
  function measure(state) {
    const A = { x: state.x0, y: state.y0 };
    const B = { x: state.x1, y: state.y1 };
    const P = drawPoint(state);
    const semiX = (1 - state.f) * state.len;
    const semiY = state.f * state.len;
    return {
      center: { x: state.cx, y: state.cy },
      A, B, P,
      semiX, semiY,
      halfTrack: state.len + TRACK_PAD,
      distFrom0: state.distFrom0,
      distTo1: Math.sqrt((P.x - B.x) * (P.x - B.x) + (P.y - B.y) * (P.y - B.y)),
      rodLength: Math.hypot(B.x - A.x, B.y - A.y),
    };
  }

  /** A point of the ideal ellipse for a fraction f of a rod of length len:
     centre + (semiX cos t, semiY sin t). */
  function idealPoint(center, len, f, t) {
    return {
      x: center.x + (1 - f) * len * Math.cos(t),
      y: center.y + f * len * Math.sin(t),
    };
  }

  /** "done" once both an end and the drawing point have been moved. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, R, D, TRACK_PAD,
    start, checkPoint, dragTo, moveHandle, release, clearTrail,
    measure, drawPoint, idealPoint, result, classify,
  };
})();

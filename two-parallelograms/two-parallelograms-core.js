"use strict";

/*
 * Two Parallelograms, from Alexander Bogomolny's applet TwoParallelograms.
 *
 * Two parallelograms share the base A-B. The outer one is A-B-C-D, where
 * C = D + B - A; the inner one is A-B-E-F, where F = E + A - B. The four
 * draggable points A, B, D and E are Fix(2) points: dragging changes only
 * their x coordinate, so the top row (D and E) and the bottom row (A and B)
 * stay horizontal and at a fixed distance apart. Whichever way the two
 * tops lean, both parallelograms therefore have area |AB| times that
 * distance, which is the fact the picture illustrates by cutting steps
 * across the two slanted strips.
 *
 * Compute() in the applet orders the base endpoints as L1, L2 (by x) and
 * the four top points as U1..U4, then climbs two "staircases": from L1 it
 * repeatedly crosses to the opposite slanted side along a line parallel
 * to L1-U3 and back along a line parallel to the base, collecting the
 * rungs in P1 and P2; from L2 it does the symmetric climb with rungs in
 * P4 and P3. This core transcribes that computation, with the library
 * routines written out: GetParallelTo(p,q,r) = p + 100*(q-r), Intersect
 * by cross products (a NaN point when |det| < 1), and InsideTest.IsInside
 * as a dot product <= 0. The applet's loops have no guard against a step
 * that makes no progress (a zero base, say); here such a loop stops
 * instead of hanging, and nothing is drawn for a point that is not finite.
 *
 * No document, no window, no storage: it defines the global
 * TwoParallelogramsCore and nothing else.
 */
const TwoParallelogramsCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /* Signed shoelace area; the sign follows the vertex order. */
  function signedArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum / 2;
  }
  const areaOf = (pts) => Math.abs(signedArea(pts));

  /* GeoSDoub.GetParallelTo(p, q, r): a far point on the line through p
     parallel to q-r (the sign of the step does not change the line). */
  function getParallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /* GeoSDoub.Intersect(p1,p2,p3,p4): intersection of lines p1p2 and p3p4
     by cross products, NaN when the determinant is smaller than one. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
  }

  /* InsideTest.IsInside(p, a, b): (p-a).(p-b) <= 0, i.e. p is between a
     and b on their line (the ends count as inside). */
  function insideTest(p, a, b) {
    return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  /* TwoParallelogramsCanvas.IsInside(p1, p2, p3), from its bytecode: all
     three y coordinates are equal and p2.x < p1.x < p3.x. Used only to
     spot the last, top-row piece in Colorful mode. */
  function isInsideRow(p1, p2, p3) {
    return p1.y === p2.y && p2.y === p3.y && p2.x < p1.x && p1.x < p3.x;
  }

  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /* The applet's opening positions on a 400 by 300 canvas:
     A = (W/2 - W/20, H - floor(H/8)), B = (W/2 + W/20, same y),
     D = (W - 3W/20, floor(H/8)), E = (6W/20, same y). */
  function start(options) {
    const o = options || {};
    const unit = WIDTH / 20;
    const topY = Math.floor(HEIGHT / 8);
    const botY = HEIGHT - topY;
    return {
      A: { x: WIDTH / 2 - unit, y: botY },
      B: { x: WIDTH / 2 + unit, y: botY },
      D: { x: WIDTH - 3 * unit, y: topY },
      E: { x: 6 * unit, y: topY },
      colorful: !!o.colorful,
      explored: !!o.explored,
    };
  }

  /* One draggable point moved. A, B, D and E are Fix(2): only x changes,
     clamped to the board; the y coordinate (its row) never moves. */
  function movePoint(s, name, p) {
    if (!s || !p || !finitePt(p)) return s;
    if (!["A", "B", "D", "E"].includes(name)) return s;
    const out = Object.assign({}, s, {
      A: copy(s.A), B: copy(s.B), D: copy(s.D), E: copy(s.E),
      explored: true,
    });
    out[name] = { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: s[name].y };
    return out;
  }

  function setColorful(s, on) {
    return Object.assign({}, s, { colorful: !!on, explored: true });
  }

  /* Restore the opening picture, keeping the Colorful choice. */
  function reset(s) {
    return start({ colorful: s ? s.colorful : false });
  }

  /* The applet's AssignUs ordering, as a function of the x coordinates:
     L1/L2 are the base ends ordered by x; U1..U4 order the four top
     points by pairing the inner top edge (F,E) and the outer top edge
     (D,C) so that U1,U2 are the pair on one side. */
  function assignUs(A, B, C, D, E, F) {
    let L1, L2;
    if (A.x < B.x) { L1 = A; L2 = B; } else { L1 = B; L2 = A; }
    let U;
    if (F.x < D.x) {
      U = A.x < B.x ? [F, E, D, C] : [E, F, C, D];
    } else {
      U = A.x < B.x ? [D, C, F, E] : [C, D, E, F];
    }
    return { L1, L2, U1: U[0], U2: U[1], U3: U[2], U4: U[3] };
  }

  /* Guard against a step that makes no progress (the applet loops for
     ever there: a zero-length base, or parallels). The chains in the
     check script use exactly the same guard. */
  const MAX_STEPS = 500;
  const samePt = (p, q) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;

  function compute(s) {
    const A = s.A, B = s.B, D = s.D, E = s.E;
    const C = { x: D.x + B.x - A.x, y: D.y };
    const F = { x: E.x + A.x - B.x, y: E.y };
    const { L1, L2, U1, U2, U3, U4 } = assignUs(A, B, C, D, E, F);

    /* First staircase: from L1, parallel to L1-U3, across to the
       L2-U2 side, then back parallel to the base onto the L1-U1 side. */
    const P1 = [], P2 = [];
    let truncated1 = false;
    {
      let cur = L1;
      for (let n = 0; n < MAX_STEPS; n++) {
        const par = getParallelTo(cur, L1, U3);
        const hit = intersect(cur, par, U2, L2);
        if (insideTest(hit, U2, L2)) {
          const back = getParallelTo(hit, L1, L2);
          const next = intersect(hit, back, L1, U1);
          if (!finitePt(next) || samePt(next, cur)) { truncated1 = true; break; }
          P1.push(next); P2.push(hit); cur = next;
        } else {
          P2.push(intersect(cur, par, U1, U2));
          break;
        }
        if (n === MAX_STEPS - 1) truncated1 = true;
      }
    }

    /* Second staircase: the symmetric climb from L2. */
    const P3 = [], P4 = [];
    let truncated2 = false;
    {
      let cur = L2;
      for (let n = 0; n < MAX_STEPS; n++) {
        const par = getParallelTo(cur, L2, U2);
        const hit = intersect(cur, par, L1, U3);
        if (insideTest(hit, L1, U3)) {
          const back = getParallelTo(hit, L1, L2);
          const next = intersect(hit, back, L2, U4);
          if (!finitePt(next) || samePt(next, cur)) { truncated2 = true; break; }
          P4.push(next); P3.push(hit); cur = next;
        } else {
          P3.push(intersect(cur, par, U3, U4));
          break;
        }
        if (n === MAX_STEPS - 1) truncated2 = true;
      }
    }

    /* The Colorful fills, in the applet's drawing order: a triangle for
       each step of the first staircase and a triangle (with a
       quadrilateral and a top triangle on the last step) after it,
       then the same again for the second staircase. `color` is the
       applet's colour counter, restarted for the second staircase, so
       matching pieces carry matching numbers. A fill is dropped when
       any of its points is not finite (intersecting parallels). */
    const fills = [];
    function addFill(strip, color, pts) {
      if (pts.every(finitePt)) fills.push({ strip, color, points: pts.map(copy) });
    }
    if (P1.length === 0) {
      if (P2.length) addFill(1, 0, [L1, U1, P2[0]]);
      if (P3.length) addFill(2, 0, [L2, U4, P3[0]]);
    } else {
      let idx = 0;
      for (let i = 0; i < P1.length; i++) {
        const p5 = P2[i], p6 = P1[i];
        const p4prev = i === 0 ? L1 : P1[i - 1];
        addFill(1, idx, [p4prev, p5, p6]); idx += 1;
        const p4 = P2[i + 1];
        if (p4 === undefined) break;
        if (isInsideRow(p4, U1, U2) && dist(p4, U2) > 1) {
          if (dist(p6, U1) > 1) { addFill(1, idx, [p5, p6, p4, U2]); idx += 1; }
          addFill(1, idx, [p6, p4, U1]); idx += 1;
        } else {
          addFill(1, idx, [p4, p6, p5]); idx += 1;
          if (i === P1.length - 1 && i === P2.length - 2) {
            addFill(1, idx, [U1, U2, p6]);
          }
        }
      }
      idx = 0;
      for (let i = 0; i < P4.length; i++) {
        const p5 = P3[i], p6 = P4[i];
        const p4prev = i === 0 ? L2 : P4[i - 1];
        addFill(2, idx, [p4prev, p5, p6]); idx += 1;
        const p4 = P3[i + 1];
        if (p4 === undefined) break;
        if (isInsideRow(p4, U3, U4) && dist(p4, U3) > 1) {
          if (dist(p6, U4) > 2) { addFill(2, idx, [p5, p6, p4, U3]); idx += 1; }
          addFill(2, idx, [p6, p4, U4]); idx += 1;
        } else {
          addFill(2, idx, [p4, p6, p5]); idx += 1;
          if (i === P4.length - 1 && i === P3.length - 2) {
            addFill(2, idx, [U4, U3, p6]); idx += 1;
          }
        }
      }
    }

    const outer = [A, B, C, D];
    const inner = [A, B, E, F];
    const base = Math.abs(B.x - A.x);
    const height = Math.abs(A.y - D.y);
    return {
      A, B, C, D, E, F, L1, L2, U1, U2, U3, U4,
      P1, P2, P3, P4, fills,
      outer, inner,
      outerArea: areaOf(outer), innerArea: areaOf(inner),
      base, height,
      steps: Math.max(P1.length, P4.length),
      truncated: truncated1 || truncated2,
    };
  }

  /** The line under the drawing. An illustration has no winner. */
  function describe(s) {
    const g = compute(s);
    const r = (v) => Math.round(v);
    if (g.base === 0) {
      return "The base has shrunk to a dot, so both parallelograms have no area. Drag A and B apart sideways.";
    }
    let text = `Both parallelograms have area ${r(g.outerArea)}: base ${r(g.base)} times height ${r(g.height)}. `;
    if (g.steps > 0) {
      text += g.P1.length === g.P4.length
        ? `The staircase takes ${g.steps} step${g.steps === 1 ? "" : "s"} up each slanted side, and every rung is one base wide. `
        : `The staircase climbs ${g.P1.length} steps on one slanted side and ${g.P4.length} on the other, and every rung is one base wide. `;
    } else {
      text += "No staircase step fits: the slanted sides cross past the top edge, or run parallel. ";
    }
    text += "Drag a dot sideways to change a slant; the area does not change.";
    if (s.colorful) text += " Colorful marks the pieces cut off along the two staircases.";
    return text;
  }

  /** No win, loss or finish: this is a demonstration the player explores. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MAX_STEPS,
    clamp, copy, dist, signedArea, areaOf,
    getParallelTo, intersect, insideTest, isInsideRow, finitePt,
    start, movePoint, setColorful, reset, assignUs,
    compute, describe, result,
  };
})();

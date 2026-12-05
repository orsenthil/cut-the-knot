#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-points-three-lines/six-points-three-lines-core.js.
 *
 *   node porting/check-six-points-three-lines.mjs
 *
 * A second transcription of the applet's own methods (init, Compute,
 * GetCircle, IntersectCircles, Other, AreCollinear, GetLine, UpdateMidPoint,
 * MoveableLineAdvanced.Inside), straight from the bytecode, is compared with
 * the core over tens of thousands of pictures: a full grid of the three
 * points' positions on the opening lines, and random lines. Every claim on
 * the cut-the-knot page is then tested, with the degenerate pictures
 * (parallel, concurrent and coincident lines, points on corners).
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-points-three-lines/six-points-three-lines-core.js", "SixPointsThreeLinesCore");

/* ---------------------------------------------------- the applet, again */

const pt = (x, y) => ({ x, y });
const J = {
  dist: (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)),
  // GeoSDoub.Intersect(P0,P1,P2,P3)
  intersect(p0, p1, p2, p3) {
    const d4 = p0.y - p1.y, d6 = p1.x - p0.x, d8 = p0.x * p1.y - p0.y * p1.x;
    const d10 = p2.y - p3.y, d12 = p3.x - p2.x, d14 = p2.x * p3.y - p2.y * p3.x;
    const det = d4 * d12 - d10 * d6;
    const u = d6 * d14 - d12 * d8, v = d8 * d10 - d14 * d4;
    if (Math.abs(det) < 1) return pt(NaN, NaN);
    return pt(u / det, v / det);
  },
  circumcenter(a, b, c) {
    const m = pt((a.x + b.x) / 2, (a.y + b.y) / 2), n = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
    const m2 = pt(m.x + b.y - a.y, m.y - (b.x - a.x));
    const n2 = pt(n.x + c.y - b.y, n.y - (c.x - b.x));
    return J.intersect(m, m2, n, n2);
  },
  getCircle(a, b, c) {
    const o = J.circumcenter(a, b, c);
    return { x: o.x, y: o.y, r: (J.dist(o, a) + J.dist(o, b) + J.dist(o, c)) / 3 };
  },
  // IntersectCirclesX; Y is the same with the axes exchanged.
  circlesX(a, b) {
    const k = -(a.y - b.y) / (a.x - b.x);
    const q = (a.x * a.x - b.x * b.x + a.y * a.y - b.y * b.y - a.r * a.r + b.r * b.r) / 2 / (a.x - b.x);
    const e = q - a.x;
    const A2 = k * k + 1, B = k * e - a.y, Cc = e * e + a.y * a.y - a.r * a.r;
    const disc = B * B - A2 * Cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const y1 = (-B + s) / A2, y2 = (-B - s) / A2;
    return [pt(k * y1 + q, y1), pt(k * y2 + q, y2)];
  },
  circles(a, b) {
    if (Math.abs(a.x - b.x) > 1) return J.circlesX(a, b);
    if (Math.abs(a.y - b.y) > 1) {
      const flip = (c) => ({ x: c.y, y: c.x, r: c.r });
      const r = J.circlesX(flip(a), flip(b));
      return r && r.map((p) => pt(p.y, p.x));
    }
    const p = pt(a.x, a.y);
    return [p, p];
  },
  other: (pts, s) => (J.dist(pts[0], s) < 1 ? pts[1] : pts[0]),
  collinear(a, b, c) {
    const d1 = J.dist(a, b), d2 = J.dist(a, c);
    if (d1 < 1 || d2 < 1) return true;
    const s = ((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / d1 / d2;
    return Math.abs(s) < 0.01;
  },
  isInside: (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0,
  getLine(a, b, c) {
    if (J.isInside(b, a, c)) return [a, c];
    if (J.isInside(c, a, b)) return [a, b];
    return [b, c];
  },
  scalar: (a, b, c, d) => a * c + b * d,
  updateMidPoint(m1, m2, a) {
    const den = J.scalar(m1.x - m2.x, m1.y - m2.y, m1.x - m2.x, m1.y - m2.y);
    const num = J.scalar(m1.x - m2.x, m1.y - m2.y, m2.x - a.x, m2.y - a.y);
    let t = -num / den;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return t;
  },
  nearest(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return p;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return pt(a.x + dx * t, a.y + dy * t);
  },
  inside(p1, p2, x, y) {
    const d3 = (p1.x - p2.x) * (p1.x - p2.x) + (p1.y - p2.y) * (p1.y - p2.y);
    const d5 = (p1.x - x) * (p1.x - x) + (p1.y - y) * (p1.y - y);
    let d7 = (p1.x - p2.x) * (p1.x - x) + (p1.y - p2.y) * (p1.y - y);
    const t = d7 / d3;
    d7 = d7 * d7;
    const d = Math.sqrt(d5 - d7 / d3);
    if (d < 5) return t < 0.1 ? "end1" : t > 0.9 ? "end2" : "middle";
    return null;
  },
  compute(lines, A) {
    const D = [], Circle = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      D[i] = J.intersect(lines[j].p1, lines[j].p2, lines[k].p1, lines[k].p2);
      Circle[i] = J.getCircle(A[j], A[k], D[i]);
    }
    const parts = [];
    for (const [x, y, s] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
      const r = J.circles(Circle[x], Circle[y]);
      parts.push(r ? J.other(r, A[s]) : null);
    }
    const P = parts.every(Boolean)
      ? pt((parts[0].x + parts[1].x + parts[2].x) / 3, (parts[0].y + parts[1].y + parts[2].y) / 3)
      : null;
    return {
      D, Circle, parts, P,
      CircleC: J.collinear(A[0], A[1], A[2]) ? J.getCircle(D[0], D[1], D[2]) : null,
    };
  },
};

const near = (a, b, tol) => J.dist(a, b) <= tol * Math.max(1, Math.abs(a.x), Math.abs(a.y));
const nearC = (a, b, tol) => near(a, b, tol) && Math.abs(a.r - b.r) <= tol * Math.max(1, a.r);

/* A picture the applet handles without degeneracy. */
function ordinary(s, a) {
  if (!a.D.every(C.finite) || !a.Circle.every((c) => Number.isFinite(c.r) && c.r < 5000)) return false;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) if (J.dist(s.A[i], a.D[j]) < 3) return false;
    for (let j = i + 1; j < 3; j++) {
      if (J.dist(a.D[i], a.D[j]) < 3) return false;
      if (J.dist(a.Circle[i], a.Circle[j]) < 2) return false;
    }
  }
  return !!a.P && a.parts.every((p, k) => J.dist(p, s.A[(k + 2) % 3]) > 3);
}

/* Every picture drawn must be free of NaN. */
function clean(m) {
  const all = [...m.D, ...m.circles, ...m.estimates, m.P, m.fourth].filter(Boolean);
  return all.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) &&
    (p.r === undefined || Number.isFinite(p.r))) && (m.miss === null || Number.isFinite(m.miss));
}

/** How far P is from circle (or straight "circle") i. */
function offRing(m, i, P) {
  if (m.circles[i]) return Math.abs(J.dist(P, m.circles[i]) - m.circles[i].r) / Math.max(1, m.circles[i].r / 100);
  if (m.flats[i]) {
    const [a, b] = m.flats[i];
    return Math.abs((b.x - a.x) * (P.y - a.y) - (b.y - a.y) * (P.x - a.x)) / J.dist(a, b);
  }
  return 0;
}

const R = rng(20261205);
const rand = (lo, hi) => lo + R() * (hi - lo);
function randomState() {
  const lines = [0, 1, 2].map(() => {
    let p1, p2;
    do {
      p1 = pt(rand(0, 500), rand(0, 418));
      p2 = pt(rand(0, 500), rand(0, 418));
    } while (J.dist(p1, p2) < 100);
    return { p1, p2, t: rand(0, 1) };
  });
  return { ...C.start(), lines, A: lines.map((l) => C.atParam(l, l.t)) };
}

/* ---------------------------------------------------------- 1. the start */

{
  const s = C.start();
  const w = 500, h = 418;
  const want = [
    [pt(w / 2 + 50, 0), pt(w / 2, h)], [pt(0, h / 2), pt(w, h / 2)],
    [pt(0, h / 2 - 100), pt(w, h / 2 + 104)],
  ];
  check("the three opening lines are the applet's",
    want.every((e, i) => J.dist(e[0], s.lines[i].p1) === 0 && J.dist(e[1], s.lines[i].p2) === 0));
  check("each point starts at 0.7 p1 + 0.3 p2",
    s.A.every((a, i) => J.dist(a, pt(0.7 * want[i][0].x + 0.3 * want[i][1].x,
      0.7 * want[i][0].y + 0.3 * want[i][1].y)) < 1e-9));
  check("names start hidden and the picture is not yet explored", !s.showNames && C.result(s) === null);
  const m = C.compute(s), a = J.compute(s.lines, s.A);
  check("opening corners, circles and P match the applet",
    m.D.every((d, i) => near(d, a.D[i], 1e-9)) && m.circles.every((c, i) => nearC(c, a.Circle[i], 1e-9)) &&
    near(m.P, a.P, 1e-6) && !m.collinear && m.fourth === null && a.CircleC === null);
}

/* ------------------------------------------- 2. the applet's own method */

{
  let compared = 0, bad = 0, badP = 0, badLine = 0, dirty = 0, inLine = 0;
  const examine = (s) => {
    const m = C.compute(s), a = J.compute(s.lines, s.A);
    if (!clean(m)) dirty++;
    if (m.collinear !== J.collinear(...s.A)) badLine++;
    if (m.span) {
      inLine++;
      const g = J.getLine(...s.A);
      if (J.dist(g[0], m.span[0]) + J.dist(g[1], m.span[1]) > 0) badLine++;
    }
    if (!ordinary(s, a)) return;
    compared++;
    if (!m.D.every((d, i) => near(d, a.D[i], 1e-9)) ||
      !m.circles.every((c, i) => nearC(c, a.Circle[i], 1e-9))) bad++;
    if (!near(m.P, a.P, 1e-4)) badP++;
    if (!!a.CircleC !== m.collinear || (a.CircleC && !nearC(m.fourth, a.CircleC, 1e-9))) bad++;
  };
  // A grid: each point at 21 places along its opening line.
  const base = C.start();
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) for (let k = 0; k <= 20; k++) {
    const A = [i, j, k].map((n, l) => C.atParam(base.lines[l], n / 20));
    examine({ ...base, A });
  }
  for (let n = 0; n < 30000; n++) examine(randomState());
  for (let n = 0; n < 5000; n++) {
    const up = C.lineUp(randomState());
    if (up) examine(up.state);
  }
  check("corners, circles and fourth circle equal the applet's over the sweep", bad === 0, `${bad} of ${compared}`);
  check("the meeting point equals the applet's average", badP === 0, `${badP} of ${compared}`);
  check("collinearity test and dashed line equal the applet's", badLine === 0, `${badLine}`);
  check("the sweep is a real one", compared > 25000 && inLine > 2000, `${compared} compared, ${inLine} in line`);
  check("no NaN anywhere in the sweep", dirty === 0, `${dirty}`);
}

/* ----------------------------------------- 3. dragging, as the applet does */

{
  let bad = 0, n = 0, badZone = 0, zones = new Set();
  for (let k = 0; k < 20000; k++) {
    const s = randomState();
    const i = k % 3, l = s.lines[i];
    const target = pt(rand(20, 480), rand(20, 398));
    const proj = J.nearest(target, l.p1, l.p2);
    if (C.inView(proj, C.EDGE)) {
      n++;
      const next = C.withPoint(s, i, target);
      if (J.dist(next.A[i], proj) > 1e-6 ||
        Math.abs(next.lines[i].t - J.updateMidPoint(l.p1, l.p2, proj)) > 1e-9) bad++;
    }
    // Press near the line, somewhere along it (beyond its ends too).
    const u = rand(-0.4, 1.4), off = rand(-9, 9), len = J.dist(l.p1, l.p2);
    const m = pt(l.p1.x + (l.p2.x - l.p1.x) * u - ((l.p2.y - l.p1.y) / len) * off,
      l.p1.y + (l.p2.y - l.p1.y) * u + ((l.p2.x - l.p1.x) / len) * off);
    if (Math.abs(Math.abs(off) - 5) > 1e-6) {
      const z = J.inside(l.p1, l.p2, m.x, m.y);
      if (z !== C.grabZone(l, m)) badZone++;
      zones.add(z);
    }
  }
  check("a dragged point lands where the applet puts it, with its line parameter", bad === 0 && n > 5000, `${bad} of ${n}`);
  check("a press takes hold of the same part of a line as in the applet", badZone === 0 && zones.size === 4, `${badZone}`);
}

/* --------------------------------- 4. the page's claims about the controls */

{
  let slid = 0, turned = 0, bad = 0;
  for (let k = 0; k < 6000; k++) {
    const s = randomState(), i = k % 3;
    const part = ["end1", "end2", "middle"][k % 7 % 3];
    const dx = rand(-40, 40), dy = rand(-40, 40);
    const next = C.withLine(s, i, part, dx, dy);
    if (next === s) continue;
    const a = s.lines[i], b = next.lines[i];
    if (part === "middle") {
      slid++;
      const cross = (a.p2.x - a.p1.x) * (b.p2.y - b.p1.y) - (a.p2.y - a.p1.y) * (b.p2.x - b.p1.x);
      if (Math.abs(cross) > 1e-6) bad++;
    } else {
      turned++;
      const still = part === "end1" ? "p2" : "p1";
      if (J.dist(a[still], b[still]) !== 0) bad++;
    }
    if (J.dist(next.A[i], C.atParam(b, a.t)) > 1e-9 || b.t !== a.t) bad++;
    for (let j = 0; j < 3; j++) if (j !== i && (next.lines[j] !== s.lines[j] || next.A[j] !== s.A[j])) bad++;
  }
  check("claim: an end rotates the line about the other end; the middle slides it parallel", bad === 0 && slid > 500 && turned > 500, `${bad}, ${slid}, ${turned}`);
  let off = 0;
  for (let k = 0; k < 6000; k++) {
    let s = randomState();
    const i = k % 3;
    s = C.withPoint(s, i, pt(rand(-300, 800), rand(-300, 700)));
    const l = s.lines[i];
    const cross = (l.p2.x - l.p1.x) * (s.A[i].y - l.p1.y) - (l.p2.y - l.p1.y) * (s.A[i].x - l.p1.x);
    if (Math.abs(cross) / J.dist(l.p1, l.p2) > 1e-6 || !C.inView(s.A[i], C.visibleRange(l, C.EDGE) ? C.EDGE - 1e-6 : -1e-6) ||
      s.lines[i].t < 0 || s.lines[i].t > 1) off++;
  }
  check("claim: a point drags along its own line, and stays in the picture", off === 0, `${off}`);
  // The applet's quirk: beyond the stored segment, t is held at its end.
  const s = C.start();
  const short = { ...s, lines: [s.lines[0], { p1: pt(200, 209), p2: pt(300, 209), t: 0.5 }, s.lines[2]] };
  const out = C.withPoint(short, 1, pt(400, 300));
  const slidOn = C.withLine(out, 1, "middle", 0, 5);
  check("quirk kept: a point past the segment's end jumps to that end when the line moves",
    out.A[1].x === 400 && out.lines[1].t === 0 && slidOn.A[1].x === 300);
  check("a line cannot be shrunk to nothing or thrown out of the picture",
    C.withLine(s, 1, "end1", 500, 0) === s && C.withLine(s, 1, "middle", 0, 900) === s &&
    C.withLine(s, 1, "middle", NaN, 0) === s);
  const left = C.stepPoint(s, 1, -5, 0), across = C.stepPoint(s, 1, 0, 5);
  check("arrow keys step along the line and ignore an arrow across it",
    Math.abs(left.A[1].x - 145) < 1e-9 && left.A[1].y === 209 && across === s);
}

/* ------------------------------------------------ 5. Pivot and Miquel */

{
  let n = 0, worst = 0;
  for (let k = 0; k < 40000; k++) {
    const s = randomState(), m = C.compute(s);
    if (!ordinary(s, J.compute(s.lines, s.A))) continue;
    n++;
    for (let i = 0; i < 3; i++) worst = Math.max(worst, offRing(m, i, m.P));
    for (const p of m.estimates) worst = Math.max(worst, J.dist(p, m.P) / Math.max(1, Math.abs(m.P.x) / 100));
  }
  check("claim (Pivot theorem): the three circles pass through one point", n > 20000 && worst < 1e-3, `${n}, worst ${worst}`);

  let q = 0, w4 = 0, four = 0, noFalse = 0, apart = 0;
  for (let k = 0; k < 30000; k++) {
    const raw = randomState(), up = C.lineUp(raw);
    if (!up) continue;
    const s = up.state, m = C.compute(s);
    if (!m.fourth || !ordinary(s, J.compute(s.lines, s.A)) || m.fourth.r > 5000) continue;
    q++;
    w4 = Math.max(w4, m.miss / Math.max(1, m.fourth.r / 100));
    // The Miquel point of the four lines: every one of the four triangles.
    const [a, b] = m.span;
    const onLine = Math.max(...s.A.map((p) =>
      Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / J.dist(a, b)));
    if (onLine < 1e-6 && [...m.circles, m.fourth].every((c) => Math.abs(J.dist(m.P, c) - c.r) < 1e-4 * Math.max(1, c.r / 10))) four++;
    // And not in line: the fourth circle misses P.
    const d = C.circumcircle(...C.compute(raw).D.map((x) => x || pt(0, 0)));
    const mr = C.compute(raw);
    const bent = Math.abs((raw.A[1].x - raw.A[0].x) * (raw.A[2].y - raw.A[0].y) -
      (raw.A[2].x - raw.A[0].x) * (raw.A[1].y - raw.A[0].y)) /
      J.dist(raw.A[0], raw.A[1]) / J.dist(raw.A[0], raw.A[2]);
    if (bent > 0.2 && d && d.r < 2000 && ordinary(raw, J.compute(raw.lines, raw.A)) &&
      mr.D.every((x) => J.dist(x, mr.P) > 20)) {
      apart++;
      if (Math.abs(J.dist(mr.P, d) - d.r) < 0.05) noFalse++;
    }
  }
  check("claim (Miquel): with A0, A1, A2 in line the circle D0D1D2 passes through P too", q > 5000 && w4 < 1e-3, `${q}, worst ${w4}`);
  check("claim: P is the Miquel point of the four lines (on all four circumcircles)", four === q, `${four} of ${q}`);
  check("away from the corners, points far from a line leave the fourth circle off P", apart > 1000 && noFalse <= apart * 0.002, `${noFalse} of ${apart}`);
}

{
  // The converse, which the page does not state: start with any P on circle
  // D0D1D2, choose A0, and let the circles through P pick A1 and then A2.
  // The three points always come out in line.
  const second = (c, S, line) => {
    const dx = line.p2.x - line.p1.x, dy = line.p2.y - line.p1.y;
    const k = (-2 * (dx * (S.x - c.x) + dy * (S.y - c.y))) / (dx * dx + dy * dy);
    return pt(S.x + dx * k, S.y + dy * k);
  };
  let n = 0, worst = 0, back = 0;
  for (let t = 0; t < 4000; t++) {
    const s = randomState(), D = C.compute(s).D;
    const o = D.every(Boolean) && C.circumcircle(...D);
    if (!o || o.r > 1000) continue;
    const a = rand(0, 2 * Math.PI);
    const P = pt(o.x + o.r * Math.cos(a), o.y + o.r * Math.sin(a));
    const A0 = s.A[0];
    if (D.some((d) => J.dist(d, P) < 10) || J.dist(A0, D[1]) < 10 || J.dist(A0, D[2]) < 10) continue;
    const c2 = C.circumcircle(P, D[2], A0);
    if (!c2 || c2.r > 5000) continue;
    const A1 = second(c2, D[2], s.lines[1]);
    const c0 = C.circumcircle(P, D[0], A1);
    if (!c0 || c0.r > 5000 || J.dist(A1, D[0]) < 10) continue;
    const A2 = second(c0, D[0], s.lines[2]);
    if (J.dist(A0, A1) < 10 || J.dist(A0, A2) < 10) continue;
    n++;
    const sine = Math.abs((A1.x - A0.x) * (A2.y - A0.y) - (A2.x - A0.x) * (A1.y - A0.y)) /
      J.dist(A0, A1) / J.dist(A0, A2);
    worst = Math.max(worst, sine);
    const m = C.compute({ ...s, A: [A0, A1, A2] });
    if (m.P && J.dist(m.P, P) < 1e-3 * Math.max(1, o.r / 100)) back++;
  }
  check("converse also true: circle D0D1D2 goes through P only with the points in line", n > 1500 && worst < 1e-5 && back === n, `${n}, worst sine ${worst}, ${back}`);
}

/* ---------------------------------------------------- 6. degenerate cases */

{
  const s = C.start();
  // a2 parallel to a1: D0 is gone, circle 0 is the line A1A2.
  const par = { ...s, lines: [s.lines[0], s.lines[1], { p1: pt(0, 100), p2: pt(500, 100), t: 0.7 }] };
  par.A = par.lines.map((l) => C.atParam(l, l.t));
  const m = C.compute(par);
  check("parallel lines: no corner, a straight circle, and the others still meet on it",
    m.D[0] === null && !!m.flats[0] && m.circles[0] === null && !!m.P && clean(m) &&
    m.estimates.length === 3 && m.estimates.every((p) => J.dist(p, m.P) < 1e-6) && offRing(m, 0, m.P) < 1e-6 &&
    offRing(m, 1, m.P) < 1e-6 && offRing(m, 2, m.P) < 1e-6);
  check("the applet there keeps no finite corner of its own (NaN, so it shows the old one)",
    Number.isNaN(J.compute(par.lines, par.A).D[0].x));
  const upPar = C.lineUp(par);
  check("in line with two lines parallel: no fourth circle", !!upPar && C.compute(upPar.state).collinear && C.compute(upPar.state).fourth === null);

  const allPar = { ...s, lines: [100, 200, 300].map((y) => ({ p1: pt(0, y), p2: pt(500, y), t: 0.5 })) };
  allPar.A = [pt(100, 100), pt(200, 200), pt(150, 300)];
  const ap = C.compute(allPar);
  check("all three parallel: no corners and no meeting point", ap.D.every((d) => d === null) && ap.P === null && clean(ap));

  const star = {
    ...s, lines: [0.3, 1.4, 2.5].map((a) => ({
      p1: pt(250 - 200 * Math.cos(a), 200 - 200 * Math.sin(a)),
      p2: pt(250 + 200 * Math.cos(a), 200 + 200 * Math.sin(a)), t: 0.8,
    })),
  };
  star.A = star.lines.map((l, i) => C.atParam(l, [0.8, 0.7, 0.15][i]));
  const st = C.compute(star);
  check("three lines through one point: the circles all pass through it",
    st.concurrent && J.dist(st.P, pt(250, 200)) < 1e-6 && st.fourth === null && clean(st));

  let ok = true;
  const D = C.compute(s).D;
  const cases = [
    { ...s, A: [D[2], s.A[1], s.A[2]] },
    { ...s, A: [D[2], D[2], s.A[2]] },
    { ...s, A: [D[2], D[0], D[1]] },
    { ...s, A: [s.A[0], D[0], D[0]] },
    { ...s, lines: [s.lines[1], s.lines[1], s.lines[2]] },
    { ...s, lines: [s.lines[1], s.lines[1], s.lines[1]] },
    { ...s, A: [pt(0, 0), pt(0, 0), pt(0, 0)] },
  ];
  for (const c of cases) ok = ok && clean(C.compute(c));
  check("points on corners, coincident points and coincident lines: no NaN", ok);
  const one = C.compute(cases[0]);
  check("one point on a corner: that circle is not fixed, the other two still give P",
    one.circles[2] === null && !!one.P && offRing(one, 0, one.P) < 1e-6 && offRing(one, 1, one.P) < 1e-6);

  // The applet calls points "in line" within a sine of 0.01, early.
  let early = 0;
  const up = C.lineUp(s);
  check("Line up works from the opening picture, moving A2", !!up && up.moved === 2 && C.compute(up.state).miss < 1e-6);
  for (let d = -3; d <= 3; d += 0.25) {
    const q = C.stepPoint(up.state, 2, Math.sign(d), Math.sign(d) * 0.4);
    const moved = d === 0 ? up.state : C.withPoint(up.state, 2, pt(up.state.A[2].x + d, up.state.A[2].y + d * 0.408));
    const mm = C.compute(moved);
    if (mm.fourth && mm.miss > 0.05) early++;
    if (!clean(C.compute(q))) early = -100;
  }
  check("quirk kept: the fourth circle appears slightly before the points are exactly in line", early > 0, `${early}`);
}

done("six-points-three-lines");

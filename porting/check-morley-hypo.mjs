#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-hypo/morley-hypo-core.js.
 *
 *   node porting/check-morley-hypo.mjs
 *
 * Part 1 is a second transcription of the applet's own bytecode, written
 * literally with objects and Java-style vectors: DoubComplex, Hypocycloid
 * (Draw, DoDraw, Compute), MorleyHypoCanvas.DrawR with CompareDrawn and the
 * Rect / scale set-up. It is compared with the core for every cusp count the
 * panel offers (4 to 9), every turn count it allows, and 40 random turn sets
 * each: every curve, every sample point.
 *
 * Part 2 checks the panel's rules over all 6 x 5 combinations of the two radio
 * groups, and the glider constraint.
 *
 * Part 3 checks the claims on the cut-the-knot page "Lines, Circles and
 * Beyond" numerically: the penosculant touches the curve at its turn, the
 * cusp counts, the cusps lying on the previous curve, the straight line, the
 * circle of penosculant points, the common point and the segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-hypo/morley-hypo-core.js", "MorleyHypoCore");
const rand = rng(20261212);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const nearC = (a, b, tol = 1e-9) => near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* ---------------------------------- 1. the applet's own method, a second time */

class DC {                                   // DoubComplex
  constructor(x, y) { this.x = x; this.y = y; }
  static Primary(n, k) { const a = 6.283185307179586 * k / n; return new DC(Math.cos(a), Math.sin(a)); }
  AbsSq() { return this.x * this.x + this.y * this.y; }
  Div(o) {
    const d = o.AbsSq();
    if (d < 0.001) return new DC(Infinity, Infinity);
    return new DC((this.x * o.x + this.y * o.y) / d, (this.y * o.x - this.x * o.y) / d);
  }
  Prod(o) { return new DC(this.x * o.x - this.y * o.y, this.x * o.y + this.y * o.x); }
  Diff(o) { return new DC(this.x - o.x, this.y - o.y); }
  Sum(o) { return new DC(this.x + o.x, this.y + o.y); }
  Pow(n) {
    if (n === 0) return new DC(1, 0);
    let r = this;
    for (let i = 0; i < n - 1; i++) r = r.Prod(this);
    return r;
  }
  Times(d) { return new DC(this.x * d, this.y * d); }
}

class Hypocycloid {
  constructor(order) { this.m_Order = order; this.m_Turns = []; this.m_NPoints = 64; this.m_Scale = 100; }
  Compute(S, P, n, k) {
    const u = DC.Primary(this.m_NPoints, k);
    let z = S.Sum(u.Times(this.m_Order - n));
    const one = new DC(1, 0);
    z = z.Diff(one.Div(u.Pow(this.m_Order - n).Prod(P)));
    z = z.Times(1 / (this.m_Order - 1));
    return z.Times(this.m_Scale);
  }
  Draw() {
    const n = this.m_Turns.length;
    let S = new DC(0, 0);
    for (let i = 0; i < n; i++) S = S.Sum(this.m_Turns[i]);
    let P = new DC(1, 0);
    for (let i = 0; i < n; i++) P = P.Prod(this.m_Turns[i]);
    const pts = [this.Compute(S, P, n, 0)];
    for (let k = 1; k <= this.m_NPoints; k++) pts.push(this.Compute(S, P, n, k));
    return pts;
  }
}

/** MorleyHypoCanvas.DrawR with CompareDrawn / CompareTwoVectors (identity equals). */
function appletDraw(turns, cusps) {
  const things = [];
  const curves = [];
  const compareDrawn = (v) => things.some((t) => t.length === v.length && t.every((e, i) => e === v[i]));
  const drawR = (v) => {
    if (compareDrawn(v)) return;
    things.push(v);
    const h = new Hypocycloid(cusps - 1);
    h.m_Turns = v;
    h.m_Scale = 50;
    curves.push({ turns: v, points: h.Draw() });
    const n = v.length;
    for (let i = 0; i < n; i++) {
      const w = [];
      for (let j = 0; j < n; j++) if (j !== i) w.push(v[j]);
      drawR(w);
    }
  };
  drawR(turns);
  return curves;
}

{
  let curvesCompared = 0, points = 0, worst = 0, orderOK = true, sizesOK = true;
  for (const cusps of C.CUSP_CHOICES) {
    for (let count = 1; count <= C.maxTurns(cusps); count++) {
      for (let trial = 0; trial < 40; trial++) {
        const angles = Array.from({ length: 5 }, () => rand() * 2 * Math.PI);
        const state = { cusps, count, angles, explored: false };
        const objs = angles.slice(0, count).map((a) => new DC(Math.cos(a), Math.sin(a)));
        const theirs = appletDraw(objs, cusps);
        const ours = C.geometry(state).curves;
        if (theirs.length !== ours.length || ours.length !== 2 ** count) { orderOK = false; continue; }
        theirs.forEach((t, c) => {
          const o = ours[c];
          if (t.turns.length !== o.size || !t.turns.every((e, i) => e === objs[o.subset[i]])) orderOK = false;
          if (o.path.length !== 65) sizesOK = false;
          t.points.forEach((p, k) => {
            // The applet draws at centre + round(.); the core keeps the unrounded point.
            const dx = Math.abs(C.CENTRE.x + p.x - o.path[k].x), dy = Math.abs(C.CENTRE.y + p.y - o.path[k].y);
            worst = Math.max(worst, dx, dy);
            points++;
          });
          curvesCompared++;
        });
      }
    }
  }
  check("same curves, in the same drawing order, as DrawR", orderOK);
  check("every curve has 65 sample points", sizesOK);
  check("every sample point equals Hypocycloid.Compute", worst < 1e-9, `worst ${worst}`);
  check("a lot was compared", curvesCompared > 3000 && points > 200000, `${curvesCompared} curves, ${points} points`);
}

{
  // The same set is never drawn twice, and 2^k sets are drawn for k turns.
  for (let k = 1; k <= 5; k++) {
    const list = C.subsets(k);
    equal(`${k} turns draw ${2 ** k} curves`, list.length, 2 ** k);
    check(`no repeated set for ${k} turns`, new Set(list.map((s) => s.join(","))).size === list.length);
  }
  equal("first drawn is every turn, then drops each in turn", C.subsets(3).slice(0, 4).map((s) => s.join("")), ["012", "12", "2", ""]);
  const sizes = [0, 0, 0, 0, 0, 0];
  for (const s of C.subsets(5)) sizes[s.length]++;
  equal("curves by size are the binomial numbers", sizes, [1, 5, 10, 10, 5, 1]);
}

/* -------------------------------------------- 2. the panel's own rules */

{
  const bytecodeMax = { 4: 2, 5: 3, 6: 4, 7: 5, 8: 5, 9: 5 };   // Able(...) in clickedM4..M9
  for (const cusps of C.CUSP_CHOICES) equal(`cusps ${cusps} allows up to ${bytecodeMax[cusps]} turns`, C.maxTurns(cusps), bytecodeMax[cusps]);

  // From every (cusps, turns) to every cusps choice: the turns are cut back by SetMin, never raised.
  let clampOK = true;
  for (const c0 of C.CUSP_CHOICES) {
    for (let t0 = 1; t0 <= C.maxTurns(c0); t0++) {
      const s0 = C.move(C.start({}), { type: "cusps", value: c0 }) && C.move(C.move(C.start({}), { type: "cusps", value: c0 }), { type: "turns", value: t0 });
      for (const c1 of C.CUSP_CHOICES) {
        const s1 = C.move(s0, { type: "cusps", value: c1 });
        if (!s1 || s1.cusps !== c1 || s1.count !== Math.min(t0, C.maxTurns(c1))) clampOK = false;
        if (s1 && C.legalMoves(s1).filter((m) => m.type === "turns").some((m) => m.value > C.maxTurns(c1))) clampOK = false;
      }
    }
  }
  check("changing cusps cuts the turns back to what fits, and no more", clampOK);

  let refused = true;
  const s = C.start({});
  for (const bad of [{ type: "turns", value: 3 }, { type: "turns", value: 0 }, { type: "cusps", value: 3 }, { type: "cusps", value: 10 },
    { type: "turn", index: 1, angle: 1 }, { type: "turn", index: 0, angle: NaN }, { type: "nope" }, null]) {
    if (C.move(s, bad) !== null) refused = false;
  }
  check("a third turn with 4 cusps, 0 turns, 3 or 10 cusps, a dot that is not there are refused", refused);
  equal("a new game: 4 cusps, one turn, nothing explored", [s.cusps, s.count, s.explored, C.result(s)], [4, 1, false, null]);
  equal("any move finishes the demo", C.result(C.move(s, { type: "cusps", value: 5 })), "done");
  equal("no loss or win exists: every move but Reset leaves the demo done", C.legalMoves(s).filter((m) => m.type !== "reset").every((m) => C.result(C.move(s, m)) === "done"), true);

  // Adding turns: the earlier dots stay, the new one starts at its own place.
  let t = C.move(C.move(s, { type: "cusps", value: 9 }), { type: "turn", index: 0, angle: 2 });
  t = C.move(t, { type: "turns", value: 4 });
  equal("adding turns keeps the dot already moved", t.angles[0], 2);
  equal("a new dot starts at its fixed place", t.angles[3], C.defaultAngle(3));
  t = C.move(C.move(t, { type: "turn", index: 3, angle: 0.5 }), { type: "turns", value: 2 });
  t = C.move(t, { type: "turns", value: 4 });
  equal("a dot removed and added again starts afresh, as a new glider", t.angles[3], C.defaultAngle(3));

  // The glider constraint: any pointer lands on the small circle.
  let onCircle = true, roundTrip = true;
  for (let i = 0; i < 500; i++) {
    const p = { x: rand() * 400, y: rand() * 250 };
    const q = C.clampHandle(p);
    if (!near(Math.hypot(q.x - C.CONTROL.x, q.y - C.CONTROL.y), C.CONTROL.r)) onCircle = false;
    const a = C.angleFrom(q);
    const back = C.handlePoint(C.unit(a));
    if (!nearC(back, q, 1e-9)) roundTrip = false;
  }
  check("every dragged dot is held on the small circle", onCircle);
  check("angle and dot position agree", roundTrip);
  equal("the small circle is where init() puts it", [C.CONTROL.x, C.CONTROL.y, C.CONTROL.r], [50, 200, 40]);
  // The biggest curve (9 cusps) stays on the 400 x 250 board.
  let inside = true;
  for (let i = 0; i < 200; i++) {
    const angles = Array.from({ length: 5 }, () => rand() * 6.28);
    for (const cusps of C.CUSP_CHOICES) {
      const g = C.geometry({ cusps, count: C.maxTurns(cusps), angles, explored: false });
      for (const c of g.curves) for (const p of c.path) {
        if (Number.isFinite(p.x) && (p.x < -400 || p.x > 800 || p.y < -400 || p.y > 650)) inside = false;
      }
    }
  }
  check("curves stay within a sensible distance of the board", inside);
}

/* ------------------------------ 3. the claims on the cut-the-knot page */

{
  const t = (a) => C.unit(a);
  const randomTurns = (k) => Array.from({ length: k }, () => t(rand() * 2 * Math.PI));
  // P_k(u): (n - 1)x = S + (n - k)u - 1/(P u^(n - k)); the applet's curvePoint times (n - 1).
  const x = (n, turns, u) => C.times(C.curvePoint(n, turns, u), n - 1);
  const slope = (n, turns, u) => {                     // d/du of (n-1)x along the unit circle, per unit angle
    const h = 1e-6, a = Math.atan2(u.y, u.x);
    const p = x(n, turns, t(a + h)), q = x(n, turns, t(a - h));
    return C.C((p.x - q.x) / (2 * h), (p.y - q.y) / (2 * h));
  };

  // Claim: (P) is a hypocycloid with n+1 cusps; P1 has n cusps; each turn removes one.
  {
    let ok = true;
    for (let n = 3; n <= 8; n++) {
      for (let k = 0; k <= n - 2; k++) {
        const turns = randomTurns(k);
        const cusps = C.cuspTurns(n, turns);
        if (cusps.length !== n - k + 1) ok = false;
        for (const u of cusps) {
          const d = slope(n, turns, u);
          if (C.abs(d) > 1e-5) ok = false;         // speed zero at each cusp
          if (!near(C.abs(u), 1)) ok = false;
        }
        // And nowhere else: |speed| is above zero between cusps (count local minima that dip to ~0).
        let dips = 0, prevPrev = Infinity, prev = Infinity;
        const N = 4000;
        const speeds = [];
        for (let i = 0; i <= N; i++) speeds.push(C.abs(slope(n, turns, t((2 * Math.PI * i) / N))));
        for (let i = 1; i < N; i++) if (speeds[i] < speeds[i - 1] && speeds[i] <= speeds[i + 1] && speeds[i] < 0.05 * (n - k)) dips++;
        void prevPrev; void prev;
        if (dips !== n - k + 1) ok = false;
      }
    }
    check("a curve that kept k turns has exactly n - k + 1 cusps (P: n + 1, P1: n)", ok);
  }

  // Claim: P1 touches P at t1 (same point, derivatives differ by a real factor); and every P_{k+1} touches P_k at t_{k+1}.
  {
    let pointOK = true, ratioOK = true;
    for (let n = 3; n <= 8; n++) {
      for (let k = 0; k <= n - 2; k++) {
        const kept = randomTurns(k), tau = t(rand() * 2 * Math.PI);
        const a = x(n, kept, tau), b = x(n, [...kept, tau], tau);
        if (!nearC(a, b)) pointOK = false;
        const da = slope(n, kept, tau), db = slope(n, [...kept, tau], tau);
        // db = r * da with r real: cross product zero, and r = (m - 1)/m with m = n - k.
        const cross = da.x * db.y - da.y * db.x;
        const r = (da.x * db.x + da.y * db.y) / (da.x * da.x + da.y * da.y);
        if (Math.abs(cross) > 1e-5 * (1 + C.abs(da) * C.abs(db))) ratioOK = false;
        if (!near(r, (n - k - 1) / (n - k), 1e-5)) ratioOK = false;
      }
    }
    check("the next curve passes through the same point at the new turn", pointOK);
    check("... and its direction there differs only by the real factor (m - 1)/m", ratioOK);
  }

  // Claim: the cusps of P1 lie on P; more generally the cusps of each curve lie on the one before it.
  {
    let ok = true;
    for (let n = 3; n <= 8; n++) {
      for (let k = 1; k <= n - 2; k++) {
        const turns = randomTurns(k);
        for (const u of C.cuspTurns(n, turns)) {
          const cusp = x(n, turns, u);
          const before = x(n, turns.slice(0, -1), u);
          if (!nearC(cusp, before, 1e-8)) ok = false;
        }
      }
    }
    check("the cusps of each curve lie on the curve drawn before it (the page's claim for P1 on P)", ok);
  }

  // Claim: it does not matter in which order the turns are taken.
  {
    let ok = true;
    for (let i = 0; i < 300; i++) {
      const n = 4 + Math.floor(rand() * 5), k = 1 + Math.floor(rand() * (n - 2));
      const turns = randomTurns(k), u = t(rand() * 2 * Math.PI);
      const shuffled = [...turns].sort(() => rand() - 0.5);
      if (!nearC(x(n, turns, u), x(n, shuffled, u))) ok = false;
    }
    check("the curve does not depend on the order of the turns", ok);
  }

  // Claim: with one turn short of n the curve is a straight line segment, and the n lines meet at the penosculant point.
  {
    let lineOK = true, pointOK = true;
    for (let n = 3; n <= 8; n++) {
      const turns = randomTurns(n);
      const point = C.times(C.sum(C.sumAll(turns), C.times(C.div(C.C(1, 0), C.prodAll(turns)), -1)), 1);   // (n-1)x = S - 1/P
      for (let j = 0; j < n; j++) {
        const rest = turns.filter((_, i) => i !== j);
        const pts = Array.from({ length: 60 }, () => x(n, rest, t(rand() * 2 * Math.PI)));
        const [a, b] = [pts[0], pts.find((p) => C.abs(C.diff(p, pts[0])) > 0.1)];
        for (const p of pts) {
          const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
          if (Math.abs(c) > 1e-9 * (1 + C.abs(C.diff(b, a)) * C.abs(C.diff(p, a)))) lineOK = false;
        }
        // That line passes through the penosculant point: it is the curve at u = t_j.
        if (!nearC(x(n, rest, turns[j]), point, 1e-9)) pointOK = false;
      }
    }
    check("with n - 1 turns kept the curve is a straight line segment", lineOK);
    check("the n lines through the n turns meet in the one point S - 1/P", pointOK);
  }

  // Claim (1): n+1 turns: the penosculant points of the n-subsets lie on a circle of radius |1 + 1/P| about S (in (n-1)x units).
  {
    let ok = true;
    for (let n = 3; n <= 8; n++) {
      const turns = randomTurns(n + 1);
      const S = C.sumAll(turns), P = C.prodAll(turns);
      const radius = C.abs(C.sum(C.C(1, 0), C.div(C.C(1, 0), P)));
      for (let j = 0; j < n + 1; j++) {
        const rest = turns.filter((_, i) => i !== j);
        const pt = C.diff(C.sumAll(rest), C.div(C.C(1, 0), C.prodAll(rest)));
        if (!near(C.abs(C.diff(pt, S)), radius, 1e-9)) ok = false;
      }
    }
    check("(n+1) turns: the penosculant points lie on a circle about the sum of the turns", ok);
  }

  // Claim (2): n+2 turns give n+2 such circles with one common point S + P.
  // Claim (3): n+3 turns give n+3 such common points, all on the segment S - t + P/t.
  {
    let ok2 = true, ok3 = true;
    const circleOf = (turns) => {                     // turns: n+1 of them; returns centre and radius
      const S = C.sumAll(turns), P = C.prodAll(turns);
      return { S, r: C.abs(C.sum(C.C(1, 0), C.div(C.C(1, 0), P))) };
    };
    const commonPoint = (turns) => C.sum(C.sumAll(turns), C.prodAll(turns));
    for (let n = 3; n <= 8; n++) {
      const turns = randomTurns(n + 2);
      const common = commonPoint(turns);
      for (let j = 0; j < n + 2; j++) {
        const { S, r } = circleOf(turns.filter((_, i) => i !== j));
        if (!near(C.abs(C.diff(common, S)), r, 1e-9)) ok2 = false;
      }
      const more = randomTurns(n + 3);
      const points = more.map((_, j) => commonPoint(more.filter((__, i) => i !== j)));
      const a = points[0], b = points[1];
      const S = C.sumAll(more), P = C.prodAll(more);
      for (const p of points) {
        const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
        if (Math.abs(c) > 1e-9) ok3 = false;
      }
      // Each is S - u + P/u at u = t_j, the segment of formula (3).
      more.forEach((tj, j) => {
        const q = C.sum(C.diff(S, tj), C.div(P, tj));
        if (!nearC(q, points[j], 1e-9)) ok3 = false;
      });
    }
    check("(n+2) turns: all n+2 circles pass through the point S + P", ok2);
    check("(n+3) turns: the n+3 common points lie on one line, the segment S - t + P/t", ok3);
  }

  // Cusp turns agree with the applet's own samples: a sampled curve is
  // pinched (zero speed) at them, and the original curve's cusp count is cusps.
  {
    let ok = true;
    for (const cusps of C.CUSP_CHOICES) {
      ok = ok && C.cuspTurns(cusps - 1, []).length === cusps;
    }
    check("the original curve has as many cusps as the panel says", ok);
  }
}

done("morley-hypo");

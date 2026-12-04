#!/usr/bin/env node
"use strict";

/*
 * Logic test for secant-normal-tangent/secant-normal-tangent-core.js.
 *
 *   node porting/check-secant-normal-tangent.mjs
 *
 * `applet` below is a second transcription, taken literally from the bytecode
 * of SecantNormalTangentCanvas and the GeoSDoub / CTKGeometryPlus /
 * CTKMoveableDoub methods it calls (circumcentre by intersecting two
 * bisectors, angles by the cosine rule with an unclamped acos). It shares no
 * code with the core. The two are compared on every ordered triple of a grid
 * of board points, and along fine sweeps round many circles. The same sweeps
 * test each claim on the applet's page, including the degenerate cases.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("secant-normal-tangent/secant-normal-tangent-core.js", "SecantNormalTangentCore");

/* ------------------------------------------------ the applet, transcribed */

const applet = (() => {
  const pt = (x, y) => ({ x, y });
  const sq = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const Dist = (a, b) => Math.sqrt(sq(a, b));
  function Intersect(a, b, c, d) {
    const d4 = a.y - b.y, d6 = b.x - a.x, d8 = a.x * b.y - a.y * b.x;
    const d10 = c.y - d.y, d12 = d.x - c.x, d14 = c.x * d.y - c.y * d.x;
    const d16 = d6 * d14 - d12 * d8, d18 = d8 * d10 - d14 * d4, d20 = d4 * d12 - d10 * d6;
    if (Math.abs(d20) < 1) return pt(NaN, NaN);
    return pt(d16 / d20, d18 / d20);
  }
  function FindCircumcenter(a, b, c) {
    const m1 = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m2 = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
    const e1 = pt(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
    const e2 = pt(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
    return Intersect(m1, e1, m2, e2);
  }
  function GetCircle(a, b, c) {
    const o = FindCircumcenter(a, b, c);
    return { x: o.x, y: o.y, r: (Dist(o, a) + Dist(o, b) + Dist(o, c)) / 3.0 };
  }
  const Perp = (a, b, s) => pt(s.x + (a.y - b.y) * 10, s.y - (a.x - b.x) * 10);
  function Prorate(a, b, k) {
    const d = Dist(a, b);
    if (d < 0.1) return a;
    k /= d;
    return pt(a.x + k * (b.x - a.x), a.y + k * (b.y - a.y));
  }
  const ComputeAngle = (v, a, b) => Math.acos((sq(v, a) + sq(v, b) - sq(a, b)) / 2 / Dist(v, a) / Dist(v, b));
  function Compute(P, Q, S) {
    if (Dist(Q, P) < 2 || Dist(S, Q) < 2 || Dist(S, P) < 2) return null; // keeps the old picture
    const Circle = GetCircle(S, P, Q);
    const L = Perp(P, Q, S);
    const N = Intersect(S, L, P, Q);
    let PQi = Q, PQj = P, name = "Q";
    let T = Prorate(PQi, Circle, 2 * Circle.r);
    let Finished = Math.abs(ComputeAngle(PQi, PQj, S) - ComputeAngle(PQi, S, T)) < 0.01;
    if (!Finished) {
      PQi = P; PQj = Q; name = "P";
      T = Prorate(PQi, Circle, 2 * Circle.r);
      Finished = Math.abs(ComputeAngle(PQi, PQj, S) - ComputeAngle(PQi, S, T)) < 0.01;
    }
    return { Circle, N, T, name, Finished };
  }
  /** CTKMoveableDoub.UpdateLocation with STAY_ON_CIRCLE. */
  function glide(circle, x, y) {
    const d = Dist(pt(x, y), circle);
    return pt((x - circle.x) * circle.r / d + circle.x, (y - circle.y) * circle.r / d + circle.y);
  }
  /** init(), with the canvas of a 640 x 460 applet: 10px imprint, 24px panel. */
  function init() {
    const w = 640, h = 460 - 10 - 24;
    const i = Math.trunc;
    return {
      w, h,
      P: pt(i(w * 6 / 11), i(h * 1 / 2) + i(h / 10)),
      Q: pt(i(w / 2), i(h * 3 / 5) + i(h / 5)),
      S: pt(i(w * 3 / 8), i(h * 2 / 5)),
    };
  }
  return { Dist, Intersect, Compute, GetCircle, glide, init };
})();

const D = C.dist;
const close = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const pclose = (a, b, e = 1e-6) => D(a, b) <= e;
const deg = 180 / Math.PI;
const at = (O, R, a) => ({ x: O.x + R * Math.cos(a), y: O.y + R * Math.sin(a) });
const pos = (P, Q, S) => ({ ...C.start(), P, Q, S });

/* ------------------------------------------------------------ 1. the start */

{
  const a = applet.init(), s = C.start();
  equal("canvas size", [C.WIDTH, C.HEIGHT], [a.w, a.h]);
  equal("opening P, Q, S", [s.P, s.Q, s.S], [a.P, a.Q, a.S]);
  equal("S starts bound to the circle", s.mode, "circle");
  const g = C.compute(s);
  check("opening picture is not finished", g.valid && !g.finished && C.result(s) === null);
  const V = C.VIEW;
  const inside = (p) => p.x > V.x && p.x < V.x + V.width && p.y > V.y && p.y < V.y + V.height;
  check("the opening points and both touching spots are in view",
    [s.P, s.Q, s.S, ...g.spots].every(inside), JSON.stringify(g.spots));
}

/* ---------------------------------------- 2. core against applet, on a grid */

{
  const grid = [];
  for (let x = 20; x <= 620; x += 60) for (let y = 15; y <= 420; y += 45) grid.push({ x, y });
  grid.push({ x: 21, y: 15 }); // within 2 px of a grid point
  let triples = 0, circles = 0, lines = 0, close2 = 0, diam = 0;
  const bad = [];
  for (const P of grid) for (const Q of grid) for (const S of grid) {
    triples++;
    const a = applet.Compute(P, Q, S), g = C.compute(pos(P, Q, S));
    if (!a) { close2++; if (g.reason !== "tooClose") bad.push(["guard", P, Q, S]); continue; }
    if (Number.isNaN(a.Circle.x)) {
      lines++;
      if (g.reason !== "collinear" || a.Finished) bad.push(["collinear", P, Q, S]);
      continue;
    }
    circles++;
    const tol = 1e-7 * (1 + a.Circle.r);
    if (!g.valid || !pclose(g.O, a.Circle, tol) || !close(g.R, a.Circle.r, tol)) bad.push(["circle", P, Q, S]);
    else if (!pclose(g.N, a.N, tol)) bad.push(["foot", P, Q, S]);
    else if (g.isDiameter) {
      diam++;
      if (g.finished && !a.Finished) bad.push(["diameter", P, Q, S]);
    } else if (g.finished !== a.Finished) bad.push(["finished", P, Q, S, g.gap]);
    else if (g.finished && (g.from !== a.name || !pclose(g.T, a.T, tol))) bad.push(["vertex", P, Q, S, g.from, a.name]);
  }
  check(`core = applet on all ${triples} ordered grid triples`, bad.length === 0, JSON.stringify(bad.slice(0, 3)));
  check("the grid reached circles, lines, near-coincidences and diameters",
    circles > 1e5 && lines > 1000 && close2 > 1000 && diam > 100, [circles, lines, close2, diam].join(" "));
}

/* ------------------------------- 3. sweeps round circles: the page's claims */

const circlesToSweep = [];
for (const R of [30, 75, 140, 200]) {
  for (let base = 0; base < 6.28; base += 0.41) {
    // half of the central angle POQ; 90 degrees would make PQ a diameter
    for (const half of [0.06, 0.4, 0.9, 1.3, 1.5, 1.555]) {
      const O = { x: 320, y: 213 };
      circlesToSweep.push({ O, R, base, half, P: at(O, R, base + half), Q: at(O, R, base - half) });
    }
  }
}

{
  let positions = 0, finishedSeen = 0;
  const bad = [];
  const worst = { parallel: 0, nearP: 0, nearQ: 0, iso: 0, alt: 0, rect: 0, arcmid: 0, beyond: 0, tangent: 0 };
  const note = (k, v) => { worst[k] = Math.max(worst[k], Math.abs(v)); };
  let converse = 0, tangentCounts = new Set(), notBoth = true, perpAlways = 0;
  for (const { O, R, P, Q } of circlesToSweep) {
    const PQ = { x: P.x - Q.x, y: P.y - Q.y };
    const len = Math.hypot(PQ.x, PQ.y);
    // The line through S square to PQ is tangent iff its distance from O is R.
    // That distance is |(S - O) . PQ| / |PQ|; count its local maxima reaching R.
    const reach = (a) => Math.abs((R * Math.cos(a) * PQ.x + R * Math.sin(a) * PQ.y) / len);
    const n = 7200;
    let peaks = 0;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * 2 * Math.PI / n;
      if (reach(a) > R - R * 1e-6 && reach(a) >= reach(a - 2 * Math.PI / n) && reach(a) > reach(a + 2 * Math.PI / n)) peaks++;
    }
    tangentCounts.add(peaks);

    const [sp, sq] = C.spots(P, Q, O, R);
    for (const S of [sp, sq]) {
      const g = C.compute(pos(P, Q, S));
      const a = applet.Compute(P, Q, S);
      // On a small, nearly-diameter secant a spot is within 2 px of P or Q.
      if (Math.min(D(S, P), D(S, Q)) < 2) { if (a || g.reason !== "tooClose") bad.push(["close", R, S]); continue; }
      if (!g.valid || !g.finished || !a || !a.Finished) { bad.push(["spot", R, S]); continue; }
      note("parallel", Math.sin(g.gap));
      const N = g.N;
      // SN touches the circle: O is exactly R from the line SN.
      note("tangent", Math.abs((S.x - O.x) * (S.x - N.x) + (S.y - O.y) * (S.y - N.y)) / (R * D(S, N)));
      // OSNM is a rectangle, M the midpoint of PQ.
      const M = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
      note("rect", D(S, N) - D(O, M));
      note("rect", D(N, M) - R);
      note("beyond", Math.min(D(N, P), D(N, Q)) - (R - len / 2));
    }
    // nearer P: angle PQS = angle SQT, QT a diameter
    const T = { x: 2 * O.x - Q.x, y: 2 * O.y - Q.y };
    if (!(D(sp, P) < D(sp, Q))) notBoth = false;
    note("nearP", C.angleAt(Q, P, sp) - C.angleAt(Q, sp, T));
    note("iso", C.angleAt(sp, O, Q) - C.angleAt(Q, O, sp));
    note("alt", C.angleAt(sp, O, Q) - C.angleAt(Q, P, sp));
    note("arcmid", D(sp, P) - D(sp, T));
    const U = { x: 2 * O.x - P.x, y: 2 * O.y - P.y };
    if (!(D(sq, Q) < D(sq, P))) notBoth = false;
    note("nearQ", C.angleAt(P, Q, sq) - C.angleAt(P, sq, U));
    // and not the other way round
    if (Math.abs(C.angleAt(P, Q, sp) - C.angleAt(P, sp, U)) < C.angleAt(Q, P, O) / 2) notBoth = false;

    for (let i = 0; i < 720; i++) {
      const S = at(O, R, (i + 0.37) * Math.PI / 360);
      const a = applet.Compute(P, Q, S);
      if (!a) continue;
      positions++;
      const g = C.compute(pos(P, Q, S));
      if (!g.valid) { if (!Number.isNaN(a.Circle.x)) bad.push(["valid", R, S]); continue; }
      if (g.finished !== a.Finished && Math.abs(g.gap - 0.01) > 1e-6) bad.push(["finished", R, S, g.gap, a.Finished]);
      if (g.finished) finishedSeen++;
      const e = Math.abs(C.angleAt(Q, P, S) - C.angleAt(Q, S, T));
      // the difference of the two angles is the amount OS misses parallel,
      // until it levels off at the angle PQO
      const miss = Math.atan2(Math.abs((S.x - O.x) * PQ.y - (S.y - O.y) * PQ.x), Math.abs((S.x - O.x) * PQ.x + (S.y - O.y) * PQ.y));
      const lean = C.angleAt(Q, P, O);
      const towardP = (S.x - O.x) * PQ.x + (S.y - O.y) * PQ.y > 0;
      if (towardP && miss < lean - 1e-6 && !close(e, miss, 1e-6)) bad.push(["identity", R, S, e, miss]);
      if (e < 1e-4 && !(D(S, sp) < R * 2e-4)) converse++;
      // SN is square to PQ wherever S is
      if (D(S, g.N) > 0.5) {
        perpAlways = Math.max(perpAlways, Math.abs((S.x - g.N.x) * PQ.x + (S.y - g.N.y) * PQ.y) / (D(S, g.N) * len));
      }
    }
  }
  check(`core = applet at ${positions} points round ${circlesToSweep.length} circles`, bad.length === 0, JSON.stringify(bad.slice(0, 3)));
  check("the sweeps did meet finished positions off the exact spots", finishedSeen > 100, String(finishedSeen));
  equal("claim: there are exactly two places for S where SN touches the circle", [...tangentCounts], [2]);
  check("claim: there OS is parallel to PQ", worst.parallel < 1e-9, String(worst.parallel));
  check("claim: there the radius OS lies along the normal of SN (tangency)", worst.tangent < 1e-9, String(worst.tangent));
  check("claim: S nearer P gives angle PQS = angle SQT", worst.nearP < 1e-9 && notBoth, String(worst.nearP));
  check("claim: otherwise angle QPS = angle SPT", worst.nearQ < 1e-9, String(worst.nearQ));
  check("proof: SOQ is isosceles, angle OSQ = angle OQS", worst.iso < 1e-9, String(worst.iso));
  check("proof: alternate angles, angle OSQ = angle PQS", worst.alt < 1e-9, String(worst.alt));
  check("converse: PQS = SQT only at that spot when PQ is not a diameter", converse === 0, String(converse));
  check("the page's wording is wrong: SN is square to PQ for every S", perpAlways < 1e-6, String(perpAlways));
  check("S is the midpoint of the arc PT", worst.arcmid < 1e-9, String(worst.arcmid));
  check("when SN touches: SN = OM and MN = R", worst.rect < 1e-8, String(worst.rect));
  check("when SN touches: N is R - PQ/2 beyond the nearer end", worst.beyond < 1e-8, String(worst.beyond));
}

/* ------------------------------------------------- 4. PQ is a diameter */

{
  let all = 0, appletYes = 0, coreYes = 0;
  const O = { x: 320, y: 213 };
  for (const R of [40, 111, 190]) for (let base = 0; base < 3.1; base += 0.23) {
    const P = at(O, R, base), Q = at(O, R, base + Math.PI);
    for (let k = 1; k < 90; k++) {
      const S = at(O, R, base + k * Math.PI / 90);
      const a = applet.Compute(P, Q, S);
      if (!a) continue;
      all++;
      if (a.Finished) appletYes++;
      const g = C.compute(pos(P, Q, S));
      if (g.finished) coreYes++;
    }
    const [sp, sq] = C.spots(P, Q, O, R);
    check(`diameter: the two spots are P and Q (R=${R}, ${base.toFixed(2)})`, D(sp, P) < 1e-9 && D(sq, Q) < 1e-9);
  }
  check("diameter: the applet's test passes at every S", all > 1000 && appletYes === all, `${appletYes}/${all}`);
  check("diameter: the core finishes only where OS is parallel (next to P or Q)", coreYes === 0, String(coreYes));
}

/* ------------------------------------------------------------ 5. the moves */

{
  const s = C.start(), g = C.compute(s);
  // gliding is the applet's projection onto the circle
  const circle = applet.GetCircle(s.S, s.P, s.Q);
  let glideBad = 0, tried = 0, off = 0;
  for (let x = 0; x <= 640; x += 16) for (let y = 0; y <= 426; y += 16) {
    const want = applet.glide(circle, x, y);
    const r = C.attempt(s, { type: "point", name: "S", to: { x, y } });
    tried++;
    if (r.state) {
      if (!pclose(r.state.S, want, 1e-7) || !pclose(C.compute(r.state).O, g.O, 1e-6)) glideBad++;
    } else if (r.reason === "offBoard") off++;
    else if (!(r.reason === "tooClose" && (D(want, s.P) < 2 || D(want, s.Q) < 2)) && r.reason !== "centre") glideBad++;
  }
  check(`S glides as in the applet and keeps the circle (${tried} pointer places)`, glideBad === 0, `${glideBad} ${off}`);

  for (const spot of g.spots) {
    const near = { x: spot.x + 4, y: spot.y + 3 };
    const n = C.move(s, { type: "point", name: "S", to: near, snap: 8 });
    check(`a finger drag near the ${spot.near} spot sticks to it`, n && pclose(n.S, spot, 1e-7) && C.result(n) === "done" && C.compute(n).nearer === spot.near);
    const plain = C.move(s, { type: "point", name: "S", to: near });
    check("without the magnet the same drag is only projected", plain && !pclose(plain.S, spot, 0.5));
  }

  // The arrow keys: going once round visits both spots, from any start circle.
  for (const base of [s, pos({ x: 300, y: 200 }, { x: 330, y: 215 }, { x: 310, y: 230 }),
    pos({ x: 200, y: 300 }, { x: 440, y: 300 }, { x: 320, y: 120 })]) {
    for (const dir of [1, -1]) {
      let cur = base;
      const hit = new Set();
      for (let i = 0; i < Math.ceil(2 * Math.PI / C.TURN) + 2 && cur; i++) {
        cur = C.move(cur, { type: "turn", dir });
        if (cur && C.compute(cur).finished) hit.add(C.compute(cur).nearer);
      }
      check(`arrow keys going round (${dir}) reach both spots`, cur && hit.size === 2, [...hit].join());
    }
  }

  const adj = C.move(s, { type: "mode", mode: "adjust" });
  const a1 = C.move(adj, { type: "point", name: "S", to: { x: 100, y: 120 } });
  check("Adjust circle: S moves freely and redefines the circle",
    pclose(a1.S, { x: 100, y: 120 }) && !pclose(C.compute(a1).O, g.O, 1));
  const p1 = C.move(s, { type: "point", name: "P", to: { x: 450, y: 100 } });
  check("dragging P changes the circle and leaves Q and S", pclose(p1.S, s.S) && pclose(p1.Q, s.Q) && !pclose(C.compute(p1).O, g.O, 1));
  const q1 = C.move(s, { type: "point", name: "Q", to: { x: -50, y: 900 } });
  equal("a dragged point stays in view", q1.Q, { x: C.VIEW.x + C.MARGIN, y: C.VIEW.y + C.VIEW.height - C.MARGIN });
  equal("points cannot be put on top of each other", C.attempt(s, { type: "point", name: "P", to: s.Q }).reason, "tooClose");
  const flat = C.move(adj, { type: "point", name: "S", to: { x: 2 * s.P.x - s.Q.x, y: 2 * s.P.y - s.Q.y } });
  check("three points in a line: no circle, not finished", flat && C.compute(flat).reason === "collinear" && C.result(flat) === null);
  const stuck = C.move(flat, { type: "mode", mode: "circle" });
  equal("with no circle S cannot glide", C.attempt(stuck, { type: "point", name: "S", to: { x: 10, y: 10 } }).reason, "noCircle");
  equal("with no circle the arrows cannot turn S", C.attempt(stuck, { type: "turn", dir: 1 }).reason, "noCircle");
  equal("unknown moves are refused", [C.move(s, { type: "point", name: "O", to: s.P }), C.move(s, { type: "mode", mode: "x" }), C.move(adj, { type: "turn", dir: 1 })], [null, null, null]);
  const r = C.move(C.move(a1, { type: "names", value: false }), { type: "reset" });
  equal("reset restores the points and keeps the switches", [r.P, r.Q, r.S, r.mode, r.names], [s.P, s.Q, s.S, "adjust", false]);
  check("the saved position is small", JSON.stringify(a1).length < 500);
}

done("secant-normal-tangent");

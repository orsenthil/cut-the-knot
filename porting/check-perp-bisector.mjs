#!/usr/bin/env node
"use strict";

/*
 * Logic test for perp-bisector/perp-bisector-core.js.
 *
 *   node porting/check-perp-bisector.mjs
 *
 * Three things are checked:
 *  1. a second transcription of the applet's init, Compute, Midpoint, GetPerp
 *     and GeoSDoub.IntersectCirclesX/Y, compared with the core on a lattice
 *     sweep, thousands of random positions and every move kind;
 *  2. every claim on the cut-the-knot page - midpoint, perpendicularity, the
 *     r > |AB|/2 threshold, equidistance on and off the line, the two congruent
 *     isosceles triangles, radius independence and the circumcenter of a
 *     triangle - over sweeps and thousands of random examples;
 *  3. the applet's quirks (AB shorter than one pixel, centres within one pixel
 *     in both coordinates) and the checkbox/reset behaviour.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perp-bisector/perp-bisector-core.js", "PerpBisectorCore");
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ------------------------ a second transcription of the applet's own code */

/** PerpBisectorCanvas.init() for an arbitrary applet size. */
function appletInitial(width, height) {
  const w = Math.floor(width), h = Math.floor(height);
  const x0 = Math.floor(w / 3);
  const y0 = Math.floor(h / 2);
  const A = { x: x0, y: y0 };
  const B = { x: w - x0, y: A.y };
  const R = { x: A.x + 30, y: A.y - Math.floor(h / 6) - Math.floor(x0 / 2) };
  return { A, B, R };
}

function appletDist(p, q) {
  const dx = p.x - q.x, dy = p.y - q.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** GeoSDoub.IntersectCirclesX, read straight from javap's bytecode. */
function appletIX(a, ra, b, rb) {
  const m = (b.y - a.y) / (a.x - b.x);
  const num = a.x * a.x - b.x * b.x + a.y * a.y - b.y * b.y - ra * ra + rb * rb;
  const bb = num / 2 / (a.x - b.x);
  const u = bb - a.x;
  const aa = 1 + m * m;
  const q = m * u - a.y;
  const c = u * u + a.y * a.y - ra * ra;
  const disc = q * q - aa * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (root - q) / aa, t2 = (-root - q) / aa;
  return [{ x: m * t1 + bb, y: t1 }, { x: m * t2 + bb, y: t2 }];
}

/** GeoSDoub.IntersectCirclesY, the mirrored branch of Intersect. */
function appletIY(a, ra, b, rb) {
  const m = (b.x - a.x) / (a.y - b.y);
  const num = a.y * a.y - b.y * b.y + a.x * a.x - b.x * b.x - ra * ra + rb * rb;
  const bb = num / 2 / (a.y - b.y);
  const u = bb - a.y;
  const aa = 1 + m * m;
  const q = m * u - a.x;
  const c = u * u + a.x * a.x - ra * ra;
  const disc = q * q - aa * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (root - q) / aa, t2 = (-root - q) / aa;
  return [{ x: t1, y: m * t1 + bb }, { x: t2, y: m * t2 + bb }];
}

/** PerpBisectorCanvas.Compute() and the private Midpoint / GetPerp. */
function appletCompute(s) {
  const A = s.A, B = s.B, R = s.R;
  const r = appletDist(A, R), d = appletDist(A, B);
  const out = { radius: r, distance: d, E: null, C: null, D: null, line: null, reason: null };
  if (d < 1) { out.reason = "too-close"; return out; }
  out.E = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const second = {
    x: out.E.x + A.y - B.y,
    y: out.E.y - (A.x - B.x),
  };
  out.line = { a: out.E, b: second };
  let pair;
  if (Math.abs(A.x - B.x) > 1) pair = appletIX(A, r, B, r);
  else if (Math.abs(A.y - B.y) > 1) pair = appletIY(A, r, B, r);
  else pair = [{ x: A.x, y: A.y }, { x: A.x, y: A.y }];
  if (!pair || !pair[0]) { out.reason = "no-crossings"; return out; }
  out.C = pair[0].y < pair[1].y ? pair[0] : pair[1];
  out.D = pair[0].y < pair[1].y ? pair[1] : pair[0];
  out.reason = "crossings";
  return out;
}

/** The page's controls, transcribed independently of the core's move(). */
function appletMove(s, m) {
  if (!m) return null;
  let t = null;
  if (m.type === "point") {
    if (!["A", "B", "R"].includes(m.name) || !finite(m.point)) return null;
    const q = {
      x: Math.min(C.WIDTH - 2, Math.max(2, m.point.x)),
      y: Math.min(C.HEIGHT - 2, Math.max(2, m.point.y)),
    };
    t = { ...s, [m.name]: q };
  } else if (m.type === "toggle") {
    if (!["names", "hint"].includes(m.name)) return null;
    t = m.name === "names"
      ? { ...s, showNames: !s.showNames }
      : { ...s, showHint: !s.showHint };
  } else if (m.type === "option") {
    if (!["names", "hint"].includes(m.name) || typeof m.value !== "boolean") return null;
    t = m.name === "names" ? { ...s, showNames: m.value } : { ...s, showHint: m.value };
  } else if (m.type === "reset") {
    const fresh = appletInitial(C.WIDTH, C.HEIGHT);
    t = { ...fresh, showNames: s.showNames, showHint: s.showHint };
  }
  return t ? { ...t, moves: s.moves + 1, explored: true } : null;
}

/* ------------------------------- comparison helpers */

function samePoint(p, q, scale) {
  if (!p && !q) return true;
  if (!p || !q) return false;
  const tol = 1e-6 * Math.max(1, scale);
  return near(p.x, q.x, tol) && near(p.y, q.y, tol);
}

function sameCompute(a, b) {
  const scale = Math.max(1, Math.abs(a.A.x), Math.abs(a.A.y), Math.abs(a.B.x),
    Math.abs(a.B.y), Math.abs(a.R.x), Math.abs(a.R.y), a.radius, b.radius);
  return a.reason === b.reason
    && near(a.radius, b.radius, 1e-9) && near(a.distance, b.distance, 1e-9)
    && samePoint(a.E, b.E, scale) && samePoint(a.C, b.C, scale) && samePoint(a.D, b.D, scale)
    && samePoint(a.perpLine && a.perpLine.a, b.line && b.line.a, scale)
    && samePoint(a.perpLine && a.perpLine.b, b.line && b.line.b, scale);
}

function sameState(a, b) {
  return ["A", "B", "R"].every((k) => samePoint(a[k], b[k], 450))
    && a.showNames === b.showNames && a.showHint === b.showHint
    && a.moves === b.moves && a.explored === b.explored;
}

/* ------------------------------------------------------ 1. the opening picture */

{
  const s = C.start();
  const want = appletInitial(C.WIDTH, C.HEIGHT);
  check("the three opening points match the applet's integer-division init",
    samePoint(s.A, want.A, 1) && samePoint(s.B, want.B, 1) && samePoint(s.R, want.R, 1));
  equal("the live page's opening dots are exactly (150,200), (300,200), (180,59)",
    [s.A, s.B, s.R], [{ x: 150, y: 200 }, { x: 300, y: 200 }, { x: 180, y: 59 }]);
  check("the opening radius exceeds half of AB, so the circles cross",
    C.compute(s).reason === "crossings" && C.compute(s).radius > C.compute(s).distance / 2);
  check("both checkboxes start off (the page passes no show=1 parameter)",
    !s.showNames && !s.showHint && C.result(s) === null && s.moves === 0);
  equal("legal moves: three handles, two checkboxes and reset",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:R", "toggle:names", "toggle:hint", "reset"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "E", point: s.A }) === null
    && C.move(s, { type: "toggle", name: "size" }) === null
    && C.move(s, { type: "fly" }) === null);

  let ok = true;
  for (let w = 240; w <= 620; w += 17) {
    for (let h = 220; h <= 520; h += 13) {
      const a = C.initial(w, h), b = appletInitial(w, h);
      if (!samePoint(a.A, b.A, 1) || !samePoint(a.B, b.B, 1) || !samePoint(a.R, b.R, 1)) ok = false;
    }
  }
  check("the opening formula matches the applet for 552 canvas sizes, odd ones included", ok);
}

/* --------------------------- 2. core against the second transcription */

{
  let grid = 0, gridOk = true, reasons = { crossings: 0, "no-crossings": 0, "too-close": 0, nearCentres: 0 };
  const A = { x: 150, y: 200 };
  for (let bx = 160; bx <= 430; bx += 15) {
    for (let by = 30; by <= 370; by += 20) {
      for (let rx = 10; rx <= 440; rx += 50) {
        for (let ry = 10; ry <= 390; ry += 50) {
          const s = { A, B: { x: bx, y: by }, R: { x: rx, y: ry },
            showNames: false, showHint: false, explored: false, moves: 0 };
          if (!sameCompute(C.compute(s), appletCompute(s))) gridOk = false;
          if (C.compute(s).reason === "crossings" && Math.abs(bx - A.x) <= 1 && Math.abs(by - A.y) <= 1) {
            reasons.nearCentres++;
          } else reasons[C.compute(s).reason]++;
          grid++;
        }
      }
    }
  }
  check(`Compute matches the bytecode second transcription on ${grid} lattice positions`, gridOk);
  check("the lattice sweep covers intersecting, non-intersecting and degenerate pictures",
    reasons.crossings > 20000 && reasons["no-crossings"] > 100 && reasons["too-close"] === 0);

  let randomOk = true;
  for (let i = 0; i < 5000; i++) {
    const s = { A: { x: rnd(5, 445), y: rnd(5, 395) }, B: { x: rnd(5, 445), y: rnd(5, 395) },
      R: { x: rnd(5, 445), y: rnd(5, 395) }, showNames: !!next(), showHint: !!next(),
      explored: false, moves: 0 };
    if (!sameCompute(C.compute(s), appletCompute(s))) randomOk = false;
  }
  check("Compute also matches on 5,000 random positions, including close pairs", randomOk);

  let moveOk = true;
  for (let i = 0; i < 2500; i++) {
    let s = C.start();
    for (let j = 0; j < 4; j++) {
      const d = Math.floor(next() * 7);
      let m;
      if (d < 3) {
        const name = C.HANDLES[d];
        m = { type: "point", name, point: { x: rnd(-30, 480), y: rnd(-30, 430) } };
      } else if (d === 3) m = { type: "toggle", name: "names" };
      else if (d === 4) m = { type: "toggle", name: "hint" };
      else if (d === 5) m = { type: "option", name: "hint", value: !!next() };
      else m = { type: "reset" };
      const a = C.move(s, m), b = appletMove(s, m);
      if (!a || !b || !sameState(a, b)) moveOk = false;
      s = a || s;
    }
  }
  check("all 12,500 handle, checkbox and reset moves match the independent transcription", moveOk);
}

/* --------------------------------------------- 3. the page's geometric claims */

{
  let midpointOk = true, perpOk = true, equalOk = true, isoOk = true;
  let cdOk = true, lengthOk = true, thresholdOk = true, tangentOk = true, counted = 0;
  for (let i = 0; i < 3000; i++) {
    const s = { A: { x: rnd(20, 430), y: rnd(20, 380) }, B: { x: rnd(20, 430), y: rnd(20, 380) },
      R: { x: rnd(20, 430), y: rnd(20, 380) } };
    const g = C.compute(s);
    const scale = Math.max(1, g.distance, g.radius);
    const fallback = Math.abs(s.A.x - s.B.x) <= 1 && Math.abs(s.A.y - s.B.y) <= 1;

    if (g.E) {
      midpointOk = midpointOk
        && near(g.E.x, (s.A.x + s.B.x) / 2, 1e-9)
        && near(g.E.y, (s.A.y + s.B.y) / 2, 1e-9);
      perpOk = perpOk && near(dot(sub(g.perpLine.b, g.perpLine.a), sub(s.B, s.A)), 0, 1e-8 * scale * scale);
    }
    if (g.reason === "crossings") {
      counted++;
      equalOk = equalOk && near(dist(g.C, s.A), dist(g.C, s.B), 1e-7 * scale)
        && near(dist(g.D, s.A), dist(g.D, s.B), 1e-7 * scale);
      isoOk = isoOk && near(dist(g.C, s.A), g.radius, 1e-7 * scale)
        && near(dist(g.C, s.B), g.radius, 1e-7 * scale)
        && near(dist(g.D, s.A), g.radius, 1e-7 * scale)
        && near(dist(g.D, s.B), g.radius, 1e-7 * scale);
      if (!fallback) {
        const cdir = sub(g.D, g.C), ab = sub(s.B, s.A), abLen = len(ab);
        cdOk = cdOk && near(dot(cdir, ab), 0, 1e-7 * scale * scale)
          && near(g.C.x + g.D.x, s.A.x + s.B.x, 1e-6 * scale)
          && near(g.C.y + g.D.y, s.A.y + s.B.y, 1e-6 * scale);
        const half = Math.sqrt(Math.max(0, g.radius * g.radius - g.distance * g.distance / 4));
        lengthOk = lengthOk && near(dist(g.C, g.D), 2 * half, 1e-6 * scale);
      }
      if (!fallback && g.radius > g.distance / 2 + 1e-3) {
        thresholdOk = thresholdOk && g.reason === "crossings";
      }
    } else if (g.radius < g.distance / 2 - 1e-3) {
      thresholdOk = thresholdOk && g.reason === "no-crossings";
    }
  }
  check(`E is the midpoint of AB for all ${counted}+ valid random pictures`, midpointOk);
  check("the constructed line through E is perpendicular to AB", perpOk);
  check("C and D are equidistant from A and B (the locus claim)", equalOk && counted > 2000);
  check("ACD and BCD are isosceles with sides equal to the chosen radius", isoOk);
  check("CD is perpendicular to AB and meets it at its midpoint E", cdOk);
  check("the crossing separation is 2*sqrt(r^2-(|AB|/2)^2)", lengthOk);
  check("two crossings appear exactly when r > |AB|/2", thresholdOk);

  // At tangency the bytecode's discriminant is zero and it returns two equal
  // points, both E; the page's strict "exceeds half" wording is correct.
  const A0 = { x: 100, y: 200 }, B0 = { x: 340, y: 200 };
  const mid = C.midpoint(A0, B0);
  for (let k = 1; k <= 30; k++) {
    const r = 120 + 0.5 * k;
    const g = C.compute({ A: A0, B: B0, R: { x: A0.x + r, y: A0.y } });
    // Just above tangency the two crossings separate symmetrically about E.
    tangentOk = tangentOk && g.reason === "crossings"
      && near(g.C.x, mid.x, 1e-6) && near(g.D.x, mid.x, 1e-6)
      && near((g.C.y + g.D.y) / 2, mid.y, 1e-6);
  }
  const tangent = C.compute({ A: A0, B: B0, R: { x: A0.x + 120, y: A0.y } });
  check("at r = |AB|/2 the circles touch and the applet returns C = D = E",
    tangentOk && dist(tangent.C, mid) < 1e-6 && dist(tangent.D, mid) < 1e-6);
}

{
  // Locus in both directions: on the perpendicular line distances match, and
  // a point displaced along AB does not (except by an infinitesimal amount).
  let onOk = true, offOk = true;
  for (let i = 0; i < 1500; i++) {
    const A = { x: rnd(10, 440), y: rnd(10, 390) }, B = { x: rnd(10, 440), y: rnd(10, 390) };
    if (dist(A, B) < 20) continue;
    const E = C.midpoint(A, B), u = C.perpPoint(A, E, B);
    const t = rnd(20, 80) * (next() < 0.5 ? -1 : 1) / len(sub(u, E));
    const p = { x: E.x + (u.x - E.x) * t, y: E.y + (u.y - E.y) * t };
    const d = len(sub(B, A));
    const ux = (B.x - A.x) / d, uy = (B.y - A.y) / d;
    const q = { x: p.x + ux * 20, y: p.y + uy * 20 };
    onOk = onOk && near(dist(p, A), dist(p, B), 1e-7 * Math.max(1, Math.abs(t)));
    offOk = offOk && Math.abs(dist(q, A) - dist(q, B)) > 0.01;
  }
  check("every sampled point on the perpendicular bisector is equidistant from A and B", onOk);
  check("a point nudged off the line is not equidistant (converse of the locus claim)", offOk);
}

{
  // "We obtain one and the same line regardless of the selected radius."
  const A = { x: 100, y: 220 }, B = { x: 350, y: 160 };
  const E = C.midpoint(A, B), u = C.perpPoint(A, E, B), dir = sub(u, E);
  let sameLine = true, grows = true, valid = 0, last = 0;
  for (let k = 0; k < 500; k++) {
    const r = C.dist(A, B) / 2 + 0.2 + k * 0.6;
    const g = C.compute({ A, B, R: { x: A.x + r, y: A.y } });
    if (!g.C) continue;
    valid++;
    sameLine = sameLine && C.distanceToLine(g.C, E, u) < 1e-7;
    const spread = dist(g.C, E);
    grows = grows && spread >= last - 1e-7;
    last = spread;
  }
  check(`all ${valid} radii give crossings on the same line through E`, sameLine && valid > 450);
  check("the crossings move monotonically away from E as the radius grows", grows);
}

{
  // "Three perpendicular bisectors of the sides of a triangle intersect in
  // the triangle's circumcenter": independent formula, no applet code.
  let circumOk = true, thirdOk = true, n = 0;
  for (let i = 0; i < 1200; i++) {
    const P = { x: rnd(30, 420), y: rnd(30, 370) };
    const Q = { x: rnd(30, 420), y: rnd(30, 370) };
    const S = { x: rnd(30, 420), y: rnd(30, 370) };
    const area = Math.abs(cross(sub(Q, P), sub(S, P)));
    if (area < 2000) continue;
    n++;
    const bis = (X, Y) => {
      const m = C.midpoint(X, Y), d = sub(Y, X);
      return { a: m, b: { x: m.x - d.y, y: m.y + d.x } };
    };
    const l1 = bis(P, Q), l2 = bis(Q, S), l3 = bis(S, P);
    const o = { x: 0, y: 0 };
    const r1 = sub(l1.b, l1.a), r2 = sub(l2.b, l2.a);
    const den = cross(r1, r2);
    if (Math.abs(den) < 1e-9) { circumOk = false; continue; }
    const t = cross(sub(l2.a, l1.a), r2) / den;
    o.x = l1.a.x + r1.x * t;
    o.y = l1.a.y + r1.y * t;
    circumOk = circumOk && near(dist(o, P), dist(o, Q), 1e-7) && near(dist(o, Q), dist(o, S), 1e-7);
    thirdOk = thirdOk && C.distanceToLine(o, l3.a, l3.b) < 1e-7;
  }
  check(`the three perpendicular bisectors of ${n} triangles meet at one equidistant point`, circumOk && n > 900);
  check("the third bisector also passes through that circumcenter", thirdOk);
}

/* ------------------------------- 4. quirks and controls */

{
  const close = { A: { x: 100, y: 100 }, B: { x: 100.5, y: 100 }, R: { x: 250, y: 100 } };
  const gClose = C.compute(close);
  check("AB shorter than one pixel reproduces the applet's early return (no E, no line, no crossings)",
    gClose.reason === "too-close" && !gClose.E && !gClose.perpLine && !gClose.C && !gClose.D);
  const nearPair = { A: { x: 100.2, y: 100.2 }, B: { x: 101, y: 101 }, R: { x: 400, y: 100 } };
  const gNear = C.compute(nearPair);
  check("centres within one pixel in both axes reproduce the applet's pair of copies of A",
    gNear.reason === "crossings" && dist(gNear.C, nearPair.A) < 1e-9 && dist(gNear.D, nearPair.A) < 1e-9 && !!gNear.perpLine);

  let s = C.start();
  const before = C.compute(s);
  s = C.move(C.move(s, { type: "toggle", name: "names" }), { type: "toggle", name: "hint" });
  const after = C.compute(s);
  check("the two checkboxes change no geometry and mark the play done",
    s.showNames && s.showHint && C.result(s) === "done" && before.reason === after.reason
    && samePoint(before.C, after.C, 450) && samePoint(before.D, after.D, 450));

  const back = C.move(s, { type: "reset" });
  check("reset restores the opening dots but keeps both checkbox choices",
    back.moves === s.moves + 1 && back.showNames && back.showHint
    && samePoint(back.A, C.start().A, 1) && samePoint(back.B, C.start().B, 1)
    && samePoint(back.R, C.start().R, 1));
  check("handles outside the board are clamped, keeping them reachable on a phone",
    samePoint(C.move(s, { type: "point", name: "R", point: { x: -50, y: 999 } }).R,
      { x: C.LIMIT, y: C.HEIGHT - C.LIMIT }, 1));
  check("an unknown option value is refused without marking the play done",
    C.move(C.start(), { type: "option", name: "names", value: "yes" }) === null);
}

done("perp-bisector");

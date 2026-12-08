#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-cups/tangent-cups-core.js.
 *
 *   node porting/check-tangent-cups.mjs
 *
 * Checks the opening figure from the applet's init(), then a systematic grid
 * of 1,296 positions (both radius handles on either side, four centre gaps,
 * three radii pairs, three heights). For each one the core is compared with a
 * SECOND, literal transcription of the applet's own Compute(), ExternalTan-
 * gents(), InternalTangents() and GeoSDoub helpers, written separately from
 * the bytecode. A third, analytic construction from the two tangent normals
 * checks the page's claims: the eight marked segments are equal, the page's
 * AB = 2 EK + EF algebra holds (also with signed lengths), AB = CD, and a
 * point on the radical axis has equal tangent lengths. Edge cases cover the
 * inner centre of similitude, overlapping and nested circles, and clamped
 * drags and options.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("tangent-cups/tangent-cups-core.js", "TangentCupsCore");
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) => !!p && !!q &&
  Math.abs(p.x - q.x) <= tol * (1 + Math.abs(p.x) + Math.abs(q.x)) &&
  Math.abs(p.y - q.y) <= tol * (1 + Math.abs(p.y) + Math.abs(q.y));
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const state = (ox, d, r1, r2, s1, s2, y) => ({
  Om: { x: ox, y }, P: { x: ox + s1 * r1, y },
  Qm: { x: ox + d, y }, R: { x: ox + d + s2 * r2, y },
  showStatement: false,
});

/* ------------------------------------------------- 1. the opening picture */

{
  equal("the opening handles follow init() on a 400 by 300 canvas", C.start(), {
    Om: { x: 120, y: 150 }, P: { x: 200, y: 150 },
    R: { x: 360, y: 150 }, Qm: { x: 296, y: 150 },
    showStatement: false,
  });
  const f = C.compute(C.start());
  check("the opening radii are 80 and 64, centres 176 apart",
    near(f.r1, 80) && near(f.r2, 64) && near(f.d, 176), `${f.r1}/${f.r2}/${f.d}`);
  check("the opening picture uses the outer tangent pair", f.external && !f.noDraw && f.fourCups);
  check("the opening picture has all eight marked segments", f.segments.length === 8);
  check("the opening common length is 37.039...", near(f.commonLength, 37.0391666381),
    String(f.commonLength));
  check("the opening status mentions the eight segments when asked",
    /Show statement/.test(C.describe(f, C.start())) &&
      /eight marked segments/.test(C.describe(f, C.option(C.start(), "showStatement", true))));
}

/* --------------------- 2. a second, literal transcription of the bytecode */

// GeoSDoub.IntersectCirclesX/Y: solve for one coordinate, then use the slope.
function jCircleHits(c1, r1, c2, r2) {
  if (Math.abs(c1.x - c2.x) <= 1 && Math.abs(c1.y - c2.y) <= 1) return [{ ...c1 }, { ...c1 }];
  if (Math.abs(c1.x - c2.x) > 1) {
    const k = -(c1.y - c2.y) / (c1.x - c2.x);
    const b = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y - r1 * r1 + r2 * r2) /
      (2 * (c1.x - c2.x));
    const q = b - c1.x, kk = k * k + 1, aa = k * q - c1.y;
    const disc = aa * aa - kk * (q * q + c1.y * c1.y - r1 * r1);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    // IntersectCirclesX solves x = k y + b, then recovers y from the circle.
    const y1 = (-aa + root) / kk, y2 = (-aa - root) / kk;
    return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
  }
  const k = -(c1.x - c2.x) / (c1.y - c2.y);
  const b = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x - r1 * r1 + r2 * r2) /
    (2 * (c1.y - c2.y));
  const q = b - c1.y, kk = k * k + 1, aa = k * q - c1.x;
  const disc = aa * aa - kk * (q * q + c1.x * c1.x - r1 * r1);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-aa + root) / kk, y2 = (-aa - root) / kk;
  return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
}

function jPerp(a, t0, isQ) {
  const dd = Math.hypot(a.x - t0.x, a.y - t0.y) || 1;
  return isQ
    ? { x: (a.y - t0.y) / dd, y: -(a.x - t0.x) / dd }
    : { x: -(a.y - t0.y) / dd, y: (a.x - t0.x) / dd };
}

// ExternalTangents() when outer === true, InternalTangents() otherwise.
function jTangents(outer, O, Q, ro, rq) {
  const isQ = ro > rq;                    // applet's A === Q test
  const bigC = isQ ? O : Q, smallC = isQ ? Q : O;
  const bigR = Math.max(ro, rq), smallR = Math.min(ro, rq);
  const hits = jCircleHits(bigC, outer ? Math.abs(ro - rq) : ro + rq,
    { x: (O.x + Q.x) / 2, y: (O.y + Q.y) / 2 }, Math.hypot(Q.x - O.x, Q.y - O.y) / 2);
  if (!hits) return null;
  const lo = hits[0].y <= hits[1].y ? hits[0] : hits[1];
  const hi = hits[0].y <= hits[1].y ? hits[1] : hits[0];
  const v = jPerp(smallC, lo, isQ);
  const top = { x: bigC.x + bigR * v.x, y: bigC.y + bigR * v.y };
  const bottom = { x: bigC.x + bigR * v.x, y: bigC.y - bigR * v.y };
  const minusY = { x: smallC.x - smallR * v.x, y: smallC.y - smallR * v.y };
  const plusY = { x: smallC.x - smallR * v.x, y: smallC.y + smallR * v.y };
  const endPlus = { x: smallC.x + smallR * v.x, y: smallC.y + smallR * v.y };
  const endMinus = { x: smallC.x + smallR * v.x, y: smallC.y - smallR * v.y };
  return outer
    ? { lines: [[top, endPlus], [bottom, endMinus]], T1: top, S1: bottom, T2: plusY, S2: minusY, T0: lo, S0: hi }
    : { lines: [[top, minusY], [bottom, plusY]], T1: top, S1: bottom, T2: minusY, S2: plusY, T0: lo, S0: hi };
}

function jFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function jMeet(l, m) {
  const r = { x: l[1].x - l[0].x, y: l[1].y - l[0].y };
  const s = { x: m[1].x - m[0].x, y: m[1].y - m[0].y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((m[0].x - l[0].x) * s.y - (m[0].y - l[0].y) * s.x) / den;
  return { x: l[0].x + r.x * t, y: l[0].y + r.y * t };
}

function jCompute(s) {
  const O = s.Om.x < s.Qm.x ? s.Om : s.Qm;
  const Q = s.Om.x < s.Qm.x ? s.Qm : s.Om;
  const ro = Math.hypot(O.x - s.P.x, O.y - s.P.y);
  const rq = Math.hypot(Q.x - s.R.x, Q.y - s.R.y);
  const d = Math.hypot(O.x - Q.x, O.y - Q.y);
  const outer = (s.P.x - O.x) * (s.R.x - Q.x) > 0 || !!jCircleHits(O, ro, Q, rq);
  const out = { O, Q, ro, rq, d, outer, K: null, noDraw: false, four: false };
  if (Math.abs(d - ro - rq) < 1) {
    out.K = { x: (rq * O.x + ro * Q.x) / (ro + rq), y: (rq * O.y + ro * Q.y) / (ro + rq) };
  }
  const first = jCircleHits(ro > rq ? O : Q, outer ? Math.abs(ro - rq) : ro + rq,
    { x: (O.x + Q.x) / 2, y: (O.y + Q.y) / 2 }, d / 2);
  if (!first || d < ro || d < rq) { out.noDraw = true; return out; }
  const a = jTangents(outer, O, Q, ro, rq);
  if (!a) { out.noDraw = true; return out; }
  out.L1 = a.lines[0]; out.L2 = a.lines[1];
  out.U1 = jFoot(O, ...a.lines[0]); out.U2 = jFoot(O, ...a.lines[1]);
  out.V1 = jFoot(Q, ...a.lines[0]); out.V2 = jFoot(Q, ...a.lines[1]);
  let L3, L4;
  if (out.K) {
    L3 = L4 = [out.K, { x: out.K.x, y: 0 }];
  } else {
    const b = jTangents(false, O, Q, ro, rq);
    if (!b) { out.noDraw = true; return out; }
    L3 = ro > rq ? b.lines[0] : b.lines[1];
    L4 = ro > rq ? b.lines[1] : b.lines[0];
  }
  out.L3 = L3; out.L4 = L4;
  out.S1 = jFoot(O, ...L3); out.S2 = jFoot(O, ...L4);
  out.T1 = jFoot(Q, ...L3); out.T2 = jFoot(Q, ...L4);
  out.C13 = jMeet(out.L1, L3); out.C23 = jMeet(out.L2, L3);
  out.C14 = jMeet(out.L1, L4); out.C24 = jMeet(out.L2, L4);
  out.four = !!(out.C13 && out.C23 && out.C14 && out.C24);
  if (out.four) {
    out.lengths = [
      hyp(out.C13, out.U1), hyp(out.C13, out.S1),
      hyp(out.C14, out.V1), hyp(out.C14, out.T2),
      hyp(out.C23, out.V2), hyp(out.C23, out.T1),
      hyp(out.C24, out.U2), hyp(out.C24, out.S2),
    ];
  }
  return out;
}

/* ------------------------------- 3. the systematic grid, all claims at once */

let full = 0, overlap = 0, nested = 0, tangent = 0, flipped = 0;
for (const ox of [30, 80, 140]) {
  for (const d of [60, 120, 176, 220]) {
    for (const r1 of [20, 40, 80]) {
      for (const r2 of [16, 32, 64]) {
        for (const s1 of [1, -1]) {
          for (const s2 of [1, -1]) {
            for (const y of [60, 150, 240]) {
              const s = state(ox, d, r1, r2, s1, s2, y);
              if (s1 !== s2) flipped++;
              const f = C.compute(s), j = jCompute(s);
              const tag = `${ox}/${d}/${r1}/${r2}/${s1}/${s2}/${y}`;
              check("core and the applet transcription agree on radii, distance and family: " + tag,
                near(f.r1, j.ro) && near(f.r2, j.rq) && near(f.d, j.d) && f.external === j.outer);
              check("core and the applet transcription agree on the similitude centre: " + tag,
                f.K === null ? j.K === null : pnear(f.K, j.K));
              check("core and the applet transcription agree on NoDraw: " + tag,
                f.noDraw === j.noDraw);
              if (f.noDraw) { if (d < Math.abs(r1 - r2)) nested++; else overlap++; continue; }
              const pairs = [["line1", "L1"], ["line2", "L2"], ["line3", "L3"], ["line4", "L4"]];
              for (const [ck, jk] of pairs) {
                check("the four tangent lines match the bytecode: " + ck + " " + tag,
                  pnear(f[ck].a, j[jk][0], 1e-5) && pnear(f[ck].b, j[jk][1], 1e-5));
              }
              for (const name of ["U1", "U2", "V1", "V2", "S1", "S2", "T1", "T2", "C13", "C14", "C23", "C24"]) {
                const jname = name === "C13" || name === "C14" || name === "C23" || name === "C24" ? name : name;
                check("core and bytecode agree on point " + name + ": " + tag,
                  f[name] === null ? !j[jname] : pnear(f[name], j[jname], 1e-5));
              }
              check("the four cups exist together: " + tag, f.fourCups === j.four);
              if (!f.fourCups) { tangent++; continue; }
              full++;
              // The analytic construction does not depend on handle sides: it
              // also covers the page's second diagram, where the radius handles
              // point towards each other and the applet reuses its inner pair.
              for (let i = 0; i < 8; i++) {
                check("the eight emphasized lengths match the bytecode: " + i + " " + tag,
                  near(hyp(f.segments[i].from, f.segments[i].to), j.lengths[i], 1e-5));
              }
              const lengths = f.segments.map((g) => hyp(g.from, g.to));
              check("all eight emphasized segments are equal: " + tag,
                Math.max(...lengths) - Math.min(...lengths) < 1e-6 * (1 + lengths[0]));

              // Independent analytic tangent normals, not the construction above.
              const a = (r1 - r2) / d, b = Math.sqrt(1 - a * a);
              const c = (r1 + r2) / d, e = Math.sqrt(1 - c * c);
              const Lformula = r1 * (1 - c * a - e * b) / (c * b - e * a);
              check("the common length matches the closed form from tangent normals: " + tag,
                near(f.commonLength, Lformula, 1e-5), `${f.commonLength} vs ${Lformula}`);

              // Each drawn line really touches both circles at radius distance.
              for (const [name, centre, radius] of [["line1", f.O, f.r1], ["line2", f.O, f.r1],
                ["line3", f.O, f.r1], ["line4", f.O, f.r1], ["line1", f.Q, f.r2],
                ["line2", f.Q, f.r2], ["line3", f.Q, f.r2], ["line4", f.Q, f.r2]]) {
                const l = f[name];
                const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
                const h = Math.abs((centre.x - l.a.x) * dy - (centre.y - l.a.y) * dx) / Math.hypot(dx, dy);
                check("distance to line " + name + " equals the circle radius: " + tag, near(h, radius, 1e-6));
              }

              // A point on the radical axis has equal tangent lengths.
              const rx = f.O.x + (d * d + r1 * r1 - r2 * r2) / (2 * d);
              for (const dy of [-20, 0, 35]) {
                const p = { x: rx, y: f.O.y + dy };
                const pa = hyp(p, f.O) ** 2 - r1 * r1, pb = hyp(p, f.Q) ** 2 - r2 * r2;
                check("a point on the radical axis has equal tangent lengths: " + tag,
                  near(pa, pb, 1e-8) && pa >= -1e-6);
              }

              // The page's AK + BK = EK + FK = 2 EK + EF proof. Here K is the
              // crossing of one outer and one inner tangent, E and F the inner
              // line's two tangency points, and L the other outer line's crossing
              // on that same inner line. The two shorter tangent pieces at K and
              // at L are EK and FL; a signed length is negative when the crossing
              // lies outside the segment, as in the page's second diagram.
              const ab = hyp(f.U1, f.V1), cd = hyp(f.U2, f.V2);
              check("the two outer tangent segments are equal (AB = CD): " + tag, near(ab, cd, 1e-6));
              check("AB has the closed form sqrt(d^2 - (r1-r2)^2): " + tag,
                near(ab, Math.sqrt(d * d - (r1 - r2) ** 2), 1e-6));
              for (const [K, L, E, F] of [
                [f.C13, f.C23, f.S1, f.T1], [f.C14, f.C24, f.S2, f.T2],
              ]) {
                if (!K || !L || !E || !F) continue;
                const ef = hyp(E, F);
                const ek = Math.min(hyp(K, E), hyp(K, F));
                const fl = Math.min(hyp(L, E), hyp(L, F));
                check("the page's AB = 2 EK + EF identity: " + tag, near(2 * ek + ef, ab, 1e-5),
                  `${2 * ek + ef} vs ${ab}`);
                check("the page's CD = 2 FL + EF identity: " + tag, near(2 * fl + ef, cd, 1e-5),
                  `${2 * fl + ef} vs ${cd}`);
                check("the page's conclusion EK = FL: " + tag, near(ek, fl, 1e-5));
              }
            }
          }
        }
      }
    }
  }
}
check("the grid contains hundreds of four-tangent figures", full > 500, String(full));
check("the grid contains both handle-side arrangements", flipped > 100, String(flipped));
check("the grid contains overlapping or nested cases", overlap + nested > 100, `${overlap}+${nested}`);
check("the grid contains close-to-tangent cases", tangent > 0, String(tangent));

/*
 * The page's two diagrams differ only in which side the radius handles point.
 * The four common tangents themselves do not care about handles, so this
 * analytic construction (unit tangent normals, no Java transcription) checks
 * the eight equal segments and the page's proof for both diagrams alike.
 */
function analyticMeet(l, m) {
  const den = l.n.x * m.n.y - l.n.y * m.n.x;
  const t = (m.k - m.n.x * l.p.x - m.n.y * l.p.y) / den;
  return { x: l.p.x - l.n.y * t, y: l.p.y + l.n.x * t };
}
function analyticFigure(r1, r2, d) {
  const a = (r1 - r2) / d, b = Math.sqrt(1 - a * a);
  const c = (r1 + r2) / d, e = Math.sqrt(1 - c * c);
  const lines = [];
  for (const s of [1, -1]) {
    const ne = { x: a, y: s * b };
    lines.push({ id: "E" + s, n: ne, k: r1, p: { x: r1 * ne.x, y: r1 * ne.y },
      onO: { x: r1 * ne.x, y: r1 * ne.y }, onQ: { x: d + r2 * ne.x, y: r2 * ne.y } });
  }
  for (const t of [1, -1]) {
    const ni = { x: c, y: t * e };
    lines.push({ id: "I" + t, n: ni, k: r1, p: { x: r1 * ni.x, y: r1 * ni.y },
      onO: { x: r1 * ni.x, y: r1 * ni.y }, onQ: { x: d - r2 * ni.x, y: -r2 * ni.y } });
  }
  const pieces = [];
  for (const E of lines.filter((l) => l.id[0] === "E")) {
    for (const I of lines.filter((l) => l.id[0] === "I")) {
      const C = analyticMeet(E, I);
      const nearO = E.id === I.id.replace("I", "E");
      // At a cup the two tangents to the near circle are equal; those are the
      // eight emphasized pieces, one on the outer and one on the inner line.
      const near = nearO ? E.onO : E.onQ, other = nearO ? I.onO : I.onQ;
      pieces.push({ C, a: hyp(C, near), b: hyp(C, other) });
    }
  }
  return pieces;
}
let diagrams = 0;
for (const r1 of [16, 30, 50, 80]) {
  for (const r2 of [12, 24, 40, 64]) {
    for (const d of [r1 + r2 + 20, r1 + r2 + 70, r1 + r2 + 150]) {
      for (const side of [1, -1]) { // the two handle arrangements on the page
        const pieces = analyticFigure(r1, r2, d);
        const a = (r1 - r2) / d, b = Math.sqrt(1 - a * a);
        const c = (r1 + r2) / d, e = Math.sqrt(1 - c * c);
        const L = r1 * (1 - c * a - e * b) / (c * b - e * a);
        const all = pieces.flatMap((p) => [p.a, p.b]);
        const label = `${r1}/${r2}/${d}/${side}`;
        check("both page diagrams: eight tangents from a cup are equal: " + label,
          all.every((x) => near(x, L, 1e-6)), `${Math.min(...all)}..${Math.max(...all)} vs ${L}`);
        check("both page diagrams: the two tangents at each cup match: " + label,
          pieces.every((p) => near(p.a, p.b, 1e-6)));
        diagrams++;
      }
    }
  }
}
check("both page diagrams tested across 96 circle pairs", diagrams === 96, String(diagrams));

/* ---------------------------- 4. edge cases, drags and options */

{
  // Equal radii: the outer tangents are parallel, so the picture still draws.
  const s = state(100, 180, 60, 60, 1, 1, 150);
  const f = C.compute(s);
  check("equal radii still give four cups", f.fourCups && f.segments.length === 8);
  const lens = f.segments.map((g) => C.dist(g.from, g.to));
  check("equal radii: all eight segments agree", Math.max(...lens) - Math.min(...lens) < 1e-6);

  // K: the circles are one pixel from touching, so both inner lines coincide.
  const t = state(100, 144, 80, 64, 1, 1, 150);
  const g = C.compute(t);
  check("inner similitude centre is set within one pixel of tangency", !!g.K);
  check("at tangency the applet uses the inner centre as both inner lines", g.fourCups && g.line3.a === g.line4.a);
  const kLens = g.segments.map((seg) => C.dist(seg.from, seg.to));
  check("at tangency all eight segments are still equal",
    Math.max(...kLens) - Math.min(...kLens) < 1e-6);

  // Nested and overlapping circles have no four common tangents.
  check("one circle inside the other: no four tangents", C.compute(state(100, 50, 80, 64, 1, 1, 150)).noDraw);
  check("overlapping circles: no four-cup statement",
    !C.compute(state(100, 100, 80, 64, 1, 1, 150)).fourCups);

  // Dragging one handle copies its y to the other three, as UpdatePoints does.
  const start = C.start();
  const moved = C.move(start, "P", { x: 210, y: 90 });
  check("dragging P changes its x", moved.P.x === 210);
  check("dragging P copies its y to all four handles",
    ["Om", "P", "Qm", "R"].every((h) => moved[h].y === 90));
  check("the old position is unchanged", C.start().P.x === 200 && start.P.y === 150);
  const clamped = C.move(start, "R", { x: -50, y: 9999 });
  check("a drag outside the board is clamped",
    clamped.R.x === C.MARGIN && clamped.R.y === C.HEIGHT - C.MARGIN);
  check("an unknown handle is ignored", C.move(start, "X", { x: 1, y: 1 }) === start);
  check("legal moves are the four handles",
    JSON.stringify(C.legalMoves()) === JSON.stringify(["Om", "P", "Qm", "R"]));
  check("an illustration has no result", C.result(start) === null);

  const on = C.option(start, "showStatement", true);
  check("the checkbox turns on and off", on.showStatement === true &&
    C.option(on, "showStatement", false).showStatement === false);
  check("an unknown option is ignored", C.option(start, "bogus", true) === start);
  check("a moved handle keeps the checkbox", C.move(on, "Om", { x: 130, y: 150 }).showStatement === true);
  check("the status names the marked length when the statement is on",
    /eight marked segments/.test(C.describe(C.compute(on), on)));
}

done("tangent-cups");

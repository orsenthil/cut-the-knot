#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-to-9-point-circle/six-to-9-point-circle-core.js.
 *
 *   node porting/check-six-to-9-point-circle.mjs
 *
 * (1) The opening triangle against the applet's init() on its 500 by 450
 * canvas (the size in the 2011 Internet Archive copy of the page). (2) The
 * applet's Compute(), with GeoSDoub.FindAltitude, Intersect (lines and
 * circles), FindCircumcenter and Other transcribed literally from bytecode,
 * pixel thresholds included, compared with the core on every triangle with
 * corners on a lattice (collinear and coincident ones too) and on thousands of
 * random ones. (3) Every claim in the page's proof, and the gap in it for
 * right triangles. (4) The general theorem of six concyclic points the proof
 * leans on. (5) Degenerate input, options and status wording.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-to-9-point-circle/six-to-9-point-circle-core.js", "SixTo9PointCircleCore");
const P = (x, y) => ({ x, y });
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const tri = (A, B, Cc) => ({ A, B, C: Cc, names: false, hint: false });

/* A sweep that reports once per property, with the first failing case. */
function sweep(label) {
  let n = 0, bad = null;
  return {
    test(ok, info) { n++; if (!ok && !bad) bad = info; },
    end(min = 1) { check(`${label} (${n} cases)`, !bad && n >= min, bad ? JSON.stringify(bad) : "too few cases"); },
  };
}

/* ------------------------------------------- the applet, transcribed again */

function jIntersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const nx = b1 * c2 - b2 * c1, ny = c1 * a2 - c2 * a1, den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P(nx / den, ny / den);
}
const jAltitude = (a, b, c) => jIntersect(a, P(a.x + c.y - b.y, a.y - (c.x - b.x)), b, c);
function jCircumcenter(a, b, c) {
  const m = mid(a, b), n = mid(b, c);
  return jIntersect(m, P(m.x + b.y - a.y, m.y - (b.x - a.x)), n, P(n.x + c.y - b.y, n.y - (c.x - b.x)));
}
function jGetCircle(a, b, c) {
  const o = jCircumcenter(a, b, c);
  return { x: o.x, y: o.y, R: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}
/* IntersectCirclesX solves for y then x = m*y + k; IntersectCirclesY swaps. */
function jCirclesAlong(p, q, u, v) {
  const m = -(p[v] - q[v]) / (p[u] - q[u]);
  const k = (p[u] * p[u] - q[u] * q[u] + p[v] * p[v] - q[v] * q[v] - p.R * p.R + q.R * q.R) / 2 / (p[u] - q[u]);
  const s = k - p[u], a = m * m + 1, b = m * s - p[v], c = s * s + p[v] * p[v] - p.R * p.R;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  return [(-b + Math.sqrt(disc)) / a, (-b - Math.sqrt(disc)) / a]
    .map((w) => ({ [v]: w, [u]: m * w + k }));
}
function jCircles(p, q) {
  if (Math.abs(p.x - q.x) > 1) return jCirclesAlong(p, q, "x", "y");
  if (Math.abs(p.y - q.y) > 1) return jCirclesAlong(p, q, "y", "x");
  return [P(p.x, p.y), P(p.x, p.y)];
}
const jOther = (pts, h) => (d(pts[0], h) >= 1 ? pts[0] : pts[1]);

function jCompute(A, B, Cc) {
  const Ha = jAltitude(A, B, Cc), Hb = jAltitude(B, Cc, A), Hc = jAltitude(Cc, A, B);
  const H = jIntersect(A, Ha, B, Hb);
  const M = [mid(B, Cc), mid(Cc, A), mid(A, B)], F = [Ha, Hb, Hc];
  const E = [A, B, Cc].map((v) => mid(H, v));
  const circles = M.map((m, i) => (d(F[i], m) > 1 ? jGetCircle(H, m, F[i]) : null));
  const second = [[1, 2], [2, 0], [0, 1]].map(([i, j]) => {
    if (!circles[i] || !circles[j]) return null;
    const pts = jCircles(circles[i], circles[j]);
    return pts ? jOther(pts, H) : null;
  });
  return { H, M, F, E, circles, second, N: jGetCircle(M[0], M[1], M[2]) };
}

/* ------------------------------------------------------- 1. the opening */

{
  const s = C.start();
  const w = 500, h = 450, t = Math.trunc;
  equal("opening A", s.A, P(t(w / 10), t((h * 9) / 10)));
  equal("opening B", s.B, P(t((w * 9) / 10), t((h * 5) / 6)));
  equal("opening C", s.C, P(t(w / 6), t(h / 10)));
  equal("opening corners as numbers", [s.A, s.B, s.C], [P(50, 405), P(450, 375), P(83, 45)]);
  check("names and hint start off", s.names === false && s.hint === false);
  check("canvas is 500 by 450", C.WIDTH === 500 && C.HEIGHT === 450);
}

/* --------------------------------- 2 and 3. applet and claims, per triangle */

const S = {
  applet: sweep("core matches the applet's Compute: H, midpoints, feet, Euler points, circle N"),
  appletCircles: sweep("core's circles (Oa..) match the applet's three-point circles"),
  appletSecond: sweep("core's Aa, Bb, Cc match the applet's circle intersections"),
  nine: sweep("page: one circle passes through all nine points"),
  centres: sweep("page: Oa, Ob, Oc are the midpoints of HMa.. and centres of HHaMa.."),
  perp: sweep("page: ObOc is perpendicular to HHa"),
  reflect: sweep("page: the other meeting point is the reflection of H in ObOc, on altitude AHa"),
  halfway: sweep("extra: that point is the midpoint of AHa and lies on MbMc"),
  six: sweep("page: feet and midpoints are concyclic"),
  sub: sweep("page: triangles CAH, ABH, BCH have the claimed midpoints and the same feet"),
  euler: sweep("extra: N is midway between H and the circumcentre, radius half the circumradius"),
  finite: sweep("every figure is finite (no NaN, no Infinity)"),
};

function allFinite(v) {
  if (typeof v === "number") return Number.isFinite(v);
  if (v && typeof v === "object") return Object.values(v).every(allFinite);
  return true;
}

let flatSeen = 0, rightSeen = 0, isoSeen = 0;

function examine(A, B, Cc) {
  const info = { A, B, C: Cc };
  const f = C.figure(tri(A, B, Cc));
  S.finite.test(allFinite(f), info);
  const text = C.describe(tri(A, B, Cc));
  if (/NaN|Infinity|undefined/.test(text)) S.finite.test(false, { info, text });
  if (f.flat) { flatSeen++; return; }
  const V = [A, B, Cc];
  const scale = Math.max(1, f.N.r, d(f.H, f.N.c));
  const tol = 1e-7 * scale;
  const eq = (p, q, e = tol) => d(p, q) <= e;
  const on = (p, c) => Math.abs(d(p, c.c) - c.r) <= tol;
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const inLine = (o, p, q) => Math.abs(cross(o, p, q)) <= 1e-7 * scale * scale;

  const J = jCompute(A, B, Cc);
  if (Number.isFinite(J.H.x)) {
    S.applet.test(eq(J.H, f.H, 1e-6 * scale) && [0, 1, 2].every((i) =>
      eq(J.M[i], f.M[i]) && eq(J.F[i], f.F[i], 1e-6 * scale) && eq(J.E[i], f.E[i], 1e-6 * scale)), info);
    if (Number.isFinite(J.N.x)) S.applet.test(eq(J.N, f.N.c, 1e-6 * scale) && Math.abs(J.N.R - f.N.r) <= 1e-6 * scale, info);
    for (let i = 0; i < 3; i++) {
      const c = J.circles[i];
      if (!c) { isoSeen++; continue; }
      if (!Number.isFinite(c.x)) continue; // under the applet's one-unit threshold
      S.appletCircles.test(eq(c, f.circles[i].c, 1e-5 * scale) && Math.abs(c.R - f.circles[i].r) <= 1e-5 * scale, info);
    }
    for (let i = 0; i < 3; i++) {
      const q = J.second[i], cj = J.circles[(i + 1) % 3], ck = J.circles[(i + 2) % 3];
      if (!cj || !ck) continue;
      if (!q) continue; // rounding can turn a touching pair into "no meeting"
      /* Only well separated crossings: near tangency the applet's quadratic
         loses precision, and within one unit of H its Other() guesses. */
      if (Number.isFinite(q.x) && d(f.second[i], f.H) > 2 && d(cj, ck) > 2) {
        S.appletSecond.test(eq(q, f.second[i], 1e-4 * scale), { info, i, q, mine: f.second[i] });
      }
    }
  }

  const nine = C.ninePoints(f).map((n) => n.p);
  S.nine.test(nine.length === 9 && nine.every((p) => on(p, f.N)), info);
  S.six.test([...f.M, ...f.F].every((p) => on(p, f.N)), info);

  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    const Oi = f.circles[i], Oj = f.circles[j], Ok = f.circles[k];
    S.centres.test(eq(Oi.c, mid(f.H, f.M[i])) && on(f.H, Oi) && on(f.F[i], Oi) && on(f.M[i], Oi), info);
    const u = P(Ok.c.x - Oj.c.x, Ok.c.y - Oj.c.y), w = P(f.F[i].x - f.H.x, f.F[i].y - f.H.y);
    S.perp.test(Math.abs(u.x * w.x + u.y * w.y) <= 1e-7 * scale * scale, info);
    const foot = C.foot(f.H, Oj.c, Ok.c), mirror = P(2 * foot.x - f.H.x, 2 * foot.y - f.H.y);
    S.reflect.test(eq(mirror, f.second[i]) && on(mirror, Oj) && on(mirror, Ok) && inLine(V[i], f.F[i], mirror), info);
    S.halfway.test(eq(f.second[i], mid(V[i], f.F[i])) && inLine(f.M[j], f.M[k], f.second[i]), info);
  }

  /* The three side triangles of H, each of which needs H off the corners. */
  const right = f.angles.some((a) => Math.abs(a - 90) < 1e-3);
  if (!right) {
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const T = [V[j], V[k], f.H];
      if (C.smallestHeight(...T) < 1) continue;
      const mids = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[2], T[0])];
      const feet = [0, 1, 2].map((n) => C.foot(T[n], T[(n + 1) % 3], T[(n + 2) % 3]));
      const claimed = [f.M[i], f.E[j], f.E[k]];
      S.sub.test(claimed.every((p) => mids.some((q) => eq(p, q, 1e-6 * scale))) &&
        f.F.every((p) => feet.some((q) => eq(p, q, 1e-5 * scale))) &&
        mids.every((p) => on(p, f.N)), { info, i });
    }
  }

  const O = C.circumcircle(A, B, Cc);
  S.euler.test(eq(f.N.c, mid(f.H, O.c)) && Math.abs(f.N.r - O.r / 2) <= tol, info);
}

{
  /* Every ordered triple on a lattice: right, isosceles, flat and repeated. */
  const lattice = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) lattice.push(P(40 + 80 * x, 40 + 80 * y));
  for (const a of lattice) for (const b of lattice) for (const c of lattice) {
    examine(a, b, c);
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const dots = [[a, b, c], [b, c, a], [c, a, b]].map(([v, p, q]) => (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y));
    const f = C.figure(tri(a, b, c));
    if (f.flat !== (area === 0)) check("lattice triangle flat exactly when collinear", false, JSON.stringify([a, b, c]));
    if (area && dots.includes(0)) rightSeen++;
  }
  const r = rng(69);
  for (let n = 0; n < 20000; n++) {
    const q = () => P(12 + r() * 476, 12 + r() * 426);
    examine(q(), q(), q());
  }
  /* Slivers just above and below the flatness limit. */
  for (const h of [0, 1e-9, 0.1, 0.49, 0.51, 1, 2, 5]) {
    for (const x of [12, 100, 250, 400, 488]) examine(P(12, 200), P(488, 200), P(x, 200 - h));
  }
}

for (const k of Object.keys(S)) S[k].end(100);
check("sweep met flat, right and applet-skipped (isosceles) cases", flatSeen > 100 && rightSeen > 100 && isoSeen > 100,
  `${flatSeen} ${rightSeen} ${isoSeen}`);

/* --------------------------------------- where the applet itself gives up */

{
  /* Isosceles AB = AC: Ha = Ma, so the applet leaves circle (Oa) as it was. */
  const A = P(250, 50), B = P(100, 380), Cc = P(400, 380);
  check("applet does not recompute (Oa) when Ha = Ma", jCompute(A, B, Cc).circles[0] === null);
  const f = C.figure(tri(A, B, Cc));
  check("port draws it with diameter HMa", Math.abs(f.circles[0].r - d(f.H, f.M[0]) / 2) < 1e-9 && f.circles[0].r > 1);
  const J = jCompute(P(50, 200), P(450, 200), P(250, 200));
  check("applet has no orthocentre for a flat triangle", Number.isNaN(J.H.x));
  check("port says so", C.figure(tri(P(50, 200), P(450, 200), P(250, 200))).flat === true);
}

/* ------------------------------------ the page's proof in a right triangle */

{
  const s = tri(P(60, 60), P(380, 60), P(60, 300)); // right angle at A
  const f = C.figure(s);
  check("right triangle: H is the right-angle corner", d(f.H, s.A) < 1e-9);
  check("right triangle: Hb and Hc coincide, so three feet fix no circle", d(f.F[1], f.F[2]) < 1e-9);
  check("right triangle: triangles ABH and CAH collapse",
    C.smallestHeight(s.A, s.B, f.H) < 1e-9 && C.smallestHeight(s.C, s.A, f.H) < 1e-9);
  check("right triangle: the statement still holds", C.ninePoints(f).every((n) => Math.abs(d(n.p, f.N.c) - f.N.r) < 1e-9));
  equal("right triangle: five different points", C.places(C.ninePoints(f).map((n) => n.p), 1e-6), 5);
  check("right triangle wording", /angle at A is a right angle/.test(C.describe(s)) && /5 different points/.test(C.describe(s)));
  const iso = C.figure(tri(P(100, 100), P(400, 100), P(100, 400)));
  equal("isosceles right triangle: four different points", C.places(C.ninePoints(iso).map((n) => n.p), 1e-6), 4);
  const i2 = C.figure(tri(P(250, 50), P(100, 380), P(400, 380)));
  equal("isosceles triangle: eight different points", C.places(C.ninePoints(i2).map((n) => n.p), 1e-6), 8);
  const eqt = C.figure(tri(P(250, 40), P(100, 40 + 150 * Math.sqrt(3)), P(400, 40 + 150 * Math.sqrt(3))));
  equal("equilateral triangle: six different points", C.places(C.ninePoints(eqt).map((n) => n.p), 1e-6), 6);
  const gen = C.figure(C.start());
  equal("opening triangle: nine different points", C.places(C.ninePoints(gen).map((n) => n.p), C.NEAR), 9);
}

/* ------------------------------------------- 4. six concyclic points theorem */

{
  /* P anywhere, A', B', C' anywhere on lines AP, BP, CP; the circles PB'C'
     and so on cut the sides in six points on one circle. */
  const r = rng(6), s = sweep("six concyclic points theorem");
  const q = () => P(r() * 400, r() * 400);
  const chord = (c, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, fx = a.x - c.c.x, fy = a.y - c.c.y;
    const u = dx * dx + dy * dy, v = fx * dx + fy * dy, w = fx * fx + fy * fy - c.r * c.r;
    const disc = v * v - u * w;
    if (disc <= 0) return null;
    return [-1, 1].map((sg) => { const t = (-v + sg * Math.sqrt(disc)) / u; return P(a.x + t * dx, a.y + t * dy); });
  };
  for (let n = 0; n < 40000; n++) {
    const V = [q(), q(), q()], O = q();
    const W = V.map((v) => { const t = 0.2 + r() * 1.2; return P(O.x + t * (v.x - O.x), O.y + t * (v.y - O.y)); });
    if (C.smallestHeight(...V) < 40) continue;
    const T = [0, 1, 2].map((i) => [O, W[(i + 1) % 3], W[(i + 2) % 3]]);
    if (T.some((t) => C.smallestHeight(...t) < 10)) continue;
    const six = [0, 1, 2].map((i) => chord(C.circumcircle(...T[i]), V[(i + 1) % 3], V[(i + 2) % 3]));
    if (six.some((x) => !x)) continue;
    const pts = six.flat();
    if (C.smallestHeight(pts[0], pts[2], pts[4]) < 10) continue;
    const c = C.circumcircle(pts[0], pts[2], pts[4]);
    s.test(pts.every((p) => Math.abs(d(p, c.c) - c.r) < 1e-6 * Math.max(1, c.r)), { V, O, W });
  }
  s.end(500);
}

/* ------------------------------------------------- 5. input and wording */

{
  const s = C.start();
  const t = C.setVertex(s, "A", P(-50, 9999));
  equal("a corner is kept on the board", t.A, P(C.MARGIN, C.HEIGHT - C.MARGIN));
  equal("setVertex does not change its input", s.A, P(50, 405));
  check("bad moves are refused", C.setVertex(s, "D", P(1, 1)) === null && C.setVertex(s, "A", P(NaN, 1)) === null &&
    C.setVertex(s, "A", null) === null && C.option(s, "colour", true) === null);
  check("options toggle", C.option(s, "hint", true).hint === true && C.option(s, "names", 1).names === true && s.hint === false);
  const all = tri(P(100, 100), P(100, 100), P(100, 100));
  check("three coincident corners: flat, honest", C.figure(all).flat && /in a line/.test(C.describe(all)));
  const two = tri(P(100, 100), P(100, 100), P(300, 200));
  check("two coincident corners: flat", C.figure(two).flat);
  check("opening status", /all nine points/.test(C.describe(s)) && !/right angle|exactly|look like|off the board/.test(C.describe(s)));
  const nearRight = tri(P(60, 60), P(380, 60), P(61, 300));
  check("near miss is not called a right angle", !/is a right angle,/.test(C.describe(nearRight)));
  check("near miss: close points are called close, not equal", /look like one/.test(C.describe(nearRight)) && !/exactly on top/.test(C.describe(nearRight)), C.describe(nearRight));
  const obtuse = tri(P(40, 300), P(460, 300), P(250, 270));
  check("obtuse wording, with H off the board", /wider than a right angle/.test(C.describe(obtuse)) && /off the board/.test(C.describe(obtuse)));
}

done("six-to-9-point-circle");

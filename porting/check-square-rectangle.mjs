#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-rectangle/square-rectangle-core.js.
 *
 *   node porting/check-square-rectangle.mjs
 *
 * SquareRectangleCanvas.Compute and .Draw are transcribed a second time,
 * statement by statement from the bytecode (with GeoSDoub's Intersect,
 * NearestPoint and GetParallelTo), and compared with the core for every whole
 * side of the square and every whole position of U the board allows. For the
 * same sweep the pieces are proved to tile both the square and the rectangle
 * (inside, areas adding up, no two overlapping) and to match by translation.
 * Then each claim on the cut-the-knot page is tested.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("square-rectangle/square-rectangle-core.js", "SquareRectangleCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const same = (p, q, eps = 1e-6) => dist(p, q) <= eps;
const area = (poly) => {
  let s = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; s += p.x * q.y - q.x * p.y; });
  return s / 2;
};
const ccw = (poly) => (area(poly) < 0 ? poly.slice().reverse() : poly);
const side = (a, b, p) => ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / (dist(a, b) || 1);
const convex = (poly) => { const q = ccw(poly); return q.every((a, i) => q.every((p) => side(a, q[(i + 1) % q.length], p) > -1e-6)); };
const inside = (p, shape) => { const q = ccw(shape); return q.every((a, i) => side(a, q[(i + 1) % q.length], p) > -1e-6); };

/** Area shared by two convex polygons (Sutherland-Hodgman). */
function overlap(one, two) {
  let out = ccw(one);
  const clip = ccw(two);
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const next = [];
    out.forEach((p, j) => {
      const q = out[(j + 1) % out.length];
      const u = side(a, b, p), v = side(a, b, q);
      if (u >= 0) next.push(p);
      if ((u > 0 && v < 0) || (u < 0 && v > 0)) next.push(P(p.x + ((q.x - p.x) * u) / (u - v), p.y + ((q.y - p.y) * u) / (u - v)));
    });
    out = next;
  }
  return out.length > 2 ? Math.abs(area(out)) : 0;
}

/* ------------------------------------------------ the applet, second time */

const Applet = (() => {
  function intersect(a, b, c, d) {
    const d4 = a.y - b.y, d6 = b.x - a.x, d8 = a.x * b.y - a.y * b.x;
    const d10 = c.y - d.y, d12 = d.x - c.x, d14 = c.x * d.y - c.y * d.x;
    const n1 = d6 * d14 - d12 * d8, n2 = d8 * d10 - d14 * d4, den = d4 * d12 - d10 * d6;
    if (Math.abs(den) < 1) return P(NaN, NaN);
    return P(n1 / den, n2 / den);
  }
  function nearest(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return p;
    const k = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return P(a.x + dx * k, a.y + dy * k);
  }
  const parallelTo = (p, a, b) => P(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));

  function compute(A, B, U) {
    const C_ = P(B.x, B.y - (B.x - A.x));
    const D = P(A.x, C_.y);
    const r = { A, B, U, C: C_, D };
    const L1 = (B.x - A.x) * (B.x - A.x);
    const L3 = dist(U, D), L5 = L1 / L3, L7 = L5 / L3;
    const L9 = -(D.x - U.x) * L7, L11 = (D.y - U.y) * L7;
    const E = P(D.x + L11, D.y + L9), F = P(U.x + L11, U.y + L9);
    let L13 = intersect(A, D, E, F);
    const L14 = dist(D, L13);
    const AA = [];
    for (let i = 0; A.y - D.y - i * L14 > 1; i++) AA.push(P(A.x, D.y + i * L14));
    const BB = [];
    L13 = intersect(B, C_, E, F);
    for (let i = 0; i < AA.length; i++) {
      let p = P(C_.x, L13.y + (i - 1) * L14);
      if (p.y > B.y) p = intersect(A, B, p, parallelTo(p, E, F));
      BB.push(p);
    }
    const CC = [], C1 = [], C2 = [];
    for (let i = 1; i < AA.length - 1; i++) {
      const p = P(B.x + i * (B.x - A.x), A.y);
      if (Math.abs(p.x - U.x) > 1) {
        const q = P(p.x, p.y + 200);
        CC.push(p); C1.push(intersect(p, q, D, U)); C2.push(intersect(p, q, E, F));
      }
    }
    return Object.assign(r, {
      E, F, L14, AA, BB, CC, C1, C2,
      Sa: nearest(D, E, F), Sb: nearest(C_, D, U), Sc: intersect(A, B, E, F),
    });
  }

  /** Draw with Colorful ticked: the filled shapes in order, then the lines. */
  function draw(r) {
    const { A, B, U, C: C_, D, E, F, Sa, Sb, Sc, AA, BB, CC, C1, C2 } = r;
    const fills = [], lines = [];
    const fill = (pts, c) => fills.push({ pts, color: c % 9 });
    const at = (v, i) => { if (i < 0 || i >= v.length) throw new Error("elementAt " + i); return v[i]; };
    let c = 0;
    fill([D, Sa, at(AA, 1)], c);
    fill([C_, Sb, at(BB, 0)], c++);
    fill([D, C_, Sb], c);
    fill([U, F, Sc], c++);
    for (let i = 1; i < AA.length - 2; i++) {
      fill([at(AA, i), at(AA, i + 1), at(BB, i + 1), at(BB, i)], c);
      fill([i > 1 ? at(C1, i - 2) : at(BB, i - 1), i > 1 ? at(C2, i - 2) : at(BB, i), at(C2, i - 1), at(C1, i - 1)], c++);
    }
    let size = AA.length;
    if (size > 2) {
      let j = size - 1;
      fill([at(AA, j - 1), at(AA, j), at(BB, j), B, at(BB, j - 1)], c);
      j = CC.length - 1;
      fill([Sc, at(CC, j), at(C1, j), j > 0 ? at(C1, j - 1) : at(BB, j), j > 0 ? at(C2, j - 1) : at(BB, j + 1)], c++);
    } else if (size > 1) {
      const j = size - 1;
      fill([at(AA, j), A, at(BB, j)], c);
      fill([at(BB, j - 1), B, U], c++);
    }
    size = CC.length;
    if (size > 0) {
      const j = size - 1;
      fill([U, at(CC, j), at(C1, j)], c);
      fill([A, at(AA, size + 1), at(BB, size + 1)], c++);
    }
    lines.push([U, D], [D, E], [E, F], [F, U], [B, U], [D, Sa], [C_, Sb]);
    for (let i = 2; i < AA.length; i++) lines.push([AA[i], BB[i]]);
    for (let i = 0; i < CC.length; i++) lines.push([i === CC.length - 1 ? CC[i] : C2[i], C1[i]]);
    return { fills, lines };
  }
  return { compute, draw };
})();

/* ------------------------------------------------------------ 1. the rules */

const s0 = C.start();
equal("the applet's opening picture on a 600 wide canvas", [s0.a, s0.b, s0.u, s0.colorful], [600 / 5, 2 * 600 / 5, 4.5 * 600 / 5, false]);
equal("opening picture: four strips, six pieces", [C.figure(s0).strips, C.figure(s0).pieces.length], [4, 6]);
check("A, B and U only slide along the line", ["A", "B", "U"].every((k) => {
  const f = C.figure(C.move(s0, k, 150));
  return f.A.y === C.BASE && f.B.y === C.BASE && f.U.y === C.BASE;
}));
check("B cannot cross A", C.move(s0, "B", -500).b === s0.a + C.MIN_SIDE && C.move(s0, "A", 900).a === s0.b - C.MIN_SIDE);
check("the square's side stays within its limits", C.move(s0, "B", 900).b === s0.a + C.MAX_SIDE && C.move(s0, "A", -900).a === C.A_MIN);
check("U goes anywhere on the line", C.move(s0, "U", -5).u === C.U_MIN && C.move(s0, "U", 5000).u === C.X_MAX);
check("a bad move changes nothing", C.move(s0, "U", NaN) === s0 && C.move(s0, "Z", 3) === s0 && C.move(s0, "U", s0.u) === s0);
check("moving or ticking counts as explored; reset keeps it", C.move(s0, "U", 500).explored && C.setColorful(s0, true).explored && C.start({ explored: true }).explored && !s0.explored);
{
  const at = (u) => C.figure(Object.assign(C.start(), { u }));
  check("cut only when U is more than 3 past B (the applet's NoDraw)", !at(243).cut && at(244).cut && !at(240).cut && !at(120).cut && !at(10).cut);
  check("status is honest on both sides of the limit",
    /only just past B/.test(C.status(Object.assign(C.start(), { u: 243 }))) &&
    /not to the right of B/.test(C.status(Object.assign(C.start(), { u: 120 }))) &&
    /pieces/.test(C.status(Object.assign(C.start(), { u: 244 }))));
}
{
  let ok = true;
  for (let a = C.A_MIN; a <= C.X_MAX - C.MIN_SIDE; a += 5) {
    for (const s of [50, 51, 90, 179, 180]) {
      if (a + s > C.X_MAX) continue;
      for (const u of [C.U_MIN, a - 1, a, a + 1, a + s, a + s + 3, a + s + 4, C.X_MAX]) {
        if (u < C.U_MIN || u > C.X_MAX) continue;
        const f = C.figure({ a, b: a + s, u, colorful: true });
        const pts = [f.A, f.B, f.C, f.D, f.U, ...(f.cut ? [f.E, f.F, f.Sb, f.Sc] : []), ...f.pieces.flatMap((p) => p.square.concat(p.rect)), ...f.lines.flatMap((l) => [l.p, l.q])];
        const v = C.VIEW;
        ok = ok && pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= v.x + 20 && p.x <= v.x + v.width - 20 && p.y >= v.y + 20 && p.y <= v.y + v.height - 10);
      }
    }
  }
  check("every position stays on the board with no NaN, U at A and left of A included", ok);
}

/* ------------------------- 2. against the applet, and the tiling, all sizes */

{
  const bad = { points: 0, fills: 0, lines: 0, convex: 0, inside: 0, areas: 0, overlap: 0, shift: 0, count: 0, ratio: 0, diameter: 0 };
  let cases = 0, exact = 0, dropped = 0, droppedOk = true, whole = 0;
  const a = C.A_MIN;
  for (let s = C.MIN_SIDE; s <= C.MAX_SIDE; s++) {
    for (let u = a + s + C.SLACK + 1; u <= C.X_MAX; u++) {
      cases++;
      const st = { a, b: a + s, u, colorful: true };
      const f = C.figure(st);
      const r = Applet.compute(f.A, f.B, f.U);
      const w = u - a;
      if (w % s === 0) whole++;

      if (![[f.E, r.E], [f.F, r.F], [f.Sa, r.Sa], [f.Sb, r.Sb], [f.Sc, r.Sc], [f.C, r.C], [f.D, r.D]].every(([p, q]) => same(p, q))) bad.points++;

      if (r.AA.length === f.strips) {
        exact++;
        const d = Applet.draw(r);
        // The applet fills each color twice (once per shape); the core holds the pairs.
        const mine = f.pieces.filter((p) => p.color !== null);
        const covered = (poly, pts) => pts.every((q) => poly.some((p) => same(p, q))) && poly.every((p) => pts.some((q) => same(p, q)));
        let ok = d.fills.length === 2 * mine.length;
        ok = ok && mine.every((p) => {
          const pair = d.fills.filter((x) => x.color === p.color % 9);
          return pair.some((x) => covered(p.square, x.pts)) && pair.some((x) => covered(p.rect, x.pts));
        });
        if (!ok) bad.fills++;
        const has = (p, q) => f.lines.some((l) => (same(l.p, p) && same(l.q, q)) || (same(l.p, q) && same(l.q, p)));
        // D-Sa is the same segment as D-E, drawn twice by the applet.
        if (!(d.lines.every(([p, q]) => has(p, q)) && d.lines.length === f.lines.length + 1)) bad.lines++;
      } else {
        // The applet drops a last strip that would start within 1 unit of A.
        dropped++;
        droppedOk = droppedOk && r.AA.length === f.strips - 1 && s - (f.strips - 1) * f.t <= 1 + 1e-9;
      }

      const sq = [f.A, f.B, f.C, f.D], rc = [f.D, f.E, f.F, f.U];
      let sumS = 0, sumR = 0;
      for (const p of f.pieces) {
        if (!convex(p.square)) bad.convex++;
        if (!p.square.every((q) => inside(q, sq)) || !p.rect.every((q) => inside(q, rc))) bad.inside++;
        if (!p.square.every((q, i) => same(P(q.x + p.shift.x, q.y + p.shift.y), p.rect[i]))) bad.shift++;
        sumS += Math.abs(area(p.square)); sumR += Math.abs(area(p.rect));
        for (const x of p.square) for (const y of p.square) if (dist(x, y) > s * Math.SQRT2 + 1e-7) bad.diameter++;
      }
      if (Math.abs(sumS - s * s) > 1e-5 || Math.abs(sumR - s * s) > 1e-5 || Math.abs(Math.abs(area(rc)) - s * s) > 1e-6) bad.areas++;
      for (let i = 0; i < f.pieces.length; i++) {
        for (let j = i + 1; j < f.pieces.length; j++) {
          if (overlap(f.pieces[i].square, f.pieces[j].square) > 1e-5) bad.overlap++;
          if (overlap(f.pieces[i].rect, f.pieces[j].rect) > 1e-5) bad.overlap++;
        }
      }
      const colors = f.pieces.map((p) => p.color);
      if (f.pieces.length !== f.strips + 2 || f.strips !== Math.ceil(w / s - 1e-9) || colors.slice(1).some((c, i) => c !== i)) bad.count++;
      if (Math.abs(f.length / f.width - f.ratio) > 1e-9 || !(f.ratio > 2) || Math.abs(f.pieces.length - (Math.ceil(Math.sqrt(f.ratio - 1) - 1e-9) + 2)) > 0) bad.ratio++;
    }
  }
  check(`corners E, F and feet match the applet (${cases} sizes)`, bad.points === 0, bad.points);
  check(`coloured pieces match the applet's fills (${exact} sizes)`, bad.fills === 0 && exact > 0.9 * cases, `${bad.fills} of ${exact}`);
  check("lines match the applet's", bad.lines === 0, bad.lines);
  check(`where they differ (${dropped} sizes) it is the applet's 1-unit tolerance`, droppedOk && dropped > 0);
  check("every piece is convex", bad.convex === 0, bad.convex);
  check("every piece lies inside the square and inside the rectangle", bad.inside === 0, bad.inside);
  check("each rectangle piece is the square piece slid, never turned", bad.shift === 0, bad.shift);
  check("areas add to the square's in both shapes", bad.areas === 0, bad.areas);
  check("no two pieces overlap in either shape", bad.overlap === 0, bad.overlap);
  check("pieces = strips + 2, colors 0.. in the applet's order", bad.count === 0, bad.count);
  check("length:width = 1 + (AU/AB)^2 > 2 and pieces = ceil(sqrt(ratio-1)) + 2", bad.ratio === 0, bad.ratio);
  check("no piece is wider than the square's diagonal", bad.diameter === 0, bad.diameter);
  check(`whole-number AU/AB was among the cases (${whole})`, whole > 100);
}

/* --------------------------------------------------- 3. degenerate shapes */

{
  const f = C.figure({ a: 100, b: 200, u: 300 });
  equal("AU = 2 AB: four pieces, rectangle 5:1", [f.strips, f.pieces.length, f.ratio, f.tiny], [2, 4, 5, 0]);
  const g = C.figure({ a: 100, b: 200, u: 400 });
  check("AU = 3 AB: no corner is doubled", g.pieces.length === 5 && g.pieces.every((p) => p.square.every((q, i) => !same(q, p.square[(i + 1) % p.square.length]))));
  const h = C.figure({ a: 100, b: 200, u: 401 });
  check("just past a whole number leaves a sliver, and the status says so",
    h.pieces.length === 6 && h.tiny === 1 && /too small to see/.test(C.status({ a: 100, b: 200, u: 401, colorful: false })));
  const most = C.figure({ a: C.A_MIN, b: C.A_MIN + C.MIN_SIDE, u: C.X_MAX });
  equal("largest board setting", [most.strips, most.pieces.length, most.tiny], [10, 12, 1]);
  check("colours repeat is said only when they do",
    /repeat/.test(C.status({ a: 95, b: 145, u: 590, colorful: true })) && !/repeat/.test(C.status(Object.assign(C.start(), { colorful: true }))));
  const A = P(240, 220), B = P(120, 220), U = P(540, 220);
  let threw = false;
  try { Applet.draw(Applet.compute(A, B, U)); } catch (e) { threw = true; }
  check("the applet's own Colorful drawing fails when B is left of A", threw);
}

/* ------------------------------------------------- 4. the page's claims */

{
  // "Only for a rectangle at least twice as long as wide": the limit of the
  // construction is AU = AB, where length:width is exactly 2.
  const ratio = (s, w) => { const d = Math.hypot(s, w); return d / (s * s / d); };
  check("ratio 2 exactly at AU = AB, above 2 beyond, below 2 short of it", Math.abs(ratio(100, 100) - 2) < 1e-12 && ratio(100, 101) > 2 && ratio(100, 99) < 2);
  check("the applet starts cutting a little above 2", C.figure({ a: 100, b: 280, u: 284 }).ratio > 2.04 && !C.figure({ a: 100, b: 280, u: 283 }).cut);

  // "Rectangles nearer a square can be cut into strips": halve once.
  let ok = true;
  for (let r = 1; r < 2; r += 0.001) {
    const L = Math.sqrt(r), W = 1 / Math.sqrt(r);
    const long = 2 * L, thin = W / 2, q = long / thin;
    ok = ok && Math.abs(long * thin - 1) < 1e-12 && q >= 4 - 1e-9 && q < 8 && Math.sqrt(q - 1) > 1;
  }
  check("one cut along a near-square rectangle gives one at least 4 times as long as wide", ok);

  // "Every triangle is equidecomposable with a rectangle": midline, then the
  // top split by the height, each half turned 180 degrees.
  const rnd = rng(7);
  let good = true;
  for (let n = 0; n < 3000; n++) {
    const base = 100, x = rnd() * base, h = 1 + rnd() * 80;
    const R = P(x, h), A = P(0, 0), B = P(base, 0);
    const M = P(x / 2, h / 2), N = P((x + base) / 2, h / 2), H = P(x, h / 2);
    const turn = (poly, c) => poly.map((p) => P(2 * c.x - p.x, 2 * c.y - p.y));
    const parts = [[A, B, N, M], turn([R, M, H], M), turn([R, H, N], N)].filter((p) => Math.abs(area(p)) > 1e-9);
    const box = [P(0, 0), P(base, 0), P(base, h / 2), P(0, h / 2)];
    good = good && parts.every((p) => p.every((q) => inside(q, box)));
    good = good && Math.abs(parts.reduce((t, p) => t + Math.abs(area(p)), 0) - base * h / 2) < 1e-7;
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) good = good && overlap(parts[i], parts[j]) < 1e-6;
  }
  check("a triangle on its longest side becomes a rectangle in three pieces", good);

  // "A rectangle with the area of the square": the construction for a target shape.
  let fits = true;
  for (let r = 2.1; r < 200; r *= 1.07) {
    const s = 100, w = s * Math.sqrt(r - 1);
    const f = C.figure({ a: 0, b: s, u: w });
    fits = fits && Math.abs(f.ratio - r) < 1e-9 && Math.abs(f.length * f.width - s * s) < 1e-7;
  }
  check("every shape above 2:1 comes from some position of U", fits);
}

done("square-rectangle");

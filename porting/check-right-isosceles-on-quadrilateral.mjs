#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-isosceles-on-quadrilateral/right-isosceles-on-quadrilateral-core.js.
 *
 *   node porting/check-right-isosceles-on-quadrilateral.mjs
 *
 * 1. The core is compared with a second transcription of the applet's bytecode
 *    (GetPerp, GetVertex, Compute, ShowNames, PointIsEligible, RightAngle.Mark)
 *    over lattices of positions and thousands of random ones.
 * 2. Every claim on the page is tested with exact integer arithmetic over all
 *    quadrilaterals of a 5 x 5 lattice (repeated corners included), and the
 *    printed formula (6), whose sign is wrong, is shown to fail.
 * 3. The port's moves, edges and messages.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("right-isosceles-on-quadrilateral/right-isosceles-on-quadrilateral-core.js",
  "RightIsoscelesOnQuadrilateralCore");

const close = (p, q, tol = 1e-9) => Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;

/* --------------------------------- 1. a second transcription of the bytecode */

const J = {
  // new DoubPoint(L1.x + (L2.y - L1.y) * L3, L1.y - (L2.x - L1.x) * L3)
  getPerp: (l1, l2, l3) => [l1[0] + (l2[1] - l1[1]) * l3, l1[1] - (l2[0] - l1[0]) * l3],
  getVertex(l1, l2, l3) {
    const l4 = [(l1[0] + l2[0]) / 2.0, (l1[1] + l2[1]) / 2.0];
    return J.getPerp(l4, l1, l3);
  },
  dist: (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2),
  compute(A, B, C_, D, allInside) {
    const P = J.getVertex(A, B, -1);
    const Q = J.getVertex(B, C_, allInside ? -1 : 1);
    const R = J.getVertex(C_, D, -1);
    const S = J.getVertex(D, A, allInside ? -1 : 1);
    // iflt 130; ifne(AllInside) 134; ifge 134; 130: true
    let finished;
    if (J.dist(P, R) < 1) finished = true;
    else if (allInside) finished = false;
    else finished = !(J.dist(Q, S) >= 1);
    return { A, B, C: C_, D, P, Q, R, S, finished };
  },
  showNames(m) {
    const out = [["A", m.A], ["B", m.B], ["C", m.C], ["D", m.D]];
    if (m.finished) {
      if (J.dist(m.P, m.R) < 1) out.push(["P, R", m.P]);
      else out.push(["P", m.P], ["R", m.R]);
      if (J.dist(m.Q, m.S) < 1) out.push(["Q, S", m.Q]);
      else out.push(["Q", m.Q], ["S", m.S]);
    } else out.push(["P", m.P], ["Q", m.Q], ["R", m.R], ["S", m.S]);
    return out;
  },
  eligible: (x, y) => !(x <= 0 + 2 || y <= 0 || x >= 400 || y >= 350 - 2),
  mark(v, a, b) {
    const d5 = J.dist(v, b), d7 = J.dist(v, a);
    if (d5 < 2.0 || d7 < 2.0) return null;
    const d9 = 10 / d7, d11 = 10 / d5;
    const e = [d11 * (b[0] - v[0]), d11 * (b[1] - v[1])];
    const f = [d9 * (a[0] - v[0]), d9 * (a[1] - v[1])];
    return [[v[0] + e[0], v[1] + e[1]], [v[0] + e[0] + f[0], v[1] + e[1] + f[1]], [v[0] + f[0], v[1] + f[1]]];
  },
};

const pt = (a) => ({ x: a[0], y: a[1] });

function agrees(A, B, Cc, D, same) {
  const s = { A: pt(A), B: pt(B), C: pt(Cc), D: pt(D), same, names: true, hint: false };
  const g = C.compute(s), r = J.compute(A, B, Cc, D, same);
  if (!["P", "Q", "R", "S"].every((n) => close(g[n], pt(r[n])))) return false;
  if (g.finished !== r.finished) return false;
  const core = C.labels(s).map((l) => `${l.text}@${l.at.x.toFixed(6)},${l.at.y.toFixed(6)}`).sort();
  const ref = J.showNames(r).map(([t, p]) => `${t}@${p[0].toFixed(6)},${p[1].toFixed(6)}`).sort();
  return core.join("|") === ref.join("|");
}

/* All ordered quadrilaterals on an n x n lattice with the given spacing. */
function lattice(n) {
  const pts = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pts.push([x, y]);
  return pts;
}
const L4 = lattice(4);

{
  let n = 0, bad = 0;
  for (const spacing of [40, 0.6]) {
    const at = (p) => [100 + p[0] * spacing, 100 + p[1] * spacing];
    for (const a of L4) for (const b of L4) for (const c of L4) for (const d of L4) {
      for (const same of [true, false]) {
        n++;
        if (!agrees(at(a), at(b), at(c), at(d), same)) bad++;
      }
    }
  }
  check(`apexes, Finished and names agree with the bytecode on ${n} lattice positions`, bad === 0, `${bad} differ`);

  const next = rng(451993);
  const rp = () => [3 + next() * 396, 1 + next() * 346];
  let rbad = 0;
  for (let i = 0; i < 20000; i++) if (!agrees(rp(), rp(), rp(), rp(), i % 2 === 0)) rbad++;
  check("and on 20,000 random positions", rbad === 0, `${rbad} differ`);

  // Near the threshold: move D around the position where P meets R.
  const o = C.initialCorners();
  let near = 0, nbad = 0, hits = 0, misses = 0;
  for (const sign of [1, -1]) {
    const base = { x: 200 + 0, y: 150 };
    const a = [base.x + 40, base.y], c = [base.x - 40, base.y], b = [base.x, base.y - 40];
    const d0 = [b[0] + sign * (c[1] - a[1]), b[1] - sign * (c[0] - a[0])];
    for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) {
      const d = [d0[0] + i / 10, d0[1] + j / 10];
      for (const same of [true, false]) {
        near++;
        if (!agrees(a, b, c, d, same)) nbad++;
        J.compute(a, b, c, d, same).finished ? hits++ : misses++;
      }
    }
  }
  check(`and on ${near} positions around the coincidence threshold, on both sides of it`,
    nbad === 0 && hits > 100 && misses > 100, `${nbad} differ, ${hits}/${misses}`);
  check("the opening corners lie on a circle of radius 116 about (200, 195)",
    C.CORNERS.every((n2) => Math.abs(C.dist(o[n2], { x: 200, y: 195 }) - 116) < 1e-9));
  check("they stand at init()'s angles", C.CORNERS.every((n2) => {
    const t = { A: 0.1, D: 1.727875959474386, C: 4.1887902047863905, B: 5.235987755982989 }[n2];
    return close(o[n2], { x: 200 + 116 * Math.cos(t), y: 195 + 116 * Math.sin(t) });
  }));

  let ebad = 0, count = 0;
  for (let x = -10; x <= 410; x++) for (let y = -10; y <= 360; y++) {
    count++;
    if (C.eligible({ x, y }) !== J.eligible(x, y)) ebad++;
  }
  check(`PointIsEligible agrees at all ${count} whole-number points`, ebad === 0, `${ebad} differ`);

  let mbad = 0, drawn = 0, skipped = 0;
  const L5 = lattice(4).map((p) => [p[0] * 1.5, p[1] * 1.5]);
  for (const v of L5) for (const a of L5) for (const b of L5) {
    const got = C.rightAngleMark(pt(v), pt(a), pt(b)), want = J.mark(v, a, b);
    if (!want) { skipped++; if (got) mbad++; continue; }
    drawn++;
    // Same three points; the walk along the corner may start at either arm.
    if (!got || !close(got[1], pt(want[1])) ||
      !((close(got[0], pt(want[0])) && close(got[2], pt(want[2]))) ||
        (close(got[0], pt(want[2])) && close(got[2], pt(want[0]))))) mbad++;
  }
  check("RightAngle.Mark agrees, including its refusal of arms shorter than 2",
    mbad === 0 && drawn > 0 && skipped > 0, `${mbad} differ`);
}

/* ------------------------------- 2. the page's claims, in exact arithmetic */

/* Complex integers [re, im], y upwards as on the page. mu = (1 + i) / 2;
 * twice the apex (1 - mu) u + mu v is (u + v) + i (v - u). */
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const I = (a) => [-a[1], a[0]];
const neg = (a) => [-a[0], -a[1]];
const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
const zero = (a) => a[0] === 0 && a[1] === 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const norm = (a) => dot(a, a);
const apex2 = (u, v) => add(add(u, v), I(sub(v, u)));
const collinear = (p, q, r) => cross(sub(q, p), sub(r, p)) === 0;

{
  const N = lattice(5);
  let total = 0, sameIdentity = 0, equalPerp = 0, outward = 0, printed = 0, printedTrue = 0;
  let meetIff = 0, meetCond = 0, met = 0, perpButNot4 = 0;
  let parallelogram = 0, mixedPR = 0, mixedQS = 0, collinearClaim = 0, collinearHyp = 0;
  let allLine = 0, metMixed = 0, observation = 0, observed = 0;
  for (const a of N) for (const b of N) for (const c of N) for (const d of N) {
    total++;
    const u = sub(c, a), v = sub(d, b);
    const four = eq(I(u), v);                       // (4)  i.ac = bd
    // all on one hand, formula (2)
    const p = apex2(a, b), q = apex2(b, c), r = apex2(c, d), s = apex2(d, a);
    const pr = sub(r, p), qs = sub(s, q);
    if (eq(I(pr), neg(qs))) sameIdentity++;
    if (dot(pr, qs) === 0 && norm(pr) === norm(qs)) equalPerp++;
    if (eq(I(pr), qs)) printed++;                   // (6) as printed
    if (eq(I(pr), qs) === zero(qs)) printedTrue++;
    if (zero(pr) === zero(qs)) meetIff++;
    if (zero(pr) === four) meetCond++;
    if (zero(pr)) met++;
    if (!four && !zero(pr) && dot(pr, qs) === 0) perpButNot4++;
    // all on the other hand: the other squares of claim 1
    const po = apex2(b, a), qo = apex2(c, b), ro = apex2(d, c), so = apex2(a, d);
    const pro = sub(ro, po), qso = sub(so, qo);
    if (dot(pro, qso) === 0 && norm(pro) === norm(qso)) outward++;
    // formula (2'): Q and S on the other hand
    const q2 = apex2(c, b), s2 = apex2(a, d);
    if (eq(add(p, r), add(q2, s2))) parallelogram++;
    const prMeet = eq(p, r), qsMeet = eq(q2, s2);
    if (prMeet === four) mixedPR++;
    if (qsMeet === eq(neg(I(u)), v)) mixedQS++;
    if (collinear(p, q2, s2)) {
      collinearHyp++;
      if (collinear(r, q2, s2)) collinearClaim++;
    }
    if (prMeet) {
      metMixed++;
      if (collinear(p, q2, s2) && collinear(r, q2, s2) && eq(add(p, r), add(q2, s2))) allLine++;
      if (!zero(u) && cross(u, v) !== 0) {
        // X = a + t u with t = cross(b - a, v) / cross(u, v); scale by 2 cross(u, v).
        const den = cross(u, v), t = cross(sub(b, a), v);
        const X = [2 * (a[0] * den + u[0] * t), 2 * (a[1] * den + u[1] * t)];
        const Qs = [q2[0] * den, q2[1] * den], Ss = [s2[0] * den, s2[1] * den];
        const Ps = [p[0] * den, p[1] * den];
        observed++;
        const lineOK = zero(sub(Ss, Qs)) ? collinear(Qs, Ps, X) : collinear(Qs, Ss, X);
        // the line makes 45 degrees with AC
        const w = sub(X, Ps), along = zero(w) ? sub(Qs, Ps) : w;
        if (lineOK && Math.abs(dot(along, u)) === Math.abs(cross(along, u))) observation++;
      }
    }
  }
  check(`claim 1: PR and QS are equal and perpendicular for all ${total} quadrilaterals, squares on one hand`,
    equalPerp === total);
  check("claim 1: the same with all squares on the other hand", outward === total);
  check("i.PR = -QS identically, with no condition on the quadrilateral", sameIdentity === total);
  check("formula (6) as printed (i.PR = QS) is false in general", printed < total && printed > 0,
    `${printed} of ${total}`);
  check("and holds exactly when QS has no length", printedTrue === total);
  check("so PR is often perpendicular to QS although i.AC is not BD", perpButNot4 > 0);
  check(`claim 3: P = R exactly when Q = S (${met} meetings)`, meetIff === total && met > 0);
  check("P = R exactly when i.AC = BD, condition (4)", meetCond === total);
  check("mixed hands: PR and QS share their midpoint", parallelogram === total);
  check("mixed hands: P = R exactly when i.AC = BD", mixedPR === total);
  check("mixed hands: Q = S exactly when -i.AC = BD", mixedQS === total);
  check(`claim 4: P, Q, S collinear forces R, Q, S collinear (${collinearHyp} cases)`,
    collinearClaim === collinearHyp && collinearHyp > 0);
  check(`claim 4: when P = R, all four are on one line with P midway (${metMixed} cases)`,
    allLine === metMixed && metMixed > 0);
  check(`the page's observation: the crossing of AC and BD is on that line, at 45 degrees (${observed} cases)`,
    observation === observed && observed > 0, `${observation} of ${observed}`);
}

{
  // Claim 2 is claim 1 for apexes on the inner side. "Internal" names the hand,
  // not a place: in a thin rectangle the apex on a long side lands outside.
  const s = { A: { x: 100, y: 120 }, B: { x: 300, y: 120 }, C: { x: 300, y: 100 },
    D: { x: 100, y: 100 }, same: true };
  const g = C.compute(s);
  check("an 'internal' apex can fall outside a thin quadrilateral", g.P.y < 100 && g.P.x === 200);
  // Traced the other way round, the same box puts every apex on the outside.
  const o = C.compute({ A: s.D, B: s.C, C: s.B, D: s.A, same: true });
  check("tracing the corners the other way turns all four apexes outwards", o.P.y < 100 - 50 && o.R.y > 120 + 50);
}

/* -------------------------------------------------------- 3. the port itself */

{
  const s = C.start();
  check("opens with same orientation on, names on, hint off", s.same && s.names && !s.hint);
  check("the opening picture is not finished", !C.compute(s).finished);

  // The arrow keys (one unit each) can reach a meeting: D goes 36 left, 42 up.
  let t = s;
  for (let i = 0; i < 36; i++) t = C.move(t, { type: "corner", name: "D", x: t.D.x - 1, y: t.D.y });
  for (let i = 0; i < 42; i++) t = C.move(t, { type: "corner", name: "D", x: t.D.x, y: t.D.y - 1 });
  const g = C.compute(t);
  check("36 steps left and 42 up with D make P meet R and Q meet S", g.finished && g.meetPR && g.meetQS);
  check("finished shows the crossing of AC and BD", !!g.X &&
    Math.abs((t.C.x - t.A.x) * (g.X.y - t.A.y) - (t.C.y - t.A.y) * (g.X.x - t.A.x)) < 1e-6);
  const m = C.move(t, { type: "option", name: "same", value: false });
  const gm = C.compute(m);
  check("unticking keeps P = R and separates Q from S", gm.finished && gm.meetPR && !gm.meetQS);
  check("the names then read 'P, R', Q and S",
    ["P, R", "Q", "S"].every((x) => C.labels(m).some((l) => l.text === x)) && C.labels(m).length === 7);
  check("both merged names when both pairs meet",
    C.labels(t).map((l) => l.text).join(" ") === "A B C D P, R Q, S");
  check("an unfinished picture shows no diagonals", C.compute(s).X === null);
  check("degenerate diagonals finish without a crossing", C.compute({ A: { x: 50, y: 50 },
    B: { x: 90, y: 90 }, C: { x: 50, y: 50 }, D: { x: 90, y: 90 }, same: true }).X === null);

  check("a corner cannot leave the canvas", C.move(s, { type: "corner", name: "A", x: 2, y: 100 }) === null &&
    C.move(s, { type: "corner", name: "A", x: 100, y: 348 }) === null &&
    C.move(s, { type: "corner", name: "A", x: NaN, y: 100 }) === null);
  check("clamping gives an eligible corner", [[-9, -9], [999, 999], [0, 400]].every(([x, y]) =>
    C.eligible(C.clampPoint({ x, y }))));
  check("unknown moves are refused", C.move(s, { type: "fly" }) === null &&
    C.move(s, { type: "corner", name: "E", x: 10, y: 10 }) === null &&
    C.move(s, { type: "option", name: "same", value: "no" }) === null &&
    C.move(s, { type: "option", name: "zoom", value: true }) === null);
  equal("a move leaves its input alone", s, C.start());
  const r = C.move(m, { type: "reset" });
  check("Reset restores the corners and keeps the checkboxes", close(r.D, s.D) && r.same === false);
  check("messages follow the state", /equally long/.test(C.describe(s)) &&
    /same middle/.test(C.describe(C.move(s, { type: "option", name: "same", value: false }))) &&
    /P and R meet, and so do Q and S/.test(C.describe(t)) && /halfway between Q and S/.test(C.describe(m)));
  const swapped = { A: t.A, B: t.D, C: t.C, D: t.B, same: false };
  const sw = C.compute(swapped);
  check("exchanging B and D turns it into a Q = S meeting with P and R apart",
    sw.finished && sw.meetQS && !sw.meetPR && /Q and S meet, halfway between P and R/.test(C.describe(swapped)));
}

done("right-isosceles-on-quadrilateral");

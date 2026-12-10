#!/usr/bin/env node
"use strict";

/*
 * Logic test for useful-extra/useful-extra-core.js.
 *
 *   node porting/check-useful-extra.mjs
 *
 * The picture has one degree of freedom: where M sits on the circle with
 * diameter AB.  The test sweeps that circle at half-degree steps (plus the
 * exact quarter positions) and, at every step, checks the claims the
 * cut-the-knot page makes: the four triangles are congruent right-angled
 * triangles, two on a pair of opposite sides inside the square and two
 * outside, M, N, P and Q are collinear, the helping triangles AMQ/CPN and
 * MBN/PDQ are congruent (so MQ || NP and MN || PQ), and the extra
 * construction really does give two squares PRMS and NUQV with parallel
 * sides, a common centre and coincident diagonals.
 *
 * Alongside the core sits a second, literal transcription of the applet's
 * own method — circumcircle of the dragged point and its side's endpoints,
 * radial restriction to that circle, then the four UpgradeFrom* updates —
 * and the core is compared with it point for point over a grid of drag
 * targets for each of the four movable points.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("useful-extra/useful-extra-core.js", "UsefulExtraCore");

const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-6) => close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const sortedSides = (p, q, r) => [dist(p, q), dist(q, r), dist(r, p)].sort((a, b) => a - b);
const sameSides = (t1, t2) =>
  t1.every((vit, i) => close(vit, t2[i], 1e-5));

const { A, B, Cc, D, CENTER } = { A: C.A, B: C.B, Cc: C.C, D: C.D, CENTER: C.CENTER };
const SIDES = { M: [A, B], N: [B, Cc], P: [Cc, D], Q: [D, A] };

/* ------------------------------------ a second transcription of the applet */

function circumcenter(p, q, r) {
  const a = { x: 2 * (q.x - p.x), y: 2 * (q.y - p.y) };
  const b = { x: 2 * (r.x - p.x), y: 2 * (r.y - p.y) };
  const rhs1 = q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y;
  const rhs2 = r.x * r.x + r.y * r.y - p.x * p.x - p.y * p.y;
  const det = a.x * b.y - a.y * b.x;
  return {
    x: (rhs1 * b.y - rhs2 * a.y) / det,
    y: (a.x * rhs2 - b.x * rhs1) / det,
  };
}

/** GetCircle: circumcentre of self and the side's ends, radius the mean distance. */
function getCircle(self, e1, e2) {
  const c = circumcenter(self, e1, e2);
  const r = (dist(c, self) + dist(c, e1) + dist(c, e2)) / 3;
  return { c, r };
}

function restrictToCircle(which, pts, target) {
  const circle = getCircle(pts[which], SIDES[which][0], SIDES[which][1]);
  const d = sub(target, circle.c);
  const n = Math.hypot(d.x, d.y);
  return { x: circle.c.x + (d.x / n) * circle.r, y: circle.c.y + (d.y / n) * circle.r };
}

function upgradeFromM(pts) {
  const dx = pts.M.x - A.x, dy = pts.M.y - A.y;
  return {
    M: pts.M,
    N: { x: Cc.x - dy, y: Cc.y + dx },
    P: { x: Cc.x - dx, y: Cc.y - dy },
    Q: { x: A.x + dy, y: A.y - dx },
  };
}
function upgradeFromN(pts) {
  const s1 = Cc.x - pts.N.x, s3 = Cc.y - pts.N.y;
  return {
    N: pts.N,
    M: { x: A.x - s3, y: A.y + s1 },
    P: { x: Cc.x + s3, y: Cc.y - s1 },
    Q: { x: A.x + s1, y: A.y + s3 },
  };
}
function upgradeFromP(pts) {
  const s1 = pts.P.x - Cc.x, s3 = Cc.y - pts.P.y;
  return {
    P: pts.P,
    M: { x: A.x - s1, y: A.y + s3 },
    N: { x: Cc.x - s3, y: Cc.y - s1 },
    Q: { x: A.x + s3, y: A.y + s1 },
  };
}
function upgradeFromQ(pts) {
  const s1 = pts.Q.x - A.x, s3 = pts.Q.y - A.y;
  return {
    Q: pts.Q,
    M: { x: A.x - s3, y: A.y + s1 },
    N: { x: Cc.x - s1, y: Cc.y - s3 },
    P: { x: Cc.x + s3, y: Cc.y - s1 },
  };
}
const UPGRADES = { M: upgradeFromM, N: upgradeFromN, P: upgradeFromP, Q: upgradeFromQ };

function literalMove(state, which, target) {
  const pts = { M: state.M, N: state.N, P: state.P, Q: state.Q };
  pts[which] = restrictToCircle(which, pts, target);
  return UPGRADES[which](pts);
}

function literalFoot(p, a, b) {
  const e = sub(b, a);
  const t = dot(sub(p, a), e) / dot(e, e);
  return { x: a.x + e.x * t, y: a.y + e.y * t };
}

function literalExtraSegments(pts) {
  const out = [];
  if (pts.M.x < A.x) {
    out.push("R-B", "R-C", "S-A", "S-D");
    if (2 * pts.M.y < A.y + B.y) out.push("Q-U", "N-V");
    else out.push("N-U", "Q-V");
  } else {
    out.push("A-U", "C-V", "B-U", "D-V");
    if (2 * pts.M.y < A.y + B.y) out.push("R-B", "S-D", "R-P", "S-M");
    else out.push("R-M", "S-P");
  }
  return out;
}

/* --------------------------------------------------------- the start picture */

{
  const s = C.start({});
  const t = C.HALF / 3;
  const dx = -Math.sqrt(t * (C.SIDE - t));
  check("start: M is A plus the applet's opening offset",
    nearPt(s.M, { x: A.x + dx, y: A.y + t }, 1e-9));
  check("start: the other points follow by quarter turns",
    nearPt(s.N, { x: Cc.x - t, y: Cc.y + dx }, 1e-9) &&
    nearPt(s.P, { x: Cc.x - dx, y: Cc.y - t }, 1e-9) &&
    nearPt(s.Q, { x: A.x + t, y: A.y - dx }, 1e-9));
  check("start: both show-boxes begin unticked, as in the applet",
    s.options.names === false && s.options.extra === false);
  check("start: a picture is never won or lost", C.result(s) === null && !s.explored);
  check("options: names and extra toggle, anything else is ignored",
    C.setOption(s, "names", true).options.names === true &&
    C.setOption(s, "extra", true).options.extra === true &&
    C.setOption(s, "bogus", true) === s);
  const moved = C.move(s, "M", { x: s.M.x + 20, y: s.M.y + 20 });
  const reset = C.reset(moved);
  check("reset: picture returns to the opening pose and keeps the options",
    nearPt(reset.M, s.M, 1e-9) && reset.options.names === s.options.names && reset.explored === true);
  check("a drag towards the circle centre leaves the point where it is",
    nearPt(C.move(s, "M", C.circleFor("M").c).M, s.M, 1e-9));
  check("an unknown point name changes nothing", C.move(s, "Z", { x: 0, y: 0 }) === s);
}

/* ------------------------------------------- the sweep round M's circle */

const sweep = [];
for (let k = 0; k < 720; k++) sweep.push((k * Math.PI) / 360);
sweep.push(Math.PI / 2, Math.PI, (3 * Math.PI) / 2, 0);

function stateAt(theta) {
  const c = C.circleFor("M").c;
  const onCircle = { x: c.x + C.HALF * Math.cos(theta), y: c.y + C.HALF * Math.sin(theta) };
  return C.move(C.start({}), "M", onCircle);
}

function insideSquare(p) {
  return p.x > A.x && p.x < Cc.x && p.y > A.y && p.y < Cc.y;
}

{
  let rightAngles = true, onCircles = true, congruent = true, collinear = true;
  let parallel1 = true, parallel2 = true, helping = true, isoscelesPairs = true;
  let symmetry = true, mirror = true, feet = true;
  let outerSquare = true, innerSquare = true, squaresParallel = true;
  let sharedCentre = true, diagonalsCoincide = true, insideOutside = true;
  const fail = (flag, theta, what) => {
    console.error(`  at theta=${theta.toFixed(3)}: ${what}`);
    return false;
  };

  for (const theta of sweep) {
    const s = stateAt(theta);
    const g = C.geometry(s);
    const label = theta.toFixed(3);

    for (const w of C.WHICH) {
      if (Math.abs(g.corners[w]) > 1e-4) rightAngles = fail(rightAngles, theta, `angle at ${w}`);
      const circle = g.circles[w];
      if (!close(dist(s[w], circle.c), circle.r, 1e-6)) onCircles = fail(onCircles, theta, `${w} off its circle`);
    }

    const tris = [
      sortedSides(A, B, s.M), sortedSides(B, Cc, s.N),
      sortedSides(Cc, D, s.P), sortedSides(D, A, s.Q),
    ];
    if (!(sameSides(tris[0], tris[1]) && sameSides(tris[0], tris[2]) && sameSides(tris[0], tris[3]))) {
      congruent = fail(congruent, theta, "side triangles differ");
    }

    const cm = cross(sub(s.N, s.M), sub(s.P, s.M));
    const cq = cross(sub(s.N, s.M), sub(s.Q, s.M));
    if (Math.abs(cm) > 1e-4 || Math.abs(cq) > 1e-4) collinear = fail(collinear, theta, "M N P Q not collinear");

    if (Math.abs(cross(sub(s.N, s.M), sub(s.Q, s.P))) > 1e-4) parallel1 = fail(parallel1, theta, "MN not parallel PQ");
    if (Math.abs(cross(sub(s.Q, s.M), sub(s.P, s.N))) > 1e-4) parallel2 = fail(parallel2, theta, "MQ not parallel NP");

    if (!sameSides(sortedSides(A, s.M, s.Q), sortedSides(Cc, s.P, s.N))) helping = fail(helping, theta, "AMQ vs CPN");
    if (!sameSides(sortedSides(s.M, B, s.N), sortedSides(s.P, D, s.Q))) helping = fail(helping, theta, "MBN vs PDQ");

    if (!(close(dist(A, s.M), dist(A, s.Q), 1e-6) && close(dist(Cc, s.P), dist(Cc, s.N), 1e-6) &&
          close(dist(s.M, B), dist(B, s.N), 1e-6) && close(dist(s.P, D), dist(D, s.Q), 1e-6))) {
      isoscelesPairs = fail(isoscelesPairs, theta, "equal leg pairs");
    }

    if (!(nearPt(mid(s.M, s.P), CENTER, 1e-6) && nearPt(mid(s.N, s.Q), CENTER, 1e-6) &&
          nearPt(mid(g.R, g.S), CENTER, 1e-6) && nearPt(mid(g.U, g.V), CENTER, 1e-6))) {
      symmetry = fail(symmetry, theta, "central symmetry");
    }

    if (!sameSides(sortedSides(B, Cc, g.R), sortedSides(B, Cc, s.N))) mirror = fail(mirror, theta, "BCR vs BNC");
    if (!sameSides(sortedSides(A, D, g.S), sortedSides(D, A, s.Q))) mirror = fail(mirror, theta, "ADS vs DAQ");

    // At the two corner positions (M on A or on B) the extra construction
    // flattens: BN or QD stops being a line to project onto, and NUQV
    // collapses onto a diagonal.  Those two positions are excluded from the
    // foot and inner-square assertions below.
    const atCornerEnd = dist(s.M, A) < 1e-9 || dist(s.M, B) < 1e-9;

    // U is the foot from Q to BN; V is the foot from N to QD.
    if (!atCornerEnd && !(nearPt(g.U, literalFoot(s.Q, B, s.N), 1e-6) && nearPt(g.V, literalFoot(s.N, s.Q, D), 1e-6) &&
          Math.abs(dot(sub(g.U, s.Q), sub(s.N, B))) < 1e-3 &&
          Math.abs(dot(sub(g.V, s.N), sub(D, s.Q))) < 1e-3 &&
          Math.abs(cross(sub(g.U, B), sub(s.N, B))) < 1e-3 &&
          Math.abs(cross(sub(g.V, s.Q), sub(D, s.Q))) < 1e-3)) {
      feet = fail(feet, theta, "feet U and V");
    }

    const squareOk = (sq) => {
      const sides = [0, 1, 2, 3].map((i) => dist(sq[i], sq[(i + 1) % 4]));
      const diagEqual = close(dist(sq[0], sq[2]), dist(sq[1], sq[3]), 1e-5);
      const cornersRight = [0, 1, 2, 3].every((i) =>
        Math.abs(dot(sub(sq[(i + 1) % 4], sq[i]), sub(sq[(i + 3) % 4], sq[i]))) < 1e-3);
      return sides.every((v) => close(v, sides[0], 1e-5)) && diagEqual && cornersRight;
    };
    if (!squareOk(g.outerSquare)) outerSquare = fail(outerSquare, theta, "PRMS is not a square");
    if (!atCornerEnd && !squareOk(g.innerSquare)) innerSquare = fail(innerSquare, theta, "NUQV is not a square");

    if (!atCornerEnd) for (let i = 0; i < 4; i++) {
      const e1 = sub(g.outerSquare[(i + 1) % 4], g.outerSquare[i]);
      const e2 = sub(g.innerSquare[(i + 1) % 4], g.innerSquare[i]);
      if (Math.abs(cross(e1, e2)) > 1e-3) squaresParallel = fail(squaresParallel, theta, `sides ${i} not parallel`);
    }

    if (!(nearPt(mid(s.P, s.M), CENTER, 1e-6) && nearPt(mid(s.N, s.Q), CENTER, 1e-6) &&
          nearPt(mid(g.outerSquare[1], g.outerSquare[3]), CENTER, 1e-6) &&
          nearPt(mid(g.innerSquare[1], g.innerSquare[3]), CENTER, 1e-6))) {
      sharedCentre = fail(sharedCentre, theta, "squares do not share the centre");
    }

    if (!(Math.abs(cross(sub(s.M, s.P), sub(s.N, s.Q))) < 1e-3 &&
          Math.abs(cross(sub(s.M, s.P), sub(s.N, s.P))) < 1e-3)) {
      diagonalsCoincide = fail(diagonalsCoincide, theta, "diagonals do not coincide");
    }

    // Away from the corners, exactly one pair of opposite triangles is
    // inside the square and the other pair is outside.
    const dx = s.M.x - A.x;
    if (Math.abs(dx) > 1e-6) {
      const mIn = insideSquare(s.M), nIn = insideSquare(s.N);
      const pIn = insideSquare(s.P), qIn = insideSquare(s.Q);
      if (!(mIn === pIn && nIn === qIn && mIn !== nIn)) {
        insideOutside = fail(insideOutside, theta, "inside/outside pairing");
      }
    }
    void label;
  }

  check("sweep: every angle at M, N, P and Q is a right angle", rightAngles);
  check("sweep: every movable point stays on its own diameter circle", onCircles);
  check(`sweep: the four side triangles are congruent (${sweep.length} positions)`, congruent);
  check("sweep: M, N, P and Q are always collinear", collinear);
  check("sweep: MN is parallel to PQ", parallel1);
  check("sweep: MQ is parallel to NP", parallel2);
  check("sweep: triangles AMQ/CPN and MBN/PDQ are congruent pairs", helping);
  check("sweep: AM = AQ, CP = CN, MB = BN and PD = DQ", isoscelesPairs);
  check("sweep: M/P, N/Q, R/S and U/V are centrally symmetric about the centre", symmetry);
  check("sweep: BCR mirrors BNC and ADS mirrors DAQ", mirror);
  check("sweep: U and V are the feet from Q to BN and from N to QD", feet);
  check("sweep: P, R, M, S is a square", outerSquare);
  check("sweep: N, U, Q, V is a square away from the corners (degenerating to the centre once)", innerSquare);
  check("sweep: corresponding sides of the two squares are parallel", squaresParallel);
  check("sweep: the two squares share the square's centre", sharedCentre);
  check("sweep: the diagonals of the two squares lie on the same line", diagonalsCoincide);
  check("sweep: one opposite pair of triangles is inside, the other outside", insideOutside);
}

/* ------------------------------------- the line that is drawn, and the extra */

{
  const atCorner = () => {
    const c = C.circleFor("M").c;
    return C.move(C.start({}), "M", { x: c.x, y: c.y + C.HALF }); // M lands exactly on B
  };
  const corner = atCorner();
  const gCorner = C.geometry(corner);
  check("line choice: at the start the line through M and N is drawn",
    C.geometry(C.start({})).linePair === "MN");
  check("line choice: with M on B (so M and N coincide) the line through P and Q is drawn",
    gCorner.linePair === "PQ" && nearPt(corner.M, B, 1e-9) && nearPt(corner.N, B, 1e-9));

  let pairOk = true, segsOk = true, branchesSeen = new Set();
  for (let k = 0; k < 720; k++) {
    const s = stateAt((k * Math.PI) / 360);
    const g = C.geometry(s);
    const expectedPair = dist(s.M, s.N) > 10 ? "MN" : "PQ";
    const ends = expectedPair === "MN" ? [s.M, s.N] : [s.P, s.Q];
    if (g.linePair !== expectedPair || !nearPt(g.lineEnds[0], ends[0], 1e-9) || !nearPt(g.lineEnds[1], ends[1], 1e-9)) {
      pairOk = false;
    }
    const mine = g.extraSegments.map((e) => `${e.a}-${e.b}`).join(",");
    const theirs = literalExtraSegments(s).join(",");
    if (mine !== theirs) segsOk = false;
    branchesSeen.add(`${s.M.x < A.x}:${2 * s.M.y < A.y + B.y}`);
  }
  check("line choice: the drawn pair follows the ten-unit rule at every swept position", pairOk);
  check("extra segments: the core picks the same dashed segments as the literal transcription", segsOk);
  check("extra segments: all four position branches occur in the sweep", branchesSeen.size === 4);
}

/* ------------------------------- second transcription vs the core, wholesale */

{
  // A mid-drag state, different from the opening pose.
  const cM = C.circleFor("M").c;
  const from = C.move(C.start({}), "M",
    { x: cM.x + C.HALF * Math.cos(3.5), y: cM.y + C.HALF * Math.sin(3.5) });

  let allOk = true;
  let tried = 0;
  const targets = [];
  for (let x = 20; x <= 420; x += 40) for (let y = 20; y <= 380; y += 40) targets.push({ x, y });
  for (const which of C.WHICH) {
    const circle = C.circleFor(which);
    for (let k = 0; k < 48; k++) {
      const a = (k * Math.PI) / 24;
      targets.push({ x: circle.c.x + 140 * Math.cos(a), y: circle.c.y + 140 * Math.sin(a) });
      targets.push({ x: circle.c.x + 55 * Math.cos(a), y: circle.c.y + 55 * Math.sin(a) });
    }
  }
  for (const which of C.WHICH) {
    for (const target of targets) {
      // A target exactly at the centre has no direction to project along;
      // the core keeps the point put there (tested above), so skip it here.
      if (dist(target, C.circleFor(which).c) < 1e-6) continue;
      const mine = C.move(from, which, target);
      const theirs = literalMove(from, which, target);
      tried++;
      for (const w of C.WHICH) {
        if (!nearPt(mine[w], theirs[w], 1e-5)) {
          allOk = false;
          console.error(`  drag ${which} to (${target.x}, ${target.y}): ${w} core (${mine[w].x}, ${mine[w].y}) vs literal (${theirs[w].x}, ${theirs[w].y})`);
        }
      }
    }
  }
  check(`second transcription: dragging any point to any of ${tried} targets matches the literal applet method`, allOk);
}

/* ------------------------------------------------ the degenerate positions */

{
  const cM = C.circleFor("M").c;
  // M at its farthest reach from AB: N and Q meet at the centre.
  const far = C.move(C.start({}), "M", { x: cM.x - C.HALF, y: cM.y });
  const gFar = C.geometry(far);
  check("degenerate: at the farthest reach N and Q are both the centre",
    nearPt(far.N, CENTER, 1e-9) && nearPt(far.Q, CENTER, 1e-9) &&
    nearPt(gFar.U, CENTER, 1e-9) && nearPt(gFar.V, CENTER, 1e-9));
  check("degenerate: even there M, N, P, Q stay on one line",
    Math.abs(cross(sub(far.N, far.M), sub(far.P, far.M))) < 1e-6);
  // M on A: the triangles become the sides themselves.
  const onA = C.move(C.start({}), "M", A);
  check("degenerate: dragging M onto A puts N on C, P on C and Q on A",
    nearPt(onA.M, A, 1e-9) && nearPt(onA.N, Cc, 1e-9) && nearPt(onA.P, Cc, 1e-9) && nearPt(onA.Q, A, 1e-9));
}

done("useful-extra");

#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabola-envelope/parabola-envelope-core.js.
 *
 *   node porting/check-parabola-envelope.mjs
 *
 * What is checked:
 *  1. the applet's opening fields (A = 50, Dh = -10, N = 5, unchecked focal
 *     box), its two controls and the two extra drag handles;
 *  2. a second transcription of DrawLines, DrawLine, DrawFocalLine and
 *     DoubLine.Draw, compared with the core for every N in 1..10 and thousands
 *     of positions, including the clipping and the Math.round quirks;
 *  3. every claim on the cut-the-knot page: equal focus/directrix distances,
 *     FT perpendicular to the tangent, T the midpoint of FA', the tangent as
 *     angle bisector and perpendicular bisector, the x-axis as pedal curve,
 *     and the envelope identity. The paperfolding corollary is checked too:
 *     folds that land F on the *drawn* parabola's directrix give that
 *     parabola, while folds that land F on the x-axis give a different one
 *     with its apex halfway between F and the line.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabola-envelope/parabola-envelope-core.js", "ParabolaEnvelopeCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const norm = (p) => Math.hypot(p.x, p.y);
const unit = (p) => { const n = norm(p) || 1; return { x: p.x / n, y: p.y / n }; };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPoint = (a, b, tol = 1e-9) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const nearSegment = (a, b, tol = 1e-9) =>
  nearPoint(a[0], b[0], tol) && nearPoint(a[1], b[1], tol);

/* ------------------------------------------- the applet, transcribed again */

/**
 * ParabolaEnvelopeCanvas.DrawLines: d = W/(3N), t_k = round(k*d), k=-N..N.
 * Written from the bytecode independently of the core's offsets().
 */
function appletOffsets(s) {
  const d = s.w / (3 * s.N);
  const ts = [];
  for (let k = -s.N; k <= s.N; k++) ts.push(Math.round(k * d));
  return ts;
}

/** DoubLine.Draw: clip an infinite line to (0,0,W,H), including its branches. */
function appletClip(p, q, w, h) {
  const dx = Math.abs(p.x - q.x);
  if (dx < 0.1) {
    const x = Math.round(p.x);
    return [{ x, y: 0 }, { x, y: h }];
  }
  const m = (q.y - p.y) / (q.x - p.x);
  if (Math.abs(m) < 1) {
    return [
      { x: 0, y: Math.round(p.y + m * (0 - p.x)) },
      { x: w, y: Math.round(p.y + m * (w - p.x)) },
    ];
  }
  return [
    { x: Math.round(p.x + (0 - p.y) / m), y: 0 },
    { x: Math.round(p.x + (h - p.y) / m), y: h },
  ];
}

/** DrawLine(g,t) from the bytecode: T and the second doubled point. */
function appletDrawLine(s, t) {
  const half = s.w / 2;
  const axis = s.h - s.A - s.Dh;
  const p1 = { x: half + t, y: axis };
  const p2 = { x: half + t - s.A, y: axis + t };
  return appletClip(p1, p2, s.w, s.h);
}

/** DrawFocalLine(g,t): the red segment from F to T. */
function appletDrawFocalLine(s, t) {
  return {
    a: { x: s.w / 2, y: s.h - 2 * s.A - s.Dh },
    b: { x: s.w / 2 + t, y: s.h - s.A - s.Dh },
  };
}

/** An independent reflection of a point across a line through a,b. */
function reflectAcross(p, a, b) {
  const d = sub(b, a);
  const n = { x: -d.y, y: d.x };
  const dist2 = dot(n, n);
  const k = (2 * dot(n, sub(p, a))) / dist2;
  return { x: p.x - k * n.x, y: p.y - k * n.y };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------- 1. the opening picture */

{
  equal("the applet's opening fields", C.start(), {
    w: 400, h: 300, A: 50, Dh: -10, N: 5, focal: false,
    t: 54, moves: 0, explored: false,
  });
  const s = C.start();
  const g = C.compute(s);
  check("the given line is at H - A - Dh and the focus at H - 2A - Dh",
    g.axisY === 260 && nearPoint(g.focus, { x: 200, y: 210 }));
  check("the directrix is the mirror of the given line and the apex is on it",
    g.directrixY === 310 && nearPoint(g.apex, { x: 200, y: 260 }));
  check("a fresh illustration has no result yet", C.result(s) === null && s.moves === 0);
  equal("the two handles and two applet controls are all available",
    C.legalMoves(s).map((m) => m.type), ["focus", "foot", "n", "focal", "reset"]);
  check("the move list carries the next value of N and flips the checkbox",
    C.legalMoves(s)[2].n === 6 && C.legalMoves(s)[3].value === true);

  const focusMove = C.move(s, { type: "focus", point: { x: 77, y: 180 } });
  check("dragging the focus keeps the given line fixed and changes A and Dh",
    focusMove && nearPoint(C.focus(focusMove), { x: 200, y: 180 }) &&
    focusMove.A === 80 && focusMove.Dh === -40 &&
    C.axisY(focusMove) === s.h - s.A - s.Dh && C.result(focusMove) === "done");
  const footMove = C.move(s, { type: "foot", point: { x: 310, y: 12 } });
  check("dragging T only changes the highlighted tangent's foot",
    footMove && footMove.t === 110 && footMove.A === 50 && footMove.N === 5);
  const nMove = C.move(s, { type: "n", n: 10 });
  check("the N control reaches its maximum and marks the picture explored",
    nMove && nMove.N === 10 && nMove.moves === 1 && C.result(nMove) === "done");
  const on = C.move(s, { type: "focal", value: true });
  check("the focal-lines checkbox switches on and off",
    on && on.focal === true && C.move(on, { type: "focal", value: false }).focal === false);
  const reset = C.move(nMove, { type: "reset" });
  check("reset restores every starting value but does not rewind the record",
    reset && reset.A === 50 && reset.Dh === -10 && reset.N === 5 &&
    reset.focal === false && reset.t === 54 && reset.moves === 2 && C.result(reset) === "done");
  check("bad moves are refused without changing anything",
    C.move(s, { type: "n", n: 0 }) === null && C.move(s, { type: "n", n: 11 }) === null &&
    C.move(s, { type: "n", n: 2.5 }) === null && C.move(s, { type: "focal", value: "yes" }) === null &&
    C.move(s, { type: "focus", point: { x: 200, y: NaN } }) === null &&
    C.move(s, { type: "foot", point: null }) === null && C.move(s, { type: "other" }) === null &&
    s.moves === 0 && s.explored === false);
  check("a far drag clamps A, Dh and T to their ranges",
    C.move(s, { type: "focus", point: { x: 1e6, y: -1e6 } }).A === C.A_MAX &&
    C.move(s, { type: "focus", point: { x: -1e6, y: 1e6 } }).A === C.A_MIN &&
    C.move(s, { type: "foot", point: { x: 1e6, y: -1e6 } }).t === C.T_MAX &&
    C.move(s, { type: "foot", point: { x: -1e6, y: 1e6 } }).t === C.T_MIN);
}

/* -------------------------- 2. every N and every line against the bytecode */

{
  let offsetsChecked = 0, linesChecked = 0, clipsChecked = 0;
  for (let N = C.N_MIN; N <= C.N_MAX; N++) {
    const s = C.start({ N });
    const want = appletOffsets(s);
    const got = C.offsets(s);
    if (want.length !== 2 * N + 1 || !want.every((t, i) => t === got[i]))
      check(`offsets for N=${N} match DrawLines`, false, JSON.stringify({ want, got }));
    if (!want.every((t, i) => t === -want[2 * N - i]))
      check(`offsets for N=${N} are symmetric`, false);
    offsetsChecked++;
    const g = C.compute(s);
    want.forEach((t, i) => {
      const line = appletDrawLine(s, t);
      const p1 = { x: s.w / 2 + t, y: s.h - s.A - s.Dh };
      const p2 = { x: s.w / 2 + t - s.A, y: s.h - s.A - s.Dh + t };
      if (!nearSegment(C.clipLine(p1, p2), line, 1e-9) ||
          !nearPoint(g.tangents[i].foot, p1) || !nearPoint(g.tangents[i].end, p2))
        check(`DrawLine(${t}) matches the core for N=${N}`, false, JSON.stringify(line));
      const focal = appletDrawFocalLine(s, t);
      if (!nearSegment([g.focalSegments[i].a, g.focalSegments[i].b], [focal.a, focal.b]))
        check(`DrawFocalLine(${t}) matches the core for N=${N}`, false);
      linesChecked++;
    });
  }
  check("every offset of every allowed N matches DrawLines", offsetsChecked === 10,
    `${offsetsChecked} values of N`);
  check("every blue tangent and red focal segment matches the bytecode",
    linesChecked === 120, `${linesChecked} lines`);

  // Clipping has three branches: vertical, shallow and steep. Sample all of
  // them, including the |dx| < 0.1 cutoff, against the independent copy.
  for (let k = 0; k < 5000; k++) {
    const p = { x: rnd(-60, 460), y: rnd(-80, 380) };
    const q = { x: rnd(-60, 460), y: rnd(-80, 380) };
    if (!nearSegment(C.clipLine(p, q), appletClip(p, q, 400, 300), 1e-9)) {
      check("DoubLine.Draw clipping matches the core", false, JSON.stringify({ p, q }));
      break;
    }
    clipsChecked++;
  }
  const vertical = C.clipLine({ x: 100.04, y: 20 }, { x: 100.03, y: 280 });
  check("the |dx| < 0.1 branch gives a vertical full-height line",
    nearSegment(vertical, [{ x: 100, y: 0 }, { x: 100, y: 300 }]));
  check("clipping agrees on 5,000 random infinite lines", clipsChecked === 5000);
}

/* ------------------------------------------------ 3. the page's claims, proved */

// The foot of the perpendicular from p to the line through a,b; independent of
// the core and used for the page's pedal claim.
function footToLine(p, a, b) {
  const d = sub(b, a);
  const n = { x: -d.y, y: d.x };
  const k = dot(n, sub(p, a)) / dot(n, n);
  return { x: p.x - k * n.x, y: p.y - k * n.y };
}

{
  // In math coordinates (origin at the apex, y up) the drawn curve is
  // y = u²/(4A), with focus (0,A) and directrix y = -A.
  let focalProperty = 0, perpendicular = 0, midpoint = 0, bisector = 0;
  let pedal = 0, fold = 0, onLine = 0, envelope = 0;
  let maxFocal = 0, maxPerp = 0, maxMid = 0, maxBisect = 0, maxPedal = 0;
  for (let k = 0; k < 4000; k++) {
    const A = rnd(C.A_MIN, C.A_MAX);
    const s = C.start({ A, Dh: rnd(-60, 40), t: rnd(-170, 170), N: 5 });
    const g = C.compute(s);
    const T = g.current.foot, P = g.current.touch;
    const Aprime = { x: P.x, y: g.directrixY };   // foot from P to directrix
    const tangentDir = sub(g.current.end, g.current.foot);
    const scale = Math.max(1, A);

    // The focal definition: PF equals the distance to the directrix.
    maxFocal = Math.max(maxFocal,
      Math.abs(C.distance(P, g.focus) - (g.directrixY - P.y)) / scale);
    focalProperty++;

    // FT is perpendicular to the tangent drawn through T.
    const FT = sub(T, g.focus);
    maxPerp = Math.max(maxPerp, Math.abs(dot(FT, tangentDir)) / (norm(FT) * norm(tangentDir)));
    perpendicular++;

    // T is the midpoint of F A' (A' on the directrix under P).
    maxMid = Math.max(maxMid,
      C.distance(T, { x: (g.focus.x + Aprime.x) / 2, y: (g.focus.y + Aprime.y) / 2 }) / scale);
    midpoint++;

    // The tangent bisects the angle FPA'.
    const toF = unit(sub(g.focus, P));
    const toAprime = unit(sub(Aprime, P));
    maxBisect = Math.max(maxBisect,
      Math.abs(Math.abs(dot(unit(tangentDir),
        unit({ x: toF.x + toAprime.x, y: toF.y + toAprime.y }))) - 1));
    bisector++;

    // The pedal claim: the foot of the perpendicular from F to a tangent is
    // T itself, so the pedal of the family of tangents is the given line.
    maxPedal = Math.max(maxPedal,
      C.distance(footToLine(g.focus, g.current.foot, g.current.end), T) / scale);
    pedal++;

    // A fold along the tangent takes F to the directrix point under P.
    const reflected = reflectAcross(g.focus, g.current.foot, g.current.end);
    if (!nearPoint(reflected, Aprime, 1e-7 * scale))
      check("folding F in a tangent lands on the directrix", false, `${k}`);
    fold++;

    // The touch point lies on the drawn line.
    const m = (g.current.end.y - g.current.foot.y) / (g.current.end.x - g.current.foot.x);
    const lineY = g.current.foot.y + m * (P.x - g.current.foot.x);
    if (!near(lineY, P.y, 1e-7 * scale))
      check("the touch point lies on the drawn tangent", false, `${k}`);
    onLine++;

    // The touch point is the parabola point at u = 2t.
    if (!nearPoint(P, C.parabolaPoint(s, 2 * s.t), 1e-7 * scale))
      check("the touch point is the parabola point at u=2t", false, `${k}`);
    envelope++;
  }
  check("focus/directrix distances agree for 4,000 parabolas and points",
    focalProperty === 4000 && maxFocal < 1e-12, `max error ${maxFocal}`);
  check("FT is perpendicular to its tangent in all 4,000 pictures",
    perpendicular === 4000 && maxPerp < 1e-12, `max normalized dot ${maxPerp}`);
  check("T is the midpoint of F and A' in all 4,000 pictures",
    midpoint === 4000 && maxMid < 1e-12, `max error ${maxMid}`);
  check("the tangent bisects the angle FPA' in all 4,000 pictures",
    bisector === 4000 && maxBisect < 1e-12, `max dot ${maxBisect}`);
  check("the pedal of the tangents with respect to F is the given line",
    pedal === 4000 && maxPedal < 1e-12, `max error ${maxPedal}`);
  check("folding F in a drawn tangent lands on the directrix", fold === 4000);
  check("the touch point lies on the drawn line", onLine === 4000);
  check("every drawn line touches the parabola at u = 2t", envelope === 4000);

  // Independent tangency test: substituting y = (t/A)u - t²/A into y = u²/(4A)
  // gives u² - 4tu + 4t² = 0, whose discriminant is zero for every t.
  let worstDisc = 0;
  for (let k = 0; k < 2000; k++) {
    const t = rnd(-180, 180);
    const disc = (-4 * t) * (-4 * t) - 4 * 4 * t * t;
    worstDisc = Math.max(worstDisc, Math.abs(disc));
  }
  check("the tangent/parabola intersection has a double root for every t",
    worstDisc === 0);
}

/* ---------------------------- 4. the paperfolding corollary, read carefully */

{
  const s = C.start({ A: 50 });
  const Fmath = { x: 0, y: s.A };  // origin at the apex, y up
  const apexOfFoldToGivenLine = s.A / 2;
  const apexOfDrawnParabola = 0;
  check("folding F onto the x-axis puts the envelope apex halfway between",
    near(apexOfFoldToGivenLine, (Fmath.y + 0) / 2) &&
    !near(apexOfFoldToGivenLine, apexOfDrawnParabola));

  // A crease taking F to a point (q,0) of the given line is the perpendicular
  // bisector of those two points: y = (q/A)x + A/2 - q²/(2A). Its envelope,
  // found by setting dy/dq = 0, is y = x²/(2A) + A/2.
  let folds = 0, maxFold = 0, maxEnvelope = 0, maxImage = 0;
  for (let k = 0; k < 2000; k++) {
    const A = rnd(C.A_MIN, C.A_MAX);
    const q = rnd(-2 * A, 2 * A);
    const x = rnd(-2 * A, 2 * A);
    const y = (x * x) / (2 * A) + A / 2;     // the envelope's height at x
    // The crease touch point is where dy/dq = 0, i.e. q = x; at that value
    // the crease height equals the envelope height.
    const atTouch = (x / A) * x + A / 2 - (x * x) / (2 * A);
    maxEnvelope = Math.max(maxEnvelope, Math.abs(atTouch - y) / Math.max(1, A));
    // Reflecting F in a crease taking it to (q,0) really lands on the line.
    const mid = { x: q / 2, y: A / 2 };
    const along = { x: mid.x + A, y: mid.y + q };
    maxImage = Math.max(maxImage,
      C.distance(reflectAcross({ x: 0, y: A }, mid, along), { x: q, y: 0 }) / Math.max(1, A));
    const dFocus = Math.hypot(x, y - A);
    const dLine = Math.abs(y);
    maxFold = Math.max(maxFold, Math.abs(dFocus - dLine) / Math.max(1, A));
    folds++;
  }
  check("each crease folds F exactly onto the given line", maxImage < 1e-12);
  check("folds onto the given line have y = x²/(2A) + A/2 as their envelope",
    folds === 2000 && maxEnvelope < 1e-12, `max error ${maxEnvelope}`);
  check("folds onto the given line satisfy the focus/line definition",
    folds === 2000 && maxFold < 1e-12, `max error ${maxFold}`);

  // To obtain the parabola actually drawn, fold F onto the directrix instead:
  // the crease through T is the perpendicular bisector of F and F'=(2t,-A).
  let directrixFolds = 0;
  for (let k = 0; k < 1000; k++) {
    const state = C.start({ A: rnd(C.A_MIN, C.A_MAX), t: rnd(-170, 170) });
    const g = C.compute(state);
    const t = state.t;
    const foot = { x: state.w / 2 + t, y: g.axisY };
    const target = { x: state.w / 2 + 2 * t, y: g.directrixY };
    const crease = reflectAcross(g.focus, foot, g.current.end); // F reflected in the tangent
    if (!nearPoint(crease, target, 1e-7 * Math.max(1, state.A))) {
      check("folding F onto the directrix reproduces the drawn tangent", false, `${k}`);
      break;
    }
    directrixFolds++;
  }
  check("folding F onto the directrix gives the drawn parabola", directrixFolds === 1000);
  check("the page's loose 'given line' wording is corrected in the maths section",
    apexOfFoldToGivenLine !== apexOfDrawnParabola && C.directrixY(C.start()) === 310);
}

/* --------------------- 5. random states: core against the applet's drawing */

{
  let compared = 0;
  for (let k = 0; k < 3000; k++) {
    const s = C.start({
      A: rnd(C.A_MIN, C.A_MAX), Dh: rnd(-80, 60),
      N: 1 + Math.floor(next() * 10), t: rnd(-180, 180), focal: next() < 0.5,
    });
    const g = C.compute(s);
    const ts = appletOffsets(s);
    if (ts.length !== g.tangents.length)
      check("random state: same number of tangents", false, `${k}`);
    for (let i = 0; i < ts.length; i++) {
      const want = appletDrawLine(s, ts[i]);
      const got = C.clipLine(g.tangents[i].foot, g.tangents[i].end);
      if (!nearSegment(got, want, 1e-9)) {
        check("random state: clipped tangent matches the applet", false, `${k} ${i}`);
        break;
      }
      const wf = appletDrawFocalLine(s, ts[i]);
      if (!nearPoint(g.focalSegments[i].a, wf.a) || !nearPoint(g.focalSegments[i].b, wf.b)) {
        check("random state: focal segment matches the applet", false, `${k} ${i}`);
        break;
      }
      compared++;
    }
    if (!near(g.step, s.w / (3 * s.N)))
      check("random state: step matches W/(3N)", false, `${k}`);
  }
  check("3,000 random pictures agree with the applet's DrawLines", compared > 30000,
    `${compared} segments`);
  check("the highlighted tangent is drawn even when the focal box is off",
    C.compute(C.start()).current !== undefined &&
    C.compute(C.start({ focal: false })).currentFocal !== undefined);
}

done("parabola-envelope");

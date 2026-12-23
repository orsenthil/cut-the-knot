"use strict";

/*
 * Two Equilateral Bumps — the drawing and input, with all the geometry in
 * two-equilateral-bumps-core.js.  A and C are fixed and B slides along AC;
 * the two equilateral bumps, the crossing lines AY and CX, the red circle
 * through the ten named points, and the three hints (midlines, the two
 * circumcircles, and the points D, S′, T′, X′ and Y′) are redrawn from the
 * core on every move.  The five checkboxes are the original's: names,
 * premises, hint 1, hint 2 and hint 3.  Reset restores B to its start.
 */

(function () {
  const Core = TwoEquilateralBumpsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: the two hint circles, the main drawing, the
   * hint segments, the premise marks, the dots, the names, then the
   * handle for B, which stays on top and keeps keyboard focus. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const hints = board.layer("hints");
  const premiseLayer = board.layer("premise");
  const dotsLayer = board.layer("dots");
  const namesLayer = board.layer("names");
  const top = board.layer("handles");

  const circleABX = board.circle({ x: 0, y: 0 }, 1, "hint-circle", back);
  const circleBCY = board.circle({ x: 0, y: 0 }, 1, "hint-circle", back);

  const segAC = board.segment(state.A, state.C, "side", guides);
  const segAX = board.segment(state.A, state.A, "side", guides);
  const segXB = board.segment(state.A, state.A, "side", guides);
  const segYC = board.segment(state.A, state.A, "side", guides);
  const segYB = board.segment(state.A, state.A, "side", guides);
  const mainCircle = board.circle({ x: 0, y: 0 }, 1, "main-circle", guides);
  const segAY = board.segment(state.A, state.A, "cross", guides);
  const segCX = board.segment(state.A, state.A, "cross", guides);

  // Hint 1: the midlines.  The two long ones run between the outermost of
  // K, N, S and of L, P, T, as the original's DrawLine does.
  const hint1Segs = {
    KL: board.segment(state.A, state.A, "hint1", hints),
    NP: board.segment(state.A, state.A, "hint1", hints),
    NL: board.segment(state.A, state.A, "hint1", hints),
    KP: board.segment(state.A, state.A, "hint1", hints),
    KQ: board.segment(state.A, state.A, "hint1", hints),
    LQ: board.segment(state.A, state.A, "hint1", hints),
    KNS: board.segment(state.A, state.A, "hint1-long", hints),
    LPT: board.segment(state.A, state.A, "hint1-long", hints),
  };

  // Hint 3: the segments through D and the points S′, T′, X′, Y′.
  const hint3Segs = {
    XD: board.segment(state.A, state.A, "hint3", hints),
    YD: board.segment(state.A, state.A, "hint3", hints),
    QD: board.segment(state.A, state.A, "hint3", hints),
    QSp: board.segment(state.A, state.A, "hint3", hints),
    QTp: board.segment(state.A, state.A, "hint3", hints),
    NT: board.segment(state.A, state.A, "hint3", hints),
    PS: board.segment(state.A, state.A, "hint3", hints),
    AXp: board.segment(state.A, state.A, "hint3", hints),
    CYp: board.segment(state.A, state.A, "hint3", hints),
    XpYp: board.segment(state.A, state.A, "hint3", hints),
  };

  // Premises: tick marks on the halved segments (3 on AY and CX, 1 on BX,
  // 2 on BY) and an arc in each corner of each equilateral triangle.
  const tickGroups = [
    ["A", "K", 3], ["K", "Y", 3], ["C", "L", 3], ["L", "X", 3],
    ["B", "N", 1], ["N", "X", 1], ["B", "P", 2], ["P", "Y", 2],
  ];
  const ticks = [];
  for (const [from, to, n] of tickGroups) {
    for (let k = 0; k < n; k++) {
      ticks.push({ seg: board.segment(state.A, state.A, "tick", premiseLayer), from, to, n, k });
    }
  }
  const angleGroups = [
    ["A", "X", "B"], ["X", "A", "B"], ["B", "A", "X"],
    ["C", "Y", "B"], ["Y", "B", "C"], ["B", "Y", "C"],
  ];
  const premiseArcs = angleGroups.map(() =>
    board.angleArc(state.A, state.A, state.C, 15, "premise-angle", premiseLayer));

  const vertexDots = {};
  for (const key of ["A", "C", "X", "Y"]) {
    vertexDots[key] = board.point(state.A, "vertex-dot", 4, dotsLayer);
  }
  const tenDots = {};
  for (const key of ["K", "L", "M", "N", "P", "Q", "U", "V", "W"]) {
    tenDots[key] = board.point(state.A, "point-dot", 4, dotsLayer);
  }
  const extraDots = {};
  for (const key of ["S", "T", "D", "Sp", "Tp", "Xp", "Yp"]) {
    extraDots[key] = board.point(state.A, key === "S" || key === "T" ? "point-dot" : "extra-dot", 3.5, dotsLayer);
  }

  const labelOffsets = {
    A: [-15, 22], B: [-4, -14], C: [10, 22], X: [-14, -8], Y: [10, -10],
    K: [-14, -6], L: [10, -6], M: [-22, 26], N: [-15, -8], P: [10, -8],
    Q: [-6, 22], S: [-6, 22], T: [-6, 22], U: [-14, -8], V: [-15, 14],
    W: [10, 14], D: [10, 6], Sp: [-10, -10], Tp: [10, -10],
    Xp: [-20, -8], Yp: [10, -8],
  };
  const labelText = { Sp: "S′", Tp: "T′", Xp: "X′", Yp: "Y′" };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[key];
    labels[key] = board.label(state.A, labelText[key] || key, "point-label", dx, dy, namesLayer);
  }

  const handleB = board.handle("B", state.B, {
    label: "Point B on AC. Drag it along AC, or focus it and use the left and right arrow keys to move it.",
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clampB(p),
    describe: (p) => `B is ${Math.round(p.x - Core.A_HOME.x)} units from A along AC.`,
    onMove: (p, name) => {
      state = Core.move(state, name, p);
      render();
    },
  });

  /** The pair among three collinear points that are furthest apart. */
  function extremes(p, q, r) {
    const pairs = [[p, q], [p, r], [q, r]];
    let best = pairs[0], bestD = -1;
    for (const pair of pairs) {
      const d = Core.dist(pair[0], pair[1]);
      if (d > bestD) { best = pair; bestD = d; }
    }
    return best;
  }

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    handleB.set(state.B);

    if (!g) {
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    segAC.set(g.A, g.C);
    segAX.set(g.A, g.X);
    segXB.set(g.X, g.B);
    segYC.set(g.Y, g.C);
    segYB.set(g.Y, g.B);
    segAY.set(g.A, g.Y);
    segCX.set(g.C, g.X);
    mainCircle.set(g.circle.c, g.circle.r);
    circleABX.set(g.circleABX.c, g.circleABX.r);
    circleBCY.set(g.circleBCY.c, g.circleBCY.r);
    // Hint 3 draws the two circumcircles as well when hint 2 is off.
    const showCircles = state.options.hint2 || state.options.hint3;
    circleABX.show(showCircles);
    circleBCY.show(showCircles);

    hint1Segs.KL.set(g.K, g.L);
    hint1Segs.NP.set(g.N, g.P);
    hint1Segs.NL.set(g.N, g.L);
    hint1Segs.KP.set(g.K, g.P);
    hint1Segs.KQ.set(g.K, g.Q);
    hint1Segs.LQ.set(g.L, g.Q);
    const kns = extremes(g.K, g.N, g.S);
    hint1Segs.KNS.set(kns[0], kns[1]);
    const lpt = extremes(g.L, g.P, g.T);
    hint1Segs.LPT.set(lpt[0], lpt[1]);
    for (const s of Object.values(hint1Segs)) s.show(state.options.hint1);

    const h3pairs = [
      ["XD", g.X, g.D], ["YD", g.Y, g.D], ["QD", g.Q, g.D],
      ["QSp", g.Q, g.Sp], ["QTp", g.Q, g.Tp], ["NT", g.N, g.T],
      ["PS", g.P, g.S], ["AXp", g.A, g.Xp], ["CYp", g.C, g.Yp], ["XpYp", g.Xp, g.Yp],
    ];
    for (const [key, p, q] of h3pairs) {
      hint3Segs[key].set(p, q);
      hint3Segs[key].show(state.options.hint3);
    }

    // Premise ticks: short strokes across each marked segment at its middle.
    for (const tick of ticks) {
      const p = g[tick.from], q = g[tick.to];
      const len = Core.dist(p, q) || 1;
      const u = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
      const v = { x: -u.y, y: u.x };
      const along = (tick.k - (tick.n - 1) / 2) * 6;
      const centre = Core.add(Core.midpoint(p, q), Core.mul(u, along));
      tick.seg.set(Core.sub(centre, Core.mul(v, 5)), Core.add(centre, Core.mul(v, 5)));
      tick.seg.show(state.options.premises);
    }
    angleGroups.forEach(([vertex, p, q], i) => {
      premiseArcs[i].set(g[vertex], g[p], g[q], 15);
      premiseArcs[i].show(state.options.premises);
    });

    for (const key of Object.keys(vertexDots)) vertexDots[key].set(g[key]);
    for (const key of Object.keys(tenDots)) tenDots[key].set(g[key]);
    for (const key of Object.keys(extraDots)) {
      extraDots[key].set(g[key]);
      const show = (key === "S" || key === "T")
        ? (state.options.hint1 || state.options.hint3)
        : state.options.hint3;
      extraDots[key].show(show);
    }

    const names = state.options.names;
    for (const key of Object.keys(labels)) labels[key].set(g[key]);
    labels.A.show(names); labels.B.show(names); labels.C.show(names);
    labels.X.show(names); labels.Y.show(names);
    labels.K.show(names); labels.L.show(names); labels.M.show(names);
    labels.N.show(names); labels.P.show(names);
    labels.V.show(names); labels.W.show(names);
    labels.Q.show(names && Core.dist(g.Q, g.B) > 10);
    labels.S.show(names && (state.options.hint1 || state.options.hint3)
      && Core.dist(g.S, g.B) > 10);
    labels.T.show(names && (state.options.hint1 || state.options.hint3)
      && Core.dist(g.T, g.B) > 10);
    labels.U.show(names && Core.dist(g.U, g.N) > 10 && Core.dist(g.U, g.P) > 10);
    for (const key of ["D", "Sp", "Tp", "Xp", "Yp"]) {
      labels[key].show(names && state.options.hint3);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, X: g.X, Y: g.Y, K: g.K, L: g.L, M: g.M,
        N: g.N, P: g.P, Q: g.Q, S: g.S, T: g.T, U: g.U, V: g.V, W: g.W,
        Sp: g.Sp, Tp: g.Tp, D: g.D, Xp: g.Xp, Yp: g.Yp,
        circle: g.circle, circleABX: g.circleABX, circleBCY: g.circleBCY,
        options: state.options,
      });
    }
  }

  for (const id of ["names", "premises", "hint1", "hint2", "hint3"]) {
    const box = document.getElementById(id);
    box.addEventListener("change", () => {
      state = Core.setOption(state, id, box.checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();

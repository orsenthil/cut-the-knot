"use strict";

/*
 * Two Circles And Parallels — drawing and input only; the geometry is in
 * two-circles-and-parallels-core.js. The SVG holds five draggable points:
 * A, B and C of the triangle and P and Q on the side AB. The circumcircles
 * of APC and BPC meet the parallels through Q to AC and BC again at A' and
 * B'. The line A'B' always passes through C, and P, Q, A', B' always lie on
 * one circle. The optional hint draws that fourth circle, the chords PA'
 * and PB', and the applet's three families of equal angle arcs. Every SVG
 * object is made once and only updated on a redraw, so a handle keeps
 * keyboard focus while the rest of the picture moves.
 */

(function () {
  const Core = TwoCirclesAndParallelsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const fills = board.layer("fills");
  const circles = board.layer("circles");
  const edges = board.layer("edges");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const angles = board.layer("angles");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const tri = board.polygon([state.A, state.B, state.C], "tri", fills);
  const circleA = board.circle(state.A, 1, "circle-a", circles);
  const circleB = board.circle(state.B, 1, "circle-b", circles);
  const circleP = board.circle(state.A, 1, "circle-p", circles);
  const baseLine = board.line(state.A, state.B, "base-line", lines);
  const primeLine = board.line(state.A, state.B, "prime-line", lines);
  const bcSide = board.segment(state.B, state.C, "side", edges);
  const caSide = board.segment(state.C, state.A, "side", edges);
  const qaSeg = board.segment(state.Q, state.Q, "parallel-b", lines);
  const qbSeg = board.segment(state.Q, state.Q, "parallel-a", lines);
  const paSeg = board.segment(state.P, state.P, "hint-chord", lines);
  const pbSeg = board.segment(state.P, state.P, "hint-chord", lines);
  const apDot = board.point(state.Q, "prime-dot", 5, marks);
  const bpDot = board.point(state.Q, "prime-dot", 5, marks);
  const angleArcs = [];
  for (let i = 0; i < 9; i++) {
    const group = 1 + Math.floor(i / 3);
    angleArcs.push(board.angleArc(state.A, state.B, state.C, 20, "angle angle-" + group, angles));
  }

  const labelOffset = {
    A: [-4, 22], B: [8, 22], C: [8, -9], P: [-6, 22], Q: [-6, 22],
    Ap: [8, -9], Bp: [-16, -9],
  };
  const labelText = { A: "A", B: "B", C: "C", P: "P", Q: "Q", Ap: "A'", Bp: "B'" };
  const labelsFor = {};
  for (const key of ["A", "B", "C", "P", "Q", "Ap", "Bp"]) {
    labelsFor[key] = board.label(state.A, labelText[key], "point-label",
      labelOffset[key][0], labelOffset[key][1], labels);
  }

  function clampFor(name, p) {
    const q = Core.clampToBoard(p);
    if (name === "P" || name === "Q") return Core.projectToSegment(state.A, state.B, q);
    return q;
  }

  const handles = {};
  for (const key of Core.POINTS) {
    handles[key] = board.handle(key, state[key], {
      step: 5, shift: 15, r: 8, layer: top,
      clamp: (p, name) => clampFor(name, p),
      label: `Point ${key}. Drag it, or focus it and use the arrow keys to move the diagram.`,
      onMove: (p, name) => {
        state = Core.movePoint(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function finitePoint(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  function render() {
    const g = Core.compute(state);
    for (const key of Core.POINTS) handles[key].set(state[key]);

    tri.set([g.A, g.B, g.C]);
    bcSide.set(g.B, g.C);
    caSide.set(g.C, g.A);
    baseLine.set(g.A, g.B);

    const okA = Core.finite(g.circleA) && Number.isFinite(g.circleA.r) && !g.noDraw && !g.degenerate;
    const okB = Core.finite(g.circleB) && Number.isFinite(g.circleB.r) && !g.noDraw && !g.degenerate;
    circleA.show(okA).set(okA ? g.circleA : state.A, okA ? g.circleA.r : 1);
    circleB.show(okB).set(okB ? g.circleB : state.B, okB ? g.circleB.r : 1);
    const okP = !!g.circleP && state.showHint;
    circleP.show(okP).set(okP ? g.circleP : state.A, okP ? g.circleP.r : 1);

    const primesOK = !g.degenerate && finitePoint(g.Ap) && finitePoint(g.Bp);
    primeLine.show(primesOK && Core.dist(g.Ap, g.Bp) > 1e-9)
      .set(primesOK ? g.Ap : g.A, primesOK ? g.Bp : g.A);
    qaSeg.show(primesOK).set(g.Q, primesOK ? g.Ap : g.Q);
    qbSeg.show(primesOK).set(g.Q, primesOK ? g.Bp : g.Q);
    paSeg.show(primesOK && state.showHint).set(g.P, primesOK ? g.Ap : g.P);
    pbSeg.show(primesOK && state.showHint).set(g.P, primesOK ? g.Bp : g.P);
    apDot.show(primesOK).set(primesOK ? g.Ap : g.Q);
    bpDot.show(primesOK).set(primesOK ? g.Bp : g.Q);

    for (let i = 0; i < angleArcs.length; i++) {
      const h = g.hintAngles[i];
      const show = state.showHint && primesOK && !!h &&
        finitePoint(h.vertex) && finitePoint(h.p) && finitePoint(h.q) &&
        Number.isFinite(h.value) &&
        Core.dist(h.vertex, h.p) > 1e-9 && Core.dist(h.vertex, h.q) > 1e-9;
      angleArcs[i].show(show);
      if (show) angleArcs[i].set(h.vertex, h.p, h.q, 20);
    }

    for (const key of ["A", "B", "C", "P", "Q"]) labelsFor[key].set(state[key]);
    if (primesOK) {
      labelsFor.Ap.set(g.Ap);
      labelsFor.Bp.set(g.Bp);
    }
    for (const key of ["A", "B", "C", "P", "Q"]) labelsFor[key].show(state.showNames);
    labelsFor.Ap.show(state.showNames && primesOK);
    labelsFor.Bp.show(state.showNames && primesOK);

    say(Core.describe(state), state.explored ? "done" : null);

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, P: g.P, Q: g.Q, Ap: g.Ap, Bp: g.Bp,
        coefP: state.coefP, coefQ: state.coefQ,
        circleA: g.circleA, circleB: g.circleB, circleP: g.circleP,
        collinearDist: g.collinearDist, cyclicErr: g.cyclicErr,
        parallelSinA: g.parallelSinA, parallelSinB: g.parallelSinB,
        qInsideA: g.qInsideA, qInsideB: g.qInsideB,
        noDraw: g.noDraw, degenerate: g.degenerate,
      });
    }
  }

  namesBox.checked = state.showNames;
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showNames", namesBox.checked);
    render();
  });
  hintBox.checked = state.showHint;
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "showHint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();

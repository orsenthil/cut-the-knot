"use strict";

/*
 * Two Homotheties in a Parallelogram — drawing and input only; all of the
 * geometry is in two-homotheties-in-para-core.js. The board holds the
 * parallelogram ABCD, the diagonal BD with point M on it, the lines through
 * M parallel to the sides meeting AD at N and CD at P, the little
 * parallelogram NMPD in the corner at D, and — while the slide runs or has
 * finished — the copy sliding to A as ATUS with U marked on the diagonal
 * AC. The four corners slide sideways only; M slides along the line BD and
 * can be dragged past either end, which hides the small copy and switches
 * the slide button off. Every SVG object is created once and only updated
 * on a redraw, so a handle keeps keyboard focus while the picture moves.
 */

(function () {
  const Core = TwoHomothetiesInParaCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const slideBtn = document.getElementById("slideBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let timer = null;

  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const smallFill = board.polygon([state.A, state.A, state.A, state.A], "small-fill", fills);
  const slidFill = board.polygon([state.A, state.A, state.A, state.A], "slid-fill", fills);
  const innerMN = board.segment(state.A, state.A, "inner", lines);
  const innerMP = board.segment(state.A, state.A, "inner", lines);
  const outline = board.polygon([state.A, state.B, state.C, state.D], "outline", lines);
  const diagBD = board.segment(state.A, state.C, "diagonal", lines);
  const diagAC = board.segment(state.A, state.C, "diagonal landed-diag", lines);
  const nDot = board.point(state.A, "side-point", 4, dots);
  const pDot = board.point(state.A, "side-point", 4, dots);
  const uDot = board.point(state.A, "landed-dot", 7, dots);

  const labelOffsets = {
    A: [-16, 20], B: [8, 20], C: [8, -9], D: [-17, -9],
    M: [10, -9], N: [-17, 8], P: [9, -9],
    S: [-16, 16], T: [-7, 21], U: [10, -9],
  };
  const labelFor = {};
  for (const key of Object.keys(labelOffsets)) {
    labelFor[key] = board.label(state.A, key, "point-label",
      labelOffsets[key][0], labelOffsets[key][1], labels);
  }

  const clampPoint = (p) => ({
    x: Core.clamp(p.x, Core.EDGE, Core.WIDTH - Core.EDGE),
    y: Core.clamp(p.y, Core.EDGE, Core.HEIGHT - Core.EDGE),
  });

  function stopTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function move(name, p) {
    stopTimer(); // dragging during a slide abandons it, as in the applet
    state = Core.movePoint(state, name, p);
    render();
  }

  const handles = {};
  for (const key of ["A", "B", "C", "D"]) {
    handles[key] = board.handle(key, state[key], {
      step: 4, shift: 12, r: 9, layer: top, clamp: clampPoint,
      label: `Corner ${key}. Drag it sideways, or focus it and use the left and right arrow keys to slide it along its row.`,
      onMove: (p, name) => move(name, p),
    });
  }
  handles.M = board.handle("M", Core.compute(state).M, {
    step: 4, shift: 12, r: 9, layer: top, clamp: clampPoint,
    label: "Point M on diagonal BD. Drag it along the diagonal, or focus it and use the arrow keys to move it.",
    onMove: (p, name) => move(name, p),
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ShowNames in the applet only labels a point when it is not crowded
     by its neighbours; the landed S, T and U appear once the slide ends. */
  function labelShown(g, key) {
    if (!state.showNames) return false;
    const far = (a, b) => Core.dist(a, b) > 10;
    if (key === "A" || key === "D") return true;
    if (key === "B") return far(g.A, g.B);
    if (key === "C") return far(g.C, g.D);
    if (key === "M") return far(g.B, g.M) && far(g.D, g.M);
    if (key === "N") return g.finiteN && !g.noDraw && far(g.M, g.N) && far(g.A, g.N) && far(g.D, g.N);
    if (key === "P") return g.finiteP && !g.noDraw && far(g.M, g.P) && far(g.D, g.P) && far(g.C, g.P);
    if (key === "S" || key === "T" || key === "U") return !!(g.slid && g.slid.done);
    return false;
  }

  function render() {
    const g = Core.compute(state);

    for (const key of ["A", "B", "C", "D"]) handles[key].set(g[key]);
    if (g.finiteM) handles.M.set(g.M);

    const drawInner = !g.noDraw && g.finite;
    smallFill.set([g.N, g.M, g.P, g.D]).show(drawInner);
    innerMN.set(g.M, g.N).show(drawInner && g.finiteN);
    innerMP.set(g.M, g.P).show(drawInner && g.finiteP);
    if (g.finiteN) nDot.set(g.N);
    if (g.finiteP) pDot.set(g.P);
    nDot.show(drawInner && g.finiteN);
    pDot.show(drawInner && g.finiteP);

    outline.set([g.A, g.B, g.C, g.D]);
    diagBD.set(g.B, g.D).show(true);
    const landedDone = !!(g.slid && g.slid.done);
    diagAC.set(g.A, g.C).show(landedDone);

    if (g.slid) {
      slidFill.set(g.slid.points).show(true);
    } else {
      slidFill.show(false);
    }
    if (landedDone) uDot.set(g.slid.U).show(true);
    else uDot.show(false);

    const at = { A: g.A, B: g.B, C: g.C, D: g.D, M: g.M, N: g.N, P: g.P };
    if (g.slid) { at.S = g.slid.S; at.T = g.slid.T; at.U = g.slid.U; }
    for (const key of Object.keys(labelFor)) {
      const p = at[key];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) labelFor[key].set(p);
      labelFor[key].show(labelShown(g, key));
    }

    slideBtn.disabled = !g.slideEnabled;

    say(Core.describe(state), state.explored ? "done" : null);

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, M: g.M,
        N: g.finiteN ? g.N : null, P: g.finiteP ? g.P : null,
        coef: state.coef, showNames: state.showNames, noDraw: g.noDraw,
        slide: g.slid ? { t: g.slid.t, done: g.slid.done } : null,
        landedU: g.landed ? g.landed.U : null,
      });
    }
  }

  function startSlide() {
    if (timer !== null) return; // already sliding
    const next = Core.startSlide(state);
    if (next === state) { render(); return; } // M is off BD: button is off
    state = next;
    render();
    const reduced = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      state = Core.slideFinish(state);
      render();
      return;
    }
    timer = setInterval(() => {
      state = Core.slideStep(state);
      render();
      const g = Core.compute(state);
      if (!g.slid || g.slid.done) stopTimer();
    }, 20);
  }

  slideBtn.addEventListener("click", startSlide);
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showNames", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    stopTimer();
    state = Core.reset(state);
    namesBox.checked = state.showNames;
    render();
  });

  namesBox.checked = state.showNames;

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();

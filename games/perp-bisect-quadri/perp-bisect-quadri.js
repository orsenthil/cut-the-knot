"use strict";

/*
 * The page for Quadrilaterals Formed by Perpendicular Bisectors: drawing and
 * input only. The geometry lives in perp-bisect-quadri-core.js. Four focusable
 * handles A, B, C, D sit on a 400 by 300 board; the bisectors of the sides,
 * the first pair of circumcircles, the two iterates and their diagonals are
 * rebuilt from the saved state on every redraw. There is no win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = PerpBisectQuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    main: board.layer("main"),
    one: board.layer("one"),
    two: board.layer("two"),
    diagonals: board.layer("diagonals"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker, in one place for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const mainPoly = board.polygon(state.poly || [state.A, state.B, state.C, state.D], "main-poly", layers.main);
  const bisectors = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "bisector", layers.guides));
  const circles = [0, 1].map(() => board.circle(state.A, 1, "circ", layers.circles));
  const mainDiagonal = board.line(state.B, state.D, "diagonal-main", layers.diagonals);
  const onePoly = board.polygon([state.A, state.B, state.C, state.D], "iterate-one", layers.one);
  const twoPoly = board.polygon([state.A, state.B, state.C, state.D], "iterate-two", layers.two);
  const oneDiagonal = board.line(state.A, state.B, "diagonal-one", layers.diagonals);
  const twoDiagonal = board.line(state.A, state.B, "diagonal-two", layers.diagonals);
  const oneDots = [0, 1, 2, 3].map(() => board.point(state.A, "vertex-one", 5, layers.dots));
  const twoDots = [0, 1, 2, 3].map(() => board.point(state.A, "vertex-two", 5, layers.dots));

  const offsets = {
    A: [-15, -10], B: [7, -10], C: [7, -10], D: [-15, 20],
    "A₁": [-16, -8], "B₁": [7, -8], "C₁": [7, -8], "D₁": [-16, 18],
    "A₂": [-16, -8], "B₂": [7, -8], "C₂": [7, -8], "D₂": [-16, 18],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        which + " moved to (" + Math.round(p.x) + ", " + Math.round(p.y) + "). Watch the new corners follow."),
    });
  }

  const buttons = {
    names: document.getElementById("namesBtn"),
    bisectors: document.getElementById("bisectorsBtn"),
    circles: document.getElementById("circlesBtn"),
    diagonals: document.getElementById("diagonalsBtn"),
  };
  const iterButtons = {
    1: document.getElementById("oneIterBtn"),
    2: document.getElementById("twoIterBtn"),
  };

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= state.width + 20 && p.y >= -20 && p.y <= state.height + 20;
  }

  function labelAt(name, p, show) {
    labels[name].set(visible(p) ? p : state.A).show(show && visible(p));
  }

  function draw() {
    const g = Core.compute(state);
    const P = [state.A, state.B, state.C, state.D];

    mainPoly.set(P);
    bisectors.forEach((line, i) => line.set(g.bis0[i].a, g.bis0[i].b).show(state.bisectors));
    circles.forEach((circle, i) => circle.set(g.circles[i].c, g.circles[i].r)
      .show(state.circles && Core.finite(g.circles[i].c) && Number.isFinite(g.circles[i].r)));
    mainDiagonal.set(g.diagonals.main[0], g.diagonals.main[1]).show(state.diagonals);

    onePoly.set(g.P1 || P).show(!!g.P1);
    oneDiagonal.set(g.diagonals.one ? g.diagonals.one[0] : P[0], g.diagonals.one ? g.diagonals.one[1] : P[1])
      .show(state.diagonals && !!g.diagonals.one);
    oneDots.forEach((dot, i) => dot.set(g.P1 ? g.P1[i] : P[0]).show(!!g.P1 && visible(g.P1 ? g.P1[i] : P[0])));

    twoPoly.set(g.P2 || P).show(state.K === 2 && !!g.P2);
    twoDiagonal.set(g.diagonals.two ? g.diagonals.two[0] : P[0], g.diagonals.two ? g.diagonals.two[1] : P[1])
      .show(state.K === 2 && state.diagonals && !!g.diagonals.two);
    twoDots.forEach((dot, i) => dot.set(g.P2 ? g.P2[i] : P[0])
      .show(state.K === 2 && !!g.P2 && visible(g.P2 ? g.P2[i] : P[0])));

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labelAt(name, state[name], state.names);
    }
    const names = ["A₁", "B₁", "C₁", "D₁"];
    const names2 = ["A₂", "B₂", "C₂", "D₂"];
    names.forEach((name, i) => {
      if (g.P1) labelAt(name, g.P1[i], state.names);
      else labels[name].show(false);
    });
    names2.forEach((name, i) => {
      if (g.P2 && state.K === 2) labelAt(name, g.P2[i], state.names);
      else labels[name].show(false);
    });
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g.P1) {
      return "The new corners have run off the picture because two bisectors are parallel. Drag a corner to bring them back.";
    }
    if (state.K === 2 && !g.P2) {
      return "The second set of bisectors is parallel, so the second copy cannot be drawn here. Drag a corner to bring it back.";
    }
    if (state.K === 2) {
      const r = g.ratios[0];
      const kind = r < 0 ? "through a centre, turned halfway round" : "in the same direction";
      return "A₂B₂C₂D₂ has the same shape as ABCD: all four sides are parallel and about " +
        Math.abs(r).toFixed(2) + " times as long, " + kind + ".";
    }
    return "A₁B₁C₁D₁ is drawn from the four side bisectors. Switch to two iterates to see the copy that matches ABCD.";
  }

  function updateButtons() {
    for (const name of Object.keys(buttons)) {
      buttons[name].setAttribute("aria-pressed", String(state[name]));
    }
    for (const k of [1, 2]) {
      iterButtons[k].setAttribute("aria-pressed", String(state.K === k));
    }
  }

  /** Redraw, speak the picture and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not allowed here; try another spot on the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const noteFor = {
    names: (on) => on ? "Names are on: the old and new corners are labelled." : "Names are off: only the outlines are shown.",
    bisectors: (on) => on ? "Bisectors are on: the dashed lines cut each side in half at right angles." : "Bisectors are off: they are hidden.",
    circles: (on) => on ? "Circles are on: the two circles through A, B, D and B, C, D are drawn." : "Circles are off: they are hidden.",
    diagonals: (on) => on ? "Diagonals are on: BD, A₁C₁ and B₂D₂ are drawn." : "Diagonals are off: they are hidden.",
  };
  for (const name of Object.keys(buttons)) {
    buttons[name].addEventListener("click", () => {
      const value = !state[name];
      apply({ type: "option", name, value }, noteFor[name](value));
    });
  }
  for (const k of [1, 2]) {
    iterButtons[k].addEventListener("click", () =>
      apply({ type: "iterate", value: k }, k === 1
        ? "One iterate: only A₁B₁C₁D₁ is drawn."
        : "Two iterates: A₂B₂C₂D₂ is drawn too, with the same shape as ABCD."));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting quadrilateral. Your switches and iterate choice stay as they were."));

  // The SVG classes use the site's colour tokens; redrawing on a theme flip
  // keeps the saved state and the focus on a handle in sync anyway.
  board.onTheme(() => draw());
  render();
})();

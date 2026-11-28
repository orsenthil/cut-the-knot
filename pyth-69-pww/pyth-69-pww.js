"use strict";

/*
 * The page for Pythagoras' Theorem Solely By Sliding: drawing and input only.
 * pyth-69-pww-core.js holds the right-triangle construction and the three
 * sliding copies; this file turns that plain data into SVG and lets the player
 * drag A, B and C or press Move. Show names and Complete mirror the applet's
 * checkbox and parameter. There is no win or loss: the picture is explored
 * after the first change, and the page adds a Reset button for a fresh start.
 */

(function () {
  const Core = Pyth69PWWCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    squares: board.layer("squares"),
    ghost: board.layer("ghost"),
    frame: board.layer("frame"),
    triangles: board.layer("triangles"),
    dots: board.layer("dots"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let animationToken = 0;

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The applet's a(double) rounds every vertex to an integer pixel; Java's
  // Math.round(NaN) is 0, which is what a collapsed construction draws.
  const px = (p) => Core.finite(p)
    ? { x: Math.round(p.x), y: Math.round(p.y) }
    : { x: 0, y: 0 };
  const blank = [state.A, state.B, state.C];

  const legSquares = [0, 1].map(() => board.polygon(blank, "leg-square", layers.squares));
  const hypSquare = board.polygon(blank, "hyp-square", layers.squares);
  const ghostEdges = [0, 1].map(() => board.line(state.A, state.B, "ghost-edge", layers.ghost));
  const frameEdges = [0, 1, 2, 3, 4].map(() => board.line(state.A, state.B, "frame-line", layers.frame));
  const triangles = Core.TRIANGLE_NAMES.map((name) =>
    board.polygon(blank, "slide-tri tri-" + name, layers.triangles));
  const frameDots = [0, 1, 2].map(() => board.point(state.A, "frame-dot", 4, layers.dots));
  const rightMark = board.rightAngle(state.C, state.A, state.B, 13, "right-mark", layers.marks);
  const labels = ["A", "B", "C"].map((name) =>
    board.label(state.A, name, "point-label", -15, -10, layers.labels));

  /** C rides on the applet's circumcircle; A and B stay inside the canvas. */
  function clampHandle(q, name) {
    if (name === "C") {
      const circle = Core.circumcircle(state.A, state.B, state.C);
      if (circle && circle.radius > 0) {
        const u = Core.sub(q, circle.centre);
        const len = Math.hypot(u.x, u.y);
        if (len > 0) {
          return Core.add(circle.centre, Core.mul(u, circle.radius / len));
        }
      }
    }
    return Core.clampPoint(q) || state[name];
  }

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => clampHandle(q, which),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.geometry(state);
    const bad = g.noDraw || !Core.finite(state.C);
    const shown = state.running && state.anim
      ? Core.slideAt(state.anim, state.step)
      : Core.triangleSet(state, state.moveIn).map((t) => t.V);

    legSquares[0].set([state.C, state.A, g.Cp, g.Bq].map(px)).show(!bad);
    legSquares[1].set([state.C, state.B, g.Cq, g.Aq].map(px)).show(!bad);
    hypSquare.set([state.A, state.B, g.Ap, g.Bp].map(px)).show(!bad);

    const frame = [state.A, state.B, g.Cq, g.Mq, g.Cp].map(px);
    frameEdges.forEach((edge, i) => {
      edge.set(frame[i], frame[(i + 1) % 5]).show(!bad && Core.finite(g.Mq));
    });
    ghostEdges[0].set(px(state.A), px(state.C)).show(!bad && (state.running || !state.moveIn));
    ghostEdges[1].set(px(state.C), px(state.B)).show(!bad && (state.running || !state.moveIn));

    // When Complete=1 the applet fills the other half of the A-C-B rectangle
    // in blue instead of the triangle at C; show both halves here for clarity.
    triangles.forEach((tri, i) => {
      tri.set((state.complete && i === 2 ? [state.A, state.B, g.Cr] : shown[i]).map(px)).show(!bad);
    });
    [g.Mq, g.Cp, g.Cq].forEach((p, i) => frameDots[i].set(px(p)).show(!bad && Core.finite(g.Mq)));
    rightMark.set(px(state.C), px(state.A), px(state.B), 13).show(!bad);

    labels.forEach((label, i) => {
      const name = ["A", "B", "C"][i];
      label.set(px(state[name]), name, -15, -10).show(state.showNames);
    });
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    if (Core.geometry(state).noDraw || !Core.finite(state.C)) {
      return "Please reload the applet: the triangle collapsed and the construction cannot be drawn.";
    }
    const f = Core.facts(state);
    const where = state.moveIn ? "back by the two shorter sides and the hypotenuse" : "out to the far edges";
    return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) + ", c = " + f.c.toFixed(1) +
      ". The yellow, pink and blue triangles slid " + where +
      "; each kept its shape, so the same three copies fit either frame." +
      (state.showNames ? " Names are on." : "") +
      (state.complete ? " Complete view: the other half of the rectangle is blue." : "");
  }

  function updateButtons() {
    document.getElementById("namesBox").checked = state.showNames;
    document.getElementById("completeBox").checked = state.complete;
    const move = document.getElementById("moveBtn");
    move.disabled = state.running;
    move.textContent = state.running ? "Sliding…" : "Move";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(message) {
    draw();
    updateButtons();
    say(message || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available just now.");
      return false;
    }
    animationToken++;
    state = next;
    render(message);
    return true;
  }

  /** Move starts a slide; every animation frame is one core tick. */
  function pressMove() {
    if (state.running) return;
    const next = Core.move(state, { type: "move" });
    if (!next) return;
    state = next;
    const token = ++animationToken;
    render("Move: the three coloured triangles are sliding; watch their shapes stay the same.");
    const finish = () => render(state.moveIn
      ? "The three triangles slid back: the two leg squares and the three copies fill the frame."
      : "The three triangles slid out: the hypotenuse square and the same three copies fill the frame.");
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let guard = 0;
      while (state.running && guard++ < 1000) state = Core.move(state, { type: "tick" });
      finish();
      return;
    }
    const frame = () => {
      if (token !== animationToken || !state.running) return;
      state = Core.move(state, { type: "tick" });
      render();
      if (state.running) window.requestAnimationFrame(frame);
      else finish();
    };
    window.requestAnimationFrame(frame);
  }

  document.getElementById("moveBtn").addEventListener("click", pressMove);
  document.getElementById("namesBox").addEventListener("change", (e) =>
    apply({ type: "toggle", option: "showNames" },
      e.target.checked ? "Point names are on." : "Point names are off."));
  document.getElementById("completeBox").addEventListener("change", (e) =>
    apply({ type: "toggle", option: "complete" },
      e.target.checked
        ? "Complete: a fresh triangle with the other half of the rectangle in blue."
        : "Back to the opening triangle; the blue half is hidden."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle; your switches stay as they are."));

  // As in the applet, pressing the empty canvas stops a slide in progress.
  board.root.addEventListener("pointerdown", (e) => {
    if (!e.target.closest || !e.target.closest(".geom-handle")) {
      if (state.running) apply({ type: "stop" }, "Sliding stopped. Press Move to start again.");
    }
  });

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();

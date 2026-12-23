"use strict";

/*
 * The page for Parallel Chords II: drawing and input only; the construction is
 * in parallel-chords-2-core.js. Four focusable handles A, B, C and D drive the
 * picture. Moving D sweeps circles through the fixed B and C and leaves the
 * latest ten chords PQ behind; moving a triangle vertex clears the trail, as
 * the applet does. There is no win or loss: the picture counts as explored
 * after the first change.
 */

(function () {
  const Core = ParallelChords2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    sides: board.layer("sides"),
    history: board.layer("history"),
    chord: board.layer("chord"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const coaxal = board.circle(state.D, 1, "coaxal-circle", layers.circle);
  const base = board.line(state.B, state.C, "base-line", layers.sides);
  const sides = [0, 1].map(() => board.line(state.A, state.B, "side-line", layers.sides));
  const trails = Array.from({ length: Core.MAX_LINES }, () =>
    board.line(state.A, state.B, "history-line", layers.history));
  const chord = board.line(state.A, state.B, "chord-line", layers.chord);
  const dots = ["P", "Q"].map(() => board.point(state.A, "intersection-dot", 6, layers.chord));
  const labels = {};
  const offsets = { A: [-18, -12], B: [-20, 24], C: [8, 24], P: [-22, -12], Q: [8, -12] };
  for (const name of ["A", "B", "C", "P", "Q"]) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 3,
      shift: 5,
      layer: layers.handles,
      clamp: (q) => Core.clampPoint(q),
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    const show = g.chord.stale && state.last ? state.last : g.chord;

    const c = g.circle;
    const goodCircle = Core.finite(c) && Number.isFinite(c.r) && c.r > 0 &&
      c.r < 10 * Core.WIDTH;
    // Never write NaN into an SVG attribute, even for a hidden shape: the
    // browser reports that as a console error.
    if (goodCircle) coaxal.set(c, c.r);
    coaxal.show(goodCircle);
    base.set(state.B, state.C);
    sides[0].set(state.A, state.B);
    sides[1].set(state.A, state.C);

    const history = state.history;
    trails.forEach((line, i) => {
      const item = history[i];
      line.set(item ? item.a : state.A, item ? item.b : state.B);
      line.show(!!item && Core.finite(item.a) && Core.finite(item.b));
      line.node.style.opacity = String(0.2 + (0.55 * i) / Math.max(1, Core.MAX_LINES - 1));
    });

    const goodChord = !show.nan && !show.stale && Core.finite(show.a) && Core.finite(show.b);
    if (goodChord) {
      chord.set(show.a, show.b);
      dots[0].set(show.a);
      dots[1].set(show.b);
    }
    chord.show(goodChord);
    dots[0].show(goodChord && visible(show.a));
    dots[1].show(goodChord && visible(show.b));

    for (const name of ["A", "B", "C", "P", "Q"]) {
      const at = name === "P" ? show.a : name === "Q" ? show.b : state[name];
      const on = state.showNames && Core.finite(at) && visible(at) &&
        (name === "P" || name === "Q" ? goodChord : true);
      if (on) labels[name].set(at);
      labels[name].show(on);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  /** Say in words what is on the board, including the shared slope. */
  function statusText() {
    const g = Core.compute(state);
    const show = g.chord.stale && state.last ? state.last : g.chord;
    if (show.nan && show.stale) {
      return "P and Q are less than one pixel apart. Move D further away to draw a new chord.";
    }
    if (show.nan) {
      return "B, C and D line up, so no circle passes through all three. Move D off that line.";
    }
    const dx = show.b.x - show.a.x, dy = show.b.y - show.a.y;
    const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
    const slope = Math.round(degrees);
    const older = Math.max(0, state.history.length - 1);
    return "Circle through B, C and D: PQ is about " + slope +
      "° from horizontal, parallel to the " + older + " earlier chord" +
      (older === 1 ? "" : "s") + ". Move D to add another.";
  }

  function updateButtons() {
    const btn = document.getElementById("namesBtn");
    btn.setAttribute("aria-pressed", String(state.showNames));
    btn.textContent = state.showNames ? "Hide names" : "Show names";
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        showNames: state.showNames, chords: state.history.length,
      });
    }
  }

  /** Apply one core move; a refused move leaves the picture alone. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be moved there; try a place inside the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "names", value: !state.showNames },
      state.showNames ? "Names hidden; the chords stay where they were."
        : "Names A, B, C, P and Q are back on the picture."));
  document.getElementById("clearBtn").addEventListener("click", () =>
    apply({ type: "clear" }, "Old chords cleared; the circle and the newest chord stay."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh triangle and fourth point: the parallel chords start again."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();

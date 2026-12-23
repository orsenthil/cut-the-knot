"use strict";

/*
 * The page for Pascal Iterations: drawing and input only. The circle-line
 * construction, the P,Q,R,P,Q,R order, the two pixel thresholds and the
 * Show names option all live in pascal-iterations-core.js.
 *
 * Four focusable handles P, Q, R and X can be dragged or moved with the arrow
 * keys (Shift for bigger steps). X is kept on the circle, P, Q and R can move
 * anywhere on the board. Every SVG object is created once and only updated on
 * a redraw, so keyboard focus stays on the handle that moved. There is no win
 * or loss: the picture counts as explored after the first change, and gets a
 * special message when X comes back to A.
 */

(function () {
  const Core = PascalIterationsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: circle and Pascal line, chords, dots, names, handles. */
  const layers = {
    guides: board.layer("guides"),
    chords: board.layer("chords"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  /* "done" is how the record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circle = board.circle(state.center, state.radius, "guide-circle", layers.guides);
  const pqrLine = board.line(state.P, state.Q, "pqr-line", layers.guides);

  /* The applet draws X joined to each following point, six chords in all. */
  const links = [];
  const dots = [];
  for (let i = 0; i < 6; i++) {
    links.push(board.segment(state.X, state.X, "chain-link", layers.chords));
    dots.push(board.point(state.X, "chain-dot", 4, layers.dots));
  }

  const offsets = {
    A: [-20, -11], "B'": [7, -11], C: [8, 18], "A'": [-27, 18],
    B: [8, -11], "C'": [8, 18], X: [11, 20],
  };
  const labels = {};
  for (const name of Core.NAMES) {
    labels[name] = board.label(state.X, name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }
  const fixed = {};
  for (const name of ["P", "Q", "R"]) {
    fixed[name] = board.label(state[name], name, "point-label fixed-label",
      -7, -15, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle move-handle" + (name === "X" ? " x-handle" : ""),
      layer: layers.handles,
      // The page calls the movable starting point A; the applet's field is X.
      label: `Point ${name === "X" ? "A" : name}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
      clamp: (p, which) => Core.clampPoint(p, which),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Redraw every object from the position; never rebuild a focused handle. */
  function draw() {
    const out = Core.compute(state);
    const pts = out.points;
    circle.set(state.center, state.radius);
    pqrLine.set(state.P, state.Q).show(out.finished);

    for (let i = 0; i < 6; i++) {
      links[i].set(pts[i], pts[i + 1]);
      links[i].node.setAttribute("class", i === 5 ? "chain-link chain-last" : "chain-link");
      dots[i].set(pts[i + 1]);
      dots[i].node.setAttribute("class", i === 5 ? "chain-dot chain-final" : "chain-dot");
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    for (const name of ["P", "Q", "R"]) fixed[name].set(state[name]);

    for (let i = 0; i < Core.NAMES.length; i++) {
      const name = Core.NAMES[i];
      const label = labels[name];
      label.set(pts[i], out.finished && i === 6 ? "A = X" : name);
      label.show(state.showNames && (i !== 6 || !out.finished));
    }
    for (const name of ["P", "Q", "R"]) fixed[name].show(state.showNames);
  }

  /** Redraw, speak the picture and save plain board data for the record. */
  function render() {
    draw();
    namesBox.checked = state.showNames;
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  namesBox.addEventListener("change", () => apply({ type: "showNames", value: namesBox.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  // Theme flips are only CSS here, but the saved position is refreshed too.
  board.onTheme(render);
  render();
})();

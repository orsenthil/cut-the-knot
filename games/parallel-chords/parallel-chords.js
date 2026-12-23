"use strict";

/*
 * The page for Parallel Chords: drawing and input only. All the geometry is in
 * parallel-chords-core.js. Six focusable handles ride on the circle; dragging
 * A or B moves D, and dragging C or D moves B, while "hold chords parallel" is
 * ticked. The three switches reproduce the applet's checkboxes; the hint shows
 * the equal inscribed angles from the page's proof. There is no win or loss:
 * the picture counts as explored after the first change.
 */

(function () {
  const Core = ParallelChordsCore;
  const statusEl = document.getElementById("status");
  const holdBox = document.getElementById("hold");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const board = Geom.board("board");

  let state = Core.start();

  const layers = {
    guides: board.layer("guides"),
    chords: board.layer("chords"),
    crossings: board.layer("crossings"),
    angles: board.layer("angles"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const circle = board.circle(Core.CENTRE, Core.RADIUS, "circle", layers.guides);
  const joins = ["AQ", "CQ", "BP", "DP"].map(() => board.line(state.A, state.Q, "join-line", layers.guides));
  const chords = [0, 1].map(() => board.line(state.A, state.B, "chord", layers.chords));
  const xyLine = board.line(state.A, state.B, "xy-line", layers.chords);
  const xDot = board.point(state.A, "cross-dot", 5, layers.crossings);
  const yDot = board.point(state.A, "cross-dot", 5, layers.crossings);
  const zDot = board.point(state.A, "z-dot", 4, layers.crossings);
  const hintAngles = [
    board.angleArc(state.Q, state.A, state.C, 15, "hint-arc", layers.angles),
    board.angleArc(state.P, state.B, state.D, 19, "hint-arc", layers.angles),
    board.angleArc(state.Q, state.C, state.P, 13, "hint-arc", layers.angles),
    board.angleArc(state.D, state.C, state.P, 17, "hint-arc", layers.angles),
    board.angleArc(state.P, state.P, state.P, 11, "hint-arc", layers.angles),
  ];

  const offsets = {
    A: [-16, -9], B: [7, -9], C: [-17, -9],
    D: [7, -9], P: [-16, 20], Q: [7, 20],
    X: [8, -8], Y: [8, -8], Z: [8, -8],
  };
  const labels = {};
  for (const name of [...Core.HANDLES, "X", "Y", "Z"]) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 2,
      shift: 5,
      layer: layers.handles,
      cls: "geom-handle chord-handle",
      label: "Point " + name + " on the circle. Drag it, or focus it and use the arrow keys to move it around the circle.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= Core.WIDTH + 20 &&
      p.y >= -20 && p.y <= Core.HEIGHT + 20;
  }

  /** A hidden SVG shape still needs valid attributes, so never set NaN. */
  const safe = (p) => (Core.finite(p) ? p : state.A);

  function draw() {
    const g = Core.compute(state);
    circle.set(Core.CENTRE, Core.RADIUS);
    const joinEnds = [[state.A, state.Q], [state.C, state.Q], [state.B, state.P], [state.D, state.P]];
    joins.forEach((line, i) => line.set(joinEnds[i][0], joinEnds[i][1]));
    chords[0].set(g.AB.a, g.AB.b);
    chords[1].set(g.CD.a, g.CD.b);
    xyLine.set(safe(g.XY.a), safe(g.XY.b)).show(!g.xNan && !g.yNan);

    xDot.set(safe(g.X)).show(visible(g.X));
    yDot.set(safe(g.Y)).show(visible(g.Y));
    zDot.set(safe(g.Z)).show(visible(g.Z));
    labels.X.set(safe(g.X)).show(state.names && visible(g.X));
    labels.Y.set(safe(g.Y)).show(state.names && visible(g.Y));
    labels.Z.set(safe(g.Z)).show(state.names && visible(g.Z));
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(state.names);
    }

    const arcs = [
      [state.Q, state.A, state.C],
      [state.P, state.B, state.D],
      [state.Q, state.C, state.P],
      [state.D, state.C, state.P],
      [g.Y, g.X, state.P],
    ];
    hintAngles.forEach((arc, i) => {
      const [v, p, q] = arcs[i];
      const on = state.hint && Core.finite(v) && Core.finite(p) && Core.finite(q) &&
        visible(v) && visible(p) && visible(q);
      if (on) arc.set(v, p, q, [15, 19, 13, 17, 11][i]);
      arc.show(on);
    });
  }

  /** A short, spoken description of the picture for the status line. */
  function describe() {
    if (state.hint) {
      return "Hint: equal arcs give angle AQC = angle BPD; P, Q, X, Y lie on one circle, so XY is parallel to the chords.";
    }
    if (!state.hold) {
      return "The chords move freely. Z is where AB meets CD; Z, X and Y lie on one straight line.";
    }
    if (!state.explored) {
      return "AB and CD are parallel. Drag a point or press Reset to explore the three crossings X and Y.";
    }
    const g = Core.compute(state);
    if (g.xNan || g.yNan) {
      return "Two of the joining lines now run in the same direction, so a crossing has gone off the board.";
    }
    return "AB and CD are parallel, and the new line XY is parallel to both of them.";
  }

  function syncOptions() {
    holdBox.checked = state.hold;
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    hintBox.disabled = !state.hold;
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    syncOptions();
    say(note || describe(), Core.result(state));
    window.Track.state({
      A: state.A, B: state.B, C: state.C, D: state.D, P: state.P, Q: state.Q,
      X: Core.compute(state).X, Y: Core.compute(state).Y, Z: Core.compute(state).Z,
      options: { hold: state.hold, names: state.names, hint: state.hint },
    });
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That spot cannot be reached; the last good picture stays.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  holdBox.addEventListener("change", () =>
    apply({ type: "option", key: "hold", value: holdBox.checked },
      holdBox.checked
        ? "The chords are locked parallel again; the hint is available."
        : "The chords are free. Z appears where AB meets CD, and Z, X, Y line up."));
  namesBox.addEventListener("change", () =>
    apply({ type: "option", key: "names", value: namesBox.checked }));
  hintBox.addEventListener("change", () =>
    apply({ type: "option", key: "hint", value: hintBox.checked }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "New picture: AB and CD are parallel again, and XY is parallel too."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();

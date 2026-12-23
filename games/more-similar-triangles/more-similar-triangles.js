"use strict";

/*
 * The page for More Similar Triangles: drawing and input only. All the
 * geometry and all the drag rules live in more-similar-triangles-core.js.
 * The stage is the Java canvas's own 500 by 500 square, drawn as an SVG:
 * A, B, C on one line, the two directly similar triangles in outline, and
 * the opposite-orientation triangle X'Y'Z' in green. Six focusable Geom
 * handles reproduce the old blue dots; nothing can be won or lost.
 */

(function () {
  const Core = MoreSimilarTrianglesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start({});

  /**
   * Shows the line under the board. `kind` is "win", "lose", "done" or nothing;
   * those three classes tell the player's record that a play has ended. This
   * is an illustration, so no kind is ever passed.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order: the base line and guides, the two given triangles, the
   * opposite triangle, angle marks, labels and finally the draggable dots. */
  const guides = board.layer("guides");
  const links = board.layer("links");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const baseLine = board.line(state.A, state.C, "base-line", guides);
  const bxLine = board.line(state.B, state.X, "guide-line", links);
  const byLine = board.line(state.B, state.Y, "guide-line", links);
  const xyLine = board.segment(state.X, state.Y, "xy-line", links);
  const abx = board.polygon([state.A, state.B, state.X], "tri-abx", shapes);
  const bcy = board.polygon([state.B, state.C, state.Y], "tri-bcy", shapes);
  const prime = board.polygon([state.XP, state.YP, state.ZP], "tri-prime", shapes);
  const yDot = board.point(state.Y, "computed-dot", 5, marks);
  const zPrimeDot = board.point(state.ZP, "prime-dot", 8, marks);

  const nameLabels = {
    A: board.label(state.A, "A", "pt-label", -18, -12, labels),
    B: board.label(state.B, "B", "pt-label", -6, 25, labels),
    C: board.label(state.C, "C", "pt-label", -5, 25, labels),
    X: board.label(state.X, "X", "pt-label", -16, -14, labels),
    Y: board.label(state.Y, "Y", "pt-label", -16, -14, labels),
    XP: board.label(state.XP, "X′", "pt-label", -20, -14, labels),
    YP: board.label(state.YP, "Y′", "pt-label", -20, 25, labels),
    ZP: board.label(state.ZP, "Z′", "prime-label", -20, -14, labels),
  };

  /* The old Show hint box put the same three angle marks on each triangle. */
  const hints = [
    [state.X, state.A, state.B, 30], [state.A, state.B, state.X, 25],
    [state.B, state.A, state.X, 25], [state.Y, state.B, state.C, 30],
    [state.B, state.C, state.Y, 25], [state.C, state.B, state.Y, 25],
    [state.B, state.X, state.Y, 30], [state.ZP, state.XP, state.YP, 30],
    [state.YP, state.XP, state.ZP, 25], [state.XP, state.YP, state.ZP, 25],
  ].map(([v, p, q, r]) => board.angleArc(v, p, q, r, "hint-arc", marks));

  const clamp = (p) => ({
    x: Geom.clamp(p.x, 16, state.width - 16),
    y: Geom.clamp(p.y, 16, state.height - 16),
  });
  const spoken = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const inside = (p) => p.x >= 16 && p.x <= state.width - 16 &&
    p.y >= 16 && p.y <= state.height - 16;

  function handle(name, label) {
    return board.handle(name, state[name], {
      r: 16, step: 4, shift: 4, cls: "geom-handle", layer: tops,
      label: label + " Drag it, or focus it and use the arrow keys to move it.",
      describe: spoken,
      clamp: clamp,
      onMove: (p) => {
        let next = Core.move(state, name, clamp(p));
        /* X' and Y' are projected onto infinite lines; bring the projected
         * point back into the frame as well, so no handle can be lost. */
        for (let k = 0; k < 2 && !inside(next[name]); k++) {
          next = Core.move(state, name, clamp(next[name]));
        }
        state = next;
        render();
      },
    });
  }

  const handles = {
    A: handle("A", "Point A, one of the three dots on the straight line. Its move carries B and C with it."),
    B: handle("B", "Point B, the shared corner of the two given triangles."),
    C: handle("C", "Point C, the far dot on the straight line."),
    X: handle("X", "Point X, the free corner of triangle A B X."),
    XP: handle("XP", "Point X prime, which slides along the line B X."),
    YP: handle("YP", "Point Y prime, which slides along the line B Y."),
  };

  function render() {
    baseLine.set(state.A, state.C);
    bxLine.set(state.B, state.X);
    byLine.set(state.B, state.Y);
    abx.set([state.A, state.B, state.X]);
    xyLine.set(state.X, state.Y);
    bcy.set([state.B, state.C, state.Y]);
    bcy.show(state.hasY);
    xyLine.show(state.hasY);
    yDot.set(state.Y);
    yDot.show(state.hasY);
    prime.set([state.XP, state.YP, state.ZP]);
    prime.show(state.complete);
    zPrimeDot.set(state.ZP);
    zPrimeDot.show(state.complete);

    Object.keys(handles).forEach((name) => handles[name].set(state[name]));
    nameLabels.A.set(state.A, "A");
    nameLabels.B.set(state.B, "B");
    nameLabels.C.set(state.C, "C");
    nameLabels.X.set(state.X, "X");
    nameLabels.Y.set(state.Y, "Y");
    nameLabels.XP.set(state.XP, "X′");
    nameLabels.YP.set(state.YP, "Y′");
    nameLabels.ZP.set(state.ZP, "Z′");
    Object.keys(nameLabels).forEach((name) => {
      nameLabels[name].show(state.showNames && (name !== "Y" || state.hasY) &&
        (name !== "ZP" || state.complete));
    });

    const hintPoints = [
      [state.X, state.A, state.B], [state.A, state.B, state.X],
      [state.B, state.A, state.X], [state.Y, state.B, state.C],
      [state.B, state.C, state.Y], [state.C, state.B, state.Y],
      [state.B, state.X, state.Y], [state.ZP, state.XP, state.YP],
      [state.YP, state.XP, state.ZP], [state.XP, state.YP, state.ZP],
    ];
    hints.forEach((arc, i) => {
      const [v, p, q] = hintPoints[i];
      arc.set(v, p, q, [30, 25, 25, 30, 25, 25, 30, 30, 25, 25][i]);
      arc.show(state.showHint && state.hasY && (i < 7 || state.complete) &&
        Core.dist(v, p) > 0.1 && Core.dist(v, q) > 0.1);
    });

    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    say(Core.describe(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  newBtn.addEventListener("click", () => {
    state = Core.start({ showNames: state.showNames, showHint: state.showHint });
    render();
  });
  namesBox.addEventListener("change", () => {
    if (namesBox.checked !== state.showNames) state = Core.toggle(state, "showNames");
    render();
  });
  hintBox.addEventListener("change", () => {
    if (hintBox.checked !== state.showHint) state = Core.toggle(state, "showHint");
    render();
  });

  board.onTheme(render);
  render();
})();

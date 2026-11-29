"use strict";

/*
 * The page for Quadrilaterals: drawing and input only; the classification is
 * in quadrilaterals-core.js. Four focusable corner handles, four side handles
 * (a side drag shifts both of its ends, as in the applet) and the three "Show"
 * checkboxes drive the picture. Everything is redrawn from plain state, and
 * the status line speaks the applet's own label. There is no win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = QuadrilateralsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    polygon: board.layer("polygon"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  const sideMid = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Elements are made once and updated through .set(...), so a focused
     handle keeps its focus when the picture is redrawn. */
  const sideLines = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "side-line", layers.polygon));
  const diagLines = [0, 1].map(() => board.line(state.A, state.C, "diag-line", layers.guides));
  const bisLines = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "bis-line", layers.guides));
  const perpLines = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "perp-line", layers.guides));
  const parallelLines = [0, 1].map(() => board.line(state.A, state.B, "parallel-line", layers.guides));
  const circles = [0, 1].map(() => board.circle(state.A, 20, "guide-circle", layers.circles));
  const centers = [0, 1].map(() => board.point(state.A, "center-dot", 4, layers.circles));
  const rightMarks = [0, 1, 2, 3].map(() =>
    board.rightAngle(state.A, state.B, state.C, 12, "right-mark", layers.marks));
  const labels = Core.NAMES.map((name) =>
    board.label(state[name], name, "point-label", -14, -11, layers.labels));

  const cornerHandles = {};
  Core.NAMES.forEach((name) => {
    cornerHandles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p) => apply({ type: "point", name, point: p }),
    });
  });

  const sideHandles = [0, 1, 2, 3].map((index) => {
    const key = Core.SIDE_KEYS[index];
    return board.handle("side-" + index, sideMid[index], {
      r: 9,
      step: 3,
      shift: 5,
      cls: "geom-handle side-handle",
      layer: layers.handles,
      label: "Side " + key + ". Drag to move the whole side; arrow keys move it too.",
      describe: (p) => "midpoint at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p) => apply({ type: "side", index, point: p }),
    });
  });

  const toggleButtons = {
    diagonals: document.getElementById("diagonalsBtn"),
    angleBisectors: document.getElementById("bisectorsBtn"),
    perpBisectors: document.getElementById("perpBtn"),
  };

  function updateButtons() {
    for (const key of Core.TOGGLES) {
      toggleButtons[key].setAttribute("aria-pressed", String(!!state.show[key]));
    }
  }

  function sideClass(index, g) {
    if (g.markedSides.all.includes(index)) return "side-line side-marked";
    if (g.markedSides.blue.includes(index)) return "side-line side-blue";
    if (g.markedSides.magenta.includes(index)) return "side-line side-magenta";
    return "side-line";
  }

  function setLine(node, line, show) {
    if (!line) { node.show(false); return; }
    node.set(line.a, line.b).show(!!show && Core.finite(line.a) && Core.finite(line.b));
  }

  function draw() {
    const g = Core.compute(state);

    g.sides.forEach((s, i) => {
      sideLines[i].set(s.a, s.b);
      sideLines[i].node.setAttribute("class", sideClass(i, g));
    });

    g.guides.diagonals.forEach((line, i) => setLine(diagLines[i], line, state.show.diagonals));
    g.guides.angleBisectors.forEach((line, i) => setLine(bisLines[i], line, state.show.angleBisectors));
    g.guides.perpBisectors.forEach((line, i) => setLine(perpLines[i], line, state.show.perpBisectors));
    g.guides.parallelSides.forEach((line, i) => setLine(parallelLines[i], line, i < 2));

    g.circles.forEach((circle, i) => {
      circles[i].set(circle.center, circle.radius).show(Number.isFinite(circle.radius));
      circles[i].node.setAttribute("class", "guide-circle " +
        (circle.kind === "circum" ? "circum-circle" : "in-circle"));
      centers[i].set(circle.center).show(Number.isFinite(circle.radius));
    });
    for (let i = g.circles.length; i < 2; i++) {
      circles[i].show(false);
      centers[i].show(false);
    }

    const marks = state.show.diagonals && g.diagonalsRight ? g.rightCorners : [];
    g.rightCorners.forEach((corner, i) => {
      rightMarks[i].set(corner[1], corner[0], corner[2], 12).show(i < marks.length);
    });
    for (let i = g.rightCorners.length; i < 4; i++) rightMarks[i].show(false);

    Core.NAMES.forEach((name, i) => {
      const p = state[name];
      cornerHandles[name].set(p);
      labels[i].set(p);
      sideMid[i] = Core.midpoint(p, state[Core.NAMES[(i + 1) % 4]]);
      sideHandles[i].set(sideMid[i]);
    });
  }

  function statusText() {
    const g = Core.compute(state);
    const facts = [];
    if (g.flags.allSidesEqual) facts.push("all four sides are the same length");
    if (g.flags.allRight) facts.push("all four corners are square corners");
    if (g.flags.parallel02 || g.flags.parallel13) facts.push("a pair of opposite sides is parallel");
    if (g.diagonalsRight) facts.push("the diagonals cross at right angles");
    if (g.circles.some((c) => c.kind === "circum")) facts.push("one circle passes through all four corners");
    if (g.circles.some((c) => c.kind === "in")) facts.push("one circle fits against all four sides");
    return "Quadrilateral is " + g.name + "." +
      (facts.length ? " Here " + facts.join(", ") + "." : "");
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(typeof note === "function" ? note() : note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const shown = { diagonals: "Diagonals", angleBisectors: "Angle bisectors", perpBisectors: "Perpendicular bisectors" };
  for (const key of Core.TOGGLES) {
    toggleButtons[key].addEventListener("click", () => {
      const on = !state.show[key];
      apply({ type: "toggle", name: key, value: on },
        shown[key] + (on ? " shown." : " hidden.") + " " + statusText());
    });
  }

  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, () => "Back to the starting quadrilateral. " + statusText());
  });

  // Class-styled SVG needs no new colours on a theme flip; redrawing keeps
  // the saved position and the focused handle in sync anyway.
  board.onTheme(() => draw());
  render();
})();

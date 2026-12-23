"use strict";

/*
 * The page for Poly Addition: drawing and input only. The construction is in
 * poly-addition-core.js. Two blue polygon outlines and their red sum share one
 * SVG board; every corner of either addend, plus the origin and the cursor,
 * is a focusable handle. Colors come from the site's tokens, so a theme flip
 * needs no new drawing code. There is no win or loss: any change counts as
 * exploration and marks the shared status line "done".
 */

(function () {
  const Core = PolyAdditionCore;
  const statusEl = document.getElementById("status");
  const leftSlider = document.getElementById("leftSides");
  const rightSlider = document.getElementById("rightSides");
  const leftValue = document.getElementById("leftValue");
  const rightValue = document.getElementById("rightValue");
  const labelsBox = document.getElementById("labelsBox");
  const centralBox = document.getElementById("centralBox");
  const supportingBox = document.getElementById("supportingBox");

  const board = Geom.board("board");
  const layers = {
    support: board.layer("support"),
    shapes: board.layer("shapes"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /* -------------------------- reusable SVG shapes ------------------------- */

  const leftPoly = board.polygon([], "left-poly", layers.shapes);
  const rightPoly = board.polygon([], "right-poly", layers.shapes);
  const sumPoly = board.polygon([], "sum-poly", layers.shapes);

  // The applet draws a dot at every pairwise sum, not just the wrapped ones.
  const MAX_CORNERS = Core.MAX_SIDES * Core.MAX_SIDES;
  const sumDots = Array.from({ length: MAX_CORNERS }, () =>
    board.point({ x: 0, y: 0 }, "sum-dot", 2.6, layers.dots));
  const sumLabels = Array.from({ length: MAX_CORNERS }, () =>
    board.label({ x: 0, y: 0 }, "", "sum-label", 4, -5, layers.labels));

  const leftLabels = Array.from({ length: Core.MAX_SIDES }, (_, i) =>
    board.label({ x: 0, y: 0 }, String(i), "vertex-label", -5, -7, layers.labels));
  const rightLabels = Array.from({ length: Core.MAX_SIDES }, (_, i) =>
    board.label({ x: 0, y: 0 }, String(i), "vertex-label right-label", -5, -7, layers.labels));

  const supportLines = Array.from({ length: 6 }, () =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "support-line", layers.support));

  const originDot = board.point(state.origin, "origin-dot", 5, layers.dots);
  const originLabel = board.label(state.origin, "O", "origin-label", 6, -6, layers.labels);

  /** Point handles are created once so focus survives every redraw. */
  function handlesFor(prefix, count) {
    return Array.from({ length: Core.MAX_SIDES }, (_, i) => board.handle(prefix + i, { x: 0, y: 0 }, {
      r: 8,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (prefix === "L" ? "left-handle" : "right-handle"),
      layer: layers.handles,
      label: (prefix === "L" ? "Left" : "Right") + " corner " + i +
        ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", which, point: p }, "Moved " + which + " to " +
        Math.round(p.x) + ", " + Math.round(p.y) + "; the red sum follows."),
    }));
  }
  const leftHandles = handlesFor("L", Core.MAX_SIDES);
  const rightHandles = handlesFor("R", Core.MAX_SIDES);

  const originHandle = board.handle("O", state.origin, {
    r: 9, step: 3, shift: 5, cls: "geom-handle origin-handle", layer: layers.handles,
    label: "Origin O. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => apply({ type: "point", which: "O", point: p }, "Origin O is now at " +
      Math.round(p.x) + ", " + Math.round(p.y) + "; the sum moved the other way."),
  });
  const cursorHandle = board.handle("cursor", state.pointer, {
    r: 7, step: 6, shift: 5, cls: "geom-handle cursor-handle", layer: layers.handles,
    label: "Supporting-line cursor. Drag it, or focus it and use the arrow keys to turn the supporting lines.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => apply({ type: "point", which: "pointer", point: p },
      "Cursor moved to " + Math.round(p.x) + ", " + Math.round(p.y) + "; the supporting lines swung round O."),
  });

  /* ------------------------------- drawing -------------------------------- */

  function draw() {
    const g = Core.compute(state);
    leftPoly.set(g.left);
    rightPoly.set(g.right);
    sumPoly.set(g.hull);

    g.sums.forEach((p, i) => {
      sumDots[i].set(p).show(true);
      sumLabels[i].set(p, p.label).show(state.labels && i < g.hull.length);
    });
    for (let i = g.sums.length; i < MAX_CORNERS; i++) {
      sumDots[i].show(false);
      sumLabels[i].show(false);
    }

    g.left.forEach((p, i) => {
      leftHandles[i].set(p).show(true);
      leftLabels[i].set(p).show(state.labels);
    });
    for (let i = g.left.length; i < Core.MAX_SIDES; i++) {
      leftHandles[i].show(false);
      leftLabels[i].show(false);
    }
    g.right.forEach((p, i) => {
      rightHandles[i].set(p).show(!state.central);
      rightLabels[i].set(p).show(state.labels && !state.central);
    });
    for (let i = g.right.length; i < Core.MAX_SIDES; i++) {
      rightHandles[i].show(false);
      rightLabels[i].show(false);
    }

    originHandle.set(state.origin);
    originDot.set(state.origin);
    originLabel.set(state.origin);
    cursorHandle.set(state.pointer).show(state.supporting);

    g.support.forEach((line, i) => {
      supportLines[i].set(line.point, {
        x: line.point.x + line.dir.x, y: line.point.y + line.dir.y,
      }).show(true);
    });
    for (let i = g.support.length; i < supportLines.length; i++) supportLines[i].show(false);
  }

  function statusText() {
    if (note) return note;
    return "Move a corner or O to change the red sum. Turn on Labels to read the corner names.";
  }

  /** Status line and the "done" marker the player's record watches. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function controls() {
    leftSlider.value = String(state.nLeft);
    rightSlider.value = String(state.nRight);
    rightSlider.disabled = state.central;
    leftValue.textContent = String(state.nLeft);
    rightValue.textContent = state.central ? "mirror" : String(state.nRight);
    labelsBox.checked = state.labels;
    centralBox.checked = state.central;
    supportingBox.checked = state.supporting;
  }

  /** Redraw, speak what happened and save the plain-data position for the tutor. */
  function render() {
    draw();
    controls();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      note = "That control is switched off while Right mirrors Left; turn Central symmetry off first.";
      render();
      return false;
    }
    state = next;
    note = message || statusText();
    render();
    return true;
  }

  /* --------------------------------- input -------------------------------- */

  leftSlider.addEventListener("input", () => apply({ type: "count", side: "left", n: Number(leftSlider.value) },
    "Left now has " + leftSlider.value + " corners; both shapes were rebuilt and O stayed put."));
  rightSlider.addEventListener("input", () => apply({ type: "count", side: "right", n: Number(rightSlider.value) },
    "Right now has " + rightSlider.value + " corners; both shapes were rebuilt and O stayed put."));
  labelsBox.addEventListener("change", () => apply({ type: "labels", value: labelsBox.checked },
    labelsBox.checked
      ? "Names are on: red corner 21 means Left corner 2 plus Right corner 1."
      : "Names are off; the red sum is still drawn."));
  centralBox.addEventListener("change", () => apply({ type: "central", value: centralBox.checked },
    centralBox.checked
      ? "Right is now the mirror of Left in O, so its corner slider is switched off."
      : "Right is its own regular polygon again; its corner slider is back."));
  supportingBox.addEventListener("change", () => apply({ type: "supporting", value: supportingBox.checked },
    supportingBox.checked
      ? "Supporting lines now touch the furthest corners of Left, Right and the sum; move the cursor handle to turn them."
      : "Supporting lines are off."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Fresh shapes with the side counts you chose; O and your options stayed put."));

  // SVG classes read the site's tokens; redrawing keeps the position in sync.
  board.onTheme(() => draw());
  render();
})();

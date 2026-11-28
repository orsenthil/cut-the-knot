"use strict";

/*
 * The page for Orthopole: drawing and input only; the construction is in
 * orthopole-core.js. The SVG holds a draggable triangle ABC and a draggable
 * line m = PQ. Red lines drop from the vertices to m; green lines drop from
 * their feet to the opposite sides; the small dot is the barycentre of the
 * three crossings, which the page calls the orthopole.
 */

(function () {
  const Core = OrthopoleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const perpsBox = document.getElementById("perpsBox");
  const feetBox = document.getElementById("feetBox");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();

  const guidesLayer = board.layer("guides");
  const triangleLayer = board.layer("triangle");
  const perpLayer = board.layer("perps");
  const feetLayer = board.layer("feet");
  const marksLayer = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every shape is made once and only updated, so keyboard focus survives. */
  const lineM = board.line(state.P, state.Q, "line-m", guidesLayer);
  const triangle = board.polygon([state.A, state.B, state.C], "tri-shape", triangleLayer);
  const vertexPerps = [0, 1, 2].map(() => board.line(state.A, state.B, "vertex-perp", perpLayer));
  const sidePerps = [0, 1, 2].map(() => board.line(state.A, state.B, "side-perp", perpLayer));
  const dropLines = [0, 1, 2].map(() => board.segment(state.A, state.B, "drop-line", feetLayer));
  const footDots = [0, 1, 2].map(() => board.point(state.A, "foot-dot", 4.5, marksLayer));
  const rightMarks = [0, 1, 2].map(() => board.rightAngle(state.A, state.B, state.C, 7, "right-mark", marksLayer));
  const crossDots = [0, 1, 2].map(() => board.point(state.A, "cross-dot", 3.5, marksLayer));
  const orthopoleDot = board.point(state.A, "ortho-dot", 7, marksLayer);

  const labels = [
    board.label(state.A, "A", "glabel", -18, -10, labelsLayer),
    board.label(state.B, "B", "glabel", -18, 18, labelsLayer),
    board.label(state.C, "C", "glabel", 8, 8, labelsLayer),
    board.label(state.P, "P", "glabel", -18, -8, labelsLayer),
    board.label(state.Q, "Q", "glabel", 10, 16, labelsLayer),
  ];
  const footLabels = [0, 1, 2].map(() => board.label(state.A, "a", "glabel foot-label", 6, -8, labelsLayer));
  const orthoLabel = board.label(state.A, "orthopole", "glabel ortho-label", 10, -10, labelsLayer);

  function focusable(node, label) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
  }
  focusable(lineM.node, "Line m. Drag it, or focus it and use arrow keys to move the whole line");
  focusable(triangle.node, "Triangle ABC. Drag it, or focus it and use arrow keys to move all three corners");

  /**
   * The line under the picture. An illustration has no win or loss: `kind` is
   * never "win" or "lose" here. The record reads the position through
   * Track.state instead of through a result.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const d = Core.compute(state);
    const vertices = [state.A, state.B, state.C];
    const vpers = [d.pa, d.pb, d.pc];
    const sper = [d.lineA, d.lineB, d.lineC];
    const feet = [d.a, d.b, d.c];
    const crossings = [d.ab, d.bc, d.ca];
    const sides = [[state.B, state.C], [state.C, state.A], [state.A, state.B]];
    const ok = feet.every(Core.finite) && crossings.every(Core.finite) &&
      vpers.every((v) => Core.finite(v.other)) &&
      sper.every((v) => Core.finite(v.foot));
    const showPerps = state.showPerps && ok;

    lineM.set(state.P, state.Q);
    triangle.set(vertices);

    for (let i = 0; i < 3; i++) {
      vertexPerps[i].show(showPerps);
      sidePerps[i].show(showPerps);
      if (showPerps) {
        vertexPerps[i].set(vertices[i], vpers[i].other);
        sidePerps[i].set(sper[i].through, sper[i].foot);
      }
      const footOk = state.showFeet && Core.finite(feet[i]);
      dropLines[i].show(footOk);
      footDots[i].show(footOk);
      if (footOk) {
        dropLines[i].set(vertices[i], feet[i]);
        footDots[i].set(feet[i]);
      }
      rightMarks[i].show(footOk && showPerps);
      if (footOk && showPerps) rightMarks[i].set(feet[i], vertices[i], sides[i][0], 7);
      crossDots[i].show(state.showFeet && Core.finite(crossings[i]));
      if (state.showFeet && Core.finite(crossings[i])) crossDots[i].set(crossings[i]);
    }

    orthopoleDot.show(ok);
    if (ok) {
      orthopoleDot.set(d.center);
      orthoLabel.set(d.center);
    }
    orthoLabel.show(ok && state.showNames);

    ["A", "B", "C", "P", "Q"].forEach((name, i) => labels[i].set(state[name]));
    labels.forEach((label) => label.show(state.showNames));
    for (let i = 0; i < 3; i++) {
      footLabels[i].set(feet[i]);
      footLabels[i].show(state.showNames && Core.finite(feet[i]));
      footLabels[i].node.textContent = ["a", "b", "c"][i];
    }

    hA.set(state.A); hB.set(state.B); hC.set(state.C);
    hP.set(state.P); hQ.set(state.Q);

    if (!ok) {
      say("Move the points apart so the perpendiculars can meet.", null);
    } else {
      const gap = Core.concurrencyError(state);
      const words = gap < 1e-6 ? "less than a millionth of a side apart"
        : `${gap.toFixed(4)} side-lengths apart`;
      say(`The three perpendiculars meet at (${d.center.x}, ${d.center.y}); their crossings are ${words}.`, null);
    }

    // The position, for the player's record and the tutor, in board units.
    if (window.Track) window.Track.state(state);
  }

  const handleOptions = (name) => ({
    r: 13, step: 3, shift: 12, layer: handlesLayer, clamp: Core.clampPoint,
    label: `Point ${name}. Drag it, or focus it and use arrow keys to move it.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => { state = Core.withPoint(state, name, p); render(); },
  });
  const hA = board.handle("A", state.A, handleOptions("A"));
  const hB = board.handle("B", state.B, handleOptions("B"));
  const hC = board.handle("C", state.C, handleOptions("C"));
  const hP = board.handle("P", state.P, handleOptions("P"));
  const hQ = board.handle("Q", state.Q, handleOptions("Q"));

  /* The whole triangle and the whole line are draggable, as on the applet. */
  let dragging = null;
  function beginDrag(group, e) {
    const p = board.toLocal(e.clientX, e.clientY);
    dragging = { group, last: p };
    if (e.target && e.target.focus) e.target.focus();
    e.preventDefault();
  }
  triangle.node.addEventListener("pointerdown", (e) => beginDrag("triangle", e));
  lineM.node.addEventListener("pointerdown", (e) => beginDrag("line", e));
  board.root.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.shift(state, dragging.group, p.x - dragging.last.x, p.y - dragging.last.y);
    dragging.last = p;
    render();
    e.preventDefault();
  });
  const endDrag = () => { dragging = null; };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);
  board.root.addEventListener("lostpointercapture", endDrag);

  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function arrowKeys(node, group) {
    node.addEventListener("keydown", (e) => {
      const d = arrows[e.key];
      if (!d) return;
      e.preventDefault();
      const step = e.shiftKey ? 12 : 3;
      state = Core.shift(state, group, d[0] * step, d[1] * step);
      render();
      node.focus();
    });
  }
  arrowKeys(triangle.node, "triangle");
  arrowKeys(lineM.node, "line");

  function syncControls() {
    namesBox.checked = state.showNames;
    perpsBox.checked = state.showPerps;
    feetBox.checked = state.showFeet;
  }
  function newGame() {
    state = Core.start({
      showNames: namesBox.checked,
      showPerps: perpsBox.checked,
      showFeet: feetBox.checked,
    });
    syncControls();
    render();
  }

  const optionId = {
    showNames: namesBox, showPerps: perpsBox, showFeet: feetBox,
  };
  for (const [name, input] of Object.entries(optionId)) {
    input.addEventListener("change", () => {
      state = Core.withOption(state, name, input.checked);
      render();
    });
  }
  newBtn.addEventListener("click", newGame);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "r" || e.key === "R") newGame();
  });

  board.onTheme(render);
  syncControls();
  render();
})();

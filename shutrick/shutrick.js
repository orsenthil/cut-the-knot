"use strict";

/*
 * The page for Shutrick's touching circles: drawing and input only; the
 * geometry is in shutrick-core.js. Four points A, B, C, D slide on one big
 * circle. The tangents at them meet at AB, BC, CD, DA, and the circles centred
 * there through the neighbouring points touch in a ring. The boxes show the
 * point names, the centres (with the dashed radii) and the common tangents.
 */

(function () {
  const Core = ShutrickCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const centersBox = document.getElementById("centersBox");
  const tangentsBox = document.getElementById("tangentsBox");
  const resetBtn = document.getElementById("resetBtn");

  const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  let state = Core.start();

  /* Layers in paint order: handles last, so a redraw keeps their focus. */
  const guideLayer = board.layer("guides");
  const circlesLayer = board.layer("circles");
  const quadLayer = board.layer("quad");
  const tangentsLayer = board.layer("tangents");
  const configLayer = board.layer("config");
  const centersLayer = board.layer("centers");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const bigCircle = board.circle(state.circle, state.circle.r, "big-circle", guideLayer);
  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", quadLayer);
  const smallCircles = {
    A: board.circle(state.A, 1, "small-circle", circlesLayer),
    B: board.circle(state.A, 1, "small-circle", circlesLayer),
    C: board.circle(state.A, 1, "small-circle", circlesLayer),
    D: board.circle(state.A, 1, "small-circle", circlesLayer),
  };
  const commonTangents = {
    AB: board.line(state.A, state.B, "common-tangent", tangentsLayer),
    BC: board.line(state.A, state.B, "common-tangent", tangentsLayer),
    CD: board.line(state.A, state.B, "common-tangent", tangentsLayer),
    DA: board.line(state.A, state.B, "common-tangent", tangentsLayer),
  };
  const RADII = [
    ["A", "AB"], ["B", "AB"], ["C", "CD"], ["D", "CD"],
    ["A", "DA"], ["B", "BC"], ["C", "BC"], ["D", "DA"],
  ];
  const radii = RADII.map(() => board.segment(state.A, state.B, "radius", configLayer));
  const centerDots = {
    AB: board.point(state.A, "center-dot", 4, centersLayer),
    BC: board.point(state.A, "center-dot", 4, centersLayer),
    CD: board.point(state.A, "center-dot", 4, centersLayer),
    DA: board.point(state.A, "center-dot", 4, centersLayer),
    O: board.point(state.circle, "center-dot o", 4, centersLayer),
  };
  const labels = {
    A: board.label(state.A, "A", "glabel", -16, -10, labelsLayer),
    B: board.label(state.B, "B", "glabel", -16, 16, labelsLayer),
    C: board.label(state.C, "C", "glabel", 8, 14, labelsLayer),
    D: board.label(state.D, "D", "glabel", 8, -8, labelsLayer),
  };

  /** The line under the picture; "done" is the shared class for an explored demo. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function syncControls() {
    namesBox.checked = state.showNames;
    centersBox.checked = state.showCenters;
    tangentsBox.checked = state.showTangents;
  }

  function render() {
    const d = Core.compute(state);
    bigCircle.set(state.circle, state.circle.r);
    quad.set([state.A, state.B, state.C, state.D]);

    for (const name of Core.NAMES) {
      const c = d.circles[name];
      const on = !!c && Number.isFinite(c.r) && c.r > 0;
      smallCircles[name].show(on);
      if (on) smallCircles[name].set(c, c.r);
    }

    for (const key of ["AB", "BC", "CD", "DA"]) {
      const line = d.commonTangents[key];
      const on = state.showTangents && line && ok(line.p) && ok(line.q);
      commonTangents[key].show(on);
      if (on) commonTangents[key].set(line.p, line.q);
    }

    RADII.forEach(([pointName, centerKey], i) => {
      const p = state[pointName], c = d.centers[centerKey];
      const on = state.showCenters && ok(p) && ok(c);
      radii[i].show(on);
      if (on) radii[i].set(p, c);
    });

    for (const key of ["AB", "BC", "CD", "DA"]) {
      const c = d.centers[key];
      const on = state.showCenters && ok(c);
      centerDots[key].show(on);
      if (on) centerDots[key].set(c);
    }
    centerDots.O.show(state.showCenters);
    centerDots.O.set(state.circle);

    for (const name of Core.NAMES) {
      labels[name].show(state.showNames);
      labels[name].set(state[name]);
    }

    /* Handles keep their nodes, so keyboard focus survives the redraw. */
    for (const [name, handle] of Object.entries(handles)) handle.set(state[name]);

    say(Core.describe(state), Core.result(state));
    syncControls();
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        showNames: state.showNames, showCenters: state.showCenters, showTangents: state.showTangents,
      });
    }
  }

  function movePoint(name, p) {
    const next = Core.move(state, { type: "point", name, point: p });
    if (next) state = next;
    render();
  }

  const handleOptions = (name) => ({
    r: 11, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => Core.projectOnCircle(p, state.circle),
    label: `Point ${name} on the circle. Drag it, or focus it and use the arrow keys to slide it round`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint(name, p),
  });
  const handles = {
    A: board.handle("A", state.A, handleOptions("A")),
    B: board.handle("B", state.B, handleOptions("B")),
    C: board.handle("C", state.C, handleOptions("C")),
    D: board.handle("D", state.D, handleOptions("D")),
  };

  const optionBoxes = { showNames: namesBox, showCenters: centersBox, showTangents: tangentsBox };
  for (const [key, box] of Object.entries(optionBoxes)) {
    box.addEventListener("change", () => {
      const next = Core.move(state, { type: "option", key, value: box.checked });
      if (next) state = next;
      render();
    });
  }

  function reset() {
    const next = Core.move(state, { type: "reset" });
    if (next) state = next;
    render();
    handles.A.node.focus();
  }
  resetBtn.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "r" || e.key === "R") reset();
  });

  board.onTheme(render);
  render();
})();

"use strict";

/*
 * The page for Mirror Size: drawing and input only; all the geometry is in
 * mirror-size-core.js. A 360 by 240 SVG board holds the wall in the middle,
 * the person's three markers on the right, their virtual images on the left,
 * the two sight lines and the piece of wall they need. Drag the head, eye or
 * toe with a pointer, or focus a handle and use the arrow keys (Shift for a
 * bigger step). The three checkboxes are the applet's "names", "reflections"
 * and "Fix eye level"; Reset returns to the opening figure.
 */

(function () {
  const Core = MirrorSizeCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const reflectionsBox = document.getElementById("reflectionsBox");
  const fixEyeBox = document.getElementById("fixEyeBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const rays = board.layer("rays");
  const bodyLayer = board.layer("body");
  const mirrorLayer = board.layer("mirror");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  const f0 = Core.compute(state);
  const wallTop = { x: f0.mirrorX, y: 0 };
  const wallBottom = { x: f0.mirrorX, y: Core.HEIGHT };

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* All the objects are made once and only their attributes change, so a
     focused handle keeps its focus across a redraw. */
  const wall = board.line(wallTop, wallBottom, "wall", guides);
  const acrossHead = board.segment(f0.H, f0.DH, "helper-ray", guides);
  const acrossToe = board.segment(f0.T, f0.DT, "helper-ray", guides);
  const sightHead = board.segment(f0.Y, f0.DH, "virtual-ray", rays);
  const sightToe = board.segment(f0.Y, f0.DT, "virtual-ray", rays);
  const rayHead = board.segment(f0.Y, f0.CH, "sight-ray", rays);
  const rayToe = board.segment(f0.Y, f0.CT, "sight-ray", rays);
  const bodyHead = board.segment(f0.H, f0.Y, "body", bodyLayer);
  const bodyToe = board.segment(f0.Y, f0.T, "body", bodyLayer);
  const mirrorSeg = board.segment(f0.CH, f0.CT, "mirror-seg", mirrorLayer);

  const vHead = board.point(f0.DH, "virtual-dot", 4.5, dots);
  const vEye = board.point(f0.DY, "virtual-dot", 4.5, dots);
  const vToe = board.point(f0.DT, "virtual-dot", 4.5, dots);
  const bDot = board.point(f0.CY, "virtual-dot", 4.5, dots);
  const aDot = board.point(f0.CH, "mirror-dot", 5, dots);
  const cDot = board.point(f0.CT, "mirror-dot", 5, dots);

  const labelsFor = ["H", "E", "T", "A", "B", "C", "Hp", "Ep", "Tp"];
  const text = {};
  for (const name of labelsFor) text[name] = board.label(f0.CH, name, "point-label", labelsFor.indexOf(name) % 2 ? 8 : -28, -6, labels);

  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const clamp = (name) => (q) => Core.clampPoint(state, name, q);
  const handles = {};
  for (const name of ["H", "E", "T"]) {
    const pretty = { H: "Head", E: "Eye", T: "Toe" }[name];
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 4,
      shift: 20,
      cls: "geom-handle body-handle",
      label: pretty + " point. Drag it, or focus it and use the arrow keys to move the person.",
      clamp: clamp(name),
      onMove: onMove(name),
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    wall.set(wallTop, wallBottom);

    acrossHead.set(f.H, f.DH);
    acrossToe.set(f.T, f.DT);
    sightHead.set(f.Y, f.DH);
    sightToe.set(f.Y, f.DT);
    rayHead.set(f.Y, f.CH);
    rayToe.set(f.Y, f.CT);
    bodyHead.set(f.H, f.Y);
    bodyToe.set(f.Y, f.T);
    mirrorSeg.set(f.CH, f.CT);

    vHead.set(f.DH);
    vEye.set(f.DY);
    vToe.set(f.DT);
    bDot.set(f.CY);
    aDot.set(f.CH);
    cDot.set(f.CT);
    for (const obj of [acrossHead, acrossToe, sightHead, sightToe, vHead, vEye, vToe, bDot]) {
      obj.show(state.showReflections);
    }

    text.H.show(state.showNames).set(f.H, "Head", 10, -9);
    text.E.show(state.showNames).set(f.Y, "Eye", 10, -7);
    text.T.show(state.showNames).set(f.T, "Toe", 10, 16);
    text.A.show(state.showNames).set(f.CH, "A", -26, -8);
    text.C.show(state.showNames).set(f.CT, "C", -26, 17);
    text.B.show(state.showNames && state.showReflections).set(f.CY, "B", 9, -7);
    text.Hp.show(state.showNames && state.showReflections).set(f.DH, "H'", -28, -7);
    text.Ep.show(state.showNames && state.showReflections).set(f.DY, "E'", -28, -7);
    text.Tp.show(state.showNames && state.showReflections).set(f.DT, "T'", -28, 16);

    for (const name of ["H", "E", "T"]) handles[name].set(state[name]);

    namesBox.checked = state.showNames;
    reflectionsBox.checked = state.showReflections;
    fixEyeBox.checked = state.fixEyeLevel;

    say(Core.describe(state, f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [reflectionsBox, "showReflections"], [fixEyeBox, "fixEyeLevel"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();

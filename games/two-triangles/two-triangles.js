"use strict";

/*
 * The page for Two Triangles: drawing and input only; all the geometry is in
 * two-triangles-core.js. A 360 by 270 SVG board holds the triangle ABC, the
 * meeting point X of the cevians, the red and blue dots on the side AB with
 * the broken lines they trace round the triangle, and the mirrored triangle.
 * Drag a corner, the meeting point or a dot with a pointer, or focus a handle
 * and move it with the arrow keys (Shift for a bigger step). The six
 * checkboxes are the applet's own: Red, Blue, Cevians, Connections, Center and
 * Reflection.
 */

(function () {
  const Core = TwoTrianglesCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    red: document.getElementById("redBox"),
    blue: document.getElementById("blueBox"),
    cevians: document.getElementById("ceviansBox"),
    connections: document.getElementById("connectionsBox"),
    center: document.getElementById("centerBox"),
    reflection: document.getElementById("reflectionBox"),
  };

  const board = Geom.board(document.getElementById("board"));
  const mirrorLayer = board.layer("mirror");
  const linkLayer = board.layer("links");
  const pathLayer = board.layer("paths");
  const cevianLayer = board.layer("cevians");
  const edgeLayer = board.layer("edges");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is an illustration: "done" is used when both paths have
   * closed into the two triangles.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every object is made once and only its attributes change, so a focused
     handle keeps its focus across a redraw. */
  const mirrorSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "mirror", mirrorLayer));
  const linkSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "link", linkLayer));
  const redSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "path-red", pathLayer));
  const blueSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "path-blue", pathLayer));
  const cevianLines = [0, 1, 2].map(() => board.line(state.A, state.B, "cevian", cevianLayer));
  const edgeAB = board.segment(state.A, state.B, "edge", edgeLayer);
  const edgeBC = board.segment(state.B, state.C, "edge", edgeLayer);
  const edgeCA = board.segment(state.C, state.A, "edge", edgeLayer);

  const dotX = board.point(state.X, "dot-meet", 4, dotLayer);
  const dotCentre = board.point(state.X, "dot-centre", 4.5, dotLayer);
  const dotRed = board.point(state.A, "dot-red", 5, dotLayer);
  const dotBlue = board.point(state.A, "dot-blue", 5, dotLayer);

  const text = {};
  for (const name of ["A", "B", "C"]) {
    text[name] = board.label(state.A, name, "point-label", 0, 0, labelLayer);
  }
  const labelAt = { A: [10, 18], B: [-20, 18], C: [0, -14] };

  function setPoint(name, q) {
    state = Core.move(state, name, q);
    render();
  }

  const cornerHandles = {};
  for (const name of ["A", "B", "C"]) {
    cornerHandles[name] = board.handle(name, state[name], {
      r: 9,
      step: 2,
      shift: 10,
      cls: "geom-handle corner-handle",
      label: "Corner " + name + " of the triangle. Drag it, or focus it and use the arrow keys.",
      clamp: (q) => Core.clampToBoard(q),
      onMove: (q) => setPoint(name, q),
      layer: handleLayer,
    });
  }
  // X is the point the cevians pass through. It starts at the centroid and is
  // draggable while the Cevians box is ticked, as in the applet.
  const xHandle = board.handle("X", state.X, {
    r: 8,
    step: 2,
    shift: 10,
    cls: "geom-handle meet-handle",
    label: "The meeting point of the cevians. Drag it, or focus it and use the arrow keys.",
    clamp: (q) => Core.clampToBoard(q),
    onMove: (q) => setPoint("X", q),
    layer: handleLayer,
  });
  // Both dots live on the side AB; the clamp keeps them there, so a drag or an
  // arrow press slides them along it.
  const onSide = (q) => Core.lerp(state.A, state.B, Core.parameterOnSide(state.A, state.B, q));
  const redHandle = board.handle("red", Core.lerp(state.A, state.B, state.red), {
    r: 8,
    step: 2,
    shift: 10,
    cls: "geom-handle handle-red",
    label: "The red dot on side AB. Drag it, or focus it and use the arrow keys.",
    clamp: onSide,
    onMove: (q) => setPoint("red", q),
    layer: handleLayer,
  });
  const blueHandle = board.handle("blue", Core.lerp(state.A, state.B, state.blue), {
    r: 8,
    step: 2,
    shift: 10,
    cls: "geom-handle handle-blue",
    label: "The blue dot on side AB. Drag it, or focus it and use the arrow keys.",
    clamp: onSide,
    onMove: (q) => setPoint("blue", q),
    layer: handleLayer,
  });

  function render() {
    const f = Core.compute(state);
    const { A, B, C, X } = f;

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);

    const corners = [A, B, C];
    const feet = [f.feet.a, f.feet.b, f.feet.c];
    cevianLines.forEach((line, i) => {
      line.show(state.show.cevians && !!feet[i]);
      if (feet[i]) line.set(corners[i], feet[i]);
    });

    const redPts = [f.red.start, ...f.red.path];
    redSegs.forEach((seg, i) => {
      const a = redPts[i], b = redPts[i + 1];
      seg.show(state.show.red && !!a && !!b);
      if (a && b) seg.set(a, b);
    });
    const bluePts = [f.blue.start, ...f.blue.path];
    blueSegs.forEach((seg, i) => {
      const a = bluePts[i], b = bluePts[i + 1];
      seg.show(state.show.blue && !!a && !!b);
      if (a && b) seg.set(a, b);
    });

    linkSegs.forEach((seg, i) => {
      const pair = f.connections && f.connections[i];
      seg.show(state.show.connections && !!pair);
      if (pair) seg.set(pair[0], pair[1]);
    });

    mirrorSegs.forEach((seg, i) => {
      seg.show(state.show.reflection);
      seg.set(f.reflection[i], f.reflection[(i + 1) % 3]);
    });

    dotX.show(state.show.cevians).set(X);
    dotCentre.show(state.show.center && !!f.center).set(f.center || X);
    dotRed.show(state.show.red).set(f.red.start);
    dotBlue.show(state.show.blue).set(f.blue.start);

    for (const name of ["A", "B", "C"]) {
      const [dx, dy] = labelAt[name];
      text[name].set(state[name], name, dx, dy);
    }

    for (const name of ["A", "B", "C"]) cornerHandles[name].set(state[name]);
    xHandle.show(state.show.cevians).set(state.X);
    redHandle.set(f.red.start).show(state.show.red);
    blueHandle.set(f.blue.start).show(state.show.blue);

    for (const key in boxes) boxes[key].checked = state.show[key];

    const words = Core.describe(f);
    say(words.text, words.kind);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const key in boxes) {
    boxes[key].addEventListener("change", () => {
      state = Core.option(state, key, boxes[key].checked);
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

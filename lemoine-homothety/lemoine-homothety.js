"use strict";

/*
 * The page for Lemoine Homothety: drawing and input only. The geometry is in
 * lemoine-homothety-core.js.
 *
 * The stage holds the triangle ABC as three draggable, focusable handles.
 * Sliding the stretch moves A', B' and C' along KA, KB and KC; the four boxes
 * switch on the parts the applet had: the lines of the homothety, the circle
 * through the six crossings, Tucker's hexagon and the triangle of feet from K.
 */

(function () {
  const Core = LemoineHomothetyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const tSlider = document.getElementById("tSlider");
  const tValue = document.getElementById("tValue");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    homothety: document.getElementById("homothetyChk"),
    circle: document.getElementById("circleChk"),
    tucker: document.getElementById("tuckerChk"),
    triangle: document.getElementById("triangleChk"),
  };

  const WIDTH = 640;
  const HEIGHT = 480;
  const MARGIN = 14;

  let state = Core.start({ width: WIDTH, height: HEIGHT });

  const baseLayer = board.layer("base");
  const imageLayer = board.layer("image");
  const tuckerLayer = board.layer("tucker");
  const circleLayer = board.layer("circle");
  const pedalLayer = board.layer("pedal");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; this illustration never wins or loses, so no kind is used.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const clampPoint = (p) => ({
    x: Geom.clamp(p.x, MARGIN, WIDTH - MARGIN),
    y: Geom.clamp(p.y, MARGIN, HEIGHT - MARGIN),
  });

  const names = ["A", "B", "C"];
  const handles = names.map((name, i) => board.handle(name, state.ABC[i], {
    r: 12, step: 4, shift: 16, cls: "geom-handle", layer: handleLayer,
    label: `Triangle corner ${name}. Drag it, or focus it and use the arrow keys`,
    describe: (p) => `now at ${Math.round(p.x)} across and ${Math.round(p.y)} down`,
    clamp: clampPoint,
    onMove: (p) => {
      state = Core.move(state, { type: "vertex", name: name, point: p });
      render();
    },
  }));

  const fmt = (p) => `(${Math.round(p.x)}, ${Math.round(p.y)})`;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  /* The applet's arithmetic can give NaN (a flat triangle, coincident lines).
   * A shape with no place on the board is simply not drawn. */
  const drawLine = (p, q, cls, layer) => {
    if (finite(p) && finite(q)) board.line(p, q, cls, layer);
  };
  const drawSegment = (p, q, cls, layer) => {
    if (finite(p) && finite(q)) board.segment(p, q, cls, layer);
  };
  const drawPoint = (p, cls, r, layer) => {
    if (finite(p)) board.point(p, cls, r, layer);
  };
  const drawText = (p, text, cls, dx, dy, layer) => {
    if (finite(p)) board.label(p, text, cls, dx, dy, layer);
  };
  const drawCircle = (c, r, cls, layer) => {
    if (finite(c) && Number.isFinite(r) && r > 0) board.circle(c, r, cls, layer);
  };
  const drawPolygon = (points, cls, layer) => {
    if (points.every(finite)) board.polygon(points, cls, layer);
  };

  /* Rebuild the drawing layers; the handles are never cleared, so focus on a
   * corner survives every redraw. */
  function render() {
    const [a, b, c] = state.ABC;
    const pic = Core.picture(state);
    const six = pic.six;

    board.clear(baseLayer);
    board.clear(imageLayer);
    board.clear(tuckerLayer);
    board.clear(circleLayer);
    board.clear(pedalLayer);
    board.clear(dotLayer);
    board.clear(labelLayer);

    // The base triangle: the applet draws its side lines faintly, then the
    // three sides themselves in blue.
    [[a, b], [b, c], [c, a]].forEach(([p, q]) => drawLine(p, q, "side-line", baseLayer));
    [[a, b], [b, c], [c, a]].forEach(([p, q]) => drawSegment(p, q, "base-side", baseLayer));
    drawPolygon([a, b, c], "base-fill", baseLayer);

    // The image triangle's side lines are always drawn in red, as in the
    // applet's DrawHomothetic.
    pic.longLines.forEach(([p, q]) => drawLine(p, q, "image-line", imageLayer));

    if (state.show.homothety) {
      pic.homothetyLines.forEach(([p, q]) => drawLine(p, q, "centre-line", imageLayer));
      pic.imageLines.forEach(([p, q]) => drawSegment(p, q, "image-side", imageLayer));
      drawPolygon([pic.A2, pic.B2, pic.C2], "image-fill", imageLayer);
    }

    if (state.show.circle) {
      // The applet draws two circles, one through P14 P15 P16 and one through
      // P17 P18 P19; the test shows they are the same circle, so one is drawn.
      drawCircle(pic.redCircle.center, pic.redCircle.radius, "tucker-circle", circleLayer);
    }

    if (state.show.tucker) {
      pic.tuckerHexagon.forEach(([p, q]) => drawSegment(p, q, "tucker-side", tuckerLayer));
    }

    if (state.show.triangle) {
      pic.pedal.sides.forEach(([p, q]) => drawSegment(p, q, "pedal-side", pedalLayer));
      pic.pedal.medians.forEach(([p, q]) => drawSegment(p, q, "pedal-median", pedalLayer));
    }

    if (state.show.circle || state.show.tucker) {
      [six.P14, six.P15, six.P16, six.P17, six.P18, six.P19]
        .forEach((p) => drawPoint(p, "cross-dot", 3.5, dotLayer));
    }

    drawPoint(pic.K, "lemoine-dot", 6, dotLayer);
    drawText(pic.K, "K", "lemoine-name", 10, -10, labelLayer);
    if (state.show.homothety) {
      [[pic.A2, "A'"], [pic.B2, "B'"], [pic.C2, "C'"]]
        .forEach(([p, text]) => drawText(p, text, "image-name", 9, -9, labelLayer));
    }

    handles.forEach((handle, i) => handle.set(state.ABC[i]));

    tSlider.value = String(state.T);
    tValue.textContent = state.T.toFixed(3);
    boxes.homothety.checked = state.show.homothety;
    boxes.circle.checked = state.show.circle;
    boxes.tucker.checked = state.show.tucker;
    boxes.triangle.checked = state.show.triangle;

    const size = Math.abs(state.T).toFixed(3);
    say(`Stretch ${state.T.toFixed(3)}: the copy is ${size} times ABC, ` +
      `${state.T < 0 ? "turned over" : "not turned"}, about K at ` +
      `${finite(pic.K) ? fmt(pic.K) : "no point (the triangle is flat)"}.`);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  tSlider.addEventListener("input", () => {
    state = Core.move(state, { type: "T", value: Number(tSlider.value) });
    render();
  });

  Object.keys(boxes).forEach((name) => {
    boxes[name].addEventListener("change", () => {
      state = Core.move(state, { type: "toggle", name: name, on: boxes[name].checked });
      render();
    });
  });

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state, { width: WIDTH, height: HEIGHT });
    render();
  });

  board.onTheme(() => render());
  render();
})();

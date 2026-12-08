"use strict";

/*
 * The page for Tangent to Two Circles I: drawing and input only; all the
 * geometry is in tangent-two-circles-i-core.js. A 400 by 300 SVG board holds
 * the two given circles, Thales' circle on OQ, the auxiliary circle, the blue
 * radii that find U, and the red common tangents. Drag Om, P, Qm or R with a
 * pointer, or focus a handle and use the arrow keys (Shift for a bigger step);
 * the applet keeps all four points on one horizontal line. Dragging the empty
 * board (or focusing it and using the arrow keys) moves the whole diagram.
 * "Show names" is the applet's only panel option. This is an illustration, so
 * nothing ends in a win or a loss and the status line describes the figure.
 */

(function () {
  const Core = TangentTwoCirclesICore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");
  const svg = document.getElementById("board");

  const board = Geom.board(svg);
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  const at = state.Om;

  /**
   * Shows a line under the figure. "win", "lose" and "done" tell the player's
   * record that a play ended; this demo never ends, so no kind is needed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const centerLine = board.line(at, at, "center-line", guides);
  const contactLine = board.line(at, at, "contact-line", guides);
  const auxCircle = board.circle(at, 1, "aux-circle", guides);
  const thalesCircle = board.circle(at, 1, "thales-circle", guides);
  const blueU = board.segment(at, at, "helper-line", guides);
  const blueS = board.segment(at, at, "helper-line", guides);
  const circleO = board.circle(at, 1, "given-circle", shapes);
  const circleQ = board.circle(at, 1, "given-circle second-circle", shapes);
  const tangentA = board.line(at, at, "tangent", shapes);
  const tangentB = board.line(at, at, "tangent", shapes);

  const dotU = board.point(at, "u-dot", 4.5, dots);
  const dotS = board.point(at, "s-dot", 4.5, dots);
  const dotT1 = board.point(at, "contact-dot", 4, dots);
  const dotT2 = board.point(at, "contact-dot", 4, dots);
  const dotS1 = board.point(at, "contact-dot", 4, dots);
  const dotS2 = board.point(at, "contact-dot", 4, dots);

  const text = {};
  for (const name of ["O", "P", "R", "Q", "T", "S", "U"]) {
    text[name] = board.label(at, name, "point-label", 8, -8, labelsLayer);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 3,
      shift: 12,
      cls: "geom-handle point-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; " +
        (name === "Om" || name === "Qm" ? "this is a circle centre." : "this sets a circle radius."),
      clamp: (q) => Core.clampPoint(state, name, q),
      layer: handlesLayer,
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    });
  }

  function render() {
    const f = Core.compute(state);
    const draw = !f.noDraw;
    const y = f.O.y;

    centerLine.set({ x: 0, y }, { x: Core.WIDTH, y });
    contactLine.show(!!f.K);
    if (f.K) contactLine.set({ x: f.K.x, y: 0 }, { x: f.K.x, y: Core.HEIGHT });
    auxCircle.show(draw);
    thalesCircle.show(draw);
    blueU.show(draw);
    blueS.show(draw);
    if (draw) {
      auxCircle.set(f.aux.center, f.aux.r);
      thalesCircle.set(f.thales.center, f.thales.r);
      blueU.set(f.small, f.U);
      blueS.set(f.small, f.S);
    }
    circleO.set(f.circleO.center, f.circleO.r);
    circleQ.set(f.circleQ.center, f.circleQ.r);
    tangentA.show(draw);
    tangentB.show(draw);
    if (draw) {
      tangentA.set(f.pairs[0][0], f.pairs[0][1]);
      tangentB.set(f.pairs[1][0], f.pairs[1][1]);
    }

    const dotsToShow = {
      "u-dot": [dotU, draw && f.U], "s-dot": [dotS, draw && f.S],
      "t1": [dotT1, draw && f.T1], "t2": [dotT2, draw && f.T2],
      "s1": [dotS1, draw && f.S1], "s2": [dotS2, draw && f.S2],
    };
    for (const key in dotsToShow) {
      const [node, p] = dotsToShow[key];
      node.show(!!p);
      if (p) node.set(p);
    }

    const spots = {
      O: [f.O, -14, -10], P: [f.P, -6, 20], R: [f.R, 8, -10], Q: [f.Q, 8, -10],
      T: [f.T2 || at, 8, -8], S: [f.T1 || at, 8, 18], U: [f.U || at, 8, 18],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = name === "T" || name === "S" || name === "U" ? draw : true;
      text[name].show(state.showNames && exists).set(p, name, dx, dy);
    }

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    namesBox.checked = state.showNames;
    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  namesBox.addEventListener("change", () => {
    state = Core.option(state, "showNames", namesBox.checked);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  // Dragging the empty board moves the diagram as a whole, as the applet's
  // MoShapes did. Pointer coordinates go through Geom's viewBox transform.
  let drag = null;
  svg.addEventListener("pointerdown", (e) => {
    if (e.target !== svg || !svg.setPointerCapture) return;
    drag = board.toLocal(e.clientX, e.clientY);
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.translate(state, p.x - drag.x, p.y - drag.y);
    drag = p;
    render();
    e.preventDefault();
  });
  const endDrag = () => { drag = null; };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);
  svg.addEventListener("lostpointercapture", endDrag);

  // The same whole-diagram move from the keyboard: focus the board itself.
  svg.addEventListener("keydown", (e) => {
    if (e.target !== svg) return; // a handle already moves itself
    const step = e.shiftKey ? 18 : 6;
    const shift = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!shift) return;
    e.preventDefault();
    state = Core.translate(state, shift[0], shift[1]);
    render();
  });

  board.onTheme(render);
  render();
})();

"use strict";

/*
 * The page for Tangent to Two Circles II: drawing and input only; all the
 * geometry is in tangent-two-circles-ii-core.js. A 400 by 300 SVG board holds
 * the two given circles, their common tangents, the radius OM, the matching
 * radius QN, and the line MN that aims at the centre of similitude C. Drag
 * Om, P, Qm, R or M with a pointer, or focus a handle and use the arrow keys
 * (Shift for a bigger step); M stays on circle O. Dragging the empty board
 * (or focusing it and using the arrow keys) moves the whole diagram. "Show
 * names" is the applet's only panel option. This is an illustration, so
 * nothing ends in a win or a loss and the status line describes the figure.
 */

(function () {
  const Core = TangentTwoCirclesIICore;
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
  const simLine = board.line(at, at, "similitude-line", guides);
  const radiusO = board.segment(at, at, "radius-line", guides);
  const radiusQ = board.segment(at, at, "radius-line", guides);
  const circleO = board.circle(at, 1, "given-circle", shapes);
  const circleQ = board.circle(at, 1, "given-circle second-circle", shapes);
  const tangentA = board.line(at, at, "tangent", shapes);
  const tangentB = board.line(at, at, "tangent", shapes);

  const dotK = board.point(at, "k-dot", 4.5, dots);
  const dotC = board.point(at, "c-dot", 5, dots);
  const dotM = board.point(at, "m-dot", 4.5, dots);
  const dotN = board.point(at, "n-dot", 4.5, dots);
  const dotT1 = board.point(at, "contact-dot", 4, dots);
  const dotT2 = board.point(at, "contact-dot", 4, dots);
  const dotS1 = board.point(at, "contact-dot", 4, dots);
  const dotS2 = board.point(at, "contact-dot", 4, dots);

  const text = {};
  for (const name of ["O", "P", "R", "Q", "M", "N", "C", "K", "T", "S"]) {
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
        (name === "Om" || name === "Qm" ? "this is a circle centre."
          : name === "M" ? "this picks the matching point on the other circle."
            : name === "P" || name === "R" ? "this sets a circle radius."
              : "this is a point on the first circle."),
      clamp: (q) => Core.move(state, name, q)[name],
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

    // The line through M and N aims at C. With equal radii, the two outside
    // tangents are parallel and C has gone to infinity; the applet draws a
    // horizontal line through M instead.
    simLine.show(draw);
    if (draw) {
      if (f.C && Number.isFinite(f.C.x)) {
        simLine.set(f.M, f.C);
      } else {
        simLine.set({ x: 0, y: f.M.y }, { x: Core.WIDTH, y: f.M.y });
      }
    }
    radiusO.show(!!f.N);
    radiusQ.show(!!f.N);
    if (f.N) {
      radiusO.set(f.O, f.M);
      radiusQ.set(f.Q, f.N);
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
      "k-dot": [dotK, f.K],
      "c-dot": [dotC, draw && f.C && Number.isFinite(f.C.x) ? f.C : null],
      "m-dot": [dotM, f.M],
      "n-dot": [dotN, draw && f.N],
      "t1": [dotT1, draw && f.T1],
      "t2": [dotT2, draw && f.T2],
      "s1": [dotS1, draw && f.S1],
      "s2": [dotS2, draw && f.S2],
    };
    for (const key in dotsToShow) {
      const [node, p] = dotsToShow[key];
      node.show(!!p);
      if (p) node.set(p);
    }

    const spots = {
      O: [f.O, -16, -10], P: [f.P, -6, 20], R: [f.R, 8, -10], Q: [f.Q, 8, -10],
      M: [f.M, -18, -6], N: [f.N || at, 8, -8], C: [f.C || at, 8, 18],
      K: [f.K || at, 8, -8], T: [f.T2 || at, 8, -8], S: [f.T1 || at, 8, 18],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = { N: draw && f.N, C: !!dotsToShow["c-dot"][1], K: !!f.K,
        T: draw, S: draw }[name];
      text[name].show(state.showNames && (exists === undefined ? true : !!exists)).set(p, name, dx, dy);
    }

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      if (name === "M") handles[name].show(Core.dist(f.O, f.P) > 1);
    }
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

"use strict";

/*
 * The page for Thebault 3: drawing and input only; all the geometry is in
 * thebault-3-core.js. A 400 by 300 SVG board holds the triangle ABC, the
 * cevian AM, the circumcircle, the incenter I and the two circles that fit
 * into the angles at M and touch the circumcircle. Drag A, B, C or M with a
 * pointer, or focus a handle and use the arrow keys (Shift for bigger steps).
 * The three checkboxes are the applet's Show circles / Show line / Show names.
 * This is an illustration, so nothing ends in a win or a loss; the live status
 * line says what is on the screen instead.
 */

(function () {
  const Core = Thebault3Core;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const circlesBox = document.getElementById("circlesBox");
  const lineBox = document.getElementById("lineBox");
  const namesBox = document.getElementById("namesBox");
  const board = Geom.board(document.getElementById("board"));

  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const circlesLayer = board.layer("circles");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. "win", "lose" and "done" tell the player's
   * record that a play ended; this demo never ends, so no kind is used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const at = state.A;
  const base = board.line({ x: 0, y: Core.BASE_Y }, { x: Core.WIDTH, y: Core.BASE_Y },
    "base-line", guides);
  const sideB = board.segment(at, at, "triangle-side", shapes);
  const sideC = board.segment(at, at, "triangle-side", shapes);
  const cevian = board.segment(at, at, "cevian", shapes);
  const circum = board.circle(at, 1, "circum-circle", circlesLayer);
  const incircle = board.circle(at, 1, "in-circle", circlesLayer);
  const pCircle = board.circle(at, 1, "touch-circle p-circle", circlesLayer);
  const qCircle = board.circle(at, 1, "touch-circle q-circle", circlesLayer);
  const piLine = board.line(at, at, "centre-line", shapes);

  const dotI = board.point(at, "centre-dot i-dot", 5, marks);
  const dotP = board.point(at, "centre-dot p-dot", 5, marks);
  const dotQ = board.point(at, "centre-dot q-dot", 5, marks);
  const text = {};
  for (const name of ["A", "B", "C", "M", "I", "P", "Q"]) {
    text[name] = board.label(at, name, "point-label", 9, -9, labelsLayer);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 4,
      shift: 16,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys. " +
        (name === "A" ? "This is the top corner." :
          name === "M" ? "This dot slides along the bottom side." : "This is a bottom corner."),
      clamp: (q) => Core.clampPoint(state, name, q),
      layer: handlesLayer,
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    });
  }

  function render() {
    const f = Core.compute(state);
    sideB.set(state.A, state.B);
    sideC.set(state.A, state.C);
    cevian.set(state.A, state.M);

    circum.show(state.showCircles && !!f.circum).set(f.circum ? f.circum.center : at,
      f.circum ? f.circum.r : 1);
    incircle.show(state.showCircles && !!f.inc).set(f.inc ? f.inc.center : at,
      f.inc ? f.inc.r : 1);
    pCircle.show(state.showCircles && !!f.P).set(f.P ? f.P.center : at, f.P ? f.P.r : 1);
    qCircle.show(state.showCircles && !!f.Q).set(f.Q ? f.Q.center : at, f.Q ? f.Q.r : 1);
    piLine.show(state.showLine && f.both).set(f.P ? f.P.center : at, f.Q ? f.Q.center : at);

    dotI.show(!!f.inc).set(f.inc ? f.inc.center : at);
    dotP.show(!!f.P).set(f.P ? f.P.center : at);
    dotQ.show(!!f.Q).set(f.Q ? f.Q.center : at);

    const spots = {
      A: [state.A, -12, -10], B: [state.B, -12, 18], C: [state.C, 8, 18], M: [state.M, 4, 18],
      I: [f.inc && f.inc.center, 8, -8], P: [f.P && f.P.center, -14, -8],
      Q: [f.Q && f.Q.center, 8, -8],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      text[name].show(state.showNames && !!p).set(p || at, name, dx, dy);
    }

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    circlesBox.checked = state.showCircles;
    lineBox.checked = state.showLine;
    namesBox.checked = state.showNames;
    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, name] of [[circlesBox, "showCircles"], [lineBox, "showLine"],
    [namesBox, "showNames"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, name, box.checked);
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

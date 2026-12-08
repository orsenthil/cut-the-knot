"use strict";

/*
 * The page for Symmetry in a Circle: drawing and input only; the geometry is
 * in symmetry-in-circle-core.js. A 400 by 300 SVG board holds the circle t
 * (centre O, radius point R), a point C on it, a point A and the circle g
 * through A and C that touches t at C. The amber point A' is A's partner:
 * it never moves when C does. Drag the four labelled handles with a pointer,
 * or focus one and use the arrow keys (Shift for a bigger step). "Show names"
 * corresponds to the applet's ShowNames parameter. This is an illustration:
 * there is nothing to win, so the status line only describes the figure.
 */

(function () {
  const Core = SymmetryInCircleCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended. This is a demo,
   * so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const f0 = Core.compute(state);
  const at = f0.A;
  const baseCircle = board.circle(f0.O, f0.r, "base-circle", shapes);
  const radiusRay = board.segment(f0.O, at, "radius-ray", guides);
  const rayOA = board.segment(f0.O, at, "ray-oa", guides);
  const rayOAprime = board.segment(f0.O, at, "ray-oa-prime", guides);
  const gCircle = board.circle(f0.G || at, f0.gRadius || 1, "g-circle", shapes);
  const gLine = board.line(at, at, "g-line", shapes);
  const dotAprime = board.point(at, "a-prime-dot", 5, dots);
  const dotO = board.point(f0.O, "small-dot", 3, dots);
  const dotR = board.point(f0.R, "small-dot", 3, dots);

  const text = {};
  for (const name of ["O", "R", "C", "A", "A′"]) {
    text[name] = board.label(at, name, "point-label", 8, -8, labels);
  }

  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const handles = {};
  for (const name of ["O", "R", "C", "A"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      clamp: (q) => name === "C" ? Core.projectToCircle(state, q) : Core.clampPoint(q),
      onMove: onMove(name),
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { O, R, C, A } = f;
    const far = { x: O.x + (C.x - O.x) * 1.2, y: O.y + (C.y - O.y) * 1.2 };

    baseCircle.set(O, f.r);
    radiusRay.set(O, far);
    rayOA.set(O, A);
    dotO.set(O);
    dotR.set(R);

    dotAprime.show(!!f.Aprime);
    rayOAprime.show(!!f.Aprime);
    text["A′"].show(state.showNames && !!f.Aprime);
    if (f.Aprime) {
      dotAprime.set(f.Aprime);
      rayOAprime.set(O, f.Aprime);
      text["A′"].set(f.Aprime, "A′", 8, -8);
    }

    gCircle.show(f.gCircle);
    gLine.show(f.gLine);
    if (f.gCircle) gCircle.set(f.G, f.gRadius);
    if (f.gLine) gLine.set(C, A);

    const spots = {
      O: [O, -16, -8],
      R: [R, -16, 16],
      C: [C, 8, 16],
      A: [A, 8, -8],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      text[name].show(state.showNames).set(p, name, dx, dy);
    }
    for (const name of ["O", "R", "C", "A"]) handles[name].set(state[name]);
    namesBox.checked = state.showNames;

    say(Core.describe(f));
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

  board.onTheme(render);
  render();
})();

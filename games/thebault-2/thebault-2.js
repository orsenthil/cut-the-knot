"use strict";

/*
 * The page for Thebault 2: drawing and input only; the geometry and the move
 * rules are in thebault-2-core.js. A 400 by 300 SVG board holds the square,
 * the two triangles on the sides at A, and the third triangle CEF. Drag A
 * along the diagonal to resize the square, E up or down, or F left or right;
 * a focused handle also moves with the arrow keys (Shift for bigger steps).
 * Three little eyes open when the angle at C is 60 degrees, the applet's own
 * signal that all three triangles are equilateral.
 */

(function () {
  const Core = Thebault2Core;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const arcs = board.layer("arcs");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /** Shows a line under the figure. A demo has no win or loss, so no kind. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const at = state.A;
  const square = [
    board.segment(at, at, "square-edge", shapes),
    board.segment(at, at, "square-edge", shapes),
    board.segment(at, at, "square-edge", shapes),
    board.segment(at, at, "square-edge", shapes),
  ];
  const triangleABE = board.polygon([at, at, at], "side-triangle", shapes);
  const triangleAFD = board.polygon([at, at, at], "side-triangle", shapes);
  const triangleCEF = board.polygon([at, at, at], "main-triangle", shapes);

  // The applet draws a 60-degree arc at C, at the three corners of ABE and
  // at the three corners of AFD. Its angle follows the orientation of CEF.
  const mainArc = board.angleArc(at, at, at, 20, "angle-main", arcs);
  const smallArcs = [
    board.angleArc(at, at, at, 25, "angle-small", arcs),
    board.angleArc(at, at, at, 25, "angle-small", arcs),
    board.angleArc(at, at, at, 25, "angle-small", arcs),
    board.angleArc(at, at, at, 30, "angle-small", arcs),
    board.angleArc(at, at, at, 30, "angle-small", arcs),
    board.angleArc(at, at, at, 30, "angle-small", arcs),
  ];

  const dotC = board.point(at, "fixed-point", 5, dots);
  const text = {};
  for (const name of ["A", "B", "C", "D", "E", "F"]) {
    text[name] = board.label(at, name, "point-label", 9, -9, labels);
  }

  // The original watches the pointer with three small eyes; they shut while
  // the figure is wrong and open together when Finished() becomes true.
  const eyeSpots = [{ x: 50, y: 30 }, { x: 300, y: 56 }, { x: 200, y: 22 }];
  const eyes = eyeSpots.map((c) => {
    const r = 18;
    const open = board.el("path", {
      d: `M ${c.x - r} ${c.y} Q ${c.x} ${c.y - 18} ${c.x + r} ${c.y} ` +
         `Q ${c.x} ${c.y + 18} ${c.x - r} ${c.y} Z`,
    }, "eye-open", guides);
    const shut = board.el("line", { x1: c.x - r, y1: c.y, x2: c.x + r, y2: c.y }, "eye-shut", guides);
    const pupil = board.el("circle", { cx: c.x, cy: c.y, r: 6 }, "eye-pupil", guides);
    return { open, shut, pupil };
  });

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: name === "A" ? 4 : 1,
      shift: name === "A" ? 16 : 10,
      cls: "geom-handle point-handle",
      label: name === "A"
        ? "Point A. Drag it along the square's diagonal, or focus it and use the arrow keys."
        : name === "E"
          ? "Point E, the top triangle tip. Drag it up or down, or focus it and use the up and down arrow keys."
          : "Point F, the right triangle tip. Drag it left or right, or focus it and use the left and right arrow keys.",
      describe: (p) => "now at " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (q) => Core.clampPoint(state, name, q),
      layer: handlesLayer,
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C, D, E, F } = f;
    const corners = [[A, B], [B, C], [C, D], [D, A]];
    for (let i = 0; i < 4; i++) square[i].set(corners[i][0], corners[i][1]);

    triangleABE.set([A, B, E]);
    triangleAFD.set([A, F, D]);
    triangleCEF.set([C, E, F]);

    mainArc.set(C, E, F, 20);
    mainArc.node.classList.toggle("on", f.finished);
    const triples = [
      [B, E, A], [E, B, A], [A, E, B],
      [A, F, D], [F, A, D], [D, A, F],
    ];
    for (let i = 0; i < smallArcs.length; i++) {
      smallArcs[i].set(triples[i][0], triples[i][1], triples[i][2], i < 3 ? 25 : 30);
    }

    dotC.set(C);
    const spots = {
      A: [A, 8, -12], B: [B, -20, -12], C: [C, -20, 20], D: [D, 8, 20],
      E: [E, 8, -8], F: [F, 8, -8],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      text[name].set(p, name, dx, dy);
    }

    for (const name of Core.POINTS) handles[name].set(state[name]);
    for (const eye of eyes) {
      eye.open.style.display = f.finished ? "" : "none";
      eye.pupil.style.display = f.finished ? "" : "none";
      eye.shut.style.display = f.finished ? "none" : "";
    }

    const degrees = f.angle * 180 / Math.PI;
    if (f.finished) {
      say("The eyes are open! Triangle CEF is equilateral: the angle at C is 60°.");
    } else {
      say("The angle at C is " + degrees.toFixed(1) + "°. Slide E up or down (or F sideways) until the eyes open.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  resetBtn.addEventListener("click", () => { state = Core.start(); render(); });

  board.onTheme(render);
  render();
})();

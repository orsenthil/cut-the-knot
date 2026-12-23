"use strict";

/*
 * The page for Tangent to an Ellipse: drawing and input only. A 400 by 300
 * SVG board holds the ellipse, its four draggable rectangle corners, the five
 * draggable points A-E, the four sides of the pentagon, the Pascal line PQ
 * and the tangent ER. Drag a dot with a pointer, or focus it and use the arrow
 * keys (Shift for a bigger step). This is an illustration, so the status line
 * only describes the construction; no play ever ends with a win or loss.
 */

(function () {
  const Core = TangentToEllipseCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const aux = board.layer("aux");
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

  const first = Core.compute(state);
  const e0 = first.E;
  const ellipseEl = board.el("ellipse", null, "ellipse", shapes);
  const box = board.polygon(state.V, "rect-box", guides);
  const sides = [
    board.line(first.A, first.B, "pentagon-side", shapes),
    board.line(first.B, first.C, "pentagon-side", shapes),
    board.line(first.C, first.D, "pentagon-side", shapes),
    board.line(first.D, first.E, "pentagon-side", shapes),
    board.line(first.E, first.A, "pentagon-side", shapes),
  ];
  const pascalLine = board.line(first.P, first.Q, "pascal-line", guides);
  const tangent = board.line(first.tangent.p, first.tangent.q, "tangent", shapes);

  const dotP = board.point(first.P, "aux-dot", 4, aux);
  const dotQ = board.point(first.Q, "aux-dot", 4, aux);
  const dotR = board.point(first.R, "aux-dot", 4, aux);

  const text = {};
  for (const name of ["A", "B", "C", "D", "E", "P", "Q", "R"]) {
    const auxPoint = ["A", "B", "C", "D", "E"].includes(name) ? state[name] : first[name];
    text[name] = board.label(auxPoint, name, "point-label", 8, -8, labelsLayer);
  }

  const clamp = (q) => ({
    x: Math.max(4, Math.min(Core.WIDTH - 4, q.x)),
    y: Math.max(4, Math.min(Core.HEIGHT - 4, q.y)),
  });

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 7,
      step: 3,
      shift: 12,
      cls: "geom-handle point-handle",
      label: "Point " + name + " on the ellipse. Drag it, or focus it and use the arrow keys.",
      clamp: clamp,
      layer: handlesLayer,
      onMove: (p) => { state = Core.movePoint(state, name, p); render(); },
    });
  }
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state.V[Number(name.slice(1))], {
      r: 6,
      step: 4,
      shift: 16,
      cls: "geom-handle corner-handle",
      label: "Rectangle corner " + name.slice(1) + ". Drag it to resize the ellipse, or focus it and use the arrow keys.",
      clamp: clamp,
      layer: handlesLayer,
      onMove: (p) => { state = Core.moveCorner(state, name, p); render(); },
    });
  }

  function render() {
    const f = Core.compute(state);
    const e = Core.ellipse(state);
    const showEllipse = e.a !== 0 && e.b !== 0;
    ellipseEl.style.display = showEllipse ? "" : "none";
    if (showEllipse) {
      ellipseEl.setAttribute("cx", e.center.x);
      ellipseEl.setAttribute("cy", e.center.y);
      ellipseEl.setAttribute("rx", Math.abs(e.a));
      ellipseEl.setAttribute("ry", Math.abs(e.b));
    }
    box.set(state.V);

    const segs = [f.AB, f.BC, f.CD, f.DE, f.EA];
    for (let i = 0; i < sides.length; i++) sides[i].set(segs[i].p, segs[i].q);

    const hasPQ = Core.finite(f.P) && Core.finite(f.Q) && !!f.LM;
    pascalLine.show(hasPQ);
    dotP.show(Core.finite(f.P));
    dotQ.show(Core.finite(f.Q));
    dotR.show(Core.finite(f.R));
    tangent.show(!!f.tangent);
    if (hasPQ) {
      pascalLine.set(f.P, f.Q);
      dotP.set(f.P);
      dotQ.set(f.Q);
    }
    if (Core.finite(f.R)) dotR.set(f.R);
    if (f.tangent) tangent.set(f.tangent.p, f.tangent.q);

    const spots = {
      A: state.A, B: state.B, C: state.C, D: state.D, E: state.E,
      P: f.P, Q: f.Q, R: f.R,
    };
    const offsets = {
      A: [-16, -8], B: [-16, 9], C: [9, 9], D: [9, -8], E: [-18, -8],
      P: [-16, -11], Q: [9, -11], R: [-16, 10],
    };
    for (const name in spots) {
      const p = spots[name];
      const exists = Core.POINTS.includes(name) || Core.finite(p);
      text[name].show(state.showNames && exists);
      if (exists) text[name].set(p, name, offsets[name][0], offsets[name][1]);
    }

    for (const name of Core.POINTS) handles[name].set(state[name]);
    for (const name of Core.CORNERS) handles[name].set(state.V[Number(name.slice(1))]);
    namesBox.checked = state.showNames;
    say(Core.describe(state));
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

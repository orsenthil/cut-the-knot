"use strict";

/*
 * The page for Tangent Triangle to Ellipse: drawing and input only. All the
 * geometry lives in tangent-triangle-to-ellipse-core.js. A 400 by 300 SVG
 * board holds the ellipse, its dashed bounding rectangle, the two points A
 * and B on the curve, their tangents meeting at S, the chord AB, and the line
 * from S through the midpoint M to the centre O. Drag A, B or any of the four
 * rectangle corners with a pointer, or focus a handle and use the arrow keys
 * (Shift for a bigger step). "Show names" is the applet's only checkbox;
 * Reset restores its opening figure. This is a demo: nothing is won or lost.
 */

(function () {
  const Core = TangentTriangleToEllipseCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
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
  const anywhere = first.center;
  const ellipseEl = board.el("ellipse", null, "ellipse", shapes);
  const box = board.polygon(state.V, "rect-box", guides);
  const chord = board.segment(first.A, first.B, "chord", shapes);
  const tanA = board.line(first.A, first.S, "tangent", guides);
  const tanB = board.line(first.B, first.S, "tangent", guides);
  const midline = board.line(first.S, first.M, "midline", shapes);
  const dotS = board.point(first.S, "aux-dot", 4.5, dots);
  const dotM = board.point(first.M, "aux-dot", 3.5, dots);
  const dotO = board.point(anywhere, "centre-dot", 4.5, dots);

  const text = {};
  for (const name of ["A", "B", "S", "M", "O"]) {
    text[name] = board.label(anywhere, name, "point-label", 8, -8, labelsLayer);
  }

  const clampToBoard = (p, margin) => ({
    x: Math.max(margin, Math.min(Core.WIDTH - margin, p.x)),
    y: Math.max(margin, Math.min(Core.HEIGHT - margin, p.y)),
  });

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 3,
      shift: 12,
      cls: "geom-handle point-handle",
      label: "Point " + name + " on the ellipse. Drag it, or focus it and use the arrow keys.",
      clamp: (q) => clampToBoard(q, 6),
      onMove: (p) => { state = Core.movePoint(state, name, p); render(); },
      layer: handlesLayer,
    });
  }
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state.V[Number(name.slice(1))], {
      r: 6,
      step: 4,
      shift: 16,
      cls: "geom-handle corner-handle",
      label: "Rectangle corner " + name.slice(1) + ". Drag it to reshape the ellipse, or focus it and use the arrow keys.",
      clamp: (q) => {
        const p = clampToBoard(q, 6);
        return Core.cornerAllowed(p) ? p : state.V[Number(name.slice(1))];
      },
      onMove: (p) => { state = Core.moveCorner(state, name, p); render(); },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const e = f.ell;
    const hasEllipse = e.a !== 0 && e.b !== 0;
    const hasS = Core.finite(f.S);

    ellipseEl.style.display = hasEllipse ? "" : "none";
    if (hasEllipse) {
      ellipseEl.setAttribute("cx", e.center.x);
      ellipseEl.setAttribute("cy", e.center.y);
      ellipseEl.setAttribute("rx", Math.abs(e.a));
      ellipseEl.setAttribute("ry", Math.abs(e.b));
    }
    box.set(state.V);
    chord.set(f.A, f.B);
    tanA.show(hasS); tanB.show(hasS); midline.show(hasS);
    dotS.show(hasS); dotM.show(hasS);
    if (hasS) {
      tanA.set(f.A, f.S);
      tanB.set(f.B, f.S);
      midline.set(f.S, f.M);
      dotS.set(f.S);
      dotM.set(f.M);
    }
    dotO.set(f.center);

    const spots = { A: f.A, B: f.B, S: f.S, M: f.M, O: f.center };
    const offsets = { A: [-18, -10], B: [11, 17], S: [9, -16], M: [-18, 16], O: [-19, 17] };
    for (const name in spots) {
      const p = spots[name];
      const exists = name === "A" || name === "B" || name === "O" ||
        ((name === "S" || name === "M") && hasS);
      text[name].show(state.showNames && exists && Core.finite(p) &&
        p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT);
      if (exists && Core.finite(p)) text[name].set(p, name, offsets[name][0], offsets[name][1]);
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

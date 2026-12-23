"use strict";

/*
 * The page for IMO1984_4: drawing and input only, with the geometry in
 * imo1984-4-core.js.  The SVG shows the quadrilateral ABCD, the circles on
 * AB and CD as diameters, their centres O and Q, the feet P and R, the
 * crossings X = CP ∩ BR and Y = DP ∩ AR, and the dotted line XY.  BC and AD
 * are drawn as full lines so parallel sides show as parallel lines.
 *
 * Dragging a corner handle moves that corner (Geom gives it arrow-key
 * support too); dragging inside the quadrilateral moves all four together.
 * The two checkboxes are the applet's "names" and "hint"; hint is disabled
 * while the applet's one-pixel tangency guard hides P or R.  Reset restores
 * the applet's starting figure (the applet itself has no reset button).
 */

(function () {
  const Core = Imo19844Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: circles and extended lines, the quadrilateral,
   * the hint lines over it, the XY line, dots, names, then the handles. */
  const back = board.layer("back");
  const shape = board.layer("shape");
  const guides = board.layer("guides");
  const xy = board.layer("xy");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const abCircle = board.circle(state.A, 0, "circle", back);
  const cdCircle = board.circle(state.C, 0, "circle", back);
  const bcLine = board.line(state.B, state.C, "extended", back);
  const adLine = board.line(state.A, state.D, "extended", back);

  /* Six dashed segments of the proof: C-P, D-P, Q-P, A-R, B-R, O-R. */
  const clueLines = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.A, state.B, "hint-line", guides));

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", shape);
  const xyLine = board.line(state.A, state.B, "xy-line", xy);

  const dotO = board.point(state.A, "center-dot", 4, dots);
  const dotQ = board.point(state.C, "center-dot", 4, dots);
  const dotP = board.point(state.A, "foot-dot", 3.5, dots);
  const dotR = board.point(state.C, "foot-dot", 3.5, dots);
  const dotX = board.point(state.A, "cross-dot", 4, dots);
  const dotY = board.point(state.A, "cross-dot", 4, dots);

  const labels = {};
  for (const key of ["A", "B", "C", "D", "O", "Q", "P", "R", "X", "Y"]) {
    labels[key] = board.label(state.A, key, "point-label", 8, -8, names);
  }

  const handleOptions = (label) => ({
    label, step: 4, shift: 12, r: 11, layer: top,
    clamp: (p) => Core.clampPoint(p) || p,
    onMove: (p, name) => {
      state = Core.move(state, { type: "point", name, point: p });
      render();
    },
  });
  const handleA = board.handle("A", state.A, handleOptions("Corner A. Drag it, or use the arrow keys."));
  const handleB = board.handle("B", state.B, handleOptions("Corner B. Drag it, or use the arrow keys."));
  const handleC = board.handle("C", state.C, handleOptions("Corner C. Drag it, or use the arrow keys."));
  const handleD = board.handle("D", state.D, handleOptions("Corner D. Drag it, or use the arrow keys."));
  const handleList = { A: handleA, B: handleB, C: handleC, D: handleD };

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Ray casting, for "did the drag start inside the quadrilateral". */
  function inside(p, pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > p.y) !== (b.y > p.y)
        && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  }

  /* Offset a label away from the centre of the figure. */
  function outward(p, centre, d) {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const len = Math.hypot(dx, dy) || 1;
    return { dx: (dx / len) * d, dy: (dy / len) * d };
  }

  function render() {
    const g = Core.geometry(state);
    const centre = {
      x: (g.A.x + g.B.x + g.C.x + g.D.x) / 4,
      y: (g.A.y + g.B.y + g.C.y + g.D.y) / 4,
    };

    abCircle.set(g.O, g.abRadius);
    cdCircle.set(g.Q, g.cdRadius);
    bcLine.set(g.B, g.C);
    adLine.set(g.A, g.D);
    quad.set([g.A, g.B, g.C, g.D]);
    for (const name of Core.NAMES) handleList[name].set(g[name]);

    dotO.set(g.O);
    dotQ.set(g.Q);
    const finiteP = !!g.P && Core.finite(g.P);
    const finiteR = !!g.R && Core.finite(g.R);
    dotP.set(finiteP ? g.P : g.O).show(finiteP);
    dotR.set(finiteR ? g.R : g.O).show(finiteR);
    const finiteXY = g.X && g.Y && Core.finite(g.X) && Core.finite(g.Y);
    const showHint = state.options.hint && g.finished;
    dotX.set(finiteXY ? g.X : g.O).show(showHint && finiteXY);
    dotY.set(finiteXY ? g.Y : g.O).show(showHint && finiteXY);
    xyLine.show(showHint && finiteXY);
    if (showHint && finiteXY) xyLine.set(g.X, g.Y);

    const clue = showHint && g.P && g.R
      ? [[g.C, g.P], [g.D, g.P], [g.Q, g.P], [g.A, g.R], [g.B, g.R], [g.O, g.R]]
      : null;
    clueLines.forEach((seg, i) => {
      if (clue) seg.set(clue[i][0], clue[i][1]);
      seg.show(!!clue);
    });

    const showNames = state.options.names;
    for (const name of ["A", "B", "C", "D"]) {
      const off = outward(g[name], centre, 18);
      labels[name].set(g[name], name, off.dx, off.dy).show(showNames);
    }
    labels.O.set(g.O, "O", -18, -8).show(showNames);
    labels.Q.set(g.Q, "Q", 8, 18).show(showNames);
    // The applet keeps the P and R names off the O and Q names when they
    // would collide (its ten-pixel test).
    labels.P.set(finiteP ? g.P : g.O, "P", 8, 18).show(showNames && finiteP && Core.dist(g.O, g.P) > 10);
    labels.R.set(finiteR ? g.R : g.Q, "R", 8, -10).show(showNames && finiteR && Core.dist(g.Q, g.R) > 10);
    labels.X.set(finiteXY ? g.X : g.O, "X", 10, -10).show(showNames && finiteXY);
    labels.Y.set(finiteXY ? g.Y : g.O, "Y", 10, 16).show(showNames && finiteXY);

    // The applet enables the hint checkbox only while P and R are drawn.
    hintBox.checked = state.options.hint;
    hintBox.disabled = !g.finished;
    namesBox.checked = state.options.names;

    say(Core.describe(state), Core.result(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  namesBox.addEventListener("change", () => {
    state = Core.move(state, { type: "option", name: "names", value: namesBox.checked });
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.move(state, { type: "option", name: "hint", value: hintBox.checked });
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  /* Dragging inside the quadrilateral moves all four corners together. */
  let shapeDrag = null;
  board.root.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    if (!inside(p, [state.A, state.B, state.C, state.D])) return;
    shapeDrag = { origin: state, from: p };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!shapeDrag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.move(shapeDrag.origin, {
      type: "shape",
      delta: { x: p.x - shapeDrag.from.x, y: p.y - shapeDrag.from.y },
    });
    render();
    e.preventDefault();
  });
  const endShapeDrag = () => { shapeDrag = null; };
  board.root.addEventListener("pointerup", endShapeDrag);
  board.root.addEventListener("pointercancel", endShapeDrag);

  // SVG colours are CSS classes, so a theme flip is just a redraw.
  board.onTheme(render);
  render();
})();

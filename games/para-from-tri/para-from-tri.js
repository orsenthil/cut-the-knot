"use strict";

/*
 * The page for Para From Tri: drawing and input only; the construction lives
 * in para-from-tri-core.js. Four focusable red corner handles stand for A, B,
 * C and D. The four blue apices P, Q, R and S are not handles (the applet
 * makes them neither drawable nor draggable); they jump to their equilateral
 * spots whenever a corner or the whole quadrilateral moves. Dragging inside
 * the quadrilateral slides all four corners together, exactly as the
 * applet's MoveablePoly does. There is no win or loss: the picture counts as
 * explored after the first change.
 */

(function () {
  const Core = ParaFromTriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const svg = board.root;

  const layers = {
    fill: board.layer("fill"),
    sides: board.layer("sides"),
    para: board.layer("para"),
    apex: board.layer("apex"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const shape = board.polygon([state.A, state.B, state.C, state.D], "quad-fill", layers.fill);
  const sideLines = Array.from({ length: 8 }, () => board.line(state.A, state.B, "tri-side", layers.sides));
  const paraLines = Array.from({ length: 4 }, () => board.line(state.A, state.B, "para-side", layers.para));
  const apexDots = Core.APEX.map(() => board.point(state.A, "apex-dot", 8, layers.apex));
  const pointLabels = {};
  const offsets = {
    A: [-18, -10], B: [-18, -10], C: [-18, -10], D: [-18, -10],
    P: [8, -8], Q: [8, -8], R: [8, -8], S: [8, -8],
  };
  for (const name of [...Core.BASE, ...Core.APEX]) {
    const [dx, dy] = offsets[name];
    pointLabels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.BASE) {
    handles[name] = board.handle(name, state[name], {
      r: 18,          // enlarged from the applet's 4px dot for touch screens
      step: 3,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys (Shift for bigger steps).",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        "Moved corner " + which + ". Its equilateral neighbours jumped to new spots; PQRS is still a parallelogram."),
    });
  }

  function draw() {
    const g = Core.compute(state);
    shape.set(g.corners);
    g.sides.forEach((line, i) => sideLines[i].set(line.a, line.b));
    g.parallelogram.forEach((line, i) => {
      paraLines[i].set(line.a, line.b);
      paraLines[i].show(state.showPara);
    });
    Core.APEX.forEach((name, i) => apexDots[i].set(g.apex[name]));
    for (const name of Core.BASE) {
      handles[name].set(state[name]);
      pointLabels[name].set(state[name]).show(state.showNames);
    }
    for (const name of Core.APEX) {
      pointLabels[name].set(g.apex[name]).show(state.showNames);
    }
  }

  function statusText() {
    const r = Core.residuals(state);
    if (r.centreErrorScaled > 1e-6) {
      return "The four new corners no longer close into a parallelogram. Move a corner to try again.";
    }
    if (!state.explored) {
      return "Drag a corner dot, or drag inside the shape. The four smaller points make equilateral triangles on its sides.";
    }
    return "PQRS is a parallelogram: P and R meet at the same midpoint as Q and S. Press the two display buttons to see more.";
  }

  function updateButtons() {
    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
    document.getElementById("paraBtn").setAttribute("aria-pressed", String(state.showPara));
  }

  /** Redraw, speak the result and save the board-unit position for the tutor. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move cannot be made here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "names" },
      state.showNames
        ? "Names hidden: drag the red corners to explore the shape."
        : "Names on: A, B, C, D and the four new points P, Q, R, S are labelled."));
  document.getElementById("paraBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "para" },
      state.showPara
        ? "Parallelogram hidden: only the eight triangle sides are drawn."
        : "Parallelogram on: the highlighted sides join P, Q, R and S into a four-sided figure."));
  document.getElementById("newBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening quadrilateral; the two display choices stay as they are."));

  /*
   * Mover.IsHit tries the four corners first and the MoveablePoly last, so
   * a pointer on a corner moves just that corner; a pointer inside the
   * quadrilateral translates all four. Geom handles own the corners, and
   * this listener owns the interior, with coordinates mapped through the
   * SVG's own transform so the shape works at phone width too.
   */
  let slide = null;
  shape.node.addEventListener("pointerdown", (e) => {
    if (slide) return;
    const p = board.toLocal(e.clientX, e.clientY);
    slide = { id: e.pointerId, last: p };
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!slide || e.pointerId !== slide.id) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const by = { x: p.x - slide.last.x, y: p.y - slide.last.y };
    slide.last = p;
    apply({ type: "translate", by },
      "Slid the whole quadrilateral: each blue apex followed its own side.");
    e.preventDefault();
  });
  const endSlide = (e) => { if (slide && e.pointerId === slide.id) slide = null; };
  svg.addEventListener("pointerup", endSlide);
  svg.addEventListener("pointercancel", endSlide);
  svg.addEventListener("lostpointercapture", endSlide);

  // SVG classes read the site's colour tokens, so a theme flip needs no new
  // colours; redrawing anyway keeps the drawing and the saved state in sync.
  board.onTheme(() => draw());
  render();
})();

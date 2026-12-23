"use strict";

/*
 * The page for Polygon To Triangle: drawing and input only; the construction
 * and its faithful quirks live in polygon-to-triangle-core.js. Every current
 * corner is a focusable SVG handle. Pointer drags and arrow keys both feed the
 * core's grab -> dragTo -> finishDrag sequence, so the corner slides parallel
 * to the opposite diagonal and a collinear neighbour drops off exactly as in
 * the Java applet. There is no win or loss: changing the picture marks the
 * play as explored.
 */

(function () {
  const Core = PolygonToTriangleCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    shape: board.layer("shape"),
    dependent: board.layer("dependent"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start({
    n: Number(nInput.value),
    seed: Math.floor(Math.random() * 4294967296),
  });
  const remembered = (i) => "Drag it, or focus it and use the arrow keys to move it.";

  /** The line the applet draws in orange while a corner is being sheared. */
  function shearLine(i) {
    const pts = state.points, n = pts.length;
    if (i < 0 || i >= n) return null;
    const prev = (i + n - 1) % n, next = (i + 1) % n;
    return { a: pts[i], b: Core.parallelPoint(pts[i], pts[prev], pts[next]) };
  }

  // Fixed pools keep each SVG node (and therefore keyboard focus) alive when
  // a corner disappears or a new polygon has more corners.
  const polygonShape = board.polygon(state.points, "polygon", layers.shape);
  const guideLines = [0, 1].map((i) => board.line(state.points[0], state.points[1],
    i === 0 ? "guide diagonal-guide" : "guide slide-guide", layers.guides));
  const dependentDots = [];
  const cornerLabels = [];
  const handles = [];
  for (let i = 0; i < Core.MAX_N; i++) {
    dependentDots.push(board.point(state.points[0], "dependent-dot", 5, layers.dependent));
    cornerLabels.push(board.label(state.points[0], "V" + i, "corner-label", 8, -9, layers.labels));
    const handle = board.handle("V" + i, state.points[0] || { x: 0, y: 0 }, {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner V" + i + ". " + remembered(i),
      describe: (p) => "At board position " + Math.round(p.x) + ", " + Math.round(p.y) +
        ". " + remembered(i),
      clamp: (q) => {
        if (!state.drag || state.drag.index !== i) return q;
        const line = shearLine(i);
        return line ? (Core.project(q, line.a, line.b) || q) : q;
      },
      onMove: (p) => moveCorner(i, p),
    });
    handles.push(handle);
    handle.node.addEventListener("pointerdown", () => grabCorner(i));
    handle.node.addEventListener("keyup", (e) => {
      if (/^Arrow/.test(e.key)) finishCornerDrag(i);
    });
  }
  // Geom captures the pointer on the <svg>, so pointerup arrives there rather
  // than at the handle. End whichever shear is in progress.
  for (const type of ["pointerup", "pointercancel"]) {
    board.root.addEventListener(type, () => {
      if (state.drag) finishCornerDrag(state.drag.index);
    });
  }

  /** Same marker as the other ports: the record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    // Many corners need a roomier board; it slides inside .stage on a phone
    // instead of piling the handles and their names on top of each other.
    const many = state.n >= 20;
    board.root.style.minWidth = many ? "52rem" : "";
    const radius = many ? 6.5 : 11;
    polygonShape.set(state.points);

    const drag = state.drag;
    for (let i = 0; i < guideLines.length; i++) {
      const n = state.points.length;
      let line = null;
      if (drag && n > 2) {
        const j = drag.index;
        const prev = (j + n - 1) % n, next = (j + 1) % n;
        line = i === 0
          ? { a: state.points[prev], b: state.points[next] }
          : shearLine(j);
      }
      guideLines[i].show(!!line);
      if (line) guideLines[i].set(line.a, line.b);
    }

    for (let i = 0; i < dependentDots.length; i++) {
      const mark = state.removed[i];
      dependentDots[i].show(!!mark);
      if (mark) dependentDots[i].set(mark.point);
    }

    for (let i = 0; i < handles.length; i++) {
      const p = state.points[i];
      const shown = !!p;
      handles[i].show(shown);
      cornerLabels[i].show(shown && !many);
      if (shown) {
        handles[i].set(p);
        handles[i].node.setAttribute("r", radius);
        cornerLabels[i].set(p);
      }
    }
    if (document.activeElement === document.body && state.drag) {
      // A pointer press may focus the SVG root; keep the dragged corner focusable.
      handles[state.drag.index].node.focus({ preventScroll: true });
    }
  }

  function statusText() {
    if (state.last && state.last.type === "remove") {
      return "Corner V" + state.last.dragged + " slid onto the side: " + state.points.length +
        " corners left, and the area is unchanged.";
    }
    if (state.points.length === 3) {
      return "Three corners left: a triangle with the same area as the polygon you started with.";
    }
    if (state.drag) {
      return "Shearing corner V" + state.drag.index + " along its line; the coloured ear keeps its area.";
    }
    return "Drag a blue corner along its dotted line, or focus it and use the arrow keys " +
      "(Shift for bigger steps). When a neighbour lines up with the new side it disappears.";
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    nInput.value = String(state.n);
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function grabCorner(i) {
    if (state.drag && state.drag.index === i) return;
    const grabbed = Core.grab(state, i);
    if (!grabbed) return;
    state = grabbed;
    render();
  }

  function moveCorner(i, p) {
    if (!state.drag || state.drag.index !== i) grabCorner(i);
    const next = Core.dragTo(state, p);
    if (!next) return;
    state = next;
    render();
  }

  function finishCornerDrag(i) {
    if (!state.drag || state.drag.index !== i) return;
    const dragged = state.drag.index;
    const next = Core.finishDrag(state);
    if (!next) return;
    state = next;
    let note;
    if (state.last && state.last.type === "remove") {
      note = state.points.length === 3
        ? "Three corners left: a triangle with the same area as the polygon you started with."
        : "Corner slid onto the side and was removed: now a " + state.points.length +
          "-gon with the same area.";
      const place = state.last.index < dragged ? dragged - 1 : dragged;
      if (handles[place]) handles[place].node.focus({ preventScroll: true });
    } else {
      note = "Corner V" + dragged + " was sheared; the ear and the whole polygon kept their area.";
    }
    render(note);
  }

  function changeN(value) {
    const n = Core.clampN(value);
    const next = Core.setN(state, n);
    if (!next) return;
    state = next;
    render("New " + n + "-gon: drag a corner to shear it towards a triangle of the same area.");
  }

  nInput.addEventListener("change", () => changeN(nInput.value));
  document.getElementById("nDown").addEventListener("click", () => changeN(Core.clampN(nInput.value) - 1));
  document.getElementById("nUp").addEventListener("click", () => changeN(Core.clampN(nInput.value) + 1));
  document.getElementById("zoomInBtn").addEventListener("click", () => {
    const next = Core.zoom(state, "in");
    if (!next) return;
    state = next;
    render("Zoomed in: the polygon is 1.2 times wider, so it covers 1.44 times as much board area.");
  });
  document.getElementById("zoomOutBtn").addEventListener("click", () => {
    const next = Core.zoom(state, "out");
    if (!next) return;
    state = next;
    render("Zoomed out: the polygon is a fifth smaller on each side, but the shear still keeps its area.");
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    const next = Core.reset(state, { n: state.n });
    if (!next) return;
    state = next;
    render("New " + state.n + "-gon: drag a corner until a neighbour drops off.");
  });

  board.onTheme(() => draw());
  render();
})();

"use strict";

/*
 * The page for Monge via Desargues: drawing and input only. The geometry is
 * in monge-desargues-core.js. Three circles can be moved whole, or by their
 * centres or by either boundary point; the SVG keeps nine focusable handles
 * and a transparent stroke for dragging each circle. Every redraw re-sets the
 * same SVG nodes, so the keyboard focus stays where the player put it.
 * "Names", "Line" and "Hint" mirror the applet's three check boxes.
 * There is no win or loss: the three homothety centres stay collinear.
 */

(function () {
  const Core = MongeDesarguesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  // Back to front: the hint triangles, circles, tangents, Monge line, dots,
  // labels, invisible circle strokes, and finally the draggable points.
  const layers = {
    hint: board.layer("hint"),
    circles: board.layer("circles"),
    tangents: board.layer("tangents"),
    monge: board.layer("monge"),
    labels: board.layer("labels"),
    hits: board.layer("hits"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for a finished exploration, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const hintTriangles = [
    board.polygon(state.a, "hint-triangle tri-a", layers.hint),
    board.polygon(state.b, "hint-triangle tri-b", layers.hint),
  ];
  const diameters = [0, 1, 2].map(() => board.segment(state.a[0], state.b[0], "diameter", layers.hint));
  const circles = [0, 1, 2].map(() => board.circle(state.c[0], 1, "geom-circle", layers.circles));
  const tangentLines = [0, 1, 2].map(() => [
    board.line(state.c[0], state.b[0], "tangent tangent-chosen", layers.tangents),
    board.line(state.c[0], state.b[0], "tangent tangent-other", layers.tangents),
  ]);
  const mongeLine = board.line(state.c[0], state.c[1], "monge-line", layers.monge);
  const mongeDots = Core.CENTRE_NAMES.map((name) =>
    board.point(state.c[0], "monge-dot", 5, layers.monge));
  const centreLabels = Core.CENTRE_NAMES.map((name) =>
    board.label(state.c[0], name, "point-label", 7, -8, layers.labels));

  const pointOffsets = { a: [-15, -9], b: [-15, -9] };
  const pointLabels = {};
  for (const family of ["a", "b"]) {
    for (let i = 0; i < 3; i++) {
      const name = (family === "a" ? "A" : "B") + (i + 1);
      pointLabels[name] = board.label(state[family][i], name, "point-label",
        pointOffsets[family][0], pointOffsets[family][1], layers.labels);
    }
  }

  const circleHits = [0, 1, 2].map(() => board.el("circle", null, "circle-hit", layers.hits));

  const handles = {};
  for (let i = 0; i < 3; i++) {
    handles["c" + i] = board.handle("O" + (i + 1), state.c[i], {
      r: 8,
      step: 3,
      cls: "geom-handle centre-handle",
      layer: layers.handles,
      label: "Centre of circle " + (i + 1) + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p) => apply({ type: "center", index: i, point: Core.clampPoint(p) }),
    });
    for (const family of ["a", "b"]) {
      const name = (family === "a" ? "A" : "B") + (i + 1);
      handles[name] = board.handle(name, state[family][i], {
        r: 8,
        step: 3,
        cls: "geom-handle corner-handle",
        layer: layers.handles,
        label: "Point " + name + " on circle " + (i + 1) +
          ". Drag it, or focus it and use the arrow keys to move it.",
        describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
        onMove: (p) => apply({ type: "point", family, index: i, point: Core.clampPoint(p) }),
      });
    }
  }

  function draw() {
    const g = Core.compute(state);
    const hint = state.options.hint;
    const names = state.options.names;

    for (let i = 0; i < 3; i++) {
      circles[i].set(state.c[i], g.radii[i]);
      circleHits[i].setAttribute("cx", state.c[i].x);
      circleHits[i].setAttribute("cy", state.c[i].y);
      circleHits[i].setAttribute("r", Math.max(4, g.radii[i]));
      handles["c" + i].set(state.c[i]);
      for (const family of ["a", "b"]) {
        const name = (family === "a" ? "A" : "B") + (i + 1);
        handles[name].set(state[family][i]);
        pointLabels[name].set(state[family][i]).show(names);
      }
      diameters[i].set(g.diameters[i][0], g.diameters[i][1]).show(hint);
      tangentLines[i][0].set(g.tangents[i].lines[0].a, g.tangents[i].lines[0].b)
        .show(g.tangents[i].ok && g.selected[i] === g.tangents[i].lines[0]);
      tangentLines[i][1].set(g.tangents[i].lines[1].a, g.tangents[i].lines[1].b)
        .show(g.tangents[i].ok);
      const centre = g.centres[i];
      const shown = Core.finite(centre);
      mongeDots[i].set(shown ? centre : state.c[0]).show(shown);
      centreLabels[i].set(shown ? centre : state.c[0]).show(shown && names);
    }
    hintTriangles[0].set(state.a).show(hint);
    hintTriangles[1].set(state.b).show(hint);

    const axisShown = state.options.line && g.axis.every(Core.finite);
    mongeLine.set(axisShown ? g.axis[0] : state.c[0], axisShown ? g.axis[1] : state.c[1])
      .show(axisShown);

    for (const button of Object.values(buttons)) {
      button.setAttribute("aria-pressed", String(state.options[button.dataset.option]));
    }
  }

  function statusText() {
    const g = Core.compute(state);
    const r = Core.residuals(state);
    if (!g.centres.every(Core.finite)) {
      return "Two circles have equal radii: their tangents are parallel and that meeting point is far away.";
    }
    if (state.moves === 0) {
      return "Three circles, three pairs of tangents: the yellow spots X, Y and Z lie on one straight line.";
    }
    return "The yellow spots X, Y and Z still lie on one straight line.";
  }

  /** Redraw, speak the result and save the position for the player's record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot sit exactly on its circle's centre.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  // Dragging the transparent stroke of a circle moves the whole circle.
  let dragging = null;
  for (let i = 0; i < 3; i++) {
    circleHits[i].addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      dragging = { index: i, start: board.toLocal(e.clientX, e.clientY), base: Core.copyPoint(state.c[i]) };
      if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
  }
  board.root.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const p = board.toLocal(e.clientX, e.clientY);
    apply({ type: "circle", index: dragging.index,
      point: Core.clampPoint(Core.add(dragging.base, Core.sub(p, dragging.start))) });
    e.preventDefault();
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(event, () => { dragging = null; });
  }

  const buttons = {
    names: document.getElementById("namesBtn"),
    line: document.getElementById("lineBtn"),
    hint: document.getElementById("hintBtn"),
  };
  for (const button of Object.values(buttons)) {
    button.dataset.option = button.id.replace("Btn", "");
    button.addEventListener("click", () => {
      const name = button.dataset.option;
      apply({ type: "option", name, value: !state.options[name] });
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" });
  });

  // The shapes are class-styled, so a theme flip only needs the same redraw.
  board.onTheme(() => draw());

  render();
})();

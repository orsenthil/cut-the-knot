"use strict";

/*
 * The page for Parabola Mesh: drawing and input only; all the geometry is in
 * parabola-mesh-core.js. A centre S and a stack of points carry the SVG
 * handles. Each neighbouring pair of points gets n joining lines, drawn from
 * the core's rounded endpoints; one ray from S to every point is drawn behind
 * them. There is no win or loss — the picture counts as explored once the
 * player changes it.
 */

(function () {
  const Core = ParabolaMeshCore;
  const statusEl = document.getElementById("status");
  const stageEl = document.getElementById("stage");
  const board = Geom.board("board");

  const layers = {
    rays: board.layer("rays"),
    mesh: board.layer("mesh"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let centered = false;
  const handles = new Map();
  const labels = new Map();
  const rayPool = [];
  const meshPool = [];

  /** Shows a line under the game. "done" is how the record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function ensureHandle(name, p) {
    let h = handles.get(name);
    if (!h) {
      h = board.handle(name, p, {
        r: 16,
        step: 3,
        shift: 5,
        layer: layers.handles,
        cls: "geom-handle mesh-handle" + (name === "O" ? " centre-handle" : ""),
        label: name === "O"
          ? "Point O. This is S, the centre. Drag it, or focus it and use the arrow keys to move it."
          : "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
        describe: (q) => "at board position " + Math.round(q.x) + ", " + Math.round(q.y) + ".",
        clamp: (q) => Core.clampPoint(q),
        onMove: (q, which) => apply({ type: "point", name: which, point: q }),
      });
      handles.set(name, h);
    }
    h.set(p).show(true);
    return h;
  }

  function ensureLabel(name, text, p) {
    let l = labels.get(name);
    if (!l) {
      l = board.label(p, text, "point-label", 13, -13, layers.labels);
      labels.set(name, l);
    }
    l.set(p, text).show(true);
    return l;
  }

  function draw() {
    const g = Core.compute(state);
    g.spokes.forEach((ray, i) => {
      const shape = rayPool[i] || board.segment(ray.a, ray.b, "spoke", layers.rays);
      if (!rayPool[i]) rayPool.push(shape);
      shape.set(ray.a, ray.b).show(true);
    });
    rayPool.forEach((shape, i) => { if (i >= g.spokes.length) shape.show(false); });

    const used = new Set();
    g.lines.forEach((line) => {
      const key = line.pair + ":" + line.k;
      used.add(key);
      let shape = meshPool.find((s) => s.key === key);
      if (!shape) {
        shape = board.segment(line.from, line.to, "mesh-line", layers.mesh);
        shape.key = key;
        meshPool.push(shape);
      }
      shape.node.setAttribute("class", "mesh-line mesh-" + line.color);
      shape.set(line.from, line.to).show(true);
    });
    meshPool.forEach((shape) => { if (!used.has(shape.key)) shape.show(false); });

    ensureHandle("O", state.O);
    ensureLabel("O", "S", state.O);
    state.points.forEach((p, i) => {
      const name = Core.pointName(i);
      ensureHandle(name, p);
      ensureLabel(name, name, p);
    });
    for (const [name, h] of handles) {
      if (name !== "O" && Core.pointIndex(name) >= state.points.length) h.show(false);
    }
    for (const [name, l] of labels) {
      if (name !== "O" && Core.pointIndex(name) >= state.points.length) l.show(false);
    }

    document.getElementById("nInput").value = String(state.n);
    document.getElementById("removeBtn").disabled = state.points.length <= 2;
    document.getElementById("alt1").checked = state.alternate1;
    document.getElementById("alt2").checked = state.alternate2;

    // On a narrow screen the board slides inside .stage: start in the middle,
    // where S and the first two points sit, instead of at its left edge.
    if (!centered && stageEl.scrollWidth > stageEl.clientWidth + 1) {
      stageEl.scrollLeft = (stageEl.scrollWidth - stageEl.clientWidth) / 2;
      centered = true;
    }
  }

  function statusText() {
    const count = Core.pairs(state).length;
    const lines = count * state.n;
    const colors = state.alternate1 && state.alternate2
      ? " Every second line is green and the meshes swap blue and red."
      : state.alternate1 ? " Every second line is green."
        : state.alternate2 ? " Successive meshes swap blue and red." : "";
    return count + (count === 1 ? " mesh of " : " meshes of ") + state.n +
      " lines, " + lines + " in all. Drag S, A or B (or focus a point and press the arrow keys) to reshape the curve." + colors;
  }

  /** Redraw, speak the result and save the position for the record and tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available; there must always be two points on the stack.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("nInput").addEventListener("change", (e) =>
    apply({ type: "n", n: Number(e.target.value) }));
  document.getElementById("minusBtn").addEventListener("click", () =>
    apply({ type: "n", n: state.n - 1 }, "One fewer line in every mesh."));
  document.getElementById("plusBtn").addEventListener("click", () =>
    apply({ type: "n", n: state.n + 1 }, "One more line in every mesh."));
  document.getElementById("addBtn").addEventListener("click", () =>
    apply({ type: "add" }, "A new point joins the stack, so one more mesh of lines appears."));
  document.getElementById("removeBtn").addEventListener("click", () =>
    apply({ type: "remove" }, "The newest point is gone; its mesh of lines went with it."));
  document.getElementById("alt1").addEventListener("change", (e) =>
    apply({ type: "toggle1", on: e.target.checked },
      e.target.checked ? "Every second line is now green." : "All the lines in a mesh share one colour again."));
  document.getElementById("alt2").addEventListener("change", (e) =>
    apply({ type: "toggle2", on: e.target.checked },
      e.target.checked ? "Successive meshes now swap between blue and red." : "Every mesh is blue again."));
  document.getElementById("resetBtn").addEventListener("click", () => {
    centered = false;
    apply({ type: "reset" }, "Back to the three starting points; your choices of n and colours stay.");
  });

  // Classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing keeps the handles and their focus in sync.
  board.onTheme(() => draw());
  render();
})();

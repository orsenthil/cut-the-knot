"use strict";

/*
 * The page for Parallelogram Iterations: drawing and input only. The rule that
 * makes each new parallelogram, the 0..200 count and the ellipse computation
 * all live in parallelogram-iterations-core.js.
 *
 * Three focusable blue handles A, B and D can be dragged or moved with the
 * arrow keys (Shift for bigger steps); C is always B+D-A and is not draggable,
 * as in the applet. Every SVG object is created once and only updated on a
 * redraw, so a handle keeps keyboard focus while the copies change. There is
 * no win or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = ParallelogramIterationsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const iterInput = document.getElementById("iterInput");
  const pathsBox = document.getElementById("pathsBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front: paths, copies, dots, names, draggable corners. */
  const layers = {
    orbits: board.layer("orbits"),
    copies: board.layer("copies"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  /* Show a line under the picture. "done" is how the record sees an explored
     illustration; there is no win or lose here. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* A pool of 201 outlines and dots: the applet also keeps every copy. */
  const copies = [];
  const dotA = [], dotB = [], dotCD = [];
  const origin = [state.A, state.B, state.C, state.D];
  for (let k = 0; k <= Core.MAX_N; k++) {
    copies.push(board.polygon(origin, "para", layers.copies));
    dotA.push(board.point(origin[0], "dot-a", 3.5, layers.dots));
    dotB.push(board.point(origin[1], "dot-b", 3.5, layers.dots));
    dotCD.push(board.point(origin[2], "dot-cd", 3.5, layers.dots));
  }

  /* The ellipse helper draws x^T H x / r^2 = 1 for each of the three orbits. */
  function ellipse() {
    const node = board.el("ellipse", { cx: 0, cy: 0, rx: 0, ry: 0 }, "orbit", layers.orbits);
    return {
      node,
      set(c, rx, ry, angle) {
        node.setAttribute("cx", c.x);
        node.setAttribute("cy", c.y);
        node.setAttribute("rx", rx);
        node.setAttribute("ry", ry);
        node.setAttribute("transform", `rotate(${angle} ${c.x} ${c.y})`);
      },
      show(on) { node.style.display = on ? "" : "none"; },
    };
  }
  const orbits = ["A", "B", "CD"].map(ellipse);

  /* C is computed, never dragged. The applet draws it as a plain dot. */
  const cDot = board.point(state.C, "corner-c", 9, layers.handles);

  const offsets = { A: [-17, -10], B: [8, -10], C: [8, 17], D: [-18, 17] };
  const primeOffsets = { "A'": [-24, -11], "B'": [9, -11], "C'": [9, 17], "D'": [-24, 17] };
  const labels = {};
  for (const name of Core.CORNERS) {
    labels[name] = board.label(state[name], name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }
  const primes = {};
  for (const name of Object.keys(primeOffsets)) {
    primes[name] = board.label(state.A, name, "point-label prime-label",
      primeOffsets[name][0], primeOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle move-handle",
      layer: layers.handles,
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Draw the whole vector of parallelograms plus the three orbit curves. */
  function draw() {
    const out = Core.compute(state);
    const g = out.geometry;
    const all = Core.chain(state, Core.MAX_N);

    for (let k = 0; k <= Core.MAX_N; k++) {
      const on = k <= state.n;
      copies[k].set(all[k]).show(on);
      copies[k].node.setAttribute("class", k === state.n ? "para para-last" :
        k === 0 ? "para para-first" : "para");
      dotA[k].set(all[k][0]).show(on && k > 0);
      dotB[k].set(all[k][1]).show(on && k > 0);
      dotCD[k].set(all[k][2]).show(on && k > 0);
    }

    cDot.set(out.corners[2]);
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    for (const name of Core.CORNERS) labels[name].set(state[name], name);
    // ShowNames() in the applet names A',B',C',D' only when there is exactly
    // one generated copy: a small faithful quirk of the original.
    const showPrimes = state.n === 1;
    for (const name of Object.keys(primes)) {
      const at = showPrimes ? all[1][Core.CORNERS.indexOf(name[0])] : state.A;
      primes[name].set(at, name).show(showPrimes);
    }

    const show = state.showOrbits && !!g && Number.isFinite(g.axes.a) && Number.isFinite(g.axes.b);
    ["A", "B", "CD"].forEach((key, i) => {
      const radius = g && g.radii[key];
      const scale = radius > 0 ? Math.sqrt(radius) : 0;
      if (show && scale > 0 && scale < 1e5) {
        orbits[i].set(g.center, g.axes.a * scale, g.axes.b * scale, g.axes.angle);
      }
      orbits[i].show(show && scale > 0 && scale < 1e5);
    });
  }

  /** Redraw, speak the picture and save plain board data for the record. */
  function render() {
    draw();
    iterInput.value = String(state.n);
    pathsBox.checked = state.showOrbits;
    say(Core.describe(state), Core.result(state));
    if (window.Track) {
      const g = Core.geometry(state);
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        n: state.n, showOrbits: state.showOrbits, explored: state.explored,
        center: g ? g.center : null, circle: g ? g.circle : null,
      });
    }
  }

  /** Apply one core move. An impossible move leaves the picture unchanged. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  iterInput.addEventListener("input", () => {
    if (iterInput.value === "") return;
    const n = Number(iterInput.value);
    if (Number.isFinite(n)) apply({ type: "iterations", n });
  });
  pathsBox.addEventListener("change", () => apply({ type: "showOrbits", value: pathsBox.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  // Colours come from CSS tokens, but a theme flip is still a good time to
  // refresh the saved position and the ellipse paths.
  board.onTheme(render);
  render();
})();

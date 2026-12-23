"use strict";

/*
 * The page for Parallels Through Point: drawing and input only; every area and
 * crossing is computed in parallels-through-point-core.js. Four focusable
 * handles A, B, C and R stand on the SVG board. The three parallels, the six
 * small triangles, the three corner parallelograms and the point letters are
 * rebuilt from the core on every redraw using the same SVG nodes, so keyboard
 * focus survives an arrow-key move. The two fill views and the Names checkbox
 * mirror the applet's panel; Reset restores its opening picture.
 */

(function () {
  const Core = ParallelsThroughPointCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const parBox = document.getElementById("viewParallelograms");
  const triBox = document.getElementById("viewTriangles");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    fills: board.layer("fills"),
    altFills: board.layer("alt-fills"),
    edges: board.layer("edges"),
    parallels: board.layer("parallels"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line; the shared record watches its win/lose/done classes. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const backdrop = board.polygon([state.A, state.B, state.C], "tri-back", layers.fills);
  const mainTriangles = ["JMR", "PQR", "KNR"].map(() =>
    board.polygon([state.A, state.B, state.R], "main-tri", layers.fills));
  const secondaryTriangles = ["JNR", "KQR", "MPR"].map(() =>
    board.polygon([state.A, state.B, state.R], "alt-tri", layers.altFills));
  const parallelograms = ["BKRQ", "AMRP", "CJRN"].map(() =>
    board.polygon([state.A, state.B, state.R, state.R], "para", layers.altFills));

  const sides = [
    board.segment(state.A, state.B, "edge", layers.edges),
    board.segment(state.B, state.C, "edge", layers.edges),
    board.segment(state.C, state.A, "edge", layers.edges),
  ];
  const parallels = ["JQ", "KM", "NP"].map(() =>
    board.segment(state.R, state.R, "parallel", layers.parallels));
  const dots = ["J", "K", "M", "N", "P", "Q"].map(() =>
    board.point(state.R, "cross-dot", 4, layers.dots));

  const offsets = {
    A: [-17, -10], B: [8, -8], C: [8, 18], R: [-17, 18],
    J: [-18, -8], K: [8, -8], M: [8, -8], N: [8, 18], P: [8, 18], Q: [-18, 18],
  };
  const labels = {};
  for (const name of ["A", "B", "C", "R", "J", "K", "M", "N", "P", "Q"]) {
    labels[name] = board.label(state.R, name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 1,
      shift: 5,
      cls: "geom-handle " + (name === "R" ? "inner-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    const ok = g.valid;
    const at = (name) => (ok ? g.points[name] : state.R);
    const fallback = [state.R, state.R, state.R];
    const fallbackQuad = [state.R, state.R, state.R, state.R];

    backdrop.set(ok ? [g.A, g.B, g.C] : [state.A, state.B, state.C]);
    sides[0].set(state.A, state.B);
    sides[1].set(state.B, state.C);
    sides[2].set(state.C, state.A);

    ["JMR", "PQR", "KNR"].forEach((name, i) => {
      const pts = ok ? g.triangles[name] : fallback;
      mainTriangles[i].show(ok).set(pts);
    });
    ["JNR", "KQR", "MPR"].forEach((name, i) => {
      const pts = ok && state.view === "triangles" ? g.triangles[name] : fallback;
      secondaryTriangles[i].show(ok && state.view === "triangles").set(pts);
    });
    ["BKRQ", "AMRP", "CJRN"].forEach((name, i) => {
      const pts = ok && state.view === "parallelograms" ? g.parallelograms[name] : fallbackQuad;
      parallelograms[i].show(ok && state.view === "parallelograms").set(pts);
    });

    ["JQ", "KM", "NP"].forEach((name, i) => {
      const ends = ok ? g.lines[name] : [state.R, state.R];
      parallels[i].show(ok).set(ends[0], ends[1]);
    });
    const dotNames = ["J", "K", "M", "N", "P", "Q"];
    dotNames.forEach((name, i) => dots[i].show(ok).set(at(name)));

    for (const name of ["A", "B", "C", "R"]) {
      labels[name].show(state.names).set(state[name]);
    }
    for (const name of dotNames) {
      labels[name].show(state.names && ok).set(at(name));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    namesBox.checked = state.names;
    parBox.checked = state.view === "parallelograms";
    triBox.checked = state.view === "triangles";
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false; // a refused move leaves the picture exactly as it was
    state = next;
    render();
    return true;
  }

  namesBox.addEventListener("change", () =>
    apply({ type: "names", value: namesBox.checked }));
  parBox.addEventListener("change", () => {
    if (parBox.checked) apply({ type: "view", value: "parallelograms" });
  });
  triBox.addEventListener("change", () => {
    if (triBox.checked) apply({ type: "view", value: "triangles" });
  });
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(() => draw());
  render();
})();

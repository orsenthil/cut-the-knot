"use strict";

/*
 * The page for Medial Parallel: drawing and input only. The geometry is in
 * medial-parallel-core.js. The SVG is the applet's 400 x 250 canvas: a
 * triangle with three draggable corners, a draggable point P on side AB, the
 * red path of six parallels that starts at P, and the two optional extras,
 * the medial triangle and the medians.
 */

(function () {
  const Core = MedialParallelCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const medialBtn = document.getElementById("medialBtn");
  const mediansBtn = document.getElementById("mediansBtn");
  const checkBtn = document.getElementById("checkBtn");

  let state = Core.start();
  let checked = false;

  /**
   * Shows the status line. `kind` is "done" once the player has checked that
   * the path closes; this is a demonstration, so there is no win or loss.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const origin = { x: 0, y: 0 };
  const medians = [0, 1, 2].map(() => board.segment(origin, origin, "median", shapes));
  const medial = board.polygon([origin, origin, origin], "medial", shapes);
  const tri = board.polygon([origin, origin, origin], "tri", shapes);
  const steps = [];
  for (let i = 0; i < 6; i++) steps.push(board.segment(origin, origin, "step step-" + (i % 3), shapes));
  const dots = [];
  for (let i = 0; i < 6; i++) dots.push(board.point(origin, "q-dot", 3.5, marks));
  const centroidDot = board.point(origin, "centroid-dot", 3.5, marks);

  const label = (text, cls) => board.label(origin, text, "glabel " + (cls || ""), 0, 0, marks);
  const names = { A: label("A"), B: label("B"), C: label("C"), P: label("P", "p-label") };
  const nameOffset = { A: [8, 16], B: [-18, 16], C: [-4, -10], P: [-4, -12] };

  const clampCorner = (p) => ({ x: Geom.clamp(p.x, 8, Core.WIDTH - 8), y: Geom.clamp(p.y, 8, Core.HEIGHT - 8) });
  const hCorners = ["A", "B", "C"].map((name) => board.handle(name, state[name], {
    r: 14, step: 3, shift: 12, layer: handlesLayer, clamp: clampCorner,
    label: `Corner ${name}. Drag, or focus and use the arrow keys to move it.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      state = Core.withCorner(state, name, p);
      checked = false;
      render();
    },
  }));

  const hP = board.handle("P", Core.compute(state).P, {
    r: 13, step: 3, shift: 12, layer: handlesLayer, cls: "geom-handle point-handle",
    label: "Point P on side AB. Drag along the side, or focus and use the arrow keys.",
    describe: (p) => `${Math.round(state.t * 100)} percent of the way from B to A`,
    clamp: (p) => {
      const t = Core.fractionOf(state, p);
      return { x: state.B.x + (state.A.x - state.B.x) * t, y: state.B.y + (state.A.y - state.B.y) * t };
    },
    onMove: (p) => {
      state = Core.withPoint(state, p);
      checked = false;
      render();
    },
  });

  function render() {
    const m = Core.compute(state);

    tri.set([m.A, m.B, m.C]);
    medial.set([m.Ma, m.Mb, m.Mc]).show(state.showMedial);
    medians[0].set(m.A, m.Ma).show(state.showMedians);
    medians[1].set(m.B, m.Mb).show(state.showMedians);
    medians[2].set(m.C, m.Mc).show(state.showMedians);
    centroidDot.set({ x: (m.A.x + m.B.x + m.C.x) / 3, y: (m.A.y + m.B.y + m.C.y) / 3 })
      .show(state.showMedians);

    for (let i = 0; i < 6; i++) {
      if (m.valid) {
        steps[i].set(m.path[i], m.path[i + 1]).show(true);
        dots[i].set(m.path[i + 1]).show(i < 5);
      } else {
        steps[i].show(false);
        dots[i].show(false);
      }
    }

    hCorners[0].set(m.A); hCorners[1].set(m.B); hCorners[2].set(m.C);
    hP.set(m.P);
    for (const key of ["A", "B", "C", "P"]) {
      const at = m[key];
      names[key].set({ x: at.x + nameOffset[key][0], y: at.y + nameOffset[key][1] });
    }

    medialBtn.setAttribute("aria-pressed", String(state.showMedial));
    medialBtn.textContent = state.showMedial ? "Hide medial triangle" : "Show medial triangle";
    mediansBtn.setAttribute("aria-pressed", String(state.showMedians));
    mediansBtn.textContent = state.showMedians ? "Hide medians" : "Show medians";

    if (!m.valid) {
      say("Pull the corners apart: two sides are nearly parallel, so the path cannot be drawn.", null);
    } else if (checked) {
      say(`The sixth parallel ends ${m.gap < 0.001 ? "exactly" : "within " + m.gap.toFixed(3)} on P: the path closes after six steps.`, "done");
    } else if (Math.abs(state.t - 0.5) < 0.002) {
      say("P is the midpoint of AB: the six lines trace the medial triangle twice.", null);
    } else {
      say("Drag a corner or P. The red path of six parallels always comes back to P.", null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function reset() {
    state = Core.start();
    checked = false;
    render();
    hP.node.focus();
  }

  function toggle(name) {
    state = Core.withOption(state, name, name === "medial" ? !state.showMedial : !state.showMedians);
    render();
  }

  function check() {
    checked = true;
    render();
  }

  newBtn.addEventListener("click", reset);
  medialBtn.addEventListener("click", () => toggle("medial"));
  mediansBtn.addEventListener("click", () => toggle("medians"));
  checkBtn.addEventListener("click", check);
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    else if (key === "m") toggle("medial");
    else if (key === "d") toggle("medians");
    else if (key === "c") check();
  });

  board.onTheme(render);
  render();
})();

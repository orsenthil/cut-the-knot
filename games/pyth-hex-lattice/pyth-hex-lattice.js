"use strict";

/*
 * The page for Pyth Hex Lattice: drawing and input only. The two tessellations,
 * the right triangle and every measurement come from pyth-hex-lattice-core.js.
 *
 * The applet had four radio checkboxes (Triangle, Demonstration, Stationary,
 * Moving), a draggable triangle in the first mode and a draggable skewed
 * overlay in the second and fourth. Here those are four buttons, three focusable
 * triangle corners and one focusable overlay handle; arrow keys move any of
 * them, Shift takes larger steps, and Reset is a new convenience button.
 * There is no win or loss: the picture is recorded as explored once the player
 * has changed it or looked at a second view.
 */

(function () {
  const Core = PythHexLatticeCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    straight: board.layer("straight"),
    skewed: board.layer("skewed"),
    triangle: board.layer("triangle"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const clampBoard = (p) => ({
    x: Math.max(14, Math.min(Core.WIDTH - 14, p.x)),
    y: Math.max(14, Math.min(Core.HEIGHT - 14, p.y)),
  });
  const panPoint = () => ({
    x: Core.CENTER.x + state.offset.x,
    y: Core.CENTER.y + state.offset.y,
  });

  let state = Core.start();

  /** Status text and the record's 'done' marker, together. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const triangleShape = board.polygon(state.triangle, "tri-shape", layers.triangle);
  const rightAngle = board.rightAngle(state.triangle[1], state.triangle[0], state.triangle[2],
    9, "tri-right-angle", layers.triangle);
  const legLabels = [0, 1, 2].map(() => board.label(state.triangle[0], "", "tri-label", 0, 0, layers.labels));

  const handles = [0, 1, 2].map((i) => board.handle("ABC"[i], state.triangle[i], {
    r: 13,
    step: 2,
    shift: 5,
    layer: layers.handles,
    label: "Triangle corner " + "ABC"[i] + ". Drag it, or focus it and use the arrow keys to change the legs",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: clampBoard,
    onMove: (p) => {
      apply({ type: "vertex", index: i, point: p },
        "Corner " + "ABC"[i] + " moved. The applet rounds the pixel distances to the two legs. {legs}");
      handles[i].set(state.triangle[i]);
    },
  }));

  const panHandle = board.handle("overlay", panPoint(), {
    r: 11,
    step: 6,
    shift: 5,
    layer: layers.handles,
    label: "Overlay handle. Drag it, or focus it and use the arrow keys to slide the skewed tessellation",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: clampBoard,
    onMove: (p) => {
      apply({ type: "pan", point: p },
        "The skewed tessellation slid by {offset} in board units. {lattice}");
      panHandle.set(panPoint());
    },
  });

  function visibleHex(hex) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of hex) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    return maxX >= -60 && minX <= Core.WIDTH + 60 &&
      maxY >= -60 && minY <= Core.HEIGHT + 60;
  }

  function paintCells(kind, lat) {
    const layer = kind === "straight" ? layers.straight : layers.skewed;
    board.clear(layer);
    for (const cell of lat.cells) {
      if (!visibleHex(cell.hex)) continue;
      const cls = kind === "straight"
        ? (cell.even ? "hex straight-hex filled" : "hex straight-hex")
        : (cell.even ? "hex skewed-hex filled" : "hex skewed-hex");
      board.polygon(cell.hex, cls, layer);
    }
  }

  function draw() {
    const showStraight = state.mode === "demo" || state.mode === "stationary";
    const showSkewed = state.mode === "demo" || state.mode === "moving";
    const showTriangle = state.mode === "triangle";

    if (showStraight) paintCells("straight", Core.lattice(state.a, state.b, "straight"));
    else board.clear(layers.straight);
    if (showSkewed) paintCells("skewed", Core.lattice(state.a, state.b, "skewed", state.offset));
    else board.clear(layers.skewed);

    triangleShape.show(showTriangle);
    rightAngle.show(showTriangle);
    handles.forEach((h) => h.show(showTriangle));
    panHandle.show(showSkewed);

    if (showTriangle) {
      const T = state.triangle;
      triangleShape.set(T);
      rightAngle.set(T[1], T[0], T[2], 9);
      handles.forEach((h, i) => h.set(T[i]));
      const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      const c = Math.round(Math.hypot(state.a, state.b));
      const spots = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[0], T[2])];
      const words = ["a = " + state.a, "b = " + state.b, "c ≈ " + c];
      const shift = [[0, -10], [spots[1].x > Core.WIDTH - 70 ? -64 : 12, 0], [-10, -10]];
      legLabels.forEach((label, i) => label.set(spots[i], words[i], shift[i][0], shift[i][1]));
    }
    legLabels.forEach((label, i) => label.show(showTriangle));
    if (showSkewed) panHandle.set(panPoint());
  }

  function statusText(note) {
    if (note) {
      const c = Core.claims(state);
      return note.replace("{legs}",
        "a = " + c.a + ", b = " + c.b + ", c ≈ " + Math.round(Math.hypot(c.a, c.b)) +
        "; c² = " + c.a * c.a + " + " + c.b * c.b + " = " + c.c2 + ".")
        .replace("{offset}",
          state.offset.x + " right and " + (-state.offset.y) + " up")
        .replace("{lattice}",
          " Both hexagons cover " + c.cell.toLocaleString() + " square units each, so the two squares may be swapped.");
    }
    if (state.mode === "triangle") {
      return "Triangle view: drag A, B or C (or use the arrow keys) to change the legs. " +
        "The applet rounds each leg to a whole pixel when you let go.";
    }
    if (state.mode === "demo") {
      return "Demonstration: the parahexagons and the L-shaped hexagons share one lattice; " +
        "drag the overlay handle to slide one pattern over the other.";
    }
    if (state.mode === "stationary") {
      return "Stationary: only the parahexagon tessellation is shown. Each hexagon is a square on c plus two triangles.";
    }
    return "Moving: only the skewed tessellation is shown over the darker ground. " +
      "Each hexagon is the a-square, the b-square and two triangles.";
  }

  function render(note) {
    draw();
    for (const btn of modeButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === state.mode));
    }
    say(statusText(note), Core.result(state));
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move would collapse a leg. Move the corner away from the right-angle corner.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const modeNotes = {
    triangle: "Triangle view: the applet shows only the right triangle and its three draggable corners. {legs}",
    demo: "Demonstration: both tessellations are superposed, one drawn over the other. {lattice}",
    stationary: "Stationary: only the straight parahexagons remain. Their hexagon is a c-square plus two triangles. {lattice}",
    moving: "Moving: only the skewed L-shaped hexagons remain. Their hexagon is an a-square, a b-square and two triangles. {lattice}",
  };

  for (const btn of modeButtons) {
    btn.addEventListener("click", () =>
      apply({ type: "mode", value: btn.dataset.mode }, modeNotes[btn.dataset.mode]));
  }
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Reset: the legs are back to 50 and 90 and the overlay is centred. {legs}"));

  // Classes take their colours from the site's tokens, so a theme flip only
  // needs the shapes rebuilt from the same saved state.
  board.onTheme(() => draw());
  render();
})();

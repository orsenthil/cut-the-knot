"use strict";

/*
 * Sierpinski Gasket Addressing — drawing and input only. The rules live in
 * sierpinski-gasket-addressing-core.js. The stage holds an SVG triangle: the
 * faint grid is the trema/address subdivision, the coloured chain is the run
 * of triangles produced by the pressed letters, and three draggable handles
 * let a player reshape the starting triangle, as the applet's corner points
 * did. The applet also let you drag the whole triangle as one shape; Geom
 * only supports point handles, so here the three corner points are draggable.
 */

(function () {
  const Core = SierpinskiGasketAddressingCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");

  const btnA = document.getElementById("btnA");
  const btnB = document.getElementById("btnB");
  const btnC = document.getElementById("btnC");
  const backBtn = document.getElementById("backBtn");
  const resetBtn = document.getElementById("resetBtn");
  const newBtn = document.getElementById("newBtn");
  const modeAddress = document.getElementById("modeAddress");
  const modeTransform = document.getElementById("modeTransform");
  const labelLetters = document.getElementById("labelLetters");
  const labelDigits = document.getElementById("labelDigits");

  let state = Core.start({});

  /* The line under the game. "done" is how the player's record learns that
     the exploration finished (assets/progress.js). add/remove of a class that
     is already present/absent is a no-op, so repeated renders do not churn
     the status class and re-trigger the tracker. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) {
      if (k === kind) statusEl.classList.add(k);
      else statusEl.classList.remove(k);
    }
  }

  /* Layers in paint order. The handles layer is never cleared, so a handle
     keeps keyboard focus while the picture is redrawn. */
  const gFrames = board.layer("frames");
  const gCells = board.layer("cells");
  const gOutline = board.layer("outline");
  const gLabels = board.layer("labels");
  const gHandles = board.layer("handles");

  const corners = Core.CORNERS; // ["A", "B", "C"]

  /* Three draggable corner points, created once. */
  const handles = {};
  corners.forEach((name) => {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 4,
      layer: gHandles,
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
      clamp: (q) => ({
        x: Geom.clamp(q.x, 8, state.width - 8),
        y: Geom.clamp(q.y, 8, state.height - 8),
      }),
      onMove: (p, nm) => { state = Core.moveVertex(state, nm, p); render(); },
    });
  });

  function render() {
    board.clear(gFrames);
    board.clear(gCells);
    board.clear(gOutline);
    board.clear(gLabels);

    const V = [state.A, state.B, state.C];
    const depth = Math.min(state.address.length, Core.MAX_FRAME_DEPTH);

    // The faint address grid: the medial triangles of the trema removal.
    if (depth > 0) {
      Core.frameTriangles(state, depth).forEach((tri) => {
        board.polygon(tri, "sga-frame", gFrames);
      });
    }

    // The chain of triangles for the chosen view.
    const rows = state.mode === "address"
      ? Core.addressChain(state)
      : Core.transformChain(state, false).triangles;
    rows.forEach((row) => {
      board.polygon(row.fill, "sga-cell sga-tone-" + (row.color % Core.COLORS), gCells);
    });

    // The big starting triangle.
    board.polygon(V, "sga-outline", gOutline);

    // Corner names (A/B/C or 1/2/3), pushed out from the centroid.
    const names = state.digits ? Core.DIGITS : Core.CORNERS;
    const cx = (V[0].x + V[1].x + V[2].x) / 3;
    const cy = (V[0].y + V[1].y + V[2].y) / 3;
    V.forEach((p, i) => {
      const dx = p.x - cx, dy = p.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      board.label(
        { x: p.x + (dx / d) * 17, y: p.y + (dy / d) * 17 },
        names[i], "sga-name", 0, 0, gLabels,
      );
    });

    // The address string, drawn along the bottom like the applet's DrawVector.
    board.label({ x: state.width / 2, y: state.height - 7 },
      Core.addressText(state), "sga-address", 0, 0, gLabels);

    // Keep the three handles in step with the (possibly clamped) state.
    corners.forEach((name) => handles[name].set(state[name]));

    // Buttons: labels follow the Letters/Digits switch; Back matches the
    // applet and is enabled only when there is a letter to remove.
    const letters = state.digits ? Core.DIGITS : Core.CORNERS;
    [btnA, btnB, btnC].forEach((b, i) => { b.textContent = letters[i]; });
    backBtn.disabled = !Core.backEnabled(state);
    modeAddress.setAttribute("aria-pressed", String(state.mode === "address"));
    modeTransform.setAttribute("aria-pressed", String(state.mode === "transform"));
    labelLetters.setAttribute("aria-pressed", String(!state.digits));
    labelDigits.setAttribute("aria-pressed", String(state.digits));

    const drawn = Core.addressText(state);
    const done = Core.result(state) === "done";
    if (done) {
      say(`Address ${drawn || "(empty)"}. You tried every control — both routes land on the same triangle!`, "done");
    } else if (!drawn) {
      say("No letters yet. Press A, B or C to add one, then try the two views and the label switch.");
    } else {
      say(`Address ${drawn}. Press A, B or C to add more, Back to undo, Reset to clear, or switch views.`);
    }

    // The position, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({
        address: state.address.slice(),
        mode: state.mode,
        digits: state.digits,
        A: { x: state.A.x, y: state.A.y },
        B: { x: state.B.x, y: state.B.y },
        C: { x: state.C.x, y: state.C.y },
      });
    }
  }

  function apply(fn) { state = fn(state); render(); }

  [btnA, btnB, btnC].forEach((b, i) => {
    b.addEventListener("click", () => apply((s) => Core.add(s, i)));
  });
  backBtn.addEventListener("click", () => apply(Core.back));
  resetBtn.addEventListener("click", () => apply(Core.reset));
  newBtn.addEventListener("click", () => { state = Core.start({}); render(); });
  modeAddress.addEventListener("click", () => apply((s) => Core.setMode(s, "address")));
  modeTransform.addEventListener("click", () => apply((s) => Core.setMode(s, "transform")));
  labelLetters.addEventListener("click", () => apply((s) => Core.setDigits(s, false)));
  labelDigits.addEventListener("click", () => apply((s) => Core.setDigits(s, true)));

  board.onTheme(render);
  render();
})();

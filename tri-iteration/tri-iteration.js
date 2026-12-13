"use strict";

/*
 * The page for Tri Iteration: drawing and input only. The walk, the applet's
 * mouse rules and the convergence maths live in tri-iteration-core.js.
 *
 * The board is the applet's 460 x 300 canvas as SVG: the triangle ABC with a
 * draggable handle on each corner, the short trail of the point that keeps
 * halving its way to A, B, C in turn, and (with "Show hint") the cevians from
 * each corner to the trisection points of the opposite side. Clicking an
 * empty spot starts a walk there, exactly as in the applet; the dashed ring is
 * the keyboard start point (arrows move it, Enter starts).
 */

(function () {
  const Core = TriIterationCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const hintBox = document.getElementById("hintBox");

  let state = Core.start();
  let timer = null;

  /** The line under the board. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Paint order: hint cevians, fan lines, the trail, the triangle, then handles.
  const hintLayer = board.layer("hint");
  const fanLayer = board.layer("fan");
  const trailLayer = board.layer("trail");
  const triangleLayer = board.layer("triangle");
  const handleLayer = board.layer("handles");

  const tri = board.polygon(state.vertices, "tri", triangleLayer);
  const names = [0, 1, 2].map(() => board.label({ x: 0, y: 0 }, "", "name", 0, 0, triangleLayer));
  const hintLines = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line", hintLayer));
  const fanLines = [];
  for (let i = 0; i < Core.TRIM; i++) {
    fanLines.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "fan-line", fanLayer));
  }
  const trail = board.el("polyline", null, "trail", trailLayer);
  const walkDot = board.point({ x: 0, y: 0 }, "walk-dot", 4.5, trailLayer);

  const inBoard = (q) => ({
    x: Geom.clamp(q.x, 3, Core.W - 1),
    y: Geom.clamp(q.y, 1, Core.H - 3),
  });

  const ring = board.handle("start", { x: 230, y: 150 }, {
    r: 11,
    cls: "start-ring",
    label: "Start point",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}. Press Enter to start a walk.`,
    clamp: inBoard,
    layer: handleLayer,
  });

  const cornerHandles = ["A", "B", "C"].map((name, i) => {
    const handle = board.handle(name, state.vertices[i], {
      step: 3,
      shift: 10,
      label: `Corner ${name}`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      clamp: inBoard,
      onMove: (p) => {
        state = Core.drag(state, p);
        render();
      },
      layer: handleLayer,
    });
    handle.node.addEventListener("pointerdown", () => {
      state = Core.press(state, i);
      render();
    });
    return handle;
  });

  /* ------------------------------------------------------------ the clock */

  function tick() {
    timer = null;
    state = Core.step(state);
    render();
    syncTimer();
  }

  function syncTimer() {
    if (state.running && state.iterates) {
      if (!timer) timer = setTimeout(tick, Core.delay(state));
    } else if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function startWalk(p) {
    state = Core.release(state, p);
    render();
    syncTimer();
  }

  /* ------------------------------------------------------------- drawing */

  function render() {
    tri.set(state.vertices);

    const cx = (state.vertices[0].x + state.vertices[1].x + state.vertices[2].x) / 3;
    const cy = (state.vertices[0].y + state.vertices[1].y + state.vertices[2].y) / 3;
    state.vertices.forEach((p, i) => {
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
      names[i].set(p, Core.NAMES[i], (dx / d) * 16, (dy / d) * 16 + 5);
      cornerHandles[i].set(p);
    });

    const hints = Core.hintSegments(state);
    hintLines.forEach((line, i) => {
      if (state.hint) line.set(hints[i].from, hints[i].to).show(true);
      else line.show(false);
    });

    const fan = Core.fanSegments(state);
    fanLines.forEach((line, i) => {
      if (!state.hint && i < fan.length) line.set(fan[i].from, fan[i].to).show(true);
      else line.show(false);
    });

    if (state.iterates && state.iterates.length) {
      trail.setAttribute("points", state.iterates.map((p) => `${p.x},${p.y}`).join(" "));
      trail.style.display = "";
      walkDot.set(state.iterates[state.iterates.length - 1]).show(true);
    } else {
      trail.setAttribute("points", "");
      trail.style.display = "none";
      walkDot.show(false);
    }

    hintBox.checked = state.hint;

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
    say(Core.describe(state), Core.result(state));
  }

  /* ------------------------------------------------------------- controls */

  hintBox.addEventListener("change", () => {
    state = Core.setHint(state, hintBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render();
    syncTimer();
  });

  /* --------------------------------------------------------------- input */

  ring.node.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    startWalk(ring.point);
  });

  let downOn = null;
  const svg = document.getElementById("board");
  svg.addEventListener("pointerdown", (e) => {
    downOn = cornerHandles.find((h) => h.node === e.target) || (e.target === ring.node ? ring : null);
  });
  svg.addEventListener("pointerup", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    if (downOn && downOn !== ring) {
      // The applet moves the corner one last time on release.
      startWalk(p);
    } else if (downOn === ring) {
      startWalk(ring.point);
    } else {
      startWalk(p);
    }
    downOn = null;
  });

  board.onTheme(() => render());
  render();
})();

"use strict";

/*
 * The page for NGon Iterations: drawing and input only. The rules, the walk
 * and the convergence maths live in n-gon-iterations-core.js.
 *
 * The board is the applet's 460 x 300 canvas as SVG: the N-gon with a
 * draggable handle on every corner, the walk's trail, and (with "Show hint")
 * each corner's line to the weighted mean of the other corners. A tap on an
 * empty spot starts a walk there; the ring in the middle is the keyboard
 * start point (arrows move it, Enter starts). The walk animates at the
 * applet's own pace, 500/N milliseconds per step.
 */

(function () {
  const Core = NGonIterationsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nOut = document.getElementById("nOut");
  const rnOut = document.getElementById("rnOut");
  const rdOut = document.getElementById("rdOut");
  const hintBox = document.getElementById("hintBox");

  let state = Core.start();
  let timer = null;

  /** Fill a number box unless the player is typing in it. */
  function setNumber(el, v) {
    if (document.activeElement !== el) el.value = String(v);
  }

  /** The line under the board: the applet's own readouts. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Paint order: hints, the N-gon, the walk, then the handles on top.
  const hintLayer = board.layer("hint");
  const ngonLayer = board.layer("ngon");
  const trailLayer = board.layer("trail");
  const handleLayer = board.layer("handles");

  const ngon = board.polygon(state.vertices, "ngon", ngonLayer);
  const hintLines = [], hintDots = [];
  for (let i = 0; i < Core.N.max; i++) {
    hintLines.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line", hintLayer));
    hintDots.push(board.point({ x: 0, y: 0 }, "hint-dot", 3.2, hintLayer));
  }
  const trail = board.el("polyline", null, "trail", trailLayer);
  const walkDot = board.point({ x: 0, y: 0 }, "walk-dot", 4.5, trailLayer);

  const ring = board.handle("start", { x: 230, y: 60 }, {
    r: 11,
    cls: "start-ring",
    label: "Start point",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}. Press Enter to start a walk.`,
    clamp: (q) => ({ x: Geom.clamp(q.x, 4, Core.W - 2), y: Geom.clamp(q.y, 2, Core.H - 4) }),
    layer: handleLayer,
  });

  const cornerHandles = [];
  for (let i = 0; i < Core.N.max; i++) {
    const handle = board.handle(`corner ${i + 1}`, state.vertices[i] || { x: 0, y: 0 }, {
      step: 3,
      shift: 10,
      label: `Corner ${i + 1}`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      clamp: (q) => ({ x: Geom.clamp(q.x, 3, Core.W - 1), y: Geom.clamp(q.y, 1, Core.H - 3) }),
      onMove: (p) => {
        state = Core.moveVertex(state, i, p);
        render();
      },
      layer: handleLayer,
    });
    handle.node.addEventListener("pointerdown", () => {
      state = Core.selectVertex(state, i);
      render();
    });
    cornerHandles.push(handle);
  }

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
    const next = Core.begin(state, p);
    if (next === state) return;
    state = next;
    render();
    syncTimer();
  }

  /* ------------------------------------------------------------- drawing */

  function render() {
    ngon.set(state.vertices);
    for (let i = 0; i < Core.N.max; i++) {
      if (i < state.n) {
        cornerHandles[i].set(state.vertices[i]);
        cornerHandles[i].show(true);
      } else {
        cornerHandles[i].show(false);
      }
    }

    if (state.hint) {
      for (let i = 0; i < Core.N.max; i++) {
        if (i < state.n) {
          const h = Core.hintPoint(state, i);
          hintLines[i].set(state.vertices[i], h).show(true);
          hintDots[i].set(h).show(true);
        } else {
          hintLines[i].show(false);
          hintDots[i].show(false);
        }
      }
    } else {
      hintLines.forEach((s) => s.show(false));
      hintDots.forEach((s) => s.show(false));
    }

    if (state.iterates && state.iterates.length) {
      trail.setAttribute("points", state.iterates.map((p) => `${p.x},${p.y}`).join(" "));
      trail.style.display = "";
      const last = state.iterates[state.iterates.length - 1];
      walkDot.set(last).show(true);
    } else {
      trail.setAttribute("points", "");
      trail.style.display = "none";
      walkDot.show(false);
    }

    setNumber(nOut, state.n);
    setNumber(rnOut, state.rn);
    setNumber(rdOut, state.rd);
    hintBox.checked = state.hint;

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
    say(Core.describe(state), Core.result(state));
  }

  /* ------------------------------------------------------------- controls */

  function setOption(key, value) {
    state = Core.release(Core.setOption(state, key, value));
    render();
    syncTimer();
  }

  document.getElementById("nMinus").addEventListener("click", () => setOption("n", state.n - 1));
  document.getElementById("nPlus").addEventListener("click", () => setOption("n", state.n + 1));
  document.getElementById("rnMinus").addEventListener("click", () => setOption("rn", state.rn - 1));
  document.getElementById("rnPlus").addEventListener("click", () => setOption("rn", state.rn + 1));
  document.getElementById("rdMinus").addEventListener("click", () => setOption("rd", state.rd - 1));
  document.getElementById("rdPlus").addEventListener("click", () => setOption("rd", state.rd + 1));
  nOut.addEventListener("change", () => {
    setOption("n", Number(nOut.value));
    nOut.value = String(state.n);
  });
  rnOut.addEventListener("change", () => {
    setOption("rn", Number(rnOut.value));
    rnOut.value = String(state.rn);
  });
  rdOut.addEventListener("change", () => {
    setOption("rd", Number(rdOut.value));
    rdOut.value = String(state.rd);
  });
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
    if (downOn && downOn !== ring) {
      // The applet moves the corner one last time on release.
      const i = cornerHandles.indexOf(downOn);
      state = Core.moveVertex(state, i, board.toLocal(e.clientX, e.clientY));
      render();
    } else if (!downOn) {
      startWalk(board.toLocal(e.clientX, e.clientY));
    }
    downOn = null;
  });

  board.onTheme(() => render());
  render();
})();

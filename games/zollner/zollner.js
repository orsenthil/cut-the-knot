"use strict";

/*
 * The page for Zollner: drawing and input only. The long lines, the turning
 * short lines and the test-line check all come from zollner-core.js. One SVG
 * holds the picture; two draggable, focusable dots are the ends of a test
 * line the player can lay over a long line. While the picture runs, the
 * short lines step round on a timer.
 */

(function () {
  const Core = ZollnerCore;
  const CANVAS = Core.DEFAULT_CANVAS;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const dirSel = document.getElementById("dir");
  const rotDirSel = document.getElementById("rotDir");
  const sideInput = document.getElementById("side");
  const sideVal = document.getElementById("sideVal");
  const nxInput = document.getElementById("nx");
  const nxVal = document.getElementById("nxVal");
  const nyInput = document.getElementById("ny");
  const nyVal = document.getElementById("nyVal");
  const intervalInput = document.getElementById("interval");
  const intervalVal = document.getElementById("intervalVal");
  const runBox = document.getElementById("running");
  const stepBtn = document.getElementById("stepBtn");
  const newBtn = document.getElementById("newBtn");

  const stationaryLayer = board.layer("stationary");
  const shortLayer = board.layer("short");
  const probeLayer = board.layer("probe");
  const handlesLayer = board.layer("handles");

  // Pool sizes cover every setting: at most 18 long horizontal/vertical
  // lines (or 20 slanted ones on this canvas) and an 18 by 18 grid.
  const stationaryPool = [];
  for (let i = 0; i < 20; i++) {
    stationaryPool.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "stationary", stationaryLayer));
  }
  const shortPool = [];
  for (let i = 0; i < 18 * 18; i++) {
    shortPool.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "short", shortLayer));
  }
  const probeSeg = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "probe", probeLayer);

  let state = Core.start();
  let timer = null;
  let lastStatus = null;

  /** Status text, never a win or a loss: this is an illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function restartTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    if (state.running) {
      timer = setInterval(() => {
        state = Core.advance(state);
        render();
      }, state.delay);
    }
  }

  function syncControls() {
    dirSel.value = state.dir;
    rotDirSel.value = state.rotDir;
    sideInput.value = String(state.side);
    sideVal.textContent = String(state.side);
    nxInput.value = String(state.nx);
    nxVal.textContent = String(state.nx);
    nyInput.value = String(state.ny);
    nyVal.textContent = String(state.ny);
    // The interval slider's value is 200 minus the delay in milliseconds,
    // and it is switched off while the turn is not running.
    intervalInput.value = String(200 - state.delay);
    intervalVal.textContent = state.delay + " ms";
    intervalInput.disabled = !state.running;
    runBox.checked = state.running;
  }

  function angleWords(deg) {
    return (deg < 10 ? deg.toFixed(1) : String(Math.round(deg)));
  }

  function render() {
    const L = Core.layout(state, CANVAS);
    for (let i = 0; i < stationaryPool.length; i++) {
      const ln = L.stationary[i];
      stationaryPool[i].show(Boolean(ln));
      if (ln) stationaryPool[i].set({ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 });
    }
    for (let i = 0; i < shortPool.length; i++) {
      const ln = L.short[i];
      shortPool[i].show(Boolean(ln));
      if (ln) shortPool[i].set({ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 });
    }
    probeSeg.set(state.probe.a, state.probe.b);
    handleA.set(state.probe.a);
    handleB.set(state.probe.b);
    syncControls();

    const rep = Core.probeReport(state, CANVAS);
    let text;
    if (rep.coincident) {
      text = "The red test line lies exactly on a long line. The long lines are all parallel, even where the turning short lines make them look tilted.";
    } else if (rep.parallel) {
      text = "The red test line is parallel to the long lines (0° between them), but it does not lie on one of them.";
    } else if (rep.length === 0) {
      text = "The two red dots are on top of each other, so the test line has no direction. Move one dot away.";
    } else {
      text = `The red test line is turned by ${angleWords(rep.angleDeg)}° from the long lines, so it is not parallel to them. The long lines are still parallel to each other.`;
    }
    // The picture turns on a timer; only speak when the words change.
    if (text !== lastStatus) {
      lastStatus = text;
      say(text);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movedProbe() {
    const probe = {
      a: { x: Math.round(handleA.point.x), y: Math.round(handleA.point.y) },
      b: { x: Math.round(handleB.point.x), y: Math.round(handleB.point.y) },
    };
    state = Core.withSetting(state, "probe", probe);
    render();
  }

  const clampToCanvas = (p) => ({
    x: Geom.clamp(p.x, 2, CANVAS.width - 2),
    y: Geom.clamp(p.y, 2, CANVAS.height - 2),
  });

  const handleA = board.handle("A", state.probe.a, {
    r: 8, step: 2, shift: 10, layer: handlesLayer, cls: "geom-handle",
    label: "End A of the red test line. Drag this dot, or focus it and use the arrow keys, to move it.",
    describe: (p) => `At (${Math.round(p.x)}, ${Math.round(p.y)}).`,
    clamp: clampToCanvas,
    onMove: movedProbe,
  });
  const handleB = board.handle("B", state.probe.b, {
    r: 8, step: 2, shift: 10, layer: handlesLayer, cls: "geom-handle",
    label: "End B of the red test line. Drag this dot, or focus it and use the arrow keys, to move it.",
    describe: (p) => `At (${Math.round(p.x)}, ${Math.round(p.y)}).`,
    clamp: clampToCanvas,
    onMove: movedProbe,
  });

  dirSel.addEventListener("change", () => {
    state = Core.withSetting(state, "dir", dirSel.value);
    render();
  });
  rotDirSel.addEventListener("change", () => {
    state = Core.withSetting(state, "rotDir", rotDirSel.value);
    render();
  });
  sideInput.addEventListener("input", () => {
    state = Core.withSetting(state, "side", sideInput.value);
    render();
  });
  nxInput.addEventListener("input", () => {
    state = Core.withSetting(state, "nx", nxInput.value);
    render();
  });
  nyInput.addEventListener("input", () => {
    state = Core.withSetting(state, "ny", nyInput.value);
    render();
  });
  intervalInput.addEventListener("input", () => {
    state = Core.withSetting(state, "delay", 200 - Number(intervalInput.value));
    render();
    restartTimer();
  });
  runBox.addEventListener("change", () => {
    state = Core.withSetting(state, "running", runBox.checked);
    render();
    restartTimer();
  });
  stepBtn.addEventListener("click", () => {
    state = Core.advance(state);
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start();
    render();
    restartTimer();
    handleA.node.focus();
  });

  board.onTheme(render);
  render();
  restartTimer();
})();

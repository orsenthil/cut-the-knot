"use strict";

/*
 * The page for the Wundt Illusion: drawing and input only. The fan of spokes
 * from the top and bottom apexes to the horizontal middle line, and the two
 * bundles of blue lines, come straight from WundtIllusionCore.layout().
 * The two sliders change the spoke count and the blue gap; a dot on the
 * top blue bundle and a dot on the middle line can also be dragged (or
 * moved with the arrow keys) to change the same two settings.
 */

(function () {
  const Core = WundtIllusionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const nInput = document.getElementById("n");
  const diffInput = document.getElementById("diff");
  const nVal = document.getElementById("nVal");
  const diffVal = document.getElementById("diffVal");

  /* The SVG viewBox is the picture's canvas: its coordinates are the core's
     coordinates, so no translation or scaling happens in the drawing code. */
  const CANVAS = { width: 480, height: 300 };
  const fanLayer = board.layer("fan");
  const bandLayer = board.layer("bands");
  const handleLayer = board.layer("handles");
  const fanNodes = [];
  const topNodes = [];
  const bottomNodes = [];

  let state = Core.start();

  /** Status text only: this is an illustration, so never a win or a loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const L = Core.layout(state, CANVAS);
    const fan = L.fanTop.concat(L.fanBottom);
    for (let i = 0; i < fan.length; i++) {
      const c = fan[i];
      if (!fanNodes[i]) {
        fanNodes[i] = board.segment({ x: c.x1, y: c.y1 }, { x: c.x2, y: c.y2 }, "fan", fanLayer);
      }
      fanNodes[i].set({ x: c.x1, y: c.y1 }, { x: c.x2, y: c.y2 }).show(true);
    }
    for (let i = fan.length; i < fanNodes.length; i++) fanNodes[i].show(false);
    for (let i = 0; i < L.top.length; i++) {
      const t = L.top[i], b = L.bottom[i];
      if (!topNodes[i]) {
        topNodes[i] = board.segment({ x: t.x1, y: t.y1 }, { x: t.x2, y: t.y2 }, "band", bandLayer);
        bottomNodes[i] = board.segment({ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }, "band", bandLayer);
      }
      topNodes[i].set({ x: t.x1, y: t.y1 }, { x: t.x2, y: t.y2 }).show(true);
      bottomNodes[i].set({ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }).show(true);
    }
    for (let i = L.top.length; i < topNodes.length; i++) {
      topNodes[i].show(false);
      bottomNodes[i].show(false);
    }
    return L;
  }

  const bandHandle = board.handle("Blue band", Core.bandHandlePoint(state, CANVAS), {
    r: 9, step: 4, shift: 16, layer: handleLayer,
    cls: "geom-handle band-handle",
    label: "Blue band. Drag it up or down, or focus it and use the arrow keys, to move the two blue bundles apart or together.",
    describe: (p) => `Band ${Math.round(p.y)} of ${CANVAS.height}. The gap is ${Core.diffFromY(p.y, CANVAS)} units.`,
    clamp: (p) => ({ x: CANVAS.width - 24, y: Geom.clamp(p.y, 0, CANVAS.height) }),
    onMove: (p) => {
      state = Core.withSetting(state, "diff", Core.diffFromY(p.y, CANVAS));
      render();
    },
  });

  const fanHandle = board.handle("Fan spacing", Core.fanHandlePoint(state, CANVAS), {
    r: 9, step: 2, shift: 10, layer: handleLayer,
    cls: "geom-handle fan-handle",
    label: "Fan spacing dot on the middle line. Drag it left or right, or focus it and use the arrow keys, to change how closely the spokes are spaced. The slider sets the exact count.",
    describe: (p) => `Dot ${Math.round(p.x)} units from the left edge, about ${Core.fanFromX(p.x, CANVAS)} spokes across.`,
    clamp: (p) => ({ x: Geom.clamp(p.x, 0, CANVAS.width - 1), y: CANVAS.height / 2 }),
    onMove: (p) => {
      state = Core.withSetting(state, "n", Core.fanFromX(p.x, CANVAS));
      render();
    },
  });

  function render() {
    const L = draw();
    const cl = Core.claims(state, CANVAS);
    bandHandle.set(Core.bandHandlePoint(state, CANVAS));
    fanHandle.set(Core.fanHandlePoint(state, CANVAS));
    nInput.value = String(state.n);
    diffInput.value = String(state.diff);
    nVal.textContent = String(state.n);
    diffVal.textContent = String(state.diff);
    say(`${L.counts.positions} spoke positions, ${L.counts.fanLines} straight fan segments. The blue bundles have ${L.counts.blueEach} lines each and are ${cl.bandGap} units apart. Every line is really straight — the bend is in your eyes.`);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function reset() {
    state = Core.start();
    render();
    bandHandle.node.focus();
  }

  nInput.addEventListener("input", () => {
    state = Core.withSetting(state, "n", nInput.value);
    render();
  });
  diffInput.addEventListener("input", () => {
    state = Core.withSetting(state, "diff", diffInput.value);
    render();
  });
  newBtn.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if ((e.key === "r" || e.key === "R") && tag !== "INPUT" && tag !== "SELECT") reset();
  });

  /* The SVG classes use site tokens, so a theme flip needs no redraw; the
     shared hook keeps the picture in sync anyway. */
  board.onTheme(render);
  render();
})();

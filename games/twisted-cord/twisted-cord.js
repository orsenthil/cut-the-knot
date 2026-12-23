"use strict";

/*
 * The page for Twisted Cord: drawing and input only; the geometry is in
 * twisted-cord-core.js. One SVG holds the white strips and vertical strokes.
 * Two draggable dots on tracks under the picture set the number of cords and
 * the step length; the four sliders mirror the applet's four scrollbars with
 * the same ranges, and the two checkboxes are its Cheat and Alternate.
 *
 * A tiny deviation of presentation, not of geometry: the one shortened bob
 * that Cheat paints is tinted here so it can be found, and the logical canvas
 * the core works on is a fixed 400x300 where the applet used its own window.
 */

(function () {
  const Core = TwistedCordCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const CANVAS = { width: 400, height: 300 };
  const TRACK = { x0: 96, x1: 384, cordsY: 322, lenY: 348 };

  const groundLayer = board.layer("ground");
  const stripLayer = board.layer("strips");
  const lineLayer = board.layer("lines");
  const guideLayer = board.layer("guides");
  const handlesLayer = board.layer("handles");

  const ground = board.el("rect", { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height }, "ground", groundLayer);
  const frame = board.el("rect", { x: 0.5, y: 0.5, width: CANVAS.width - 1, height: CANVAS.height - 1 }, "frame", groundLayer);

  const inputs = {
    NLines: document.getElementById("linesInput"),
    NSteps: document.getElementById("stepsInput"),
    StepLen: document.getElementById("lenInput"),
    StepW: document.getElementById("widthInput"),
  };
  const outputs = {
    NLines: document.getElementById("linesVal"),
    NSteps: document.getElementById("stepsVal"),
    StepLen: document.getElementById("lenVal"),
    StepW: document.getElementById("widthVal"),
  };
  const cheatCheck = document.getElementById("cheatCheck");
  const alternateCheck = document.getElementById("alternateCheck");

  let state = Core.start();

  /** The status line never announces a win or a loss: this is an illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The applet re-rolled its Cheat number on every repaint. */
  function rerollCheat(s) {
    return s.cheat ? Core.withSetting(s, "cheatAt", Math.round(3 * Math.random()) + 1) : s;
  }

  const stripPool = [];
  const pathPool = [];

  function render() {
    const L = Core.layout(state, CANVAS);

    for (let i = 0; i < L.strips.length; i++) {
      const st = L.strips[i];
      if (!stripPool[i]) stripPool[i] = board.el("rect", {}, "strip", stripLayer);
      const node = stripPool[i];
      node.setAttribute("x", st.x);
      node.setAttribute("y", st.y);
      node.setAttribute("width", st.width);
      node.setAttribute("height", st.height);
      node.style.display = "";
    }
    for (let i = L.strips.length; i < stripPool.length; i++) stripPool[i].style.display = "none";

    /* Group each bob's strokes into one path: the picture can need thousands
       of strokes but never more than a few hundred bobs. */
    const bobs = [];
    let current = null;
    for (const line of L.lines) {
      const key = line.cord * 100000 + line.bob;
      if (!current || current.key !== key) {
        current = { key, cheat: line.cheat, d: "" };
        bobs.push(current);
      }
      current.d += `M${line.x1} ${line.y1}V${line.y2}`;
    }
    for (let i = 0; i < bobs.length; i++) {
      if (!pathPool[i]) pathPool[i] = board.el("path", {}, "stroke", lineLayer);
      const node = pathPool[i];
      node.setAttribute("class", bobs[i].cheat ? "stroke cheat" : "stroke");
      node.setAttribute("d", bobs[i].d);
      node.style.display = "";
    }
    for (let i = bobs.length; i < pathPool.length; i++) pathPool[i].style.display = "none";

    for (const name of Object.keys(inputs)) {
      inputs[name].value = String(state[name]);
      outputs[name].textContent = String(state[name]);
    }
    cheatCheck.checked = state.cheat;
    alternateCheck.checked = state.alternate;
    cordsHandle.set({ x: trackX(state.NLines, Core.LIMITS.NLines[0], Core.LIMITS.NLines[1]), y: TRACK.cordsY });
    lenHandle.set({ x: trackX(state.StepLen, Core.LIMITS.StepLen[0], Core.LIMITS.StepLen[1]), y: TRACK.lenY });

    const bits = [`${state.NLines} cord${state.NLines === 1 ? "" : "s"}: every stroke is vertical, so the cords are parallel`];
    if (state.cheat) bits.push("— the tinted bob is Cheat's shortened one");
    if (state.alternate) bits.push("; Alternate turns even cords the other way");
    say(bits.join(" ") + ".");
    if (window.Track) window.Track.state(state);
  }

  const trackX = (value, lo, hi) => TRACK.x0 + ((value - lo) / (hi - lo)) * (TRACK.x1 - TRACK.x0);
  const fromTrackX = (x, lo, hi) => {
    const t = (Geom.clamp(x, TRACK.x0, TRACK.x1) - TRACK.x0) / (TRACK.x1 - TRACK.x0);
    return Math.round(lo + t * (hi - lo));
  };

  board.segment({ x: TRACK.x0, y: TRACK.cordsY }, { x: TRACK.x1, y: TRACK.cordsY }, "track", guideLayer);
  board.segment({ x: TRACK.x0, y: TRACK.lenY }, { x: TRACK.x1, y: TRACK.lenY }, "track", guideLayer);
  board.label({ x: 4, y: TRACK.cordsY + 5 }, "Cords", "ctrl-label", 0, 0, guideLayer);
  board.label({ x: 4, y: TRACK.lenY + 5 }, "Step", "ctrl-label", 0, 0, guideLayer);

  const cordsHandle = board.handle("Cords", { x: trackX(10, 1, 20), y: TRACK.cordsY }, {
    r: 12, step: 6, shift: 24, layer: handlesLayer, cls: "geom-handle track-handle",
    label: "Cords. Drag along the top track, or focus and use the arrow keys, to change how many cords there are.",
    clamp: (p) => ({ x: Geom.clamp(p.x, TRACK.x0, TRACK.x1), y: TRACK.cordsY }),
    onMove: (p) => { state = rerollCheat(Core.withSetting(state, "NLines", fromTrackX(p.x, 1, 20))); render(); },
  });
  const lenHandle = board.handle("Step length", { x: trackX(10, 5, 20), y: TRACK.lenY }, {
    r: 12, step: 6, shift: 24, layer: handlesLayer, cls: "geom-handle track-handle",
    label: "Step length. Drag along the bottom track, or focus and use the arrow keys, to change how far down each step is.",
    clamp: (p) => ({ x: Geom.clamp(p.x, TRACK.x0, TRACK.x1), y: TRACK.lenY }),
    onMove: (p) => { state = rerollCheat(Core.withSetting(state, "StepLen", fromTrackX(p.x, 5, 20))); render(); },
  });

  for (const name of Object.keys(inputs)) {
    inputs[name].addEventListener("input", () => {
      state = rerollCheat(Core.withSetting(state, name, inputs[name].value));
      render();
    });
  }
  cheatCheck.addEventListener("change", () => {
    state = rerollCheat(Core.withSetting(state, "cheat", cheatCheck.checked));
    render();
  });
  alternateCheck.addEventListener("change", () => {
    state = Core.withSetting(state, "alternate", alternateCheck.checked);
    render();
  });
  document.getElementById("newBtn").addEventListener("click", () => {
    state = Core.start();
    render();
    cordsHandle.node.focus();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      state = Core.start();
      render();
    }
  });

  board.onTheme(render);
  render();
})();

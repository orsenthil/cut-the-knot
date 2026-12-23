"use strict";

/*
 * The page for Possible Impossible: drawing and input only; all the geometry is
 * in possible-impossible-core.js. The 576 unit tiles are SVG polygons in a
 * fixed viewBox, painted far-to-near from the projected position. Two focusable
 * Geom handles are the Turn and Tilt dials; dragging the picture itself orbits
 * it as the Java3D OrbitBehavior did, the wheel zooms, and the On/Off radios
 * reproduce the applet's "Set transparent" control. There is no win or loss:
 * the first exploration marks the play as done.
 */

(function () {
  const Core = PossibleImpossibleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const readout = document.getElementById("viewReadout");
  const onRadio = document.getElementById("transparentOn");
  const offRadio = document.getElementById("transparentOff");

  const layers = {
    tiles: board.layer("tiles"),
    rails: board.layer("rails"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The tile shapes are created once and only changed on redraw, so focus on
     a dial handle is never lost when the picture moves. */
  const shapes = Core.sceneTiles().map(() => board.polygon(
    [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "tile", layers.tiles));

  for (const name of ["Turn", "Tilt"]) {
    const d = Core.DIALS[name];
    board.segment({ x: d.x0, y: d.y }, { x: d.x1, y: d.y }, "dial-rail", layers.rails);
    board.label({ x: d.x0, y: d.y - 8 }, name === "Turn" ? "Turn left / right" : "Tilt up / down",
      "dial-label", 0, 0, layers.labels);
  }

  function statusText() {
    const base = Core.describe(state);
    const reading = state.transparent
      ? "Transparency On: you can see through the squares; the two upright arms and the middle strip still meet only along their edges."
      : "Transparency Off: the solid blue and green squares make the strips look threaded through one another.";
    return (Core.result(state) ? "Explored. " : "") + base + " " + reading;
  }

  /** The only place that paints: say() and Track.state() stay here. */
  function render() {
    const drawn = Core.tilesOnScreen(state);
    drawn.forEach((tile, i) => {
      const shape = shapes[i];
      shape.node.setAttribute("class", "tile " + (tile.color === "blue" ? "tile-blue" : "tile-green"));
      shape.set(tile.points);
      // Re-append in depth order: the farthest tile is painted first.
      layers.tiles.appendChild(shape.node);
    });
    layers.tiles.setAttribute("class", "geom-layer geom-layer-tiles" + (state.transparent ? " see-through" : ""));

    turnHandle.set(Core.dialPoint("Turn", state));
    tiltHandle.set(Core.dialPoint("Tilt", state));
    onRadio.checked = state.transparent;
    offRadio.checked = !state.transparent;
    readout.textContent = `Turn ${Math.round(state.yaw)}° · tilt ${Math.round(state.pitch)}° · ${state.zoom.toFixed(1)}×`;

    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core change and redraw everything from the new position. */
  function apply(m) {
    const next = Core.move(state, m);
    if (next) state = next;
    render();
  }

  const handles = {};
  for (const name of ["Turn", "Tilt"]) {
    handles[name] = board.handle(name, Core.dialPoint(name, state), {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle dial-handle " + (name === "Turn" ? "turn-handle" : "tilt-handle"),
      label: `${name} dial. Drag sideways, or focus it and press Left or Right (Shift for bigger steps), to ${name === "Turn" ? "turn the paper" : "tilt the paper"}.`,
      describe: () => `${Core.DIALS[name].key} ${Math.round(state[Core.DIALS[name].key])} degrees.`,
      clamp: (q, which) => {
        const d = Core.DIALS[which];
        return { x: Geom.clamp(q.x, d.x0, d.x1), y: d.y };
      },
      onMove: (point, which) => apply({ type: "dial", name: which, point }),
    });
  }
  const turnHandle = handles.Turn;
  const tiltHandle = handles.Tilt;

  /* Drag anywhere on the paper to orbit, as the original mouse drag did.
     Pointer coordinates go through Geom.toLocal, so the board can shrink. */
  let orbit = null;
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.classList && e.target.classList.contains("dial-handle")) return;
    orbit = { q: board.toLocal(e.clientX, e.clientY), yaw: state.yaw, pitch: state.pitch };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!orbit) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.adjust(state, {
      yaw: orbit.yaw + (q.x - orbit.q.x) * 0.6,
      pitch: orbit.pitch - (q.y - orbit.q.y) * 0.6,
    });
    render();
    e.preventDefault();
  });
  const endOrbit = () => { orbit = null; };
  board.root.addEventListener("pointerup", endOrbit);
  board.root.addEventListener("pointercancel", endOrbit);
  board.root.addEventListener("lostpointercapture", endOrbit);

  // The live page describes a mouse wheel; the archived one describes Alt-drag.
  board.root.addEventListener("wheel", (e) => {
    e.preventDefault();
    apply({ type: "zoom", delta: e.deltaY < 0 ? 1 : -1 });
  }, { passive: false });

  document.getElementById("zoomIn").addEventListener("click", () => apply({ type: "zoom", delta: 1 }));
  document.getElementById("zoomOut").addEventListener("click", () => apply({ type: "zoom", delta: -1 }));
  onRadio.addEventListener("change", () => apply({ type: "transparent", on: true }));
  offRadio.addEventListener("change", () => apply({ type: "transparent", on: false }));
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.move(state, { type: "reset" });
    render();
  });

  board.onTheme(() => render());
  render();
})();

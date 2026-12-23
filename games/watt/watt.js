"use strict";

/*
 * The page for Watt's linkage: drawing and input only. The mechanism lives in
 * watt-core.js. An SVG board shows the four rod pieces A-B, B-C, C-D and D-E
 * with a draggable dot at each of A, B, C, D and E; Geom handles let a pointer
 * or the arrow keys move them, and the traced path of C is drawn behind the
 * rods. Colours come only from the site's CSS tokens.
 */

(function () {
  const Core = WattCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    trail: board.layer("trail"),
    rods: board.layer("rods"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const NAMES = ["A", "B", "C", "D", "E"];
  const INFO = {
    A: { noun: "pivot A", dx: -16, dy: 18 },
    B: { noun: "hinge B", dx: 9, dy: -10 },
    C: { noun: "middle point C", dx: 10, dy: 16 },
    D: { noun: "hinge D", dx: 9, dy: -10 },
    E: { noun: "pivot E", dx: 9, dy: 18 },
  };

  let state = Core.start();

  /** The record learns "explored" from the "done" class on #status. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------ drawn objects */

  const rods = {
    ab: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "rod rod-outer", layers.rods),
    bc: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "rod rod-middle", layers.rods),
    cd: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "rod rod-middle", layers.rods),
    de: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "rod rod-outer", layers.rods),
  };

  const trail = board.el("polyline", { points: "" }, "trace-line", layers.trail);

  const labels = {};
  for (const name of NAMES) {
    labels[name] = board.label({ x: 0, y: 0 }, name, "point-label",
      INFO[name].dx, INFO[name].dy, layers.labels);
  }

  const handles = {};
  for (const name of NAMES) {
    const info = INFO[name];
    handles[name] = board.handle(name, state[name], {
      r: 14,
      step: 4,
      cls: "geom-handle joint-handle" +
        (name === "A" || name === "E" ? " pivot-handle" : "") +
        (name === "C" ? " middle-handle" : ""),
      layer: layers.handles,
      clamp: (q) => Core.clampToBoard(q),
      label: info.noun + ". Drag it, or focus it and press the arrow keys to move it.",
      describe: (p) => "at (" + Math.round(p.x) + ", " + Math.round(p.y) + ").",
      onMove: (p, which) => apply({ type: "point", which: which, point: p }),
    });
  }

  /* ------------------------------------------------------------- drawing */

  function draw() {
    rods.ab.set(state.A, state.B);
    rods.bc.set(state.B, state.C);
    rods.cd.set(state.C, state.D);
    rods.de.set(state.D, state.E);
    trail.setAttribute("points",
      state.tracePoints.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" "));
    for (const name of NAMES) {
      handles[name].set(state[name]);
      labels[name].set(state[name], name, INFO[name].dx, INFO[name].dy)
        .show(state.showNames);
    }
    namesBox.checked = state.showNames;
    traceBox.checked = state.trace;
    setBox.checked = state.setPoints;
    traceBox.disabled = state.setPoints;
  }

  /** The position, for the player's record and the tutor. */
  function position() {
    return {
      A: state.A, B: state.B, C: state.C, D: state.D, E: state.E,
      fraction: state.BCD, rods: { AB: state.AB, BD: state.BD, DE: state.DE },
    };
  }

  /** Redraw, speak and save. */
  function render() {
    draw();
    say(state.message, Core.result(state));
    if (window.Track) window.Track.state(position());
  }

  /** Apply one move; a refused one puts every dot back and says why. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) {
      for (const name of NAMES) handles[name].set(state[name]);
      say("The rods cannot reach that spot. Try the other hinge, or move the point back.");
      return false;
    }
    state = next;
    render();
    return true;
  }

  /* ------------------------------------------------------------ controls */

  const namesBox = document.getElementById("showNames");
  const traceBox = document.getElementById("trace");
  const setBox = document.getElementById("setPoints");

  namesBox.addEventListener("change", () =>
    apply({ type: "option", key: "showNames", value: namesBox.checked }));
  traceBox.addEventListener("change", () =>
    apply({ type: "option", key: "trace", value: traceBox.checked }));
  setBox.addEventListener("change", () =>
    apply({ type: "option", key: "setPoints", value: setBox.checked }));

  document.getElementById("clearBtn").addEventListener("click", () =>
    apply({ type: "clearTrace" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }));

  // Class-styled SVG needs no colour work on a theme flip, but the shared
  // hook is used like the other Geom ports so a redraw is always safe.
  board.onTheme(() => draw());

  render();
})();

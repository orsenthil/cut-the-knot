"use strict";

/*
 * The page for Rhombi Rhombi: drawing and input only. rhombi-rhombi-core.js
 * holds the construction; this file paints the upper ridge of rhombi, the
 * reflected lower ridge (Hint), the four equal-side marks (Statement) and up
 * to ten focusable base-point handles on one SVG board. The base line sits in
 * the middle of the board, as in the applet, so a very tall ridge simply runs
 * beyond the frame. There is no win or loss: the picture counts as explored
 * after the first change.
 */

(function () {
  const Core = RhombiRhombiCore;
  const statusEl = document.getElementById("status");
  // The applet's hit radius is 5; a slightly larger drawn dot stays easy to
  // press when the board is scaled down on a phone.
  const HANDLE_DRAW_RADIUS = 9;
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    lower: board.layer("lower"),
    upper: board.layer("upper"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start({ random: Math.random });
  let segments = [];

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------------ the board */

  const baseLine = board.segment({ x: 0, y: Core.BASE_Y }, { x: Core.WIDTH, y: Core.BASE_Y },
    "base-line", layers.guides);
  const peakDot = board.point({ x: 200, y: 100 }, "peak-dot", 6, layers.marks);
  const bottomDot = board.point({ x: 200, y: 200 }, "bottom-dot", 5, layers.marks);
  const leftDot = board.point({ x: 100, y: 150 }, "extreme-dot", 4, layers.marks);
  const rightDot = board.point({ x: 300, y: 150 }, "extreme-dot", 4, layers.marks);
  const equalLeft = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "equal-mark", layers.marks);
  const equalRight = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "equal-mark", layers.marks);
  const peakLabel = board.label({ x: 200, y: 100 }, "top", "point-label", 8, -8, layers.labels);
  const bottomLabel = board.label({ x: 200, y: 200 }, "bottom", "point-label", 8, 16, layers.labels);

  /** One segment record for every rhombus edge, rebuilt only when N changes. */
  function rebuildSegments() {
    board.clear(layers.upper);
    board.clear(layers.lower);
    segments = [];
    const n = state.n;
    for (const which of ["lower", "upper"]) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n - i; j++) {
          if (j < n - i - 1) {
            segments.push({ which, kind: "row", i, j,
              shape: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 },
                which === "upper" ? "ridge-seg" : "reflected-seg", layers[which]) });
          }
          if (i > 0) {
            segments.push({ which, kind: "left", i, j,
              shape: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 },
                which === "upper" ? "ridge-leg" : "reflected-leg", layers[which]) });
            segments.push({ which, kind: "right", i, j,
              shape: board.segment({ x: 0, y: 0 }, { x: 1, y: 1 },
                which === "upper" ? "ridge-leg" : "reflected-leg", layers[which]) });
          }
        }
      }
    }
  }

  const handles = [];
  for (let i = 0; i < Core.N_MAX; i++) {
    handles.push(board.handle("P" + (i + 1), state.points[i] || { x: 100, y: Core.BASE_Y }, {
      r: HANDLE_DRAW_RADIUS,
      step: Core.GAP_MIN,
      shift: 5,
      cls: "geom-handle",
      layer: layers.handles,
      label: "Base point " + (i + 1) + ". Drag it left or right, or focus it and use the arrow keys to move it.",
      describe: (p) => "at line position " + Math.round(p.x) + ".",
      clamp: (q) => ({
        x: Math.min(Core.WIDTH - 6, Math.max(6, q.x)),
        y: Core.BASE_Y,
      }),
      onMove: (p, name) => {
        const index = Number(name.slice(1)) - 1;
        if (index >= state.n) return;
        apply({ type: "point", index, x: p.x },
          "Point " + (index + 1) + " moved to " + Math.round(p.x) + " on the line.");
      },
    }));
  }

  /** Repaint everything from the position, leaving the handle nodes in place. */
  function draw(g) {
    baseLine.set({ x: 0, y: Core.BASE_Y }, { x: Core.WIDTH, y: Core.BASE_Y });
    const shown = { lower: state.showHint, upper: true };
    for (const s of segments) {
      const rows = s.which === "upper" ? g.c : g.l;
      const p = rows[s.i][s.j];
      const q = s.kind === "row" ? rows[s.i][s.j + 1]
        : s.kind === "left" ? rows[s.i - 1][s.j] : rows[s.i - 1][s.j + 1];
      s.shape.set(p, q).show(shown[s.which] && Core.finite(p) && Core.finite(q));
    }
    peakDot.set(g.top).show(true);
    leftDot.set(g.left).show(true);
    rightDot.set(g.right).show(true);
    bottomDot.set(g.bottom).show(state.showHint);
    equalLeft.set(g.top, g.left).show(state.showStatement);
    equalRight.set(g.top, g.right).show(state.showStatement);
    peakLabel.set(g.top, "top", 8, -8).show(true);
    bottomLabel.set(g.bottom, "bottom", 8, 16).show(state.showHint);
    for (let i = 0; i < handles.length; i++) {
      handles[i].show(i < state.n);
      if (i < state.n) handles[i].set(state.points[i]);
    }
    document.getElementById("nSelect").value = String(state.n);
    document.getElementById("nValue").textContent = String(state.n);
    document.getElementById("percentRange").value = String(state.percent);
    document.getElementById("percentValue").textContent = String(state.percent);
    document.getElementById("statementCheck").checked = state.showStatement;
    document.getElementById("hintCheck").checked = state.showHint;
  }

  /** Plain words for what is on screen; the status never claims a win. */
  function statusText(g) {
    const tail = state.showHint
      ? " The dashed lower rhombi are the reflection in the base line."
      : " Tick Hint to see that reflection.";
    return state.n + " points on the line; " + (state.n - 1) +
      " rounds of rhombi leave one peak at " + Math.round(g.top.x) + ", " +
      Math.round(g.top.y) + ". Its distances to the two end points both equal " +
      g.sides[0].toFixed(1) + "." + tail;
  }

  /** Redraw, speak and save the position for the record and the tutor. */
  function render(note) {
    const g = Core.geometry(state);
    draw(g);
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
    return g;
  }

  /** Apply one control move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That change cannot be made. Keep the points between 3 and 10.");
      return null;
    }
    const previousN = state.n;
    state = next;
    if (state.n !== previousN) rebuildSegments();
    return render(note);
  }

  document.getElementById("nSelect").addEventListener("change", (e) => {
    const n = Number(e.target.value);
    apply({ type: "n", value: n }, n + " points on the line; the slider is back at 50%.");
  });
  document.getElementById("percentRange").addEventListener("input", (e) => {
    const value = Number(e.target.value);
    apply({ type: "percent", value },
      "Triangle sides scaled to " + value + "% of the original size.");
  });
  document.getElementById("statementCheck").addEventListener("change", (e) =>
    apply({ type: "toggle", key: "statement" },
      e.target.checked
        ? "The two equal marks show that the peak is the same distance from both ends."
        : "Equal-side marks hidden."));
  document.getElementById("hintCheck").addEventListener("change", (e) =>
    apply({ type: "toggle", key: "hint" },
      e.target.checked
        ? "Hint on: the lower rhombi mirror the upper ridge in the base line."
        : "Hint off: only the upper ridge is drawn."));
  document.getElementById("newBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Fresh ridge: the slider is back at 50% and the points moved."));

  // Class-styled SVG needs no colour recomputation; redraw after a theme flip
  // so handle sizes and labels stay in sync with the saved position.
  board.onTheme(() => draw(Core.geometry(state)));

  rebuildSegments();
  render();
})();

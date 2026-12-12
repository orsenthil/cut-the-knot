"use strict";

/*
 * The page for Reversed Walk: drawing and input only. The walk itself is made
 * in reversed-walk-core.js. The stage is an SVG grid of 20 by 10 cells with an
 * origin O, two scale handles X and Y, and the two ends A and B. Pressing One
 * walk sends the blue walk right from A while the red walk is built from B out
 * of the same steps, so read from A it is the blue walk in reverse.
 *
 * The applet's mouse-driven points become Geom handles, which drag with a
 * pointer and move with the arrow keys; O moves the whole grid, X sets the
 * cell width, Y the cell height, and A and B snap to grid points. One
 * deliberate change: in the applet X also moves the origin up and down and Y
 * moves it left and right; here X and Y only change the scale, which is the
 * same picture without the tangle.
 */

(function () {
  const Core = ReversedWalkCore;
  const VB = { w: 400, h: 250 };
  const M = 16;        // handles stay this far inside the board
  const STEP_MS = 25;  // the applet sleeps 20 ms between steps

  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const oneBtn = document.getElementById("oneBtn");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    grid: board.layer("grid"),
    walks: board.layer("walks"),
    text: board.layer("text"),
    handles: board.layer("handles"),
  };

  /* The position: the grid frame, the two ends, and the walk on show. */
  const state = {
    O: { x: 100, y: 125 },
    X: { x: 360, y: 125 },  // X.y always equals O.y
    Y: { x: 100, y: 25 },   // Y.x always equals O.x
    A: { x: 1, y: 3 },
    B: { x: 18, y: 4 },
    showNames: false,
    walk: null,
  };
  let timer = null;

  /* ------------------------------------------------------------ the frame */

  /** Cell width and height in board units, never less than one. */
  function scale() {
    const s = Core.stretch(state.O, state.X, state.Y);
    return { dx: Math.max(1, s.dx), dy: Math.max(1, s.dy) };
  }

  function clampPoint(p) {
    return { x: Geom.clamp(p.x, M, VB.w - M), y: Geom.clamp(p.y, M, VB.h - M) };
  }

  /** The nearest grid index A or B may take and still be on the board. */
  function clampIndex(p) {
    const { dx, dy } = scale();
    const x0 = Math.ceil((M - state.O.x) / dx);
    const x1 = Math.floor((VB.w - M - state.O.x) / dx);
    const y0 = Math.ceil((state.O.y - (VB.h - M)) / dy);
    const y1 = Math.floor((state.O.y - M) / dy);
    return { x: Geom.clamp(p.x, x0, x1), y: Geom.clamp(p.y, y0, y1) };
  }

  const boardPoint = (index) => {
    const { dx, dy } = scale();
    return Core.toBoard(index, state.O, dx, dy);
  };

  const gridIndex = (point) => {
    const { dx, dy } = scale();
    return clampIndex(Core.toIndex(point, state.O, dx, dy));
  };

  /* ---------------------------------------------------------- the drawing */

  const gridPath = board.el("path", null, "grid", layers.grid);
  const axisPath = board.el("path", null, "axis", layers.grid);
  const blueLine = board.el("path", null, "walk walk-forward", layers.walks);
  const redLine = board.el("path", null, "walk walk-back", layers.walks);
  const redDots = board.el("path", null, "walk-dots", layers.walks);

  const labels = {
    A: board.label({ x: 0, y: 0 }, "A", "pt-label", 13, -9, layers.text),
    B: board.label({ x: 0, y: 0 }, "B", "pt-label", 13, -9, layers.text),
    O: board.label({ x: 0, y: 0 }, "O", "pt-label", -18, 18, layers.text),
    X: board.label({ x: 0, y: 0 }, "X", "pt-label", 13, 18, layers.text),
    Y: board.label({ x: 0, y: 0 }, "Y", "pt-label", -18, -9, layers.text),
  };

  const polyline = (pts) => pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");

  /** Small round dots at every point, as one filled path. */
  function dots(pts) {
    const r = 2.2;
    return pts
      .map((p) => `M ${p.x - r} ${p.y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`)
      .join(" ");
  }

  /* ------------------------------------------------------------- the walk */

  function stopWalk() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    state.walk = null;
  }

  function startWalk() {
    stopWalk();
    state.walk = { ...Core.makeWalk(state.A, state.B), shown: 0, done: false };
    if (state.walk.steps <= 0) {
      state.walk.done = true;
      render();
      return;
    }
    const tick = () => {
      timer = null;
      if (!state.walk || state.walk.done) return;
      state.walk.shown += 1;
      if (state.walk.shown >= state.walk.steps) state.walk.done = true;
      render();
      if (!state.walk.done) timer = setTimeout(tick, STEP_MS);
    };
    render();
    timer = setTimeout(tick, STEP_MS);
  }

  /** What the walk on show is, in words, once it has finished. */
  function walkMessage(w) {
    const last = w.forward[w.forward.length - 1];
    if (w.steps <= 0) {
      return "No walk fits: B is not to the right of A. Drag B right, or A left, and press One walk again.";
    }
    if (last.y !== w.goal) {
      return `The blue walk ran out of steps before B's row: B is ${Math.abs(state.B.y - state.A.y)} rows away and the walk has ${Math.max(0, w.steps)}. Move B closer or further right.`;
    }
    if (w.parityFixed) {
      return "The red walk is the blue walk read backwards. One step was dropped so the height could come out right: the blue walk stops one square short of B and the red one starts one square right of A.";
    }
    return "The red walk is the blue walk read backwards: the same steps in the opposite order, so it is just as random. Both run from A to B.";
  }

  /* ------------------------------------------------------------ the status */

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe() {
    if (!state.walk) {
      say(`Drag the dots, then press One walk. A is at (${state.A.x}, ${state.A.y}) and B at (${state.B.x}, ${state.B.y}).`);
    } else if (!state.walk.done) {
      say(`Step ${state.walk.shown} of ${Math.max(0, state.walk.steps)}: the blue walk goes right from A, the red one is built from B out of the same steps.`);
    } else {
      say(walkMessage(state.walk), "done");
    }
  }

  /* -------------------------------------------------------------- render */

  function render() {
    const { dx, dy } = scale();
    const O = state.O;

    // Grid lines through O, one path for the grid and one for the axes.
    let grid = "";
    let axes = "";
    for (let k = Math.floor(-O.x / dx); k <= Math.ceil((VB.w - O.x) / dx); k++) {
      const x = O.x + k * dx;
      const seg = `M ${x} 0 L ${x} ${VB.h}`;
      if (k === 0) axes += seg; else grid += seg;
    }
    for (let k = Math.floor(-O.y / dy); k <= Math.ceil((VB.h - O.y) / dy); k++) {
      const y = O.y + k * dy;
      const seg = `M 0 ${y} L ${VB.w} ${y}`;
      if (k === 0) axes += seg; else grid += seg;
    }
    gridPath.setAttribute("d", grid);
    axisPath.setAttribute("d", axes);

    // The two walks: blue as far as it has run, red as far as it has been undone.
    if (state.walk) {
      const n = Math.max(0, state.walk.steps);
      const shown = state.walk.shown;
      const forward = state.walk.forward.slice(0, shown + 1).map(boardPoint);
      const reverse = state.walk.reverse.slice(Math.max(0, n - shown)).map(boardPoint);
      blueLine.setAttribute("d", polyline(forward));
      redLine.setAttribute("d", polyline(reverse));
      redDots.setAttribute("d", dots(reverse));
    } else {
      blueLine.setAttribute("d", "");
      redLine.setAttribute("d", "");
      redDots.setAttribute("d", "");
    }

    const pA = boardPoint(state.A);
    const pB = boardPoint(state.B);
    oHandle.set(state.O);
    xHandle.set(state.X);
    yHandle.set(state.Y);
    aHandle.set(pA);
    bHandle.set(pB);

    labels.A.set(pA, "A", 13, -9).show(state.showNames);
    labels.B.set(pB, "B", 13, -9).show(state.showNames);
    labels.O.set(state.O, "O", -18, 18).show(state.showNames);
    labels.X.set(state.X, "X", 13, 18).show(state.showNames);
    labels.Y.set(state.Y, "Y", -18, -9).show(state.showNames);

    describe();

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A,
        B: state.B,
        O: state.O,
        X: state.X,
        Y: state.Y,
        showNames: state.showNames,
        walk: state.walk
          ? { steps: state.walk.steps, goal: state.walk.goal, parityFixed: state.walk.parityFixed, shown: state.walk.shown }
          : null,
      });
    }
  }

  /* ------------------------------------------------------------- handles */

  const oHandle = board.handle("O", state.O, {
    r: 10, step: 4, cls: "geom-handle handle-origin", layer: layers.handles,
    label: "Point O, the grid's origin. Drag it to move the whole grid.",
    onMove: (p) => {
      const dx = Geom.clamp(p.x - state.O.x,
        M - Math.min(state.O.x, state.X.x, state.Y.x),
        VB.w - M - Math.max(state.O.x, state.X.x, state.Y.x));
      const dy = Geom.clamp(p.y - state.O.y,
        M - Math.min(state.O.y, state.X.y, state.Y.y),
        VB.h - M - Math.max(state.O.y, state.X.y, state.Y.y));
      state.O = { x: state.O.x + dx, y: state.O.y + dy };
      state.X = { x: state.X.x + dx, y: state.X.y + dy };
      state.Y = { x: state.Y.x + dx, y: state.Y.y + dy };
      stopWalk();
      render();
    },
  });

  const xHandle = board.handle("X", state.X, {
    r: 10, step: 4, cls: "geom-handle handle-scale", layer: layers.handles,
    label: "Point X. Drag it right to widen a grid square, left to narrow it.",
    describe: (p) => "one square is " + Math.max(1, Core.round((p.x - state.O.x) / Core.NX)) + " units wide",    clamp: (p) => clampPoint({ x: Math.max(p.x, state.O.x + Core.NX), y: p.y }),
    onMove: (p) => {
      state.X = { x: p.x, y: p.y };
      state.O = { x: state.O.x, y: p.y };
      stopWalk();
      render();
    },
  });

  const yHandle = board.handle("Y", state.Y, {
    r: 10, step: 4, cls: "geom-handle handle-scale", layer: layers.handles,
    label: "Point Y. Drag it up to make a grid square taller, down to make it shorter.",
    describe: (p) => "one square is " + Math.max(1, Core.round((state.O.y - p.y) / Core.NY)) + " units tall",
    clamp: (p) => clampPoint({ x: p.x, y: Math.min(p.y, state.O.y - Core.NY) }),
    onMove: (p) => {
      state.Y = { x: p.x, y: p.y };
      state.O = { x: p.x, y: state.O.y };
      stopWalk();
      render();
    },
  });

  const aHandle = board.handle("A", boardPoint(state.A), {
    r: 12, step: 4, cls: "geom-handle handle-end", layer: layers.handles,
    label: "Point A, where the blue walk starts. Drag it to a grid point",
    describe: (p) => {
      const { dx, dy } = scale();
      const idx = Core.toIndex(p, state.O, dx, dy);
      return `grid column ${idx.x}, row ${idx.y}`;
    },
    clamp: (p) => boardPoint(gridIndex(p)),
    onMove: (p) => {
      state.A = gridIndex(p);
      stopWalk();
      render();
    },
  });

  const bHandle = board.handle("B", boardPoint(state.B), {
    r: 12, step: 4, cls: "geom-handle handle-end", layer: layers.handles,
    label: "Point B, where the red walk starts. Drag it to a grid point",
    describe: (p) => {
      const { dx, dy } = scale();
      const idx = Core.toIndex(p, state.O, dx, dy);
      return `grid column ${idx.x}, row ${idx.y}`;
    },
    clamp: (p) => boardPoint(gridIndex(p)),
    onMove: (p) => {
      state.B = gridIndex(p);
      stopWalk();
      render();
    },
  });

  /* ------------------------------------------------------------ controls */

  /**
   * Arrow keys on A and B move exactly one grid point, whatever the cell size:
   * the handles' own step is in board units, which can be less than half a
   * cell. A capture listener on the board runs before the handle's own one.
   */
  function gridKeys(handle, move) {
    document.getElementById("board").addEventListener("keydown", (e) => {
      if (e.target !== handle.node) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      move(d[0], d[1]);
    }, true);
  }
  gridKeys(aHandle, (dx, dy) => {
    state.A = clampIndex({ x: state.A.x + dx, y: state.A.y + dy });
    stopWalk();
    render();
  });
  gridKeys(bHandle, (dx, dy) => {
    state.B = clampIndex({ x: state.B.x + dx, y: state.B.y + dy });
    stopWalk();
    render();
  });

  function reset() {
    stopWalk();
    const s = Core.start();
    state.A = s.A;
    state.B = s.B;
    state.showNames = s.showNames;
    state.O = { x: 100, y: 125 };
    state.X = { x: 360, y: 125 };
    state.Y = { x: 100, y: 25 };
    namesBox.checked = state.showNames;
    render();
  }

  oneBtn.addEventListener("click", startWalk);
  namesBox.addEventListener("change", () => {
    state.showNames = namesBox.checked;
    render();
  });
  resetBtn.addEventListener("click", reset);

  board.onTheme(render);
  render();
})();

"use strict";

/*
 * NCircle Rack — the drawing and input for Alexander Bogomolny's
 * "More Bottles in a Wine Rack" applet. All the tangent-circle geometry is in
 * n-circle-rack-core.js; this file only redraws it.
 *
 * The SVG keeps one layer for the rails and the optional statement lines,
 * one for the bottles, and one for the draggable bottom bottles. Handles are
 * created once and reused when N changes, so keyboard focus survives a redraw.
 * The viewBox follows the bottles: at small radii the stack can reach above
 * the original 300-pixel canvas, and at large radii it stays near the floor.
 */

(function () {
  const Core = NCircleRackCore;
  const board = Geom.board(document.getElementById("board"));
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const percentInput = document.getElementById("percentInput");
  const percentOut = document.getElementById("percentOut");
  const statementBox = document.getElementById("statementBox");
  const resetBtn = document.getElementById("resetBtn");

  const rails = board.layer("rails");
  const bottles = board.layer("bottles");
  const marks = board.layer("marks");
  const top = board.layer("handles");

  const MAX_BOTTLES = Core.N_MAX;
  const MAX_ROWS = 2 * Core.N_MAX - 1;
  const MAX_HANDLES = Core.N_MAX - 2;

  const floor = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "rail floor", rails);
  const leftWall = board.segment({ x: 0, y: 0 }, { x: 0, y: 1 }, "rail wall", rails);
  const rightWall = board.segment({ x: 0, y: 0 }, { x: 0, y: 1 }, "rail wall", rails);
  const statements = [];
  for (let i = 0; i < 4; i++) {
    statements.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "statement-line", marks));
  }
  const bottleShapes = [];
  for (let i = 0; i < MAX_ROWS * MAX_BOTTLES; i++) {
    bottleShapes.push(board.circle({ x: 0, y: 0 }, 1, "bottle", bottles));
  }

  let state = Core.start({});

  /* Only bottles 1..N-2 are draggable in the applet; the two end bottles are
   * held by the walls. One pool of handles is shown according to N. */
  const handles = [];
  for (let i = 0; i < MAX_HANDLES; i++) {
    const bottleIndex = i + 1;
    handles.push(board.handle("b" + bottleIndex, { x: 0, y: 0 }, {
      r: 7, step: 2, shift: 6, layer: top,
      label: "Bottom bottle " + (bottleIndex + 1) +
        ". Drag it, or focus it and use the left and right arrow keys to slide it along the floor.",
      describe: (p) => "at x = " + Math.round(p.x) + ".",
      onMove: (p, name) => {
        const index = Number(name.slice(1));
        state = Core.drag(state, index, p.x);
        render();
      },
    }));
  }

  /** `#status` is the shared line the player's record can see. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fitViewBox(s) {
    let minX = s.p1.x, maxX = s.p2.x;
    let minY = s.p1.y - s.radius, maxY = s.p1.y + s.radius;
    for (const row of s.rows) {
      for (const c of row) {
        if (!c) continue;
        minX = Math.min(minX, c.x - c.r);
        maxX = Math.max(maxX, c.x + c.r);
        minY = Math.min(minY, c.y - c.r);
        maxY = Math.max(maxY, c.y + c.r);
      }
    }
    const pad = 6;
    svg.setAttribute("viewBox", [
      minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad,
    ].map((v) => Number(v.toFixed(2))).join(" "));
    return { minY: minY - pad, maxY: maxY + pad };
  }

  function render() {
    const extent = fitViewBox(state);
    floor.set(state.p1, state.p2);
    leftWall.set(state.p1, { x: state.p1.x, y: extent.minY });
    rightWall.set(state.p2, { x: state.p2.x, y: extent.minY });

    let drawn = 0;
    for (let i = 0; i < state.rows.length; i++) {
      for (let j = 0; j < MAX_BOTTLES; j++) {
        const shape = bottleShapes[drawn++];
        const c = state.rows[i][j];
        if (!c) { shape.show(false); continue; }
        shape.set(c, c.r);
        shape.show(true);
      }
    }
    for (; drawn < bottleShapes.length; drawn++) bottleShapes[drawn].show(false);

    handles.forEach((h, i) => {
      const bottle = state.bottom[i + 1];
      h.show(bottle !== undefined && i < state.n - 2);
      if (bottle) h.set(bottle);
    });

    const topLevel = Core.topHeight(state);
    statements.forEach((line, i) => {
      line.show(state.showStatement === true);
      if (state.showStatement === true) {
        const y = topLevel - i;
        line.set({ x: state.p1.x, y }, { x: state.p2.x, y });
      }
    });

    const shelves = Core.levels(Core.topRow(state), 1e-4).length;
    const summary = state.n + " bottles on the floor, " + (2 * state.n - 1) +
      " layers; the top row has " + shelves + (shelves === 1 ? " level." : " levels.");
    say(summary + (state.explored ? " Drag a bottom bottle to tilt it." : ""),
      state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        n: state.n,
        percent: state.percent,
        radius: state.radius,
        p1: state.p1,
        p2: state.p2,
        bottom: state.bottom,
        rows: state.rows,
        showStatement: state.showStatement,
        topHeight: topLevel,
      });
    }
  }

  nInput.addEventListener("change", () => {
    state = Core.setN(state, nInput.value);
    nInput.value = String(state.n);
    render();
  });
  percentInput.addEventListener("input", () => {
    state = Core.setPercent(state, percentInput.value);
    percentOut.value = String(state.percent);
    percentOut.textContent = String(state.percent) + "%";
    render();
  });
  statementBox.addEventListener("change", () => {
    state = Core.setStatement(state, statementBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({
      n: state.n,
      percent: state.percent,
      showStatement: state.showStatement,
    });
    render();
  });

  // A theme flip changes the CSS custom properties; redraw so everything
  // picks up the new tokens even where a shape's geometry was cached.
  board.onTheme(() => render());

  nInput.value = String(state.n);
  percentInput.value = String(state.percent);
  percentOut.value = String(state.percent);
  percentOut.textContent = String(state.percent) + "%";
  statementBox.checked = state.showStatement;
  render();
})();

"use strict";

/*
 * The page for NBottle Coloring: drawing and input only. The geometry is in
 * n-bottle-coloring-core.js.
 *
 * The SVG keeps the rack rails, the bottles, the Bowler chain, the centre
 * dots, the statement lines and the draggable floor bottles in separate
 * layers. Bottles and chain segments are pooled and updated in place, so
 * keyboard focus on a floor bottle survives a redraw. The viewBox follows the
 * picture: at a small radius the stack reaches above the applet's 300-pixel
 * canvas.
 */

(function () {
  const Core = NBottleColoringCore;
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
  const chainLayer = board.layer("chain");
  const dotsLayer = board.layer("dots");
  const marksLayer = board.layer("marks");
  const picksLayer = board.layer("picks");
  const handlesLayer = board.layer("handles");

  const MAX_ROWS = 2 * Core.N_MAX - 1;
  const MAX_BOTTLES = Core.N_MAX;
  const MAX_HANDLES = Core.N_MAX - 2;

  const floor = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "rail", rails);
  const leftWall = board.segment({ x: 0, y: 0 }, { x: 0, y: 1 }, "rail", rails);
  const rightWall = board.segment({ x: 0, y: 0 }, { x: 0, y: 1 }, "rail", rails);

  const bottleShapes = [];
  for (let i = 0; i < MAX_ROWS * MAX_BOTTLES; i++) {
    bottleShapes.push(board.circle({ x: 0, y: 0 }, 1, "bottle", bottles));
  }
  const boldLines = [];
  for (let i = 0; i < 4 * MAX_BOTTLES; i++) {
    boldLines.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "chain-bold", chainLayer));
  }
  const thinLines = [];
  for (let i = 0; i < 8 * MAX_BOTTLES; i++) {
    thinLines.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "chain-thin", chainLayer));
  }
  const dotShapes = [];
  for (let i = 0; i < MAX_ROWS * MAX_BOTTLES; i++) {
    dotShapes.push(board.circle({ x: 0, y: 0 }, 2.5, "dot", dotsLayer));
  }
  const statementLines = [];
  for (let i = 0; i < 2 * MAX_BOTTLES; i++) {
    statementLines.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "statement-line", marksLayer));
  }
  const pickShapes = [];
  for (let i = 0; i < MAX_BOTTLES; i++) {
    pickShapes.push(board.circle({ x: 0, y: 0 }, 1, "pick", picksLayer));
  }

  let state = Core.start({});

  /* Only bottles 1..N-2 are draggable in the applet; the two end bottles are
   * held by the walls. One pool of handles is shown according to N. */
  const handles = [];
  for (let i = 0; i < MAX_HANDLES; i++) {
    const bottleIndex = i + 1;
    handles.push(board.handle("b" + bottleIndex, { x: 0, y: 0 }, {
      r: 6, step: 2, shift: 6, layer: handlesLayer,
      label: "Floor bottle " + (bottleIndex + 1) +
        ". Drag it, or focus it and use the left and right arrow keys to slide it along the floor.",
      describe: (p) => "at x = " + Math.round(p.x) + ".",
      clamp: (q) => {
        const pic = Core.picture(state);
        return {
          x: Geom.clamp(q.x, pic.p1.x + pic.radius + 2 * pic.radius * bottleIndex,
            pic.p2.x - pic.radius - 2 * pic.radius * (state.n - 1 - bottleIndex)),
          y: pic.p1.y - pic.radius,
        };
      },
      onMove: (p, name) => {
        state = Core.drag(state, Number(name.slice(1)), p.x);
        render();
      },
    }));
  }

  /**
   * The shared status line. "win", "lose" and "done" are how the player's
   * record learns a play has ended; this is an illustration with nothing to
   * win, so "done" only means it has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fitViewBox(pic) {
    let minX = pic.p1.x, maxX = pic.p2.x;
    let minY = pic.p1.y - pic.radius, maxY = pic.p1.y + pic.radius;
    for (const row of pic.rows) {
      for (const c of row) {
        if (!c) continue;
        minX = Math.min(minX, c.x - pic.radius);
        maxX = Math.max(maxX, c.x + pic.radius);
        minY = Math.min(minY, c.y - pic.radius);
        maxY = Math.max(maxY, c.y + pic.radius);
      }
    }
    const pad = 6;
    svg.setAttribute("viewBox", [minX - pad, minY - pad,
      maxX - minX + 2 * pad, maxY - minY + 2 * pad]
      .map((v) => Number(v.toFixed(2))).join(" "));
    return { minY: minY - pad, maxY: maxY + pad };
  }

  function render() {
    const pic = Core.picture(state);
    const extent = fitViewBox(pic);
    floor.set(pic.p1, pic.p2);
    leftWall.set(pic.p1, { x: pic.p1.x, y: extent.minY });
    rightWall.set(pic.p2, { x: pic.p2.x, y: extent.minY });

    let drawn = 0;
    for (let row = 0; row < pic.m; row++) {
      for (let col = 0; col < MAX_BOTTLES; col++) {
        const shape = bottleShapes[drawn++];
        const c = pic.rows[row] && pic.rows[row][col];
        if (!c) { shape.show(false); continue; }
        shape.set(c, pic.radius);
        shape.show(true);
      }
    }
    for (; drawn < bottleShapes.length; drawn++) bottleShapes[drawn].show(false);

    const ch = Core.chain(state);
    let bold = 0, thin = 0;
    if (ch) {
      const at = (rc) => pic.rows[rc[0]] && pic.rows[rc[0]][rc[1]];
      for (const [a, b] of ch.bold) {
        const shape = boldLines[bold++];
        const ca = at(a), cb = at(b);
        if (!ca || !cb) { shape.show(false); continue; }
        shape.set(ca, cb);
        shape.show(true);
      }
      for (const [a, b] of ch.thin) {
        const shape = thinLines[thin++];
        const ca = at(a), cb = at(b);
        if (!ca || !cb) { shape.show(false); continue; }
        shape.set(ca, cb);
        shape.show(true);
      }
    }
    for (; bold < boldLines.length; bold++) boldLines[bold].show(false);
    for (; thin < thinLines.length; thin++) thinLines[thin].show(false);

    const dots = Core.dots(state);
    dots.forEach((d, i) => {
      const c = pic.rows[d.row] && pic.rows[d.row][d.col];
      const shape = dotShapes[i];
      if (!c) { shape.show(false); return; }
      shape.set(c, 2.5);
      shape.node.setAttribute("class", "dot " + d.color);
      shape.show(true);
    });
    for (let i = dots.length; i < dotShapes.length; i++) dotShapes[i].show(false);

    const statementMarks = Core.statementLines(state);
    statementLines.forEach((line, i) => {
      line.show(state.showStatement === true && i < statementMarks.length);
      if (state.showStatement === true && i < statementMarks.length) {
        line.set(statementMarks[i][0], statementMarks[i][1]);
      }
    });

    pickShapes.forEach((shape, i) => {
      const c = i < state.n - 1 ? pic.rows[1] && pic.rows[1][i] : null;
      shape.show(!!c);
      if (!c) return;
      shape.set(c, pic.radius);
      shape.node.setAttribute("tabindex", "0");
      shape.node.setAttribute("role", "button");
      shape.node.setAttribute("aria-label",
        "Second-row bottle " + (i + 1) + " of " + (state.n - 1) +
        (state.picked === i ? ", showing its chain."
          : ". Press Enter to show Bowler's chain from it."));
    });

    handles.forEach((h, i) => {
      const bottle = state.bottom[i + 1];
      h.show(i < state.n - 2);
      if (i < state.n - 2) h.set(bottle);
    });

    const groups = Core.levels(pic.rows[pic.m - 1].filter(Boolean), 1e-4);
    let summary = state.n + " bottles on the floor, " + pic.m + " layers; the top row has " +
      groups.length + (groups.length === 1 ? " level." : " levels.");
    if (state.picked !== null) {
      summary += " The chain from second-row bottle " + (state.picked + 1) +
        " follows touching bottles up to a pair in the top row.";
    } else if (state.explored) {
      summary += " Drag a floor bottle, or pick a bottle in the second row.";
    } else {
      summary += " Drag a floor bottle, or pick one in the second row to see the proof chain.";
    }
    say(summary, Core.result(state) === "done" ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        n: state.n,
        percent: state.percent,
        bottom: state.bottom,
        showStatement: state.showStatement,
        picked: state.picked,
      });
    }
  }

  function onPick(index) {
    state = Core.pick(state, index);
    render();
  }

  svg.addEventListener("click", (event) => {
    const pickEl = event.target.closest ? event.target.closest(".pick") : null;
    if (pickEl) {
      onPick(pickShapes.findIndex((s) => s.node === pickEl));
    } else {
      state = Core.pick(state, null);
      render();
    }
  });
  svg.addEventListener("keydown", (event) => {
    const pickEl = event.target.closest ? event.target.closest(".pick") : null;
    if (!pickEl) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPick(pickShapes.findIndex((s) => s.node === pickEl));
    }
  });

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
    statementBox.checked = state.showStatement;
    render();
  });

  // A theme flip changes the CSS custom properties; redraw so everything
  // picks up the new tokens.
  board.onTheme(() => render());

  nInput.value = String(state.n);
  percentInput.value = String(state.percent);
  percentOut.value = String(state.percent);
  percentOut.textContent = String(state.percent) + "%";
  statementBox.checked = state.showStatement;
  render();
})();

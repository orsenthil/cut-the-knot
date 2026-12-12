"use strict";

/*
 * The page for proof 72: drawing and input only. pyth-72-pww-core.js holds
 * the applet's construction and its two dissection routines; this file turns
 * that plain data into SVG and lets the player drag A, B, C or the whole
 * triangle. Show names mirrors the applet's dormant ShowNames field; Reset is
 * added for a fresh start. There is no win or loss: the picture counts as
 * done once it has been explored.
 */

(function () {
  const Core = Pyth72PwwCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    pieces: board.layer("pieces"),
    lines: board.layer("lines"),
    triangle: board.layer("triangle"),
    handles: board.layer("handles"),
    labels: board.layer("labels"),
  };

  let state = Core.start();
  // The applet keeps dragging the same point object when a swap renames it;
  // activeName follows the point under the pointer so the port does too.
  let activeName = null;
  // A swap is worth saying out loud, and it stays said until the next action.
  let note = "";

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const boardPoint = (p) => Core.finite(p) ? { x: p.x, y: p.y } : { x: 0, y: 0 };

  // ---- shapes that are always on the page ----------------------------------
  const triangle = board.polygon([state.A, state.B, state.C], "tri", layers.triangle);
  const edgeLines = [
    [state.A, state.B], [state.B, state.C], [state.C, state.A],
  ].map(() => board.line(state.A, state.B, "edge", layers.lines));
  const squareLines = Array.from({ length: 9 }, () =>
    board.line(state.A, state.B, "square-edge", layers.lines));
  const cutLines = Array.from({ length: 3 }, () =>
    board.line(state.A, state.B, "cut", layers.lines));

  // The pieces come and go with the triangle, so their pool grows as needed.
  function ensure(pool, index, layer, cls) {
    while (pool.length <= index) {
      pool.push(board.polygon([{ x: 0, y: 0 }], cls + " p" + (pool.length % Core.COLORS), layer));
    }
    return pool[index];
  }
  const polyPool = [];
  const transPool = [];

  const handles = {};
  const labels = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 14,
      step: 3,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => {
        if (which === "C") {
          const circle = Core.circumcircle(state.A, state.B, state.C);
          const on = circle ? Core.onCircle(q, circle) : null;
          return on || Core.clampPoint(q) || state.C;
        }
        return Core.clampPoint(q) || state[which];
      },
      onMove: (p, which) => apply({ type: "point", name: activeName || which, point: p }),
    });
    labels[name] = board.label(state[name], name, "point-label", 0, 0, layers.labels);
    handles[name].node.addEventListener("pointerdown", () => { activeName = name; });
  }

  function centroid() {
    return {
      x: (state.A.x + state.B.x + state.C.x) / 3,
      y: (state.A.y + state.B.y + state.C.y) / 3,
    };
  }

  // ---- drawing -------------------------------------------------------------
  function draw() {
    const g = Core.geometry(state);
    const bad = g.noDraw;
    const p = Core.pieces(state);

    triangle.set([state.A, state.B, state.C].map(boardPoint)).show(!bad);

    const edgePairs = [[state.A, state.B], [state.B, state.C], [state.C, state.A]];
    edgeLines.forEach((line, i) =>
      line.set(boardPoint(edgePairs[i][0]), boardPoint(edgePairs[i][1])).show(!bad));

    const squarePairs = [
      [state.A, g.Cp], [g.Cp, g.Bq], [g.Bq, state.C],
      [state.C, g.Aq], [g.Aq, g.Cq], [g.Cq, state.B],
      [state.B, g.Ap], [g.Ap, g.Bp], [g.Bp, state.A],
    ];
    squareLines.forEach((line, i) => {
      const [q, r] = squarePairs[i];
      line.set(boardPoint(q), boardPoint(r)).show(!bad && Core.finite(q) && Core.finite(r));
    });
    const cutPairs = [[g.Ma, g.Mb], [state.A, g.Mb], [g.Ma, state.B]];
    cutLines.forEach((line, i) => {
      const [q, r] = cutPairs[i];
      line.set(boardPoint(q), boardPoint(r)).show(!bad && Core.finite(q) && Core.finite(r));
    });

    // Original pieces, then their translated copies: matching colours say
    // "this is the same piece, moved".
    const drawPieces = (list, pool) => {
      list.forEach((poly, i) => {
        const shape = ensure(pool, i, layers.pieces, "piece");
        const ok = poly.length >= 3 && poly.every(Core.finite);
        shape.set(poly.map(boardPoint)).show(ok);
        shape.node.setAttribute("class", "piece p" + (i % Core.COLORS));
      });
      for (let i = list.length; i < pool.length; i++) pool[i].show(false);
    };
    drawPieces(p.poly, polyPool);
    drawPieces(p.transPoly, transPool);

    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    const mid = centroid();
    for (const name of ["A", "B", "C"]) {
      const q = state[name];
      const dx = q.x - mid.x, dy = q.y - mid.y;
      const len = Math.hypot(dx, dy) || 1;
      labels[name].set(boardPoint(q), name, (dx / len) * 16, (dy / len) * 16 - 4)
        .show(state.showNames && !bad);
    }
  }

  function statusText() {
    if (Core.geometry(state).noDraw) {
      return "The triangle has collapsed, so nothing can be drawn. Drag a corner back onto the board.";
    }
    const f = Core.facts(state);
    if (f.legsAreEqual) {
      return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) + ", c = " + f.c.toFixed(1) +
        ". The two legs are equal here, and the applet's equal-legs routine is empty, so no pieces are drawn. The two smaller squares still add up to the biggest one." +
        (state.showNames ? " Names are on." : "");
    }
    return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) + ", c = " + f.c.toFixed(1) +
      ": " + f.pieces + " coloured pieces fill the two smaller squares, and moved without turning they fill the square on c." +
      (state.showNames ? " Names are on." : "");
  }

  function updateControls() {
    document.getElementById("namesBox").checked = state.showNames;
  }

  /** Redraw, speak, and save the position for the player's record. */
  function render(message) {
    draw();
    updateControls();
    const line = [message, note, statusText()].filter(Boolean).join(" ");
    say(line, Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const before = state;
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available just now.");
      return false;
    }
    state = next;
    const swapped = m.type === "point" &&
      state.A.x === before.B.x && state.A.y === before.B.y &&
      state.B.x === before.A.x && state.B.y === before.A.y;
    if (swapped && activeName === m.name) activeName = m.name === "A" ? "B" : "A";
    if (swapped) note = "The triangle turned over, so A and B swapped, exactly as the applet does.";
    render(message);
    return true;
  }

  // ---- input ---------------------------------------------------------------
  document.getElementById("namesBox").addEventListener("change", (e) => {
    note = "";
    apply({ type: "toggle", option: "showNames", value: e.target.checked },
      e.target.checked ? "Point names are on." : "Point names are off.");
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    note = "";
    apply({ type: "reset" }, "Back to the opening right triangle; the names switch stays as it is.");
  });

  // Dragging the inside of the triangle moves all three corners, like the
  // applet's MoShapes mover (and, as there, C is no longer held on a circle).
  let drag = null;
  triangle.node.style.cursor = "grab";
  triangle.node.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = { last: board.toLocal(e.clientX, e.clientY), id: e.pointerId };
    board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = board.toLocal(e.clientX, e.clientY);
    apply({ type: "shape", dx: now.x - drag.last.x, dy: now.y - drag.last.y });
    drag.last = now;
  });
  const endDrag = (e) => {
    // The applet's mouseReleased runs UpgradePoints once more at the release
    // position; after a swap that recomputes the remembered angle from the
    // new A. Replaying it keeps the port's AngleA equal to the applet's.
    if (activeName && handles[activeName]) {
      apply({ type: "point", name: activeName, point: handles[activeName].point });
    }
    if (drag && e.pointerId === drag.id) drag = null;
    activeName = null;
  };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);

  render();
})();

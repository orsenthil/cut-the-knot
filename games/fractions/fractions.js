"use strict";

/*
 * The page for Equivalent Fractions: drawing and input only; the picture's
 * arithmetic is in fractions-core.js. One SVG holds sixteen rows of
 * fractions spread across a shared strip, the two guide lines that follow
 * the pointer, and a cursor at the bottom that the keyboard can reach.
 * Moving the pointer (or dragging on a touch screen) lights the fractions
 * under the guide lines; leaving the board, or letting go, turns them off,
 * as the applet's mouseMoved and mouseReleased do.
 */

(function () {
  const Core = FractionsCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  /* The applet draws at 640 by 450 with 35 units per denominator; the page
     keeps its proportions but shrinks the units so the whole picture fits a
     phone. The cursor slider sits below the rows. */
  const OPTIONS = { width: 400, height: 560, cell: 22.5 };
  const CURSOR_Y = 572;
  const ASCENT = 10;

  let state = Core.start(OPTIONS);
  const layout = Core.layout(state);

  const rowsLayer = board.layer("rows");
  const fracsLayer = board.layer("fracs");
  const guidesLayer = board.layer("guides");
  const handlesLayer = board.layer("handles");

  /* Every element is made once; render() only changes classes and positions. */
  const rowLines = layout.rows.map((row) =>
    board.segment({ x: layout.origin, y: row[0].barY },
      { x: layout.origin + layout.track, y: row[0].barY }, "row-line", rowsLayer));

  const marks = [];
  for (const row of layout.rows) {
    for (const c of row) {
      marks.push({
        cell: c,
        num: board.label({ x: c.x, y: c.barY - ASCENT + 3 }, String(c.num), "frac", 0, 0, fracsLayer),
        den: board.label({ x: c.x, y: c.barY + ASCENT + 1 }, String(c.den), "frac", 0, 0, fracsLayer),
        bar: board.segment({ x: c.x - 7, y: c.barY }, { x: c.x + 7, y: c.barY }, "frac-bar", fracsLayer),
      });
    }
  }

  const guideLines = [0, 1].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide", guidesLayer).show(false));

  board.segment({ x: 0, y: CURSOR_Y }, { x: OPTIONS.width, y: CURSOR_Y }, "cursor-track", rowsLayer);

  const cursorHandle = board.handle("cursor", { x: state.cursor, y: CURSOR_Y }, {
    r: 13,
    step: 5,
    shift: 25,
    layer: handlesLayer,
    label: "Cursor",
    describe: (p) => `at ${Math.round(p.x)} of ${OPTIONS.width}. Move it with the left and right arrow keys.`,
    clamp: (q) => ({ x: Geom.clamp(q.x, 0, OPTIONS.width), y: CURSOR_Y }),
    onMove: (p) => {
      if (p.x !== state.cursor) state = Core.moveTo(state, p.x);
      else state = Core.setActive(state, true);
      render();
    },
  });

  /**
   * Shows a line under the picture. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const lit = new Set(Core.selectedCells(state).map((c) => `${c.row}:${c.num}`));
    for (const m of marks) {
      const on = lit.has(`${m.cell.row}:${m.cell.num}`);
      m.num.node.classList.toggle("lit", on);
      m.den.node.classList.toggle("lit", on);
      m.bar.node.classList.toggle("lit", on);
    }

    const guides = Core.guides(state);
    guideLines.forEach((g, i) => {
      const on = i < guides.length;
      g.show(on);
      if (on) g.set({ x: guides[i].x, y: guides[i].y1 }, { x: guides[i].x, y: guides[i].y2 });
    });

    cursorHandle.set({ x: state.cursor, y: CURSOR_Y });
    say(Core.describe(state), Core.result(state));

    /* The position, for the player's record and the tutor. */
    if (window.Track) {
      window.Track.state({
        cursor: state.cursor,
        active: state.active,
        seen: state.seen,
        matched: state.matched,
      });
    }
  }

  /* A pointer over the picture is the applet's mouseMoved/mouseDragged. */
  const at = (e) => board.toLocal(e.clientX, e.clientY);
  board.root.addEventListener("pointermove", (e) => {
    state = Core.moveTo(state, at(e).x);
    render();
  });
  board.root.addEventListener("pointerdown", (e) => {
    state = Core.moveTo(state, at(e).x);
    render();
  });
  /* Letting go or leaving is the applet's mouseReleased. */
  const release = () => {
    state = Core.setActive(state, false);
    render();
  };
  board.root.addEventListener("pointerup", release);
  board.root.addEventListener("pointercancel", release);
  board.root.addEventListener("pointerleave", release);

  resetBtn.addEventListener("click", () => {
    state = Core.start(OPTIONS);
    render();
  });

  render();
})();

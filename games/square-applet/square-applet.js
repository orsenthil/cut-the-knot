"use strict";

/*
 * The page for Triangular Numbers in a Square: drawing and input only. The
 * counts and the applet's arithmetic are in square-applet-core.js.
 *
 * The board is one SVG square: N by N dots, the upper staircase in one colour
 * and the lower staircase in another. Pressing the picture (or "Next
 * picture") does what a click on the applet did: move to the next N and swap
 * the two colours. "Start over" returns to the applet's first picture, N = 6.
 */

(function () {
  const Core = SquareAppletCore;
  const boardEl = document.getElementById("board");
  const board = Geom.board(boardEl);
  const statusEl = document.getElementById("status");
  const boardBtn = document.getElementById("boardBtn");
  const nextBtn = document.getElementById("nextBtn");
  const resetBtn = document.getElementById("resetBtn");

  const VIEW = 360; // the SVG's square viewBox

  let state = Core.start();
  let explored = false;
  let drawnN = 0;
  const dotLayer = board.layer("dots");

  /** A status line. "done" marks the picture as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The N by N dots, at the applet's own radii and margins. */
  function drawDots() {
    board.clear(dotLayer);
    const l = Core.layout(state.n, VIEW, VIEW);
    for (const d of Core.cells(state.n)) {
      const p = Core.position(l, d.i, d.j);
      board.circle(p, p.r, "dot " + d.side, dotLayer);
    }
    drawnN = state.n;
  }

  function render() {
    if (drawnN !== state.n) drawDots();
    boardEl.classList.toggle("swapped", state.whichUp);
    const c = Core.counts(state.n);
    boardEl.setAttribute(
      "aria-label",
      `A square of ${state.n} by ${state.n} dots: ${c.upper} in the upper staircase and ${c.lower} in the lower`,
    );
    say(Core.describe(state), explored ? "done" : null);
    if (window.Track) window.Track.state({ n: state.n, whichUp: state.whichUp });
  }

  /** The applet's click: the next N, and the colours swap. */
  function advance() {
    state = Core.next(state);
    explored = true;
    render();
  }

  function reset() {
    state = Core.start();
    explored = false;
    render();
  }

  boardBtn.addEventListener("click", advance);
  nextBtn.addEventListener("click", advance);
  resetBtn.addEventListener("click", reset);

  render();
})();

"use strict";

/*
 * The page for NapFromProp: drawing and input only; the mathematics is in
 * nap-from-prop-core.js. One SVG board holds the propeller's centre O and
 * three draggable points P1, P2, P3 (start: on a circle about O). Each point
 * is turned 60 degrees about O to B1, B2, B3. Two check boxes choose what is
 * drawn, as in the applet: the three equilateral "blades" O-Pi-Bi, and/or the
 * two equal triangles P1P2P3 and B1B2B3. Either way the midpoints of Bi and
 * P(i+1) are joined into the blue triangle, which stays equilateral.
 */

(function () {
  const Core = NapFromPropCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const threeBox = document.getElementById("threeBox");
  const twoBox = document.getElementById("twoBox");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });

  let state = Core.start();
  state.three = threeBox.checked;
  state.two = twoBox.checked;

  const fillLayer = board.layer("fills");
  const lineLayer = board.layer("lines");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");
  const origin = { x: 0, y: 0 };

  const fills = [0, 1, 2].map(() => board.polygon([origin, origin, origin], "blade-fill", fillLayer));
  const blades = [0, 1, 2].map(() => board.polygon([origin, origin, origin], "blade-line", lineLayer));
  const bTri = board.polygon([origin, origin, origin], "b-tri", lineLayer);
  const pTri = board.polygon([origin, origin, origin], "p-tri", lineLayer);
  const midTri = board.polygon([origin, origin, origin], "mid-tri", lineLayer);
  const midDots = [0, 1, 2].map(() => board.point(origin, "mid-dot", 3.5, dotLayer));
  const bDots = [0, 1, 2].map(() => board.point(origin, "b-dot", 3.5, dotLayer));
  const centreDot = board.point(Core.CENTRE, "centre-dot", 4, dotLayer);
  const centreLabel = board.label(Core.CENTRE, "O", "glabel", 7, -7, dotLayer);
  const bLabels = [0, 1, 2].map((i) => board.label(origin, "B" + (i + 1), "glabel b-label", 7, -7, dotLayer));
  const pLabels = [0, 1, 2].map((i) => board.label(origin, "P" + (i + 1), "glabel", 11, -11, dotLayer));

  /**
   * Shows the status line. This is a demo: it has no win or loss, so the
   * record counts the page as played once it has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fmt = (v) => v.toFixed(1);

  function render() {
    const m = Core.measurements(state);
    const L = Core.layers(state);
    const P = state.P, B = m.B, M = m.M;

    for (let i = 0; i < 3; i++) {
      fills[i].set([P[i], Core.CENTRE, B[i]]).show(L.fills);
      blades[i].set([P[i], Core.CENTRE, B[i]]).show(L.blades);
      pLabels[i].set(P[i]);
      bLabels[i].set(B[i]).show(L.blades || L.bTriangle);
      bDots[i].set(B[i]).show(L.blades || L.bTriangle);
      midDots[i].set(M[i]).show(L.mids);
    }
    bTri.set(B).show(L.bTriangle);
    pTri.set(P).show(L.pTriangle);
    midTri.set(M).show(L.mids);

    if (!L.mids) {
      say("Tick “Three equilateral triangles” or “Two equal triangles” to see the picture.");
    } else if (m.mid.degenerate) {
      say("The three points are on top of each other, so the blue triangle shrinks to a dot. Drag one apart.");
    } else {
      const s = m.mid.s;
      say(`The blue triangle has sides ${fmt(s[0])}, ${fmt(s[1])} and ${fmt(s[2])}: equilateral, wherever the points are.`);
    }
    if (window.Track) window.Track.state(state);
  }

  function movePoint(i, p) {
    state = Core.withPoint(state, i, inside(p));
    render();
  }

  const handles = [0, 1, 2].map((i) =>
    board.handle("P" + (i + 1), state.P[i], {
      r: 9, step: 3, shift: 12, layer: handleLayer, clamp: inside,
      label: `Point P${i + 1}. Drag, or focus and use the arrow keys to move it.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => movePoint(i, p),
    })
  );

  function newGame() {
    state = Core.start();
    state.three = threeBox.checked;
    state.two = twoBox.checked;
    handles.forEach((h, i) => h.set(state.P[i]));
    render();
    handles[0].node.focus();
  }

  function options() {
    state = Core.withOption(Core.withOption(state, "three", threeBox.checked), "two", twoBox.checked);
    render();
  }

  newBtn.addEventListener("click", newGame);
  threeBox.addEventListener("change", options);
  twoBox.addEventListener("change", options);
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey && !e.altKey && e.target === document.body) newGame();
  });

  board.onTheme(render);
  render();
})();

"use strict";

/*
 * The page for Two Triples of Similar Triangles: drawing and input only; the
 * geometry is in sim-tri-core.js. A 600 by 420 SVG holds the nine points. The
 * three row triangles A_B_C_ are blue and the three column triangles X1X2X3
 * are red; the highlighted family is drawn thick, as in the applet, and is the
 * one whose shape a drag changes. Every shape is made once and then moved with
 * .set(), so a handle keeps keyboard focus across a redraw.
 */

(function () {
  const Core = SimTriCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const shapesEl = {
    abc: document.getElementById("blueAngles"),
    "123": document.getElementById("redAngles"),
  };
  const radios = Array.from(document.querySelectorAll('input[name="mode"]'));
  const resetBtn = document.getElementById("resetBtn");

  const scroller = document.getElementById("scroller");
  let state = Core.start();
  const EDGE = 14;
  const SUB = ["₁", "₂", "₃"];

  const blueLayer = board.layer("rows");
  const redLayer = board.layer("columns");
  const nameLayer = board.layer("names");
  const handleLayer = board.layer("handles");

  const zero = [state.points[0][0], state.points[0][0], state.points[0][0]];
  const rowShapes = [0, 1, 2].map(() => board.polygon(zero, "row-tri", blueLayer));
  const colShapes = [0, 1, 2].map(() => board.polygon(zero, "col-tri", redLayer));

  const names = [0, 1, 2].map((i) => [0, 1, 2].map((j) => board.label(
    state.points[i][j], "ABC"[j] + SUB[i], "pt-label", 0, 0, nameLayer)));
  const dots = [0, 1, 2].map((i) => [0, 1, 2].map((j) =>
    board.point(state.points[i][j], "pt-dot", 6, nameLayer)));

  const clamp = (p) => ({
    x: Geom.clamp(p.x, EDGE, state.width - EDGE),
    y: Geom.clamp(p.y, EDGE, state.height - EDGE),
  });

  // Made in the applet's order, so a later point lies on top of an earlier one.
  const handles = [0, 1, 2].map((i) => [0, 1, 2].map((j) => {
    const name = Core.pointName(i, j);
    return board.handle(name, state.points[i][j], {
      r: 18, step: 4, shift: 20, layer: handleLayer, cls: "geom-handle", clamp,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys`,
      describe: (p) => `Now ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
      onMove: (p) => {
        state = Core.withPoint(state, i, j, p);
        render();
      },
    });
  }));

  // A swipe that starts on a dot drags it; anywhere else it scrolls.
  for (const handle of handles.flat()) {
    handle.node.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  }

  /** On a narrow screen the board is wider than its frame: show the middle. */
  function centre() {
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /**
   * Names the nine points. Each name goes just outside its point, away from
   * the middle of its blue triangle; if another point or name is in the way,
   * it is turned round the point until it has room.
   */
  function placeNames() {
    const taken = state.points.flat();
    state.points.forEach((row, i) => row.forEach((p, j) => {
      const cx = (row[0].x + row[1].x + row[2].x) / 3;
      const cy = (row[0].y + row[1].y + row[2].y) / 3;
      const out = Math.hypot(p.x - cx, p.y - cy) < 1 ? -Math.PI / 2 : Math.atan2(p.y - cy, p.x - cx);
      let best = null;
      for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const t = out + (turn * Math.PI) / 4;
        const q = {
          x: Geom.clamp(p.x + 29 * Math.cos(t), 16, state.width - 16),
          y: Geom.clamp(p.y + 29 * Math.sin(t), 14, state.height - 14),
        };
        const room = Math.min(...taken.map((o) => Geom.distance(o, q)));
        if (!best || room > best.room + 0.5) best = { q, room };
        if (room >= 27) break;
      }
      taken.push(best.q);
      names[i][j].set(best.q, undefined, 0, 0);
    }));
  }

  function angleText(family, corners) {
    if (family.shape === "dot") return "all shrunk to dots";
    if (family.paired) return "two corners sit together";
    const a = family.angles.map((v, k) => `${corners[k]} ${v.toFixed(1)}°`);
    return a.join(", ");
  }

  function render() {
    const P = state.points;
    const columns = Core.columns(state);
    const abc = state.mode === "abc";

    for (let i = 0; i < 3; i++) {
      rowShapes[i].set(P[i]);
      rowShapes[i].node.classList.toggle("lit", abc);
      colShapes[i].set(columns[i]);
      colShapes[i].node.classList.toggle("lit", !abc);
      for (let j = 0; j < 3; j++) {
        dots[i][j].set(P[i][j]);
        handles[i][j].set(P[i][j]);
      }
    }
    placeNames();
    for (const r of radios) r.checked = r.value === state.mode;

    const a = Core.analyse(state);
    shapesEl.abc.textContent = angleText(a.rows, ["at A", "at B", "at C"]);
    shapesEl["123"].textContent = angleText(a.columns, ["at 1", "at 2", "at 3"]);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const r of radios) {
    r.addEventListener("change", () => {
      if (!r.checked) return;
      state = Core.withMode(state, r.value);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
    centre();
  });

  board.onTheme(render);
  render();
  centre();
})();

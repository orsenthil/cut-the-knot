"use strict";

/*
 * The page for Two Trapezoids: drawing and input only. The geometry is in
 * two-trapezoids-core.js. The board holds the hexagon O1..O6, the three
 * circles through alternate triples of points, and the six inner segments
 * that complete the three trapezoids (faint until the circles coincide,
 * then full strength). Dragging any point keeps the red and blue
 * trapezoids isosceles; the green one joins them exactly when the three
 * circles coincide. This is an illustration, so there is no win or loss.
 */

(function () {
  const Core = TwoTrapezoidsCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start({});

  /**
   * Shows the line below the picture. `kind` is "win", "lose", "done" or
   * nothing; those three classes are also how the player's record learns
   * that a play has ended (assets/progress.js). This illustration never
   * ends, so no kind is ever passed.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: circles, centre dots, hexagon, trapezoid legs,
     names, handles. */
  const circlesLayer = board.layer("circles");
  const centresLayer = board.layer("centres");
  const shapes = board.layer("shapes");
  const labels = board.layer("labels");
  const tops = board.layer("tops");

  const circles = [], centreDots = [], hexSides = [], legs = [], legNodes = [], names = [];
  for (let i = 0; i < 3; i++) {
    circles.push(board.circle(state.points[0], 1, "bounding-circle circle-" + (i + 1), circlesLayer));
    centreDots.push(board.point(state.points[0], "centre-dot centre-" + (i + 1), 3.2, centresLayer));
  }
  for (let i = 0; i < 6; i++) {
    hexSides.push(board.segment(state.points[0], state.points[1], "hex-side", shapes));
    names.push(board.label(state.points[0], "O" + (i + 1), "pt-label", 8, -9, labels));
  }
  // The six inner segments, two per trapezoid, in quad order.
  const LEG_PAIRS = [[1, 3], [4, 0], [2, 4], [5, 1], [3, 5], [0, 2]];
  for (let i = 0; i < 6; i++) {
    const leg = board.segment(state.points[0], state.points[1],
      "quad-leg leg-" + (Math.floor(i / 2) + 1), shapes);
    legs.push(leg);
    legNodes.push(leg.node);
  }

  /* Keep the dragged point on the board. Points that follow it are placed
     by the core and may leave the board; they stay reachable by keyboard. */
  const clampToBoard = (q) => ({
    x: Math.max(8, Math.min(Core.WIDTH - 8, q.x)),
    y: Math.max(8, Math.min(Core.HEIGHT - 8, q.y)),
  });

  const handles = [];
  for (let i = 0; i < 6; i++) {
    const name = Core.NAMES[i];
    handles.push(board.handle(name, state.points[i], {
      r: 10, step: 3, shift: 5, cls: "geom-handle handle-" + (i + 1),
      layer: tops, clamp: clampToBoard,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
      onMove: (p, which) => { state = Core.movePoint(state, which, p); render(); },
    }));
  }

  function render() {
    const g = Core.compute(state);
    const P = state.points;

    for (let i = 0; i < 3; i++) {
      const c = g.circles[i];
      const ok = Number.isFinite(c.center.x) && Number.isFinite(c.center.y) && Number.isFinite(c.radius);
      circles[i].show(ok);
      centreDots[i].show(ok);
      if (ok) {
        circles[i].set(c.center, c.radius);
        centreDots[i].set(c.center, 3.2);
      }
    }

    for (let i = 0; i < 6; i++) {
      const a = P[i], b = P[(i + 1) % 6];
      hexSides[i].set(a, b);
      const dx = a.x < Core.CENTER.x ? -20 : 9;
      const dy = a.y < Core.CENTER.y ? -7 : 15;
      names[i].set(a, "O" + (i + 1), dx, dy);
      names[i].show(state.showNames);
      handles[i].set(a);
    }

    for (let i = 0; i < 6; i++) {
      legs[i].set(P[LEG_PAIRS[i][0]], P[LEG_PAIRS[i][1]]);
      const quad = Math.floor(i / 2) + 1;
      legNodes[i].setAttribute("class",
        "quad-leg leg-" + quad + (g.coincident ? " leg-on" : ""));
    }

    namesBox.checked = state.showNames;
    say(Core.describe(state));

    // The six points in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  resetBtn.addEventListener("click", () => { state = Core.reset(state); render(); });
  namesBox.addEventListener("change", () => { state = Core.toggle(state, "showNames"); render(); });

  board.onTheme(render);
  render();
})();

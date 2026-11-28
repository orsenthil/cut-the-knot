"use strict";

/*
 * The page for Pappus Dual: drawing and input only; the geometry is in
 * pappus-dual-core.js. Nine focusable handles sit on a 3 by 3 grid. Dragging
 * one moves its whole upright and sideways line, and the six joins and their
 * two meeting points are redrawn from the new grid. Points/Lines only switch
 * which names are shown; there is no win or loss, and the picture counts as
 * explored after the first change.
 */

(function () {
  const Core = PappusDualCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    grid: board.layer("grid"),
    joins: board.layer("joins"),
    meets: board.layer("meets"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const upright = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "grid-line", layers.grid));
  const sideways = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "grid-line", layers.grid));
  const joins = Core.JOINS.map((j) => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "join-line " + j.group, layers.joins));
  const meetDots = ["red", "blue"].map((g) => board.point({ x: 0, y: 0 }, "meet-dot " + g, 6, layers.meets));

  const pointOffsets = { A: [-15, -9], B: [-15, -9], C: [-15, -9],
    D: [7, -9], E: [7, -9], F: [7, -9],
    G: [7, -9], H: [7, -9], I: [7, -9] };
  const pointLabels = {};
  for (const name of Core.NAMES) {
    const [dx, dy] = pointOffsets[name];
    pointLabels[name] = board.label({ x: 0, y: 0 }, name, "point-name", dx, dy, layers.labels);
  }

  const joinLabels = Core.JOINS.map((j) =>
    board.label({ x: 0, y: 0 }, j.name, "join-name " + j.group, 4, -5, layers.labels));

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, { x: 0, y: 0 }, {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle grid-handle",
      layer: layers.handles,
      label: "Crossing " + name + ". Drag it, or focus it and use the arrow keys to move its upright and sideways lines.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  /** A name sits part-way along its line, alternating ends to spread labels. */
  function labelSpot(p, q, t) {
    if (!visible(p) || !visible(q)) return null;
    const spot = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    return spot.x > 16 && spot.x < Core.WIDTH - 16 &&
      spot.y > 16 && spot.y < Core.HEIGHT - 16 ? spot : null;
  }

  function draw() {
    const g = Core.compute(state);
    for (let col = 0; col < 3; col++) {
      const line = g.gridLines.upright[col];
      upright[col].set(line.a, line.b);
    }
    for (let row = 0; row < 3; row++) {
      const line = g.gridLines.sideways[row];
      sideways[row].set(line.a, line.b);
    }
    g.joins.forEach((line, i) => {
      joins[i].set(line.a, line.b);
      const spot = labelSpot(line.a, line.b, i % 2 ? 0.72 : 0.28);
      joinLabels[i].set(spot || line.a).show(state.mode === "lines" && !!spot);
    });
    ["red", "blue"].forEach((group, i) => {
      const m = g.meets[group];
      meetDots[i].set(m ? m.point : { x: 0, y: 0 }).show(!!m && visible(m.point));
    });
    for (const p of g.points) {
      handles[p.name].set(p);
      pointLabels[p.name].set(p).show(state.mode === "points");
    }
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g.meets.red || !g.meets.blue) {
      return "Two grid lines now lie on top of each other, so a meeting point has gone off the board. Drag a point to separate them.";
    }
    const r = g.meets.red.point, b = g.meets.blue.point;
    return `The red joins still meet at (${Math.round(r.x)}, ${Math.round(r.y)}) and the blue joins at (${Math.round(b.x)}, ${Math.round(b.y)}). After ${state.moves} change${state.moves === 1 ? "" : "s"} both are still single points.`;
  }

  function updateButtons() {
    document.getElementById("pointsBtn").setAttribute("aria-pressed", String(state.mode === "points"));
    document.getElementById("linesBtn").setAttribute("aria-pressed", String(state.mode === "lines"));
  }

  /** Redraw, speak what is on screen, save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point could not be moved; try a spot inside the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("pointsBtn").addEventListener("click", () =>
    apply({ type: "mode", mode: "points" }));
  document.getElementById("linesBtn").addEventListener("click", () =>
    apply({ type: "mode", mode: "lines" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh three-by-three grid; the name view you chose stays."));

  // Classes use the site's colour tokens, so a theme flip needs no new
  // colours; redrawing keeps the saved position and the focus in sync.
  board.onTheme(() => draw());
  render();
})();

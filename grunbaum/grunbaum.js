"use strict";

/*
 * The page for Grunbaum: drawing and input only; the geometry is in
 * grunbaum-core.js. A 400 by 420 SVG board holds an equilateral triangle,
 * the closed six-corner path, and one draggable dot on the side from the top
 * corner A to the lower-right corner B. Moving the dot slides the other five
 * corners along the sides, with a pointer or the arrow keys. The picture has
 * nothing to win or lose; it counts as done once the dot has been moved.
 */

(function () {
  const Core = GrunbaumCore;
  const statusEl = document.getElementById("status");
  const halfBtn = document.getElementById("halfBtn");
  const resetBtn = document.getElementById("resetBtn");

  // The applet's default canvas is 400 by 250, which cuts the top corner off;
  // this board is tall enough to show the whole triangle.
  const WIDTH = 400;
  const HEIGHT = 420;

  const board = Geom.board(document.getElementById("board"));
  const shapes = board.layer("shapes");
  const trace = board.layer("trace");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  let state = Core.start({ width: WIDTH, height: HEIGHT });

  const corners = Core.vertices(WIDTH, HEIGHT);

  /**
   * Shows a line under the board. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The triangle, its corner names, the closed path and its six small dots. */
  const triangle = board.polygon(corners, "triangle", shapes);
  const labelA = board.label(corners[0], "A", "corner-label", 0, 22, labels);
  const labelB = board.label(corners[1], "B", "corner-label", 14, 10, labels);
  const labelC = board.label(corners[2], "C", "corner-label", -14, 10, labels);
  const pathEl = board.el("polyline", null, "trace", trace);
  const cornerDots = [0, 1, 2, 3, 4, 5].map(() => board.point({ x: 0, y: 0 }, "corner-dot", 4, trace));

  /* The dot. It stays on the side A-B and inside the canvas, as the applet's
     PointIsEligible and UpdateMidPoint keep it, and every move is projected
     back onto the side. */
  const clampToSide = (q) => {
    if (!Core.eligible(state, q)) return Core.measure(state).point;
    const t = Core.parameterFor(corners, q);
    return { x: corners[0].x * t + corners[1].x * (1 - t), y: corners[0].y * t + corners[1].y * (1 - t) };
  };
  const dot = board.handle("dot", Core.measure(state).point, {
    r: 9,
    step: 4,
    shift: 16,
    label: "The moving dot on the side from corner A to corner B",
    describe: () => `It is ${Math.round(state.t * 100)} percent of the way from B to A.`,
    clamp: clampToSide,
    layer: handles,
    onMove: (p) => {
      state = Core.dragTo(state, p);
      render();
    },
  });

  function render() {
    const m = Core.measure(state);

    pathEl.setAttribute("points", m.path.map((p) => p.x + "," + p.y).join(" "));
    for (let i = 0; i < 6; i++) cornerDots[i].set(m.path[i]);
    dot.set(m.point);

    let text;
    if (m.distinctCorners === 3 && Math.abs(state.t - 0.5) < 1e-9) {
      text = "Halfway: the six corners have met in pairs at the side midpoints, so the path is the midpoint triangle walked twice. " +
        "Its perimeter is still " + m.perimeter.toFixed(1) + " board units.";
    } else if (m.distinctCorners === 3) {
      text = "The dot is at a corner, so all six corners have piled onto the triangle's three corners. " +
        "Slide away to pull them apart; the perimeter is always " + (3 * m.side).toFixed(1) + " board units.";
    } else {
      text = "t = " + state.t.toFixed(2) + ": six corners on the sides, and the closed path's perimeter is " +
        m.perimeter.toFixed(1) + " board units, always exactly the triangle's.";
    }
    say(text, Core.result(state));

    if (window.Track) window.Track.state(Core.position(state));
  }

  halfBtn.addEventListener("click", () => {
    state = Core.setT(state, 0.5);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start({ width: WIDTH, height: HEIGHT });
    render();
  });

  render();
})();

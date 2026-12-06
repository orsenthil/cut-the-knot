"use strict";

/*
 * The page for Square in a Circle in a Square: drawing and input only. The
 * geometry is in square-circle-square-core.js. One SVG board shows the applet's
 * 500 by 500 canvas (cropped to the big square): the square, its circle, the
 * turning square and, at 45 degrees, the two midpoint lines. One corner of the
 * turning square is a Geom handle; a slider and buttons set the same angle.
 */

(function () {
  const Core = SquareCircleSquareCore;
  const boardEl = document.getElementById("board");
  const board = Geom.board(boardEl);
  const statusEl = document.getElementById("status");
  const range = document.getElementById("angleRange");
  const angleOut = document.getElementById("angleOut");

  let state = Core.start({});

  /** The shared status line. "done" is how a demo's finished play is recorded. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Elements are made once and updated in place, so the handle keeps focus.
  const start = Core.geometry(state.angle);
  const circle = board.circle(start.centre, start.radius, "circle", board.layer("shapes"));
  const midlines = [
    board.segment(start.M[0], start.M[2], "midline", board.layer("shapes")),
    board.segment(start.M[1], start.M[3], "midline", board.layer("shapes")),
  ];
  board.polygon(start.A, "big-square", board.layer("shapes"));
  const small = board.polygon(start.B, "small-square", board.layer("shapes"));

  const handle = board.handle("B", start.B[0], {
    r: 15,
    role: "slider",
    layer: board.layer("handles"),
    label: "A corner of the small square. Drag it round the circle, or use the right and up arrow keys " +
      "to turn the square on and the left and down arrow keys to turn it back.",
    clamp: (q) => Core.geometry(Core.angleFromPoint(q, start.centre)).B[0],
    onMove: (p) => setAngle(Core.angleFromPoint(p, start.centre)),
  });
  handle.node.setAttribute("aria-valuemin", String(Core.MIN_ANGLE));
  handle.node.setAttribute("aria-valuemax", String(Core.MAX_ANGLE));

  // One key press is one degree (Shift: five), like the applet's scroll bar,
  // so these keys are taken before Geom moves the handle in a straight line.
  const KEYS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  boardEl.addEventListener("keydown", (e) => {
    if (e.target !== handle.node) return;
    let next;
    if (KEYS[e.key]) next = state.angle + KEYS[e.key] * (e.shiftKey ? 5 : 1);
    else if (e.key === "Home") next = Core.MIN_ANGLE;
    else if (e.key === "End") next = Core.MAX_ANGLE;
    else return;
    e.preventDefault();
    e.stopPropagation();
    setAngle(next);
  }, true);

  function setAngle(angle) {
    const next = Core.move(state, { angle });
    if (next) state = next;
    render();
  }

  function render() {
    const g = Core.geometry(state.angle);
    small.set(g.B);
    handle.set(g.B[0]);
    handle.node.setAttribute("aria-valuenow", String(state.angle));
    handle.node.setAttribute("aria-valuetext", state.angle + " degrees");
    circle.node.style.opacity = String(g.circleOpacity);
    midlines.forEach((line) => line.show(g.midlines));
    range.value = String(state.angle);
    angleOut.textContent = state.angle + "°";
    say(Core.describe(state), Core.result(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ angle: state.angle, atMidpoints: g.midlines });
  }

  range.addEventListener("input", () => setAngle(Number(range.value)));
  document.getElementById("minusBtn").addEventListener("click", () => setAngle(state.angle - 1));
  document.getElementById("plusBtn").addEventListener("click", () => setAngle(state.angle + 1));
  document.getElementById("fullBtn").addEventListener("click", () => setAngle(Core.MAX_ANGLE));
  document.getElementById("newBtn").addEventListener("click", () => { state = Core.start({}); render(); });

  board.onTheme(render);
  render();
})();

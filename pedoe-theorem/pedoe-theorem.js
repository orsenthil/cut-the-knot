"use strict";

/*
 * The page for Pedoe Theorem: drawing and input only; the construction is in
 * pedoe-theorem-core.js. Four corner handles keep ABCD a parallelogram and a
 * fifth handle M rides on the angle bisector at A. The two circles, the
 * tangency feet and the diagonal crossings are redrawn from that position.
 * The four checkboxes mirror the applet's "names", "circle", "line" and
 * "second bisector" switches. There is no win or loss: the picture counts as
 * explored after the first change, and the "circle" switch is disabled while
 * the first circle misses the diagonal, just as in the applet.
 */

(function () {
  const Core = PedoeTheoremCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    crosses: board.layer("crosses"),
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

  const edges = [0, 1, 2, 3, 4].map(() => board.segment(state.Am, state.Bm, "edge", layers.guides));
  edges[4].node.setAttribute("class", "diagonal");
  const bisector = board.line(state.Am, state.Bm, "bisector", layers.guides);
  const bisectorC = board.line(state.Cm, state.Dm, "bisector second", layers.guides);
  const gh = board.line(state.Am, state.Bm, "gh-line", layers.guides);
  const circleA = board.circle(state.Am, 10, "sa-circle", layers.circles);
  const circleC = board.circle(state.Cm, 10, "sc-circle", layers.circles);

  const dotNames = ["G", "H", "E", "F", "U", "V"];
  const dots = {};
  for (const name of dotNames) {
    dots[name] = board.point(state.Am, name === "E" || name === "F" ? "cross-dot" : "touch-dot",
      name === "E" || name === "F" ? 5 : 4, layers.crosses);
  }

  const labelOffsets = {
    A: [-13, -9], B: [6, -9], C: [6, 16], D: [-13, 16], M: [-15, -10],
    G: [-15, -6], H: [5, -6], E: [-15, -6], F: [5, 12], U: [-15, 16], V: [6, 16],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.Am, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "M" ? "centre-handle" : "corner-handle"),
      layer: layers.handles,
      label: name === "M"
        ? "Point M. Drag it along the dashed bisector, or focus it and use the arrow keys."
        : "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -8 && p.x <= Core.WIDTH + 8 &&
      p.y >= -8 && p.y <= Core.HEIGHT + 8;
  }

  /** Circle O can run far off the board in a nearly parallel picture. */
  function drawableCircle(circle) {
    return circle && Core.finite(circle) && Number.isFinite(circle.r) &&
      circle.r < 3 * Core.WIDTH && circle.x > -2 * Core.WIDTH &&
      circle.x < 3 * Core.WIDTH && circle.y > -2 * Core.HEIGHT &&
      circle.y < 3 * Core.HEIGHT;
  }

  function putLabel(name, point, show) {
    labels[name].set(point).show(show && visible(point));
  }

  function draw() {
    const g = Core.compute(state);
    const named = state.names;

    g.edges.forEach(([p, q], i) => edges[i].set(p, q));
    bisector.set(g.A, g.bisectorFoot).show(Core.finite(g.bisectorFoot));
    bisectorC.set(g.C, g.bisectorC).show(state.secondBisector && !!g.bisectorC);
    gh.set(g.G, g.H).show(state.line);

    circleA.set(g.circleM, g.circleM.r).show(true);
    circleC.set(g.circleO || g.A, g.circleO ? g.circleO.r : 1)
      .show(state.circle && !g.noDraw && drawableCircle(g.circleO));

    for (const name of dotNames) {
      let point = g[name];
      let show = false;
      if (name === "G" || name === "H") show = true;
      if (name === "E" || name === "F") show = !g.noDraw && visible(point);
      if (name === "U" || name === "V") show = state.circle && !g.noDraw && visible(point);
      dots[name].set(point || g.A).show(show);
    }

    for (const name of ["A", "B", "C", "D"]) putLabel(name, g[name], named);
    putLabel("M", g.M, named);
    putLabel("G", g.G, named);
    putLabel("H", g.H, named);
    for (const name of ["E", "F"]) putLabel(name, g[name] || g.A, named && !g.noDraw);
    for (const name of ["U", "V"]) putLabel(name, g[name] || g.A, named && state.circle && !g.noDraw);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    document.getElementById("showCircle").disabled = g.noDraw;
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.noDraw) {
      return "The first circle does not reach the diagonal yet. Drag M up the dashed line until E and F appear, then Show circle switches on.";
    }
    if (!drawableCircle(g.circleO)) {
      return "The second circle has run off the board. Move a corner to bring it back.";
    }
    return "E and F lie on both circles. The new circle touches BC at V and CD at U, and U, G, H, V lie on one straight line.";
  }

  function updateButtons() {
    for (const key of Core.OPTIONS) {
      document.getElementById("show" + key[0].toUpperCase() + key.slice(1))
        .setAttribute("aria-pressed", String(state[key]));
    }
  }

  /** Redraw, say what is on screen and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  for (const key of Core.OPTIONS) {
    const id = "show" + key[0].toUpperCase() + key.slice(1);
    const el = document.getElementById(id);
    el.addEventListener("change", () => {
      if (el.checked !== state[key]) apply({ type: "option", key });
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the first picture; your checkboxes stay as they are."));

  // Classes read the site's tokens, so a theme flip only needs a redraw.
  board.onTheme(() => draw());
  render();
})();

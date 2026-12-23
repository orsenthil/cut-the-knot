"use strict";

/*
 * The page for Radical Tangent: drawing and input only; the construction is
 * in radical-tangent-core.js. Five focusable dots P, Q, R, S and T sit on an
 * SVG board; P to S ride on the base circle, while T is free unless the hint
 * box is checked. A sixth handle moves the base circle and carries the whole
 * picture with it. The "names" and "hint" buttons are the applet's two
 * checkboxes. There is no win or loss: the picture counts as explored after
 * the first change.
 */

(function () {
  const Core = RadicalTangentCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const baseCircle = board.circle(state.center, Core.BASE_RADIUS, "base-circle", layers.circles);
  const pqCircle = board.circle(state.center, 1, "new-circle", layers.circles);
  const rsCircle = board.circle(state.center, 1, "new-circle", layers.circles);
  const hintCircle = board.circle(state.center, 1, "hint-circle", layers.circles);
  const pqLine = board.line(state.P, state.Q, "guide-line", layers.guides);
  const rsLine = board.line(state.R, state.S, "guide-line", layers.guides);
  const tjLine = board.line(state.T, state.center, "tangent-line", layers.guides);
  const jDot = board.point(state.center, "junction-dot", 6, layers.dots);
  const touchHalo = board.point(state.T, "touch-halo", 14, layers.dots);

  const labelOffsets = {
    P: [-15, -10], Q: [6, -10], R: [6, -10], S: [-15, 20],
    T: [-16, -12], J: [8, -8],
  };
  const labels = {};
  for (const name of ["P", "Q", "R", "S", "T", "J"]) {
    labels[name] = board.label(state.center, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const clampBoard = (q, pad) => ({
    x: Math.min(Core.WIDTH - pad, Math.max(pad, q.x)),
    y: Math.min(Core.HEIGHT - pad, Math.max(pad, q.y)),
  });

  const handles = {};
  for (const name of [...Core.HANDLES, "O"]) {
    const isCircle = name === "O";
    handles[name] = board.handle(name, isCircle ? state.center : state[name], {
      r: isCircle ? 9 : 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (isCircle ? "circle-handle" : name === "T" ? "t-handle" : "corner-handle"),
      layer: layers.handles,
      label: isCircle
        ? "Base circle centre. Drag it, or focus it and use the arrow keys, to move the whole picture."
        : "Point " + name + ". Drag it, or focus it and use the arrow keys, to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => {
        if (isCircle) return clampBoard(q, 20);
        if (name === "T") return clampBoard(q, 4);
        // P to S stay on the circle, exactly as the applet's gliders do.
        return Core.projectOnCircle(q, state.center, Core.BASE_RADIUS) || state[name];
      },
      onMove: (p, which) => apply(isCircle
        ? { type: "circle", center: p }
        : { type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= Core.WIDTH + 20 &&
      p.y >= -20 && p.y <= Core.HEIGHT + 20;
  }

  function drawCircle(shape, circle) {
    if (!circle || !Core.finite(circle.center) || !Number.isFinite(circle.radius) ||
      circle.radius > 4000) {
      shape.show(false);
      return;
    }
    shape.set(circle.center, circle.radius).show(true);
  }

  /** Repaint every object from the position, leaving the handle nodes in place. */
  function draw() {
    const g = Core.geometry(state);
    baseCircle.set(state.center, Core.BASE_RADIUS);
    drawCircle(pqCircle, g.pq);
    drawCircle(rsCircle, g.rs);
    drawCircle(hintCircle, state.showHint ? g.locus : null);

    pqLine.set(state.P, state.Q);
    rsLine.set(state.R, state.S);
    tjLine.set(state.T, g.j || state.center).show(state.showHint && !!g.j);
    jDot.set(g.j || state.center).show(g.jOK && visible(g.j));
    touchHalo.set(state.T).show(g.touch);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    handles.O.set(state.center);

    const pointAt = (name) => name === "T" ? state.T
      : name === "J" ? g.j : state[name];
    for (const name of ["P", "Q", "R", "S", "T", "J"]) {
      const show = state.showNames && (name === "J" ? g.jOK && visible(g.j) : true);
      labels[name].set(pointAt(name) || state.center, name === "T" && g.touch ? "I" : name).show(show);
    }

    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
    document.getElementById("hintBtn").setAttribute("aria-pressed", String(state.showHint));
  }

  function statusText() {
    const g = Core.geometry(state);
    if (!g.jOK) return "PQ and RS are parallel, so they have no crossing J. Move P, Q, R or S to bring J back.";
    if (g.touch) {
      const how = g.kind === "external" ? "side by side" : "one inside the other";
      const tail = state.showHint
        ? " The dashed circle shows every other place T can go."
        : " Tick Hint to see the whole circle of touching points.";
      return "T is now I: the two circles touch " + how + ", and their common tangent goes through J." + tail;
    }
    return state.showHint
      ? "T is not on the dashed circle yet. Drag T until it lands on the circle around J."
      : "T is not a touching point yet. Tick Hint to see the circle where T must go, then drag T onto it.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move cannot be made; drag the point back onto its circle.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", key: "names" }));
  document.getElementById("hintBtn").addEventListener("click", () =>
    apply({ type: "toggle", key: "hint" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture; your button choices stay."));

  // Class-styled SVG needs no colour recomputation, but redrawing keeps the
  // saved position and focus in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();

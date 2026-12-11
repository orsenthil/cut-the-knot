"use strict";

/*
 * The page for From 500_2: drawing and input only. The construction is in
 * from-500-2-core.js. An SVG board holds the circle through the three points,
 * the tangent at each, the two secants XA and XB, the line YZ, the meeting
 * point P and the points U, V, W where pairs of tangents meet. A, B and X are
 * draggable Geom handles; the checkbox is the applet's "Show names" switch.
 */

(function () {
  const Core = From5002Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    base: board.layer("base"),
    secants: board.layer("secants"),
    tangents: board.layer("tangents"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let geom = Core.compute(state);

  /** The status line. "done" is how a demo tells the player's record that it
   *  has been explored; there is no win or loss in this picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Shapes are made once and only updated, so a handle keeps focus. */
  const circle = board.circle({ x: Core.WIDTH / 2, y: Core.HEIGHT / 2 }, 1, "circle", layers.base);
  const ab = board.line(state.A, state.B, "line-ab", layers.base);
  const xa = board.line(state.X, state.A, "secant", layers.secants);
  const xb = board.line(state.X, state.B, "secant", layers.secants);
  const ta = board.line(state.A, state.A, "tangent", layers.tangents);
  const tb = board.line(state.B, state.B, "tangent", layers.tangents);
  const tx = board.line(state.X, state.X, "tangent-x", layers.tangents);
  const yz = board.line(state.A, state.B, "meeting-line", layers.tangents);

  const dots = {};
  for (const name of ["U", "V", "W", "Y", "Z"]) {
    dots[name] = board.point(state.A, "aux-dot", 4, layers.dots);
  }
  dots.P = board.point(state.A, "meet-dot", 5, layers.dots);

  const labelOffsets = {
    A: [-14, 17], B: [7, 17], X: [8, -8],
    Y: [-15, -8], Z: [8, -8], U: [-16, -8], V: [8, -8], W: [8, -8], P: [8, -10],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state.A, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      layer: layers.handles,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys to move it`,
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampToBoard(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }, which + " moved."),
    });
  }

  const show = (shape, on) => { shape.show(on); return shape; };

  function draw(g) {
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    const ok = g.valid;
    show(circle, ok);
    if (ok) circle.set(g.O, g.r);
    show(ab, ok);
    if (ok) ab.set(g.A, g.B);
    show(xa, ok);
    show(xb, ok);
    if (ok) {
      xa.set(g.X, g.A);
      xb.set(g.X, g.B);
    }
    show(ta, ok);
    show(tb, ok);
    show(tx, ok);
    if (ok) {
      ta.set(g.TA.p, g.TA.q);
      tb.set(g.TB.p, g.TB.q);
      tx.set(g.TX.p, g.TX.q);
    }
    show(yz, ok && Core.finite(g.Y) && Core.finite(g.Z));
    if (ok && Core.finite(g.Y) && Core.finite(g.Z)) yz.set(g.Y, g.Z);

    const at = { U: g.U, V: g.V, W: g.W, Y: g.Y, Z: g.Z, P: g.P };
    for (const name of Object.keys(dots)) {
      const here = at[name];
      const on = Core.finite(here);
      show(dots[name], on);
      if (on) dots[name].set(here);
    }

    /* The three handles are always named; the crossing points follow the
       applet's "Show names" checkbox. */
    for (const name of Object.keys(labels)) {
      const here = name === "A" || name === "B" || name === "X" ? g[name] : at[name];
      const always = name === "A" || name === "B" || name === "X";
      const use = Core.finite(here) && (always || state.showNames);
      if (Core.finite(here)) labels[name].set(here);
      labels[name].show(use);
    }
  }

  /** Redraw, speak the status and save the position for the player's record. */
  function render(note) {
    geom = Core.compute(state);
    draw(geom);
    say((note ? note + " " : "") + Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(Core.position(state));
  }

  /** Apply one core move; an illegal one leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move is not allowed.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const namesBox = document.getElementById("namesBox");
  namesBox.checked = state.showNames;
  namesBox.addEventListener("change", () => apply(
    { type: "option", key: "showNames", value: namesBox.checked },
    namesBox.checked ? "Showing every name." : "Hiding the crossing points' names."));
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening picture.");
  });

  // Colours come from the site's theme, but redraw so the picture and the
  // status stay in step with a theme flip.
  board.onTheme(() => draw(Core.compute(state)));

  render();
})();

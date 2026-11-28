"use strict";

/*
 * The page for Collinearity with the Orthocenter: drawing and input only;
 * the construction lives in phq-collinearity-core.js. Five focusable handles
 * A, B, C, M and N drive everything else. The circles on BN and CM, the feet
 * of two altitudes, the orthocenter H and the line P-Q are rebuilt from the
 * state on every change. The four checkboxes follow the applet's Show
 * checkboxes; there is no win or loss, so an exploration is marked "done".
 */

(function () {
  const Core = PhqCollinearityCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    sides: board.layer("sides"),
    altitudes: board.layer("altitudes"),
    axis: board.layer("axis"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker, in one place for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const diameterCircle1 = board.circle(state.B, 1, "diameter-circle", layers.circles);
  const diameterCircle2 = board.circle(state.C, 1, "diameter-circle", layers.circles);
  const feetCircle = board.circle(state.B, 1, "feet-circle", layers.circles);
  const sides = ["BC", "AB", "AC", "BN", "CM"].map(() => board.segment(state.A, state.B, "side", layers.sides));
  const altitudes = ["BHb", "CHc", "HcAB", "HbAC"].map(() => board.line(state.A, state.B, "altitude", layers.altitudes));
  const axis = board.line(state.A, state.B, "pq-line", layers.axis);
  const crossDots = [board.point(state.A, "cross-dot", 8, layers.dots), board.point(state.A, "cross-dot", 8, layers.dots)];
  const footDots = [board.point(state.A, "foot-dot", 6, layers.dots), board.point(state.A, "foot-dot", 6, layers.dots)];
  const centerDot = board.point(state.A, "center-dot", 9, layers.dots);

  const offsets = {
    A: [-18, -18], B: [-20, 30], C: [12, 30], M: [-24, 8], N: [12, -14],
    P: [12, -8], Q: [12, 24], H: [12, -10], Hb: [12, -10], Hc: [12, -10],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 20,
      step: 5,
      shift: 5,
      cls: "geom-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "board position " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= Core.WIDTH + 20 && p.y >= -20 && p.y <= Core.HEIGHT + 20;
  }

  function label(name, point, on) {
    const show = on && visible(point);
    labels[name].set(show ? point : state.A).show(show);
  }

  function draw() {
    const g = Core.compute(state);
    const o = state.opts;
    const showAltitudes = o.statement || o.hint;
    const showFeet = o.statement || o.hint;

    diameterCircle1.set(g.circleBN.c, g.circleBN.r).show(Core.finite(g.circleBN.c));
    diameterCircle2.set(g.circleCM.c, g.circleCM.r).show(Core.finite(g.circleCM.c));
    feetCircle.set(g.circle.c, g.circle.r).show(o.hint && Core.finite(g.circle.c));

    const lines = [g.lines[0], g.lines[1], g.lines[2], g.lines[3], g.lines[4]];
    sides.forEach((shape, i) => shape.set(lines[i].a, lines[i].b).show(
      i === 0 || i > 2 || !o.statement));
    const alt = [g.lines[5], g.lines[6], g.lines[7], g.lines[8]];
    altitudes.forEach((shape, i) => shape.set(alt[i].a, alt[i].b).show(
      showAltitudes && Core.finite(alt[i].a) && Core.finite(alt[i].b)));
    axis.set(g.P, g.Q).show(visible(g.P) && visible(g.Q));

    crossDots[0].set(g.P).show(visible(g.P));
    crossDots[1].set(g.Q).show(visible(g.Q));
    footDots[0].set(g.Hb).show(showFeet && visible(g.Hb));
    footDots[1].set(g.Hc).show(showFeet && visible(g.Hc));
    centerDot.set(g.H).show(showFeet && visible(g.H));

    label("A", state.A, o.names);
    label("B", state.B, o.names);
    label("C", state.C, o.names);
    label("M", state.M, o.names);
    label("N", state.N, o.names);
    label("P", g.P, true);
    label("Q", g.Q, true);
    label("H", g.H, showFeet);
    label("Hb", g.Hb, showFeet);
    label("Hc", g.Hc, showFeet);
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText() {
    const g = Core.compute(state);
    if (!visible(g.P) || !visible(g.Q)) {
      return "The two circles miss each other here. Move a corner of the triangle to bring P and Q back.";
    }
    const extras = Object.keys(state.opts).filter((k) => state.opts[k]);
    const overlays = extras.length ? " Showing: " + extras.join(", ") + "." : "";
    return "The line through P and Q also passes through H. Drag a point and it still does." + overlays;
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be moved there.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const option of Core.OPTIONS) {
    const cb = document.getElementById(option + "Cb");
    cb.checked = state.opts[option];
    // statusText() lists every overlay that is on, so no per-box note is
    // needed: two quick tick changes must not overwrite each other's status.
    cb.addEventListener("change", () => apply({ type: "option", option, value: cb.checked }));
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh triangle; the boxes you ticked stay as they are."));

  // Classes use the site's colour tokens; a redraw keeps state in sync on a
  // theme flip without changing any colour by hand.
  board.onTheme(() => draw());
  render();
})();

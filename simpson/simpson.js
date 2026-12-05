"use strict";

/*
 * The page for Simpson: drawing and input only; the geometry lives in
 * simpson-core.js. The stage is a 400x250 SVG holding the triangle ABC, its
 * circumcircle and the draggable point P. The three checkboxes reproduce the
 * applet's "ShowNames" parameter and its two panel switches, and Reset puts
 * the opening picture back.
 *
 * Everything is drawn once and then moved with .set(...) on each redraw, so a
 * handle keeps keyboard focus while it is dragged. All colours are classes
 * styled from the site's CSS tokens; board.onTheme(render) keeps the hook the
 * shared Geom helper provides.
 */

(function () {
  const Core = SimpsonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const perpsBox = document.getElementById("perpsBox");
  const pedalBox = document.getElementById("pedalBox");
  const resetBtn = document.getElementById("resetBtn");

  const FEET = ["A'", "B'", "C'"];
  const POINTS = ["A", "B", "C", "P"];
  let state = Core.start({});

  /* Layers, back to front. */
  const back = board.layer("back");
  const sides = board.layer("sides");
  const chord = board.layer("chord");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const circum = board.circle({ x: 200, y: 125 }, 83, "circum", back);

  const side = POINTS.slice(0, 3).map(
    () => board.segment(state.A, state.B, "side", sides));
  // The applet's pink half-sides, split at each foot, and the perpendiculars.
  const piece = Array.from({ length: 6 },
    () => board.segment(state.A, state.B, "side-piece", chord));
  const perp = Array.from({ length: 3 },
    () => board.segment(state.P, state.A, "perp", chord));
  // The pedal triangle (off the circle) and the extended Simson line (on it).
  const pedal = Array.from({ length: 3 },
    () => board.segment(state.A, state.B, "pedal", chord));
  const simson = board.segment(state.A, state.B, "simson-line", chord);

  const corner = Array.from({ length: 3 },
    () => board.rightAngle(state.A, state.P, state.B, 9, "right-mark", marks));
  const footDot = Array.from({ length: 3 },
    () => board.point(state.A, "foot-dot", 4, dots));

  const label = {};
  for (const key of POINTS) {
    label[key] = board.label(state[key], key, "pt-label", 10, -10, names);
  }
  const footLabel = {};
  for (const key of FEET) {
    footLabel[key] = board.label(state.A, key, "foot-label", 8, -8, names);
  }

  const clampToBoard = (p) => ({
    x: Core.clamp(p.x, Core.EDGE, Core.VIEW.width - Core.EDGE),
    y: Core.clamp(p.y, Core.EDGE, Core.VIEW.height - Core.EDGE),
  });
  const handleOpts = {
    r: 10, step: 5, shift: 15, layer: top, cls: "geom-handle",
    clamp: clampToBoard,
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
  };
  const handles = {};
  for (const key of POINTS) {
    handles[key] = board.handle(key, state[key], Object.assign({}, handleOpts, {
      label: key === "P"
        ? "Point P. Drag it toward the circle, or focus it and use the arrow keys."
        : `Corner ${key} of the triangle. Drag it, or focus it and use the arrow keys.`,
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    }));
  }

  /** The status line doubles as the record's "demo explored" signal. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Describe the picture in words, including the applet's early-line quirk. */
  function describe(d) {
    const flat = Math.abs(Core.lineError(state)) < 1e-3;
    if (d.onCircle) {
      if (state.showPedal) return flat
        ? "P is on the circle, so the three perpendicular feet lie on one straight line: the Simson line."
        : "P is within one unit of the circle, so the applet draws its extended line early; the feet still make a thin pedal triangle.";
      return "P is on the circle and the circle is lit. Tick \"Pedal triangle\" to see the Simson line.";
    }
    if (state.showPedal) {
      return "P is off the circle, so the three feet make a pedal triangle. Drag P toward the circle.";
    }
    return "A triangle and a point P. Drag a blue dot, or tick a box, to explore the perpendicular feet.";
  }

  function render() {
    const d = Core.compute(state);
    const { A, B, C, P } = state;
    const good = Core.finite(d.circle);

    // Triangle and circumcircle (a faint guide, lit up inside the 1-unit band).
    side[0].set(A, B);
    side[1].set(B, C);
    side[2].set(C, A);
    circum.show(good);
    if (good) circum.set(d.circle, Math.max(1, d.circle.r));
    circum.node.classList.toggle("lit", good && d.onCircle);

    // Feet, half-sides, perpendiculars, right-angle marks and dots.
    const showFeet = state.showPerps || state.showPedal;
    for (let i = 0; i < 3; i++) {
      const f = d.feet[i];
      const [u, v] = d.sides[i];
      footDot[i].set(f);
      corner[i].set(f, P, u, 9);
      piece[2 * i].set(f, u);
      piece[2 * i + 1].set(f, v);
      perp[i].set(P, f);
      footLabel[FEET[i]].set(f);
    }
    for (const p of piece) p.show(showFeet);
    for (const p of perp) p.show(state.showPerps);
    for (const c of corner) c.show(showFeet);
    for (const dot of footDot) dot.show(showFeet);
    for (const key of FEET) footLabel[key].show(showFeet && state.showNames);

    // Pedal triangle off the circle, or the extended Simson line on it.
    pedal[0].set(d.feet[0], d.feet[1]);
    pedal[1].set(d.feet[1], d.feet[2]);
    pedal[2].set(d.feet[2], d.feet[0]);
    for (const p of pedal) p.show(state.showPedal && !d.onCircle);
    if (d.simson) simson.set(d.simson[0], d.simson[1]);
    simson.show(state.showPedal && !!d.simson);

    // Labels and handles follow the points; the checkboxes follow the state.
    for (const key of POINTS) {
      label[key].set(state[key]);
      handles[key].set(state[key]);
    }
    namesBox.checked = state.showNames;
    perpsBox.checked = state.showPerps;
    pedalBox.checked = state.showPedal;

    say(describe(d), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A, B, C, P,
        showNames: state.showNames, showPerps: state.showPerps, showPedal: state.showPedal,
        explored: state.explored, moves: state.moves,
        onCircle: d.onCircle, circle: d.circle, feet: d.feet, simson: d.simson,
      });
    }
  }

  function toggle(key, box) {
    box.addEventListener("change", () => {
      state = Core.withOption(state, key, box.checked);
      render();
    });
  }
  toggle("showNames", namesBox);
  toggle("showPerps", perpsBox);
  toggle("showPedal", pedalBox);
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start({});
    if (explored) state = Core.afterAction(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();

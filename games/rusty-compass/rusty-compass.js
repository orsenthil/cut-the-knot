"use strict";

/*
 * The page for Rusty Compass: drawing and input only; the construction is in
 * rusty-compass-core.js. A and B are two focusable handles on an SVG board the
 * size of the applet's canvas; the slider is the applet's scrollbar and the
 * four checkboxes are the applet's. There is nothing to win or lose, so the
 * record counts the page as finished once it has been explored.
 */

(function () {
  const Core = RustyCompassCore;
  const K = Core.constants;
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("radius");
  const sliderOut = document.getElementById("radiusOut");
  const boxes = {};
  for (const name of Core.OPTIONS) boxes[name] = document.getElementById(name);
  const board = Geom.board("board");

  let state = Core.start();

  /** The line under the game; this page never ends, so it has no kind. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {
    first: board.layer("first"),
    circles: board.layer("circles"),
    lines: board.layer("lines"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };
  const O = { x: 0, y: 0 };
  const circle = (cls, layer) => board.circle(O, 1, cls, layer);
  const first = [circle("ring first", layers.first), circle("ring first", layers.first)];
  const rest = [0, 1, 2].map(() => circle("ring", layers.circles));

  const segments = (cls, pairs) => pairs.map((ends) => ({ ends, line: board.segment(O, O, cls, layers.lines) }));
  const triangle = segments("side", [["A", "B"], ["B", "C"], ["C", "A"]]);
  const spokes = segments("spoke", [["A", "D"], ["D", "E"], ["E", "B"], ["B", "D"], ["D", "F"], ["F", "A"]]);
  const middle = segments("middle", [["C", "D"]]);

  const dots = {};
  for (const name of ["D", "E", "F"]) dots[name] = board.point(O, "dot", 5, layers.dots);
  dots.C = board.point(O, "apex", 8, layers.dots);
  dots.A = board.point(O, "given", 9, layers.dots);
  dots.B = board.point(O, "given", 9, layers.dots);

  const labels = {};
  for (const name of ["A", "B", "C", "D", "E", "F"]) {
    labels[name] = board.label(O, name, "point-label", 0, 0, layers.labels);
  }

  // The handle is a wide invisible disc, so a fingertip can catch the point.
  const handles = {};
  for (const name of ["A", "B"]) {
    handles[name] = board.handle(name, state[name], {
      r: 34,
      step: 2,
      shift: 10,
      cls: "grab",
      layer: layers.handles,
      label: "Point " + name,
      describe: (p) => "At " + Math.round(p.x) + " across, " + Math.round(p.y) +
        " down. Drag it, or press the arrow keys; Shift moves further.",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Puts a name 24 units from its point, on the side away from `from`. */
  function place(name, p, from, fallback) {
    let dx = p.x - from.x, dy = p.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) { dx = fallback.x; dy = fallback.y; } else { dx /= len; dy /= len; }
    labels[name].set({ x: p.x + 24 * dx, y: p.y + 24 * dy }, name, 0, 0);
  }

  function draw() {
    const g = Core.compute(state);
    first[0].set(g.A, g.R).show(!state.removeCircles);
    first[1].set(g.B, g.R).show(!state.removeCircles);
    [g.c3, g.c4, g.c5].forEach((c, i) => {
      if (c) rest[i].set(c.center, c.r);
      rest[i].show(!!c);
    });

    const groups = [[triangle, state.showLines], [spokes, state.showLines], [middle, state.showMoreLines]];
    for (const [group, on] of groups) {
      for (const s of group) {
        if (g.ready) s.line.set(g[s.ends[0]], g[s.ends[1]]);
        s.line.show(on && g.ready);
      }
    }

    for (const name of ["A", "B", "C", "D", "E", "F"]) {
      const given = name === "A" || name === "B";
      const exists = given || g.ready;
      // As in the applet: A, B and C are always marked; D, E and F with names.
      const marked = exists && (given || name === "C" || state.showNames);
      if (marked) dots[name].set(g[name]);
      dots[name].show(marked);
      labels[name].show(exists && state.showNames);
    }
    if (g.ready) {
      const centre = { x: (g.A.x + g.B.x + g.C.x) / 3, y: (g.A.y + g.B.y + g.C.y) / 3 };
      place("A", g.A, centre, { x: -1, y: 0 });
      place("B", g.B, centre, { x: 1, y: 0 });
      place("C", g.C, centre, { x: 0, y: 1 });
      place("D", g.D, g.C, { x: 0, y: -1 });
      place("E", g.E, g.D, { x: 1, y: 0 });
      place("F", g.F, g.D, { x: -1, y: 0 });
    } else {
      place("A", g.A, g.B, { x: -1, y: 0 });
      place("B", g.B, g.A, { x: 1, y: 0 });
    }

    for (const name of ["A", "B"]) handles[name].set(state[name]);
    slider.value = String(state.R);
    sliderOut.textContent = String(state.R);
    for (const name of Core.OPTIONS) boxes[name].checked = state[name];
  }

  function render() {
    draw();
    say(Core.describe(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  slider.min = String(K.R_MIN);
  slider.max = String(K.R_MAX);
  slider.addEventListener("input", () => apply({ type: "radius", value: slider.value }));
  for (const name of Core.OPTIONS) {
    boxes[name].addEventListener("change", () => apply({ type: "option", name, value: boxes[name].checked }));
  }
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));

  render();
})();

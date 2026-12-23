"use strict";

/*
 * The page for Semicircles: drawing and input only; the geometry is in
 * semicircles-core.js. The SVG board holds the circle (O), its level diameter,
 * the half-discs on the chords AB and CD, the applet's hint (dashed lines
 * through P and four equal triangles) and the point names. As in the applet, a
 * drag anywhere on the picture shifts P by the sideways movement and a plain
 * click does nothing. P is also a handle of its own, for the arrow keys.
 * Every object is made once and re-set on a redraw, so P keeps keyboard focus.
 */

(function () {
  const Core = SemicirclesCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const sharesEl = document.getElementById("shares");
  const hintBox = document.getElementById("hintBox");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const fills = board.layer("fills");
  const edges = board.layer("edges");
  const hints = board.layer("hints");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  let state = Core.start();
  let g = Core.geometry(state);

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    if (statusEl.textContent === text) return; // do not repeat it while P is dragged
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const leftHalf = board.el("path", {}, "half half-left", fills);
  const rightHalf = board.el("path", {}, "half half-right", fills);
  board.circle(g.O, g.R, "outer", edges);
  const triangles = g.triangles.map((t) => board.polygon(t, "hint-triangle", hints));
  const secants = g.secants.map((s) => board.segment(s[0], s[1], "secant", hints));
  board.segment({ x: g.O.x - g.R, y: g.O.y }, { x: g.O.x + g.R, y: g.O.y }, "diameter", marks);

  const NAMES = ["O", "A", "B", "C", "D", "M", "N"];
  const dots = NAMES.map((n) => board.point(g[n], "dot", 3.5, marks));
  const OFFSETS = {
    O: [0, 18], A: [-10, 17], B: [-10, -8], C: [10, 17], D: [10, -8],
    M: [-17, 5], N: [17, 5], P: [-11, -13],
  };
  const names = {};
  for (const n of Object.keys(OFFSETS)) {
    names[n] = board.label(g[n], n, "point-label", OFFSETS[n][0], OFFSETS[n][1], labels);
  }

  const describe = () => {
    const p = state.p;
    if (p === 0) return "P is at the centre O.";
    return "P is " + Math.round(Math.abs(p) * 100) + "% of the radius to the " +
      (p > 0 ? "right" : "left") + " of the centre.";
  };

  const handle = board.handle("P", g.P, {
    r: 10, step: 0.05 * Core.RADIUS, shift: 0.2 * Core.RADIUS, layer: handles,
    label: "Point P on the diameter. Drag it sideways, or press the left and right arrow keys",
    describe: () => describe(),
    clamp: (q) => ({
      x: Geom.clamp(q.x, Core.CENTER.x - Core.RADIUS, Core.CENTER.x + Core.RADIUS),
      y: Core.CENTER.y,
    }),
    onMove: (q) => apply({ type: "slide", p: (q.x - Core.CENTER.x) / Core.RADIUS }),
  });

  // The applet's drag: start anywhere, and P follows the sideways movement.
  let drag = null;
  board.root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target === handle.node) return;
    drag = { id: e.pointerId, x: board.toLocal(e.clientX, e.clientY).x, p: state.p };
    board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    apply({ type: "slide", p: Core.dragged(drag.p, board.toLocal(e.clientX, e.clientY).x - drag.x) });
  });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);
  board.root.addEventListener("lostpointercapture", endDrag);

  /** The half-disc on the chord from `top` to `bottom`; sweep 1 bulges right. */
  function halfPath(top, bottom, r, sweep) {
    if (r < 0.01) return "";
    return `M ${top.x} ${top.y} A ${r} ${r} 0 0 ${sweep} ${bottom.x} ${bottom.y} Z`;
  }

  function sentence() {
    if (!state.explored) return "Drag sideways on the picture to move P.";
    if (Math.abs(state.p) === 1) {
      return "One half circle has shrunk away: the other one is exactly half of the big circle.";
    }
    return "However you move P, the two half circles together fill exactly half of the big circle.";
  }

  function render() {
    g = Core.geometry(state);
    board.root.classList.toggle("hinting", state.showHint);
    leftHalf.setAttribute("d", halfPath(g.B, g.A, g.a, 1));
    rightHalf.setAttribute("d", halfPath(g.D, g.C, g.b, 0));
    g.triangles.forEach((t, i) => triangles[i].set(t).show(state.showHint));
    g.secants.forEach((s, i) => secants[i].set(s[0], s[1]).show(state.showHint));
    NAMES.forEach((n, i) => dots[i].set(g[n]).show(state.showNames));
    for (const n of Object.keys(names)) names[n].set(g[n]).show(state.showNames);
    // P's name stays on the side of P that faces the centre, inside the picture.
    names.P.set(g.P, "P", state.p > 0 ? -11 : 11, -13);
    handle.set(g.P);

    hintBox.checked = state.showHint;
    namesBox.checked = state.showNames;
    const left = Math.round(g.leftShare * 1000) / 10;
    sharesEl.textContent = "Share of the big circle: left " + left.toFixed(1) + "%, right " +
      (50 - left).toFixed(1) + "%, together 50.0%.";
    say(sentence(), state.explored ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; one that changes nothing leaves the picture alone. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  hintBox.addEventListener("change", () => apply({ type: "hint", value: hintBox.checked }));
  namesBox.addEventListener("change", () => apply({ type: "names", value: namesBox.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  render();
})();

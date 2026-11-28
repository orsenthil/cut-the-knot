"use strict";

/*
 * The page for Patruno: drawing and input only; the construction is in
 * patruno-core.js. Three focusable handles A, B and C can be dragged or moved
 * with the arrow keys (Shift for larger steps). Everything else — the circle,
 * P, the foot M, the split broken line and the proof's helper F — is redrawn
 * from the core. The two checkboxes mirror the applet's Show names / Show hint
 * pair. There is no win or loss: the picture counts as explored after a change.
 */

(function () {
  const Core = PatrunoCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    chords: board.layer("chords"),
    construction: board.layer("construction"),
    hint: board.layer("hint"),
    markers: board.layer("markers"),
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

  const circle = board.circle(state.A, Core.R, "circumcircle", layers.circle);
  const sideA = board.segment(state.A, state.C, "broken-side", layers.chords);
  const sideB = board.segment(state.B, state.C, "broken-side", layers.chords);
  const footSeg = board.segment(state.A, state.A, "foot-part", layers.construction);
  const firstHalf = board.segment(state.A, state.A, "half-one", layers.construction);
  const secondHalf = board.segment(state.B, state.B, "half-two", layers.construction);
  const drop = board.segment(state.A, state.A, "perpendicular", layers.construction);
  const rightAngle = board.rightAngle(state.A, state.B, state.C, 10, "right-angle", layers.markers);
  const mDot = board.point(state.A, "special-dot", 5, layers.markers);
  const pDot = board.point(state.A, "special-dot", 5, layers.markers);
  const fDot = board.point(state.A, "proof-dot", 5, layers.markers);
  const pbLine = board.segment(state.A, state.B, "proof-line", layers.hint);
  const pfLine = board.segment(state.A, state.B, "proof-line", layers.hint);
  const pcLine = board.segment(state.A, state.B, "proof-line", layers.hint);
  const fcLine = board.segment(state.A, state.B, "proof-line", layers.hint);
  const angleAtA = board.angleArc(state.A, state.B, state.C, 18, "proof-angle", layers.hint);
  const angleAtB = board.angleArc(state.B, state.A, state.C, 18, "proof-angle", layers.hint);

  const labelOffsets = { A: [-14, -11], B: [8, -9], C: [7, -11], M: [9, 17], P: [-20, -9], F: [-9, 19] };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      layer: layers.handles,
      clamp: (q) => Core.clampPoint(q),
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw(g) {
    const ok = g.ok && !g.noDraw;
    circle.set(g.circle ? g.circle.center : state.A, g.circle && Number.isFinite(g.circle.radius) ? g.circle.radius : 1).show(ok);
    sideA.set(state.A, state.C);
    sideB.set(state.B, state.C);
    footSeg.set(g.K || state.A, g.M || state.A).show(ok);
    firstHalf.set(g.M || state.A, state.C).show(ok);
    secondHalf.set(state.C, g.L || state.B).show(ok);
    drop.set(g.P || state.A, g.M || state.A).show(ok);
    rightAngle.set(g.M || state.A, g.K || state.A, g.P || state.A, 10).show(ok);
    mDot.set(g.M || state.A).show(ok);
    pDot.set(g.P || state.A).show(ok);
    fDot.set(g.F || state.A).show(ok && state.hint);

    const showingHint = ok && state.hint;
    pbLine.set(g.P || state.A, state.B).show(showingHint);
    pfLine.set(g.P || state.A, g.F || state.A).show(showingHint);
    pcLine.set(g.P || state.A, state.C).show(showingHint);
    fcLine.set(g.F || state.A, state.C).show(showingHint);
    angleAtA.set(state.A, g.P || state.B, state.C, 18).show(showingHint);
    angleAtB.set(state.B, g.P || state.A, state.C, 18).show(showingHint);

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(state.names);
    }
    labels.M.set(g.M || state.A).show(ok && state.names);
    labels.P.set(g.P || state.A).show(ok && state.names);
    labels.F.set(g.F || state.A).show(showingHint && state.names);
  }

  function statusText(g) {
    if (g.noDraw || !g.ok) {
      return "A and B are too close to fix the arc. Drag one of them further away to see the construction.";
    }
    const kName = g.K === state.A ? "A" : "B";
    const lName = g.L === state.A ? "A" : "B";
    const m = g.measurements;
    const half = Core.dist(g.K, g.M);
    const other = m.cm + m.cl;
    let text = `${kName}C is the longer chord (AC ${m.ac.toFixed(1)}, BC ${m.bc.toFixed(1)}). ` +
      `${kName}M = ${half.toFixed(1)} and MC + C${lName} = ${other.toFixed(1)}: the broken line is split in half.`;
    if (state.hint) {
      text += ` Hint: FP = CP = ${m.pc.toFixed(1)} and FM = MC = ${m.cm.toFixed(1)}.`;
    }
    if (!state.explored) text += " Drag A, B or C to test it.";
    return text;
  }

  function syncControls() {
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    resetBtn.setAttribute("aria-label", "Reset: restore the opening triangle and keep the two checkbox choices");
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    syncControls();
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point is outside the board. Try again inside the picture.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBox.addEventListener("change", () => apply({ type: "option", option: "names" }));
  hintBox.addEventListener("change", () => apply({ type: "option", option: "hint" }));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "The opening triangle is back; your checkbox choices stayed the same."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => render());
  render();
})();

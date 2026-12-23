"use strict";

/*
 * The page for PerpBisector: drawing and input only. All the geometry lives
 * in perp-bisector-core.js, transcribed from the applet's Compute method.
 * Three focusable handles (A, B and the radius dot R) are redrawn in place, so
 * keyboard focus survives; pointer coordinates are mapped by Geom. The two
 * checkboxes only show names and proof marks, as in the applet. There is no
 * win or loss - exploring the picture finishes the play.
 */

(() => {
  const Core = PerpBisectorCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  // Paint order: the construction, the proof marks, the crossings, names,
  // then the handles that the player can grab.
  const layers = {
    guide: board.layer("guide"),
    hint: board.layer("hint"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Put the shared status text and its result class in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const base = board.segment(state.A, state.B, "base-line", layers.guide);
  const circleA = board.circle(state.A, 1, "aux-circle", layers.guide);
  const circleB = board.circle(state.B, 1, "aux-circle", layers.guide);
  const perp = board.line(state.A, state.B, "perp-line", layers.guide);
  const eDot = board.point(state.A, "mid-dot", 5, layers.dots);
  const cDot = board.point(state.A, "cross-dot", 5, layers.dots);
  const dDot = board.point(state.A, "cross-dot", 5, layers.dots);
  // The applet's hint puts equal-length ticks on AE and BE and two right-angle
  // corners at E. Those are the only marks the Show hint checkbox adds.
  const ticks = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "tick-mark", layers.hint));
  const right1 = board.rightAngle(state.A, state.B, state.A, 10, "right-mark", layers.hint);
  const right2 = board.rightAngle(state.A, state.B, state.A, 10, "right-mark", layers.hint);

  const offsets = { A: [-14, -10], B: [6, -10], E: [7, 16], C: [7, -10], D: [7, 18] };
  const labels = {};
  for (const name of ["A", "B", "E", "C", "D"]) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "R" ? "radius-handle" : "end-handle"),
      layer: layers.handles,
      label: name === "R"
        ? "Radius handle R. Drag it, or focus it and use the arrow keys to set the circle radius"
        : "Point " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Two short strokes across the middle of a segment, like LineID.Mark. */
  function setTicks(out, i, p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const nx = -uy, ny = ux;
    for (let k = 0; k < 2; k++) {
      const along = (k - 0.5) * 5;
      const mid = { x: (p.x + q.x) / 2 + ux * along, y: (p.y + q.y) / 2 + uy * along };
      out[i + k].set(
        { x: mid.x - nx * 4, y: mid.y - ny * 4 },
        { x: mid.x + nx * 4, y: mid.y + ny * 4 },
      );
    }
  }

  function onBoard(p) {
    return !!p && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  /** Redraw every object from the current plain-data state. */
  function draw() {
    const g = Core.compute(state);
    base.set(g.A, g.B);
    circleA.set(g.A, g.radius);
    circleB.set(g.B, g.radius);
    perp.set(g.perpLine ? g.perpLine.a : g.A, g.perpLine ? g.perpLine.b : g.B)
      .show(!!g.perpLine);

    eDot.set(g.E || g.A).show(!!g.E);
    cDot.set(g.C || g.A).show(!!g.C && onBoard(g.C));
    dDot.set(g.D || g.A).show(!!g.D && onBoard(g.D));

    for (const name of ["A", "B", "E", "C", "D"]) {
      const p = { A: g.A, B: g.B, E: g.E, C: g.C, D: g.D }[name];
      labels[name].set(p || g.A).show(state.showNames && onBoard(p));
    }

    const hintOn = state.showHint && !!g.E && !!g.C && onBoard(g.C);
    if (g.E) {
      setTicks(ticks, 0, g.A, g.E);
      setTicks(ticks, 2, g.B, g.E);
      right1.set(g.E, g.A, g.C || g.B, 10);
      right2.set(g.E, g.C || g.B, g.B, 10);
    }
    ticks.forEach((tick) => tick.show(hintOn));
    right1.show(hintOn);
    right2.show(hintOn);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    return g;
  }

  function statusText(g) {
    if (g.reason === "too-close") {
      return "A and B are almost on top of each other. Move one away to see the two circles meet.";
    }
    if (g.reason === "no-crossings") {
      return "The circles do not meet. Move the radius handle R so its distance from A is more than half of AB (now "
        + Math.round(g.radius) + " versus " + Math.round(g.distance / 2) + ").";
    }
    let text = "The circles meet at C and D. The line through them passes through E, the midpoint of AB, at right angles.";
    if (Math.abs(g.A.x - g.B.x) <= 1 && Math.abs(g.A.y - g.B.y) <= 1) {
      text += " A and B are less than one unit apart in both directions, so the applet's shortcut puts both crossings at A.";
    }
    if (state.showHint) text += " Hint: AE and BE are equal, and the four angles at E are right angles.";
    return text;
  }

  /** Redraw, speak what is on screen, and save the position for the tutor. */
  function render(note) {
    const g = draw();
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
    document.getElementById("namesBox").checked = state.showNames;
    document.getElementById("hintBox").checked = state.showHint;
    return g;
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not allowed here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBox").addEventListener("change", () =>
    apply({ type: "option", name: "names", value: document.getElementById("namesBox").checked }));
  document.getElementById("hintBox").addEventListener("change", () =>
    apply({ type: "option", name: "hint", value: document.getElementById("hintBox").checked }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening two circles; your Show choices stay."));

  // Class-styled SVG already follows the theme; redrawing keeps any saved
  // position and focus in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();

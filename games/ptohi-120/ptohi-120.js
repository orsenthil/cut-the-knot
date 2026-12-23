"use strict";

/*
 * The page for PTOHI120: drawing and input only; the centres are computed in
 * ptohi-120-core.js. One blue handle, P, slides on the circle through Q, R
 * and the equilateral apex; everything else is redrawn from that position.
 * The three buttons reproduce the applet's "names", "statement" and
 * "premises" checkboxes. There is no win or loss: the picture is marked
 * explored after the first change.
 */

(function () {
  const Core = Ptohi120Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    premise: board.layer("premise"),
    triangle: board.layer("triangle"),
    centres: board.layer("centres"),
    statement: board.layer("statement"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handle: board.layer("handle"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fallback = () => state.P;
  const safe = (p) => (Core.finite(p) ? p : fallback());
  const shown = (p) => Core.finite(p) && p.x >= -10 && p.x <= Core.WIDTH + 10 && p.y >= -10 && p.y <= Core.HEIGHT + 10;

  const premiseCircle = board.circle(Core.CIRCLE, Core.CIRCLE.radius, "premise-circle", layers.premise);
  const premiseArms = [0, 1].map(() => board.segment(state.P, Core.Q, "premise-line", layers.premise));

  const sides = [0, 1, 2].map(() => board.segment(state.P, Core.Q, "triangle-line", layers.triangle));
  const rays = ["PH", "PO", "PI", "PT"].map((name) => board.line(state.P, Core.Q, "centre-line", layers.centres));
  const euler = board.line(state.P, Core.Q, "euler-line", layers.centres);
  const bisector = board.line(state.P, Core.Q, "bisector-line", layers.centres);

  const rightMarks = [0, 1].map(() => board.rightAngle(state.P, Core.Q, Core.R, 13, "right-mark", layers.statement));
  const ticks = [0, 1, 2, 3].map(() => board.segment(state.P, Core.Q, "tick-mark", layers.statement));

  const dotNames = ["Q", "R", "T", "H", "I", "O"];
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.P, "centre-dot", 5, layers.dots);

  const labelOffsets = {
    P: [-14, -12], Q: [-16, 19], R: [7, 19],
    T: [7, -8], H: [7, -8], O: [7, -8], I: [7, 19],
  };
  const labels = {};
  for (const name of ["P", "Q", "R", "T", "H", "O", "I"]) {
    labels[name] = board.label(state.P, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handleP = board.handle("P", state.P, {
    r: 12,
    step: 3,
    shift: 5,
    cls: "geom-handle vertex-handle",
    layer: layers.handle,
    label: "Point P. Drag it around the circle, or focus it and use the arrow keys; Shift takes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.projectToCircle(q) || state.P,
    onMove: (p) => apply({ type: "point", name: "P", point: p }),
  });

  /** Two short marks at the midpoint of a segment, for equal lengths. */
  function tickPair(a, b, index) {
    if (!Core.finite(a) || !Core.finite(b)) return null;
    const mid = Core.midpoint(a, b);
    const along = Core.sub(b, a);
    const length = Math.hypot(along.x, along.y) || 1;
    const ux = along.x / length, uy = along.y / length;
    const nx = -uy * 5, ny = ux * 5;
    const off = index % 2 ? 4 : -4;
    const base = { x: mid.x + ux * off, y: mid.y + uy * off };
    return [
      { x: base.x - nx, y: base.y - ny },
      { x: base.x + nx, y: base.y + ny },
    ];
  }

  function draw(g) {
    premiseCircle.set(Core.CIRCLE, Core.CIRCLE.radius).show(state.premises);
    premiseArms[0].set(Core.PP, Core.Q).show(state.premises);
    premiseArms[1].set(Core.PP, Core.R).show(state.premises);

    g.triangle.forEach((line, i) => sides[i].set(line.a, line.b));
    [g.H, g.O, g.I, g.T].forEach((point, i) => rays[i].set(state.P, safe(point)));
    euler.set(safe(g.O), safe(g.H)).show(!!(g.O && g.H) && !g.degenerate.euler);
    bisector.set(state.P, safe(g.I)).show(state.statement && !!g.I);

    const canMark = state.statement && !!g.T && !g.degenerate.tAtP && !g.degenerate.euler;
    rightMarks[0].set(safe(g.T), state.P, safe(g.H), 13).show(canMark && !!g.H);
    rightMarks[1].set(safe(g.T), state.P, safe(g.O), 13).show(canMark && !!g.O);
    const equalPairs = [
      tickPair(state.P, g.O, 0), tickPair(state.P, g.O, 1),
      tickPair(state.P, g.H, 2), tickPair(state.P, g.H, 3),
    ];
    equalPairs.forEach((pair, i) => {
      ticks[i].set(pair ? pair[0] : state.P, pair ? pair[1] : state.P)
        .show(canMark && !!pair && !g.degenerate.euler);
    });

    for (const name of dotNames) {
      const p = g[name];
      dots[name].set(safe(p), 5).show(shown(p));
    }
    handleP.set(state.P);

    for (const name of ["P", "Q", "R", "T", "H", "O", "I"]) {
      const p = g[name] || (name === "P" ? state.P : null);
      let visible = state.names && shown(p);
      if (name === "T" && g.T && Core.dist(g.T, state.P) <= 10) visible = false;
      if (name === "I" && g.I &&
          (Core.dist(g.I, state.P) <= 10 || (g.T && Core.dist(g.I, g.T) <= 10))) visible = false;
      labels[name].set(safe(p), name).show(visible);
    }
  }

  function statusText(g) {
    const prefix = state.explored ? "Explored — " : "";
    if (g.degenerate.atQ || g.degenerate.atR) {
      return prefix + "P has landed on " + (g.degenerate.atQ ? "Q" : "R") + ", so the triangle has collapsed. Move P away to see the centres again.";
    }
    if (g.degenerate.euler) {
      return prefix + "P is at the equilateral apex: O and H coincide, so the Euler line has no direction. Move P a little to see the right angle.";
    }
    if (g.degenerate.tAtP) {
      return prefix + "At this symmetric spot T falls on P, so the line PT has shrunk to a point. Move P a little to see the right angle.";
    }
    if (!g.I) {
      return prefix + "The incenter could not be found here. Move P away from Q or R.";
    }
    const angle = Math.round(g.angle);
    if (Math.abs(g.angle - 120) < 1) {
      return prefix + "Angle at P is " + angle + "°: the incenter line PI runs alongside the Euler line OH, and PT meets OH at a right angle.";
    }
    if (Math.abs(g.angle - 60) < 1) {
      return prefix + "Angle at P is " + angle + "°: the incenter I sits on PT, which still meets OH at a right angle.";
    }
    return prefix + "P is at a collapsed position; drag it around the circle to bring back a 60° or 120° triangle.";
  }

  function buttons() {
    for (const option of Core.OPTIONS) {
      document.getElementById(option + "Btn").setAttribute("aria-pressed", String(state[option]));
    }
  }

  /** Redraw from state, speak what is on screen, and save it for the tutor. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    buttons();
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That spot is the centre of the circle, so P cannot be moved there.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const option of Core.OPTIONS) {
    document.getElementById(option + "Btn").addEventListener("click", () =>
      apply({ type: "toggle", option }));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Explored — P is back at its starting spot; your Show choices stayed as they were."));

  // Class-based colours need no JavaScript on a theme flip, but redrawing
  // keeps the drawing state and the saved position in step.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();

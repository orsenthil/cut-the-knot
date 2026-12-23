"use strict";

/*
 * The page for Pythagorean Lune: drawing and input only; the construction and
 * the area formulas live in pythagorean-lune-core.js. The SVG reproduces the
 * applet's picture: A and B are the ends of the horizontal diameter, C is the
 * one draggable corner on the circle, and the three semicircles are drawn with
 * the applet's own signed start angles and 180-degree sweep. "Make lunes
 * equal" jumps to the isosceles case; "Reset" restores the opening picture;
 * the checkbox only hides or shows the coloured fills.
 *
 * There is no win and no loss: after the first change the shared #status gets
 * the "done" class so the player's record sees that the illustration was
 * explored. The current C is saved through Track.state on every render.
 */

(function () {
  const Core = PythagoreanLuneCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const shadeBox = document.getElementById("shadeBox");

  let state = Core.start({});

  /** The shared status line: "done" is the only result an illustration has. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {
    fills: board.layer("fills"),
    arcs: board.layer("arcs"),
    lines: board.layer("lines"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const arcFill = {};
  const arcLine = {};
  for (const side of ["BC", "CA", "AB"]) {
    arcFill[side] = board.polygon([state.A, state.B],
      side === "AB" ? "lune-fill lune-fill-hyp" : "lune-fill lune-fill-leg", layers.fills);
    arcLine[side] = board.arc(state.A, 1, 0, Math.PI, "lune-arc", layers.arcs);
  }
  const triangle = ["AB", "BC", "CA"].map(() => board.segment(state.A, state.B, "triangle-edge", layers.lines));
  const radiusLine = board.segment(state.C, state.center, "radius-edge", layers.lines);
  const labels = {
    A: board.label(state.A, "A", "point-label", -14, 20, layers.labels),
    B: board.label(state.B, "B", "point-label", 7, 20, layers.labels),
    C: board.label(state.C, "C", "point-label", 7, -10, layers.labels),
  };

  const handle = board.handle("C", state.C, {
    r: 11, step: 2, shift: 5, layer: layers.handles,
    label: "Point C. Drag it around the circle, or focus it and use the arrow keys; hold Shift for bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) +
      ". Its distance from the centre stays " + Math.round(state.radius) + ".",
    // The applet's C is locked to its circle; keep the same constraint for
    // pointers and arrow keys, and keep the last good point at the centre.
    clamp: (p) => Core.constrain(p, state) || state.C,
    onMove: (p) => apply({ type: "point", point: p }),
  });

  /** 72 short chords trace the filled half-disc the applet draws with fillArc. */
  function halfDisc(arc) {
    const pts = [];
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      pts.push(Core.arcPoint(arc, arc.start + (i / steps) * arc.value));
    }
    return pts;
  }

  function draw() {
    const view = Core.compute(state);
    for (const side of ["BC", "CA", "AB"]) {
      const a = view.arcs[side];
      arcFill[side].set(halfDisc(a)).show(state.shade);
      arcLine[side].set(a.center, a.radius, a.screenStart, a.screenEnd);
    }
    const ends = { AB: [view.A, view.B], BC: [view.B, view.C], CA: [view.C, view.A] };
    ["AB", "BC", "CA"].forEach((side, i) => triangle[i].set(ends[side][0], ends[side][1]));
    radiusLine.set(view.C, view.arcs.AB.center).show(view.showRadius);
    labels.A.set(view.A);
    labels.B.set(view.B);
    labels.C.set(view.C);
    handle.set(view.C);
  }

  const whole = (n) => Math.round(n).toLocaleString("en-US");

  function statusText() {
    const v = Core.compute(state);
    const a = v.areas;
    const equal = rel(a.lunes.BC, a.lunes.CA) < 1e-6;
    const tail = equal
      ? " The lunes are equal: each is " + whole(a.lunes.BC) + " square units."
      : " The legs are " + whole(a.legs.BC) + " and " + whole(a.legs.CA) + " units long.";
    return "The two blue lunes cover " + whole(a.totalLunes) +
      " square units; the triangle covers " + whole(a.triangle) + "." + tail;
  }

  function rel(a, b) {
    return Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));
  }

  /** Redraw, speak the current picture and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That spot is the centre of the circle; move C somewhere else.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("isoBtn").addEventListener("click", () =>
    apply({ type: "isosceles" }, "C is now above the centre: the two blue lunes are equal."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture; drag C to try another one."));
  shadeBox.addEventListener("change", () =>
    apply({ type: "shade", on: shadeBox.checked },
      shadeBox.checked ? "The semicircles are shaded again." : "Shading off: the arcs and triangle stay."));

  // The classes come from the site's tokens, so a theme flip needs no new
  // colours; redrawing keeps the saved position and focus in step.
  board.onTheme(() => draw());
  render();
})();

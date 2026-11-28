"use strict";

/*
 * The page for Pole and Polar with Respect to a Triangle: drawing and input
 * only. pole-polar-triangle-core.js owns the construction. Four focusable
 * handles A, B, C and P stand on the SVG board; each redraw takes all six
 * intersections and the polar line straight from the core's plain data. The
 * "Show names" button mirrors the applet's checkbox and the New configuration
 * button restores its opening pixels. There is no win or loss: the picture is
 * finished once it has been explored.
 */

(function () {
  const Core = PolePolarTriangleCore;
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    strokes: board.layer("strokes"),
    axis: board.layer("axis"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line, with the class the player's record watches. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The applet's six clipped DoubLines, its six DrawLine strokes, the
  // cevian triangle, and the polar through the two outermost polar points.
  const guideLines = Core.compute(state).lines.map(() => board.line(state.A, state.B, "guide-line", layers.guides));
  const strokes = Core.compute(state).segments.map((seg, i) =>
    board.line(state.A, state.B, i < 3 ? "side-stroke" : "cevian-stroke", layers.strokes));
  const cevianTriangle = [0, 1, 2].map(() => board.line(state.A, state.B, "cevian-triangle", layers.strokes));
  const polar = board.line(state.A, state.B, "polar-line", layers.axis);

  const dotOffsets = {
    "A'": [10, -11], "B'": [-30, -11], "C'": [10, 20],
    A0: [10, -11], B0: [10, -11], C0: [10, 20],
  };
  const dotLabels = {};
  const dotShapes = {};
  for (const name of Object.keys(dotOffsets)) {
    const [dx, dy] = dotOffsets[name];
    dotShapes[name] = board.point(state.A, name.includes("'") ? "foot-dot" : "polar-dot", 5, layers.dots);
    dotLabels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const labelOffsets = { A: [-24, -12], B: [9, -12], C: [9, -12], P: [10, 22] };
  const handleLabels = {};
  const handles = {};
  for (const name of Core.HANDLES) {
    const [dx, dy] = labelOffsets[name];
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "P" ? "pole-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
    handleLabels[name] = board.label(state[name], name, "point-label", dx, dy, layers.labels);
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    g.lines.forEach((line, i) => {
      guideLines[i].set(line.a, line.b).show(Core.finite(line.a) && Core.finite(line.b));
    });
    g.segments.forEach((seg, i) => {
      const ok = Core.finite(seg.from) && Core.finite(seg.to);
      strokes[i].set(ok ? seg.from : state.A, ok ? seg.to : state.A).show(ok);
    });
    g.cevianTriangle.forEach((line, i) => {
      const ok = Core.finite(line.a) && Core.finite(line.b);
      cevianTriangle[i].set(ok ? line.a : state.A, ok ? line.b : state.A).show(ok);
    });
    const axisOk = Core.finite(g.polar.a) && Core.finite(g.polar.b);
    polar.set(axisOk ? g.polar.a : state.A, axisOk ? g.polar.b : state.B).show(axisOk);

    for (const item of g.points) {
      const shown = visible(item.point);
      dotShapes[item.name].set(shown ? item.point : state.A).show(shown);
      dotLabels[item.name].set(shown ? item.point : state.A).show(state.showNames && shown);
    }
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      handleLabels[name].set(state[name]).show(state.showNames);
    }
  }

  function statusText() {
    const e = Core.exact(state);
    if (!e.Ap || !e.Bp || !e.Cp || !e.A0 || !e.B0 || !e.C0) {
      return "Two lines are parallel here, so a crossing has run off the picture. Move P to bring it back.";
    }
    const g = Core.compute(state);
    const off = [g.A0, g.B0, g.C0].some((p) => !visible(p));
    return "P at " + Math.round(state.P.x) + ", " + Math.round(state.P.y) +
      ". The three feet A', B', C' still give three crossings A0, B0, C0 on one polar line" +
      (off ? ", part of it outside the picture." : ".");
  }

  function updateButtons() {
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    namesBtn.textContent = state.showNames ? "Hide names" : "Show names";
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture untouched. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be placed there.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () =>
    apply({ type: "names" }, state.showNames ? "Names hidden; the construction is unchanged." :
      "Names shown: A, B, C, P, the feet A', B', C' and the crossings A0, B0, C0."));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "New configuration: triangle and pole back at their opening spots."));

  board.onTheme(() => draw());
  render();
})();

"use strict";

/*
 * Browser page for Parallel Chords in Crossing Circles. The construction is
 * in parallel-lines-in-crossing-circles-core.js; this file only draws and
 * takes input. Four focusable handles reproduce the applet's mouse: P and Q
 * set the crossing and the circles, A and D set the two parallel chords. The
 * radio pair is the applet's Adjust circles/chord choice; the three boxes are
 * its names, statement and hint switches. There is no win or loss — the
 * picture counts as explored once something has been moved or switched.
 */

(() => {
  const Core = ParallelLinesInCrossingCirclesCore;
  const statusEl = document.getElementById("status");
  const statementEl = document.getElementById("statementText");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    chords: board.layer("chords"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** `#status` tells the record when an exploration has finished. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circleE = board.circle(state.P, 1, "cross-circle first-circle", layers.circles);
  const circleF = board.circle(state.P, 1, "cross-circle second-circle", layers.circles);
  const pq = board.line(state.P, state.Q, "common-chord", layers.chords);
  const ab = board.line(state.P, state.Q, "main-chord", layers.chords);
  const cd = board.line(state.P, state.Q, "main-chord second-chord", layers.chords);
  const ac = board.line(state.P, state.Q, "statement-line", layers.guides);
  const bd = board.line(state.P, state.Q, "statement-line", layers.guides);
  const uv = board.line(state.P, state.Q, "hint-line", layers.guides);
  const wx = board.line(state.P, state.Q, "hint-line", layers.guides);

  const dots = {};
  for (const name of ["B", "C", "E", "F", "U", "V", "W", "X"]) {
    dots[name] = board.point(state.P, name === "E" || name === "F" || name === "U" ||
      name === "V" || name === "W" || name === "X" ? "guide-dot" : "end-dot",
      4, layers.dots);
  }

  const offsets = {
    P: [-17, -12], Q: [-17, 18], A: [-17, -12], B: [8, -12],
    C: [-17, 18], D: [8, 18], E: [8, -10], F: [8, 18],
    U: [8, -10], V: [8, -10], W: [8, 18], X: [8, 18],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    labels[name] = board.label(state.P, name, "pt-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const handleLabels = {
    P: "Point P, one of the two crossings. Drag it, or focus it and press the arrow keys, to move both circles",
    Q: "Point Q, the other crossing. Drag it, or focus it and press the arrow keys, to turn the common chord",
    A: "Point A on the first circle. Drag it, or focus it and press the arrow keys, to set the first chord",
    D: "Point D on the second circle. Drag it, or focus it and press the arrow keys, to set the second chord",
  };
  const handles = {};
  for (const name of Core.HANDLES) {
    const h = board.handle(name, state[name], {
      r: 11, step: 3, shift: 5,
      layer: layers.handles,
      label: handleLabels[name],
      clamp: (p, which) => {
        if (state.options.mode !== "chord") return p;
        const g = Core.geometry(state);
        if (!g.valid) return p;
        return which === "A"
          ? Core.onCircle(g.E.center, g.E.radius, p)
          : which === "D" ? Core.onCircle(g.F.center, g.F.radius, p) : p;
      },
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p);
        render(which + " moved. ");
      },
    });
    h.node.setAttribute("id", "handle-" + name);
    handles[name] = h;
  }

  function showLabel(name, point, on) {
    labels[name].show(Boolean(on && point));
    if (on && point) labels[name].set(point);
  }

  function statusText(g, prefix) {
    let text = (prefix || "") + Core.describe(state);
    if (!g.valid) return text;
    if (state.options.statement) {
      text += " The dashed lines join A to C and B to D, the two ends on each circle.";
    }
    if (state.options.hint) {
      text += " The dashed lines through the circle centres meet the chords at their midpoints U, V, W and X.";
    }
    return text;
  }

  /** Redraw, speak the result and save the position for the record. */
  function render(prefix) {
    const g = Core.geometry(state);
    for (const name in handles) handles[name].set(state[name]);
    circleE.show(false);
    circleF.show(false);
    pq.show(false); ab.show(false); cd.show(false);
    ac.show(false); bd.show(false); uv.show(false); wx.show(false);
    for (const name in dots) dots[name].show(false);
    for (const name in labels) labels[name].show(false);

    if (g.valid) {
      circleE.set(g.E.center, g.E.radius).show(true);
      circleF.set(g.F.center, g.F.radius).show(true);
      pq.set(state.P, state.Q).show(true);
      ab.set(g.A, g.B).show(true);
      cd.set(g.C, g.D).show(true);
      dots.B.set(g.B).show(true);
      dots.C.set(g.C).show(true);
      dots.E.set(g.E.center).show(true);
      dots.F.set(g.F.center).show(true);
      if (state.options.statement) {
        ac.set(g.A, g.C).show(true);
        bd.set(g.B, g.D).show(true);
      }
      if (state.options.hint) {
        uv.set(g.U, g.V).show(true);
        wx.set(g.W, g.X).show(true);
        for (const name of ["U", "V", "W", "X"]) dots[name].set(g[name]).show(true);
      }
      if (state.options.names) {
        for (const name of ["P", "Q"]) showLabel(name, state[name], true);
        for (const name of ["A", "B", "C", "D"]) showLabel(name, g[name], true);
        showLabel("E", g.E.center, true);
        showLabel("F", g.F.center, true);
        if (state.options.hint) {
          for (const name of ["U", "V", "W", "X"]) showLabel(name, g[name], true);
        }
      }
    }
    statementEl.hidden = !state.options.statement;
    say(statusText(g, prefix), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  const toggles = {
    names: document.getElementById("namesCheck"),
    statement: document.getElementById("statementCheck"),
    hint: document.getElementById("hintCheck"),
  };
  const toggleNotes = { names: "names", statement: "the claim", hint: "the helper lines" };
  for (const key in toggles) {
    const box = toggles[key];
    box.checked = state.options[key];
    box.addEventListener("change", () => {
      state = Core.setOption(state, key, box.checked);
      render((box.checked ? "Showing " : "Hid ") + toggleNotes[key] + ". ");
    });
  }
  const modes = document.querySelectorAll("input[name='adjust-mode']");
  for (const radio of modes) {
    radio.checked = radio.value === state.options.mode;
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      state = Core.setOption(state, "mode", radio.value);
      render(radio.value === "circles"
        ? "Adjusting circles: A and D are free. "
        : "Adjusting the chord: A and D stay on their circles. ");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render("Back to the opening picture. ");
  });

  // SVG colours come from CSS classes, so a theme flip needs no recompute;
  // redrawing anyway keeps the status and saved position in sync.
  board.onTheme(() => render());
  render();
})();

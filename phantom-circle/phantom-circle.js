"use strict";

/*
 * The page for Phantom Circle. All the geometry lives in phantom-circle-core.js;
 * this file only draws it and takes input. Three focusable handles move A and
 * B along the vertical axis and P around the circle; the three buttons swap
 * the applet's Show names / Show statement / Show hint checkboxes. Reset is
 * added here (the Java applet had no reset) and restores the opening picture.
 *
 * The page is an illustration, so there is no win or loss: the first change
 * marks it explored with say(text, "done"). Track.state saves the plain board
 * position for the tutor on every redraw.
 */

(function () {
  const Core = PhantomCircleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    axes: board.layer("axes"),
    circle: board.layer("circle"),
    ghost: board.layer("ghost"),
    lines: board.layer("lines"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's result marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const xAxis = board.line(Core.O, { x: Core.WIDTH - 8, y: Core.O.y }, "axis-line", layers.axes);
  const yAxis = board.line(Core.O, { x: Core.O.x, y: 8 }, "axis-line", layers.axes);
  const kCircle = board.circle(Core.O, 1, "main-circle", layers.circle);
  const phantom = board.circle(Core.O, 1, "phantom-circle", layers.ghost);

  const apLine = board.line(state.P, state.A, "ap-line", layers.lines);
  const bqLine = board.line(state.B, Core.O, "draw-line", layers.lines);
  const poLine = board.line(state.P, Core.O, "draw-line", layers.lines);
  const bpLine = board.line(state.B, state.P, "guide-line", layers.lines);

  const rightO = board.rightAngle(Core.O, Core.O, state.B, 12, "right-mark", layers.marks);
  const rightP = board.rightAngle(state.P, state.B, state.P, 12, "right-mark", layers.marks);
  const arcQ = board.angleArc(Core.O, state.B, state.P, 20, "angle-mark", layers.marks);
  const arcO = board.angleArc(Core.O, state.B, state.P, 24, "angle-mark", layers.marks);

  const oDot = board.point(Core.O, "ghost-dot", 5, layers.dots);
  const qDot = board.point(Core.O, "ghost-dot", 5, layers.dots);
  const cDot = board.point(Core.O, "center-dot", 4, layers.dots);

  const labelOffsets = {
    A: [-18, -9], B: [-18, -9], P: [10, -8], Q: [9, -8], O: [9, 17], C: [9, -8],
  };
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
      cls: "geom-handle " + (name === "P" ? "circle-handle" : "axis-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => {
        if (name !== "P") {
          return { x: Core.O.x, y: Geom.clamp(q.y, Core.EDGE, Core.HEIGHT - Core.EDGE) };
        }
        const k = Core.circleOf(state);
        return k && k.r ? Core.onCircle(q, k) || state.P : state.P;
      },
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const buttons = {
    names: document.getElementById("namesBtn"),
    statement: document.getElementById("statementBtn"),
    hint: document.getElementById("hintBtn"),
  };

  function visible(p) {
    return Core.finite(p) && p.x >= -2 && p.x <= Core.WIDTH + 2 &&
      p.y >= -2 && p.y <= Core.HEIGHT + 2;
  }

  function draw() {
    const g = Core.compute(state);
    const show = state.show;

    const Q = g.qOk ? g.Q : Core.O;
    const ghostOk = g.qOk && !g.degenerate &&
      Core.finite(g.phantom.center) && Number.isFinite(g.phantom.r);
    kCircle.set(g.circle.center, g.circle.r);
    apLine.set(state.P, state.A);
    bqLine.set(state.B, Q).show(g.qOk);
    poLine.set(state.P, Core.O);
    bpLine.set(state.B, state.P).show(show.hint);

    phantom.set(ghostOk ? g.phantom.center : Core.O, ghostOk ? g.phantom.r : 1)
      .show(show.hint && ghostOk);
    rightO.set(Core.O, Q, state.B, 12).show(show.hint && g.qOk);
    rightP.set(state.P, Q, state.B, 12).show(show.hint && g.qOk);
    arcQ.set(Q, state.B, state.P, 20).show(show.statement && g.qOk);
    arcO.set(Core.O, state.B, state.P, 24).show(show.statement && g.qOk);

    oDot.show(true);
    qDot.set(Q).show(g.qOk && visible(g.Q));
    cDot.set(ghostOk ? g.C : Core.O).show(show.hint && ghostOk && visible(g.C));

    for (const name of ["A", "B", "P"]) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(show.names);
    }
    labels.Q.set(Q).show(show.names && g.qOk && visible(g.Q));
    labels.O.set(Core.O).show(show.names);
    labels.C.set(ghostOk ? g.C : Core.O).show(show.names && show.hint && ghostOk && visible(g.C));

    for (const name of Core.TOGGLES) {
      buttons[name].setAttribute("aria-pressed", String(show[name]));
    }
  }

  function statusText() {
    const g = Core.compute(state);
    const r = Core.claims(state);
    if (g.degenerate || !Number.isFinite(r.BQP)) {
      return "P is sitting on A or B, so Q and the phantom circle have disappeared. Move P away along the circle.";
    }
    const degrees = (x) => (x * 180 / Math.PI).toFixed(1);
    const angle = `Angle BQP is ${degrees(r.BQP)}° and angle BOP is ${degrees(r.BOP)}° — the same angle.`;
    if (state.show.statement) return `Statement: ${angle}`;
    if (state.show.hint) {
      return `Hint: B, O, P and Q lie on a circle with BQ as its diameter. ${angle}`;
    }
    return angle;
  }

  /** Redraw, speak the picture and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move keeps the last good picture. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("Put A and B apart before moving them together; P needs a circle to ride on.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.TOGGLES) {
    buttons[name].addEventListener("click", () => apply({ type: "toggle", name }));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening circle; the Show buttons kept their choices."));

  // The classes use site tokens, so a theme flip needs no new colours. Redraw
  // anyway to keep the saved position and keyboard focus in sync.
  board.onTheme(() => draw());
  render();
})();

"use strict";

/*
 * The page for Newton Conics: drawing and input only; the geometry is in
 * newton-conics-core.js. The SVG holds the given line PQ with draggable ends,
 * the two fixed vertices A and B, the two rays turned through the chosen
 * angles (dashed for the originals, solid for the turned ones), their crossing
 * X, and the trail of X while P slides. Every object is made once and only
 * moved on a redraw, so a handle keeps keyboard focus.
 */

(function () {
  const Core = NewtonConicsCore;
  const board = Geom.board(document.getElementById("board"));
  const svg = board.root;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const traceBtn = document.getElementById("traceBtn");
  const namesBtn = document.getElementById("namesBtn");
  const anglesBtn = document.getElementById("anglesBtn");
  const aInput = document.getElementById("angleA");
  const bInput = document.getElementById("angleB");
  const view = board.viewBox;

  let state = Core.start({});
  let checked = false;

  const finite = Core.finite;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  const mid = (s) => Core.pointOnLine(s, 0.5);

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const trailLayer = board.layer("trail");
  const raysLayer = board.layer("rays");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const givenLine = board.line(state.P, state.Q, "given-line", guides);
  const originalA = board.line(state.A, state.P, "generating", guides);
  const originalB = board.line(state.B, state.P, "generating", guides);
  const turnedA = board.line(state.A, state.P, "turned turned-a", raysLayer);
  const turnedB = board.line(state.B, state.P, "turned turned-b", raysLayer);
  const trail = board.el("path", {}, "trail", trailLayer);
  const crossDot = board.point(state.P, "x-dot", 5, marks);
  const arcA = board.angleArc(state.A, state.P, state.P, 26, "angle-arc angle-a", marks);
  const arcB = board.angleArc(state.B, state.P, state.P, 30, "angle-arc angle-b", marks);

  const labels = {
    A: board.label(state.A, "A", "point-label", 10, -10, labelsLayer),
    B: board.label(state.B, "B", "point-label", 10, -10, labelsLayer),
    P: board.label(state.P, "P", "point-label", -18, -12, labelsLayer),
    Q: board.label(state.Q, "Q", "point-label", 10, -12, labelsLayer),
    M: board.label(mid(state), "PQ", "line-label", -10, 20, labelsLayer),
    X: board.label(state.P, "X", "x-label", 10, -10, labelsLayer),
  };

  /**
   * #status is how the player's record learns that this illustration has been
   * explored. There is no win and no loss here: "done" only marks a checked
   * trail, as in the other geometry ports.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state);

    givenLine.set(state.P, state.Q);
    originalA.set(state.A, state.P);
    originalB.set(state.B, state.P);
    turnedA.set(g.rayA.p, g.rayA.q);
    turnedB.set(g.rayB.p, g.rayB.q);

    const pts = state.trace.filter(finite);
    trail.setAttribute("d", pts.length > 1
      ? pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ") : "");

    crossDot.show(finite(g.X));
    if (finite(g.X)) crossDot.set(g.X);
    arcA.show(state.showAngles && finite(g.rayA.q));
    arcB.show(state.showAngles && finite(g.rayB.q));
    if (state.showAngles && finite(g.rayA.q)) arcA.set(state.A, state.P, g.rayA.q, 26);
    if (state.showAngles && finite(g.rayB.q)) arcB.set(state.B, state.P, g.rayB.q, 30);

    const at = {
      A: state.A, B: state.B, P: state.P, Q: state.Q,
      M: mid(state), X: finite(g.X) ? g.X : state.P,
    };
    Object.keys(labels).forEach((name) => {
      labels[name].show(name === "X" ? true : state.names);
      labels[name].set(at[name]);
    });

    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.P.set(state.P);
    handles.Q.set(state.Q);
    handles.M.set(mid(state));

    let text = Core.describe(state);
    if (checked) {
      const v = Core.classify(state);
      if (v.passes && v.kind === "conic") {
        text += " Checked: the crossings lie on a conic through A and B.";
      } else if (v.passes) {
        text += " Checked: with both angles a half turn the crossings stay on line PQ.";
      } else {
        text += " Not enough crossings yet; drag P or press Trace path.";
      }
    }
    say(text, checked && Core.classify(state).passes ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function afterMove(p, who) {
    state = Core.move(state, who, p);
    if (who === "M") {
      state = { ...state, P: inside(state.P), Q: inside(state.Q) };
    }
    checked = false;
    render();
  }

  const labelFor = {
    A: "Vertex A. Drag it, or focus it and use the arrow keys, to move one pencil's centre.",
    B: "Vertex B. Drag it, or focus it and use the arrow keys, to move the other pencil's centre.",
    P: "Point P on line PQ. Drag left or right, or use the left and right arrow keys; its height stays fixed.",
    Q: "Point Q on line PQ. Drag left or right, or use the left and right arrow keys; its height stays fixed.",
    M: "Middle of line PQ. Drag it, or focus it and use the arrow keys, to move the whole line.",
  };
  const opts = (name) => ({
    r: name === "M" ? 6 : 8,
    step: 4, shift: 16,
    layer: handlesLayer,
    label: labelFor[name],
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => inside(p),
    onMove: afterMove,
  });
  const handles = {
    A: board.handle("A", state.A, opts("A")),
    B: board.handle("B", state.B, opts("B")),
    P: board.handle("P", state.P, opts("P")),
    Q: board.handle("Q", state.Q, opts("Q")),
    M: board.handle("M", mid(state), opts("M")),
  };

  function releasePointer() {
    if (!state.dragging) return;
    state = Core.endDrag(state);
    render();
  }
  svg.addEventListener("pointerup", releasePointer);
  svg.addEventListener("pointercancel", releasePointer);
  svg.addEventListener("lostpointercapture", releasePointer);
  svg.addEventListener("keyup", releasePointer);   // arrow keys also finish a drag

  function reset() {
    state = Core.start({});
    aInput.value = String(state.angleA);
    bInput.value = String(state.angleB);
    checked = false;
    render();
    handles.P.node.focus();
  }

  function trace() {
    state = Core.tracePath(state, 72);
    checked = true;
    render();
    traceBtn.focus();
  }

  function toggleFlag(flag, btn, labels) {
    state = Core.setFlag(state, flag, !state[flag]);
    btn.setAttribute("aria-pressed", String(state[flag]));
    btn.textContent = state[flag] ? labels[0] : labels[1];
    render();
  }

  function changeAngles() {
    const a = Core.clampAngle(aInput.value);
    const b = Core.clampAngle(bInput.value);
    aInput.value = String(a);
    bInput.value = String(b);
    state = Core.endDrag(Core.setAngles(state, a, b));
    checked = false;
    render();
  }

  resetBtn.addEventListener("click", reset);
  traceBtn.addEventListener("click", trace);
  namesBtn.addEventListener("click", () => toggleFlag("names", namesBtn, ["Hide names", "Show names"]));
  anglesBtn.addEventListener("click", () => toggleFlag("showAngles", anglesBtn, ["Hide angles", "Show angles"]));
  aInput.addEventListener("input", changeAngles);
  bInput.addEventListener("input", changeAngles);

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "t" || e.key === "T") trace();
    if (e.key === "n" || e.key === "N") toggleFlag("names", namesBtn, ["Hide names", "Show names"]);
    if (e.key === "a" || e.key === "A") toggleFlag("showAngles", anglesBtn, ["Hide angles", "Show angles"]);
  });

  board.onTheme(render);
  render();
})();

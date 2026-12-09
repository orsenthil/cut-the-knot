"use strict";

/*
 * The page for TTTS: drawing and input only. All geometry is in ttts-core.js.
 * The SVG holds the circle on PQ as diameter, the two tangents from C touching
 * at A and B, the tangent at Q, and the three secants from P through A, B and
 * C meeting that tangent at A', B' and C'. P slides horizontally and Q
 * vertically, as in the applet; C is free. The buttons switch the applet's
 * three overlays: names, hint (the right angles) and statement (the two equal
 * halves A'C' and C'B' picked out).
 */

(function () {
  const Core = TttsCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const statementBtn = document.getElementById("statementBtn");
  const board = Geom.board(document.getElementById("board"));

  const guideLayer = board.layer("guides");
  const circleLayer = board.layer("circles");
  const secantLayer = board.layer("secants");
  const hintLayer = board.layer("hints");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start({ width: 400, height: 300 });

  const mainCircle = board.circle(state.P, 1, "main-circle", circleLayer);
  const diameter = board.segment(state.P, state.Q, "diameter", guideLayer);
  const tangentAtQ = board.line(state.Q, state.Q, "tangent-line", guideLayer);
  const tangentA = board.segment(state.C, state.C, "tangent-segment", secantLayer);
  const tangentB = board.segment(state.C, state.C, "tangent-segment", secantLayer);
  const secantA = board.segment(state.P, state.P, "secant", secantLayer);
  const secantB = board.segment(state.P, state.P, "secant", secantLayer);
  const secantC = board.segment(state.P, state.P, "secant", secantLayer);

  const radiusA = board.segment(state.P, state.P, "radius", hintLayer);
  const radiusB = board.segment(state.P, state.P, "radius", hintLayer);
  const angleA = board.rightAngle(state.P, state.P, state.Q, 11, "right-mark", hintLayer);
  const angleB = board.rightAngle(state.P, state.P, state.Q, 11, "right-mark", hintLayer);
  const angleQ = board.rightAngle(state.Q, state.P, state.Q, 11, "right-mark", hintLayer);

  const halfA = board.segment(state.P, state.P, "half", markLayer);
  const halfB = board.segment(state.P, state.P, "half", markLayer);

  const dotA = board.point(state.P, "touch-dot", 4, markLayer);
  const dotB = board.point(state.P, "touch-dot", 4, markLayer);
  const dotAp = board.point(state.P, "prime-dot", 4.5, markLayer);
  const dotBp = board.point(state.P, "prime-dot", 4.5, markLayer);
  const dotCp = board.point(state.P, "mid-dot", 6, markLayer);

  const labelDefs = [
    ["P", -18, -9], ["Q", 10, -9], ["C", 10, -9],
    ["A", -16, -9], ["B", 10, -9],
    ["A'", -20, 16], ["B'", 8, 16], ["C'", 10, -10],
  ];
  const labels = {};
  for (const [name, dx, dy] of labelDefs) {
    labels[name] = board.label(state.P, name, "point-label", dx, dy, labelLayer);
  }

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; this is a demonstration, so a finished exploration is "done".
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** A primed point that can be drawn: finite and not the applet's sentinel. */
  function drawable(p) {
    return Core.finite(p) && Math.abs(p.y + 10000) > 1;
  }

  function setSegment(shape, p, q, on) {
    if (on) shape.set(p, q);
    shape.show(!!on);
  }

  function onMove(point, name) {
    state = Core.movePoint(state, name, point);
    render();
  }

  function spoken(p) {
    return "at " + Math.round(p.x) + ", " + Math.round(p.y) + " in board units";
  }

  const handles = {
    P: board.handle("P", state.P, {
      r: 8, step: 2, shift: 10, layer: handleLayer, onMove,
      clamp: (q) => ({ x: Geom.clamp(q.x, Core.PAD, state.width - Core.PAD), y: state.P.y }),
      label: "Point P, one end of the diameter. Drag it left or right, or focus it and use the arrow keys",
      describe: spoken,
    }),
    Q: board.handle("Q", state.Q, {
      r: 8, step: 2, shift: 10, layer: handleLayer, onMove,
      clamp: (q) => ({ x: state.Q.x, y: Geom.clamp(q.y, Core.PAD, state.height - Core.PAD) }),
      label: "Point Q, the other end of the diameter. Drag it up or down, or focus it and use the arrow keys",
      describe: spoken,
    }),
    C: board.handle("C", state.C, {
      r: 8, step: 2, shift: 10, layer: handleLayer, onMove,
      clamp: (q) => Core.clampPoint(q),
      label: "Point C, where the two tangents meet. Drag it, or focus it and use the arrow keys to move it",
      describe: spoken,
    }),
  };

  function render() {
    const g = Core.compute(state);
    const opts = state.options;
    const ok = g.ok;

    handles.P.set(state.P);
    handles.Q.set(state.Q);
    handles.C.set(state.C);

    mainCircle.set(g.centre, g.radius);
    diameter.set(state.P, state.Q);
    tangentAtQ.set(state.Q, g.L);

    setSegment(tangentA, state.C, g.A, ok);
    setSegment(tangentB, state.C, g.B, ok);
    setSegment(secantA, state.P, g.Ap, ok && drawable(g.Ap));
    setSegment(secantB, state.P, g.Bp, ok && drawable(g.Bp));
    setSegment(secantC, state.P, g.Cp, ok && drawable(g.Cp));

    const hintOn = !!opts.hint && ok;
    setSegment(radiusA, g.centre, g.A, hintOn);
    setSegment(radiusB, g.centre, g.B, hintOn);
    if (hintOn) {
      angleA.set(g.A, g.centre, state.C, 11);
      angleB.set(g.B, g.centre, state.C, 11);
      angleQ.set(state.Q, state.P, g.L, 11);
    }
    angleA.show(hintOn);
    angleB.show(hintOn);
    angleQ.show(hintOn);

    const statementOn = !!opts.statement && ok &&
      drawable(g.Ap) && drawable(g.Bp) && drawable(g.Cp);
    setSegment(halfA, g.Ap, g.Cp, statementOn);
    setSegment(halfB, g.Cp, g.Bp, statementOn);

    dotA.set(g.A); dotA.show(ok);
    dotB.set(g.B); dotB.show(ok);
    dotAp.set(g.Ap); dotAp.show(ok && drawable(g.Ap));
    dotBp.set(g.Bp); dotBp.show(ok && drawable(g.Bp));
    dotCp.set(g.Cp); dotCp.show(ok && drawable(g.Cp));

    const named = !!opts.names;
    const primedOk = ok && drawable(g.Ap) && drawable(g.Bp) && drawable(g.Cp);
    const labelPoints = {
      P: state.P, Q: state.Q, C: state.C,
      A: g.A, B: g.B, "A'": g.Ap, "B'": g.Bp, "C'": g.Cp,
    };
    for (const name of Object.keys(labels)) {
      const on = named && (name === "P" || name === "Q" || name === "C" ||
        ((name === "A" || name === "B") ? ok : primedOk));
      if (on) labels[name].set(labelPoints[name]);
      labels[name].show(on);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state, g));
  }

  function setButton(button, name) {
    button.addEventListener("click", () => {
      state = Core.setOption(state, name, !state.options[name]);
      button.setAttribute("aria-pressed", String(state.options[name]));
      render();
    });
    button.setAttribute("aria-pressed", String(state.options[name]));
  }

  newBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });
  setButton(namesBtn, "names");
  setButton(hintBtn, "hint");
  setButton(statementBtn, "statement");

  board.onTheme(() => render());
  render();
})();

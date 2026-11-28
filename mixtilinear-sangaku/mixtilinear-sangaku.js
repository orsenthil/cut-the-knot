"use strict";

/*
 * The page for Mixtilinear Sangaku: drawing and input only. Every rule and
 * every geometric construction lives in mixtilinear-sangaku-core.js.
 *
 * BC is the diameter, A is the one draggable point on the circle, and the
 * small circle touches the two sides through A and the big circle from
 * inside. The board also shows the incircle's centre and the contact chord
 * D-E when "Show hint" is ticked. Shapes are created once and re-set on each
 * redraw, so the keyboard focus stays on A after every arrow-key move.
 */

(function () {
  const Core = MixtilinearSangakuCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const hintChk = document.getElementById("hintChk");
  const namesChk = document.getElementById("namesChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const INITIAL = Core.start({});
  let state = { ...INITIAL };

  const [guides, circles, hints, dots, labels, handleLayer] =
    ["guides", "circles", "hints", "dots", "labels", "handles"].map((n) => board.layer(n));

  const tri = board.polygon([INITIAL.A, INITIAL.B, INITIAL.C], "tri", guides);
  const circum = board.circle(INITIAL.B, 1, "circum", guides);
  const blueIncircle = board.circle(INITIAL.A, 1, "blue-incircle", guides);
  const small = board.circle(INITIAL.A, 1, "small-circle", circles);
  const centreLine = board.line(INITIAL.A, INITIAL.A, "centre-line", hints);
  const chord = board.segment(INITIAL.A, INITIAL.A, "contact-chord", hints);
  const radiusD = board.segment(INITIAL.A, INITIAL.A, "hint-radius", hints);
  const radiusE = board.segment(INITIAL.A, INITIAL.A, "hint-radius", hints);
  const iDot = board.point(INITIAL.A, "incenter-dot", 3.5, dots);
  const kDot = board.point(INITIAL.A, "centre-dot", 4.5, dots);
  const dDot = board.point(INITIAL.A, "contact-dot", 3.5, dots);
  const eDot = board.point(INITIAL.A, "contact-dot", 3.5, dots);

  const labelsById = {};
  ["A", "B", "C", "I", "K", "D", "E"].forEach((key) => {
    labelsById[key] = board.label(INITIAL.A, key, "point-label", 7, -7, labels);
  });

  /** The shared status line. This illustration has no win, loss or finish. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function placeLabel(key, p, text, dx, dy) {
    const label = labelsById[key];
    if (p) {
      label.show(true);
      label.set(p, text, dx, dy);
    } else label.show(false);
  }

  function render() {
    const fig = Core.figure(state);
    const hint = !!state.showHint && fig.valid;
    const names = !!state.showNames;
    const K = fig.mixtilinear ? fig.mixtilinear.center : null;

    tri.set([state.A, state.B, state.C]);
    circum.show(true).set(fig.circle.center, fig.circle.radius);
    blueIncircle.show(!!fig.drawnIncircle)
      .set(fig.drawnIncircle ? fig.drawnIncircle.center : state.A,
        fig.drawnIncircle ? fig.drawnIncircle.radius : 1);
    small.show(fig.valid).set(K || state.A, fig.mixtilinear ? fig.mixtilinear.radius : 1);
    centreLine.show(fig.valid).set(state.A, K || state.A);
    chord.show(hint).set(fig.D || state.A, fig.E || state.A);
    radiusD.show(hint).set(K || state.A, fig.D || state.A);
    radiusE.show(hint).set(K || state.A, fig.E || state.A);

    iDot.show(!!fig.incenter).set(fig.incenter || state.A);
    kDot.show(hint).set(K || state.A);
    dDot.show(hint).set(fig.D || state.A);
    eDot.show(hint).set(fig.E || state.A);

    placeLabel("A", names ? state.A : null, "A", 8, -8);
    placeLabel("B", names ? state.B : null, "B", -16, 16);
    placeLabel("C", names ? state.C : null, "C", 8, 16);
    placeLabel("I", names ? fig.incenter : null, "I", 7, -8);
    placeLabel("K", names && K ? K : null, "K", 8, -8);
    placeLabel("D", names ? fig.D : null, "D", -16, -8);
    placeLabel("E", names ? fig.E : null, "E", 8, -8);

    handleA.set(state.A);

    let report;
    if (!fig.valid) {
      report = "Move A away from the ends of the diameter to see both circles.";
    } else {
      const r = fig.inradius, r1 = fig.mixtilinear.radius;
      report = `Small circle ${r1.toFixed(1)}, incircle ${r.toFixed(1)}: ` +
        `small / incircle = ${fig.ratio.toFixed(3)}. ` +
        `The two legs minus the diameter are ${fig.legsMinusDiameter.toFixed(1)}.`;
      if (hint) report += " The dashed chord joins the two touching points and passes through I.";
      else report += " Tick hint to see those touching points.";
    }
    say(report);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function update(p) {
    const next = Core.move(state, { point: "A", x: p.x, y: p.y });
    if (next) {
      state = next;
      render();
    }
  }

  const handleA = board.handle("A", state.A, {
    r: 15, step: 3, shift: 12, layer: handleLayer,
    label: "Point A on the circle. Drag it, or focus it and use the arrow keys to slide it round the circle.",
    clamp: (q) => Core.projectA(state, q),
    onMove: (p) => update(p),
  });

  resetBtn.addEventListener("click", () => {
    state = { ...INITIAL, showNames: namesChk.checked, showHint: hintChk.checked };
    render();
  });
  namesChk.addEventListener("change", () => {
    state = { ...state, showNames: namesChk.checked };
    render();
  });
  hintChk.addEventListener("change", () => {
    state = { ...state, showHint: hintChk.checked };
    render();
  });

  board.onTheme(() => render());
  render();
})();

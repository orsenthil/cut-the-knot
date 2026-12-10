"use strict";

/*
 * Constructible — the drawing and input, with all the lengths and geometry
 * in constructible-core.js.  The board shows the two axes and one semicircle
 * per step (south, west, north, east, ...), each labelled at its outer end
 * while labels fit.  The controls are the applet's own: steppers and a
 * typed field for n (2 to 124, starting at 5), a Show labels box, and
 * steppers and a typed field for the accuracy exponent (0 to 5, starting
 * at 2, so labels are rounded to hundredths).  Buttons and number fields
 * give mouse, touch and keyboard play; the number fields take arrow keys
 * and Enter as well as typing.
 */

(function () {
  const Core = ConstructibleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nLess = document.getElementById("nLess");
  const nMore = document.getElementById("nMore");
  const accInput = document.getElementById("accInput");
  const accLess = document.getElementById("accLess");
  const accMore = document.getElementById("accMore");
  const labelsBox = document.getElementById("labelsBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: axes, then arcs, then their labels. */
  const axesLayer = board.layer("axes");
  const arcsLayer = board.layer("arcs");
  const labelsLayer = board.layer("labels");

  const origin = Core.CENTER;
  const horiz = board.segment(Core.point(0, origin.y), Core.point(Core.VIEW.width, origin.y), "axis", axesLayer);
  const vert = board.segment(Core.point(origin.x, 0), Core.point(origin.x, Core.VIEW.height), "axis", axesLayer);

  // One arc and one label per possible step (n runs to 124); unused ones hide.
  const arcs = [];
  const labels = [];
  for (let i = 0; i < Core.MAX_N; i++) {
    arcs.push(board.arc(origin, 1, 0, Math.PI, "arc", arcsLayer));
    labels.push(board.label(origin, "", "arc-label", 0, 0, labelsLayer));
    arcs[i].show(false);
    labels[i].show(false);
  }

  /** `#status` is how the player's record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);

    horiz.set(g.horizontal[0], g.horizontal[1]);
    vert.set(g.vertical[0], g.vertical[1]);

    for (let i = 0; i < arcs.length; i++) {
      if (i < g.arcs.length) {
        const a = g.arcs[i];
        arcs[i].set(a.centre, a.radius, a.startAngle, a.endAngle);
        arcs[i].show(true);
        labels[i].set(a.labelAt, Core.formatLabel(a.d, state.accuracyExp), 0, 0);
        labels[i].show(g.labelsVisible);
      } else {
        arcs[i].show(false);
        labels[i].show(false);
      }
    }

    // Reflect the position in the controls; at the ends of each range the
    // matching stepper switches off, just as in the applet's panel.
    nInput.value = String(state.n);
    accInput.value = String(state.accuracyExp);
    labelsBox.checked = state.labels;
    nLess.disabled = state.n <= Core.MIN_N;
    nMore.disabled = state.n >= Core.MAX_N;
    accLess.disabled = state.accuracyExp <= Core.MIN_ACC_EXP;
    accMore.disabled = state.accuracyExp >= Core.MAX_ACC_EXP;

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        n: state.n,
        accuracyExp: state.accuracyExp,
        labels: state.labels,
        labelsVisible: g.labelsVisible,
        lastStep: g.lastStep,
        value: g.value,
      });
    }
  }

  function commitField(input, name, lo, hi) {
    const text = input.value.trim();
    const value = text === "" ? NaN : Number(text);
    if (Number.isInteger(value) && value >= lo && value <= hi) {
      const next = Core.setOption(state, name, value);
      if (next !== state) {
        state = next;
        render();
        return;
      }
    }
    // Anything else (empty, fractional, out of range) reverts to the value
    // already in the picture.
    render();
  }

  function wireField(input, name, lo, hi) {
    // A valid typed value takes hold at once; an unfinished or out-of-range
    // entry is left alone until the field is finished with.
    input.addEventListener("input", () => {
      const value = Number(input.value);
      if (Number.isInteger(value) && value >= lo && value <= hi) {
        const next = Core.setOption(state, name, value);
        if (next !== state) {
          state = next;
          render();
        }
      }
    });
    input.addEventListener("change", () => commitField(input, name, lo, hi));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitField(input, name, lo, hi);
      }
    });
  }

  wireField(nInput, "n", Core.MIN_N, Core.MAX_N);
  wireField(accInput, "accuracyExp", Core.MIN_ACC_EXP, Core.MAX_ACC_EXP);

  nLess.addEventListener("click", () => { state = Core.changeN(state, -1); render(); });
  nMore.addEventListener("click", () => { state = Core.changeN(state, 1); render(); });
  accLess.addEventListener("click", () => { state = Core.changeAccuracy(state, -1); render(); });
  accMore.addEventListener("click", () => { state = Core.changeAccuracy(state, 1); render(); });
  labelsBox.addEventListener("change", () => {
    state = Core.setOption(state, "labels", labelsBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();

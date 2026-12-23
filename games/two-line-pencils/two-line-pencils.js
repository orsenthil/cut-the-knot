"use strict";

/*
 * The page for Two Line Pencils: drawing and input only; the geometry is in
 * two-line-pencils-core.js. An SVG holds two pencils of lines through two
 * draggable vertices, with the crossing of every matched pair highlighted, and
 * the controls carry the applet's options: Circle or Hyperbola, the number of
 * lines (5 to 200) and the shift (-40 to 60). Nothing is won or lost: the
 * picture is the whole point, so the status line reports what it shows.
 */

(function () {
  const Core = TwoLinePencilsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const shiftInput = document.getElementById("shiftInput");
  const nValue = document.getElementById("nValue");
  const shiftValue = document.getElementById("shiftValue");
  const modeInputs = Array.from(document.querySelectorAll('input[name="mode"]'));
  const resetBtn = document.getElementById("resetBtn");

  const MAX = Core.LIMITS.n[1];

  let state = Core.start();
  let explored = false;

  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const handlesLayer = board.layer("handles");

  /* Made once and updated in place: a handle keeps focus across a redraw. */
  const leftLines = [];
  const rightLines = [];
  const dots = [];
  for (let i = 0; i < MAX; i++) {
    leftLines.push(board.line({ x: 0, y: 0 }, { x: 0, y: 0 }, "pencil pencil-left", linesLayer));
    rightLines.push(board.line({ x: 0, y: 0 }, { x: 0, y: 0 }, "pencil pencil-right", linesLayer));
    dots.push(board.point({ x: 0, y: 0 }, "cross-dot", 4, dotsLayer));
  }
  const focusDots = [
    board.point({ x: 0, y: 0 }, "focus-dot", 4.5, dotsLayer),
    board.point({ x: 0, y: 0 }, "focus-dot", 4.5, dotsLayer),
  ];
  const focusLabels = [
    board.label({ x: 0, y: 0 }, "F\u2081", "focus-label", 13, -13, dotsLayer),
    board.label({ x: 0, y: 0 }, "F\u2082", "focus-label", 13, -13, dotsLayer),
  ];

  /**
   * Shows a line under the picture. "done" is used once the picture has been
   * played with; it is also how the record learns that this demo was explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const pairs = Core.pairs(state);
    const F = Core.foci(state);
    let shown = 0;
    for (let i = 0; i < MAX; i++) {
      const pair = pairs[i];
      if (pair) {
        leftLines[i].show(true).set(pair.left.from, pair.left.to);
        rightLines[i].show(true).set(pair.right.from, pair.right.to);
        if (Core.isPoint(pair.point)) {
          dots[i].show(true).set(pair.point);
          shown++;
        } else {
          dots[i].show(false);
        }
      } else {
        leftLines[i].show(false);
        rightLines[i].show(false);
        dots[i].show(false);
      }
    }
    for (let i = 0; i < 2; i++) {
      focusDots[i].set(F[i]);
      focusLabels[i].set(F[i]);
      handles[i].set(F[i]);
    }
    nValue.textContent = String(state.n);
    shiftValue.textContent = String(state.shift);

    const curve = state.mode === "circle" ? "circle" : "hyperbola";
    const flattened = state.mode === "hyperbola" &&
      (((2 * state.shift) % state.n) + state.n) % state.n === 0;
    if (!shown) {
      say("Every matched pair is parallel here, so nothing lights up. Move the shift away from a whole number of half turns.", null);
    } else if (flattened) {
      say(`${shown} matching pairs meet, but here the hyperbola has flattened into two straight lines.`, explored ? "done" : null);
    } else {
      const few = shown < state.n ? ` (${state.n - shown} pair${state.n - shown === 1 ? "" : "s"} parallel)` : "";
      say(`${shown} matching pairs meet${few}, and every crossing lies on one ${curve}.`, explored ? "done" : null);
    }

    // The position, for the player's record and the tutor, in board units.
    if (window.Track) {
      window.Track.state({
        mode: state.mode,
        n: state.n,
        shift: state.shift,
        left: state.left,
        right: state.right,
      });
    }
  }

  const focusY = () => state.height / 2;
  const side = (name) => (name === "F1" ? "left" : "right");

  /* Both vertices stay on the centre line, in order, a gap apart. */
  const clampFocus = (point, name) => {
    const moved = Core.moveFocus(state, side(name), point.x);
    return { x: moved[side(name)], y: focusY() };
  };

  const dragFocus = (point, name) => {
    state = Core.moveFocus(state, side(name), point.x);
    explored = true;
    render();
  };

  const handles = [
    board.handle("F1", { x: state.left, y: state.height / 2 }, {
      r: 14, step: 4, shift: 20, layer: handlesLayer,
      label: "Left pencil vertex",
      describe: (p) => `At x ${Math.round(p.x)} on the centre line; drag it or use the arrow keys.`,
      clamp: clampFocus,
      onMove: dragFocus,
    }),
    board.handle("F2", { x: state.right, y: state.height / 2 }, {
      r: 14, step: 4, shift: 20, layer: handlesLayer,
      label: "Right pencil vertex",
      describe: (p) => `At x ${Math.round(p.x)} on the centre line; drag it or use the arrow keys.`,
      clamp: clampFocus,
      onMove: dragFocus,
    }),
  ];

  nInput.addEventListener("input", () => {
    state = Core.normal({ ...state, n: Number(nInput.value) });
    explored = true;
    render();
  });
  shiftInput.addEventListener("input", () => {
    state = Core.normal({ ...state, shift: Number(shiftInput.value) });
    explored = true;
    render();
  });
  for (const input of modeInputs) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.normal({ ...state, mode: input.value });
      explored = true;
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    for (const input of modeInputs) input.checked = input.value === state.mode;
    nInput.value = String(state.n);
    shiftInput.value = String(state.shift);
    render();
  });

  render();
})();

"use strict";

/*
 * The page for Orthic Mirror In Circle: drawing and input only; all the
 * geometry is in orthic-mirror-in-circle-core.js.  A 400 by 300 SVG board holds
 * the circle, the vertical diameter CP, the two horizontal chords and the
 * lines through X.  Only O, P, Q and R can be dragged (the applet fixes their
 * x coordinate, so they slide vertically); focus a handle and use the arrow
 * keys for the same move.  The two checkboxes are the applet's "hint" and
 * "names" options.
 */

(function () {
  const Core = OrthicMirrorInCircleCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const circleLayer = board.layer("circle");
  const shapes = board.layer("shapes");
  const hintLayer = board.layer("hint");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let last = Core.compute(state); // the applet keeps the last picture when a drag is invalid

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Build every object once; each redraw only updates attributes, so a
  // focused handle keeps its focus when the picture changes.
  const circle = board.circle(state.O, 1, "main-circle", circleLayer);
  const diameter = board.segment(state.P, state.C || state.P, "diameter", shapes);
  const chordR = board.segment(state.P, state.P, "chord", shapes);
  const chordQ = board.segment(state.P, state.P, "chord-highlight", shapes);
  const secantSV = board.segment(state.P, state.P, "secant", shapes);
  const secantUT = board.segment(state.P, state.P, "secant", shapes);
  const lineCX = board.segment(state.P, state.P, "concurrency", shapes);
  const linePX = board.segment(state.P, state.P, "concurrency", shapes);
  const hintPT = board.segment(state.P, state.P, "hint-line", hintLayer);
  const hintVC = board.segment(state.P, state.P, "hint-line", hintLayer);
  const rightV = board.rightAngle(state.P, state.P, state.P, 12, "right-angle", hintLayer);
  const rightT = board.rightAngle(state.P, state.P, state.P, 12, "right-angle", hintLayer);
  const arcQ = board.angleArc(state.P, state.P, state.P, 20, "angle-arc", hintLayer);
  const arcS = board.angleArc(state.P, state.P, state.P, 24, "angle-arc", hintLayer);
  const arcT = board.angleArc(state.P, state.P, state.P, 30, "angle-arc", hintLayer);

  const dotNames = ["K", "N", "S", "T", "U", "V", "X", "C"];
  const dotsBy = {};
  for (const name of dotNames) dotsBy[name] = board.point(state.P, name === "X" ? "key-dot" : "aux-dot", 3.5, dots);

  const shown = ["O", "P", "Q", "R", "S", "T", "U", "V", "K", "N", "C", "X"];
  const offsets = {
    O: [7, 17], P: [7, -8], Q: [7, -8], R: [7, 17], C: [7, 17],
    S: [-19, -9], T: [8, -9], U: [-19, -9], V: [8, -9],
    K: [-19, -9], N: [8, -9], X: [8, -9],
  };
  const labelsBy = {};
  for (const name of shown) {
    const [dx, dy] = offsets[name];
    labelsBy[name] = board.label(state.P, name, "point-label", dx, dy, labels);
  }

  const names = ["O", "P", "Q", "R"];
  const handles = {};
  for (const name of names) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: `Point ${name} on the diameter. Drag it up or down, or focus it and use the arrow keys`,
      describe: (p) => `${name} at height ${Math.round(p.y)}`,
      clamp: (q, which) => Core.clampPoint(state, which, q),
      onMove: (p, which) => {
        state = Core.move(state, which, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const fresh = Core.compute(state);
    if (fresh) last = fresh;
    const f = last;

    circle.set(f.circle.c, f.circle.r);
    diameter.set(f.P, f.C);
    chordR.set(f.S, f.T);
    chordQ.set(f.K, f.X);
    secantSV.set(f.S, f.V);
    secantUT.set(f.U, f.T);
    lineCX.set(f.C, f.X);
    linePX.set(f.P, f.X);

    hintPT.set(f.P, f.T);
    hintVC.set(f.V, f.C);
    rightV.set(f.V, f.C, f.X, 12);
    rightT.set(f.T, f.P, f.X, 12);
    arcQ.set(f.Q, f.V, f.T, 20);
    arcS.set(f.S, f.Q, f.T, 24);
    arcT.set(f.T, f.Q, f.S, 30);

    for (const name of dotNames) dotsBy[name].set(f[name] || f.P);
    for (const name of shown) {
      const [dx, dy] = offsets[name];
      labelsBy[name].set(f[name] || f.P, name, dx, dy);
    }
    for (const name of names) handles[name].set(state[name]);

    for (const obj of [hintPT, hintVC, rightV, rightT, arcQ, arcS, arcT]) obj.show(state.showHint);
    for (const name of shown) labelsBy[name].show(state.showNames);

    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    say(Core.describe(state, fresh));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  namesBox.addEventListener("change", () => {
    state = Core.option(state, "showNames", namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.option(state, "showHint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();

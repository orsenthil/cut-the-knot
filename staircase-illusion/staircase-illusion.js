"use strict";

/*
 * Staircase Illusion - the page.
 *
 * The geometry lives in staircase-illusion-core.js; this file draws it with
 * Geom and wires the six sliders, the step spinner and the three shading
 * choices. Nothing is won or lost: changing anything marks the picture
 * explored, and the status line says what is on screen.
 */
(() => {
  const Core = StaircaseIllusionCore;
  const board = Geom.board(document.getElementById("board"));
  const view = board.viewBox;
  const layer = board.layer("faces");
  const statusEl = document.getElementById("status");

  const sliders = {};
  for (const name of Core.SLIDERS) {
    sliders[name] = {
      input: document.getElementById(name.toLowerCase() + "Input"),
      out: document.getElementById(name.toLowerCase() + "Out"),
    };
  }
  const nInput = document.getElementById("nInput");
  const shades = [0, 1, 2].map((i) => document.getElementById("shade" + i));
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  const pool = [];

  /** Show a line under the board. "done" is used when the picture is explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const L = Core.layout(state, view.width, view.height);
    let used = 0;
    for (const q of L.quads) {
      let face = pool[used];
      if (!face) {
        face = board.polygon(q.points, "face", layer);
        pool.push(face);
      }
      face.node.setAttribute("class", "face " + q.tone);
      face.set(q.points);
      face.show(true);
      used++;
    }
    for (let i = used; i < pool.length; i++) pool[i].show(false);

    for (const name of Core.SLIDERS) {
      const v = state[name];
      sliders[name].input.value = String(Math.round(v * 100));
      sliders[name].out.textContent = v.toFixed(2);
    }
    nInput.value = String(state.N);
    shades[state.shade].checked = true;

    say(Core.describe(state, view.width, view.height), Core.result(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const name of Core.SLIDERS) {
    sliders[name].input.addEventListener("input", () => {
      state = Core.withOption(state, name, Number(sliders[name].input.value) / 100);
      render();
    });
  }
  nInput.addEventListener("input", () => {
    state = Core.withOption(state, "N", Number(nInput.value));
    render();
  });
  shades.forEach((input, i) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.withOption(state, "shade", i);
      render();
    });
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  render();
})();

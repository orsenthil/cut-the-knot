"use strict";

/*
 * The page for Sine Illusion: drawing and input only; the arithmetic lives in
 * sine-illusion-core.js. The stage is a 500x330 SVG, the applet's canvas, and
 * the three sliders stand for its three unlabelled scrollbars. All the lines
 * are one path, drawn once per change; its colour is a CSS class, so it
 * follows the theme by itself.
 */

(function () {
  const Core = SineIllusionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const inputs = {};
  const outputs = {};
  for (const name of Core.NAMES) {
    inputs[name] = document.getElementById(name + "Input");
    outputs[name] = document.getElementById(name + "Out");
  }

  let state = Core.start();

  const lines = board.el("path", null, "bars", board.layer("bars"));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose");
    // Left in place while it still applies: the record watches for it arriving.
    statusEl.classList.toggle("done", kind === "done");
  }

  /** What the picture shows, in words. */
  function describe(d) {
    if (d.lineLength === 0) {
      return d.flat
        ? "The lines have no length, and the wave is level: only a flat row of dots is left."
        : "The lines have no length: only dots are left, tracing the wave. Make the lines longer.";
    }
    const all = `${d.lines.length} upright lines, each ${d.lineLength} units long`;
    if (d.cut > 0) {
      return `${all}. But ${d.cut} of them run off the picture, so the parts you can see are not all equal: ` +
        `from ${d.shortestVisible} to ${d.longestVisible} units.`;
    }
    if (d.flat) return `${all}, in a level band. Here they look equal, as they are.`;
    if (d.narrowest > 0.97) return `${all}. The wave is so gentle that there is hardly any illusion.`;
    const turned = d.amplitude < 0 ? " The wave is now upside down." : "";
    return `${all}. Do the ones at the top and bottom of the wave look longer than the ones on the slopes?${turned}`;
  }

  /** One segment per line; a line of no length still shows as a dot. */
  function path(d) {
    return d.lines.map((l) => {
      const dot = l.y1 === l.y2 ? 0.5 : 0;
      return `M${l.x + 0.5} ${l.y1 - dot}V${l.y2 + dot}`;
    }).join("");
  }

  function render() {
    const d = Core.compute(state);
    lines.setAttribute("d", path(d));
    for (const name of Core.NAMES) {
      inputs[name].value = String(state[name]);
      outputs[name].textContent = String(state[name]);
    }
    say(describe(d), Core.result(state));

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        length: state.length, margin: state.margin, spacing: state.spacing,
        moves: state.moves, explored: state.explored,
        lines: d.lines.length, lineLength: d.lineLength,
        waveHeight: Math.round(d.amplitude * 100) / 100,
        cut: d.cut, shortestVisible: d.shortestVisible, longestVisible: d.longestVisible,
      });
    }
  }

  for (const name of Core.NAMES) {
    inputs[name].min = String(Core.RANGES[name].min);
    inputs[name].max = String(Core.RANGES[name].max);
    inputs[name].addEventListener("input", () => {
      state = Core.withSetting(state, name, inputs[name].value);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    const { moves, explored } = state;
    state = { ...Core.start(), moves, explored };
    render();
  });

  board.onTheme(render);
  render();
})();

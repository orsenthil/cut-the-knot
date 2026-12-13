"use strict";

/*
 * Shimmer Illusion - the page: drawing and input only. The pattern itself is
 * in simmer-core.js. This file turns the core's list of fills and lines into
 * SVG: one <rect> per fill and one <path> per run of same-coloured lines, kept
 * in the applet's painting order, so a later square covers an earlier one's
 * overhang exactly as it did in Java. Colours come from CSS classes over the
 * site's theme tokens, so light and dark need no redraw code.
 */

(() => {
  const Core = SimmerCore;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const board = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("reset");
  const squaresBox = document.getElementById("squares");

  const SLIDERS = ["nLines", "lineWidth", "dist", "nToSkip", "sqWidth"];
  const inputs = {};
  const outputs = {};
  for (const key of SLIDERS) {
    inputs[key] = document.getElementById(key);
    outputs[key] = document.getElementById(`${key}Val`);
  }

  let params = Core.start();

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; those three classes are also how the player's record learns that
   * a play has ended (assets/progress.js). An illustration never ends, so the
   * description here has no kind.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const frag = document.createDocumentFragment();
    let path = null;
    let d = "";
    let role = null;
    let lines = 0;
    const flush = () => {
      if (!path) return;
      path.setAttribute("d", d);
      frag.appendChild(path);
      path = null;
      d = "";
    };

    for (const op of Core.ops(params, Core.CANVAS.width, Core.CANVAS.height)) {
      if (op.t === "f") {
        flush();
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("class", "sim-fill");
        rect.setAttribute("x", op.x);
        rect.setAttribute("y", op.y);
        rect.setAttribute("width", op.w);
        rect.setAttribute("height", op.h);
        frag.appendChild(rect);
        continue;
      }
      if (!path || op.role !== role) {
        flush();
        role = op.role;
        path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("class", `sim-line sim-${role}`);
      }
      d += `M${op.x1} ${op.y1}L${op.x2} ${op.y2}`;
      lines++;
    }
    flush();
    board.replaceChildren(frag);

    for (const key of SLIDERS) {
      outputs[key].textContent = String(params[key]);
      inputs[key].value = String(params[key]);
    }
    inputs.sqWidth.disabled = !params.squares;
    squaresBox.checked = params.squares;

    board.setAttribute(
      "aria-label",
      `A shimmering pattern of ${params.nLines} nested squares, ${lines} straight lines in all, ` +
        `striped at 45 degrees with a stripe every ${Core.stripeGap(params)} units` +
        `${params.squares ? ", with a thin square outline inside each one" : ""}. ` +
        "Neighbouring squares stripe in opposite directions.",
    );
    say(
      `${params.nLines} nested square${params.nLines === 1 ? "" : "s"} · a stripe every ${Core.stripeGap(params)} units · ` +
        `${lines} lines${params.squares ? " · outlines on" : ""}`,
    );

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(params);
  }

  for (const key of SLIDERS) {
    inputs[key].addEventListener("input", () => {
      params = Core.set(params, key, inputs[key].value);
      render();
    });
  }
  squaresBox.addEventListener("change", () => {
    params = Core.set(params, "squares", squaresBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    params = Core.start();
    render();
    inputs.nLines.focus();
  });

  render();
})();

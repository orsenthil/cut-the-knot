"use strict";

/*
 * Müller-Lyer illusion - the drawing and input; the drawing's numbers are all
 * in muller-core.js.
 *
 * The play area is one SVG of 400 x 210 units (the applet's canvas) showing the
 * two bars and their strokes, drawn from the list of operations the core
 * returns. Five range sliders below it are the applet's five scroll bars; the
 * "guide lines" box drops two dashed vertical lines through the bars' ends.
 * Colours are CSS classes, so a theme flip needs no redraw.
 */

(function () {
  const Core = MullerCore;
  const NS = "http://www.w3.org/2000/svg";
  const shapes = document.getElementById("shapes");
  const guides = document.getElementById("guides");
  const sliderBox = document.getElementById("sliders");
  const rulerBox = document.getElementById("rulerBox");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");

  const NAMES = {
    L: "Length",
    W: "Thickness",
    H: "Stroke height",
    A: "Slant",
    B: "Stroke width",
  };

  let state = Core.start();
  let ruler = false;
  const inputs = {};
  const outputs = {};

  for (const k of Core.KEYS) {
    const r = Core.RANGES[k];
    const label = document.createElement("label");
    label.htmlFor = "opt" + k;
    label.textContent = NAMES[k];
    const input = document.createElement("input");
    input.type = "range";
    input.id = "opt" + k;
    input.min = r.min;
    input.max = r.max;
    input.step = 1;
    input.value = state[k];
    const out = document.createElement("output");
    out.setAttribute("for", input.id);
    inputs[k] = input;
    outputs[k] = out;
    input.addEventListener("input", () => {
      state = Core.setOption(state, k, input.valueAsNumber) || state;
      render();
    });
    sliderBox.append(label, out, input);
  }

  /** `#status` is how the player's record sees the picture being explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const a in attrs) e.setAttribute(a, attrs[a]);
    parent.appendChild(e);
    return e;
  }

  function describe() {
    const longer = Core.looksLonger(state);
    if (longer === "bottom") return "The two bars are the same length. The lower one, with its strokes pointing outward, looks longer.";
    if (longer === "top") return "The two bars are the same length. Now the upper one looks longer.";
    return "The two bars are the same length, and with upright strokes neither looks longer.";
  }

  function render() {
    shapes.textContent = "";
    guides.textContent = "";
    const B = state.B;
    let first = null;
    let n = 0;
    for (const o of Core.drawing(state)) {
      if (o.op === "rect") {
        el("rect", { class: "bar", x: o.x, y: o.y, width: o.w, height: o.h }, shapes);
        continue;
      }
      // The applet draws B one-pixel lines, each a pixel right of the last;
      // together they make one slanted band B pixels wide, so draw one
      // parallelogram from the group's first line to its last.
      if (n % B === 0) first = o;
      if (n % B === B - 1) {
        el("polygon", {
          class: "stroke",
          points: `${first.x1},${first.y1} ${o.x1 + 1},${o.y1} ${o.x2 + 1},${o.y2} ${first.x2},${first.y2}`,
        }, shapes);
      }
      n++;
    }

    const b = Core.bars(state);
    if (ruler) {
      for (const x of [b.top.x, b.top.x + b.length]) {
        el("line", { class: "guide", x1: x, y1: 4, x2: x, y2: Core.HEIGHT - 4 }, guides);
      }
    }

    for (const k of Core.KEYS) {
      inputs[k].value = state[k];
      outputs[k].textContent = state[k];
    }

    const explored = state.moved || ruler;
    let text = describe();
    if (ruler) text += ` Both bars are ${b.length} units long.`;
    say(text, explored ? "done" : null);

    if (window.Track) {
      window.Track.state({
        L: state.L, W: state.W, H: state.H, A: state.A, B: state.B,
        ruler: ruler,
        explored: explored,
      });
    }
  }

  rulerBox.addEventListener("change", () => {
    ruler = rulerBox.checked;
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    ruler = false;
    rulerBox.checked = false;
    render();
    say(describe());
  });

  render();
})();

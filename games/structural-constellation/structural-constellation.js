"use strict";

/*
 * Page for Structural Constellation: drawing and input only. The geometry is
 * in structural-constellation-core.js. One canvas (the applet's 600 x 550,
 * scaled by CSS) shows the figure; six sliders with the applet's ranges and a
 * Truthful tick box change it, and Reset puts the applet's starting values back.
 */

(function () {
  const Core = StructuralConstellationCore;
  const canvas = document.getElementById("sc");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const slidersEl = document.getElementById("sliders");
  const truthful = document.getElementById("truthful");
  const resetBtn = document.getElementById("newBtn");

  const LABELS = {
    angleLeft: "Left angle",
    angleRight: "Right angle",
    width: "Width",
    length: "Length",
    height: "Height",
    mid: "Inner box",
  };

  let state = Core.start();
  const inputs = {};
  const outs = {};

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  for (const k of Core.KEYS) {
    const r = Core.RANGES[k];
    const label = document.createElement("label");
    const name = document.createElement("span");
    name.textContent = LABELS[k];
    const input = document.createElement("input");
    input.type = "range";
    input.min = r.min;
    input.max = r.max;
    input.step = 1;
    input.setAttribute("aria-label", LABELS[k]);
    const out = document.createElement("output");
    label.append(name, input, out);
    slidersEl.appendChild(label);
    inputs[k] = input;
    outs[k] = out;
    input.addEventListener("input", () => {
      state = Core.set(state, k, input.value);
      render();
    });
  }
  truthful.addEventListener("change", () => {
    state = Core.set(state, "truthful", truthful.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  function draw() {
    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue("--ink").trim() || "#000";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const s of Core.segments(state, canvas.width, canvas.height)) {
      ctx.moveTo(s[0] + 0.5, s[1] + 0.5);
      ctx.lineTo(s[2] + 0.5, s[3] + 0.5);
    }
    ctx.stroke();
  }

  function render() {
    for (const k of Core.KEYS) {
      inputs[k].value = state[k];
      outs[k].textContent = state[k];
    }
    truthful.checked = state.truthful;
    draw();
    const f = Core.figure(state, canvas.width, canvas.height);
    say(
      (state.truthful
        ? "Truthful: two of the long edges stop at the inner box."
        : "Plain: the same two edges run the whole way, joining the two views into one impossible figure.") +
        " " + f.lines.length + " lines are drawn.",
    );
    if (window.Track) window.Track.state(state);
  }

  window.addEventListener("themechange", draw);
  render();
})();

"use strict";

/*
 * The page for Triangle: drawing and input only. The rules are in
 * triangle-core.js. An SVG (the applet's 500 x 350 canvas) holds the N rows
 * of N + 1 dots; the two triangles get two colours, and in the Gauss view the
 * row being counted is bright while the others fade. The "N" box, the "<" and
 * ">" buttons and the three view buttons are the applet's own controls; the
 * Gauss view moves to the next row once a second like the applet's thread.
 */

(function () {
  const Core = TriangleCore;
  const NS = "http://www.w3.org/2000/svg";
  const pic = document.getElementById("pic");
  const caption = document.getElementById("caption");
  const statusEl = document.getElementById("status");
  const nIn = document.getElementById("n");
  const lessBtn = document.getElementById("less");
  const moreBtn = document.getElementById("more");
  const modeIns = Array.from(document.querySelectorAll("input[name=mode]"));

  let state = Core.start({});
  let timer = null;

  /** A line under the picture (a view or size change), read aloud politely. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function circle(d, r) {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", d.x + r);
    c.setAttribute("cy", d.y + r);
    c.setAttribute("r", r);
    let cls = "dot " + d.part;
    if (state.mode === "gauss") cls += d.lit ? " lit" : " dim";
    c.setAttribute("class", cls);
    return c;
  }

  function render() {
    const L = Core.layout(state.n);
    pic.setAttribute("viewBox", `0 0 ${L.width} ${L.height}`);
    pic.replaceChildren(...Core.dots(state).map((d) => circle(d, L.r)));
    const info = Core.describe(state);
    if (state.mode === "gauss") {
      caption.textContent = `Row ${info.row}: ${info.upperInRow} dots of the purple triangle and ${info.lowerInRow} of the green one, ${info.rowTotal} in all. `
        + `Every row has ${info.rowTotal}, and there are ${info.n} rows, so 2 × (1 + … + ${info.n}) = ${info.n} × ${info.rowTotal} = ${info.oblong}.`;
    } else {
      caption.textContent = `${info.n} rows of ${info.n + 1} dots make ${info.oblong} dots. Each triangle has 1 + … + ${info.n} = ${info.triangle} dots.`;
    }
    pic.setAttribute("aria-label", `${info.n} rows of ${info.n + 1} dots split along a staircase into two triangles of ${info.triangle} dots each`);
    nIn.value = state.n;
    lessBtn.disabled = state.n <= Core.MIN_N;
    moreBtn.disabled = state.n >= Core.MAX_N;
    for (const r of modeIns) r.checked = r.value === state.mode;

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function schedule() {
    clearInterval(timer);
    timer = null;
    if (Core.animated(state)) {
      timer = setInterval(() => { state = Core.tick(state); render(); }, 1000);
    }
  }

  function apply(next, message) {
    state = next;
    render();
    schedule();
    if (message) say(message);
  }

  const MODE_TEXT = {
    none: "No animation: the two triangles stay side by side.",
    greeks: "Greeks: the oblong of dots splits into two equal triangles.",
    gauss: "Gauss: each second the next row is counted, always N + 1 dots.",
  };

  lessBtn.addEventListener("click", () => apply(Core.stepN(state, -1), `N is ${Math.max(Core.MIN_N, state.n - 1)}.`));
  moreBtn.addEventListener("click", () => apply(Core.stepN(state, +1), `N is ${Math.min(Core.MAX_N, state.n + 1)}.`));
  const enter = () => {
    const r = Core.enterN(state, nIn.value);
    nIn.value = r.text;
    if (r.valid) apply(r.state, `N is ${r.state.n}.`);
    else say(`N must be a whole number from ${Core.MIN_N} to ${Core.MAX_N}.`);
  };
  nIn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); enter(); } });
  nIn.addEventListener("change", enter);
  for (const r of modeIns) {
    r.addEventListener("change", () => { if (r.checked) apply(Core.setMode(state, r.value), MODE_TEXT[r.value]); });
  }

  render();
  schedule();
})();

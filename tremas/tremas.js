"use strict";

/*
 * Tremas: drawing and input only; the rules are in tremas-core.js. The stage
 * holds one canvas with the square construction (the applet's picture) and,
 * when asked, a second with the triangle construction for comparison. The
 * step slider and the Next button (the applet's mouse click, which wraps to
 * step 1 with the next palette) both move the one position in `state`.
 */

(function () {
  const Core = TremasCore;
  const statusEl = document.getElementById("status");
  const squareCv = document.getElementById("squareCv");
  const triCv = document.getElementById("triCv");
  const triWrap = document.getElementById("triWrap");
  const stepRange = document.getElementById("stepRange");
  const stepVal = document.getElementById("stepVal");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const paletteSel = document.getElementById("paletteSel");
  const triChk = document.getElementById("triChk");
  const resetBtn = document.getElementById("resetBtn");

  const S = Core.SIZE;
  squareCv.width = squareCv.height = S;
  triCv.width = triCv.height = S;
  stepRange.max = String(Core.LAST_STEP);

  let state = Core.start();

  /** A demo: nothing to win or lose, so the line below only describes the picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";

  function drawSquares() {
    const ctx = squareCv.getContext("2d");
    const fg = css("--ink");
    const bg = css("--stage");
    ctx.clearRect(0, 0, S, S);
    const pick = (c) => (c === "fg" ? fg : c === "bg" ? bg : "hsl(" + c.hue + " 70% 55%)");
    for (const o of Core.paintOps(state)) {
      if (o.op === "fill") {
        ctx.fillStyle = pick(o.color);
        ctx.fillRect(0, 0, S, S);
      } else if (o.op === "rect") {
        ctx.fillStyle = pick(o.color);
        ctx.fillRect(o.x, o.y, o.w, o.h);
      } else {
        ctx.strokeStyle = pick(o.color);
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, S - 1, S - 1);
      }
    }
  }

  function drawTriangles() {
    const ctx = triCv.getContext("2d");
    const m = state.step - 1;
    const unit = S / 2 ** m;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = css("--ink");
    ctx.beginPath();
    for (const t of Core.triangles(m)) {
      const x = t.x * unit, y = t.y * unit, s = t.s * unit;
      ctx.moveTo(x, y);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.closePath();
    }
    ctx.fill();
  }

  const PALETTE_NAMES = ["black tremas on white", "white tremas on black", "coloured tremas"];

  function describe() {
    const k = state.step;
    const [n, d] = Core.removedArea(k);
    const count = Core.tremas(k).length;
    const pct = Math.round((n / d) * 1000) / 10;
    if (k === 1) return "Step 1: the whole square, area 1. Nothing is removed yet.";
    const cell = Core.cellSize(k);
    return "Step " + k + ": " + count + (count === 1 ? " square" : " squares") + " removed, each " + cell +
      " by " + cell + " pixels. Removed so far: " + n + "/" + d + " of the area (" + pct + "%)." +
      (k === Core.LAST_STEP ? " This is the last step: a trema is now a single pixel. Next goes back to step 1 with the next colours." : "");
  }

  function render() {
    stepRange.value = String(state.step);
    stepVal.textContent = state.step + " of " + Core.LAST_STEP;
    paletteSel.value = String(state.palette);
    squareCv.setAttribute("aria-label", "Square with tremas removed, step " + state.step + " of " + Core.LAST_STEP + ", " + PALETTE_NAMES[state.palette] + ". Click to go to the next step.");
    triCv.setAttribute("aria-label", "Triangle with middle triangles removed, " + (state.step - 1) + " rounds.");
    drawSquares();
    triWrap.hidden = !triChk.checked;
    if (triChk.checked) drawTriangles();
    say(describe());
    if (window.Track) window.Track.state(state);
  }

  function apply(next) {
    if (!next) return;
    state = next;
    render();
  }

  stepRange.addEventListener("input", () => apply(Core.setStep(state, Number(stepRange.value))));
  prevBtn.addEventListener("click", () => apply(Core.setStep(state, state.step - 1)));
  nextBtn.addEventListener("click", () => apply(Core.next(state)));
  paletteSel.addEventListener("change", () => apply(Core.setPalette(state, Number(paletteSel.value))));
  triChk.addEventListener("change", render);
  resetBtn.addEventListener("click", () => apply(Core.start()));
  squareCv.addEventListener("click", () => apply(Core.next(state)));
  window.addEventListener("themechange", render);

  render();
})();

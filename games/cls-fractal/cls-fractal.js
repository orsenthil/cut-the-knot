"use strict";

/*
 * The page for the fractal curves: drawing and input only. The rewriting
 * and turtle rules live in cls-fractal-core.js. The stage holds one SVG
 * path traced for the current stage, rescaled to fit (the applet always
 * normalized its drawing to the box), with dots at the curve's two ends.
 * Picking a curve, dragging the Stage slider, pressing Next stage and
 * clicking the picture all grow or shrink the same string; the Turn
 * slider bends every + and - by a different angle.
 */

(function () {
  const Core = ClsFractalCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const ruleEl = document.getElementById("ruleText");
  const presetSelect = document.getElementById("presetSelect");
  const genSlider = document.getElementById("genSlider");
  const genOut = document.getElementById("genOut");
  const turnSlider = document.getElementById("turnSlider");
  const turnOut = document.getElementById("turnOut");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const newBtn = document.getElementById("newBtn");

  const W = 360;
  const H = 240;
  const MARGIN = 16;

  let state = Core.start({});

  /** The line under the game. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* One path for the whole curve, redrawn by replacing its d. */
  const curveLayer = board.layer("curve");
  const pathEl = board.el("path", null, "curve", curveLayer);
  const startDot = board.point({ x: MARGIN, y: H / 2 }, "endpt", 4, curveLayer);
  const endDot = board.point({ x: W - MARGIN, y: H / 2 }, "endpt", 4, curveLayer);

  for (const preset of Core.PRESETS) {
    const opt = document.createElement("option");
    opt.value = preset.id;
    opt.textContent = preset.name;
    presetSelect.appendChild(opt);
  }

  /** Map unit turtle coordinates into the viewBox, preserving aspect. */
  function mapper(bounds) {
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;
    const availW = W - 2 * MARGIN;
    const availH = H - 2 * MARGIN;
    let scale = 1;
    if (bw > 0 && bh > 0) scale = Math.min(availW / bw, availH / bh);
    else if (bw > 0) scale = availW / bw;
    else if (bh > 0) scale = availH / bh;
    const offX = MARGIN + (availW - bw * scale) / 2;
    const offY = MARGIN + (availH - bh * scale) / 2;
    return (x, y) => ({
      x: offX + (x - bounds.minX) * scale,
      y: offY + (y - bounds.minY) * scale,
    });
  }

  function pathData(segments, map) {
    let d = "";
    for (const s of segments) {
      const a = map(s.x1, s.y1);
      const b = map(s.x2, s.y2);
      d += `M${a.x.toFixed(2)} ${a.y.toFixed(2)}L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
    }
    return d;
  }

  function strokeWidth(count) {
    if (count <= 4) return 5;
    if (count <= 64) return 3.5;
    if (count <= 1024) return 2.2;
    return 1.4;
  }

  function render() {
    const preset = Core.presetById(state.presetId);
    const v = Core.view(state);
    const map = mapper(v.bounds);
    pathEl.setAttribute("d", pathData(v.segments, map));
    pathEl.setAttribute("stroke-width", String(strokeWidth(v.segments.length)));
    if (v.segments.length) {
      startDot.set(map(v.segments[0].x1, v.segments[0].y1));
      endDot.set(map(v.end.x, v.end.y));
    }
    presetSelect.value = preset.id;
    genSlider.max = String(preset.level);
    genSlider.value = String(state.generation);
    genOut.textContent = `${state.generation} of ${preset.level}`;
    turnSlider.value = String(state.turnDeg);
    turnOut.textContent = `${state.turnDeg}°`;
    ruleEl.textContent =
      `Rule: every F is replaced by ${preset.succ}. ` +
      `+ turns clockwise by ${state.turnDeg}°, − turns back.`;
    const atLast = Core.result(state) === "done";
    say(
      `${preset.name}, stage ${state.generation} of ${preset.level}: ` +
        `${v.segments.length} drawn step${v.segments.length === 1 ? "" : "s"}.` +
        (atLast ? " That is the last stage for this curve." : " Press Next stage to grow it."),
      atLast ? "done" : undefined
    );
    document.getElementById("board").setAttribute(
      "aria-label",
      `${preset.name}, stage ${state.generation} of ${preset.level}, ` +
        `${v.segments.length} drawn steps. Click the picture for the next stage.`
    );
    if (window.Track) {
      window.Track.state({
        presetId: state.presetId,
        generation: state.generation,
        turnDeg: state.turnDeg,
        segments: v.segments.length,
      });
    }
  }

  function go(next) {
    state = next;
    render();
  }

  presetSelect.addEventListener("change", () => go(Core.setPreset(state, presetSelect.value)));
  genSlider.addEventListener("input", () => go(Core.setGeneration(state, Number(genSlider.value))));
  turnSlider.addEventListener("input", () => go(Core.setTurn(state, Number(turnSlider.value))));
  prevBtn.addEventListener("click", () => go(Core.move(state, "prev")));
  nextBtn.addEventListener("click", () => go(Core.move(state, "next")));
  newBtn.addEventListener("click", () => go(Core.move(state, "restart")));
  document.getElementById("board").addEventListener("click", () => go(Core.move(state, "next")));

  render();
})();

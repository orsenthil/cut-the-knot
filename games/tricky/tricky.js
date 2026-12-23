"use strict";

/*
 * The page for tricky: drawing and input only; the rules and the pixel
 * geometry live in tricky-core.js.  The stage is an SVG in the applet's own
 * 400 by 350 pixel coordinates.  A focusable Geom handle sits at the upper
 * piece's top-left corner: arrow keys move it a pixel at a time, and a
 * pointer drag is mapped through the viewBox, so it works on a phone.
 * Three pairs of eyes follow the pointer and open when the piece fits, as
 * they do in the original applet.
 */

(() => {
  const Core = TrickyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const eyesEl = document.getElementById("eyes");
  const nValue = document.getElementById("nValue");
  const lessBtn = document.getElementById("lessBtn");
  const moreBtn = document.getElementById("moreBtn");
  const resetBtn = document.getElementById("resetBtn");
  const revealBtn = document.getElementById("revealBtn");

  let state = Core.start({});
  let revealed = false;
  let grab = { x: 0, y: 0 };
  let gridKey = "";

  const layers = {
    grid: board.layer("grid"),
    pieces: board.layer("pieces"),
    strip: board.layer("strip"),
    eyes: board.layer("eyes"),
    handles: board.layer("handles"),
  };

  const lower = board.polygon([], "piece lower", layers.pieces);
  const upper = board.polygon([], "piece upper", layers.pieces);
  const strip = board.el("rect", null, "strip", layers.strip);
  strip.style.display = "none";
  strip.style.pointerEvents = "none";

  /**
   * The shared status line. `kind` is "win", "lose", "done" or nothing;
   * those classes are how the player's record learns a play has ended.
   * This illustration has no win or loss, so a fit is "done".
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------------ the eyes */

  // From TrickyCanvas.init(): (x, y, width, height) rectangles in Java.
  const eyeBoxes = [
    { x: 30, y: 20, w: 40, h: 20, r: 8 },
    { x: Core.WIDTH - 65, y: 50, w: 40, h: 20, r: 8 },
    { x: 200, y: 10, w: 60, h: 30, r: 10 },
  ];
  const eyes = [];

  for (const box of eyeBoxes) {
    for (let i = 0; i < 2; i++) {
      const c = { x: box.x + box.w * (i + 0.5) / 2, y: box.y + box.h / 2 };
      const g = board.el("g", null, "eye", layers.eyes);
      const parts = {
        white: board.el("circle", { cx: c.x, cy: c.y, r: box.r }, "eye-white", g),
        iris: board.el("circle", { cx: c.x, cy: c.y, r: box.r * 0.48 }, "eye-iris", g),
        pupil: board.el("circle", { cx: c.x, cy: c.y, r: box.r * 0.24 }, "eye-pupil", g),
        lid: board.el("path", {
          d: `M ${c.x - box.r} ${c.y} A ${box.r} ${box.r} 0 0 1 ${c.x + box.r} ${c.y} Z`,
        }, "eye-lid", g),
        rim: board.el("circle", { cx: c.x, cy: c.y, r: box.r }, "eye-rim", g),
      };
      eyes.push({ center: c, r: box.r * 0.48, parts });
    }
  }

  function look(evt) {
    for (const eye of eyes) {
      const c = board.toClient(eye.center);
      const ang = Math.atan2(evt.clientY - c.y, evt.clientX - c.x);
      const dist = Math.min(eye.r * 0.9,
        Math.hypot(evt.clientX - c.x, evt.clientY - c.y) / 14);
      const move = `translate(${(Math.cos(ang) * dist).toFixed(2)} ${(Math.sin(ang) * dist).toFixed(2)})`;
      eye.parts.iris.setAttribute("transform", move);
      eye.parts.pupil.setAttribute("transform", move);
    }
  }
  document.addEventListener("pointermove", look);

  /* --------------------------------------------------------------- draw */

  function drawGrid(g) {
    const key = `${g.n}:${g.finished ? "E" : "S"}`;
    if (key === gridKey) return;
    gridKey = key;
    board.clear(layers.grid);
    const r = g.finished ? g.rectE : g.rectS;
    const cols = g.finished ? g.n : g.n + 1;
    const rows = g.finished ? g.n : g.n - 1;
    board.el("rect", { x: r.x, y: r.y, width: r.width, height: r.height }, "grid", layers.grid);
    for (let i = 1; i < cols; i++) {
      board.el("line", { x1: r.x + i * g.s, y1: r.y, x2: r.x + i * g.s, y2: r.y + r.height }, "grid", layers.grid);
    }
    for (let j = 1; j < rows; j++) {
      board.el("line", { x1: r.x, y1: r.y + j * g.s, x2: r.x + r.width, y2: r.y + j * g.s }, "grid", layers.grid);
    }
  }

  function statusText(g) {
    const rect = `${g.n - 1} × ${g.n + 1} = ${g.n * g.n - 1}`;
    const square = `${g.n} × ${g.n} = ${g.n * g.n}`;
    const strip = revealed && g.cheater > 0
      ? ` Watch the lit sliver: ${g.cheater} pixels of extra height across ${g.n} cells.`
      : "";
    if (g.finished) {
      return `It fits the ${square} outline! But the pieces still cover only ${rect} squares.${strip} Where did the extra square come from?`;
    }
    if (g.cheater === 0) {
      return `The stretch is off now. Put the piece one cell right and one cell up from the rectangle's corner.${strip}`;
    }
    return `The rectangle covers ${rect} squares; the outline is ${square}. Slide the top piece one cell right and one cell up.${strip}`;
  }

  function render() {
    const g = Core.geometry(state);
    lower.set(g.lower);
    upper.set(g.upper);
    drawGrid(g);

    board.root.classList.toggle("fitted", g.finished);
    eyesEl.classList.toggle("wide", g.finished);
    for (const eye of eyes) eye.parts.lid.style.display = g.finished ? "none" : "";

    strip.setAttribute("x", g.upperLeft.x);
    strip.setAttribute("y", g.upperLeft.y - g.cheater);
    strip.setAttribute("width", g.s * g.n);
    strip.setAttribute("height", g.cheater);
    strip.style.display = revealed && g.cheater > 0 ? "" : "none";

    nValue.textContent = String(g.n);
    revealBtn.setAttribute("aria-pressed", String(revealed));
    handle.set({ x: g.upperLeft.x, y: g.upperLeft.y });
    say(statusText(g), g.finished ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ n: g.n, dx: g.dx, dy: g.dy, fitted: g.finished });
  }

  /* --------------------------------------------------------- moving it */

  function onHandleMove(p) {
    const g = Core.geometry(state);
    const dx = Math.round(p.x - g.rectS.x - grab.x);
    const dy = Math.round(p.y - g.rectS.y - grab.y);
    const next = Core.dragTo(state, dx, dy);
    if (next.dx === state.dx && next.dy === state.dy) {
      handle.set({ x: g.upperLeft.x, y: g.upperLeft.y });
      return;
    }
    state = next;
    render();
  }

  const start = Core.geometry(state).upperLeft;
  const handle = board.handle("piece", start, {
    r: 13, step: 1, shift: 5, cls: "geom-handle", layer: layers.handles,
    label: "Top piece. Drag it, or focus it and use the arrow keys to move it one pixel at a time.",
    onMove: onHandleMove,
  });

  // Keep the grab point under the pointer so the piece does not jump.
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target !== handle.node) return;
    const p = board.toLocal(e.clientX, e.clientY);
    grab = { x: p.x - handle.point.x, y: p.y - handle.point.y };
  });
  for (const evt of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(evt, () => { grab = { x: 0, y: 0 }; });
  }

  /* ---------------------------------------------------------- controls */

  function reset(n) {
    state = Core.start({ n: n === undefined ? state.n : n });
    grab = { x: 0, y: 0 };
    render();
  }

  lessBtn.addEventListener("click", () => reset(Core.clampN(state.n - 1)));
  moreBtn.addEventListener("click", () => reset(Core.clampN(state.n + 1)));
  resetBtn.addEventListener("click", () => reset());
  revealBtn.addEventListener("click", () => {
    revealed = !revealed;
    render();
  });

  render();
})();

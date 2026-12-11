"use strict";

/*
 * The page for Fill Cardioid: drawing and input only; the rules are in
 * fill-cardioid-core.js. One SVG board of 400 by 370 holds the painted
 * circles, the black circle, the fixed point A and the yellow dot. As in the
 * applet, a drag anywhere near the black circle moves the dot (the dot need
 * not be grabbed), and a press far from the circle wipes the picture. With
 * the keyboard, focus the dot and use the arrow keys.
 */

(() => {
  const Core = FillCardioidCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const guideBtn = document.getElementById("guideBtn");
  const resetBtn = document.getElementById("resetBtn");

  const discsLayer = board.layer("discs");
  const guideLayer = board.layer("guide");
  const ringLayer = board.layer("ring");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let pointerId = null;
  let showGuide = false;
  const discs = new Map(); // "x,y" -> its <circle>

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The fixed parts, drawn once. */
  const outline = [];
  for (let d = 0; d <= 360; d += 2) {
    const p = Core.cardioidPoint((d * Math.PI) / 180);
    outline.push(p.x.toFixed(1) + "," + p.y.toFixed(1));
  }
  const guide = board.el("polyline", { points: outline.join(" ") }, "guide", guideLayer);
  board.circle(Core.CENTER, Core.R, "base", ringLayer);
  board.point(Core.A, "cusp", 5, labelsLayer);
  board.label(Core.A, "A", "point-label", 17, 6, labelsLayer);

  /* The dot. Pointers are handled by the whole board (see below), so the
     handle itself only takes the keyboard: its arrow keys become turns. */
  let turnBy = 0;
  const dot = board.handle("dot", Core.A, {
    r: 9,
    step: 1,
    shift: 5,
    cls: "geom-handle dot",
    layer: handlesLayer,
    label: "Yellow dot on the black circle. Use the arrow keys to move it round and paint circles; hold Shift for bigger steps",
    clamp: (q) => {
      const dx = q.x - dot.point.x, dy = q.y - dot.point.y;
      turnBy = (dx < 0 || dy < 0 ? 3 : -3) * Math.abs(dx + dy);
      return dot.point;
    },
    describe: () => `It is ${state.angle} degrees round from A.`,
    onMove: () => {
      state = Core.turn(state, Math.round(turnBy));
      render();
    },
  });

  function drawDiscs() {
    if (!state.dots.length) {
      board.clear(discsLayer);
      discs.clear();
      return;
    }
    // Only the newest circle can be new or have moved to the top.
    const [x, y] = state.dots[state.dots.length - 1];
    const key = x + "," + y;
    let node = discs.get(key);
    if (!node) {
      node = board.el("circle", { cx: x, cy: y, r: Core.radiusAt(x, y) }, "disc", discsLayer);
      discs.set(key, node);
    } else if (node !== discsLayer.lastChild) {
      discsLayer.appendChild(node);
    }
  }

  function describe() {
    const n = state.dots.length;
    if (!n) return "Nothing painted yet. Drag round the black circle, or focus the yellow dot and use the arrow keys.";
    const count = n === 1 ? "1 circle" : n + " circles";
    const r = Core.radiusAt(state.dot.x, state.dot.y);
    if (Core.result(state)) {
      return `All the way round: ${count} painted, and together they make a heart shape, a cardioid, with its point at A.`;
    }
    return `${count} painted. The newest has radius ${r} and passes through A. ` +
      `The dot has visited ${Core.eighths(state)} of the 8 parts of the black circle.`;
  }

  function render(message) {
    drawDiscs();
    dot.set(state.dot);
    guide.style.display = showGuide ? "" : "none";
    say(message || describe(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  const svg = board.root;
  svg.addEventListener("pointerdown", (e) => {
    if (pointerId !== null || e.button > 0) return;
    e.preventDefault();
    pointerId = e.pointerId;
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    const p = board.toLocal(e.clientX, e.clientY);
    const wiped = Core.wipes(p.x, p.y) && state.dots.length > 0;
    state = Core.press(state, p.x, p.y);
    render(wiped ? "Picture wiped: you pressed far from the black circle." : "");
  });
  svg.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointerId) return;
    e.preventDefault();
    const p = board.toLocal(e.clientX, e.clientY);
    const before = state;
    state = Core.drag(state, p.x, p.y);
    if (state.dots !== before.dots) render();
  });
  const lift = (e) => {
    if (e.pointerId === pointerId) pointerId = null;
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  svg.addEventListener("lostpointercapture", lift);

  guideBtn.addEventListener("click", () => {
    showGuide = !showGuide;
    guideBtn.setAttribute("aria-pressed", String(showGuide));
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  render();
})();

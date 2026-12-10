"use strict";

/*
 * The page for Two Color Coloring: drawing and input only; the colouring
 * itself is in two-color-coloring-core.js. The SVG board holds the regions
 * the lines cut it into, each filled with one of the two colours, the lines
 * themselves (with a fat invisible strip for dragging), and two focusable
 * handles for the selected line's ends. Dragging near an end swings the
 * line around its other end; dragging in the middle slides it.
 */

(function () {
  const Core = TwoColorColoringCore;
  const statusEl = document.getElementById("status");
  const showBox = document.getElementById("showBox");
  const countIn = document.getElementById("countIn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const modeBtn = document.getElementById("modeBtn");
  const newBtn = document.getElementById("newBtn");
  const board = Geom.board(document.getElementById("board"));

  const regionLayer = board.layer("regions");
  const linesLayer = board.layer("lines");
  const hitsLayer = board.layer("hits");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");
  const zero = { x: 0, y: 0 };

  board.el("rect", { x: 1, y: 1, width: Core.WIDTH - 2, height: Core.HEIGHT - 2 },
    "board-frame", linesLayer);

  // One polygon per region (at most 821 for forty lines); the pool grows if
  // a configuration ever needs more, and unused polygons are hidden.
  const regions = [];
  function ensureRegions(count) {
    while (regions.length < count) {
      regions.push(board.polygon([], "region even", regionLayer));
    }
  }
  ensureRegions(64);

  const lines = Array.from({ length: Core.MAX_LINES }, () =>
    board.line(zero, zero, "cut-line", linesLayer));
  const hits = Array.from({ length: Core.MAX_LINES }, () =>
    board.segment(zero, zero, "hit-line", hitsLayer));
  const nameLabels = Array.from({ length: Core.MAX_LINES }, () =>
    board.label(zero, "", "line-name", 6, -8, labelsLayer));

  let state = Core.start({ n: Number(countIn.value) });
  let drag = null;

  /** The shared #status line: "done" tells the record the demo was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (next === state) return;
    state = next;
    render();
  }

  const handles = {};
  for (const [name, which] of [["start", "p1"], ["end", "p2"]]) {
    handles[name] = board.handle(name, zero, {
      r: 8, step: 5, shift: 25,
      label: "Line end handle. Drag it to swing the line around its other end, " +
        "or focus it and use the arrow keys to move it.",
      clamp: (p) => Core.clampPoint(p),
      layer: handlesLayer,
      onMove: (p) => {
        const line = state.lines[state.selected];
        if (!line) return;
        if (state.slide) {
          const here = line[which];
          apply({ type: "translate", dx: p.x - here.x, dy: p.y - here.y });
        } else {
          apply({ type: "end", which: which, point: p });
        }
      },
    });
  }

  function sameInfiniteLine(a, b) {
    const onLine = (line, p) => Math.abs(Core.sideValue(line, p)) <
      1e-7 * (Math.hypot(line.p2.x - line.p1.x, line.p2.y - line.p1.y) || 1);
    return onLine(a, b.p1) && onLine(a, b.p2) && onLine(b, a.p1) && onLine(b, a.p2);
  }

  /** True when some exact line is drawn an even number of times. */
  function hasDoubledLine(list) {
    const used = new Array(list.length).fill(false);
    for (let i = 0; i < list.length; i++) {
      if (used[i]) continue;
      let count = 1;
      for (let j = i + 1; j < list.length; j++) {
        if (sameInfiniteLine(list[i], list[j])) { count++; used[j] = true; }
      }
      if (count > 1 && count % 2 === 0) return true;
    }
    return false;
  }

  function describe(cells) {
    const even = cells.filter((c) => c.colour === 0).length;
    let text = state.n + (state.n === 1 ? " line cuts" : " lines cut") +
      " the board into " + cells.length + " regions, " + even + " in one colour and " +
      (cells.length - even) + " in the other. Neighbouring regions that share a side " +
      "always have different colours.";
    if (hasDoubledLine(state.lines)) {
      text += " Two lines lie exactly on top of each other, so the regions across " +
        "them share a colour; nudge one line to fix it.";
    }
    text += " Line " + (state.selected + 1) + " of " + state.n + " is selected. " +
      (state.slide ? "Arrow keys slide this line." : "Arrow keys swing either end.");
    return text;
  }

  function render() {
    const cells = Core.cells(state.lines);
    ensureRegions(cells.length);
    for (let i = 0; i < regions.length; i++) {
      const cell = cells[i];
      regions[i].show(!!cell);
      if (!cell) continue;
      regions[i].set(cell.polygon);
      regions[i].node.setAttribute("class", cell.colour ? "region odd" : "region even");
    }

    for (let i = 0; i < Core.MAX_LINES; i++) {
      const line = state.lines[i];
      const on = i < state.n && !!line;
      lines[i].show(on);
      hits[i].show(on);
      nameLabels[i].show(on && state.showNames);
      if (!on) continue;
      lines[i].set(line.p1, line.p2);
      lines[i].node.setAttribute("class", i === state.selected ? "cut-line selected" : "cut-line");
      hits[i].set(line.p1, line.p2);
      if (state.showNames) {
        const seg = Core.clippedSegment(line);
        if (seg) {
          // Just inside the border at one end of the line (alternating ends
          // spreads the numbers along the border in a crowded picture).
          const from = i % 2 === 0 ? seg[0] : seg[1];
          const to = i % 2 === 0 ? seg[1] : seg[0];
          const dx = to.x - from.x, dy = to.y - from.y;
          const len = Math.hypot(dx, dy) || 1;
          const inset = Math.min(18, len / 4);
          const at = { x: from.x + (dx / len) * inset, y: from.y + (dy / len) * inset };
          const offX = at.x > Core.WIDTH - 60 ? -30 : 6;
          const offY = at.y < 40 ? 18 : -8;
          nameLabels[i].set(at, String(i + 1), offX, offY);
        } else {
          nameLabels[i].show(false);
        }
      }
    }

    const chosen = state.lines[state.selected];
    if (chosen) {
      handles.start.set(Core.clampPoint(chosen.p1));
      handles.end.set(Core.clampPoint(chosen.p2));
      handles.start.node.setAttribute("aria-label",
        "Line " + (state.selected + 1) + " end 1. Drag it to swing the line around end 2, or use the arrow keys.");
      handles.end.node.setAttribute("aria-label",
        "Line " + (state.selected + 1) + " end 2. Drag it to swing the line around end 1, or use the arrow keys.");
    }

    if (document.activeElement !== countIn) countIn.value = String(state.n);
    showBox.checked = state.showNames;
    modeBtn.textContent = state.slide ? "Arrows: slide" : "Arrows: swing";
    modeBtn.setAttribute("aria-pressed", String(state.slide));
    modeBtn.setAttribute("aria-label", state.slide
      ? "Arrow keys slide the selected line. Press to switch to swinging an end."
      : "Arrow keys swing an end of the selected line. Press to switch to sliding the line.");

    say(describe(cells), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /* A pointer on the middle of a line slides it; near an end it swings about
     the opposite end. */
  hits.forEach((hit, i) => {
    hit.node.addEventListener("pointerdown", (e) => {
      const line = state.lines[i];
      if (!line) return;
      const p = board.toLocal(e.clientX, e.clientY);
      const motion = Core.hitMotion(line, p);
      if (!motion) return;
      e.preventDefault();
      drag = { index: i, motion: motion, last: p };
      if (i !== state.selected) state = Core.move(state, { type: "select", value: i });
      if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
      handles.start.node.focus();
      render();
    });
  });

  board.root.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    if (drag.motion === "translate") {
      state = Core.move(state, {
        type: "translate", index: drag.index,
        dx: p.x - drag.last.x, dy: p.y - drag.last.y,
      });
    } else {
      state = Core.move(state, {
        type: "end", index: drag.index,
        which: drag.motion === "rotate1" ? "p1" : "p2", point: p,
      });
    }
    drag.last = p;
    render();
  });

  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(event, () => { drag = null; });
  }

  showBox.addEventListener("change", () => apply({ type: "showNames", value: showBox.checked }));
  countIn.addEventListener("change", () => apply({ type: "count", value: Number(countIn.value) }));
  prevBtn.addEventListener("click", () => apply({ type: "select", value: state.selected - 1 }));
  nextBtn.addEventListener("click", () => apply({ type: "select", value: state.selected + 1 }));
  modeBtn.addEventListener("click", () => apply({ type: "slide", value: !state.slide }));
  newBtn.addEventListener("click", () => apply({ type: "new", rng: Math.random }));
  board.onTheme(() => { /* SVG classes follow the site's colour tokens. */ });

  render();
})();

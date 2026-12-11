"use strict";

/*
 * The page for Four Travellers: drawing and input only; the geometry is in
 * four-travellers-core.js. One SVG of 400 by 300 board units shows the
 * triangle ABC (three roads), the three green lines joining the travellers,
 * the travellers P, Q, R where the lines cross the roads, and, while a line
 * is held, the imaginary points P', Q', R' where the other lines cross their
 * roads.
 *
 * A press on the board follows the applet: a line within 5 units is grabbed
 * (its middle slides it, an end swings it about the other end), a corner
 * within 5 units is grabbed (and the travellers are re-dealt), and a press
 * inside the triangle moves the whole triangle. The handles (the three
 * corners and each line's middle) make the same moves from the keyboard:
 * focus one and use the arrow keys, Shift for a bigger step.
 */

(() => {
  const Core = FourTravellersCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const sidesLayer = board.layer("sides");
  const linksLayer = board.layer("links");
  const ghostsLayer = board.layer("ghosts");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  // The applet picks a new random triangle on every load; a fixed seed gives
  // the same friendly opening each time, and Reset re-deals from there.
  let state = Core.start({ seed: 20261210 });
  let showNames = false;
  let pointer = null;            // the pointer gesture on the board, if any
  let held = null;               // the handle gesture, if any

  const at = (x, y) => ({ x, y });
  const copy = (p) => (p ? { x: p.x, y: p.y } : null);
  const mid = (l) => at((l.a.x + l.b.x) / 2, (l.a.y + l.b.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const LINE_NAMES = ["QR", "RP", "PQ"];
  const inside = (p) => ({
    x: Geom.clamp(p.x, 8, Core.WIDTH - 8),
    y: Geom.clamp(p.y, 8, Core.HEIGHT - 8),
  });

  const zero = at(0, 0);
  const corners = [zero, zero, zero];

  /* Everything is made once; redrawing only moves it. */
  const road = board.polygon(corners, "road", sidesLayer);
  const links = [0, 1, 2].map(() => board.line(zero, zero, "link", linksLayer));
  const ghosts = [0, 1, 2].map(() => board.line(zero, zero, "ghost", ghostsLayer));
  const shadows = [0, 1, 2].map(() => board.line(zero, zero, "shadow", ghostsLayer));
  const travellers = [0, 1, 2].map(() => board.point(zero, "traveller", 5.5, dotsLayer));
  const imaginary = [0, 1, 2].map(() => board.point(zero, "imaginary", 5, dotsLayer));
  const cornerLabels = Core.VNAMES.map((n) => board.label(zero, n, "corner-label", 13, -10, labelsLayer));
  const travellerLabels = Core.NAMES.map((n) => board.label(zero, n, "traveller-label", 11, -8, labelsLayer));
  const ghostLabels = Core.NAMES.map((n, i) =>
    board.label(zero, n + "\u2032", "ghost-label", 11, 15, labelsLayer));

  /* The handles: three corners and the middle of each line. */
  const cornerHandles = state.V.map((v, i) => board.handle(Core.VNAMES[i], v, {
    r: 12, step: 2, shift: 12, layer: handlesLayer, clamp: inside,
    label: `Corner ${Core.VNAMES[i]}`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}. Arrow keys move it and re-deal the travellers.`,
    onMove: (p) => handleMoved(cornerRecords[i], p),
  }));
  const lineHandles = [0, 1, 2].map((i) => board.handle(LINE_NAMES[i], mid(state.lines[i]), {
    r: 10, step: 2, shift: 12, layer: handlesLayer, clamp: inside, cls: "geom-handle line-handle",
    label: `Line ${LINE_NAMES[i]}`,
    describe: () => "Arrow keys slide this line, keeping it parallel.",
    onMove: (p) => handleMoved(lineRecords[i], p),
  }));
  const cornerRecords = cornerHandles.map((h, i) => ({ h, prev: copy(state.V[i]), kind: "corner", index: i }));
  const lineRecords = lineHandles.map((h, i) => ({ h, prev: mid(state.lines[i]), kind: "line", index: i }));

  /** A handle is dragged with the pointer, or tapped with the arrow keys. */
  function handleMoved(record, p) {
    if (held && held.record === record) {
      state = Core.drag(state, p.x, p.y);
    } else {
      const from = record.prev;
      state = Core.press(state, from.x, from.y);
      state = Core.drag(state, p.x, p.y);
      state = Core.release(state, p.x, p.y);
    }
    render();
  }

  /* Pointer gestures on the handles: press once, drag, let go. */
  [...cornerRecords, ...lineRecords].forEach((record) => {
    const node = record.h.node;
    node.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      held = { record };
      const from = record.prev;
      state = Core.press(state, from.x, from.y);
      render();
    });
  });
  const drop = () => {
    if (!held) return;
    state = Core.release(state, held.record.h.point.x, held.record.h.point.y);
    held = null;
    render();
  };
  const svg = board.root;
  svg.addEventListener("pointerup", drop);
  svg.addEventListener("pointercancel", drop);
  svg.addEventListener("lostpointercapture", drop);

  /* A press on the board itself: the applet's own hit tests. */
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".geom-handle") || e.button > 0 || pointer) return;
    e.preventDefault();
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.press(state, p.x, p.y);
    pointer = { id: e.pointerId, from: p, last: p, moved: false };
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    render();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    e.preventDefault();
    const p = board.toLocal(e.clientX, e.clientY);
    pointer.last = p;
    if (dist(p, pointer.from) > 2) pointer.moved = true;
    state = Core.drag(state, p.x, p.y);
    render();
  });
  const lift = (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const p = pointer.last;
    state = Core.release(state, p.x, p.y);
    if (!pointer.moved) state = Core.click(state);   // a click squeezes every line
    pointer = null;
    render();
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  svg.addEventListener("lostpointercapture", lift);

  namesBox.addEventListener("change", () => {
    showNames = namesBox.checked;
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.smallReset(state);
    render("Travellers re-dealt on the roads.");
  });

  /**
   * Shows a line under the board. `kind` is "win", "lose", "done" or nothing:
   * those classes are how the player's record learns that a play has ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe() {
    const sel = state.selected;
    if (sel && sel.kind === "line") {
      return sel.mode === "parallel"
        ? `Sliding line ${LINE_NAMES[sel.index]}, parallel to where it was.`
        : `Swinging line ${LINE_NAMES[sel.index]} about one end.`;
    }
    if (sel) return "Moving the triangle. The travellers follow the roads.";
    if (state.S.some(finite)) {
      return "Hollow dots are the imaginary points P\u2032, Q\u2032, R\u2032: press a line to make them the travellers.";
    }
    return "Drag a corner or a green line. A line's middle slides it parallel; near an end it swings.";
  }

  function render(message) {
    road.set(state.V);
    state.lines.forEach((l, i) => links[i].set(l.a, l.b));
    // The applet draws the held line twice (a snapshot and the forced copy)
    // and the other lines' forced parallels through their crossings.
    state.lines.forEach((l, i) => {
      const on = finite(state.S[i]);
      ghosts[i].show(on).set(l.a, l.b);
      const heldLine = state.selected && state.selected.kind === "line" && state.selected.index === i;
      shadows[i].show(!!heldLine);
      shadows[i].set(heldLine ? state.selected.start.a : l.a, heldLine ? state.selected.start.b : l.b);
    });
    state.T.forEach((p, i) => {
      travellers[i].show(finite(p)).set(p || zero, 5.5);
      travellerLabels[i].show(showNames && finite(p)).set(p || zero, Core.NAMES[i], 11, -8);
    });
    state.S.forEach((p, i) => {
      imaginary[i].show(finite(p)).set(p || zero, 5);
      const far = finite(p) && finite(state.T[i]) && dist(p, state.T[i]) >= Core.DI;
      ghostLabels[i].show(showNames && finite(p) && far).set(p || zero, Core.NAMES[i] + "\u2032", 11, 15);
    });
    state.V.forEach((p, i) => cornerLabels[i].show(showNames).set(p, Core.VNAMES[i], 13, -10));
    cornerRecords.forEach((r, i) => { r.h.set(state.V[i]); r.prev = copy(state.V[i]); });
    lineRecords.forEach((r, i) => {
      const m = mid(state.lines[i]);
      r.h.set(m);
      r.prev = m;
    });
    say(message || describe(), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  render();
})();

"use strict";

/*
 * String FSM: the page. The cutting, the words and the symmetries live in
 * string-fsm-core.js; this file only draws and takes input.
 *
 * An SVG board holds the player's triangle (three draggable corners, and the
 * inside drags the whole thing) and, under it, the holes. The holes are
 * computed once in a unit triangle and laid on the player's triangle with one
 * transform, so dragging a corner never recomputes them. Under the board are
 * the word (one button per digit), the options of the applet's panel, and one
 * card per piece with Turn and Flip buttons, which stand in for the applet's
 * clickable arrow heads and triangle.
 */

(function () {
  const Core = StringFsmCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const wordEl = document.getElementById("word");
  const piecesEl = document.getElementById("pieces");
  const itersInput = document.getElementById("itersInput");
  const longestBox = document.getElementById("longestBox");
  const colorBox = document.getElementById("colorBox");
  const randomBox = document.getElementById("randomBox");
  const reshuffleBtn = document.getElementById("reshuffleBtn");
  const SCALE = 1e6; // the holes are written as whole numbers in a unit triangle times SCALE

  const view = board.viewBox;
  const insideBoard = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });

  let state = Core.start({});

  /**
   * The line under the game. `kind` is "done" once the player has changed
   * something (an illustration has nothing to win or lose); those three
   * classes are also how the player's record learns that a play has ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------------ the board */

  const fillLayer = board.layer("fill");
  const holeLayer = board.layer("holes");
  holeLayer.setAttribute("class", "geom-layer geom-layer-holes holes");
  const outlineLayer = board.layer("outline");
  const grabLayer = board.layer("grab");
  const handleLayer = board.layer("handles");

  const rootFill = board.polygon(state.tri, "root-fill", fillLayer);
  const sides = [0, 1, 2].map((i) =>
    board.segment(state.tri[i], state.tri[(i + 1) % 3], "root-side", outlineLayer));
  const grab = board.polygon(state.tri, "root-grab", grabLayer);
  grab.node.setAttribute("tabindex", "-1");
  const holePaths = [];
  for (let c = 0; c < Core.PALETTE.length; c++) {
    const path = Geom.el("path", null, "c" + c, holeLayer);
    holePaths.push(path);
  }

  const makeCorner = (i) => board.handle("P" + i, state.tri[i], {
    r: 9, step: 2, cls: "geom-handle", layer: handleLayer,
    label: "Corner " + (i + 1) + " of the triangle: drag it, or focus it and use the arrow keys",
    describe: (q) => `at ${Math.round(q.x)} across, ${Math.round(q.y)} down`,
    clamp: (q) => insideBoard(q),
    onMove: (q) => { state = Core.withPoint(state, i, q); renderShape(); },
  });
  const corners = [0, 1, 2].map(makeCorner);

  // Drag the whole triangle from its inside.
  let drag = null;
  grab.node.addEventListener("pointerdown", (e) => {
    drag = { at: board.toLocal(e.clientX, e.clientY) };
    grab.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  grab.node.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const q = board.toLocal(e.clientX, e.clientY);
    let dx = q.x - drag.at.x, dy = q.y - drag.at.y;
    const xs = state.tri.map((p) => p.x), ys = state.tri.map((p) => p.y);
    dx = Geom.clamp(dx, view.x + 6 - Math.min(...xs), view.x + view.width - 6 - Math.max(...xs));
    dy = Geom.clamp(dy, view.y + 6 - Math.min(...ys), view.y + view.height - 6 - Math.max(...ys));
    state = Core.shift(state, dx, dy);
    drag.at = { x: drag.at.x + dx, y: drag.at.y + dy };
    renderShape();
  });
  const endDrag = () => { drag = null; };
  grab.node.addEventListener("pointerup", endDrag);
  grab.node.addEventListener("pointercancel", endDrag);
  grab.node.addEventListener("lostpointercapture", endDrag);

  /** Everything that depends on where the corners are: cheap. */
  function renderShape() {
    for (let i = 0; i < 3; i++) {
      sides[i].set(state.tri[i], state.tri[(i + 1) % 3]);
      corners[i].set(state.tri[i]);
    }
    rootFill.set(state.tri);
    grab.set(state.tri);
    const m = Core.matrix(state.tri);
    holeLayer.setAttribute("transform",
      `matrix(${m[0] / SCALE} ${m[1] / SCALE} ${m[2] / SCALE} ${m[3] / SCALE} ${m[4]} ${m[5]})`);
    if (window.Track) window.Track.state(state);
  }

  let drawnKey = "";
  /** The holes, redone only when something but the corners changed. */
  function renderHoles() {
    const key = JSON.stringify([state.split, state.word, state.iterations, state.mode,
      state.showLongest, state.colorful, state.randomize, state.seed, state.perms]);
    if (key === drawnKey) return;
    drawnKey = key;
    const list = Core.pattern(state);
    const groups = holePaths.map(() => []);
    const r = (v) => Math.round(v * SCALE);
    for (const t of list) {
      const g = state.colorful ? t.n % Core.PALETTE.length : 0;
      const [a, b, c] = t.v;
      if (state.mode === "draw") {
        groups[g].push(`M${r((a.x + b.x) / 2)} ${r((a.y + b.y) / 2)}L${r(c.x)} ${r(c.y)}`);
      } else {
        groups[g].push(`M${r(a.x)} ${r(a.y)}L${r(b.x)} ${r(b.y)}L${r(c.x)} ${r(c.y)}Z`);
      }
    }
    holePaths.forEach((path, i) => {
      path.setAttribute("d", groups[i].join(""));
      path.setAttribute("class", "c" + i + (state.mode === "fill" ? " hole" : " line"));
    });
    const svg = board.root;
    svg.classList.toggle("is-fill", state.mode === "fill");
    svg.classList.toggle("is-color", state.colorful);
    rootFill.show(state.mode === "fill");
  }

  /* ----------------------------------------------------------- the word */

  const symbolButtons = [];
  for (let i = 0; i < Core.MAX_LEN; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.addEventListener("click", () => {
      state = Core.cycleSymbol(state, i);
      render("Symbol " + (i + 1) + " is now " + state.word[i] + ". ");
    });
    wordEl.appendChild(b);
    symbolButtons.push(b);
  }

  /* ---------------------------------------------------- the piece cards */

  const MINI = [{ x: 8, y: 84 }, { x: 92, y: 84 }, { x: 50, y: 10 }];
  const poly = (pts) => pts.map((p) => p.x + "," + p.y).join(" ");
  let cardSplit = null;
  let cards = [];

  function buildCards() {
    cardSplit = state.split;
    cards = [];
    piecesEl.textContent = "";
    const M = Core.pieces(state.split);
    const shapes = Core.piecePoints(state.split, MINI);
    for (let i = 0; i < M; i++) {
      const card = document.createElement("div");
      card.className = "piece";
      const svg = Geom.el("svg", { viewBox: "0 0 100 94", role: "img" }, null, null);
      Geom.el("polygon", { points: poly(MINI) }, "parent", svg);
      Geom.el("polygon", { points: poly(shapes[i]) }, "shape", svg);
      const texts = [0, 1, 2].map((k) => Geom.el("text", null, "corner", svg, ""));
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = "piece " + i;
      const row = document.createElement("div");
      row.className = "row";
      const turn = document.createElement("button");
      turn.type = "button";
      turn.textContent = "Turn";
      turn.setAttribute("aria-label", "Turn piece " + i + ": rotate the names of its corners");
      turn.addEventListener("click", () => {
        state = Core.rotate(state, i);
        render("Turned piece " + i + ". ");
      });
      const flip = document.createElement("button");
      flip.type = "button";
      flip.textContent = "Flip";
      flip.setAttribute("aria-label", "Flip piece " + i + ": swap the names of two of its corners");
      flip.addEventListener("click", () => {
        state = Core.flip(state, i);
        render("Flipped piece " + i + ". ");
      });
      row.append(turn, flip);
      card.append(svg, name, row);
      piecesEl.appendChild(card);
      cards.push({ svg, texts, shape: shapes[i] });
    }
  }

  function renderCards() {
    if (cardSplit !== state.split) buildCards();
    cards.forEach((c, i) => {
      const p = state.perms[i].p;
      // corner k of the recipe is the piece's corner p[k]-1
      c.shape.forEach((pt, k) => {
        const cx = pt.x, cy = pt.y;
        const mx = (c.shape[0].x + c.shape[1].x + c.shape[2].x) / 3;
        const my = (c.shape[0].y + c.shape[1].y + c.shape[2].y) / 3;
        const len = Math.hypot(cx - mx, cy - my) || 1;
        const t = c.texts[k];
        t.setAttribute("x", cx + (mx - cx) * 11 / len);
        t.setAttribute("y", cy + (my - cy) * 11 / len);
        t.textContent = String(p[k] - 1);
        t.setAttribute("class", "corner" + (p[k] - 1 === 2 ? " two" : ""));
      });
      c.svg.setAttribute("aria-label",
        `Piece ${i}: its corners are named ${p.map((v) => v - 1).join(", ")} in the order drawn`);
    });
  }

  /* ------------------------------------------------------------ options */

  function bindRadios(name, fn) {
    document.querySelectorAll(`input[name="${name}"]`).forEach((el) => {
      el.addEventListener("change", () => { if (el.checked) fn(el.value); });
    });
  }
  bindRadios("split", (v) => {
    state = Core.setSplit(state, v);
    render("Iterations went back to 0 and the word was chosen again. ");
  });
  bindRadios("len", (v) => { state = Core.setLength(state, Number(v)); render(); });
  bindRadios("mode", (v) => { state = Core.setMode(state, v); render(); });

  longestBox.addEventListener("change", () => { state = Core.setFlag(state, "showLongest", longestBox.checked); render(); });
  colorBox.addEventListener("change", () => { state = Core.setFlag(state, "colorful", colorBox.checked); render(); });
  randomBox.addEventListener("change", () => { state = Core.setFlag(state, "randomize", randomBox.checked); render(); });
  reshuffleBtn.addEventListener("click", () => { state = Core.reshuffle(state); render("New random symmetries. "); });

  document.getElementById("minusBtn").addEventListener("click", () => { state = Core.setIterations(state, state.iterations - 1); render(); });
  document.getElementById("plusBtn").addEventListener("click", () => { state = Core.setIterations(state, state.iterations + 1); render(); });
  itersInput.addEventListener("change", () => {
    const v = Number(itersInput.value);
    state = Core.setIterations(state, Number.isFinite(v) ? v : state.iterations);
    render();
  });
  document.getElementById("newBtn").addEventListener("click", () => {
    state = Core.start({});
    render("Back to the start. ", true);
  });

  /* --------------------------------------------------------------- render */

  let touched = false;
  function render(lead, quiet) {
    symbolButtons.forEach((b, i) => {
      b.hidden = i >= state.word.length;
      if (i < state.word.length) {
        b.textContent = String(state.word[i]);
        b.setAttribute("aria-label",
          `Symbol ${i + 1} of the word is ${state.word[i]}. Press to change it to ${(state.word[i] + 1) % Core.pieces(state.split)}.`);
      }
    });
    document.querySelectorAll('input[name="split"]').forEach((el) => { el.checked = el.value === state.split; });
    document.querySelectorAll('input[name="len"]').forEach((el) => { el.checked = Number(el.value) === state.word.length; });
    document.querySelectorAll('input[name="mode"]').forEach((el) => { el.checked = el.value === state.mode; });
    const max = Core.maxIterations(state.split);
    itersInput.max = String(max);
    itersInput.setAttribute("aria-label", `Number of iterations, from 0 to ${max}`);
    itersInput.value = String(state.iterations);
    longestBox.checked = state.showLongest;
    colorBox.checked = state.colorful;
    randomBox.checked = state.randomize;
    reshuffleBtn.hidden = !state.randomize;

    renderHoles();
    renderShape();
    renderCards();

    if (lead !== undefined || quiet !== undefined) touched = !quiet;
    say((lead || "") + Core.describe(state), touched && state.iterations > 0 ? "done" : undefined);
  }

  board.onTheme(() => { /* class-styled SVG follows the theme by itself */ });
  render();
})();

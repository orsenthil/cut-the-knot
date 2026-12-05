"use strict";

/*
 * The page for the square-trema fractals: drawing and input only; the rules are
 * in sq-str-fsm-core.js.
 *
 * #board is the applet's frame: four draggable corners (and the whole frame
 * can be dragged by its inside) with the trema pieces drawn as one SVG path per
 * colour level. #tool is the applet's corner-order tool: one small piece per
 * place, with its arrows. Under it every action of the tool is also a real
 * button, so nothing depends on hitting a thin arrow.
 */

(function () {
  const Core = SqStrFsmCore;
  /* Most pieces the page will visit for one picture; fewer while dragging. */
  const BUDGET = 90000;
  const DRAG_BUDGET = 12000;

  const $ = (id) => document.getElementById(id);
  const statusEl = $("status");
  const board = Geom.board($("board"));
  const tool = Geom.board($("tool"));

  let state = Core.start({});
  let dragging = false;
  let pending = 0;

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function apply(next) {
    state = next;
    render();
  }

  /* ------------------------------------------------------------ the board */

  const shapesLayer = board.layer("shapes");
  const paths = Array.from({ length: Core.LEVEL_COLORS + 1 }, (_, i) =>
    board.el("path", { d: "" }, "trema " + (i < Core.LEVEL_COLORS ? "c" + i : "plain"), shapesLayer));
  const frame = board.polygon(state.quad, "frame", board.layer("frame"));
  frame.node.setAttribute("tabindex", "0");
  frame.node.setAttribute("role", "button");
  frame.node.setAttribute("aria-label", "The whole frame. Drag its inside, or use the arrow keys to move it.");

  const inside = (v) => Geom.clamp(v, 6, Core.BOARD - 6);
  const NAMES = ["bottom left", "bottom right", "top right", "top left"];
  const handles = state.quad.map((p, i) => board.handle("corner " + (i + 1), p, {
    r: 9,
    step: 5,
    shift: 25,
    layer: "handles",
    label: "Corner " + (i + 1) + " of the frame (starts " + NAMES[i] + "). Drag it, or use the arrow keys.",
    clamp: (q) => ({ x: inside(q.x), y: inside(q.y) }),
    onMove: (q) => { state = Core.setCorner(state, i, q); renderSoon(); },
  }));

  function shift(dx, dy) {
    const xs = state.quad.map((p) => p.x), ys = state.quad.map((p) => p.y);
    const x = Math.max(Math.min(dx, Core.BOARD - 6 - Math.max(...xs)), Math.min(0, 6 - Math.min(...xs)));
    const y = Math.max(Math.min(dy, Core.BOARD - 6 - Math.max(...ys)), Math.min(0, 6 - Math.min(...ys)));
    state = Core.moveQuad(state, x, y);
  }

  let grab = null;
  frame.node.addEventListener("pointerdown", (e) => {
    grab = board.toLocal(e.clientX, e.clientY);
    board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointerdown", () => { dragging = true; });
  board.root.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const q = board.toLocal(e.clientX, e.clientY);
    shift(q.x - grab.x, q.y - grab.y);
    grab = q;
    renderSoon();
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    grab = null;
    render();
  };
  board.root.addEventListener("pointerup", release);
  board.root.addEventListener("pointercancel", release);
  frame.node.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const s = e.shiftKey ? 25 : 5;
    shift(d[0] * s, d[1] * s);
    render();
  });

  function renderSoon() {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; render(); });
  }

  const n2 = (v) => Math.round(v * 100) / 100;
  const at = (p) => n2(p.x) + " " + n2(p.y);

  function drawPicture(depth) {
    const d = paths.map(() => []);
    let count = 0;
    Core.walk(state, depth, (V, id) => {
      count++;
      const level = state.colorful ? Math.max(0, state.steps - id.length) % Core.LEVEL_COLORS : Core.LEVEL_COLORS;
      if (state.mode === "draw") d[level].push("M", at(V[0]), "L", at(V[2]), "M", at(V[1]), "L", at(V[3]));
      else d[level].push("M", at(V[0]), "L", at(V[1]), at(V[2]), at(V[3]), "Z");
    });
    paths.forEach((p, i) => p.setAttribute("d", d[i].join(" ")));
    $("board").setAttribute("data-mode", state.mode);
    return count;
  }

  /* ------------------------------------------------------ the order tool */

  const TOOL = [{ x: 4, y: 196 }, { x: 196, y: 196 }, { x: 196, y: 4 }, { x: 4, y: 4 }];
  let toolSplit = 0;
  let rows = [];

  const centre = (V) => ({ x: (V[0].x + V[1].x + V[2].x + V[3].x) / 4, y: (V[0].y + V[1].y + V[2].y + V[3].y) / 4 });

  /** The place's four corners, pulled in a little so neighbours stand apart. */
  function toolPlace(i) {
    const V = Core.places(TOOL, state.split)[i];
    const o = centre(V);
    return V.map((p) => ({ x: p.x + Math.sign(o.x - p.x) * 4, y: p.y + Math.sign(o.y - p.y) * 4 }));
  }

  function button(text, label, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (label) b.setAttribute("aria-label", label);
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function buildRows() {
    toolSplit = state.split;
    const list = $("places");
    list.textContent = "";
    rows = state.pieces.map((_, i) => {
      const row = document.createElement("li");
      const text = document.createElement("span");
      const next = button("Next order", "Place " + i + ": next corner order", () => apply(Core.flipPiece(state, i)));
      next.className = "next";
      const turns = [0, 1].map(() => {
        const b = button("", null, () => apply(Core.turnCycle(state, i, Number(b.dataset.cycle))));
        b.className = "turn";
        return b;
      });
      row.append(text, next, ...turns);
      list.appendChild(row);
      return { text, turns };
    });
  }

  function drawTool() {
    if (toolSplit !== state.split) buildRows();
    tool.clear("g");
    const g = tool.layer("g");
    state.pieces.forEach((piece, i) => {
      const V = toolPlace(i);
      const o = centre(V);
      const poly = tool.polygon(V, "place", g);
      poly.node.addEventListener("click", () => apply(Core.flipPiece(state, i)));
      const corner = (k, f) => ({ x: V[k].x + (o.x - V[k].x) * f, y: V[k].y + (o.y - V[k].y) * f });
      const dot = (k) => corner(k, 0.14);
      for (const a of Core.arrows(piece)) {
        const from = dot(a.from - 1), to = dot(a.to - 1);
        const len = Geom.distance(from, to) || 1;
        const ux = (to.x - from.x) / len, uy = (to.y - from.y) / len;
        const tip = { x: to.x - ux * 2, y: to.y - uy * 2 };
        const back = { x: tip.x - ux * 9, y: tip.y - uy * 9 };
        const cls = "arrow a" + Math.min(a.slot, 3) + (piece.rot[a.cycle] ? " turned" : "");
        tool.segment(from, back, cls, g);
        tool.polygon([tip, { x: back.x - uy * 3.5, y: back.y + ux * 3.5 }, { x: back.x + uy * 3.5, y: back.y - ux * 3.5 }], cls + " head", g);
        const hit = tool.segment(from, to, "hit", g);
        hit.node.addEventListener("click", () => apply(Core.turnCycle(state, i, a.cycle)));
      }
      for (let k = 0; k < 4; k++) {
        tool.point(dot(k), "dot", 2.5, g);
        tool.label(corner(k, 0.34), String(k + 1), "num", 0, 3.5, g);
      }
      tool.label(o, "#" + i, "name", 0, 4, g);

      const eff = Core.effective(piece);
      const row = rows[i];
      row.text.textContent = "#" + i + ": 1234 → " + eff.join("");
      const loops = Core.cyclesOf(Core.FOURS[piece.flip])
        .map((c, n) => ({ c, n })).filter((x) => x.c.length > 1);
      row.turns.forEach((b, j) => {
        const x = loops[j];
        b.hidden = !x;
        if (!x) return;
        b.dataset.cycle = x.n;
        b.textContent = "Turn " + x.c.join("");
        b.setAttribute("aria-label", "Place " + i + ": turn the arrows through corners " + x.c.join(", "));
      });
    });
  }

  /* ------------------------------------------------------------- controls */

  const digitsEl = $("digits");
  let digitButtons = [];

  function buildDigits() {
    digitsEl.textContent = "";
    digitButtons = state.trema.split("").map((_, i) => {
      const box = document.createElement("span");
      box.className = "digit";
      const up = button("+", "Raise digit " + (i + 1) + " of the trema", () => apply(Core.bumpDigit(state, i, 1)));
      const value = button("", null, () => apply(Core.bumpDigit(state, i, 1)));
      value.className = "value";
      value.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        apply(Core.bumpDigit(state, i, e.key === "ArrowUp" ? 1 : -1));
      });
      const down = button("−", "Lower digit " + (i + 1) + " of the trema", () => apply(Core.bumpDigit(state, i, -1)));
      box.append(up, value, down);
      digitsEl.appendChild(box);
      return value;
    });
  }

  function drawControls() {
    if (digitButtons.length !== state.trema.length) buildDigits();
    digitButtons.forEach((b, i) => {
      b.textContent = state.trema[i];
      b.setAttribute("aria-label", "Digit " + (i + 1) + " of the trema is " + state.trema[i] + ". Press or use up and down to change it.");
    });
    $("split").value = String(state.split);
    $("length").value = String(state.trema.length);
    $("steps").value = String(state.steps);
    $("mode").value = state.mode;
    $("colorful").checked = state.colorful;
    $("longest").checked = state.longestOnly;
    $("fewer").disabled = state.steps <= 0;
    $("more").disabled = state.steps >= Core.MAX_STEPS;
  }

  const plural = (n, one, many) => n.toLocaleString("en-US") + " " + (n === 1 ? one : many);

  function describe(depth, count) {
    let text = state.split + "-split, trema " + state.trema + ", " + plural(state.steps, "step", "steps") + ". ";
    if (state.steps < state.trema.length) {
      return text + "Nothing to draw yet: an address needs at least " + plural(state.trema.length, "step", "steps") +
        " to end in " + state.trema + ".";
    }
    if (depth < state.steps) {
      text += "That many steps make too many pieces, so only " + depth + " are drawn. ";
    }
    if (!count) {
      return text + (state.longestOnly ? "No piece of exactly " + depth + " steps is a trema." : "No trema pieces.");
    }
    text += plural(count, "trema piece", "trema pieces") + (state.longestOnly ? " of the last step only" : "") + " drawn";
    const share = Core.tremaShare(state, depth);
    if (share !== null) {
      const pc = share * 100;
      text += ", covering " + (pc > 99.9 && pc < 100 ? "more than 99.9" : pc < 0.1 ? "less than 0.1" : pc.toFixed(1)) + "% of the frame";
    }
    return text + ".";
  }

  function render() {
    const depth = Core.depthWithin(state, dragging ? DRAG_BUDGET : BUDGET);
    const count = drawPicture(depth);
    frame.set(state.quad);
    handles.forEach((h, i) => h.set(state.quad[i]));
    drawControls();
    say(describe(depth, count));
    if (dragging) return;
    drawTool();
    if (window.Track) {
      window.Track.state({
        split: state.split,
        trema: state.trema,
        steps: state.steps,
        drawnSteps: depth,
        pieces: count,
        mode: state.mode,
        colorful: state.colorful,
        longestOnly: state.longestOnly,
        orders: state.pieces.map((p) => Core.effective(p).join("")),
        places: state.pieces.map((p) => ({ flip: p.flip, rot: p.rot.slice() })),
        quad: state.quad.map((p) => [n2(p.x), n2(p.y)]),
      });
    }
  }

  function fill(select, values) {
    for (const [v, text] of values) {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = text;
      select.appendChild(o);
    }
  }
  fill($("split"), Core.SPLITS.map((m) => [m, m + "-split"]));
  fill($("length"), [1, 2, 3, 4, 5].map((n) => [n, String(n)]));
  fill($("steps"), Array.from({ length: Core.MAX_STEPS + 1 }, (_, n) => [n, String(n)]));

  $("split").addEventListener("change", (e) => apply(Core.setSplit(state, Number(e.target.value))));
  $("length").addEventListener("change", (e) => apply(Core.setLength(state, Number(e.target.value))));
  $("steps").addEventListener("change", (e) => apply(Core.setSteps(state, Number(e.target.value))));
  $("fewer").addEventListener("click", () => apply(Core.setSteps(state, state.steps - 1)));
  $("more").addEventListener("click", () => apply(Core.setSteps(state, state.steps + 1)));
  $("mode").addEventListener("change", (e) => apply(Core.setOption(state, "mode", e.target.value)));
  $("colorful").addEventListener("change", (e) => apply(Core.setOption(state, "colorful", e.target.checked)));
  $("longest").addEventListener("change", (e) => apply(Core.setOption(state, "longestOnly", e.target.checked)));
  document.querySelectorAll("[data-preset]").forEach((b) =>
    b.addEventListener("click", () => apply(Core.preset(state, b.dataset.preset))));
  $("newBtn").addEventListener("click", () => apply(Core.start({})));

  board.onTheme(render);
  render();
})();

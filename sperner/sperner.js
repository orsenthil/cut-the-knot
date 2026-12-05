"use strict";

/*
 * The page for Sperner's Lemma: drawing and input only. The rules are in
 * sperner-core.js. The board shows the triangle cut into small triangles, with
 * the complete ones (A, B and C all present) shaded, a lettered dot at every
 * corner, and a dashed ring round a side dot whose letter breaks the side rule.
 * A press adds a dot or changes one; from the keyboard the board has a cross
 * that moves with the arrow keys. Nothing is won or lost: the first press
 * marks the picture explored (the shared #status gets the "done" class).
 */

(function () {
  const Core = SpernerCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const whereEl = document.getElementById("where");
  const snapCheck = document.getElementById("snapCheck");
  const newBtn = document.getElementById("newBtn");
  const radios = Array.from(document.querySelectorAll('input[name="letter"]'));

  /* A finger is wider than a dot: a tap this close to one changes its letter. */
  const TOUCH_REACH = 16;
  /* The centre of the big triangle, where the keyboard cross starts. */
  const HOME = { x: 142, y: 211 };

  let state = Core.start();
  let explored = false;
  let note = null;      // a refusal to show instead of the count
  let eased = false;
  let cursor = { x: HOME.x, y: HOME.y };
  let pointer = "mouse";

  const fills = board.layer("fills");
  const edges = board.layer("edges");
  const dots = board.layer("dots");
  const cross = board.el("path", null, "cursor", board.layer("cursor"));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    board.clear(fills);
    board.clear(edges);
    board.clear(dots);
    const at = (i) => ({ x: state.nodes[i][0], y: state.nodes[i][1] });
    for (const i of Core.completeList(state)) board.polygon(state.tris[i].map(at), "complete", fills);
    for (const t of state.tris) board.polygon(t.map(at), "tri", edges);
    for (const [a, b] of Core.outline(state)) board.segment(at(a), at(b), "side", edges);
    const offenders = new Set(Core.judge(state).offenders);
    state.nodes.forEach((n, i) => {
      const p = at(i);
      const letter = Core.LETTERS[n[2]];
      if (offenders.has(i)) board.circle(p, 13, "offender", dots);
      board.circle(p, i < 3 ? 11 : Core.R + 0.5, "dot dot-" + letter, dots);
      board.el("text", { x: p.x, y: p.y }, i < 3 ? "letter big" : "letter", dots, letter);
    });
  }

  function drawCursor() {
    const { x, y } = cursor;
    cross.setAttribute("d", `M ${x - 14} ${y} H ${x - 4} M ${x + 4} ${y} H ${x + 14} ` +
      `M ${x} ${y - 14} V ${y - 4} M ${x} ${y + 4} V ${y + 14}`);
  }

  function position() {
    const j = Core.judge(state);
    const full = {
      letter: state.letter, snap: snapCheck.checked, dotCount: state.nodes.length,
      complete: j.complete, sperner: j.sperner,
      dots: state.nodes, triangles: state.tris,
    };
    // A very crowded picture is too big to save whole: keep the counts.
    if (JSON.stringify(full).length > 7800) {
      full.dots = null;
      full.triangles = null;
    }
    return full;
  }

  function render() {
    draw();
    drawCursor();
    radios.forEach((r) => { r.checked = Number(r.value) === state.letter; });
    const text = note || Core.describe(state) +
      (eased ? " That corner is very thin, so the new dot was not joined across every edge it is close to." : "");
    say(text, explored ? "done" : null);
    if (window.Track) window.Track.state(position());
  }

  /** One press on the board, in board units. */
  function press(x, y, touch) {
    x = Math.round(x);
    y = Math.round(y);
    if (touch && Core.inNode(state, x, y) < 0) {
      let near = null;
      for (const n of state.nodes) {
        const d = Math.hypot(n[0] - x, n[1] - y);
        if (d <= TOUCH_REACH && (!near || d < near.d)) near = { d, x: n[0], y: n[1] };
      }
      if (near) { x = near.x; y = near.y; }
    }
    if (snapCheck.checked) {
      const to = Core.snap(state, x, y);
      x = to.x;
      y = to.y;
    }
    const got = Core.click(state, x, y);
    state = got.state;
    note = got.event.type === "outside" ? Core.MSG_OUTSIDE
      : got.event.type === "crowded" ? Core.MSG_CROWDED : null;
    eased = Boolean(got.event.eased);
    explored = true;
    render();
  }

  function select(letter) {
    state = Core.setLetter(state, letter);
    note = null;
    eased = false;
    explored = true;
    render();
  }

  function announce() {
    const i = Core.inNode(state, cursor.x, cursor.y);
    whereEl.textContent = i >= 0 ? `Cross on a dot marked ${Core.LETTERS[state.nodes[i][2]]}.`
      : Core.findTriangle(state, cursor.x, cursor.y) >= 0 ? `Cross inside the triangle, at ${cursor.x}, ${cursor.y}.`
        : `Cross outside the triangle, at ${cursor.x}, ${cursor.y}.`;
  }

  svg.addEventListener("pointerdown", (e) => {
    pointer = e.pointerType;
    svg.classList.add("by-pointer");
  });
  svg.addEventListener("click", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    cursor = { x: Math.round(p.x), y: Math.round(p.y) };
    press(p.x, p.y, pointer === "touch");
  });
  svg.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const letter = ["a", "b", "c"].indexOf(e.key.toLowerCase());
    if (moves[e.key]) {
      const step = e.shiftKey ? 1 : 5;
      cursor = {
        x: Geom.clamp(cursor.x + moves[e.key][0] * step, 15, 385),
        y: Geom.clamp(cursor.y + moves[e.key][1] * step, 40, 378),
      };
      drawCursor();
      announce();
    } else if (e.key === "Enter" || e.key === " ") {
      press(cursor.x, cursor.y, false);
    } else if (letter >= 0) {
      select(letter);
    } else {
      return;
    }
    svg.classList.remove("by-pointer");
    e.preventDefault();
  });
  svg.addEventListener("blur", () => svg.classList.remove("by-pointer"));

  radios.forEach((r) => r.addEventListener("change", () => select(Number(r.value))));
  snapCheck.addEventListener("change", () => {
    explored = true;
    render();
  });
  /* The applet's Reset: a new triangle; the selected letter stays. */
  newBtn.addEventListener("click", () => {
    state = Core.start(state.letter);
    cursor = { x: HOME.x, y: HOME.y };
    note = null;
    eased = false;
    explored = false;
    whereEl.textContent = "";
    render();
  });

  board.onTheme(render);
  render();
})();

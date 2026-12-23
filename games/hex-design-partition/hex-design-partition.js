"use strict";

/*
 * The page for Hex Design Partition: drawing and input only; the rules are in
 * hex-design-partition-core.js. One SVG board of 360 by 300 units holds the
 * M by N dots of a triangular grid. Click two dots (or Tab to one and press
 * Enter) and they span a subgroup; every dot of the same coset gets the same
 * colour and number, and the table and block views show the quotient.
 */

(() => {
  const Core = HexDesignPartitionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const sizeM = document.getElementById("sizeM");
  const sizeN = document.getElementById("sizeN");
  const equalBox = document.getElementById("equalMN");
  const clearBtn = document.getElementById("clearBtn");
  const tableView = document.getElementById("tableView");
  const blocksView = document.getElementById("blocksView");
  const gridView = document.getElementById("gridView");
  const viewInputs = [...document.querySelectorAll('input[name="view"]')];

  const W = 360;
  const H = 300;
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");

  let state = Core.start();
  let layout = { A: 0, dots: [] };
  let dotNodes = [];
  let cursor = { i: 0, j: 0 };
  let dotR = 6;
  let equal = true;

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const key = (p) => (p ? p.x + "," + p.y : "none");
  const nodeAt = (i, j) => dotNodes[i * state.N + j];

  /* --------------------------------------------------------------- the grid */

  function buildGrid() {
    board.clear(dotsLayer);
    board.clear(labelsLayer);
    dotNodes = [];
    layout = Core.positions(state.M, state.N, W, H);
    dotR = Math.max(2.2, layout.A * 0.3);
    cursor.i = Math.min(cursor.i, state.M - 1);
    cursor.j = Math.min(cursor.j, state.N - 1);
    for (const d of layout.dots) {
      const node = board.el("circle", {
        cx: d.x, cy: d.y, r: dotR, "data-i": d.i, "data-j": d.j,
        role: "button", tabindex: "-1",
        "aria-label": `Dot ${d.i + 1}, ${d.j + 1} of the ${state.M} by ${state.N} grid`,
      }, "dot", dotsLayer);
      dotNodes.push(node);
    }
    rove(cursor.i, cursor.j);
  }

  /** One dot is in the tab order; the arrow keys move it. */
  function rove(i, j) {
    cursor = { i, j };
    dotNodes.forEach((node, n) => node.setAttribute("tabindex", n === i * state.N + j ? "0" : "-1"));
  }

  function paintGrid() {
    const part = Core.partition(state.M, state.N, state.s1, state.s2);
    const showNumbers = layout.A >= 14;
    for (const d of layout.dots) {
      const node = nodeAt(d.i, d.j);
      const cls = part.classOf[d.i][d.j];
      const sel = (state.s1 && state.s1.x === d.i && state.s1.y === d.j) ||
        (state.s2 && state.s2.x === d.i && state.s2.y === d.j);
      node.setAttribute("class", "dot" + (cls ? " c" + (cls % 8) : "") + (sel ? " sel" : ""));
      node.setAttribute("r", sel ? dotR * 1.25 : dotR);
    }
    board.clear(labelsLayer);
    if (showNumbers) {
      for (const d of layout.dots) {
        const cls = part.classOf[d.i][d.j];
        if (!cls) continue;
        const t = board.label({ x: d.x, y: d.y }, String(cls), "num", 0, dotR * 0.35, labelsLayer);
        t.node.setAttribute("font-size", (dotR * 1.1).toFixed(1));
      }
    }
    if (state.s1) board.label({ x: dotX(state.s1), y: dotY(state.s1) }, "A", "sel-label", 0, -dotR - 4, labelsLayer);
    if (state.s2) board.label({ x: dotX(state.s2), y: dotY(state.s2) }, "B", "sel-label", 0, -dotR - 4, labelsLayer);
    return part;
  }

  const dotX = (p) => layout.dots[p.x * state.N + p.y].x;
  const dotY = (p) => layout.dots[p.x * state.N + p.y].y;

  /* ------------------------------------------------- table and block views */

  function showApology(box, what, why) {
    box.textContent = "";
    const p = document.createElement("p");
    p.className = "apology";
    p.textContent = `For ${what}, ${why}`;
    box.appendChild(p);
  }

  function paintTable(part) {
    tableView.textContent = "";
    const n = Core.norm(state.s2.x - state.s1.x, state.s2.y - state.s1.y);
    if (part.size !== n) {
      showApology(tableView, `${n} cosets`, "the grid is too small. Sorry.");
      return;
    }
    if (part.size > Core.TABLE_LIMIT) {
      showApology(tableView, `${part.size} cosets`, "the table is too big. Sorry.");
      return;
    }
    const { size, table } = Core.cayleyTable(state.M, state.N, state.s1, state.s2);
    const scroll = document.createElement("div");
    scroll.className = "table-scroll";
    const el = document.createElement("table");
    el.className = "cayley";
    el.setAttribute("aria-label", "Multiplication table of the cosets");
    const head = document.createElement("tr");
    head.appendChild(document.createElement("th"));
    for (let j = 1; j <= size; j++) {
      const th = document.createElement("th");
      th.textContent = String(j);
      head.appendChild(th);
    }
    el.appendChild(head);
    for (let i = 1; i <= size; i++) {
      const row = document.createElement("tr");
      const th = document.createElement("th");
      th.textContent = String(i);
      row.appendChild(th);
      for (let j = 1; j <= size; j++) {
        const td = document.createElement("td");
        td.textContent = String(table[i][j]);
        td.className = "c" + (table[i][j] % 8);
        row.appendChild(td);
      }
      el.appendChild(row);
    }
    scroll.appendChild(el);
    tableView.appendChild(scroll);
  }

  function paintBlocks(part) {
    blocksView.textContent = "";
    const n = Core.norm(state.s2.x - state.s1.x, state.s2.y - state.s1.y);
    if (part.size !== n) {
      showApology(blocksView, `${n} cosets`, "the grid is too small. Sorry.");
      return;
    }
    const list = Core.blocks(state.M, state.N, state.s1, state.s2);
    if (list.length > Core.BLOCKS_LIMIT) {
      showApology(blocksView, `${list.length} blocks`, "the block list is too long. Sorry.");
      return;
    }
    const stats = Core.blockStats(list, part.size);
    const intro = document.createElement("p");
    intro.className = "block-stats";
    const show = (x) => (x === null ? "–" : x);
    intro.textContent = `v = ${stats.v}, b = ${stats.b}, r = ${show(stats.r)}, k = ${show(stats.k)}, lambda = ${show(stats.lambda)}`;
    blocksView.appendChild(intro);
    const ol = document.createElement("ol");
    ol.className = "block-list";
    for (const [i, j, k] of list) {
      const li = document.createElement("li");
      li.textContent = `{${i}, ${j}, ${k}}`;
      ol.appendChild(li);
    }
    blocksView.appendChild(ol);
  }

  /* ---------------------------------------------------------------- render */

  function describe(part) {
    const n = Core.norm(state.s2.x - state.s1.x, state.s2.y - state.s1.y);
    const a = state.s2.x - state.s1.x;
    const b = state.s2.y - state.s1.y;
    const count = part.size === n ? `${n} coset${n === 1 ? "" : "s"}` : `${part.size} of ${n} cosets`;
    const shown = state.view === "grid" ? "the grid" : state.view === "table" ? "the table" : "the block list";
    return `${state.M} x ${state.N} grid: ${count} (a = ${a}, b = ${b}, a^2 + ab + b^2 = ${n}). Showing ${shown}.`;
  }

  function render(rebuild) {
    if (rebuild) buildGrid();
    if (!state.s1 || !state.s2) {
      // Nothing picked yet (or only one dot): the plain grid.
      for (const d of layout.dots) {
        const node = nodeAt(d.i, d.j);
        const sel = (state.s1 && state.s1.x === d.i && state.s1.y === d.j) ||
          (state.s2 && state.s2.x === d.i && state.s2.y === d.j);
        node.setAttribute("class", "dot" + (sel ? " sel" : ""));
        node.setAttribute("r", sel ? dotR * 1.25 : dotR);
      }
      board.clear(labelsLayer);
      if (state.s1) board.label({ x: dotX(state.s1), y: dotY(state.s1) }, "A", "sel-label", 0, -dotR - 4, labelsLayer);
      tableView.textContent = "";
      blocksView.textContent = "";
      const has = state.s1 ? "1 dot picked. Pick a second dot." : "Pick a dot to start.";
      say(`${state.M} x ${state.N} grid. ${has}`);
    } else {
      const part = paintGrid();
      paintTable(part);
      paintBlocks(part);
      say(describe(part), Core.result(state));
    }
    for (const input of viewInputs) input.checked = input.value === state.view;
    if (document.activeElement !== sizeM) sizeM.value = String(state.M);
    if (document.activeElement !== sizeN) sizeN.value = String(state.N);
    equalBox.checked = equal;
    tableView.hidden = state.view !== "table";
    blocksView.hidden = state.view !== "blocks";
    gridView.hidden = state.view !== "grid";
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ the inputs */

  function pick(p) {
    state = Core.click(state, p);
    render(false);
  }

  function dotFrom(target) {
    const el = target.closest ? target.closest("circle.dot") : null;
    if (!el) return null;
    return { x: Number(el.dataset.i), y: Number(el.dataset.j) };
  }

  dotsLayer.addEventListener("click", (e) => {
    const p = dotFrom(e.target);
    if (p) pick(p);
  });

  dotsLayer.addEventListener("keydown", (e) => {
    const p = dotFrom(e.target);
    if (!p) return;
    const moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] };
    if (moves[e.key]) {
      e.preventDefault();
      const [di, dj] = moves[e.key];
      const i = Math.max(0, Math.min(state.M - 1, p.x + di));
      const j = Math.max(0, Math.min(state.N - 1, p.y + dj));
      rove(i, j);
      nodeAt(i, j).focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(p);
    }
  });

  dotsLayer.addEventListener("focusin", (e) => {
    const p = dotFrom(e.target);
    if (p) rove(p.x, p.y);
  });

  function resize(M, N) {
    state = Core.setSize(state, M, N);
    render(true);
  }

  sizeM.addEventListener("input", () => {
    const m = Number(sizeM.value);
    if (!Number.isFinite(m)) return;
    resize(m, equal ? m : state.N);
  });
  sizeN.addEventListener("input", () => {
    const n = Number(sizeN.value);
    if (!Number.isFinite(n)) return;
    resize(equal ? n : state.M, n);
  });
  equalBox.addEventListener("change", () => {
    equal = equalBox.checked;
    if (equal) resize(state.M, state.M);
    else render(false);
  });
  clearBtn.addEventListener("click", () => {
    state = { ...state, s1: null, s2: null };
    render(false);
  });
  for (const input of viewInputs) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.setView(state, input.value);
      render(false);
    });
  }

  render(true);
})();

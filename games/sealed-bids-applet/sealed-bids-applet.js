"use strict";

/*
 * Sealed Bids II: the page for SealedBidsApplet. It draws the bid table, the
 * computations and the cash chart, and turns presses into calls on
 * sealed-bids-applet-core.js. The table is HTML (it is a table of numbers, so
 * screen readers and the keyboard get it for free); the chart is SVG drawn
 * with the shared Geom helper.
 */

(() => {
  const Core = SealedBidsAppletCore;
  const $ = (id) => document.getElementById(id);

  const tableEl = $("bidTable");
  const statusEl = $("status");
  const logEl = $("log");
  const chartEl = $("chart");
  const workEl = $("work");
  const playersInput = $("playersInput");
  const itemsInput = $("itemsInput");
  const namesInput = $("namesInput");
  const sharesBtn = $("sharesBtn");
  const firstBtn = $("firstBtn");
  const finalBtn = $("finalBtn");
  const restartBtn = $("restartBtn");

  let state = Core.start({});

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js).
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* --------------------------------------------------------------- the table */

  function cell(text, cls) {
    const td = document.createElement("td");
    td.textContent = text;
    if (cls) td.className = cls;
    return td;
  }

  function buildTable() {
    const n = state.players.length;
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.scope = "col";
    corner.textContent = "Item";
    headRow.append(corner);
    for (const name of state.players) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = name;
      headRow.append(th);
    }
    thead.append(headRow);

    const tbody = document.createElement("tbody");
    for (let i = 0; i < state.items; i++) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = String(i + 1);
      tr.append(th);
      for (let p = 0; p < n; p++) {
        const td = document.createElement("td");
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "0.01";
        input.inputMode = "decimal";
        input.value = state.bids[i][p].toFixed(2);
        input.dataset.item = String(i);
        input.dataset.player = String(p);
        input.setAttribute("aria-label", `Item ${i + 1}, bid by ${state.players[p]}`);
        td.append(input);
        tr.append(td);
      }
      tbody.append(tr);
    }

    const rows = [
      ["Total", state.totals],
      ["Fair-dollar share", state.fairShares],
      ["$ value of items received", state.winnings],
      ["Owes to (owed by) estate", state.owes],
      ["Cash distribution", state.finals],
    ];
    for (const [label, values] of rows) {
      if (!values) continue;
      const tr = document.createElement("tr");
      tr.className = "special";
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = label;
      tr.append(th);
      for (const v of values) tr.append(cell(Core.money(v), v < 0 ? "negative" : "positive"));
      tbody.append(tr);
    }

    tableEl.replaceChildren(thead, tbody);
  }

  /* ---------------------------------------------------------------- the log */

  function buildLog() {
    const lines = state.log.map((line) => {
      const p = document.createElement("p");
      if (!line) p.className = "gap";
      else if (line === "FIRST SETTLEMENT" || line === "FINAL SETTLEMENT") p.className = "head";
      p.textContent = line;
      return p;
    });
    logEl.replaceChildren(...lines);
  }

  /* -------------------------------------------------------------- the chart */

  function buildChart() {
    chartEl.replaceChildren();
    const values = state.finals || state.owes;
    if (!values) {
      chartEl.setAttribute("viewBox", "0 0 360 10");
      chartEl.setAttribute("aria-label", "The cash chart appears when the bids are processed");
      return;
    }
    const n = values.length;
    const rowH = 16;
    const top = 18;
    const zero = 200;
    const left = 58;
    const right = 356;
    const height = top + n * rowH + 6;
    chartEl.setAttribute("viewBox", `0 0 360 ${height}`);
    const heading = state.finals ? "Final cash" : "Value of items received minus fair share";
    chartEl.setAttribute("aria-label",
      `${heading}, by player: ` + values.map((v, p) => `${state.players[p]} ${Core.money(v)}`).join(", "));

    const board = Geom.board(chartEl);
    const layer = board.layer("chart");
    const max = Math.max(1, ...values.map((v) => Math.abs(v)));
    const scale = Math.min(zero - left, right - zero) / max;
    board.el("line", { x1: zero, y1: top - 6, x2: zero, y2: top + n * rowH, class: "axis" }, null, layer);
    values.forEach((v, p) => {
      const y = top + p * rowH;
      board.label({ x: 4, y: y + 11 }, state.players[p], "name", 0, 0, layer);
      const width = Math.abs(v) * scale;
      if (width > 0.4) {
        board.el("rect", {
          x: v >= 0 ? zero : zero - width,
          y: y + 2,
          width,
          height: rowH - 5,
          rx: 2,
          class: v >= 0 ? "pay" : "receive",
        }, null, layer);
      }
      board.label({ x: right, y: y + 11 }, Core.money(v), `amount ${v >= 0 ? "pay" : "receive"}`, 0, 0, layer);
    });
  }

  /* ---------------------------------------------------------------- render */

  function render(options = {}) {
    playersInput.value = String(state.players.length);
    itemsInput.value = String(state.items);
    namesInput.value = state.players.join(",");
    if (options.table !== false) buildTable();
    sharesBtn.disabled = state.stage !== "bids";
    firstBtn.disabled = state.stage !== "first";
    finalBtn.disabled = state.stage !== "final";
    restartBtn.disabled = state.stage === "bids";
    workEl.hidden = !state.totals;
    buildLog();
    buildChart();

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.summary(state));
  }

  /* ---------------------------------------------------------------- controls */

  function resizePlayers(n) {
    state = Core.setPlayers(state, n);
    say("");
    render();
  }

  function resizeItems(n) {
    state = Core.setItems(state, n);
    say("");
    render();
  }

  function readNames() {
    state = Core.setNames(state, namesInput.value);
    say("Names read.");
    render();
  }

  $("playersDown").addEventListener("click", () => resizePlayers(state.players.length - 1));
  $("playersUp").addEventListener("click", () => resizePlayers(state.players.length + 1));
  $("itemsDown").addEventListener("click", () => resizeItems(state.items - 1));
  $("itemsUp").addEventListener("click", () => resizeItems(state.items + 1));
  playersInput.addEventListener("change", () => resizePlayers(Number(playersInput.value) || Core.MIN_PLAYERS));
  itemsInput.addEventListener("change", () => resizeItems(Number(itemsInput.value) || Core.MIN_ITEMS));
  $("namesBtn").addEventListener("click", readNames);
  namesInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      readNames();
    }
  });

  tableEl.addEventListener("change", (event) => {
    const input = event.target.closest("input[data-item]");
    if (!input) return;
    const item = Number(input.dataset.item);
    const player = Number(input.dataset.player);
    const before = state.stage;
    state = Core.setBid(state, item, player, input.value);
    input.value = state.bids[item][player].toFixed(2);
    if (before === "bids") render({ table: false });
    else render();
  });

  sharesBtn.addEventListener("click", () => {
    const next = Core.processShares(state);
    if (!next) return;
    state = next;
    say("Fair shares are in. Now give each item to its highest bidder.");
    render();
  });

  firstBtn.addEventListener("click", () => {
    const next = Core.processFirst(state);
    if (!next) return;
    state = next;
    say("Items are awarded. Now settle the cash.");
    render();
  });

  finalBtn.addEventListener("click", () => {
    const next = Core.processFinal(state);
    if (!next) return;
    state = next;
    const cash = state.finals.reduce((a, b) => a + b, 0);
    say(`Settled. The cash payments add up to ${Core.money(cash)}.`, "done");
    render();
  });

  restartBtn.addEventListener("click", () => {
    state = Core.restart(state);
    say("Back to the bids.");
    render();
  });

  say("Edit the bids, then work out the fair shares.");
  render();
})();

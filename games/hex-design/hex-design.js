"use strict";

/*
 * The page for Hex Design: drawing and input only; the grid rule is in
 * hex-design-core.js. The stage holds one SVG rhombus of n by n dots. Pick two
 * dots and the two products p * q and q * p light up, exactly the two dots the
 * applet colours in DrawProducts. Dots are a roving keyboard grid: Tab reaches
 * one dot, the arrow keys move between dots, Enter or Space picks.
 */

(() => {
  const Core = HexDesignCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const resetBtn = document.getElementById("resetBtn");
  const wrapInputs = [...document.querySelectorAll('input[name="wrap"]')];

  const gridLayer = board.layer("grid");
  const labelsLayer = board.layer("labels");

  let state = Core.start({ n: Number(nInput.value) });
  let focusAt = [0, 0];
  let dots = [];                       // dots[i][j] = its <circle>

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const name = (p) => `row ${p[0] + 1}, column ${p[1] + 1}`;

  function buildGrid() {
    board.clear(gridLayer);
    dots = [];
    const r = Core.dotRadius(state.n);
    for (let i = 0; i < state.n; i++) {
      dots[i] = [];
      for (let j = 0; j < state.n; j++) {
        const p = Core.pointAt(state.n, i, j);
        const node = board.el("circle", {
          cx: p.x, cy: p.y, r,
          tabindex: i === focusAt[0] && j === focusAt[1] ? "0" : "-1",
          role: "button",
          "aria-label": `Dot ${name([i, j])}`,
        }, "dot", gridLayer);
        node.addEventListener("keydown", (e) => onKey(e, i, j));
        node.addEventListener("focus", () => { focusAt = [i, j]; });
        dots[i][j] = node;
      }
    }
  }

  /** The dot nearest a point in board units: the whole board is a hit area. */
  function nearestDot(local) {
    let best = [0, 0], bestD = Infinity;
    for (let i = 0; i < state.n; i++) for (let j = 0; j < state.n; j++) {
      const p = Core.pointAt(state.n, i, j);
      const d = (p.x - local.x) ** 2 + (p.y - local.y) ** 2;
      if (d < bestD) { bestD = d; best = [i, j]; }
    }
    return best;
  }

  function moveFocus(i, j) {
    const n = state.n;
    focusAt = [Math.min(n - 1, Math.max(0, i)), Math.min(n - 1, Math.max(0, j))];
    syncTabindex();
    dots[focusAt[0]][focusAt[1]].focus();
  }

  function onKey(e, i, j) {
    const keys = {
      ArrowRight: [1, 0], ArrowLeft: [-1, 0],
      ArrowUp: [0, 1], ArrowDown: [0, -1],
      Home: [-i, -j], End: [state.n - 1 - i, state.n - 1 - j],
    };
    if (keys[e.key]) {
      e.preventDefault();
      moveFocus(i + keys[e.key][0], j + keys[e.key][1]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(i, j);
    }
  }

  function pick(i, j) {
    focusAt = [i, j];
    state = Core.click(state, i, j);
    render();
    syncTabindex();
  }

  function syncTabindex() {
    for (let a = 0; a < state.n; a++) for (let b = 0; b < state.n; b++) {
      dots[a][b].setAttribute("tabindex", a === focusAt[0] && b === focusAt[1] ? "0" : "-1");
    }
  }

  function describe() {
    const { n, wrap } = state;
    if (!state.first) {
      return `Rhombus of ${n} by ${n} dots. Pick any dot to start; the applet's wrap is ${wrap ? "on" : "off"}.`;
    }
    if (!state.second) {
      return `First dot: ${name(state.first)}. Pick a second dot to see the two products.`;
    }
    const parts = Core.derived(state).map((d) => {
      const role = d.which === 0 ? "p * q" : "q * p";
      if (!d.inside) {
        return d.raw.join(",") === `${d.i},${d.j}`
          ? `${role} is (${d.i}, ${d.j}), off the board`
          : `${role} would be (${d.raw[0]}, ${d.raw[1]}), off the board`;
      }
      const wrapped = d.raw[0] !== d.i || d.raw[1] !== d.j;
      return `${role} = (${d.i}, ${d.j})${wrapped ? `, wrapped from (${d.raw[0]}, ${d.raw[1]})` : ""}`;
    });
    return `${name(state.first)} and ${name(state.second)}, as (row, column) counted from the bottom-left: ${parts.join("; ")}.`;
  }

  function render() {
    const n = state.n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      dots[i][j].setAttribute("class", "dot");
    }
    const mark = (p, cls) => {
      if (p && p[0] >= 0 && p[0] < n && p[1] >= 0 && p[1] < n) {
        dots[p[0]][p[1]].setAttribute("class", `dot ${cls}`);
      }
    };
    mark(state.first, "pick1");
    mark(state.second, "pick2");
    for (const d of Core.derived(state)) {
      if (d.inside) mark([d.i, d.j], d.which === 0 ? "derived-a" : "derived-b");
    }
    const first = state.first;
    const second = state.second;
    const chosen = first && second;
    const legend = document.getElementById("legend");
    legend.textContent = chosen
      ? `Dots: ${name(first)} and ${name(second)}. Ring: p * q. Dashed ring: q * p.`
      : `Dots: ${state.n} by ${state.n}. Pick two and their two products light up.`;
    say(describe(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  nInput.addEventListener("change", () => {
    let n = Number(nInput.value);
    if (!Number.isFinite(n)) n = Core.DEFAULT_N;
    n = Math.min(Core.MAX_N, Math.max(Core.MIN_N, Math.trunc(n)));
    nInput.value = String(n);
    state = Core.setN(state, n);
    focusAt = [0, 0];
    buildGrid();
    render();
  });

  for (const input of wrapInputs) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.setWrap(state, input.value === "wrap");
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    const wrap = state.wrap;
    state = Core.start({ n: state.n, wrap });
    focusAt = [0, 0];
    buildGrid();
    render();
  });

  buildGrid();
  render();
  board.root.addEventListener("pointerdown", (e) => {
    const [i, j] = nearestDot(board.toLocal(e.clientX, e.clientY));
    focusAt = [i, j];
    dots[i][j].focus();
    pick(i, j);
  });
  board.label({ x: 180, y: 292 }, "Row grows right, column grows up-right.", "caption", 0, 0, labelsLayer);
})();

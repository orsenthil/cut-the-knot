"use strict";

/*
 * The page for Memory Wheel: drawing and input only. The rules are in
 * memory-wheel-core.js. The stage shows the ring of symbols as a wheel (when
 * it is small enough to read), a window of n symbols that the player slides
 * round it, and below, the applet's own string, with the window marked.
 */

(function () {
  const Core = MemoryWheelCore;
  const NS = "http://www.w3.org/2000/svg";
  const stageEl = document.getElementById("stage");
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const nInput = document.getElementById("nInput");
  const radixInput = document.getElementById("radixInput");
  const WHEEL_MAX = 96; // largest ring drawn as a wheel

  let state = null;

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function build() {
    stageEl.textContent = "";
    const size = Core.ringSize(state);

    if (size <= WHEEL_MAX) {
      const wheel = svg("svg", { viewBox: "-110 -110 220 220", class: "mw-wheel", role: "img",
        "aria-label": "The ring of " + size + " symbols" }, stageEl);
      const r = 88;
      const font = Math.max(6, Math.min(16, (2 * Math.PI * r) / size * 0.8));
      for (let i = 0; i < size; i++) {
        const a = (2 * Math.PI * i) / size - Math.PI / 2;
        const x = r * Math.cos(a), y = r * Math.sin(a);
        const g = svg("g", { class: "mw-cell", "data-i": i }, wheel);
        svg("circle", { cx: x.toFixed(2), cy: y.toFixed(2), r: (font * 0.75).toFixed(2) }, g);
        const t = svg("text", { x: x.toFixed(2), y: (y + font * 0.35).toFixed(2), "font-size": font.toFixed(1) }, g);
        t.textContent = state.text[i];
      }
      const mid = svg("text", { x: 0, y: 6, class: "mw-mid", "font-size": 18 }, wheel);
      mid.setAttribute("id", "mwMid");
    }

    const seq = document.createElement("p");
    seq.className = "mw-seq";
    seq.id = "mwSeq";
    seq.setAttribute("aria-label", "The string of symbols");
    for (let i = 0; i < state.text.length; i++) {
      const s = document.createElement("span");
      s.textContent = state.text[i];
      s.dataset.i = i;
      seq.appendChild(s);
    }
    if (state.truncated) seq.appendChild(document.createTextNode(", etc."));
    stageEl.appendChild(seq);

    const row = document.createElement("div");
    row.className = "mw-row";
    const prev = document.createElement("button");
    prev.type = "button"; prev.id = "prevBtn"; prev.textContent = "◀ Back"; prev.setAttribute("aria-label", "Move the window back one place");
    const next = document.createElement("button");
    next.type = "button"; next.id = "nextBtn"; next.textContent = "Forward ▶"; next.setAttribute("aria-label", "Move the window forward one place");
    const range = document.createElement("input");
    range.type = "range"; range.id = "posRange"; range.min = 0; range.max = Core.positions(state) - 1; range.value = 0;
    range.setAttribute("aria-label", "Place of the window");
    row.append(prev, range, next);
    stageEl.appendChild(row);
    prev.addEventListener("click", () => play("prev"));
    next.addEventListener("click", () => play("next"));
    range.addEventListener("input", () => play({ at: Number(range.value) }));
  }

  function render() {
    const size = Core.ringSize(state);
    const k = state.n;
    document.querySelectorAll("#mwSeq span").forEach((s) => {
      const i = Number(s.dataset.i);
      s.classList.toggle("on", i >= state.at && i < state.at + k);
    });
    document.querySelectorAll(".mw-cell").forEach((g) => {
      const i = Number(g.dataset.i);
      g.classList.toggle("on", (i - state.at + size) % size < k);
    });
    const w = Core.windowAt(state, state.at);
    const mid = document.getElementById("mwMid");
    if (mid) mid.textContent = w;
    const range = document.getElementById("posRange");
    if (range) range.value = state.at;
    say("Window at place " + (state.at + 1) + " of " + Core.positions(state) + ": " + w +
      ". No other place on the ring reads " + w + ".");
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function play(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  function newGame() {
    state = Core.start({ n: nInput.value, radix: radixInput.value });
    nInput.value = state.n;
    radixInput.value = state.radix;
    build();
    render();
    const note = state.truncated
      ? " The string has " + state.lengthText + " symbols; the first " + state.text.length + " are shown."
      : "";
    const first = statusEl.textContent;
    say("Every one of the " + state.ring + " strings of " + state.n + " symbols (from " + state.radix + " kinds) appears once round the ring." + note + " " + first);
  }

  function fillSelect(sel, value) {
    for (let v = Core.MIN; v <= Core.MAX; v++) {
      const o = document.createElement("option");
      o.value = v; o.textContent = v;
      sel.appendChild(o);
    }
    sel.value = value;
  }
  fillSelect(nInput, Core.DEFAULT_N);
  fillSelect(radixInput, Core.DEFAULT_RADIX);

  newBtn.addEventListener("click", newGame);
  nInput.addEventListener("change", newGame);
  radixInput.addEventListener("change", newGame);
  stageEl.addEventListener("keydown", (e) => {
    if (e.target.id === "posRange") return; // the slider has its own arrows
    if (e.key === "ArrowRight") { play("next"); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { play("prev"); e.preventDefault(); }
  });

  newGame();
})();

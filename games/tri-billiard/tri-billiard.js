"use strict";

/*
 * Tri Billiard: drawing and input only. The rules are in tri-billiard-core.js.
 * The play area is an SVG board (400 x 250): the triangle with three draggable
 * corner handles, a fourth handle for the starting point on the side between
 * the first two corners, and the ball's path as up to 100 straight legs. The
 * controls are the applet's: the number of legs (1..100), "Show orthic
 * triangle", "Show altitudes" and "Stop at beginning". Nothing to win or lose.
 */

(() => {
  const Core = TriBilliardCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nDecBtn = document.getElementById("nDecBtn");
  const nIncBtn = document.getElementById("nIncBtn");
  const orthicBox = document.getElementById("orthicBox");
  const altBox = document.getElementById("altBox");
  const stopBox = document.getElementById("stopBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start();

  const altLayer = board.layer("altitudes");
  const orthicLayer = board.layer("orthic");
  const sideLayer = board.layer("sides");
  const pathLayer = board.layer("path");
  const markLayer = board.layer("marks");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const altEls = [0, 1, 2].map(() => board.segment(zero, zero, "alt-line", altLayer));
  const orthicEls = [0, 1, 2].map(() => board.segment(zero, zero, "orthic-line", orthicLayer));
  const sideEls = [0, 1, 2].map(() => board.segment(zero, zero, "side-line", sideLayer));
  const legEls = Array.from({ length: Core.MAX_N }, () => board.segment(zero, zero, "leg", pathLayer));
  const startDot = board.point(zero, "start-dot", 4, markLayer);

  const NAMES = ["A", "B", "C"];
  const vertexHandles = [0, 1, 2].map((i) =>
    board.handle(NAMES[i], state.pts[i], {
      r: 8,
      step: 3,
      shift: 12,
      cls: "geom-handle vertex-handle",
      layer: handleLayer,
      label: "Corner " + NAMES[i] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      clamp: (p) => Core.withVertex(state, i, p).pts[i],
      onMove: (p) => {
        state = Core.withVertex(state, i, p);
        render();
      },
    })
  );

  const startHandle = board.handle("S", Core.startPoint(state), {
    r: 7,
    step: 3,
    shift: 12,
    cls: "geom-handle start-handle",
    layer: handleLayer,
    label: "Starting point on side AB. Drag it, or focus it and use the arrow keys, to slide it along the side.",
    describe: () => "Pick " + Math.round(state.t * 100) + " percent of the way from A to B",
    clamp: (p) => Core.startPoint(Core.withStartNear(state, p)),
    onMove: (p) => {
      state = Core.withStartNear(state, p);
      render();
    },
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const REASONS = {
    limit: (t) => "stopped after " + t.legs + " leg" + (t.legs === 1 ? "" : "s") + ", the number you asked for",
    revisit: (t) => "stopped after " + t.legs + " leg" + (t.legs === 1 ? "" : "s") + ": the ball is back at a point it already visited, so it would just repeat",
    back: (t) => "is back at the start after " + t.legs + " leg" + (t.legs === 1 ? "" : "s"),
    stuck: (t) => "stopped after " + t.legs + " leg" + (t.legs === 1 ? "" : "s") + ": the ball found no side to hit",
  };

  function syncControls() {
    if (document.activeElement !== nInput) nInput.value = String(state.n);
    nDecBtn.disabled = state.n <= Core.MIN_N;
    nIncBtn.disabled = state.n >= Core.MAX_N;
    orthicBox.checked = state.orthic;
    altBox.checked = state.altitudes;
    stopBox.checked = state.stopAtStart;
  }

  function render() {
    const P = state.pts;
    const F = Core.feet(state);
    const t = Core.trace(state);
    const kind = Core.kind(state);

    for (let i = 0; i < 3; i++) {
      sideEls[i].set(P[(i + 1) % 3], P[(i + 2) % 3]);
      // the altitude from vertex i down to its foot on side i
      altEls[i].set(P[i], F[i]).show(state.altitudes);
      // orthic triangle sides: F_i to F_{i+1}
      orthicEls[i].set(F[i], F[(i + 1) % 3]).show(state.orthic);
      vertexHandles[i].set(P[i]);
    }
    const s0 = Core.startPoint(state);
    startHandle.set(s0);
    startDot.set(s0, 3);

    for (let i = 0; i < legEls.length; i++) {
      const on = i < t.legs;
      legEls[i].show(on);
      if (!on) continue;
      legEls[i].set(t.points[i], t.points[i + 1]);
      legEls[i].node.setAttribute(
        "class",
        i + 1 === state.n ? "leg is-last" : "leg"
      );
    }

    syncControls();

    const label = { acute: "acute", right: "right-angled", obtuse: "obtuse", flat: "flat" }[kind];
    let message = "The triangle is " + label + ". The ball " + REASONS[t.reason](t) + ".";
    if (state.stopAtStart && t.reason !== "back") {
      message += " With Stop at beginning it only stops when it is home again.";
    }
    say(message);

    if (window.Track) window.Track.state(state);
  }

  function setN(v) {
    const parsed = Number(v);
    if (!Number.isFinite(parsed)) { syncControls(); return; }
    state = Core.withN(state, parsed);
    render();
  }

  nDecBtn.addEventListener("click", () => setN(state.n - 1));
  nIncBtn.addEventListener("click", () => setN(state.n + 1));
  nInput.addEventListener("change", () => { setN(nInput.value); nInput.value = String(state.n); });
  orthicBox.addEventListener("change", () => { state = Core.withFlag(state, "orthic", orthicBox.checked); render(); });
  altBox.addEventListener("change", () => { state = Core.withFlag(state, "altitudes", altBox.checked); render(); });
  stopBox.addEventListener("change", () => { state = Core.withFlag(state, "stopAtStart", stopBox.checked); render(); });
  resetBtn.addEventListener("click", () => { state = Core.start(); render(); });

  board.onTheme(render);
  render();
})();

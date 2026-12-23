"use strict";

/*
 * The page for Poly Star: drawing and input only; every position change comes
 * from poly-star-core.js. One SVG holds the guide circle, the polygon joined
 * in index order and up to 34 focusable vertex handles. Go plays the applet's
 * 8n alternating twist; ticking "Drag manually" lets a pointer or the arrow
 * keys turn one vertex and swings the two parity classes apart. There is no
 * win or loss: exploring the picture finishes the play.
 */

(function () {
  const C = PolyStarCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const dInput = document.getElementById("dInput");
  const goBtn = document.getElementById("goBtn");
  const stopBtn = document.getElementById("stopBtn");
  const manualInput = document.getElementById("manualInput");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board("board");
  const layers = {
    guides: board.layer("guides"),
    shape: board.layer("shape"),
    centre: board.layer("centre"),
    handles: board.layer("handles"),
  };
  const centre = { x: C.CX, y: C.CY };
  const guide = board.circle(centre, C.RADIUS, "guide-circle", layers.guides);
  const radiusLine = board.segment(centre, { x: C.CX + C.RADIUS, y: C.CY }, "radius-line", layers.guides);
  const star = board.polygon([centre], "star-shape", layers.shape);
  const centreDot = board.point(centre, "centre-dot", 4, layers.centre);

  let state = C.start({});
  let note = "";
  let timer = null;

  /** Show one status line. "done" is how the record sees an explored demo. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Keep a keyboard-driven vertex on the same circle as the applet's dots. */
  function onCircle(p) {
    const a = Math.atan2(p.y - C.CY, p.x - C.CX);
    if (!Number.isFinite(a) || Math.hypot(p.x - C.CX, p.y - C.CY) < 1e-9) {
      return { x: C.CX + C.RADIUS, y: C.CY };
    }
    return C.onCircle(a);
  }

  const handles = Array.from({ length: C.MAX_N }, (_, i) => board.handle("V" + (i + 1), centre, {
    r: 11,
    step: 6,
    shift: 5,
    layer: layers.handles,
    clamp: (p) => onCircle(p),
    label: "Vertex " + (i + 1) + ". Drag it, or focus it and use the arrow keys to turn it",
    describe: (p, name) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) +
      "; tick Drag manually first to move it",
    onMove: (p, name) => {
      const index = Number(name.slice(1)) - 1;
      if (!state.manual) {
        say("Tick Drag manually first; Go is the way to slide the vertices while it is off.");
        render();
        return;
      }
      apply(C.drag(state, index, p),
        "Vertex " + (index + 1) + " turned by " + Math.round(C.computeAngle(centre, C.onCircle(C.TAU * state.d / state.n * index), p) * 180 / Math.PI) +
        " degrees. Dots of one parity slide one way, the other parity slides the other way.");
    },
  }));

  function statusText() {
    const total = 8 * state.n;
    if (note) return note;
    if (state.running) {
      return "Playing: step " + state.step + " of " + total +
        ". Alternating vertices slide in opposite directions around the circle.";
    }
    if (state.manual) {
      return "Drag manually is on. Drag a vertex, or focus it and use the arrow keys (Shift for bigger steps), to turn the two parity classes apart.";
    }
    if (state.step >= total && total > 0) {
      return "Animation finished after " + total + " steps: every vertex has made a full turn and the picture is back where it began.";
    }
    return "The star starts at {" + state.n + "/" + state.d +
      "}: n dots on a circle, joined every d dots. Press Go to slide them, or tick Drag manually to move one yourself.";
  }

  function draw() {
    star.set(state.points);
    radiusLine.set(centre, state.points[0]);
    handles.forEach((h, i) => {
      h.show(i < state.n);
      if (i < state.n) h.set(state.points[i]);
    });
  }

  function render() {
    draw();
    goBtn.disabled = state.manual || state.running;
    stopBtn.disabled = !state.running;
    manualInput.checked = state.manual;
    if (nInput.value !== String(state.n)) nInput.value = String(state.n);
    dInput.max = String(state.n - 1);
    if (dInput.value !== String(state.d)) dInput.value = String(state.d);

    say(statusText(), C.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(next, message) {
    if (!next) {
      say("That drag could not be measured. Try a point away from the circle's centre.");
      return false;
    }
    state = next;
    note = message;
    render();
    return true;
  }

  function stopTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      const next = C.advance(state);
      state = next;
      note = "";
      if (!next.running) stopTimer();
      render();
    }, 55);
  }

  goBtn.addEventListener("click", () => {
    stopTimer();
    apply(C.go(state), "Go: " + 8 * state.n + " short steps slide alternate vertices in opposite directions.");
    startTimer();
  });

  stopBtn.addEventListener("click", () => {
    stopTimer();
    apply(C.stop(state), "Stopped at step " + state.step + " of " + 8 * state.n + ". Press Go to start again.");
  });

  resetBtn.addEventListener("click", () => {
    stopTimer();
    apply(C.reset(state), "Reset: the {" + state.n + "/" + state.d + "} start is back and the animation is stopped.");
  });

  manualInput.addEventListener("change", () => {
    apply(C.setManual(state, manualInput.checked), manualInput.checked
      ? "Drag manually on: drag a vertex, or focus it and use the arrow keys. Go is switched off."
      : "Drag manually off: Go can slide the vertices again.");
  });

  nInput.addEventListener("input", () => {
    const next = C.setOptions(state, { n: nInput.value });
    apply(next, "n = " + next.n + ", d = " + next.d + ": the picture is reset; d is capped at n - 1.");
  });

  dInput.addEventListener("input", () => {
    const next = C.setOptions(state, { d: dInput.value });
    apply(next, "n = " + next.n + ", d = " + next.d + ": join every " + next.d + "th dot.");
  });

  board.onTheme(() => draw());
  render();
})();

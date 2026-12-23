"use strict";

/*
 * The page for Iterations On Parabola: drawing and input only. The orbit, the
 * pixel mapping and the 100 point stack are in iterations-on-parabola-core.js.
 *
 * The board is the applet's square, 520 units wide with its 11 unit margin, so
 * the drawn cobweb is the applet's own pixel picture. The dot on the bottom
 * line picks the starting number; clicking anywhere does the same, as the
 * applet's "click in the applet area to reset" does. Play ticks the iteration
 * every 200 ms, as the applet's thread did.
 */

(function () {
  const C = IterationsOnParabolaCore;
  const W = C.DEFAULT_WIDTH;
  const D = C.portD(W);

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const curve = board.layer("curve");
  const web = board.layer("cobweb");
  const dots = board.layer("dots");

  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const playBtn = document.getElementById("playBtn");
  const stepBtn = document.getElementById("stepBtn");
  const resetBtn = document.getElementById("resetBtn");

  /* ---------------------------------------------------------- the still parts */

  board.el("rect", { x: D.x, y: D.y, width: D.width, height: D.height }, "frame", guides);
  board.segment({ x: D.x, y: C.toDeviceY(0, W) }, { x: D.x + D.width, y: C.toDeviceY(0, W) }, "axis", guides);
  board.segment({ x: C.toDeviceX(0, W), y: D.y }, { x: C.toDeviceX(0, W), y: D.y + D.height }, "axis", guides);

  // y = x, the line every step bounces off.
  board.segment(
    { x: C.toDeviceX(C.PORT_R.x, W), y: C.toDeviceY(C.PORT_R.y, W) },
    { x: C.toDeviceX(C.PORT_R.x + C.PORT_R.width, W), y: C.toDeviceY(C.PORT_R.y + C.PORT_R.height, W) },
    "diagonal", curve,
  );

  // The parabola, sampled at every pixel column as the applet's DrawParabola does.
  {
    let d = "";
    for (let px = D.x; px <= D.x + D.width; px++) {
      const rx = C.toRealX(px, W);
      d += `${px === D.x ? "M" : "L"}${px} ${C.toDeviceY(C.F(rx), W)} `;
    }
    board.el("path", { d }, "parabola", curve);
  }

  const cobweb = board.el("polyline", { points: "" }, "cobweb", web);

  /* ------------------------------------------------------------- the position */

  let state = C.start({ width: W });
  let timer = null;

  const clampX = (x) => Geom.clamp(Math.round(x), D.x, D.x + D.width);

  /** Restart the orbit from a new starting pixel. */
  function restart(x0) {
    state = C.start({ width: W, x0: clampX(x0) });
    render();
  }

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

  /* --------------------------------------------------------------- the input */

  const x0Handle = board.handle("x0", { x: state.x0, y: C.toDeviceY(0, W) }, {
    step: 8,
    shift: 83, // Shift moves one whole unit of x (83 pixels)
    label: "Starting value on the bottom line: drag it or use the arrow keys",
    describe: (p) => `x = ${C.toRealX(p.x, W).toFixed(2)}`,
    clamp: (q) => ({ x: clampX(q.x), y: C.toDeviceY(0, W) }),
    onMove: (p) => restart(p.x),
  });

  // Clicking the picture anywhere else restarts from that x, as the applet does.
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    restart(board.toLocal(e.clientX, e.clientY).x);
  });

  /* ------------------------------------------------------------- the buttons */

  function tick() {
    state = C.step(state);
    render();
    // The applet ticks for ever; past the 2-cycle or the escape nothing new is
    // drawn, so the port stops the timer there. Play starts it again.
    if (C.fate(state) !== "running") pause();
  }

  function play() {
    if (timer) return;
    timer = setInterval(tick, C.TICK_MS);
    playBtn.textContent = "Pause";
  }

  function pause() {
    if (timer) clearInterval(timer);
    timer = null;
    playBtn.textContent = "Play";
  }

  playBtn.addEventListener("click", () => (timer ? pause() : play()));
  stepBtn.addEventListener("click", () => {
    pause();
    state = C.step(state);
    render();
  });
  resetBtn.addEventListener("click", () => restart(state.x0));

  /* --------------------------------------------------------------- the render */

  function render() {
    const last = state.points[state.points.length - 1];
    cobweb.setAttribute("points", state.points.map(([x, y]) => `${x},${y}`).join(" "));
    x0Handle.set({ x: state.x0, y: C.toDeviceY(0, W) });

    const value = C.F(C.toRealX(last[0], W));
    const x0 = C.toRealX(state.x0, W);
    readoutEl.textContent =
      `x₀ = ${x0.toFixed(2)} · f(x) = ${value.toFixed(3)} · ${state.points.length - 2} steps`;

    const fate = C.fate(state);
    if (fate === "two-cycle") say("Caught in the 2-cycle: 0 → 1 → 0 → 1 …", "done");
    else if (fate === "escapes") say("The numbers run away to −∞ from here.", "done");
    else if (fate === "fixed") say(`Stuck at the fixed point ${x0.toFixed(3)}.`, "done");
    else say("Following the cobweb: up to the parabola, across to the line, and up again.");

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ x0: +x0.toFixed(3), value: +value.toFixed(3), steps: state.points.length - 2, fate });
  }

  render();
  play();
})();

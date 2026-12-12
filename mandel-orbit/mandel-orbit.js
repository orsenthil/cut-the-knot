"use strict";

/*
 * Page for the Mandelbrot Set Explorer: drawing and input only; the rules are
 * in mandel-orbit-core.js. A 256x256 canvas holds the picture (drawn once from
 * the core's grid), a second canvas over it holds the orbit's segments and the
 * chosen point. Buttons: Iterate/Stop and Clear. Keyboard: arrow keys move a
 * cursor over the picture (Shift moves 8 pixels), Enter or Space chooses c.
 */

(function () {
  const Core = MandelOrbitCore;
  const N = Core.SIZE;
  const pic = document.getElementById("pic");
  const orb = document.getElementById("orb");
  const statusEl = document.getElementById("status");
  const goBtn = document.getElementById("goBtn");
  const clearBtn = document.getElementById("clearBtn");
  const coordEl = document.getElementById("coord");
  const wrap = document.getElementById("wrap");

  let state = Core.start();
  let segments = [];          // [x1, y1, x2, y2] per orbit step, in canvas pixels
  let cursor = { x: N >> 1, y: N >> 1 };
  let timer = null;

  /** Shows a line under the game; "done" marks the play as finished. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function token(name, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  function drawPicture() {
    const ctx = pic.getContext("2d");
    const img = ctx.createImageData(N, N);
    const pal = Core.palette();
    const grid = Core.renderGrid();
    for (let i = 0; i < grid.length; i++) {
      const c = pal[grid[i]];
      img.data[4 * i] = c[0];
      img.data[4 * i + 1] = c[1];
      img.data[4 * i + 2] = c[2];
      img.data[4 * i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawOrbit() {
    const ctx = orb.getContext("2d");
    ctx.clearRect(0, 0, N, N);
    ctx.lineWidth = 1;
    ctx.strokeStyle = token("--accent", "#e11d48");
    ctx.beginPath();
    for (const s of segments) {
      ctx.moveTo(s[0] + 0.5, s[1] + 0.5);
      ctx.lineTo(s[2] + 0.5, s[3] + 0.5);
    }
    ctx.stroke();
    if (state.c) {
      ctx.fillStyle = token("--good", "#16a34a");
      ctx.fillRect(startPx.x - 2, startPx.y - 2, 5, 5);
    }
    // the keyboard cursor: a small cross
    if (document.activeElement === pic) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cursor.x - 6, cursor.y + 0.5); ctx.lineTo(cursor.x + 7, cursor.y + 0.5);
      ctx.moveTo(cursor.x + 0.5, cursor.y - 6); ctx.lineTo(cursor.x + 0.5, cursor.y + 7);
      ctx.stroke();
    }
  }
  let startPx = { x: 0, y: 0 };

  function fmt(v) {
    return Number.isFinite(v) ? v.toPrecision(6) : String(v);
  }

  function render() {
    goBtn.disabled = !state.c;
    goBtn.textContent = state.running ? "Stop" : "Iterate";
    goBtn.setAttribute("aria-pressed", state.running ? "true" : "false");
    drawOrbit();
    if (window.Track) window.Track.state({
      c: state.c, z: state.z, steps: state.steps, running: state.running,
    });
  }

  function describe() {
    if (!state.c) return;
    const z = state.z;
    const big = !(z.a * z.a + z.b * z.b <= Core.ESCAPE) ;
    const txt = "c = " + fmt(state.c.a) + " + " + fmt(state.c.b) + "i. Step " + state.steps +
      ": z = " + fmt(z.a) + " + " + fmt(z.b) + "i" +
      (big ? " (|z|² is past " + Core.ESCAPE + ": this point is running away)" : "");
    say(txt, state.steps >= 1 ? "done" : "");
  }

  function stopTimer() {
    if (timer !== null) { clearInterval(timer); timer = null; }
  }

  function tick() {
    const prev = state;
    state = Core.step(state);
    if (!state) { state = prev; return; }
    segments.push([prev.p1.x, prev.p1.y, state.p1.x, state.p1.y]);
    describe();
    render();
  }

  function setRunning(on) {
    state = Core.setRunning(state, on);
    stopTimer();
    if (state.running) timer = setInterval(tick, Core.STEP_MS);
    render();
  }

  function choose(px, py) {
    const next = Core.click(state, px, py);
    if (!next) return;
    state = next;
    segments = [];
    startPx = { x: px, y: py };
    describe();
    say("c = " + fmt(state.c.a) + " + " + fmt(state.c.b) + "i chosen. Press Iterate to follow its orbit.", "");
    render();
  }

  function pixelFromEvent(ev) {
    const r = pic.getBoundingClientRect();
    return {
      x: Math.floor(((ev.clientX - r.left) * N) / r.width),
      y: Math.floor(((ev.clientY - r.top) * N) / r.height),
    };
  }

  wrap.addEventListener("click", (ev) => {
    const p = pixelFromEvent(ev);
    cursor = { x: Math.min(N - 1, Math.max(0, p.x)), y: Math.min(N - 1, Math.max(0, p.y)) };
    choose(p.x, p.y);
  });
  wrap.addEventListener("mousemove", (ev) => {
    const p = pixelFromEvent(ev);
    if (p.x >= 0 && p.x < N && p.y >= 0 && p.y < N) coordEl.textContent = Core.label(p.x, p.y);
  });
  wrap.addEventListener("mouseleave", () => { coordEl.textContent = ""; });

  pic.addEventListener("keydown", (ev) => {
    const d = ev.shiftKey ? 8 : 1;
    const moves = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
    if (moves[ev.key]) {
      ev.preventDefault();
      cursor.x = Math.min(N - 1, Math.max(0, cursor.x + moves[ev.key][0]));
      cursor.y = Math.min(N - 1, Math.max(0, cursor.y + moves[ev.key][1]));
      coordEl.textContent = Core.label(cursor.x, cursor.y);
      drawOrbit();
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      choose(cursor.x, cursor.y);
    }
  });
  pic.addEventListener("focus", drawOrbit);
  pic.addEventListener("blur", drawOrbit);

  goBtn.addEventListener("click", () => {
    setRunning(!state.running);
    if (state.running) describe();
  });
  clearBtn.addEventListener("click", () => {
    // The applet redraws the picture: the orbit's lines vanish, and the
    // orbit goes on from where it is if it was running.
    segments = [];
    state = Core.clear(state);
    render();
  });
  window.addEventListener("themechange", drawOrbit);

  drawPicture();
  say("");
  render();
  window.__mandelOrbit = { get state() { return state; } };
})();

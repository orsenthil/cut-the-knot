"use strict";

/*
 * The page for Shuttle Puzzle (Alexander Bogomolny's ShuttlePuzzle / Shuttle
 * Puzzle Practice I): a canvas of vertical poles bridged by random horizontal
 * shuttles, with a downward start arrow at the top and an upward target arrow
 * at the bottom. Drag from one pole to another to draw the required number of
 * shuttles; the path from the start arrow is traced and checked automatically.
 * The rules are in shuttle-puzzle-core.js.
 *
 * Keyboard: the canvas holds a cursor (a pole and a height). Arrows move it,
 * Enter or Space starts a shuttle, Enter or Space on another pole finishes it,
 * Escape cancels.
 */

(function () {
  const Core = ShuttlePuzzleCore;
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const shuttlesInput = document.getElementById("shuttlesInput");
  const polesInput = document.getElementById("polesInput");
  const resetBtn = document.getElementById("resetBtn");

  const W = canvas.width, H = canvas.height;
  const Y_MIN = 80, Y_MAX = H - 80;
  const HIT_W = 30, KNOT_R = 6;
  const KEY_STEP = 6;

  let state = Core.start({});
  let pending = null; // { a, h, x, keyboard }
  let cursor = { pole: 0, h: Math.round(Core.ROWS / 2) };
  let focused = false;

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const poleX = (p) => ((p + 1) * W) / (state.n + 1);
  const yOf = (h) => Y_MIN + (h / Core.ROWS) * (Y_MAX - Y_MIN);
  const hOf = (y) => Math.round(((y - Y_MIN) / (Y_MAX - Y_MIN)) * Core.ROWS);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function poleAt(x, y) {
    if (!(y > Y_MIN && y < Y_MAX)) return null;
    let best = null, bestDist = HIT_W;
    for (let p = 0; p < state.n; p++) {
      const d = Math.abs(x - poleX(p));
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return best;
  }

  function toBoard(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }

  function drawArrow(x, yStart, yTip, color) {
    const dir = yTip > yStart ? 1 : -1;
    const headLen = 14, headHalf = 9;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, yStart);
    ctx.lineTo(x, yTip - dir * (headLen - 2));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, yTip);
    ctx.lineTo(x - headHalf, yTip - dir * headLen);
    ctx.lineTo(x + headHalf, yTip - dir * headLen);
    ctx.closePath();
    ctx.fill();
  }

  function draw() {
    const ink = css("--ink");
    const accent = css("--accent");
    const muted = css("--muted");
    const good = css("--good");
    const bad = css("--bad");

    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Vertical poles.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    for (let p = 0; p < state.n; p++) {
      const x = poleX(p);
      ctx.beginPath();
      ctx.moveTo(x, Y_MIN);
      ctx.lineTo(x, Y_MAX);
      ctx.stroke();
    }

    // Horizontal shuttles (pre-existing in ink, user-drawn in accent).
    for (const b of state.bars) {
      const y = yOf(b.h);
      const color = b.user ? accent : ink;
      const r = b.user ? KNOT_R + 1 : KNOT_R;
      ctx.strokeStyle = color;
      ctx.lineWidth = b.user ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(poleX(b.a), y);
      ctx.lineTo(poleX(b.b), y);
      ctx.stroke();
      ctx.fillStyle = color;
      for (const p of [b.a, b.b]) {
        ctx.beginPath();
        ctx.arc(poleX(p), y, r, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    // Traced itinerary once the required shuttles are placed.
    if (state.itinerary) {
      const pts = state.itinerary.points;
      ctx.strokeStyle = state.verdict === "win" ? good : bad;
      ctx.lineWidth = 7;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const px = poleX(pt.pole), py = yOf(pt.h);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Pending shuttle drag.
    if (pending) {
      const y = yOf(pending.h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(poleX(pending.a), y);
      ctx.lineTo(pending.x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle pole numbers at the top.
    const numSize = state.n > 12 ? 16 : 20;
    ctx.font = `600 ${numSize}px ${css("--font")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = muted;
    for (let p = 0; p < state.n; p++) {
      ctx.fillText(String(p + 1), poleX(p), 16);
    }

    // Downward start arrow above StartPole, upward target arrow below TargetPole.
    drawArrow(poleX(state.startPole), 34, Y_MIN - 10, accent);
    const targetColor = state.verdict === "win" ? good : accent;
    drawArrow(poleX(state.targetPole), H - 30, Y_MAX + 10, targetColor);

    // Keyboard focus cursor.
    if (focused) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(poleX(cursor.pole), yOf(cursor.h), KNOT_R + 6, 0, 2 * Math.PI);
      ctx.stroke();
      if (pending && pending.keyboard) {
        ctx.fillStyle = muted;
        ctx.font = `20px ${css("--font")}`;
        ctx.fillText("Enter on another pole: finish · Esc: cancel", W / 2, H - 12);
      }
    }
  }

  function render() {
    // Keep poles a fingertip apart: a wide board slides sideways instead of shrinking.
    canvas.style.minWidth = `${(state.n + 1) * 2.4}rem`;
    draw();
    if (window.Track) {
      window.Track.state({
        n: state.n,
        maxShuttles: state.maxShuttles,
        remaining: state.remaining,
        startPole: state.startPole,
        targetPole: state.targetPole,
        bars: state.bars,
        verdict: state.verdict,
        problems: state.problems,
        solved: state.solved,
      });
    }
  }

  function guide() {
    const msg = Core.message(state);
    if (msg) {
      say(msg, Core.outcome(state) || undefined);
      return;
    }
    const k = state.remaining;
    say(`Draw ${k} shuttle${k === 1 ? "" : "s"} so the path from the top arrow ends at the bottom arrow.`);
  }

  function finishShuttle(b) {
    const { a, h } = pending;
    pending = null;
    if (b === null || b === a) {
      render();
      return;
    }
    const r = Core.addBar(state, a, b, h);
    if (r.state) {
      state = r.state;
      render();
      guide();
    } else {
      render();
      if (r.refused) say(r.refused);
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus();
    if (state.needsReset) {
      say(Core.MSG.seekNew);
      return;
    }
    const { x, y } = toBoard(e);
    const p = poleAt(x, y);
    if (p === null) return;
    const h = hOf(y);
    if (h < 1 || h >= Core.ROWS) return;
    if (Core.poleHasBarAt(state, p, h)) {
      say(Core.MSG.occupied);
      return;
    }
    pending = { a: p, h, x, keyboard: false };
    canvas.setPointerCapture(e.pointerId);
    render();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pending || pending.keyboard) return;
    pending.x = toBoard(e).x;
    draw();
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!pending || pending.keyboard) return;
    const { x, y } = toBoard(e);
    finishShuttle(poleAt(x, Math.min(Math.max(y, Y_MIN + 1), Y_MAX - 1)));
  });

  canvas.addEventListener("pointercancel", () => {
    if (pending && !pending.keyboard) {
      pending = null;
      render();
    }
  });

  canvas.addEventListener("focus", () => { focused = true; draw(); });
  canvas.addEventListener("blur", () => { focused = false; draw(); });

  canvas.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowLeft") cursor.pole = Math.max(0, cursor.pole - 1);
    else if (k === "ArrowRight") cursor.pole = Math.min(state.n - 1, cursor.pole + 1);
    else if (k === "ArrowUp") cursor.h = Math.max(KEY_STEP, cursor.h - KEY_STEP);
    else if (k === "ArrowDown") cursor.h = Math.min(Core.ROWS - KEY_STEP, cursor.h + KEY_STEP);
    else if (k === "Escape") pending = null;
    else if (k === "Enter" || k === " ") {
      e.preventDefault();
      if (state.needsReset) {
        say(Core.MSG.seekNew);
        return;
      }
      if (!pending) {
        if (Core.poleHasBarAt(state, cursor.pole, cursor.h)) {
          say(Core.MSG.occupied);
          return;
        }
        pending = { a: cursor.pole, h: cursor.h, x: poleX(cursor.pole), keyboard: true };
      } else if (pending.keyboard) {
        if (pending.a !== cursor.pole) {
          finishShuttle(cursor.pole);
          return;
        }
      }
      draw();
      return;
    } else return;

    e.preventDefault();
    if (pending && pending.keyboard) pending.x = poleX(cursor.pole);
    draw();
  });

  function fresh() {
    pending = null;
    const n = Core.clampN(polesInput.value);
    const maxShuttles = Core.clampShuttles(shuttlesInput.value);
    polesInput.value = String(n);
    shuttlesInput.value = String(maxShuttles);
    state = Core.nextProblem(state, { n, maxShuttles });
    cursor.pole = Math.min(cursor.pole, n - 1);
    render();
    guide();
  }

  resetBtn.addEventListener("click", fresh);
  polesInput.addEventListener("change", fresh);
  shuttlesInput.addEventListener("change", fresh);
  window.addEventListener("themechange", draw);

  render();
  guide();
})();

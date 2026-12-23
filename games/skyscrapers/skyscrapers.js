"use strict";

/*
 * Skyscrapers — interactive UI and canvas renderer.
 *
 * Renders the N x N Latin-square skyscraper grid with 4N visibility clues on a
 * responsive <canvas> that adapts to light/dark themes. Supports Numbers mode,
 * 2.5D oblique Skyscrapers mode, or both together; mouse/touch clicks and full
 * keyboard navigation; Undo, Restart, Store/Restore stack, and New puzzle.
 */

(function () {
  const S = SkyscrapersCore;

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const sizeSelect = document.getElementById("sizeSelect");
  const showNumbersEl = document.getElementById("showNumbers");
  const showSkyscrapersEl = document.getElementById("showSkyscrapers");
  const undoBtn = document.getElementById("undoBtn");
  const restartBtn = document.getElementById("restartBtn");
  const storeBtn = document.getElementById("storeBtn");
  const restoreBtn = document.getElementById("restoreBtn");
  const newBtn = document.getElementById("newBtn");
  const statusEl = document.getElementById("status");

  const LOGICAL = 520;
  const PAD_LEFT = 50;
  const PAD_RIGHT = 58;
  const PAD_TOP = 58;
  const PAD_BOTTOM = 50;
  const GRID_PX = LOGICAL - PAD_LEFT - PAD_RIGHT; // 412

  let state = S.newGame(S.DEFAULT_N);
  let focusR = 0;
  let focusC = 0;
  let hasKeyboardFocus = false;
  let hoverCell = null;
  let solvedRecorded = false;

  function tokens() {
    const cs = getComputedStyle(document.documentElement);
    const get = (name, fallback) => (cs.getPropertyValue(name).trim() || fallback);
    const isDark = document.documentElement.getAttribute("data-theme") === "dark" ||
      (document.documentElement.getAttribute("data-theme") !== "light" &&
        window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    return {
      isDark,
      stage: get("--stage", "#f3f5f8"),
      card: get("--card", "#ffffff"),
      surface: get("--surface", "#f5f6f8"),
      surface2: get("--surface-2", "#eceef2"),
      ink: get("--ink", "#1f2430"),
      text: get("--text", "#0f1115"),
      muted: get("--muted", "#5d6472"),
      border: get("--border", "#e4e7ec"),
      borderStrong: get("--border-strong", "#cdd2da"),
      accent: get("--accent", "#5b4ee8"),
      accentSoft: get("--accent-soft", "rgba(91, 78, 232, 0.10)"),
      good: get("--good", "#15803d"),
      bad: get("--bad", "#c2362b"),
      highlight: get("--highlight", "rgba(255, 214, 10, 0.35)"),
      boardA: get("--board-a", "#e9edf3"),
      boardB: get("--board-b", "#d5dce7"),
      font: get("--font", "system-ui, sans-serif"),
    };
  }

  function say(text, cls) {
    statusEl.textContent = text || "";
    statusEl.className = cls || "";
  }

  function cellGeom(n) {
    const cell = GRID_PX / n;
    return { x0: PAD_LEFT, y0: PAD_TOP, cell };
  }

  function drawSkyscraper(x, y, cell, h, n, t, showNum, isSolved) {
    const margin = cell * 0.22;
    const fw = cell - 2 * margin;
    const bx = x + margin;
    const by = y + margin;
    const step = Math.min(cell * 0.085, 24 / n);
    const dx = h * step;
    const dy = -h * step;
    const rx = bx + dx;
    const ry = by + dy;

    const frontFill = t.isDark ? "#3c4356" : "#b8c3d6";
    const sideFill = t.isDark ? "#2c3140" : "#96a4bd";
    const roofFill = isSolved
      ? (t.isDark ? "#1f4d35" : "#dcfce7")
      : (t.isDark ? "#4e5670" : "#eef2f8");
    const wallStroke = t.ink;

    // Left (west) vertical wall
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by + fw);
    ctx.lineTo(rx, ry + fw);
    ctx.lineTo(rx, ry);
    ctx.closePath();
    ctx.fillStyle = sideFill;
    ctx.fill();
    ctx.strokeStyle = wallStroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Front (south) vertical wall
    ctx.beginPath();
    ctx.moveTo(bx, by + fw);
    ctx.lineTo(bx + fw, by + fw);
    ctx.lineTo(rx + fw, ry + fw);
    ctx.lineTo(rx, ry + fw);
    ctx.closePath();
    ctx.fillStyle = frontFill;
    ctx.fill();
    ctx.strokeStyle = wallStroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Floor division lines
    ctx.beginPath();
    for (let f = 1; f < h; f++) {
      const fx = bx + f * step;
      const fy = by - f * step;
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy + fw);
      ctx.lineTo(fx + fw, fy + fw);
    }
    ctx.strokeStyle = t.isDark ? "rgba(255,255,255,0.22)" : "rgba(15,17,21,0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Roof square
    ctx.fillStyle = roofFill;
    ctx.fillRect(rx, ry, fw, fw);
    ctx.strokeStyle = isSolved ? t.good : wallStroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, fw, fw);

    if (showNum) {
      ctx.fillStyle = isSolved ? t.good : t.text;
      ctx.font = `700 ${Math.max(11, Math.round(fw * 0.56))}px ${t.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(h), rx + fw / 2, ry + fw / 2 + 0.5);
    }
  }

  function draw(ev) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const target = Math.round(LOGICAL * dpr);
    if (canvas.width !== target || canvas.height !== target) {
      canvas.width = target;
      canvas.height = target;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const t = tokens();
    const n = state.n;
    const { x0, y0, cell } = cellGeom(n);

    // Background
    ctx.fillStyle = t.stage;
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);

    // Board panel backdrop
    ctx.fillStyle = t.card;
    ctx.fillRect(x0, y0, GRID_PX, GRID_PX);

    // Highlight error row or column softly
    if (ev.complete && !ev.solved) {
      ctx.fillStyle = t.isDark ? "rgba(248, 113, 113, 0.14)" : "rgba(194, 54, 43, 0.10)";
      if (ev.errorKind === "row" && ev.errorIndex >= 0) {
        ctx.fillRect(x0, y0 + ev.errorIndex * cell, GRID_PX, cell);
      } else if (ev.errorKind === "col" && ev.errorIndex >= 0) {
        ctx.fillRect(x0 + ev.errorIndex * cell, y0, cell, GRID_PX);
      }
    }

    // Hover highlight
    if (hoverCell && hoverCell.r < n && hoverCell.c < n) {
      ctx.fillStyle = t.highlight;
      ctx.fillRect(x0 + hoverCell.c * cell, y0 + hoverCell.r * cell, cell, cell);
    }

    // Grid lines
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.25;
    for (let i = 0; i <= n; i++) {
      const gx = x0 + i * cell;
      const gy = y0 + i * cell;
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, y0 + GRID_PX);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + GRID_PX, gy);
      ctx.stroke();
    }

    // Outer frame
    ctx.strokeStyle = ev.solved ? t.good : t.ink;
    ctx.lineWidth = 2.25;
    ctx.strokeRect(x0, y0, GRID_PX, GRID_PX);

    // Keyboard focus cursor
    if (hasKeyboardFocus) {
      ctx.strokeStyle = t.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + focusC * cell + 2, y0 + focusR * cell + 2, cell - 4, cell - 4);
    }

    // Cell contents
    if (state.showSkyscrapers) {
      // Painter's order for up-right extrusion: top-to-bottom, right-to-left
      for (let r = 0; r < n; r++) {
        for (let c = n - 1; c >= 0; c--) {
          const h = state.grid[r][c];
          const cx = x0 + c * cell;
          const cy = y0 + r * cell;
          if (h > 0) {
            drawSkyscraper(cx, cy, cell, h, n, t, state.showNumbers, ev.solved);
          } else {
            // Subtle footprint pad for empty cell
            const m = cell * 0.22;
            ctx.strokeStyle = t.border;
            ctx.lineWidth = 1;
            ctx.strokeRect(cx + m, cy + m, cell - 2 * m, cell - 2 * m);
          }
        }
      }
    } else {
      // Numbers only
      const fontSize = Math.max(16, Math.round(cell * 0.48));
      ctx.font = `700 ${fontSize}px ${t.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const h = state.grid[r][c];
          if (h === 0) continue;
          ctx.fillStyle = ev.solved ? t.good : t.text;
          ctx.fillText(String(h), x0 + (c + 0.5) * cell, y0 + (r + 0.5) * cell + 1);
        }
      }
    }

    // Border clues
    const clueFontSize = Math.max(15, Math.min(22, Math.round(cell * 0.36)));
    ctx.font = `700 ${clueFontSize}px ${t.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const clueColor = (kind, idx) => {
      if (ev.solved) return t.good;
      if (ev.complete && ev.errorKind === kind && ev.errorIndex === idx) return t.bad;
      return t.accent;
    };

    for (let r = 0; r < n; r++) {
      const cy = y0 + (r + 0.5) * cell;
      ctx.fillStyle = clueColor("row", r);
      ctx.fillText(String(state.clues.left[r]), x0 - 24, cy);
      ctx.fillText(String(state.clues.right[r]), x0 + GRID_PX + 28, cy);
    }

    for (let c = 0; c < n; c++) {
      const cx = x0 + (c + 0.5) * cell;
      ctx.fillStyle = clueColor("col", c);
      ctx.fillText(String(state.clues.top[c]), cx, y0 - 28);
      ctx.fillText(String(state.clues.bottom[c]), cx, y0 + GRID_PX + 25);
    }

    ctx.restore();
  }

  function render() {
    const ev = S.evaluate(state.grid, state.clues);

    // Sync controls
    sizeSelect.value = String(state.n);
    showNumbersEl.checked = state.showNumbers;
    showSkyscrapersEl.checked = state.showSkyscrapers;
    undoBtn.disabled = state.undoStack.length === 0;
    restoreBtn.disabled = state.stored.length === 0;

    // Expose clues/size as data attributes for accessibility and scenario scripts
    canvas.dataset.n = String(state.n);
    canvas.dataset.clues = JSON.stringify(state.clues);

    // Status message
    if (ev.solved) {
      say(ev.message, "win");
      if (!solvedRecorded) {
        solvedRecorded = true;
      }
    } else if (ev.complete && ev.message) {
      say(ev.message, "err");
      solvedRecorded = false;
    } else {
      say("", "");
      solvedRecorded = false;
    }

    draw(ev);

    if (typeof Track !== "undefined" && typeof Track.state === "function") {
      Track.state({
        n: state.n,
        grid: state.grid,
        clues: state.clues,
        showNumbers: state.showNumbers,
        showSkyscrapers: state.showSkyscrapers,
        undoDepth: state.undoStack.length,
        storedDepth: state.stored.length,
        solved: ev.solved,
      });
    }
  }

  function pointToCell(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (LOGICAL / rect.width);
    const y = (clientY - rect.top) * (LOGICAL / rect.height);
    const { x0, y0, cell } = cellGeom(state.n);
    const c = Math.floor((x - x0) / cell);
    const r = Math.floor((y - y0) / cell);
    if (r < 0 || r >= state.n || c < 0 || c >= state.n) return null;
    return { r, c };
  }

  canvas.addEventListener("click", (e) => {
    const hit = pointToCell(e.clientX, e.clientY);
    if (!hit) return;
    focusR = hit.r;
    focusC = hit.c;
    state = S.clickCell(state, hit.r, hit.c);
    render();
  });

  canvas.addEventListener("mousemove", (e) => {
    const hit = pointToCell(e.clientX, e.clientY);
    const changed =
      (hit === null) !== (hoverCell === null) ||
      (hit && hoverCell && (hit.r !== hoverCell.r || hit.c !== hoverCell.c));
    if (changed) {
      hoverCell = hit;
      draw(S.evaluate(state.grid, state.clues));
    }
  });

  canvas.addEventListener("mouseleave", () => {
    if (hoverCell !== null) {
      hoverCell = null;
      draw(S.evaluate(state.grid, state.clues));
    }
  });

  canvas.addEventListener("focus", () => {
    hasKeyboardFocus = true;
    draw(S.evaluate(state.grid, state.clues));
  });

  canvas.addEventListener("blur", () => {
    hasKeyboardFocus = false;
    draw(S.evaluate(state.grid, state.clues));
  });

  canvas.addEventListener("keydown", (e) => {
    const n = state.n;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      focusR = Math.max(0, focusR - 1);
      draw(S.evaluate(state.grid, state.clues));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      focusR = Math.min(n - 1, focusR + 1);
      draw(S.evaluate(state.grid, state.clues));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusC = Math.max(0, focusC - 1);
      draw(S.evaluate(state.grid, state.clues));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusC = Math.min(n - 1, focusC + 1);
      draw(S.evaluate(state.grid, state.clues));
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      state = S.clickCell(state, focusR, focusC);
      render();
    } else if (e.key === "0" || e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      state = S.setCell(state, focusR, focusC, 0);
      render();
    } else if (/^[1-8]$/.test(e.key)) {
      const val = Number(e.key);
      if (val <= n) {
        e.preventDefault();
        state = S.setCell(state, focusR, focusC, val);
        render();
      }
    } else if (e.key === "z" || e.key === "Z") {
      if (state.undoStack.length > 0) {
        e.preventDefault();
        state = S.undo(state);
        render();
      }
    }
  });

  sizeSelect.addEventListener("change", () => {
    const n = Number(sizeSelect.value);
    state = S.newGame(n, Math.random, {
      showNumbers: state.showNumbers,
      showSkyscrapers: state.showSkyscrapers,
    });
    focusR = 0;
    focusC = 0;
    render();
  });

  showNumbersEl.addEventListener("change", () => {
    state = S.setDisplay(state, {
      showNumbers: showNumbersEl.checked,
      showSkyscrapers: showSkyscrapersEl.checked,
    });
    render();
  });

  showSkyscrapersEl.addEventListener("change", () => {
    state = S.setDisplay(state, {
      showNumbers: showNumbersEl.checked,
      showSkyscrapers: showSkyscrapersEl.checked,
    });
    render();
  });

  undoBtn.addEventListener("click", () => {
    state = S.undo(state);
    render();
  });

  restartBtn.addEventListener("click", () => {
    state = S.restart(state);
    render();
  });

  storeBtn.addEventListener("click", () => {
    state = S.store(state);
    say("Position stored.", "");
    render();
    say("Position stored.", "");
  });

  restoreBtn.addEventListener("click", () => {
    state = S.restore(state);
    render();
  });

  newBtn.addEventListener("click", () => {
    state = S.newGame(state.n, Math.random, {
      showNumbers: state.showNumbers,
      showSkyscrapers: state.showSkyscrapers,
    });
    focusR = 0;
    focusC = 0;
    render();
  });

  window.addEventListener("themechange", () => {
    draw(S.evaluate(state.grid, state.clues));
  });

  render();
})();

"use strict";

/*
 * UI controller for Romb3dPuzzle (Tiling a Triangulated Hexagon).
 *
 * Renders the triangulated regular N-hexagon onto a responsive HiDPI canvas,
 * handles mouse, touch, and keyboard navigation, and delegates all grid and
 * tiling logic to Romb3dPuzzleCore.
 */

(function () {
  const C = Romb3dPuzzleCore;

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const nSelect = document.getElementById("nSelect");
  const modeSticks = document.getElementById("modeSticks");
  const modeRhombi = document.getElementById("modeRhombi");
  const colorToggle = document.getElementById("colorToggle");
  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");
  const countTotalEl = document.getElementById("countTotal");
  const countEls = [
    document.getElementById("count0"),
    document.getElementById("count1"),
    document.getElementById("count2"),
  ];
  const swatchEls = [
    document.getElementById("swatch0"),
    document.getElementById("swatch1"),
    document.getElementById("swatch2"),
  ];

  const LOGICAL_W = 460;
  const LOGICAL_H = 410;
  const PAD = 18;

  const LIGHT_TYPE_COLORS = ["#5b9bd5", "#e89f3c", "#47b881"];
  const DARK_TYPE_COLORS = ["#3b82f6", "#d97706", "#10b981"];

  let state = C.start({});
  let pointerPos = null; // { x, y } in logical canvas coords
  let focusKey = null;   // keyboard-focused triangle key
  let usingKeyboard = false;

  function isDarkTheme() {
    const dt = document.documentElement.getAttribute("data-theme");
    if (dt === "dark") return true;
    if (dt === "light") return false;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function layoutMetrics(n) {
    const hexW = 2 * n;
    const hexH = 2 * n * C.H;
    const scale = Math.min((LOGICAL_W - 2 * PAD) / hexW, (LOGICAL_H - 2 * PAD) / hexH);
    const ox = (LOGICAL_W - hexW * scale) / 2;
    const oy = (LOGICAL_H - hexH * scale) / 2;
    return { scale, ox, oy };
  }

  function toCanvas(m, pt) {
    return { x: m.ox + pt.x * m.scale, y: m.oy + pt.y * m.scale };
  }

  function fromCanvas(m, cx, cy) {
    return { x: (cx - m.ox) / m.scale, y: (cy - m.oy) / m.scale };
  }

  function say(text, cls) {
    statusEl.textContent = text;
    statusEl.className = cls || "";
  }

  function syncCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(LOGICAL_W * dpr);
    const targetH = Math.round(LOGICAL_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawPolygon(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.closePath();
  }

  function render() {
    syncCanvasResolution();

    const grid = C.buildGrid(state.n);
    const m = layoutMetrics(state.n);
    const dark = isDarkTheme();
    const typeColors = dark ? DARK_TYPE_COLORS : LIGHT_TYPE_COLORS;

    const ink = cssVar("--ink") || (dark ? "#c9cfda" : "#1f2430");
    const borderStrong = cssVar("--border-strong") || (dark ? "#363b46" : "#cdd2da");
    const accent = cssVar("--accent") || "#5b4ee8";
    const accentSoft = cssVar("--accent-soft") || "rgba(91, 78, 232, 0.14)";
    const highlight = cssVar("--highlight") || "rgba(255, 214, 10, 0.30)";
    const boardA = cssVar("--board-a") || (dark ? "#262b35" : "#e9edf3");
    const surface = cssVar("--surface") || (dark ? "#16181e" : "#f5f6f8");

    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // 1. Fill hexagon background
    const hexPts = C.hexVertices(state.n).map(function (p) { return toCanvas(m, p); });
    drawPolygon(hexPts);
    ctx.fillStyle = surface;
    ctx.fill();

    // 2. Highlight selected triangle & its valid neighbors
    if (state.selected && grid.byKey[state.selected]) {
      const selTri = grid.byKey[state.selected];
      const selPts = C.triVertices(state.n, selTri).map(function (p) { return toCanvas(m, p); });
      drawPolygon(selPts);
      ctx.fillStyle = accentSoft;
      ctx.fill();

      const validNbs = C.validNeighbors(state, state.selected);
      for (let k = 0; k < validNbs.length; k++) {
        const nbPts = C.triVertices(state.n, grid.byKey[validNbs[k]]).map(function (p) {
          return toCanvas(m, p);
        });
        drawPolygon(nbPts);
        ctx.fillStyle = highlight;
        ctx.fill();
      }
    }

    // 3. Draw triangular grid lines
    ctx.strokeStyle = borderStrong;
    ctx.lineWidth = state.n >= 8 ? 0.75 : 1;
    ctx.lineJoin = "round";
    for (let idx = 0; idx < grid.triangles.length; idx++) {
      const triPts = C.triVertices(state.n, grid.triangles[idx]).map(function (p) {
        return toCanvas(m, p);
      });
      drawPolygon(triPts);
      ctx.stroke();
    }

    // 4. Draw triangle center dots (in sticks mode or when uncovered)
    const occ = C.occupiedSet(state);
    const dotRadius = Math.max(1.8, Math.min(4.2, m.scale * 0.085));
    for (let idx = 0; idx < grid.triangles.length; idx++) {
      const t = grid.triangles[idx];
      if (state.mode === "rhombi" && occ.has(t.key)) continue;
      const c = toCanvas(m, C.triCenter(state.n, t));
      ctx.beginPath();
      ctx.arc(c.x, c.y, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = state.selected === t.key ? accent : ink;
      ctx.fill();
    }

    // 5. Draw placed rhombi or sticks
    const stickWidth = Math.max(2.5, Math.min(7, m.scale * 0.14));
    for (let k = 0; k < state.rhombi.length; k++) {
      const r = state.rhombi[k];
      const t1 = grid.byKey[r.t1];
      const t2 = grid.byKey[r.t2];
      if (!t1 || !t2) continue;

      if (state.mode === "rhombi") {
        const poly = C.rhombusPolygon(state.n, t1, t2, r.type).map(function (p) {
          return toCanvas(m, p);
        });
        drawPolygon(poly);
        ctx.fillStyle = state.colorThem ? typeColors[r.type] : boardA;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = state.n >= 8 ? 1.1 : 1.75;
        ctx.stroke();
      } else {
        const c1 = toCanvas(m, C.triCenter(state.n, t1));
        const c2 = toCanvas(m, C.triCenter(state.n, t2));
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.strokeStyle = state.colorThem ? typeColors[r.type] : ink;
        ctx.lineWidth = stickWidth;
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }

    // 6. Outer hexagon border
    drawPolygon(hexPts);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 7. Selected triangle outline + rubber-band preview line
    if (state.selected && grid.byKey[state.selected]) {
      const selTri = grid.byKey[state.selected];
      const selPts = C.triVertices(state.n, selTri).map(function (p) { return toCanvas(m, p); });
      drawPolygon(selPts);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (pointerPos) {
        const c = toCanvas(m, C.triCenter(state.n, selTri));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(pointerPos.x, pointerPos.y);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Keyboard focus indicator
    if (usingKeyboard && focusKey && grid.byKey[focusKey]) {
      const fTri = grid.byKey[focusKey];
      const fPts = C.triVertices(state.n, fTri).map(function (p) { return toCanvas(m, p); });
      drawPolygon(fPts);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Update controls & counters
    const cnt = C.counts(state);
    const total = C.totalRhombi(state.n);
    countTotalEl.textContent = state.rhombi.length + " / " + total;
    for (let t = 0; t < 3; t++) {
      countEls[t].textContent = String(cnt[t]);
      swatchEls[t].classList.toggle("colored", state.colorThem);
    }

    undoBtn.disabled = state.rhombi.length === 0;
    nSelect.value = String(state.n);
    modeSticks.checked = state.mode === "sticks";
    modeRhombi.checked = state.mode === "rhombi";
    colorToggle.checked = state.colorThem;

    // 10. Status line
    const res = C.result(state);
    if (res === "win") {
      const each = state.n * state.n;
      say(
        "Complete! All " + total + " pairs placed — exactly " + each +
        " of each direction (" + cnt[0] + ", " + cnt[1] + ", " + cnt[2] + ").",
        "win"
      );
    } else if (res === "lose") {
      const left = 6 * state.n * state.n - 2 * state.rhombi.length;
      say(
        "No pairs left — " + left + " triangles remain uncovered. Use Remove last or Reset.",
        "lose"
      );
    } else if (state.selected) {
      say("Triangle selected — click a highlighted neighbor to pair.", "");
    } else if (state.rhombi.length === 0) {
      say("Click two adjacent triangles to pair them.", "");
    } else {
      const iso = C.isolatedCount(state);
      if (iso > 0) {
        say(
          iso + (iso === 1 ? " isolated triangle cannot be paired" : " isolated triangles cannot be paired") +
          " — use Remove last to backtrack.",
          ""
        );
      } else {
        const rem = total - state.rhombi.length;
        say(rem + (rem === 1 ? " pair left" : " pairs left") + " to complete the hexagon.", "");
      }
    }

    if (window.Track && typeof window.Track.state === "function") {
      window.Track.state(state);
    }
  }

  function eventToLogical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (e.clientY - rect.top) * (LOGICAL_H / rect.height),
    };
  }

  function handleTriClick(key) {
    const res = C.clickTri(state, key);
    state = res.state;
    if (res.event === "place" || res.event === "cancel") {
      pointerPos = null;
    }
    render();
  }

  canvas.addEventListener("click", function (e) {
    usingKeyboard = false;
    const pt = eventToLogical(e);
    const m = layoutMetrics(state.n);
    const norm = fromCanvas(m, pt.x, pt.y);
    const tri = C.pointToTri(state.n, norm.x, norm.y);
    handleTriClick(tri ? tri.key : null);
  });

  canvas.addEventListener("mousemove", function (e) {
    if (!state.selected) return;
    pointerPos = eventToLogical(e);
    render();
  });

  canvas.addEventListener("mouseleave", function () {
    if (pointerPos) {
      pointerPos = null;
      render();
    }
  });

  function ensureFocusKey() {
    const grid = C.buildGrid(state.n);
    if (focusKey && grid.byKey[focusKey]) return focusKey;
    focusKey = grid.triangles[0].key;
    return focusKey;
  }

  function moveFocus(dx, dy) {
    const grid = C.buildGrid(state.n);
    const curKey = ensureFocusKey();
    const cur = grid.byKey[curKey];
    const c0 = C.triCenter(state.n, cur);

    let bestKey = null;
    let bestScore = Infinity;

    for (let idx = 0; idx < grid.triangles.length; idx++) {
      const cand = grid.triangles[idx];
      if (cand.key === curKey) continue;
      const c1 = C.triCenter(state.n, cand);
      const vx = c1.x - c0.x;
      const vy = c1.y - c0.y;
      const forward = vx * dx + vy * dy;
      if (forward <= 0.05) continue;
      const perp = Math.abs(vx * dy - vy * dx);
      // Prefer the nearest triangle in the pressed arrow direction (including adjacent up/down neighbors)
      const score = forward + perp * 0.9;
      if (score < bestScore) {
        bestScore = score;
        bestKey = cand.key;
      }
    }

    if (bestKey) {
      focusKey = bestKey;
    }
  }

  canvas.addEventListener("focus", function () {
    ensureFocusKey();
    if (usingKeyboard) render();
  });

  canvas.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      usingKeyboard = true;
      const dx = e.key === "ArrowRight" ? 1 : (e.key === "ArrowLeft" ? -1 : 0);
      const dy = e.key === "ArrowDown" ? 1 : (e.key === "ArrowUp" ? -1 : 0);
      moveFocus(dx, dy);
      render();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      usingKeyboard = true;
      handleTriClick(ensureFocusKey());
    } else if (e.key === "Escape") {
      if (state.selected) {
        e.preventDefault();
        handleTriClick(null);
      }
    } else if (e.key === "Backspace" || e.key === "u" || e.key === "z") {
      if (state.rhombi.length > 0) {
        e.preventDefault();
        state = C.pop(state).state;
        render();
      }
    }
  });

  nSelect.addEventListener("change", function () {
    state = C.setN(state, parseInt(nSelect.value, 10));
    pointerPos = null;
    focusKey = null;
    render();
  });

  modeSticks.addEventListener("change", function () {
    if (modeSticks.checked) {
      state = C.setOptions(state, { mode: "sticks" });
      render();
    }
  });

  modeRhombi.addEventListener("change", function () {
    if (modeRhombi.checked) {
      state = C.setOptions(state, { mode: "rhombi" });
      render();
    }
  });

  colorToggle.addEventListener("change", function () {
    state = C.setOptions(state, { colorThem: colorToggle.checked });
    render();
  });

  undoBtn.addEventListener("click", function () {
    state = C.pop(state).state;
    pointerPos = null;
    render();
  });

  resetBtn.addEventListener("click", function () {
    state = C.reset(state);
    pointerPos = null;
    render();
  });

  window.addEventListener("themechange", render);

  render();
})();

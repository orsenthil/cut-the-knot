"use strict";

/*
 * The page for More Pascal: drawing and input only. The permutations, the
 * Pascal lines and the g/h point tables live in more-pascal-core.js.
 *
 * The stage holds one SVG. Layers of lines and points are rebuilt on each
 * render (none of them can hold focus); the six vertex handles belong to a
 * separate layer and are kept, so dragging or arrow-key nudging never loses
 * the focus. Pushing an object adds a row to the stack, "Remove last" pops
 * it, and the two drop-downs give keyboard access to the same C-line and
 * p-point clicks the applet offers with the mouse.
 */

(function () {
  const Core = MorePascalCore;
  const G = window.Geom;
  const board = G.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const orderEl = document.getElementById("order");
  const statusHistory = document.getElementById("history");

  const circleLayer = board.layer("circle");
  const cLineLayer = board.layer("clines");
  const pPointLayer = board.layer("ppoints");
  const pascalLayer = board.layer("pascals");
  const specialLayer = board.layer("special");
  const labelLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  // The applet's 400x250 canvas with radius min(w,h)/8 is redrawn a little
  // larger here so the p-points and special points stay easy to see; the
  // geometry and every count are unchanged by this similarity.
  const boardOptions = { width: 480, height: 320, radius: 90 };
  let state = Core.start(boardOptions);
  let message = "";

  /** The status line is also how the player's record sees a finished play. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Keep a dragged vertex on the circumcircle, as RestrictToCircle does. */
  function onCircle(q) {
    const dx = q.x - state.center.x, dy = q.y - state.center.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return { x: state.center.x + state.radius, y: state.center.y };
    return {
      x: state.center.x + state.radius * dx / d,
      y: state.center.y + state.radius * dy / d,
    };
  }

  const handles = Core.NAMES.map((name, i) => board.handle(name, state.points[i], {
    r: 7, step: 2, shift: 10, layer: handlesLayer, clamp: onCircle,
    label: "Vertex " + name + ". Drag it round the circle, or focus it and use the arrow keys.",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y),
    onMove: (point) => {
      state = Core.movePoint(state, name, point);
      message = "Moved " + name + ".";
      render();
    },
  }));

  /** The six letter tiles: one button up and one down, as in the applet. */
  const tiles = Core.NAMES.map((name, i) => {
    const group = document.createElement("div");
    group.className = "tile";
    const up = document.createElement("button");
    up.type = "button";
    up.className = "step";
    up.id = "up-" + i;
    const letter = document.createElement("span");
    letter.className = "letter";
    const down = document.createElement("button");
    down.type = "button";
    down.className = "step";
    down.id = "down-" + i;
    up.addEventListener("click", () => step(i, 1));
    down.addEventListener("click", () => step(i, -1));
    group.append(up, letter, down);
    orderEl.appendChild(group);
    return { up: up, letter: letter, down: down };
  });

  function step(i, dir) {
    const before = Core.letters(state.permutation);
    state = Core.changeDigit(state, i, dir);
    message = Core.letters(state.permutation) === before ?
      "That letter cannot change." : "Order: " + Core.letters(state.permutation) + ".";
    render();
  }

  function newLine(p, q, cls, layer) {
    if (!p || !q || !isFinite(p.x) || !isFinite(q.x)) return;
    board.line(p, q, cls, layer);
  }

  function newPoint(p, cls, r, layer) {
    if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
    board.point(p, cls, r, layer);
  }

  function drawPascal(v, cls) {
    const line = Core.pascalLine(v, state.points);
    if (line.degenerate) {
      message = "That hexagon's Pascal line runs off to infinity.";
      return;
    }
    newLine(line.p, line.q, cls, pascalLayer);
    if (state.options.pPointsOnPascals || cls === "pascal special") {
      for (const p of Core.pascalPPoints(v, state.points)) newPoint(p, "ppoint", 3.4, pPointLayer);
    }
    if (state.options.gPoints || state.options.gPointsFormed) {
      const g = Core.gPoint(v, state.points);
      if (state.options.gPoints) newPoint(g, "gpoint", 4.5, specialLayer);
      if (state.options.gPointsFormed) {
        for (const l of Core.gPointLines(v, state.points)) {
          newLine(l.p, l.q, "gline", specialLayer);
        }
      }
    }
    if (state.options.hPoints || state.options.hPointsFormed) {
      const hs = Core.hPoints(v, state.points);
      const mates = Core.hPointLines(v, state.points);
      hs.forEach((p, k) => {
        if (state.options.hPoints) newPoint(p, "hpoint", 4, specialLayer);
        if (state.options.hPointsFormed) {
          for (const l of mates[k]) newLine(l.p, l.q, "hline", specialLayer);
        }
      });
    }
  }

  function drawPPoint(pp, cls) {
    newPoint(Core.intersect(state.points[pp.i], state.points[pp.j],
      state.points[pp.k], state.points[pp.l]), cls, 5, specialLayer);
    for (const line of Core.pascalsThroughPPoint(state.points, pp.i, pp.j, pp.k, pp.l)) {
      newLine(line.p, line.q, "pascal through-point", specialLayer);
    }
  }

  function render() {
    for (const layer of [circleLayer, cLineLayer, pPointLayer, pascalLayer, specialLayer, labelLayer]) {
      board.clear(layer);
    }

    board.circle(state.center, state.radius, "circumcircle", circleLayer);
    board.polygon(Core.compose(state.points, state.permutation), "hexagon", cLineLayer);
    if (state.options.showNames) {
      state.points.forEach((p, i) => board.label(p, Core.NAMES[i], "handle-label", 9, -9, labelLayer));
    }

    if (state.options.allCLines) {
      for (const [i, j] of Core.C_LINES) {
        newLine(state.points[i], state.points[j], "c-line", cLineLayer);
      }
    }
    if (state.options.allPPoints) {
      for (const p of Core.allPPoints(state.points)) newPoint(p, "ppoint", 3, pPointLayer);
    }

    for (const entry of state.stack) {
      if (entry.kind === "pascal") drawPascal(entry.perm, "pascal");
      else if (entry.kind === "cline") {
        newLine(state.points[entry.i], state.points[entry.j], "c-line special", specialLayer);
        for (const p of Core.pPointsOnCLine(state.points, entry.i, entry.j)) {
          newPoint(p, "ppoint", 3.4, pPointLayer);
        }
      } else drawPPoint(entry, "ppoint special");
    }

    tiles.forEach((tile, i) => {
      const value = state.permutation[i];
      tile.letter.textContent = Core.NAMES[value];
      tile.up.setAttribute("aria-label", "Change letter " + (i + 1) + " up from " +
        Core.NAMES[value] + " to " + Core.NAMES[(value + 1) % 6]);
      tile.down.setAttribute("aria-label", "Change letter " + (i + 1) + " down from " +
        Core.NAMES[value] + " to " + Core.NAMES[(value + 5) % 6]);
    });
    handles.forEach((handle, i) => handle.set(state.points[i]));

    document.getElementById("count").textContent = String(
      state.stack.filter((e) => e.kind === "pascal").length);
    document.getElementById("popBtn").disabled = state.stack.length === 0;

    for (const key of Core.OPTION_KEYS) {
      const box = document.getElementById("opt-" + key);
      if (box) box.checked = state.options[key];
    }

    say(message || "Change the letters, then push a Pascal.");
    if (statusHistory) statusHistory.textContent =
      "Stack: " + (state.stack.length ? state.stack.map((e) => e.kind).join(", ") : "empty") +
      ". The picture has " + Core.allPascalLines(state.points).length + " possible Pascals.";
    if (window.Track) window.Track.state(Core.position(state));
  }

  /* ---------------------------------------------------- buttons and options */

  document.getElementById("pushBtn").addEventListener("click", () => {
    state = Core.push(state);
    message = "Pushed Pascal " + Core.letters(state.permutation) + ".";
    render();
  });

  document.getElementById("popBtn").addEventListener("click", () => {
    if (!state.stack.length) return;
    const last = state.stack[state.stack.length - 1];
    state = Core.pop(state);
    message = "Removed the last " + last.kind + ".";
    render();
  });

  document.getElementById("newBtn").addEventListener("click", () => {
    const keptOptions = state.options;
    state = Core.start({ ...boardOptions, options: keptOptions });
    message = "Reset: six letters a b c d e f, nothing pushed.";
    render();
  });

  for (const key of Core.OPTION_KEYS) {
    const box = document.getElementById("opt-" + key);
    if (!box) continue;
    box.addEventListener("change", () => {
      state = Core.setOption(state, key, box.checked);
      message = (box.checked ? "On: " : "Off: ") + box.getAttribute("data-label") + ".";
      render();
    });
  }

  const pairs = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) pairs.push([i, j]);
  const cLineSelect = document.getElementById("clineSelect");
  for (const [i, j] of pairs) {
    const option = document.createElement("option");
    option.value = i + "," + j;
    option.textContent = Core.NAMES[i] + Core.NAMES[j];
    cLineSelect.appendChild(option);
  }
  document.getElementById("pushCLine").addEventListener("click", () => {
    if (!state.options.pPointsOnCLines) {
      message = "Tick \"p-points on C lines\" first.";
      say(message);
      return;
    }
    const [i, j] = cLineSelect.value.split(",").map(Number);
    state = Core.push(state, "cline", { i: i, j: j });
    message = "Pushed C-line " + Core.NAMES[i] + Core.NAMES[j] + " with six p-points.";
    render();
  });

  const ppSelect = document.getElementById("ppointSelect");
  const ppList = [];
  for (const [i, j] of pairs) {
    const rest = [0, 1, 2, 3, 4, 5].filter((k) => k !== i && k !== j);
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      ppList.push({ i: i, j: j, k: rest[a], l: rest[b] });
    }
  }
  ppList.forEach((pp, n) => {
    const option = document.createElement("option");
    option.value = String(n);
    option.textContent = Core.NAMES[pp.i] + Core.NAMES[pp.j] + " · " + Core.NAMES[pp.k] + Core.NAMES[pp.l];
    ppSelect.appendChild(option);
  });
  document.getElementById("pushPPoint").addEventListener("click", () => {
    if (!state.options.pascalsThroughPPoint) {
      message = "Tick \"Pascals through p-point\" first.";
      say(message);
      return;
    }
    const pp = ppList[Number(ppSelect.value)];
    state = Core.push(state, "ppoint", pp);
    message = "Pushed p-point " + Core.NAMES[pp.i] + Core.NAMES[pp.j] + " · " +
      Core.NAMES[pp.k] + Core.NAMES[pp.l] + " with four Pascals.";
    render();
  });

  /** Clicking the board does what the applet's mouseClicked does. */
  board.root.addEventListener("click", (e) => {
    if (e.target.classList.contains("geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    if (state.options.pPointsOnCLines) {
      let best = null, bestD = 2.5;
      for (const entry of pairs) {
        const a = state.points[entry[0]], b = state.points[entry[1]];
        const l = Core.join(a, b);
        const d = Core.onLine(l, p);
        if (d < bestD) { bestD = d; best = entry; }
      }
      if (best) {
        state = Core.push(state, "cline", { i: best[0], j: best[1] });
        message = "Pushed C-line " + Core.NAMES[best[0]] + Core.NAMES[best[1]] + ".";
        render();
        return;
      }
    }
    if (state.options.pascalsThroughPPoint) {
      let best = null, bestD = 3;
      for (const pp of ppList) {
        const q = Core.intersect(state.points[pp.i], state.points[pp.j],
          state.points[pp.k], state.points[pp.l]);
        if (!isFinite(q.x)) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) { bestD = d; best = pp; }
      }
      if (best) {
        state = Core.push(state, "ppoint", best);
        message = "Pushed a p-point with four Pascals.";
        render();
      }
    }
  });

  board.onTheme(() => render());
  render();
})();

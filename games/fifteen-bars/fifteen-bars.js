"use strict";

/*
 * The page for Fifteen Bars: drawing and input only; the mathematics is in
 * fifteen-bars-core.js. One SVG holds the linkage. In Swivel mode joints 1
 * to 6 swing their small triangle about 7; in Set up mode the corners A, B,
 * C and the point 7 can be moved. A press picks the nearest movable joint,
 * so a fingertip need not land on the dot itself.
 */

(function () {
  const Core = FifteenBarsCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const view = board.viewBox;
  /** How near a press must be to a joint, in board units. */
  const REACH = 32;
  const SMALL = { 1: "127", 2: "127", 3: "347", 4: "347", 5: "567", 6: "567" };
  const modeInputs = [...document.querySelectorAll('input[name="mode"]')];
  const flagInputs = {
    color: document.getElementById("colorBox"),
    colorABC: document.getElementById("abcBox"),
    outline: document.getElementById("outlineBox"),
    names: document.getElementById("namesBox"),
  };

  let state = Core.start();

  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const handleLayer = board.layer("handles");
  const origin = { x: 0, y: 0 };
  const three = [origin, origin, origin];

  /* Everything is made once and only moved afterwards. */
  const abcFill = board.polygon(three, "abc-fill", fills);
  const smallFills = Core.TRIANGLES.map((t, i) => board.polygon(three, "small-fill f" + i, fills));
  const abcLine = board.polygon(three, "abc-line", lines);
  const spokes = [0, 1, 2].map(() => board.segment(origin, origin, "connector", lines));
  const bars = Core.BARS.map(() => board.segment(origin, origin, "bar", lines));
  const midTriangle = board.polygon(three, "mid-line", lines);
  const joints = Core.NAMES.map(() => board.point(origin, "joint", 3.5, marks));
  const texts = Core.NAMES.map((n) => board.label(origin, n, "glabel", 0, 0, labels));

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 14, view.x + view.width - 14),
    y: Geom.clamp(p.y, view.y + 14, view.y + view.height - 14),
  });

  const handles = {};
  Core.NAMES.forEach((name) => {
    const corner = "ABC".includes(name);
    handles[name] = board.handle(name, state.points[name], {
      r: 9, step: 3, shift: 15, layer: handleLayer, clamp: inside,
      label: corner ? `Corner ${name}` : name === "7" ? "Point 7" : `Joint ${name}`,
      describe: () => (state.mode === "swivel"
        ? `Arrow keys swing triangle ${SMALL[name]} about point 7.`
        : "Drag it, or use the arrow keys to move it."),
      onMove: (p) => drag(name, p),
    });
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe() {
    const m = Core.measure(state);
    if (m.flat) {
      return state.mode === "swivel"
        ? "ABC has shrunk flat, yet all 15 bars keep their lengths. Swing a joint to open it again."
        : "ABC is flat, so there are no parallels to draw. Go back to Swivel and open it, or start over.";
    }
    const percent = Math.round(m.scale * 100);
    const degrees = Math.round(m.turn);
    const size = `ABC is the same shape: ${percent}% of its set-up size, turned ${degrees}°.`;
    if (state.mode === "setup") {
      return state.last
        ? "The parallels through 7 are drawn again: three small copies of ABC and three parallelograms."
        : "Set up: drag A, B, C or point 7 to choose the linkage.";
    }
    return state.last
      ? `Triangle ${SMALL[state.last]} swung. ${size}`
      : `Swivel: drag a joint from 1 to 6. ${size}`;
  }

  /** The direction a label is pushed: away from its triangle or from 7. */
  function away(p, from) {
    const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy);
    return d < 1 ? { x: 0, y: -1 } : { x: dx / d, y: dy / d };
  }

  /** The roomiest of eight places round p, for a label with no clear side. */
  function roomy(p) {
    let best = null, room = -1;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const at = { x: p.x + 19 * Math.cos(a), y: p.y + 19 * Math.sin(a) };
      const free = Math.min(...Core.NAMES.map((n) => Geom.distance(at, state.points[n])));
      if (free > room) { best = at; room = free; }
    }
    return best;
  }

  function render() {
    const p = state.points;
    const m = Core.measure(state);
    const abc = [p.A, p.B, p.C];

    abcFill.set(abc).show(state.colorABC);
    smallFills.forEach((f, i) => f.set(Core.TRIANGLES[i].map((n) => p[n])).show(state.color));
    abcLine.set(abc).show(state.outline);
    midTriangle.set(m.midpoints).show(state.outline);
    [["2", "3"], ["4", "5"], ["6", "1"]].forEach(([a, b], i) =>
      spokes[i].set(p[a], p[b]).show(state.outline));
    Core.BARS.forEach(([a, b], i) => bars[i].set(p[a], p[b]));
    svg.classList.toggle("outlined", state.outline);

    const centre = { x: (p.A.x + p.B.x + p.C.x) / 3, y: (p.A.y + p.B.y + p.C.y) / 3 };
    const live = Core.draggable(state);
    Core.NAMES.forEach((name, i) => {
      joints[i].set(p[name]);
      handles[name].set(p[name]).show(live.includes(name));
      const offset = away(p[name], "ABC".includes(name) ? centre : p["7"]);
      texts[i].set(name === "7" ? roomy(p[name])
        : { x: p[name].x + offset.x * 19, y: p[name].y + offset.y * 19 })
        .show(state.names);
    });
    // When the three corners meet, one label names them all.
    const meet = Geom.distance(p.A, p.B) < 8 && Geom.distance(p.A, p.C) < 8;
    texts[0].node.textContent = meet ? "ABC" : "A";
    if (meet) {
      texts[0].set(roomy(p.A));
      texts[1].show(false);
      texts[2].show(false);
    }

    modeInputs.forEach((r) => { r.checked = r.value === state.mode; });
    Core.FLAGS.forEach((f) => { flagInputs[f].checked = state[f]; });
    say(describe());
    if (window.Track) window.Track.state(state);
  }

  function drag(name, to) {
    const next = Core.move(state, name, to);
    if (next) state = next;
    render();
    if (!next) {
      say(state.mode === "setup"
        ? "ABC would be flat there, so there would be no parallels to draw."
        : `Triangle ${SMALL[name]} has no size to swing. Move point 7 off the side in Set up.`);
    }
  }

  /* A press anywhere near a movable joint takes hold of the nearest one. */
  let held = null;
  svg.addEventListener("pointerdown", (e) => {
    const at = board.toLocal(e.clientX, e.clientY);
    let best = null, nearest = REACH;
    for (const name of Core.draggable(state)) {
      const d = Geom.distance(at, state.points[name]);
      if (d < nearest) { best = name; nearest = d; }
    }
    if (!best) return;
    e.preventDefault();
    held = { name: best, dx: state.points[best].x - at.x, dy: state.points[best].y - at.y };
    handles[best].node.focus({ preventScroll: true });
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", (e) => {
    if (!held) return;
    e.preventDefault();
    const at = board.toLocal(e.clientX, e.clientY);
    const to = { x: at.x + held.dx, y: at.y + held.dy };
    drag(held.name, state.mode === "setup" ? inside(to) : to);
  });
  const release = () => { held = null; };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", release);
  svg.addEventListener("lostpointercapture", release);

  /* A touch that starts on a joint drags it; elsewhere the page scrolls. */
  svg.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    const at = board.toLocal(t.clientX, t.clientY);
    if (Core.draggable(state).some((n) => Geom.distance(at, state.points[n]) < REACH)) {
      e.preventDefault();
    }
  }, { passive: false });

  /* Swivel mode: the arrow keys turn the focused joint about 7. Caught on
     the way down, before the handle would move it in a straight line. */
  const TURNS = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  svg.addEventListener("keydown", (e) => {
    if (state.mode !== "swivel" || !(e.key in TURNS)) return;
    const name = Core.NAMES.find((n) => handles[n].node === e.target);
    if (!name) return;
    e.preventDefault();
    e.stopPropagation();
    const next = Core.turn(state, name, (TURNS[e.key] * (e.shiftKey ? 15 : 3) * Math.PI) / 180);
    if (next) {
      state = next;
      render();
    }
  }, true);

  modeInputs.forEach((r) => r.addEventListener("change", () => {
    state = Core.setMode(state, r.value);
    render();
  }));
  Core.FLAGS.forEach((f) => flagInputs[f].addEventListener("change", () => {
    state = Core.setFlag(state, f, flagInputs[f].checked);
    render();
  }));
  document.getElementById("newBtn").addEventListener("click", () => {
    const fresh = Core.start();
    for (const f of Core.FLAGS) fresh[f] = state[f];
    state = Core.setMode(fresh, state.mode);
    render();
  });

  board.onTheme(render);
  render();
})();

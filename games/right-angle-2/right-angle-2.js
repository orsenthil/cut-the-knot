"use strict";

/*
 * The page for Right Angle II: drawing and input only. The walk, its phantom
 * and the fans of steps and distances are computed in right-angle-2-core.js.
 *
 * As in the applet, C and D slide along their lines, and pressing on them or
 * on an empty part of the picture clears the walk. The four fans have their
 * own draggable dots, which appear with their checkboxes.
 */
(() => {
  const Core = RightAngle2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const FAN_TITLES = {
    steps: "steps", phantomSteps: "phantom steps",
    distances: "distances", phantomDistances: "phantom distances",
  };
  const FLAG_TITLES = { folds: "folds", phantomLines: "phantom lines", ...FAN_TITLES };
  const HANDLE_RADIUS = 36; // viewBox units: a fingertip on a phone

  let state = Core.start();

  const drawing = board.layer("drawing");
  const marks = board.layer("marks");
  const handleLayer = board.layer("handles");

  const trim = (x, places) => String(Number(x.toFixed(places)));
  const degrees = () => trim(state.angle, 2) + "°";
  const plural = (n) => `${n} step${n === 1 ? "" : "s"}`;
  const lineName = (index) => (index % 2 === 0 ? "OA" : "OB");

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ---------------------------------------------------------- the words */

  /** How the walk ended, and how it ended if only by the one-pixel rule. */
  function ending() {
    const { q } = Core.ratio(state.m, state.n);
    if (state.announce === Core.HAPPY) {
      const miss = Core.dist(state.V[state.V.length - 1], state.C);
      const atO = Core.dist(state.C, state.O) === 0;
      const exact = atO ? q : 2 * q;
      let text = `${Core.HAPPY} ${plural(state.steps)} with the lines at ${degrees()}.`;
      if (miss > 1e-6 && state.steps < exact) {
        text += ` It was a near miss, ${trim(miss, 2)} of a pixel from C. An exact walk is not back before step ${exact}.`;
      }
      return text;
    }
    if (state.announce === Core.RETRACE) {
      return `${Core.RETRACE} After ${plural(state.steps)} the only step on offer goes back to the corner it just came from, or within a pixel of it.`;
    }
    return `${Core.PRECISION}: after ${plural(state.steps)} the walk passed so close to O that the phantom line was lost.`;
  }

  function walkText() {
    if (state.announce) return `${ending()} Press Clear walk to start again.`;
    if (!state.steps) {
      const flat = Core.ratio(state.m, state.n).q === 1
        ? " The two lines lie on top of each other, so this walk cannot come back." : "";
      return `No walk yet. The lines meet at ${degrees()} (m = ${state.m}, n = ${state.n}).${flat} Press a step button.`;
    }
    if (state.steps === 1) {
      return `1 step: from C to D, ${trim(state.stepLength, 1)} long. Every step will be this long.`;
    }
    const last = state.V.length - 1;
    const end = state.V[last];
    return `${plural(state.steps)}. The last one hopped to line ${lineName(last)}, ${trim(Core.dist(end, state.O), 1)} from O.`;
  }

  /* ---------------------------------------------------------- drawing */

  /** A step with the applet's arrow head at its far end. */
  function arrow(from, to) {
    board.segment(from, to, "walk", drawing);
    const length = Core.dist(from, to);
    if (length < 20) return;
    const k = 14 / length;
    const base = { x: to.x + k * (from.x - to.x), y: to.y + k * (from.y - to.y) };
    const w = 5 / length;
    const side = { x: w * (from.y - to.y), y: -w * (from.x - to.x) };
    board.polygon([to, { x: base.x + side.x, y: base.y + side.y },
      { x: base.x - side.x, y: base.y - side.y }], "walk-head", drawing);
  }

  function draw() {
    board.clear(drawing);
    board.clear(marks);
    const flags = state.flags;
    if (flags.folds) {
      for (const [a, b] of Core.computeFolds(state.O, state.m, state.n)) board.line(a, b, "fold-line", drawing);
    }
    board.line(state.O, state.A, "ray", drawing);
    board.line(state.O, state.B, "ray", drawing);
    for (let i = 1; i < state.V.length; i++) arrow(state.V[i - 1], state.V[i]);
    if (flags.phantomLines && state.phantom.length > 2) {
      for (let i = 1; i < state.phantom.length - 1; i++) {
        board.segment(state.phantom[i], state.phantom[i + 1], "phantom-line", drawing);
      }
    }
    Core.FOCUS_NAMES.forEach((name, index) => {
      handles[name].show(flags[name]);
      handles[name].set(state.focus[name]);
      if (!flags[name]) return;
      for (const [a, b] of Core.fan(state, name)) board.segment(a, b, `fan fan-${name}`, drawing);
      const at = state.focus[name];
      board.point(at, "dot-handle", 7, marks);
      board.label(at, FAN_TITLES[name], "caption", 0, index % 2 ? -52 : -22, marks);
    });
    board.point(state.O, "dot", 6, marks);
    const together = Core.dist(state.C, state.O) === 0;
    if (!together) board.label(state.O, "O", "", 8, 28, marks);
    for (const name of ["C", "D"]) {
      handles[name].set(state[name]);
      board.point(state[name], "dot-handle", 9, marks);
      const text = name === "C" && together ? "C = O" : name;
      board.label(state[name], text, "", name === "C" ? -8 : 14, name === "C" ? 32 : -10, marks);
    }
    board.label({ x: 640, y: 28 }, `#Steps: ${state.steps}`, "counter", 0, 0, marks);
  }

  function syncControls() {
    document.getElementById("mInput").value = String(state.m);
    document.getElementById("nInput").value = String(state.n);
    for (const name of Core.FLAG_NAMES) document.getElementById(name + "Check").checked = state.flags[name];
  }

  function render(note) {
    draw();
    syncControls();
    say(note || walkText(), Core.result(state));
    if (window.Track) window.Track.state(Core.position(state));
  }

  function apply(next, note) {
    if (!next) return;
    state = next;
    render(note && note());
  }

  /* ---------------------------------------------------------- input */

  function describe(name) {
    return (p) => {
      if (name !== "C" && name !== "D") return "Use the arrow keys to move this fan.";
      const away = Core.dist(p, state.O);
      const where = away === 0 ? "It is at O." : `It is ${trim(away, 1)} from O.`;
      return `${where} The arrow keys slide it along line ${name === "C" ? "OA" : "OB"}.`;
    };
  }

  function movedNote(name) {
    if (name !== "C" && name !== "D") return `Moved the ${FAN_TITLES[name]} fan. ${walkText()}`;
    const away = Core.dist(state[name], state.O);
    const where = away === 0 ? "onto O" : `to ${trim(away, 1)} from O`;
    return `Moved ${name} ${where}, so the walk is cleared. Press a step button.`;
  }

  let dragging = false; // a pointer is down on the board, so moves are not keys

  // C is made first so that it is the first thing the keyboard reaches.
  const handles = {};
  for (const name of Core.POINT_NAMES) {
    const isEnd = name === "C" || name === "D";
    handles[name] = board.handle(name, isEnd ? state[name] : state.focus[name], {
      r: HANDLE_RADIUS,
      step: 3,
      shift: 15,
      layer: handleLayer,
      label: isEnd ? `Point ${name}` : `Fan of ${FAN_TITLES[name]}`,
      describe: describe(name),
      onMove: (p) => apply(Core.movePoint(state, name, p, !dragging), () => movedNote(name)),
    });
  }

  const clearWalk = (why) => apply(Core.reset(state), () => `${why} The walk is cleared. Press a step button.`);

  // The applet's mousePressed: a press on C, on D or on nothing calls Reset.
  for (const name of ["C", "D"]) {
    handles[name].node.addEventListener("pointerdown", () => {
      if (state.steps) clearWalk(`You picked up ${name}.`);
    });
  }
  let pressedEmpty = false;
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, () => { dragging = false; });
  board.root.addEventListener("pointerdown", (e) => {
    dragging = true;
    pressedEmpty = !(e.target.classList && e.target.classList.contains("geom-handle"));
  });
  board.root.addEventListener("click", () => {
    if (pressedEmpty && state.steps) clearWalk("You clicked the picture.");
    pressedEmpty = false;
  });

  function walk(count) {
    if (state.announce) {
      render(`This walk is over. ${ending()} Press Clear walk to start again.`);
      return;
    }
    const before = state.steps;
    const next = Core.run(state, count).state;
    apply(next, () => (count === 1 ? walkText() : `Added ${plural(state.steps - before)}. ${walkText()}`));
  }

  document.getElementById("oneStepBtn").addEventListener("click", () => walk(1));
  document.getElementById("threeStepsBtn").addEventListener("click", () => walk(3));
  document.getElementById("tenStepsBtn").addEventListener("click", () => walk(10));
  document.getElementById("resetBtn").addEventListener("click", () => clearWalk("You pressed Clear walk."));

  function readAngle() {
    apply(Core.setAngle(state, document.getElementById("mInput").value, document.getElementById("nInput").value),
      walkText);
  }
  document.getElementById("mInput").addEventListener("change", readAngle);
  document.getElementById("nInput").addEventListener("change", readAngle);

  function shownNote(name) {
    if (!state.flags[name]) return `Hid ${FLAG_TITLES[name]}. ${walkText()}`;
    if (name === "folds") {
      const count = Core.computeFolds(state.O, state.m, state.n).length;
      return count ? `Showing ${count} fold lines through O. ${walkText()}`
        : `There are no fold lines when the two lines lie on top of each other. ${walkText()}`;
    }
    const needs = name === "phantomLines" ? 2 : 1;
    const wait = state.steps <= needs ? ` They appear after ${plural(needs + 1)}.` : "";
    const drag = Core.FOCUS_NAMES.includes(name) ? " Drag its dot to move it." : "";
    return `Showing ${FLAG_TITLES[name]}.${drag}${wait} ${walkText()}`;
  }

  for (const name of Core.FLAG_NAMES) {
    const box = document.getElementById(name + "Check");
    box.addEventListener("change", () => apply(Core.toggle(state, name, box.checked), () => shownNote(name)));
  }

  render();
})();

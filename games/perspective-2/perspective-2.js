"use strict";

/*
 * The page for Perspective2: drawing and input only; the room, the perspective
 * lines and the two draggable pictures are in perspective-2-core.js. The SVG
 * here has the applet's 360x460 board: a far-wall rectangle, eight families of
 * converging lines, the two identical Toon.gif figures and one focusable handle
 * per figure at its top-left corner. Every option is a real range input with
 * the applet's own scrollbar range; Reset restores the opening picture.
 * There is no win or loss: the picture is marked done once it is explored.
 */

(function () {
  const Core = Perspective2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  // The applet's own Images/Toon.gif, converted to a transparent PNG so the
  // two identical figures carry the original cartoon's character.
  const TOON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAG0AAACUBAMAAABrS7q0AAAAElBMVEX///8AAAD//wD/wID/AAAA//+pozroAAAAAXRSTlMAQObYZgAABR1JREFUaN6dmVuypCgQhmVmA6ZQ7w0rGMIVGEEvwAf3v5XJTC4CCqJ0dLdVx88/byTgmSYaAMYYmN4OsRjzAQyYMXr+xhl4BZ6cB8UgLcAUIAw6mmE4/ojBCGVm8sCPegQs5cYjW3JytWO5LM2EdWXwWRAyToNEbl1GBCHHSM4LvuAQYzkWfCydZOeJrYDj2cE0AmalHeFE4pKYpE/PCSwwNtKOcKLA7EcOLywb+uggoVxgHBj+5xXnNS2L2qHIYPI1OxYTaOmDfZZbKo7DM8TBmkHeYPnoIXLo3on5JwyUzKIz7szkEygWkDaZmS7U1gLCAzHzGbc+ciLnKIRyjEuZZQ5qxZZ/Z0OnqVMbCmsrLOK8gjwPIZrN/J0FWHvGxdPSO80UEnLEhok1P8mJM2cc1C6XLXMZ54vbd6n5QQ65qEZ6oces9pYTOru2ZUHDQVf382jJnxbv9x7+DubgSQ45GULPYsexN7lCjrjYRY+DOXzCnXuifBg5mCAcpGyf5bjOyLXfEeQaYankJnBbCgnLyXszQZefled8UI4fNNwTlZmkJ9PiELJXc3OdBAZBBBDLz7fBWste5Twa5nhov/MNp2+wScissK9mSjvdyqXq9imByw9BmHsuKq43cvijedHT9ATa6w/AzHMLTFsKuGC23Tg4HyE4fEuk43ra5mhz4acGX4cbZViGO1zcJQjMo9sgBtreOF1zvFtC3EXO8iJl++s970OQU464OZjJ25MnjqpNgEt6cVF8cI8nA3N+FyMiZ+dhTqHylhbhHnf4XdPkOecU0NT0ae1xfrIjpwKnnPRpWHsBhV/ogZHD/yGkryfnfscuE4d9h9L4GBbMGjV55ETQ2jZHvUd2zaRkI4eCnnOec0Draqde6FbqoLilQw4hfA7/5R3w5fY/2L/5YIO3Ku68wNXt3Mx4az9i/qEN6Ew1FridrCUH6VnNbYzR+IcOfVQf3Hh3gsnATsaQA+LowIKc+kudfpDTOpx0FE7WtJiNcgjm3I7c3OWWwJGic5E7VJy4be48y/kMHtFBGOOMVomjCnUdQeSWJeOAV1yf+J6g0BlngLg9cR1BU3BabVGODXVNQfQuP8PDlg6SzDVzgVnQOZcN1xOsOH3q7V3BBXT+zkC7iP085+45TIO55X5cok1Di/RF7pdKu2noHRdLJhja2ImaPCwFFwUHwsncUXK3kak5yPV21zQUy6V8dYO1fHKqZahYyrAU3O5Uy1AMJ1w4SGrQMpS6i7nnyMjAXQ01WvNsSFNCBc5Ph801DMX0EbOWXJwLams7uGDbtesSi5u5UCfgtnbFILjIdZFLbDDOq3nJzlQSQG8n1przQ/WaDNDLqJxTiYNz33SjiIdp6x3U7sKhjy0ONy2LYbDmNkahyVlMBIFXDnrNUCLJoE6RDNzWbaIwS0o9LFBzqjlzgyIdZDT4/aqrRmchlMA7atqxbuoNN7O5fDh7w3nXZ9o1veKypGTuxSeMcNewDHHgTjO3V9zVTDfwsjDdi+H5xKktmflSDz5xmXvvuO0NJ8oeEZ7wijujOWDmySUzAf57w4EINsp1hHMlt7VeqtRcbEo4FxXZKNYhbso2dII67ign+C0MT1URz5vj3Bl6Mebf9K9/XXDe+oIrvhjk5GeuOlnCMDfV3AA2XU6k4uEVQ7zrK3d5uTTIwScOD881J4c4EPVXcuj3ltemMPQbVri+JhtqL5+56crNA9wsbr4b4ca+u9g0+KyR8ZW7jv8BgUgkK+2DETkAAAAASUVORK5CYII=";

  const layers = {
    guides: board.layer("guides"),
    box: board.layer("box"),
    figures: board.layer("figures"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Eight SVG paths stand in for the applet's hundreds of drawLine calls:
  // one per family, rebuilt from state on every redraw.
  const paths = {};
  for (const group of ["left", "right", "floor", "ceiling"]) {
    for (const kind of ["spoke", "ray"]) {
      const cls = group + "-" + kind;
      paths[cls] = board.el("path", null, "room-line " + cls, layers.guides);
    }
  }
  const farRect = board.el("rect", null, "far-box", layers.box);

  const toons = {};
  for (const name of ["near", "far"]) {
    toons[name] = board.el("image", {
      href: TOON, width: Core.IMG_W, height: Core.IMG_H,
    }, "toon " + name + "-toon", layers.figures);
  }
  const nameTags = {
    near: board.label({ x: 10, y: 311 }, "near figure", "figure-tag", 8, -6, layers.labels),
    far: board.label({ x: 150, y: 31 }, "far figure", "figure-tag", 8, -6, layers.labels),
  };

  const handles = {};
  for (const name of ["near", "far"]) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 4,
      shift: 5,
      cls: "geom-handle figure-handle " + name + "-handle",
      layer: layers.handles,
      label: (name === "near" ? "Near" : "Far") + " figure. Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "top-left at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "figure", name: which, point: p },
        `You moved the ${which} figure to (${Math.round(p.x)}, ${Math.round(p.y)}).`),
    });
  }

  /** A path's d from the core's line segments; NaN intersections are omitted. */
  function pathData(lines) {
    return lines.filter((l) => Core.finite(l.a) && Core.finite(l.b)).map((l) =>
      `M ${l.a.x} ${l.a.y} L ${l.b.x} ${l.b.y}`).join(" ");
  }

  function draw() {
    const g = Core.compute(state);
    for (const group of ["left", "right", "floor", "ceiling"]) {
      for (const kind of ["spoke", "ray"]) {
        const cls = group + "-" + kind;
        paths[cls].setAttribute("d", pathData(g.segments.filter((l) =>
          l.group === group && l.kind === kind)));
      }
    }
    const b = g.box;
    for (const [key, value] of Object.entries({
      x: b.x, y: b.y, width: Math.max(0, b.w), height: Math.max(0, b.h),
    })) farRect.setAttribute(key, value);

    for (const name of ["near", "far"]) {
      const rect = g.figures[name];
      toons[name].setAttribute("x", rect.x);
      toons[name].setAttribute("y", rect.y);
      handles[name].set(state[name]);
      nameTags[name].set(state[name]);
      nameTags[name].show(state[name].x > 0 && state[name].x < Core.WIDTH - 60 &&
        state[name].y > 12 && state[name].y < Core.HEIGHT - 12);
    }
  }

  function statusText(note) {
    const g = Core.compute(state);
    const b = g.box;
    const room = `The far wall is ${b.w} by ${b.h} at (${b.x}, ${b.y}). Both figures are still exactly the same size.`;
    if (note) return note + " " + room;
    return state.moves === 0
      ? "Two identical figures stand in a drawn room. The far one looks smaller; nothing has moved yet."
      : room;
  }

  function syncControls() {
    for (const name of Core.OPTIONS) {
      const input = document.getElementById("opt-" + name);
      input.value = state[name];
      document.getElementById("val-" + name).textContent = state[name];
    }
  }

  /** Redraw, speak what is on screen, save the position for the record. */
  function render(note) {
    draw();
    syncControls();
    say(statusText(note), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That option is outside the applet's range.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.OPTIONS) {
    document.getElementById("opt-" + name).addEventListener("input", (e) => {
      apply({ type: "option", name, value: Number(e.target.value) },
        `You set ${name} to ${e.target.value}. The room redraws, but neither figure changes size.`);
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening room: far wall 36 by 46, with two equal figures."));

  // SVG classes read the site's tokens, so a theme flip only needs a redraw
  // to keep the saved position and the focus in step.
  board.onTheme(() => draw());
  render();
})();

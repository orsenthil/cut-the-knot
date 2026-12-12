"use strict";

/*
 * Punch Line's page: the banner and its controls. The repetition, the
 * centring and the hover swap live in punch-line-core.js; this file only
 * draws them and takes input.
 *
 * The banner is one SVG line of text. It is measured with a canvas in the
 * page's own font, so the copies that fit are the copies that really fit.
 */

(function () {
  const Core = PunchLineCore;

  const banner = document.getElementById("banner");
  const board = document.getElementById("board");
  const text = document.getElementById("bannerText");
  const punchInput = document.getElementById("punchInput");
  const sizeInput = document.getElementById("sizeInput");
  const revealBtn = document.getElementById("revealBtn");
  const statusEl = document.getElementById("status");

  // The applet's canvas, in the SVG's own units.
  const VIEW = { width: 640, height: 64 };

  let state = Core.start({
    width: VIEW.width,
    height: VIEW.height,
    fontSize: Number(sizeInput.value),
    punch: punchInput.value,
    url: banner.getAttribute("href"),
  });

  // A canvas is the cheapest way to measure text in the page's font.
  const metrics = document.createElement("canvas").getContext("2d");
  function setFont() {
    metrics.font = `${state.fontSize}px ${getComputedStyle(text).fontFamily || "sans-serif"}`;
  }
  function measure(s) {
    setFont();
    return metrics.measureText(s).width;
  }
  function vertical() {
    setFont();
    const m = metrics.measureText("Mg");
    return {
      ascent: m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent ?? state.fontSize * 0.8,
      descent: m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent ?? state.fontSize * 0.2,
    };
  }

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(message, kind) {
    statusEl.textContent = message;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const message = Core.message(state);
    const line = Core.line(state, measure);
    const { ascent, descent } = vertical();
    const at = Core.place(state, measure, ascent, descent);

    text.textContent = line;
    text.setAttribute("x", String(at.x));
    text.setAttribute("y", String(at.y));
    board.classList.toggle("swapped", Core.colors(state).background === "foreground");
    banner.setAttribute(
      "aria-label",
      state.hovered
        ? `Punch line banner, showing: ${message}`
        : `Punch line banner, showing: ${Core.QUESTION}. Hover or focus to see the punch line.`,
    );
    revealBtn.setAttribute("aria-pressed", String(state.hovered));

    if (Core.result(state) === "done") say(`The punch line is “${state.punch}”.`, "done");
    else say("Hover over the banner, or press Reveal, to see the punch line.");

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ input */

  function hover(on) {
    state = Core.hover(state, on);
    render();
  }

  banner.addEventListener("mouseenter", () => hover(true));
  banner.addEventListener("mouseleave", () => hover(false));
  banner.addEventListener("focus", () => hover(true));
  banner.addEventListener("blur", () => hover(false));

  revealBtn.addEventListener("click", () => hover(!state.hovered));

  punchInput.addEventListener("input", () => {
    state = { ...state, punch: punchInput.value };
    render();
  });

  sizeInput.addEventListener("input", () => {
    state = { ...state, fontSize: Number(sizeInput.value) };
    render();
  });

  // The first measure can happen before the font is ready; measure again.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);

  render();
})();

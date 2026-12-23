"use strict";

/*
 * Punch Line, after Alexander Bogomolny's applet PunchLine.
 *
 * The applet is a one-line banner. It repeats "What Is It?" as many times as
 * fit across the canvas and centres the result. While the mouse is over it the
 * message becomes the punch line and the colours swap; when the mouse leaves
 * they change back. A click follows the banner's link.
 *
 * This file is the banner's logic and nothing else: no document, no window.
 * The page measures text with the browser's font and passes the measurement
 * in, so the same code runs in Node with a made-up font.
 *
 * The repetition is greedy: keep adding one more copy while the line plus one
 * more copy of the message still fits. Each copy is followed by a space, and
 * the space is added after the fit test, so the finished line can be one space
 * wider than the banner - exactly as in the applet.
 */
const PunchLineCore = (() => {
  // PunchLineCanvas's own defaults.
  const QUESTION = "What Is It?";
  const DEFAULTS = {
    punch: "Here we go!",
    url: "http://www.cut-the-knot.org",
    fontSize: 16,
    width: 640,
    height: 30,
  };

  /** A fresh banner: the question showing, nothing revealed yet. */
  function start(options = {}) {
    const o = { ...DEFAULTS, ...options };
    return {
      width: o.width,
      height: o.height,
      fontSize: o.fontSize,
      punch: o.punch,
      url: o.url,
      hovered: false,
      revealed: false,
    };
  }

  /**
   * DefineAnnounce, the applet's repeat loop: while the line plus one more
   * copy of `text` still fits inside `width`, add `text` and a space.
   * `measure(s)` is the width of a string in the page's font.
   */
  function announce(text, width, measure) {
    let buffer = "";
    const textWidth = measure(text);
    while (measure(buffer) + textWidth < width) {
      const next = buffer + text + " ";
      // The applet has no guard: a font that gave the text and the space no
      // width at all would loop for ever in Java. The port stops instead.
      if (measure(next) <= measure(buffer)) break;
      buffer = next;
    }
    return buffer;
  }

  /** The message on the banner: the question, or the punch line while hovered. */
  function message(state) {
    return state.hovered ? state.punch : QUESTION;
  }

  /**
   * Which way round the colours go. The applet swaps its background and
   * foreground while hovered, and swapping twice gives the original back.
   * The names are roles; the page maps them to its own palette.
   */
  function colors(state) {
    return state.hovered
      ? { background: "foreground", foreground: "background" }
      : { background: "background", foreground: "foreground" };
  }

  /** The repeated line the applet draws. */
  function line(state, measure) {
    return announce(message(state), state.width, measure);
  }

  /**
   * Where the line starts, as the applet computes it. x centres it with
   * Java's integer division, which truncates toward zero: a line wider than
   * the banner starts left of the edge, and the odd pixel rounds up, not
   * down. y centres the font's ascent and descent in the canvas height.
   */
  function place(state, measure, ascent, descent) {
    const w = measure(line(state, measure));
    return {
      x: Math.trunc((state.width - w) / 2),
      y: Math.trunc((state.height + ascent - descent) / 2),
    };
  }

  /** Hovering in or out: a new position, never a change to the old one. */
  function hover(state, on) {
    const hovered = Boolean(on);
    return { ...state, hovered, revealed: state.revealed || hovered };
  }

  /** Nothing to win: "done" once the punch line has been seen, else null. */
  function result(state) {
    return state.revealed ? "done" : null;
  }

  return { QUESTION, DEFAULTS, start, announce, message, colors, line, place, hover, result };
})();

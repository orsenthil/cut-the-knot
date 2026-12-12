#!/usr/bin/env node
"use strict";

/*
 * Logic test for punch-line/punch-line-core.js.
 *
 *   node porting/check-punch-line.mjs
 *
 * The applet has no moves; its logic is the line it draws. So this test:
 *   1. transcribes PunchLineCanvas.DefineAnnounce a second time, literally
 *      from the bytecode, and compares it with the core over every short
 *      message and every width, with a plain font and with a kerned one;
 *   2. checks the closed form for the number of copies over the same space;
 *   3. checks the applet's claims: the line is maximal, it can be one space
 *      wider than the banner, the centring truncates toward zero, and the
 *      hover swaps the message and the colours and swaps them back.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("punch-line/punch-line-core.js", "PunchLineCore");

/* ------------------------------------------------------- made-up fonts */

// Each character has a fixed width.
const WIDTH = { a: 7, b: 11, c: 13, "?": 5, " ": 3 };
const additive = (s) => [...s].reduce((w, ch) => w + (WIDTH[ch] ?? 5), 0);

// Every pair of neighbouring characters is one unit narrower (kerning).
const kerned = (s) => {
  let w = additive(s);
  for (let i = 1; i < s.length; i++) w -= 1;
  return Math.max(0, w);
};

/* ---------------------- 1. the applet's method, a second transcription */

/** PunchLineCanvas.DefineAnnounce, copied from the bytecode: buffer + s + " ". */
function appletAnnounce(text, width, stringWidth) {
  let buffer = "";
  const textWidth = stringWidth(text);
  while (stringWidth(buffer) + textWidth < width) {
    buffer = buffer + text + " ";
  }
  return buffer;
}

/** The closed form for an additive font: n = ceil((W - m) / (m + s)). */
function closedForm(text, width, stringWidth) {
  const m = stringWidth(text);
  const s = stringWidth(" ");
  if (width <= m || m + s <= 0) return "";
  return (text + " ").repeat(Math.ceil((width - m) / (m + s)));
}

/* ---------------------------------------------- the whole parameter space */

// Every string of length 0 to 3 over {a, b, space}.
const TEXTS = [""];
for (let len = 1; len <= 3; len++) {
  const before = TEXTS.filter((t) => t.length === len - 1);
  for (const t of before) for (const ch of ["a", "b", " "]) TEXTS.push(t + ch);
}
const MAX_WIDTH = 160;

/** Compares two functions of (text, width) over the whole space. */
function sameEverywhere(label, fnA, fnB) {
  let bad = null;
  let cases = 0;
  for (const text of TEXTS) {
    for (let width = 0; width <= MAX_WIDTH; width++) {
      cases++;
      const a = fnA(text, width);
      const b = fnB(text, width);
      if (a !== b && !bad) bad = { text, width, a, b };
    }
  }
  check(label, !bad, bad
    ? `first difference at text=${JSON.stringify(bad.text)} width=${bad.width}: ${JSON.stringify(bad.a)} != ${JSON.stringify(bad.b)}`
    : "");
  return cases;
}

const cases = sameEverywhere(
  "the core repeats exactly as the applet's loop does (plain font)",
  (t, w) => C.announce(t, w, additive),
  (t, w) => appletAnnounce(t, w, additive),
);
sameEverywhere(
  "the core repeats exactly as the applet's loop does (kerned font)",
  (t, w) => C.announce(t, w, kerned),
  (t, w) => appletAnnounce(t, w, kerned),
);
sameEverywhere(
  "the loop matches the closed form ceil((W - m) / (m + s)) (plain font)",
  (t, w) => C.announce(t, w, additive),
  (t, w) => closedForm(t, w, additive),
);
check("the space was really tried", cases === TEXTS.length * (MAX_WIDTH + 1), `only ${cases} cases`);

/* --------------------------------------- 2. the applet's own properties */

{
  // Every line is whole copies, each followed by its space.
  let bad = null;
  for (const text of TEXTS) {
    for (let width = 0; width <= MAX_WIDTH; width++) {
      const out = C.announce(text, width, additive);
      const ok = out === "" || (out.startsWith(text + " ") && out.endsWith(" ") && out === (text + " ").repeat(out.length / (text.length + 1)));
      if (!ok && !bad) bad = { text, width, out };
    }
  }
  check("the line is always whole copies of 'message + space'", !bad, bad ? JSON.stringify(bad) : "");
}

{
  // Maximal: one more copy would not have fit.
  let bad = null;
  for (const text of TEXTS) {
    for (let width = 0; width <= MAX_WIDTH; width++) {
      const out = C.announce(text, width, additive);
      if (additive(out) + additive(text) < width && additive(text + " ") > 0 && !bad) bad = { text, width, out };
    }
  }
  check("the loop stopped only when one more copy would not fit", !bad, bad ? JSON.stringify(bad) : "");
}

{
  // The trailing space is added after the fit test: the line can be wider
  // than the banner, but never by a whole space.
  let over = null;
  let badBound = null;
  for (const text of TEXTS) {
    for (let width = 0; width <= MAX_WIDTH; width++) {
      const out = C.announce(text, width, additive);
      const w = additive(out);
      if (w > width && !over) over = { text, width, w, out };
      if (w >= width + additive(" ") && !badBound) badBound = { text, width, w, out };
    }
  }
  check("a line can be one space wider than the banner", over !== null, "no such case was found");
  check("but never a whole space wider: line < W + s", !badBound, badBound ? JSON.stringify(badBound) : "");
  // The smallest example: 'a' is 7 wide, the space 3, so at width 8 the line
  // 'a ' is 10 wide.
  equal("the smallest overflow is 'a ' at width 8", C.announce("a", 8, additive), "a ");
}

{
  // An empty message: the loop fills the width with spaces.
  const s = additive(" ");
  for (const width of [0, 1, 3, 9, 10, 100]) {
    equal(`empty message at width ${width}`, C.announce("", width, additive), " ".repeat(Math.ceil(width / s)));
  }
}

{
  // A degenerate font must not hang the port (the applet would loop).
  equal("a font of zero width terminates", C.announce("a", 10, () => 0), "");
}

/* --------------------------------------------------- 3. centring the line */

{
  const measure = additive;
  const state = C.start({ width: 640, height: 30 });
  const line = C.line(state, measure);
  const at = C.place(state, measure, 24, 6);
  equal("x centres the line", at.x, Math.trunc((640 - measure(line)) / 2));
  equal("y centres ascent and descent", at.y, Math.trunc((30 + 24 - 6) / 2));

  // Java's integer division truncates toward zero: -1 / 2 is 0, not -1.
  // '?' is 5 wide, the space 3: at width 7 the line '? ' is 8 wide.
  const wide = C.start({ width: 7, height: 30, punch: "?" });
  const hovered = C.hover(wide, true);
  const w = measure(C.line(hovered, measure));
  check("the line really is wider than the banner", w > 7, `line width ${w}`);
  equal("a negative x truncates toward zero", C.place(hovered, measure, 24, 6).x, Math.trunc((7 - w) / 2));
  check("trunc is not floor here", Math.trunc((7 - w) / 2) !== Math.floor((7 - w) / 2));
}

/* ------------------------------------------------- 4. hover and its swaps */

{
  const defaults = C.start();
  equal("the applet's default font size", defaults.fontSize, 16);
  equal("the applet's default width", defaults.width, 640);
  equal("the applet's default height", defaults.height, 30);
  equal("the applet's default punch line", defaults.punch, "Here we go!");
  equal("the applet's default url", defaults.url, "http://www.cut-the-knot.org");
  equal("the question", C.QUESTION, "What Is It?");

  const start = C.start({ punch: "Steiner's Chain" });
  equal("the question shows at rest", C.message(start), "What Is It?");
  const on = C.hover(start, true);
  equal("the punch line shows while hovered", C.message(on), "Steiner's Chain");
  const off = C.hover(on, false);
  equal("the question comes back", C.message(off), "What Is It?");
  check("hover never changes the position it was given", start.hovered === false && on !== start);
  equal("the original is untouched", C.message(start), "What Is It?");

  equal("nothing is won before the reveal", C.result(start), null);
  equal("the reveal is the end of the demo", C.result(on), "done");
  equal("and it stays done after the mouse leaves", C.result(off), "done");
}

{
  const start = C.start();
  equal("colours at rest", C.colors(start), { background: "background", foreground: "foreground" });
  const on = C.hover(start, true);
  equal("colours swap while hovered", C.colors(on), { background: "foreground", foreground: "background" });
  equal("swapping twice returns the start", C.colors(C.hover(on, false)), C.colors(start));
}

/* -------------------------------------- 5. the page's own configurations */

{
  // The Droodle page embeds it twice, 640 wide, FontSize 30, with these punch
  // lines. The made-up font stands in for the browser's.
  for (const punch of ["Steiner's Chain", "Poncelet's Theorem"]) {
    const state = C.start({ width: 640, height: 30, fontSize: 30, punch });
    const out = C.line(C.hover(state, true), additive);
    check(`the page's punch line "${punch}" repeats at least once`, out.startsWith(punch + " "), JSON.stringify(out));
    check(`and its line is under W + s`, additive(out) < 640 + additive(" "), `width ${additive(out)}`);
  }
}

done("punch-line");

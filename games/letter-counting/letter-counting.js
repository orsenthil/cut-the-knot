"use strict";

/*
 * The page for Letter Counting: drawing and input only. The rules are in
 * letter-counting-core.js.
 *
 * The stage shows the sentence piece by piece, as the applet's canvas does.
 * A number is a button: its left half is one less, its right half one more,
 * and the arrow keys do the same. Iterate replaces each number with the count
 * it claims, Auto repeats that every second, and the orbit list keeps the
 * numbers every press started from.
 */

(function () {
  const Core = LetterCountingCore;
  const sentenceEl = document.getElementById("sentence");
  const truthEl = document.getElementById("truth");
  const statusEl = document.getElementById("status");
  const orbitEl = document.getElementById("orbit");
  const orbitEmptyEl = document.getElementById("orbitEmpty");
  const iterateBtn = document.getElementById("iterateBtn");
  const autoBtn = document.getElementById("autoBtn");
  const clearBtn = document.getElementById("clearBtn");

  let state = Core.start();
  let timer = null; // set while Auto runs
  let orbit = [];

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------ the little meter */

  /* A bar for the number of letters the sentence really has, and a dot for
     the number it says. Colours are classes in the page's <style>. */
  const meter = Geom.board(document.getElementById("meter"));
  const meterLayer = meter.layer("meter");
  const METER = { x0: 88, x1: 304, rows: [{ y: 26 }, { y: 66 }] };
  METER.rows.forEach((row, i) => {
    row.label = meter.label({ x: 4, y: row.y + 4 }, i === 0 ? "vowels" : "consonants",
      "meter-label", 0, 0, meterLayer);
    row.track = meter.segment({ x: METER.x0, y: row.y }, { x: METER.x1, y: row.y }, "meter-track", meterLayer);
    row.bar = meter.segment({ x: METER.x0, y: row.y }, { x: METER.x0, y: row.y }, "meter-bar", meterLayer);
    row.mark = meter.circle({ x: METER.x0, y: row.y }, 5, "meter-mark", meterLayer);
  });

  function drawMeter(counts) {
    METER.rows.forEach((row, i) => {
      const has = counts[i];
      const says = state.values[i];
      const scale = Math.max(has, says, 1);
      const width = (METER.x1 - METER.x0) * (has / scale);
      row.bar.set({ x: METER.x0, y: row.y }, { x: METER.x0 + Math.max(2, width), y: row.y });
      row.mark.set({ x: METER.x0 + (METER.x1 - METER.x0) * (says / scale), y: row.y }, 5);
      row.mark.node.setAttribute("class", has === says ? "meter-mark good" : "meter-mark bad");
    });
  }

  /* ------------------------------------------------------------- rendering */

  function numberLabel(index) {
    return `Number ${state.values[index]}: a button. Press the left half to take one away, ` +
      `the right half to add one; the arrow keys do the same. It wraps round from 0 to 999 and back.`;
  }

  function bump(index, step) {
    state = step < 0 ? Core.decrease(state, index) : Core.increase(state, index);
    render();
  }

  function renderSentence() {
    sentenceEl.textContent = "";
    const pieces = Core.pieces(state);
    pieces.forEach((piece, i) => {
      let node;
      if (piece.named === null) {
        node = document.createTextNode(piece.text);
      } else {
        const index = piece.named;
        node = document.createElement("button");
        node.type = "button";
        node.className = "num";
        node.dataset.index = String(index);
        node.textContent = piece.text;
        node.disabled = timer !== null;
        node.setAttribute("aria-label", numberLabel(index));
        node.addEventListener("click", (event) => {
          if (event.detail === 0) {
            bump(index, 1); // Enter or Space: no half to aim at, so add one
            return;
          }
          const rect = node.getBoundingClientRect();
          bump(index, event.clientX < rect.left + rect.width / 2 ? -1 : 1);
        });
        node.addEventListener("keydown", (event) => {
          const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
          if (!step) return;
          event.preventDefault();
          bump(index, step);
        });
      }
      sentenceEl.append(node);
      if (i < pieces.length - 1) sentenceEl.append(document.createTextNode(" "));
    });
  }

  function renderOrbit() {
    orbitEl.textContent = "";
    for (const entry of orbit) {
      const li = document.createElement("li");
      li.textContent = entry;
      orbitEl.append(li);
    }
    orbitEmptyEl.hidden = orbit.length > 0;
    orbitEl.hidden = orbit.length === 0;
  }

  function render() {
    const focused = document.activeElement && document.activeElement.classList.contains("num")
      ? document.activeElement.dataset.index
      : null;

    const counts = Core.counts(state);
    const truth = Core.isTrue(state);
    renderSentence();
    if (focused !== null) {
      const again = sentenceEl.querySelector(`.num[data-index="${focused}"]`);
      if (again && !again.disabled) again.focus();
    }

    truthEl.textContent = truth ? "Which is true!" : "Which is not true, as you may very well see!";
    truthEl.className = truth ? "truth good" : "truth bad";
    drawMeter(counts);
    say(`The sentence has ${counts[0]} vowels and ${counts[1]} consonants; it says ` +
      `${state.values[0]} and ${state.values[1]}.`, truth ? "done" : undefined);

    iterateBtn.disabled = timer !== null;
    clearBtn.disabled = timer !== null;

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ sentence: state.sentence, values: state.values.slice(), counts });
  }

  /* -------------------------------------------------------------- the buttons */

  function step() {
    orbit.push(Core.simpleString(state));
    renderOrbit();
    state = Core.iterate(state);
    render();
    if (Core.isTrue(state)) setAuto(false); // the applet stops when it is true
  }

  function setAuto(on) {
    if (on === (timer !== null)) return;
    if (on) timer = setInterval(step, 1000);
    else {
      clearInterval(timer);
      timer = null;
    }
    autoBtn.textContent = on ? "Stop" : "Auto";
    render();
  }

  iterateBtn.addEventListener("click", step);
  autoBtn.addEventListener("click", () => setAuto(timer === null));
  clearBtn.addEventListener("click", () => {
    orbit = [];
    renderOrbit();
  });

  renderOrbit();
  render();
})();

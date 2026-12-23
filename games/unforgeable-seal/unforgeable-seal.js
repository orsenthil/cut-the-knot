/*
 * The Unforgeable Seal — UI controller.
 *
 * Renders the Bank Clerk's desk for the 5 RSA signature dispatches, tracks
 * the key-application chain, records state via Track.state(), and updates
 * #status with .win / .lose on completion.
 */
(function () {
  "use strict";

  const C = window.UnforgeableSealCore;

  const progressText = document.getElementById("progressText");
  const deckDots = document.getElementById("deckDots");
  const mistakeText = document.getElementById("mistakeText");
  const caseTitle = document.getElementById("caseTitle");
  const caseMode = document.getElementById("caseMode");
  const caseMessage = document.getElementById("caseMessage");
  const caseClaimed = document.getElementById("caseClaimed");
  const casePacket = document.getElementById("casePacket");
  const auditMemo = document.getElementById("auditMemo");
  const chainSteps = document.getElementById("chainSteps");
  const matchLine = document.getElementById("matchLine");
  const statusEl = document.getElementById("status");

  const btnBobD = document.getElementById("btnBobD");
  const btnAliceE = document.getElementById("btnAliceE");
  const btnResetPacket = document.getElementById("btnResetPacket");
  const btnAccept = document.getElementById("btnAccept");
  const btnReject = document.getElementById("btnReject");
  const btnNew = document.getElementById("btnNew");

  let state = C.start();

  function renderDots() {
    deckDots.innerHTML = "";
    for (let i = 0; i < C.CASES.length; i++) {
      const dot = document.createElement("span");
      dot.className = "deck-dot";
      const h = state.history[i];
      if (h) {
        dot.classList.add(h.right ? "right" : "wrong");
        dot.setAttribute("title", "Dispatch " + (i + 1) + ": " + (h.right ? "correct" : "mistake"));
      } else if (i === state.index && state.status === "playing") {
        dot.classList.add("current");
        dot.setAttribute("title", "Dispatch " + (i + 1) + ": current");
      } else {
        dot.setAttribute("title", "Dispatch " + (i + 1) + ": pending");
      }
      deckDots.appendChild(dot);
    }
  }

  function renderChain(c) {
    chainSteps.innerHTML = "";
    const startNode = document.createElement("span");
    startNode.className = "chain-node";
    startNode.textContent = String(c.packet);
    chainSteps.appendChild(startNode);

    for (let i = 0; i < state.steps.length; i++) {
      const s = state.steps[i];
      const op = document.createElement("span");
      op.className = "chain-op";
      op.textContent = " -> [" + s.short + "] -> ";
      chainSteps.appendChild(op);

      const node = document.createElement("span");
      node.className = "chain-node";
      node.textContent = String(s.to);
      chainSteps.appendChild(node);
    }

    if (state.steps.length === 0) {
      matchLine.className = "match-line neutral";
      matchLine.textContent = "No keys applied yet. Apply a key to inspect this packet.";
    } else if (state.current === c.claimed) {
      if (c.multiParts) {
        matchLine.className = "match-line diff";
        matchLine.textContent = "Raw RSA check matches M = " + c.claimed + "—check the audit memo!";
      } else {
        matchLine.className = "match-line ok";
        matchLine.textContent = "Matches claimed message M = " + c.claimed + ".";
      }
    } else {
      matchLine.className = "match-line diff";
      matchLine.textContent = "Current value " + state.current + " does not match claimed M = " + c.claimed + ".";
    }
  }

  function renderStatus() {
    statusEl.className = "";
    if (state.status === "won") {
      statusEl.className = "win";
      const note = state.lastFeedback ? state.lastFeedback.message + " " : "";
      statusEl.textContent = note + "Shift complete! You judged " + state.correct + " of " + C.CASES.length + " dispatches accurately.";
    } else if (state.status === "lost") {
      statusEl.className = "lose";
      const note = state.lastFeedback ? state.lastFeedback.message + " " : "";
      statusEl.textContent = note + "Too many bad stamps (" + state.mistakes + " mistakes). Press New shift to try again.";
    } else if (state.lastFeedback) {
      statusEl.textContent = state.lastFeedback.message;
    } else {
      statusEl.textContent = "Inspect Dispatch 1 and decide whether Alice really signed it.";
    }
  }

  function render() {
    const c = C.CASES[state.index];
    progressText.textContent = "Dispatch " + (state.index + 1) + " of " + C.CASES.length;
    mistakeText.textContent = "Mistakes: " + state.mistakes + " / " + C.MAX_MISTAKES;
    renderDots();

    caseTitle.textContent = c.title;
    caseMode.textContent = c.modeLabel;
    caseMessage.textContent = c.messageText;
    caseClaimed.textContent = String(c.claimed);
    casePacket.textContent = String(c.packet);

    if (c.auditMemo) {
      auditMemo.hidden = false;
      auditMemo.textContent = c.auditMemo;
    } else {
      auditMemo.hidden = true;
      auditMemo.textContent = "";
    }

    renderChain(c);
    renderStatus();

    const active = state.status === "playing";
    btnBobD.disabled = !active;
    btnAliceE.disabled = !active;
    btnResetPacket.disabled = !active || state.steps.length === 0;
    btnAccept.disabled = !active;
    btnReject.disabled = !active;

    if (window.Track && typeof window.Track.state === "function") {
      window.Track.state({
        index: state.index,
        caseId: c.id,
        current: state.current,
        steps: state.steps.map(function (s) { return s.keyId; }),
        mistakes: state.mistakes,
        correct: state.correct,
        status: state.status
      });
    }
  }

  btnBobD.addEventListener("click", function () {
    state = C.applyKey(state, "bob_d");
    render();
  });

  btnAliceE.addEventListener("click", function () {
    state = C.applyKey(state, "alice_e");
    render();
  });

  btnResetPacket.addEventListener("click", function () {
    state = C.resetPacket(state);
    render();
  });

  btnAccept.addEventListener("click", function () {
    state = C.judge(state, "accept");
    render();
  });

  btnReject.addEventListener("click", function () {
    state = C.judge(state, "reject");
    render();
  });

  btnNew.addEventListener("click", function () {
    state = C.start();
    if (window.Track && typeof window.Track.start === "function") {
      window.Track.start();
    }
    render();
  });

  render();
})();

"use strict";

/*
 * UI controller for "It's All Greek to Me" (Gardner's 1977 RSA cipher).
 * All arithmetic, encoding, and state transitions live in all-greek-rsa-core.js.
 * This script binds the 3 missions (Send Gardner's Cipher, Decrypt a Dispatch,
 * Play Eve), renders interactive block cards, updates #status with .win/.lose,
 * and reports the live position via Track.state().
 */

(function () {
  const Core = AllGreekRsaCore;

  const keyBarEl = document.getElementById("keyBar");
  const blocksEl = document.getElementById("blocks");
  const formulaEl = document.getElementById("formula");
  const statusEl = document.getElementById("status");

  const missionSelect = document.getElementById("missionSelect");
  const puzzleWrap = document.getElementById("puzzleWrap");
  const puzzleSelect = document.getElementById("puzzleSelect");
  const resetBtn = document.getElementById("resetBtn");

  // Mission 1 controls
  const encryptPanel = document.getElementById("encryptPanel");
  const messageInput = document.getElementById("messageInput");
  const gardnerBtn = document.getElementById("gardnerBtn");
  const lockAllBtn = document.getElementById("lockAllBtn");
  const verifyBtn = document.getElementById("verifyBtn");

  // Mission 2 controls
  const decryptPanel = document.getElementById("decryptPanel");
  const unlockAllBtn = document.getElementById("unlockAllBtn");
  const decryptTries = document.getElementById("decryptTries");
  const decryptForm = document.getElementById("decryptForm");
  const decryptInput = document.getElementById("decryptInput");
  const decryptSubmitBtn = document.getElementById("decryptSubmitBtn");

  // Mission 3 controls
  const crackPanel = document.getElementById("crackPanel");
  const factorForm = document.getElementById("factorForm");
  const factorP = document.getElementById("factorP");
  const factorQ = document.getElementById("factorQ");
  const factorBtn = document.getElementById("factorBtn");
  const crackTries = document.getElementById("crackTries");
  const crackUnlockRow = document.getElementById("crackUnlockRow");
  const crackUnlockAllBtn = document.getElementById("crackUnlockAllBtn");
  const crackAnswerForm = document.getElementById("crackAnswerForm");
  const crackAnswerInput = document.getElementById("crackAnswerInput");
  const crackSubmitBtn = document.getElementById("crackSubmitBtn");

  let state = Core.start({ mission: "encrypt" });
  let feedbackText = "";
  let feedbackKind = "";

  function visibleChars(str) {
    return str.replace(/ /g, "␣");
  }

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function populatePuzzleSelect() {
    puzzleSelect.textContent = "";
    const list =
      state.mission === "decrypt"
        ? Core.DECRYPT_PUZZLES
        : state.mission === "crack"
          ? Core.CRACK_PUZZLES
          : [];
    puzzleWrap.hidden = list.length === 0;
    list.forEach((item, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = item.label;
      puzzleSelect.appendChild(opt);
    });
    if (list.length) puzzleSelect.value = String(state.puzzleIndex);
  }

  function renderKeyBar() {
    keyBarEl.textContent = "";
    const addPill = (text, cls) => {
      const span = document.createElement("span");
      span.className = cls ? `key-pill ${cls}` : "key-pill";
      span.textContent = text;
      keyBarEl.appendChild(span);
    };
    addPill(`Public key: (n = ${state.n}, e = ${state.e})`);
    if (state.mission === "crack") {
      if (state.cracked) {
        addPill(`Factored: ${state.foundP} × ${state.foundQ}`, "secret");
        addPill(`φ(n) = ${state.foundPhi}`, "secret");
        addPill(`Private key: d = ${state.foundD}`, "secret");
      } else {
        addPill("Private key: d = ? (hidden)", "hidden-key");
      }
    } else {
      addPill(`Private key: d = ${Core.GARDNER.d}`, "secret");
    }
    const blockDesc =
      state.blockLetters === 2
        ? `2 letters = 4 digits < ${state.n}`
        : `1 letter = 2 digits < ${state.n}`;
    addPill(blockDesc);
  }

  function renderFormula() {
    if (state.lastBlock === null || state.lastBlock >= state.plainBlocks.length) {
      formulaEl.textContent =
        state.mission === "encrypt"
          ? "Tap a block to compute C = M^17 mod 2773."
          : state.mission === "decrypt"
            ? "Tap a ciphertext block to compute M = C^157 mod 2773."
            : state.cracked
              ? `Tap a ciphertext block to compute M = C^${state.foundD} mod ${state.n}.`
              : `Factor n = ${state.n} into p × q to recover d.`;
      return;
    }
    const i = state.lastBlock;
    const digits = state.blockLetters * 2;
    const mStr = Core.formatBlock(state.plainBlocks[i], digits);
    const cStr = Core.formatBlock(state.cipherBlocks[i], digits);
    const letters = visibleChars(Core.blockChars(state.plainBlocks[i], state.blockLetters));

    if (state.mission === "encrypt") {
      if (state.verified) {
        formulaEl.textContent = `Block ${i + 1} ("${letters}"): ${mStr}^${state.e} mod ${state.n} = ${cStr} → ${cStr}^${Core.GARDNER.d} mod ${state.n} = ${mStr}`;
      } else {
        formulaEl.textContent = `Block ${i + 1} ("${letters}"): ${mStr}^${state.e} mod ${state.n} = ${cStr}`;
      }
    } else {
      const d = state.mission === "crack" ? state.foundD : Core.GARDNER.d;
      formulaEl.textContent = `Block ${i + 1}: ${cStr}^${d} mod ${state.n} = ${mStr} ("${letters}")`;
    }
  }

  function renderBlocks() {
    blocksEl.textContent = "";
    const digits = state.blockLetters * 2;
    const qMarks = "?".repeat(digits);
    const lMarks = "?".repeat(state.blockLetters);

    state.cipherBlocks.forEach((cVal, idx) => {
      const mVal = state.plainBlocks[idx];
      const mStr = Core.formatBlock(mVal, digits);
      const cStr = Core.formatBlock(cVal, digits);
      const letters = visibleChars(Core.blockChars(mVal, state.blockLetters));

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "block-card";
      btn.dataset.index = String(idx);

      const idxEl = document.createElement("span");
      idxEl.className = "block-idx";
      idxEl.textContent = `#${idx + 1}`;

      const lettersEl = document.createElement("span");
      lettersEl.className = "block-letters";

      const numEl = document.createElement("span");
      numEl.className = "block-num";

      const arrowEl = document.createElement("span");
      arrowEl.className = "block-arrow";

      const cipherEl = document.createElement("span");
      cipherEl.className = "block-cipher";

      if (state.mission === "encrypt") {
        const isLocked = state.locked[idx];
        lettersEl.textContent = letters;
        numEl.textContent = mStr;
        arrowEl.textContent = isLocked ? "↓ locked" : "↓ tap to lock";
        cipherEl.textContent = isLocked ? cStr : "—";
        if (state.verified) btn.classList.add("is-verified");
        else if (isLocked) btn.classList.add("is-locked");
        btn.disabled = state.outcome === "win";
        btn.setAttribute(
          "aria-label",
          `Block ${idx + 1}, letters ${letters}, plaintext ${mStr}, ${
            isLocked ? `locked as ${cStr}` : "not yet locked"
          }`,
        );
        btn.addEventListener("click", () => {
          state = Core.lockBlock(state, idx);
          feedbackText = "";
          feedbackKind = "";
          render();
        });
      } else {
        const isUnlocked = state.unlocked[idx];
        const canUnlock =
          !state.outcome && (state.mission === "decrypt" || state.cracked);
        cipherEl.textContent = cStr;
        arrowEl.textContent = isUnlocked
          ? "↓ unlocked"
          : canUnlock
            ? "↓ tap to unlock"
            : "🔒 factor n first";
        numEl.textContent = isUnlocked ? mStr : qMarks;
        lettersEl.textContent = isUnlocked ? letters : lMarks;
        if (isUnlocked) btn.classList.add("is-unlocked");
        else btn.classList.add("is-locked");
        btn.disabled = !canUnlock;
        btn.setAttribute(
          "aria-label",
          `Block ${idx + 1}, ciphertext ${cStr}, ${
            isUnlocked ? `unlocked to ${mStr}, letters ${letters}` : "locked"
          }`,
        );
        btn.addEventListener("click", () => {
          state = Core.unlockBlock(state, idx);
          feedbackText = "";
          feedbackKind = "";
          render();
        });
      }

      if (state.lastBlock === idx) btn.classList.add("is-active");

      if (state.mission === "encrypt") {
        btn.append(idxEl, lettersEl, numEl, arrowEl, cipherEl);
      } else {
        btn.append(idxEl, cipherEl, arrowEl, numEl, lettersEl);
      }
      blocksEl.appendChild(btn);
    });
  }

  function renderPanels() {
    encryptPanel.hidden = state.mission !== "encrypt";
    decryptPanel.hidden = state.mission !== "decrypt";
    crackPanel.hidden = state.mission !== "crack";

    if (state.mission === "encrypt") {
      const allLocked = state.locked.length > 0 && state.locked.every(Boolean);
      lockAllBtn.disabled = allLocked || state.outcome === "win";
      verifyBtn.disabled = !allLocked || state.outcome === "win";
    } else if (state.mission === "decrypt") {
      const allUnlocked = state.unlocked.length > 0 && state.unlocked.every(Boolean);
      unlockAllBtn.disabled = allUnlocked || Boolean(state.outcome);
      decryptSubmitBtn.disabled = Boolean(state.outcome);
      decryptInput.disabled = Boolean(state.outcome);
      decryptTries.textContent = `${state.triesLeft} ${state.triesLeft === 1 ? "try" : "tries"} left`;
    } else if (state.mission === "crack") {
      factorP.disabled = state.cracked || Boolean(state.outcome);
      factorQ.disabled = state.cracked || Boolean(state.outcome);
      factorBtn.disabled = state.cracked || Boolean(state.outcome);
      crackTries.textContent = `${state.triesLeft} ${state.triesLeft === 1 ? "try" : "tries"} left`;
      crackUnlockRow.hidden = !state.cracked;
      crackAnswerForm.hidden = !state.cracked;
      if (state.cracked) {
        const allUnlocked = state.unlocked.length > 0 && state.unlocked.every(Boolean);
        crackUnlockAllBtn.disabled = allUnlocked || Boolean(state.outcome);
        crackAnswerInput.disabled = Boolean(state.outcome);
        crackSubmitBtn.disabled = Boolean(state.outcome);
      }
    }
  }

  function renderStatus() {
    if (state.outcome === "win") {
      if (state.mission === "encrypt") {
        setStatus(
          `Transmitted! All ${state.plainBlocks.length} blocks locked with e = ${state.e} and verified back to "${state.message}" with d = ${Core.GARDNER.d}.`,
          "win",
        );
      } else if (state.mission === "decrypt") {
        setStatus(`Dispatch decoded: "${state.message}"!`, "win");
      } else {
        setStatus(
          `Key cracked! ${state.n} = ${state.foundP} × ${state.foundQ}, d = ${state.foundD}, message: "${state.message}".`,
          "win",
        );
      }
      return;
    }

    if (state.outcome === "lose") {
      if (state.mission === "crack" && !state.cracked) {
        const cfg = Core.getMissionConfig("crack", state.puzzleIndex);
        setStatus(
          `Out of tries! ${cfg.n} factors as ${cfg.p} × ${cfg.q} (d = ${cfg.d}) and the message was "${cfg.message}".`,
          "lose",
        );
      } else {
        setStatus(
          `Out of tries! The hidden message was "${state.message}".`,
          "lose",
        );
      }
      return;
    }

    if (feedbackText) {
      setStatus(feedbackText, feedbackKind);
      return;
    }

    if (state.mission === "encrypt") {
      const count = state.locked.filter(Boolean).length;
      if (count === 0) {
        setStatus(`Lock all ${state.plainBlocks.length} blocks with e = ${state.e}, then verify with d = ${Core.GARDNER.d}.`);
      } else if (count < state.plainBlocks.length) {
        setStatus(`Locked ${count} of ${state.plainBlocks.length} blocks.`);
      } else {
        setStatus("All blocks locked! Press Verify with d = 157 & send to complete the transmission.");
      }
    } else if (state.mission === "decrypt") {
      const count = state.unlocked.filter(Boolean).length;
      setStatus(
        count === state.unlocked.length
          ? "All blocks unlocked! Enter the decoded message above."
          : `Unlocked ${count} of ${state.unlocked.length} blocks using d = ${Core.GARDNER.d}.`,
      );
    } else {
      if (!state.cracked) {
        setStatus(`Intercepted ciphertext for n = ${state.n}, e = ${state.e}. Factor n = p × q to find the private key d.`);
      } else {
        const count = state.unlocked.filter(Boolean).length;
        setStatus(
          count === state.unlocked.length
            ? `Private key d = ${state.foundD} unlocked every block! Submit the intercepted message.`
            : `Found d = ${state.foundD}! Unlocked ${count} of ${state.unlocked.length} blocks.`,
        );
      }
    }
  }

  function render() {
    renderKeyBar();
    renderPanels();
    renderBlocks();
    renderFormula();
    renderStatus();
    if (window.Track) {
      window.Track.state({
        mission: state.mission,
        puzzleIndex: state.puzzleIndex,
        n: state.n,
        e: state.e,
        message: state.message,
        lockedCount: state.locked.filter(Boolean).length,
        unlockedCount: state.unlocked.filter(Boolean).length,
        cracked: state.cracked,
        triesLeft: state.triesLeft,
        outcome: state.outcome,
      });
    }
  }

  function startMission(mission, puzzleIndex) {
    state = Core.start({
      mission,
      puzzleIndex: puzzleIndex || 0,
      message: mission === "encrypt" ? messageInput.value : undefined,
    });
    feedbackText = "";
    feedbackKind = "";
    decryptInput.value = "";
    factorP.value = "";
    factorQ.value = "";
    crackAnswerInput.value = "";
    missionSelect.value = state.mission;
    populatePuzzleSelect();
    if (state.mission === "encrypt") messageInput.value = state.message;
    render();
  }

  // Event listeners
  missionSelect.addEventListener("change", () => {
    startMission(missionSelect.value, 0);
  });

  puzzleSelect.addEventListener("change", () => {
    startMission(state.mission, Number(puzzleSelect.value));
  });

  resetBtn.addEventListener("click", () => {
    startMission(state.mission, state.puzzleIndex);
  });

  messageInput.addEventListener("input", () => {
    const clean = Core.sanitizeText(messageInput.value);
    if (messageInput.value !== clean) messageInput.value = clean;
    if (!clean.length) return;
    state = Core.start({ mission: "encrypt", message: clean });
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  gardnerBtn.addEventListener("click", () => {
    messageInput.value = Core.GARDNER.message;
    state = Core.start({ mission: "encrypt", message: Core.GARDNER.message });
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  lockAllBtn.addEventListener("click", () => {
    state = Core.lockAll(state);
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  verifyBtn.addEventListener("click", () => {
    state = Core.verifyEncrypt(state);
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  unlockAllBtn.addEventListener("click", () => {
    state = Core.unlockAll(state);
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  decryptForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const res = Core.submitAnswer(state, decryptInput.value);
    state = res.state;
    if (!res.ok && !state.outcome) {
      feedbackText = `Not quite — ${state.triesLeft} ${state.triesLeft === 1 ? "try" : "tries"} left. Check the unlocked letters.`;
      feedbackKind = "";
    } else {
      feedbackText = "";
      feedbackKind = "";
    }
    render();
  });

  factorForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const res = Core.submitFactors(state, factorP.value, factorQ.value);
    state = res.state;
    if (res.ok) {
      feedbackText = `Cracked! ${state.n} = ${state.foundP} × ${state.foundQ}, φ(n) = ${state.foundPhi}, d = ${state.foundD}. Now unlock the blocks!`;
      feedbackKind = "";
    } else if (!state.outcome) {
      feedbackText = `${res.reason} (${state.triesLeft} ${state.triesLeft === 1 ? "try" : "tries"} left.)`;
      feedbackKind = "";
    } else {
      feedbackText = "";
      feedbackKind = "";
    }
    render();
  });

  crackUnlockAllBtn.addEventListener("click", () => {
    state = Core.unlockAll(state);
    feedbackText = "";
    feedbackKind = "";
    render();
  });

  crackAnswerForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const res = Core.submitAnswer(state, crackAnswerInput.value);
    state = res.state;
    if (!res.ok && !state.outcome) {
      feedbackText = `Not quite — ${state.triesLeft} ${state.triesLeft === 1 ? "try" : "tries"} left.`;
      feedbackKind = "";
    } else {
      feedbackText = "";
      feedbackKind = "";
    }
    render();
  });

  populatePuzzleSelect();
  render();
})();

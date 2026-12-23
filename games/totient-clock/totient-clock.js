/*
 * The Hidden Clock — UI controller.
 *
 * Renders the modular clock SVG (live coprime spokes vs dead spokes),
 * curved power-mapping arcs in Lock mode, and directed power-orbit chords
 * in Orbit mode. Persists position through Track.state().
 */
"use strict";

(() => {
  const C = TotientClockCore;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const clockEl = document.getElementById("clock");
  const modeLockBtn = document.getElementById("modeLock");
  const modeOrbitBtn = document.getElementById("modeOrbit");
  const lockPanel = document.getElementById("lockPanel");
  const orbitPanel = document.getElementById("orbitPanel");
  const phiInput = document.getElementById("phiInput");
  const phiCheckBtn = document.getElementById("phiCheckBtn");
  const phiFeedback = document.getElementById("phiFeedback");
  const strikesEl = document.getElementById("strikes");
  const expButtonsEl = document.getElementById("expButtons");
  const spokeButtonsEl = document.getElementById("spokeButtons");
  const orbitReadoutEl = document.getElementById("orbitReadout");
  const presetSelect = document.getElementById("presetSelect");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");

  let state = C.start({ presetIndex: 0, mode: "lock" });
  let lastResult = null;

  function el(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    }
    return node;
  }

  function spokeCoord(k, n, r) {
    const angle = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return {
      x: 160 + r * Math.cos(angle),
      y: 160 + r * Math.sin(angle)
    };
  }

  function curvedArcPath(p1, p2, pull) {
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const cx = mx + (160 - mx) * pull;
    const cy = my + (160 - my) * pull;
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  function renderClock() {
    clockEl.textContent = "";
    const n = state.n;
    const liveSet = new Set(C.units(n));
    const spokeR = 114;
    const labelR = n <= 21 ? 136 : n <= 35 ? 138 : 140;
    const dotR = n <= 21 ? 6.5 : n <= 35 ? 5 : 3.8;
    const fontSize = n <= 21 ? 11.5 : n <= 35 ? 9.5 : 7.8;

    const defs = el("defs");
    const marker = el("marker", {
      id: "orbitArrow",
      viewBox: "0 0 10 10",
      refX: "8.5",
      refY: "5",
      markerWidth: "5.5",
      markerHeight: "5.5",
      orient: "auto-start-reverse"
    });
    marker.appendChild(el("path", { d: "M 0 1.5 L 10 5 L 0 8.5 z", class: "orbit-arrow" }));
    defs.appendChild(marker);
    clockEl.appendChild(defs);

    clockEl.appendChild(el("circle", { cx: 160, cy: 160, r: spokeR, class: "clock-rim" }));

    const arcLayer = el("g");
    const spokeLayer = el("g");
    clockEl.appendChild(arcLayer);
    clockEl.appendChild(spokeLayer);

    const collisionTargets = new Set();
    const collisionSources = new Set();
    let orbitSeq = [];
    let orbitSet = new Set();

    if (state.mode === "lock" && state.lastE !== null) {
      const mapping = C.mapPowers(n, state.lastE);
      for (const col of mapping.collisions) {
        collisionTargets.add(col.target);
        for (const s of col.sources) collisionSources.add(s);
      }
      for (const pair of mapping.pairs) {
        const p1 = spokeCoord(pair.from, n, spokeR);
        const p2 = spokeCoord(pair.to, n, spokeR);
        if (pair.from === pair.to) {
          const haloClass = mapping.bijection ? "fixed-halo-good" : (collisionTargets.has(pair.to) ? "fixed-halo-bad" : "arc-muted");
          arcLayer.appendChild(el("circle", { cx: p1.x.toFixed(1), cy: p1.y.toFixed(1), r: (dotR + 4).toFixed(1), class: haloClass }));
        } else {
          let cls = "arc-good";
          if (!mapping.bijection) {
            cls = collisionTargets.has(pair.to) ? "arc-bad" : "arc-muted";
          }
          arcLayer.appendChild(el("path", { d: curvedArcPath(p1, p2, 0.48), class: cls }));
        }
      }
    } else if (state.mode === "orbit") {
      orbitSeq = C.orbit(state.selectedSpoke, n);
      orbitSet = new Set(orbitSeq);
      for (let i = 0; i < orbitSeq.length; i++) {
        const from = orbitSeq[i];
        const to = orbitSeq[(i + 1) % orbitSeq.length];
        if (from === to) continue;
        const p1 = spokeCoord(from, n, spokeR);
        const p2 = spokeCoord(to, n, spokeR);
        const path = el("path", {
          d: curvedArcPath(p1, p2, 0.34),
          class: "arc-orbit",
          "marker-end": "url(#orbitArrow)"
        });
        arcLayer.appendChild(path);
      }
    }

    for (let k = 0; k < n; k++) {
      const p = spokeCoord(k, n, spokeR);
      const lp = spokeCoord(k, n, labelR);
      const isLive = liveSet.has(k);

      if (!isLive) {
        const inner = spokeCoord(k, n, 46);
        spokeLayer.appendChild(el("line", {
          x1: inner.x.toFixed(1), y1: inner.y.toFixed(1),
          x2: p.x.toFixed(1), y2: p.y.toFixed(1),
          class: "spoke-dead-line"
        }));
        spokeLayer.appendChild(el("circle", {
          cx: p.x.toFixed(1), cy: p.y.toFixed(1),
          r: Math.max(2.6, dotR - 1.5).toFixed(1),
          class: "spoke-dead"
        }));
        const txt = el("text", {
          x: lp.x.toFixed(1), y: lp.y.toFixed(1),
          class: "label-dead",
          style: `font-size:${fontSize}px`
        });
        txt.textContent = String(k);
        spokeLayer.appendChild(txt);
      } else {
        const g = el("g", state.mode === "orbit" ? {
          class: "spoke-hit",
          role: "button",
          tabindex: "0",
          "aria-label": `Trace power orbit of ${k}`
        } : {});

        let dotClass = "spoke-live";
        if (state.mode === "lock" && state.lastE !== null) {
          if (state.outcome === "win") {
            dotClass += " good";
          } else if (collisionTargets.has(k) || collisionSources.has(k)) {
            dotClass += " collision";
          }
        } else if (state.mode === "orbit" && orbitSet.has(k)) {
          dotClass += k === 1 ? " orbit-one" : " orbit-node";
        }

        g.appendChild(el("circle", {
          cx: p.x.toFixed(1), cy: p.y.toFixed(1),
          r: dotR.toFixed(1),
          class: dotClass
        }));

        if (state.mode === "orbit") {
          const onPick = () => handleSelectSpoke(k);
          g.addEventListener("click", onPick);
          g.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              onPick();
            }
          });
        }

        spokeLayer.appendChild(g);

        const txt = el("text", {
          x: lp.x.toFixed(1), y: lp.y.toFixed(1),
          class: "label-live",
          style: `font-size:${fontSize}px`
        });
        txt.textContent = String(k);
        spokeLayer.appendChild(txt);
      }
    }

    clockEl.appendChild(el("circle", { cx: 160, cy: 160, r: 42, class: "center-ring" }));
    const t1 = el("text", { x: 160, y: 155, class: "center-title" });
    t1.textContent = `mod ${n}`;
    clockEl.appendChild(t1);

    const t2 = el("text", { x: 160, y: 171, class: "center-sub" });
    const showPhi = state.mode === "orbit" || state.phiSolved || state.outcome !== null;
    t2.textContent = showPhi ? `${state.p}×${state.q} · φ=${state.phi}` : `${state.p}×${state.q} · φ=?`;
    clockEl.appendChild(t2);
  }

  function renderControls() {
    const isLock = state.mode === "lock";
    modeLockBtn.setAttribute("aria-pressed", String(isLock));
    modeOrbitBtn.setAttribute("aria-pressed", String(!isLock));
    lockPanel.hidden = !isLock;
    orbitPanel.hidden = isLock;
    presetSelect.value = String(state.presetIndex);

    strikesEl.textContent = `Strikes: ${state.strikes} / ${state.maxStrikes}`;
    strikesEl.className = state.strikes >= 2 ? "strikes danger" : "strikes";

    if (state.phiSolved) {
      phiFeedback.textContent = `Correct! φ(${state.n}) = (${state.p}−1)(${state.q}−1) = ${state.phi}`;
      phiFeedback.className = "phi-feedback good";
      phiInput.value = String(state.phi);
    } else if (state.phiGuess !== null) {
      phiFeedback.textContent = `Not ${state.phiGuess} — count the live spokes on the rim.`;
      phiFeedback.className = "phi-feedback bad";
    } else {
      phiFeedback.textContent = "";
      phiFeedback.className = "phi-feedback";
    }

    expButtonsEl.textContent = "";
    const candidates = C.candidateExponents(state.phi);
    for (const e of candidates) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(e);
      btn.setAttribute("aria-label", `Test exponent ${e}`);
      const wasTried = state.tried.includes(e);
      if (wasTried) {
        btn.className = C.gcd(e, state.phi) === 1 ? "tried-good" : "tried-bad";
      }
      if (state.lastE === e) btn.setAttribute("aria-pressed", "true");
      if (state.outcome !== null) btn.disabled = true;
      btn.addEventListener("click", () => handleTryExponent(e));
      expButtonsEl.appendChild(btn);
    }

    spokeButtonsEl.textContent = "";
    const live = C.units(state.n);
    for (const a of live) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(a);
      btn.setAttribute("aria-pressed", String(state.selectedSpoke === a));
      btn.setAttribute("aria-label", `Trace powers of ${a}`);
      btn.addEventListener("click", () => handleSelectSpoke(a));
      spokeButtonsEl.appendChild(btn);
    }

    if (!isLock) {
      const seq = C.orbit(state.selectedSpoke, state.n);
      const chain = seq.map((val, idx) => `${state.selectedSpoke}^${idx + 1}=${val}`).join(" → ");
      const ratio = state.phi / seq.length;
      orbitReadoutEl.textContent = `${chain} (mod ${state.n}) — orbit length ${seq.length}, and ${seq.length} × ${ratio} = ${state.phi} = φ(${state.n}).`;
    }
  }

  function renderStatus() {
    statusEl.className = "";
    if (state.mode === "orbit") {
      const seq = C.orbit(state.selectedSpoke, state.n);
      statusEl.textContent = `Spoke ${state.selectedSpoke} returns to 1 in ${seq.length} step${seq.length === 1 ? "" : "s"}, dividing φ(${state.n}) = ${state.phi}.`;
      return;
    }

    if (state.outcome === "win") {
      statusEl.className = "win";
      statusEl.textContent = `Safe lock found! e = ${state.lastE} maps all ${state.phi} live spokes with zero collisions (gcd(${state.lastE}, ${state.phi}) = 1).`;
    } else if (state.outcome === "lose") {
      statusEl.className = "lose";
      const col = lastResult && lastResult.mapping && lastResult.mapping.collisions[0];
      const detail = col ? ` e = ${state.lastE} collides ${col.sources.slice(0, 2).join(" and ")} → ${col.target}.` : "";
      statusEl.textContent = `Lock broken — 3 strikes!${detail} Every unsafe e shares a factor with φ(${state.n}) = ${state.phi}.`;
    } else if (lastResult && !lastResult.safe && lastResult.mapping) {
      const col = lastResult.mapping.collisions[0];
      const g = C.gcd(state.lastE, state.phi);
      const pairText = col ? `${col.sources.slice(0, 2).join(" and ")} both land on ${col.target}` : "multiple spokes collide";
      statusEl.textContent = `Collision! e = ${state.lastE} fails: ${pairText} (mod ${state.n}) because gcd(${state.lastE}, ${state.phi}) = ${g}. Strikes: ${state.strikes}/${state.maxStrikes}.`;
    } else {
      statusEl.textContent = `Clock mod ${state.n} (${state.p} × ${state.q}): pick a lock exponent e > 1 that scrambles every live spoke with zero collisions.`;
    }
  }

  function render() {
    renderClock();
    renderControls();
    renderStatus();
    if (window.Track) {
      window.Track.state({
        n: state.n,
        p: state.p,
        q: state.q,
        phi: state.phi,
        mode: state.mode,
        phiSolved: state.phiSolved,
        strikes: state.strikes,
        tried: state.tried.slice(),
        lastE: state.lastE,
        selectedSpoke: state.selectedSpoke,
        outcome: state.outcome
      });
    }
  }

  function handleTryExponent(e) {
    const res = C.tryExponent(state, e);
    if (!res.valid) return;
    state = res.state;
    lastResult = res;
    render();
  }

  function handleSelectSpoke(a) {
    const res = C.selectSpoke(state, a);
    if (!res.valid) return;
    state = res.state;
    render();
  }

  function resetRound(presetIndex, mode) {
    state = C.start({
      presetIndex: presetIndex !== undefined ? presetIndex : state.presetIndex,
      mode: mode || state.mode
    });
    lastResult = null;
    phiInput.value = "";
    render();
  }

  modeLockBtn.addEventListener("click", () => {
    if (state.mode === "lock") return;
    state = Object.assign({}, state, { mode: "lock" });
    render();
  });

  modeOrbitBtn.addEventListener("click", () => {
    if (state.mode === "orbit") return;
    state = Object.assign({}, state, { mode: "orbit" });
    render();
  });

  phiCheckBtn.addEventListener("click", () => {
    if (phiInput.value.trim() === "") return;
    const res = C.checkPhi(state, phiInput.value.trim());
    state = res.state;
    render();
  });

  phiInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      phiCheckBtn.click();
    }
  });

  presetSelect.addEventListener("change", () => {
    resetRound(Number(presetSelect.value), state.mode);
  });

  resetBtn.addEventListener("click", () => {
    resetRound(state.presetIndex, state.mode);
  });

  window.addEventListener("themechange", render);

  render();
})();

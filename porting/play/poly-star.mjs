// Poly Star: explore by hand, run the twist, press every control and sweep n
// and d both ways. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poly-star
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Vertex ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for vertex ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const status = async () => text("#status");
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const done = async () => (await page.getAttribute("#status", "class") || "").includes("done");

  await idle("#board .geom-handle");
  const opening = await status();
  log("opening:", opening);
  assert(opening.includes("{5/2}") && opening.includes("Press Go"), "the opening status did not explain the star");
  assert(!(await done()), "an untouched picture was marked done");
  await shot("opening");

  // Drag manually: two drags, then a keyboard-only pair of moves.
  await page.locator("#manualInput").check();
  const on = await status();
  log("manual on:", on);
  assert(on.includes("Drag manually on") && on.includes("arrow keys"), "manual mode was not described");
  assert(await page.locator("#goBtn").isDisabled(), "Go must be switched off in manual mode");

  await drag(2, { x: 380, y: 120 });
  await drag(4, { x: 110, y: 310 });
  const dragged = await status();
  log("after two drags:", dragged);
  assert(dragged.includes("Vertex 4 turned by") && dragged.includes("parity"),
    "the drags did not describe the two parity classes");
  assert(await done(), "exploration was not recorded as done");
  await shot("manual twist");

  await handle(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  assert(focused.startsWith("Vertex 1."), "keyboard focus left the vertex");
  const keys = await status();
  log("after keyboard moves:", keys);
  assert(keys.includes("Vertex 1 turned by"), "the arrow keys did not turn the vertex");

  // Manual off, then the whole automatic twist.
  await page.locator("#manualInput").uncheck();
  const off = await status();
  log("manual off:", off);
  assert(off.includes("Drag manually off") && !(await page.locator("#goBtn").isDisabled()),
    "Go did not come back after manual mode was switched off");

  await page.locator("#goBtn").click();
  const go = await status();
  log("Go:", go);
  assert(go.includes("Go: 40 short steps"), "Go did not announce the 8n steps");
  assert(await page.locator("#stopBtn").isEnabled(), "Stop did not become available");
  await idle(() => document.getElementById("stopBtn").disabled);
  const finished = await status();
  log("after the twist:", finished);
  assert(finished.includes("Animation finished after 40 steps"), "the twist did not reach its end");
  await shot("twist finished");

  // Sweep both options in both directions; d must be capped at n - 1.
  await page.locator("#nInput").fill("14");
  log("n = 14:", await status());
  assert((await status()).includes("n = 14, d = 2"), "n did not reset the picture");
  assert((await page.locator("#dInput").getAttribute("max")) === "13", "d's maximum did not follow n");
  assert(await page.locator("#board [aria-label^=\"Vertex 14.\"]").isVisible(), "the 14th handle is missing");

  await page.locator("#nInput").fill("3");
  log("n = 3:", await status());
  assert((await page.locator("#dInput").inputValue()) === "2", "d was not capped at n - 1");
  await page.locator("#nInput").fill("34");
  await page.locator("#dInput").fill("33");
  log("largest options:", await status());
  assert((await page.locator("#dInput").inputValue()) === "33", "the largest d was refused");
  assert(await page.locator("#board [aria-label^=\"Vertex 34.\"]").isVisible(), "the 34th handle is missing");
  await idle("#board [aria-label^=\"Vertex 34.\"]");
  await shot("largest options");
  if (!first) return; // the dark run has taken its screenshot at the largest options

  await page.locator("#dInput").fill("1");
  log("d = 1:", await status());
  assert((await status()).includes("d = 1"), "d = 1 was refused");
  await page.locator("#dInput").fill("99");
  log("d beyond n - 1:", await status());
  assert((await page.locator("#dInput").inputValue()) === "33", "d above n - 1 was not capped");
  await page.locator("#nInput").fill("5");
  await page.locator("#dInput").fill("2");
  assert((await status()).includes("n = 5, d = 2"), "the settings did not return to the start");

  // Stop is a real control: start a long twist and interrupt it.
  await page.locator("#goBtn").click();
  await page.waitForTimeout(300);
  await page.locator("#stopBtn").click();
  const stopped = await status();
  log("after Stop:", stopped);
  assert(stopped.includes("Stopped at step") && !(await page.locator("#stopBtn").isEnabled()),
    "Stop did not hold the picture");
  await shot("stopped");

  await page.locator("#resetBtn").click();
  const reset = await status();
  log("after Reset:", reset);
  assert(reset.includes("Reset: the {5/2} start is back"), "Reset did not restore the start");
  await shot("reset");

  // One more full exploration at {14/2}, the setting the page discusses.
  await page.locator("#nInput").fill("14");
  await page.locator("#goBtn").click();
  await idle(() => document.getElementById("stopBtn").disabled);
  log("final {14/2} twist:", await status());
  await shot("fourteen-twist");
};

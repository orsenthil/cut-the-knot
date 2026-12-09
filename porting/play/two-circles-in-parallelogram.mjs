// Two Circles in a Parallelogram: drag the centres until the yellow dots
// meet, use the hint that unlocks, then reshape and reset.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-circles-in-parallelogram
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name},"]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const distNow = async () => {
    const m = /([\d.]+) apart/.exec(await text("#status"));
    return m ? parseFloat(m[1]) : null;
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await page.isDisabled("#hintBtn") === false) throw new Error("Hint should start disabled");

  // The solution for the opening parallelogram: both circles tangent at the
  // centre of the diagonal (200, 150), so O and Q sit at these centres.
  await drag("O", { x: 161.768, y: 177.756 });
  await drag("Q", { x: 238.232, y: 122.244 });
  await drag("Q", { x: 238.232, y: 122.244 }); // a second grab trims the landing error

  let status = await text("#status");
  if (!status.includes("coincide")) {
    // Arrow keys step Q by one board unit along its bisector; ternary-search
    // the integer steps for the position that brings the dots together.
    await handle("Q").focus();
    let step = 0;
    const seen = new Map();
    const evalAt = async (n) => {
      while (step < n) { await page.keyboard.press("ArrowRight"); step++; }
      while (step > n) { await page.keyboard.press("ArrowLeft"); step--; }
      const d = await distNow();
      seen.set(n, d === null ? Infinity : d);
      return seen.get(n);
    };
    let lo = -8, hi = 8;
    await evalAt(lo); await evalAt(hi);
    while (hi - lo > 2) {
      const m1 = lo + Math.floor((hi - lo) / 3);
      const m2 = hi - Math.floor((hi - lo) / 3);
      const d1 = await evalAt(m1);
      const d2 = await evalAt(m2);
      if (d1 > d2) lo = m1 + 1; else hi = m2 - 1;
      if (Math.min(...seen.values()) < 1) break;
    }
    await evalAt(lo);
    status = await text("#status");
    log("after keyboard trim:", status, "steps:", step);
  }
  log("dots met:", status);
  if (!status.includes("coincide")) throw new Error("the yellow dots did not coincide");
  if (await page.isDisabled("#hintBtn")) throw new Error("Hint stayed disabled after the dots met");
  await shot("met");
  if (!first) return; // the dark run only needs the screenshot above

  await page.click("#hintBtn");
  const hint = await text("#status");
  log("hint on:", hint);
  if (!hint.includes("dashed")) throw new Error("the hint bisectors did not appear");
  await shot("hint");
  await page.click("#hintBtn");
  log("hint off:", await text("#status"));

  await page.click("#namesBtn");
  log("names hidden:", await text("#status"));
  await page.click("#namesBtn");
  log("names shown:", await text("#status"));

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A,")) throw new Error("keyboard focus left the point");

  // Reshape the parallelogram and shrink one circle right down.
  await page.click("#resetBtn");
  await drag("A", { x: 60, y: 260 });
  log("after dragging A:", await text("#status"));
  await shot("reshaped");
  await drag("O", { x: 95, y: 225 });
  log("after shrinking O:", await text("#status"));

  // Reset restores the opening picture; the hint is disabled again.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening parallelogram")) throw new Error("reset did not restore the opening picture");
  if (!await page.isDisabled("#hintBtn")) throw new Error("Hint should be disabled after Reset");

  // Move a centre away from the solution and the dots separate again.
  await drag("Q", { x: 215, y: 145 });
  log("off the meeting:", await text("#status"));
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};

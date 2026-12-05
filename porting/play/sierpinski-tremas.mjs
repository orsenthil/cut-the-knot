// Sierpinski Tremas: explore the illustration, reveal an address (its "done"
// moment), and try every control at both extremes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sierpinski-tremas
export default async ({ page, first, log, shot, idle, text }) => {
  // Board viewBox coords -> client pixels, through the SVG's own transform.
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const clickBoard = async (bx, by) => {
    const c = await client(bx, by);
    await page.mouse.click(c.x, c.y);
    await idle();
  };

  // Centroid of the depth-5 triangle "13333" on the default 420x320 board:
  // well inside a little triangle and far from the three corner handles.
  const reveal = { x: 150.5, y: 165.6 };

  // Set the Steps box directly and fire change (Playwright fill can refuse a
  // value outside a number input's min/max).
  const setSteps = (n) => page.evaluate((v) => {
    const el = document.getElementById("stepsInput");
    el.value = String(v);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, n);

  await idle("#board .geom-handle");
  log("at the start:", await text("#status"));

  // Explore to "done": clicking a small triangle reveals its address.
  await clickBoard(reveal.x, reveal.y);
  log("after clicking a small triangle:", await text("#status"));
  await shot("explored");

  if (!first) return; // the dark run only needs the screenshot above

  // Largest options: 8 steps, with Colorful on.
  await setSteps(8);
  await page.check("#colorBox");
  log("at the largest settings (8 steps, colorful):", await text("#status"));
  await shot("largest");

  // Keyboard movement keeps focus on the handle; the whole picture follows.
  const handle = page.locator("#board .geom-handle").first();
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every option in both directions: a max below the min, a min above the max.
  await setSteps(-5);
  log("steps driven below 0 clamps to:", await page.inputValue("#stepsInput"));
  await setSteps(99);
  log("steps driven above 8 clamps to:", await page.inputValue("#stepsInput"));

  // Every button, in the order a player would press it; none is switched off.
  const disabled = await page.locator("#minusBtn, #plusBtn, #newBtn")
    .evaluateAll((els) => els.map((e) => e.disabled));
  log("buttons disabled (minus, plus, reset):", JSON.stringify(disabled));
  await page.click("#minusBtn");
  log("after minus, steps:", await page.inputValue("#stepsInput"));
  await page.click("#plusBtn");
  log("after plus, steps:", await page.inputValue("#stepsInput"));
  await page.click("#colorBox"); // colorful back off
  log("after switching Colorful off:", await text("#status"));

  // Reset restores the starting picture; one more reveal ends on "done".
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await clickBoard(reveal.x, reveal.y);
  log("final reveal (done):", await text("#status"));
  await shot("done");
};

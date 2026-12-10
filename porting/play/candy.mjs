// Candy: make 2,0,2 and step to all 2s; then 20 dots; then the symmetric
// 0,10,0,10 swap loop. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs candy
export default async ({ page, first, log, shot, text }) => {
  const valuesNow = () => page.$$eval("#board .dot-label", (els) =>
    els.filter((e) => e.style.display !== "none").map((e) => e.textContent).join(" "));
  const until = async (fn, label) => {
    for (let i = 0; i < 80; i++) {
      if (await fn()) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`timeout waiting for ${label}`);
  };
  const dots = page.locator("#board .geom-handle");

  log("on load (random candies):", await valuesNow());

  // Zeros, three dots.
  await page.uncheck("#randomInput");
  await page.selectOption("#nInput", "3");
  log("three zero dots:", await valuesNow());

  // Pointer: press the right half of the first dot (+1), then Undo.
  const box = await dots.first().boundingBox();
  await dots.first().click({ position: { x: box.width * 0.75, y: box.height / 2 } });
  log("after clicking the right half of dot 1:", await valuesNow());
  await page.click("#undoBtn");
  log("after Undo:", await valuesNow());

  // Pointer: the left half takes 1 away, Undo restores.
  await dots.first().click({ position: { x: box.width * 0.25, y: box.height / 2 } });
  log("after clicking the left half of dot 1:", await valuesNow());
  await page.click("#undoBtn");
  log("after Undo:", await valuesNow());

  // Keyboard: dot 1 twice up, dot 3 twice up -> 2, 0, 2.
  await dots.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await dots.nth(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("keyboard edits:", await valuesNow(),
    "| focused:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));

  await page.click("#stepBtn");
  await until(async () => /All 3 dots have 2/.test(await text("#status")), "all equal");
  log("after one step:", await text("#status"));
  await shot("equal");
  if (!first) return;

  // Largest size, a few steps.
  await page.selectOption("#nInput", "20");
  for (let i = 0; i < 3; i++) await page.click("#stepBtn");
  await until(async () => /Step 3/.test(await text("#stepLine")), "step 3 of 20");
  log("20 dots:", await text("#stepLine"), "| values:", await valuesNow());
  await shot("twenty");

  // The symmetric swap: 0,10,0,10 with four dots loops forever.
  await page.selectOption("#nInput", "4");
  await page.check("#symInput");
  for (const idx of [1, 3]) {
    await dots.nth(idx).focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
  }
  log("symmetric start:", await valuesNow());
  await page.click("#stepBtn");
  await until(async () => /Step 1/.test(await text("#stepLine")), "swap step 1");
  log("after one symmetric step:", await valuesNow());
  await page.click("#stepBtn");
  await until(async () => /looping/.test(await text("#status")), "loop detected");
  log("after two symmetric steps:", await text("#status"));
  await shot("loop");

  // Back down in size and Reset: zeros again.
  await page.uncheck("#symInput");
  await page.selectOption("#nInput", "3");
  await page.click("#resetBtn");
  log("reset to three:", await valuesNow(), "|", await text("#stepLine"));

  // Random on fills even candies; Random off resets to zeros.
  await page.check("#randomInput");
  log("random on:", await valuesNow());
  await page.uncheck("#randomInput");
  log("random off:", await valuesNow());
};

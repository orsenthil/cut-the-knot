// Sierpinski Curve: click through every approximation to the "done" state,
// then the largest level, grid, the far end of the step slider, the probe
// handle by keyboard, and both buttons. There is nothing to win or lose.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sierpinski-curve
export default async ({ page, first, log, shot, text }) => {
  const setRange = (sel, v) => page.locator(sel).evaluate((el, val) => {
    el.value = String(val);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
  const handle = () => page.locator("#board .geom-handle");

  log("opening:", await text("#status"));
  await shot("opening");

  for (let i = 0; i < 4; i += 1) await page.click("#nextBtn");
  log("after seeing every level:", await text("#status"));
  log("status class:", await page.locator("#status").getAttribute("class"));
  await shot("every-level");

  if (!first) return;

  await page.click("#newBtn");
  await setRange("#levelPick", 5);
  await setRange("#stepPick", 100);
  await page.check("#gridCheck");
  log("largest level, last step, grid on:", await text("#status"));
  await shot("largest");

  await setRange("#stepPick", 0);
  await page.uncheck("#gridCheck");
  await setRange("#levelPick", 1);
  log("back to the smallest options:", await text("#status"));

  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  log("probe after the keys:", await text("#status"));
  log("focus kept:", await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label")));

  await page.click("#nextBtn");
  log("Next from level 1:", await text("#status"));
  await page.click("#board", { position: { x: 12, y: 12 } });
  log("a click on the picture:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

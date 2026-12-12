// Perspective Fan: an illustration with no win or loss, shown in two
// configurations. Every slider is moved in both directions, by keyboard too.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs perspective-illusion
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = async (selector, value) => {
    await page.locator(selector).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const status = () => text("#status");

  await idle("#board .fan-line");
  log("default:", await status());
  await shot("default");

  // The largest value of both sliders: the densest, most convergent fan.
  await setRange("#lines", 30);
  await setRange("#diff", 400);
  log("largest:", await status());
  await shot("largest");

  // Both sliders in both directions, with the keyboard alone.
  await page.locator("#lines").focus();
  await page.keyboard.press("ArrowLeft");
  log("lines down one:", await status());
  await page.keyboard.press("ArrowRight");
  log("lines up one:", await status());
  const linesFocus = await page.evaluate(() => document.activeElement?.id);
  await page.locator("#diff").focus();
  await page.keyboard.press("ArrowLeft");
  log("convergence down one, slider now", await page.locator("#diff").inputValue(), "|", await status());
  await page.keyboard.press("ArrowRight");
  log("convergence up one, slider now", await page.locator("#diff").inputValue(), "|", await status());
  const diffFocus = await page.evaluate(() => document.activeElement?.id);
  log("focus after keyboard on both sliders:", linesFocus, diffFocus);

  // The smallest value of both sliders: parallel lines.
  await setRange("#lines", 5);
  await setRange("#diff", 0);
  log("smallest:", await status());
  await shot("smallest");

  if (!first) return; // the dark run only needs the screenshots

  // The only button puts both sliders back.
  await page.click("#newBtn");
  log("after Reset:", await status());
  log("reset lines:", await page.locator("#lines").inputValue());
  log("reset convergence:", await page.locator("#diff").inputValue());
  await shot("reset");
};

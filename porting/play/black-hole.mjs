// Black Hole: nudge the starting digits by pointer and keyboard, then
// push every option to its largest and smallest values.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs black-hole
export default async ({ page, first, log, shot, text }) => {
  const setOption = async (selector, value) => {
    await page.fill(selector, String(value));
    await page.dispatchEvent(selector, "change");
  };

  log("start:", await text("#status"));
  await shot("start");

  // The right half of a digit increases it, the left half decreases it.
  const digit = page.locator("#board .digit[data-index='0']");
  await digit.scrollIntoViewIfNeeded();
  const box = await digit.boundingBox();
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height / 2);
  log("after clicking the right half of the first digit:", await text("#status"));
  await page.mouse.click(box.x + box.width * 0.15, box.y + box.height / 2);
  log("after clicking the left half again:", await text("#status"));

  // Keyboard: Up edits the focused digit, Right moves along, Down edits.
  await page.focus("#board .digit[data-index='0']");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focus = await page.evaluate(() => document.activeElement?.dataset?.index ?? null);
  log("after ArrowUp/ArrowRight/ArrowDown, focus index:", focus, "|", await text("#status"));
  await shot("edited");

  // Largest options: 19 digits, base 36, power 10.
  await setOption("#digitsIn", 19);
  await setOption("#baseIn", 36);
  await setOption("#powerIn", 10);
  await page.click("#newBtn");
  log("base 36, power 10, 19 digits:", await text("#status"));
  log("page overflow:", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await shot("max");

  if (!first) return; // the dark run only needs the screenshots above

  // Power and the autonomous checkbox, both ways.
  await setOption("#powerIn", 2);
  log("power 2:", await text("#status"));
  await setOption("#powerIn", 3);
  log("power 3:", await text("#status"));
  await page.check("#autoIn");
  log("autonomous digits on:", await text("#status"));
  await page.uncheck("#autoIn");
  log("autonomous digits off:", await text("#status"));

  // Smallest options, then out-of-range values in both directions.
  await setOption("#digitsIn", 1);
  await setOption("#baseIn", 2);
  await setOption("#powerIn", 2);
  log("smallest options:", await text("#status"));
  await shot("min");

  for (const [selector, label] of [["#digitsIn", "digits"], ["#baseIn", "base"], ["#powerIn", "power"]]) {
    await setOption(selector, 0);
    log(`${label} 0 clamps to:`, await page.inputValue(selector));
    await setOption(selector, 99);
    log(`${label} 99 clamps to:`, await page.inputValue(selector));
  }
  log("page overflow:", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));

  // Back to the defaults with a fresh number.
  await setOption("#digitsIn", 5);
  await setOption("#baseIn", 10);
  await setOption("#powerIn", 3);
  await page.click("#newBtn");
  log("back to defaults:", await text("#status"));
};

// Rotating Top Illusion: exercise both variants, speeds, line width and arc
// angle ranges, Start/Stop spinning, keyboard stepping, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs top-illusion
export default async ({ page, first, log, shot, text }) => {
  const setRange = async (selector, value) => {
    await page.locator(selector).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Switch to Variant 2 (Benham's disk), line width 3, Fast speed, and spin briefly.
  await page.click('input[name="variant"][value="2"]');
  await setRange("#widthRange", 3);
  await page.click('input[name="speed"][value="fast"]');
  await page.click("#actBtn");
  await page.waitForTimeout(120);
  log("spinning fast variant 2:", await text("#status"));
  await shot("benham-fast");
  await page.click("#actBtn"); // Stop

  if (!first) return; // dark run only needs the two screenshots above

  // Maximum option values: line width 8, arc angle 90 (solid sector vanishes).
  await setRange("#widthRange", 8);
  await setRange("#openingRange", 90);
  log("max options (W=8, opening=90):", await text("#status"));
  await shot("max-options");

  // Minimum option values: line width 1, arc angle 10 (320° solid sector).
  await setRange("#widthRange", 1);
  await setRange("#openingRange", 10);
  log("min options (W=1, opening=10):", await text("#status"));
  await shot("min-options");

  // Keyboard play on the SVG board: step angle twice with ArrowRight, keep focus.
  await page.locator("#board").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focusedId = await page.evaluate(() => document.activeElement && document.activeElement.id);
  log("keyboard step:", await text("#status"), "| focus =", focusedId);

  // Reset restores all defaults.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

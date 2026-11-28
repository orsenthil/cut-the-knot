// Mixtilinear Sangaku 3: two configurations of the illustration, then the
// buttons and keyboard-only drags. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs mixtilinear-sangaku-3
export default async ({ page, first, log, shot, text }) => {
  // Configuration 1: the applet's opening triangle with the 1795 rule checked.
  await page.click("#compare");
  log("opening:", await text("#status"));
  log("opening status class:", await page.getAttribute("#status", "class"));
  await shot("opening");

  // Configuration 2: names and radius guides on, then an equilateral triangle.
  await page.click("#names");
  await page.click("#evenBtn");
  log("even:", await text("#status"));
  log("even status class:", await page.getAttribute("#status", "class"));
  await shot("even");

  if (!first) return; // the dark run already has both screenshots

  // Two keyboard-only drags; focus must stay on the handle after each redraw.
  const handles = page.locator("#board .geom-handle");
  await handles.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("after A keyboard:", await text("#status"));
  log("focus after A:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));

  await handles.nth(2).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  log("after C keyboard:", await text("#status"));
  log("focus after C:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));

  // Press every control in both directions, as a player would.
  await page.click("#compare");
  log("compare off:", await text("#status"));
  await page.click("#compare");
  await page.click("#names");
  log("names off:", await text("#status"));
  await page.click("#names");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

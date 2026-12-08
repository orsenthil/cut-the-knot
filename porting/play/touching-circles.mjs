// Touching Circles: explore odd N=3, keyboard-move a vertex, switch to even N=4
// and move the r1 slider, test max N=40 at phone/desktop widths, and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs touching-circles
export default async ({ page, first, log, shot, text }) => {
  log("initial (N=3):", await text("#status"));

  // Move vertex 1 with the keyboard and check that focus stays on the handle.
  const firstHandle = page.locator("#board .geom-handle").first();
  await firstHandle.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const stillFocused = await firstHandle.evaluate((el) => document.activeElement === el);
  if (!stillFocused) throw new Error("Keyboard move lost focus on vertex handle");
  log("after keyboard moves:", await text("#status"));
  await shot("odd-triangle");
  if (!first) return; // dark run only needs the primary screenshot

  // Switch to N = 4 (even): r1 slider becomes enabled.
  await page.click("#nIncBtn");
  const xDisabledAt4 = await page.locator("#xRange").isDisabled();
  if (xDisabledAt4) throw new Error("r1 slider should be enabled when N is even");
  await page.locator("#xRange").fill("115");
  await page.locator("#xRange").dispatchEvent("input");
  log("even N=4, r1=115:", await text("#status"));
  await shot("even-quad");

  // Press Reset at N = 4.
  await page.click("#resetBtn");
  log("after Reset (N=4):", await text("#status"));

  // Set N to max (40) to check layout and non-overlap at max option.
  await page.locator("#nInput").fill("40");
  await page.locator("#nInput").dispatchEvent("change");
  log("max N=40:", await text("#status"));
  await shot("max-40");

  // Back to odd N = 5: r1 slider should be disabled again.
  await page.locator("#nInput").fill("5");
  await page.locator("#nInput").dispatchEvent("change");
  const xDisabledAt5 = await page.locator("#xRange").isDisabled();
  if (!xDisabledAt5) throw new Error("r1 slider should be disabled when N is odd");
  log("odd N=5:", await text("#status"));
};

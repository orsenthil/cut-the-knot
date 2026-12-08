// Three Peg Invariant: slide pegs along parallel tracks with keyboard arrows,
// toggle the grid, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-peg-invariant
export default async ({ page, first, log, shot, text }) => {
  log("initial:", await text("#status"));

  // Focus peg C (third handle) and slide it left along its horizontal parallel track
  const handles = page.locator("#board .geom-handle");
  await handles.nth(2).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("after sliding C:", await text("#status"));
  await shot("slid");
  if (!first) return; // dark run only needs the screenshot above

  // Slide peg B (second handle) along its diagonal track and check focus stays on it
  await handles.nth(1).focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowRight");
  const focusedIndex = await page.evaluate(() => {
    const hs = [...document.querySelectorAll("#board .geom-handle")];
    return hs.indexOf(document.activeElement);
  });
  log("focused handle after keyboard moves:", focusedIndex, "status:", await text("#status"));

  // Toggle Show grid off and back on
  await page.click("#gridBox");
  await shot("no-grid");
  await page.click("#gridBox");

  // Reset to starting triangle
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

// Three Similar Polygons: show names, test N=4 and N=20, move a handle by keyboard, reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-similar-polygons
export default async ({ page, first, log, shot, text }) => {
  await page.click("#nameBox");
  await page.click("#nUp"); // N = 4
  log("N=4 with names:", await text("#status"));
  await shot("quad-names");
  if (!first) return; // dark run only needs the screenshot above

  // Move X0 handle with keyboard arrows
  const xHandle = page.locator("#board .handle-x").first();
  await xHandle.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowUp");
  log("after moving X0:", await text("#status"));
  await shot("moved");

  // Exercise maximum N = 20 to verify layout and rendering at max option
  await page.fill("#nInput", "20");
  await page.dispatchEvent("#nInput", "change");
  log("at max N=20:", await text("#status"));
  await shot("max-n");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

// ThreePyramids: an illustration, so two configurations rather than a win and
// a loss: 2 pyramids separated (showing 5 + 4 = 9 individual faces) and 3
// pyramids combined & transparent (showing the coplanar front/back planes).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-pyramids
export default async ({ page, first, log, shot, idle, text }) => {
  const slideHandle = page.locator('#board [aria-label^="Slide pyramids"]');
  const orbitHandle = page.locator('#board [aria-label^="Turn and tilt"]');

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: 2 pyramids separated and turned slightly.
  await page.click("#separateBtn");
  await page.click("#turnRight");
  log("2 pyramids separated:", await text("#status"));
  await shot("separated");

  // Second configuration: 3 pyramids combined and transparent.
  await page.click("#threeBtn");
  await page.click("#combineBtn");
  await page.click("#transparentBtn");
  await page.click("#turnLeft");
  await page.click("#tiltUp");
  log("3 pyramids combined transparent:", await text("#status"));
  await shot("three-combined");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves on each handle: focus must stay on the handle.
  await slideHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const slideFocused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after slide arrows:", slideFocused);
  log("status after slide arrows:", await text("#status"));

  await orbitHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const orbitFocused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after orbit arrows:", orbitFocused);

  // Press every button in a player's order, in both directions.
  await page.click("#opaqueBtn");
  await page.click("#transparentBtn");
  await page.click("#twoBtn");
  await page.click("#threeBtn");
  await page.click("#separateBtn");
  await page.click("#combineBtn");
  await page.click("#turnLeft");
  await page.click("#turnRight");
  await page.click("#tiltUp");
  await page.click("#tiltDown");
  await page.click("#zoomOut");
  await page.click("#zoomIn");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

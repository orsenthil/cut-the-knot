// Ortho And Radical Center: move the four points into two different
// configurations and show the right-angle mark and the hint circles. There is
// no win or loss in this illustration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ortho-and-radical-center

async function dragHandle(page, labelStart, dx, dy) {
  const handle = page.locator(`#board circle.geom-handle[aria-label^="${labelStart}"]`);
  const box = await handle.boundingBox();
  if (!box) throw new Error(`no handle found for ${labelStart}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up();
}

export default async ({ page, first, log, shot, text }) => {
  log("opening:", await text("#status"));
  await shot("opening");

  // First configuration: A and B stay fixed, C and D move around the circle.
  await dragHandle(page, "Point C.", 26, -18);
  await dragHandle(page, "Point D.", -22, 20);
  await page.click("#statementBtn");
  log("configuration one:", await text("#status"));
  await shot("config-one");
  if (!first) return; // dark run only needs the screenshots above

  // Second configuration: free A and B, move A with the keyboard alone, then
  // show both extra circles and enlarge the centre dot.
  await page.click("#newBtn");
  await page.click("#freeBtn");
  await page.locator('#board circle.geom-handle[aria-label^="Point A."]').focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused.slice(0, 40));
  await dragHandle(page, "Point D.", 18, -26);
  await page.click("#hintBtn");
  await page.click("#premiseBtn");
  log("configuration two:", await text("#status"));
  await shot("config-two");

  // Press every button in both directions and leave the board reset.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await page.click("#premiseBtn");
  await page.click("#statementBtn");
  await page.click("#fixBtn");
  await page.click("#freeBtn");
  await page.click("#fixBtn");
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};

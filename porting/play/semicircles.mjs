// Semicircles: the opening picture, names and hint, a drag from empty space, a
// click that must do nothing, both ends of the diameter, the keyboard and Reset.
// There is nothing to win or lose.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs semicircles
export default async ({ page, first, log, shot, text }) => {
  const box = () => page.locator("#board").boundingBox();
  const at = async (x, y) => {
    const b = await box();
    return [b.x + (x / 320) * b.width, b.y + (y / 320) * b.height];
  };
  const drag = async (x0, x1, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await page.mouse.move(...(await at(x0, y)));
    await page.mouse.down();
    await page.mouse.move(...(await at(x1, y)), { steps: 10 });
    await page.mouse.up();
  };
  const where = () => page.locator("#board .geom-handle").getAttribute("aria-label");

  log("opening:", await text("#status"), "|", await text("#shares"));
  await shot("opening");

  await page.click("#namesBox");
  await drag(110, 70, 60); // from empty space, 40 units to the left
  log("after a drag:", await text("#status"), "|", await text("#shares"));
  log("P:", await where());
  await shot("dragged-names");

  await page.click("#hintBox");
  await shot("hint");

  await drag(315, 5, 250);
  log("left end:", await text("#status"), "|", await text("#shares"));
  await shot("left-end");
  await drag(5, 315, 250);
  log("right end:", await text("#status"), "|", await text("#shares"));
  await shot("right-end");

  if (!first) return;

  await page.locator("#board").scrollIntoViewIfNeeded();
  await page.mouse.click(...(await at(60, 90)));
  log("after a click (P must stay):", await where());

  await page.locator("#board .geom-handle").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("after the keys:", await where(), "|", await text("#shares"));
  log("focus kept:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));

  // Drag the handle itself onto the centre.
  const h = await page.locator("#board .geom-handle").boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(...(await at(160, 160)), { steps: 8 });
  await page.mouse.up();
  log("handle dragged to the middle:", await where(), "|", await text("#shares"));
  await shot("centre");

  await page.click("#hintBox");
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "|", await text("#shares"), "|", await where());
  await shot("reset");
};

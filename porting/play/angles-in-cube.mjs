// AnglesInCube: an illustration, so two configurations rather than a win
// and a loss. The first shows the 120° hexagon with the cube solid, turned
// and zoomed; the second shows the 60° face-diagonal triangle.
// Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs angles-in-cube
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: every segment of the hexagon, solid cube, turned.
  await page.click("#allBtn");
  await page.click("#transparentBtn");
  await page.click("#zoomIn");
  await page.click("#zoomIn");
  await page.click("#turnRight");
  await page.click("#turnRight");
  await page.click("#turnRight");
  await page.click("#turnRight");
  await page.click("#tiltUp");
  log("hexagon, solid cube, turned and zoomed:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("hexagon");

  // Second configuration: the 60° triangle, all three segments.
  await page.click("#sixtyBtn");
  await page.click("#allBtn");
  await page.click("#transparentBtn");
  await page.click("#turnLeft");
  await page.click("#tiltDown");
  await page.click("#zoomOut");
  log("60° triangle, all segments:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("triangle");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves on a point handle: it must keep the focus.
  await handle("1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys on a point:", focused);
  log("status after keyboard:", await text("#status"));

  // Dragging the picture background turns the cube too.
  const box = await page.locator("#board").boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3 + 60, box.y + box.height * 0.4 - 30, { steps: 10 });
    await page.mouse.up();
  }
  log("after dragging the picture:", await text("#status"));

  // Dragging a numbered point turns the cube.
  const hbox = await handle("2").boundingBox();
  if (hbox) {
    const x = hbox.x + hbox.width / 2, y = hbox.y + hbox.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 25, { steps: 10 });
    await page.mouse.up();
  }
  log("after dragging a point:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#hundredBtn");
  await page.click("#twoBtn");
  await page.click("#allBtn");
  await page.click("#sixtyBtn");
  await page.click("#twoBtn");
  await page.click("#allBtn");
  await page.click("#transparentBtn");
  await page.click("#transparentBtn");
  await page.click("#turnLeft");
  await page.click("#turnRight");
  await page.click("#tiltUp");
  await page.click("#tiltDown");
  await page.click("#zoomOut");
  await page.click("#zoomOut");
  await page.click("#zoomIn");
  await page.click("#zoomIn");
  await page.click("#resetBtn");
  log("after every button:", await text("#status"));
};

// Weitzenbock: drag the corners — first a compact interior triangle with all
// the labels and lines on, then a wide one whose angle passes 120° — and
// check the claims. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs weitzenbock
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Names and the concurrence lines on, then a compact triangle.
  await page.click("#namesBtn");
  await page.click("#fermatBtn");
  await drag("C", -40, 30);
  log("after dragging C:", await text("#status"));
  await shot("interior");

  // Reset, then pull C down toward the base: the angle at C passes 120°
  // and F settles onto C. Toggle both switches back off as well.
  await page.click("#newBtn");
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#fermatBtn");
  await page.click("#fermatBtn");
  await drag("C", -15, 95);
  log("after dragging C wide:", await text("#status"));
  await shot("wide");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the handle; the picture follows.
  await page.click("#newBtn");
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  await page.click("#checkBtn");
  log("after Check the claims:", await text("#status"));
  await shot("checked");

  // Every button pressed again in the other direction, then reset.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#fermatBtn");
  await page.click("#fermatBtn");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};

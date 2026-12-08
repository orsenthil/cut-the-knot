// Symmedian in a Right Triangle: an illustration, so there is no win or loss.
// Press every checkbox both ways, drag each corner, move two with the keyboard,
// reset, and finish with all overlays on in a representative right triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs symmedian-altitude
export default async ({ page, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };
  const boxes = ["#namesBox", "#premiseBox", "#statementBox", "#hintBox"];

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Every option on, then every option off: the page must follow both ways.
  for (const id of boxes) await page.check(id);
  log("all four overlays on:", await text("#status"));
  await shot("all-on");
  for (const id of boxes) await page.uncheck(id);
  log("all four overlays off:", await text("#status"));
  await shot("all-off");

  // Drag each corner; C keeps the right angle and carries A and B with it.
  await drag("C", -24, -34);
  await drag("A", 32, 0);
  await drag("B", 0, 26);
  log("after dragging C, A and B:", await text("#status"));
  await shot("dragged");

  // Two keyboard moves, with focus checked after each one.
  await handle("A").focus();
  await page.keyboard.press("ArrowLeft");
  const focusA = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  await handle("B").focus();
  await page.keyboard.press("ArrowDown");
  const focusB = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focusA.slice(0, 22), "|", focusB.slice(0, 22));
  log("after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");

  // The representative state: all overlays visible with the opening triangle.
  for (const id of boxes) await page.check(id);
  log("final:", await text("#status"));
  await shot("final");
};

// Terquem's Theorem: move M, press every checkbox, use the keyboard and Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs terquem-theorem
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.check("#premiseBox");
  await page.check("#statementBox");
  log("both overlays on:", await text("#status"));
  await shot("overlays");

  await drag("M", 60, -40);
  log("M moved:", await text("#status"));
  await shot("moved");

  if (first) {
    // Keyboard-only moves, in both themes: focus must survive the redraw.
    await handle("A").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Shift+ArrowLeft");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after three arrow keys:", focused);
    if (!focused.startsWith("Point A")) throw new Error("keyboard focus left the board");
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  await page.uncheck("#premiseBox");
  await page.uncheck("#statementBox");
  await page.uncheck("#namesBox");
  log("all overlays and names off:", await text("#status"));
  await shot("bare");

  await page.check("#namesBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

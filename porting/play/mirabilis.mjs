// Mirabilis: two configurations of the spirals, then every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs mirabilis
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: move P around O, with the second spiral hidden.
  await drag("P on the spiral", -36, -42);
  log("after dragging P:", await text("#status"));
  await shot("drag-point");

  // Second configuration: show the second spiral and set both sliders to
  // their largest values, then drag its handle Q by hand.
  await page.click("#showSecond");
  await page.locator("#radiusControl").fill("180");
  await page.locator("#phaseControl").fill("360");
  log("after both sliders at maximum:", await text("#status"));
  await drag("Q on the second spiral", -26, 24);
  log("after dragging Q:", await text("#status"));
  await shot("two-spirals");

  if (!first) return; // the dark run only needs the two screenshots above

  // Press every control, and move both sliders in both directions.
  await page.click("#showSecond");
  await page.click("#showSecond");
  await page.locator("#radiusControl").fill("20");
  await page.locator("#phaseControl").fill("0");
  log("after both sliders at minimum:", await text("#status"));
  await page.locator("#radiusControl").fill("90");
  await page.locator("#phaseControl").fill("200");
  log("after moving both sliders back:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Two moves with the keyboard alone; focus must stay on P after each.
  await handle("P on the spiral").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after keyboard moves:", await text("#status"));

  // The shortcut keys, then O itself.
  await page.keyboard.press("s");
  await page.keyboard.press("r");
  await handle("O, the spiral centre").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  log("after keyboard shortcuts and moving O:", await text("#status"));
};

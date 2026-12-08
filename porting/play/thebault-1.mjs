// Thebault 1: an illustration, so the "win" is the theorem holding and the
// "dead end" is a flattened parallelogram. Every option is changed both ways,
// the keyboard and pointer are both used, and every button is pressed.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs thebault-1
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const centre = async (name) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const dragTo = async (name, target) => {
    const from = await centre(name);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening (outside squares):", await text("#status"));
  await shot("start");

  // Every option at its largest: both families and all names at phone width.
  await page.check("#bothBox");
  await page.check("#namesBox");
  await page.selectOption("#sideSel", "out");
  log("both families and names:", await text("#status"));
  await shot("largest");

  await page.uncheck("#bothBox");
  await page.selectOption("#sideSel", "in");
  log("inside only:", await text("#status"));
  await shot("inside");
  await page.selectOption("#sideSel", "out");
  await page.uncheck("#namesBox");

  // Pointer move of a corner, then keyboard-only moves with focus checked.
  const B = await centre("B");
  await dragTo("A", { x: B.x - 55, y: B.y + 40 });
  log("after dragging A:", await text("#status"));
  await shot("dragged");

  if (first) {
    await handle("B").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Shift+ArrowLeft");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after three arrow keys:", focused);
    if (!focused.startsWith("Point B")) throw new Error("keyboard focus left the board");
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  // Dead end: restore the opening figure, then put A on top of C so the
  // parallelogram has no area. Reset first so both theme runs start alike.
  await page.click("#resetBtn");
  const C = await centre("C");
  await dragTo("A", C);
  const flat = await text("#status");
  log("flattened:", flat);
  if (!flat.includes("straight line")) throw new Error("flattened figure was not reported");
  await shot("flat");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

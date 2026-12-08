// Tangent to Two Circles: a demonstration, so there is no win or loss. Press
// every control, drag and keyboard-move every handle in both directions, visit
// the small-distance guard, then reset. The harness runs this in both themes.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs tangent-to-two-circles
export default async ({ page, first, log, shot, idle, text }) => {
  const point = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await point(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Keyboard alone: the handle must keep focus while the figure redraws.
  await point("C").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowDown");
  log("focus after three arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("after keyboard:", await text("#status"));
  await shot("keyboard");

  // Each handle, each way: the two on the line and the two above it.
  for (const [name, dx, dy] of [
    ["A", 38, -24], ["A", -60, 18], ["B", -38, 20], ["B", 52, -16],
    ["C", 0, -34], ["C", 0, 44], ["D", 0, 34], ["D", 0, -40],
  ]) {
    await drag(name, dx, dy);
  }
  log("all four handles moved both ways:", await text("#status"));
  await shot("dragged");

  // All three checkboxes in both directions, with a traced point in between.
  await page.check("#traceBox");
  await drag("C", 0, -18);
  log("trace on:", await text("#status"));
  await shot("trace");
  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await page.check("#namesBox");
  await page.uncheck("#hintBox");
  log("hint off:", await text("#status"));
  await shot("hint-off");
  await page.check("#hintBox");
  await page.uncheck("#traceBox");
  log("options back:", await text("#status"));

  // Slide A towards B with the keyboard: the equal lengths shrink with AB.
  await point("A").focus();
  for (let i = 0; i < 100; i++) {
    if ((await text("#status")).includes("too close")) break;
    await page.keyboard.press("ArrowRight");
  }
  log("A slid next to B:", await text("#status"));
  await shot("too-close");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run already has the pictures it needs

  // A representative final figure: names, hint and a trail of touching points.
  await page.check("#traceBox");
  await drag("C", 0, -26);
  await drag("D", 0, 22);
  await drag("A", 24, 0);
  log("final:", await text("#status"));
  await shot("final");
};

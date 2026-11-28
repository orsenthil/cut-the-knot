// Nine Point Circle: two configurations — the rectangle for A on a clear
// triangle, then the rectangle for B on a stretched, obtuse triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nine-point-circle
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`[aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    const box = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!box || !dot) throw new Error(`no board or handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 400) * box.width,
      box.y + (target.y / 250) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  log("on opening:", await text("#status"));

  // Configuration 1: the opening triangle, names shown, rectangle A.
  await page.click("#namesBtn");
  await drag("C", { x: 340, y: 205 });
  log("rectangle A, names shown:", await text("#status"));
  await shot("rectangle-a");

  // Configuration 2: a stretched triangle and rectangle B.
  await page.click("#rectB");
  await drag("A", { x: 205, y: 55 });
  await drag("B", { x: 30, y: 225 });
  log("rectangle B, obtuse:", await text("#status"));
  await shot("rectangle-b");

  if (!first) return; // dark run has taken the same two screenshots

  // Arrow keys alone keep focus on the dragged corner after each redraw.
  const c = handle("C");
  await c.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused);
  if (!focused.startsWith("Corner C.")) throw new Error("keyboard focus left corner C");

  // Every button in both directions, and the keyboard shortcuts.
  await page.click("#rectC");
  await page.click("#rectA");
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  log("after buttons:", await text("#status"));
  await page.keyboard.press("2");
  await page.keyboard.press("n");
  await page.keyboard.press("n");
  log("after shortcuts:", await text("#status"));

  // A flat triangle has no circle; Reset brings the picture back.
  await drag("C", { x: 200, y: 210 });
  log("flat triangle:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};

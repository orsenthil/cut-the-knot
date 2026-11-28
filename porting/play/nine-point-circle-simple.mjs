// Nine Point Circle Simple: two configurations — the Nikolin hint for corner A
// on a roomy triangle, then hint and bisectors for corner C on an obtuse one.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nine-point-circle-simple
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

  // Configuration 1: the opening triangle, hint for A, names shown. A drag
  // selects the dragged corner, so A is clicked last to choose its hint.
  await page.click("#hintBtn");
  await page.click("#namesBtn");
  await drag("C", { x: 340, y: 205 });
  await handle("A").click();
  log("hint for A, names shown:", await text("#status"));
  await shot("hint-a");

  // Configuration 2: an obtuse triangle with bisectors and the hint for C.
  await page.click("#bisBtn");
  await drag("A", { x: 205, y: 55 });
  await drag("B", { x: 30, y: 225 });
  await handle("C").click();
  log("bisectors and hint for C:", await text("#status"));
  await shot("bisectors-c");

  if (!first) return; // the dark run has taken the same two screenshots

  // Arrow keys alone keep focus on the dragged corner after each redraw.
  const c = handle("C");
  await c.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused);
  if (!focused.startsWith("Corner C.")) throw new Error("keyboard focus left corner C");

  // Every button in both directions, plus the keyboard shortcuts.
  for (const id of ["#altBtn", "#bisBtn", "#hintBtn", "#namesBtn"]) {
    await page.click(id);
    await page.click(id);
  }
  log("after buttons:", await text("#status"));
  await page.keyboard.press("1");
  await page.keyboard.press("2");
  await page.keyboard.press("3");
  await page.keyboard.press("b");
  await page.keyboard.press("n");
  await page.keyboard.press("n");
  log("after shortcuts:", await text("#status"));

  // A flat triangle has no circle; Reset brings the picture back.
  await drag("A", { x: 30, y: 210 });
  await drag("B", { x: 160, y: 210 });
  await drag("C", { x: 300, y: 210 });
  log("flat triangle:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};

// Ortho Circum Ortho: two triangles with every overlay shown, then the option
// switches, the keyboard and Reset. There is no opponent or win: this is a demo.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ortho-circum-ortho
export default async ({ page, log, shot, text }) => {
  const dragCorner = async (name, target) => {
    const svg = page.locator("#board");
    const box = await svg.boundingBox();
    const handle = page.locator(`[aria-label^="Corner ${name}."]`);
    const dot = await handle.boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 400) * box.width,
      box.y + (target.y / 300) * box.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  log("on opening:", await text("#status"));
  // Every option at its largest: names and hint start on, statement goes on.
  await page.click("#statementBox");

  // Configuration 1: a comfortable acute triangle, all overlays visible.
  await dragCorner("C", { x: 300, y: 70 });
  log("acute triangle:", await text("#status"));
  await shot("acute");

  // Configuration 2: move C near AB to make the angle at C obtuse.
  await dragCorner("C", { x: 185, y: 150 });
  log("obtuse triangle:", await text("#status"));
  await shot("obtuse");

  // Keyboard movement must leave the focus on the moved corner.
  const a = page.locator('[aria-label^="Corner A."]');
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after arrow keys, focus is on:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");

  // Press every switch in both directions; the status must follow.
  for (const id of ["#namesBox", "#hintBox", "#statementBox"]) {
    await page.click(id);
    await page.click(id);
    log(`after toggling ${id}:`, await text("#status"));
  }
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

// Pappus: a fresh two-line picture, then the same picture with dual names.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pappus
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 250) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Configuration 1: move the two right-hand ends into a steeper pair of
  // base lines; the three crossings stay on their own line.
  await drag("C", { x: 340, y: 40 });
  await drag("c", { x: 300, y: 215 });
  const direct = await text("#status");
  log("configuration 1 (Pappus):", direct);
  if (!direct.includes("Pappus view:") || !direct.includes("lie on a third line"))
    throw new Error("no Pappus line reported");
  await shot("pappus");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Configuration 2: the Dual radio only swaps the names shown on the same
  // nine points and nine lines; slide b along its lower line as well.
  await page.click("#dualBtn");
  await drag("b", { x: 220, y: 190 });
  const dual = await text("#status");
  log("configuration 2 (Dual):", dual);
  if (!dual.includes("Dual view:")) throw new Error("the dual view did not switch");
  await shot("dual");

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));

  // Press every control in player order, in both directions.
  await page.click("#pappusBtn");
  log("back to Pappus:", await text("#status"));
  await page.click("#dualBtn");
  log("back to Dual:", await text("#status"));
  const pressed = await page.getAttribute("#dualBtn", "aria-pressed");
  if (pressed !== "true") throw new Error("the Dual button lost its pressed state");
  await page.click("#resetBtn");
  log("after New configuration:", await text("#status"));
  const afterReset = await text("#status");
  if (!afterReset.includes("new two-line picture")) throw new Error("reset did not restore the picture");
};

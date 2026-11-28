// Collinearity with the Orthocenter: explore the picture, try every checkbox
// in both directions, move with the keyboard and start a fresh triangle.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs phq-collinearity
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 650) * svg.width,
      svg.y + (target.y / 600) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Move two corners and both riders: the three marked points stay lined up.
  await drag("A", { x: 380, y: 60 });
  await drag("C", { x: 590, y: 470 });
  await drag("M", { x: 300, y: 350 });
  await drag("N", { x: 460, y: 250 });
  const explored = await text("#status");
  log("after dragging corners and riders:", explored);
  if (!explored.includes("line through P and Q")) throw new Error("no collinearity reported");
  const kind = await page.getAttribute("#status", "class");
  if (!kind || !kind.includes("done")) throw new Error("exploration did not mark the play done");

  // Turn every overlay on for the picture, then take the screenshot before
  // the dark run returns (the dark pass only needs a screenshot).
  for (const id of ["namesCb", "premiseCb", "statementCb", "hintCb"]) {
    await page.click("#" + id);
    if (!(await page.isChecked("#" + id))) throw new Error(`${id} did not turn on`);
  }
  log("all overlays:", await text("#status"));
  await shot("explore");
  if (!first) return;

  // Press every control in player order, in both directions.
  for (const id of ["namesCb", "premiseCb", "statementCb", "hintCb"]) {
    await page.click("#" + id);
    if (await page.isChecked("#" + id)) throw new Error(`${id} did not turn off`);
    await page.click("#" + id);
    if (!(await page.isChecked("#" + id))) throw new Error(`${id} did not turn back on`);
    log(id, "toggled off and back on");
  }

  // Keyboard-only movement must leave focus on the handle after a redraw.
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left the handle");
  log("after keyboard moves:", await text("#status"));

  // A rider may slide past the end of its side; the picture must stay sane.
  await drag("M", { x: 10, y: 590 });
  log("after sliding M past B:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after New configuration:", reset);
  if (!reset.includes("fresh triangle")) throw new Error("reset did not restore the picture");
  await shot("reset");
};

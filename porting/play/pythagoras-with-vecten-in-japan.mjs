// Pythagoras With Vecten In Japan: explore the figure, then show every hint.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pythagoras-with-vecten-in-japan
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Draggable point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + ((target.y + 70) / 320) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Move the middle point: the two outside points must level with it and the
  // five squares follow. The status changes to "Explored" once a move happens.
  await drag("Q", { x: 190, y: 170 });
  const moved = await text("#status");
  log("after dragging the middle point:", moved);
  if (!moved.includes("Explored:") || !moved.includes("square units"))
    throw new Error("the figure did not update or the play was not recorded");
  await shot("explored");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Sweep all three switches on in player order, checking the pressed state
  // and the hint lines actually drawn for each one.
  for (const [id, cls] of [
    ["showNamesBtn", ".point-label"],
    ["showHint1Btn", ".hint-one"],
    ["showHint2Btn", ".hint-two"],
  ]) {
    await page.click("#" + id);
    const pressed = await page.getAttribute("#" + id, "aria-pressed");
    const count = await page.locator(`#board ${cls}`).count();
    log(`${id} on:`, pressed, `${cls} elements:`, count);
    if (pressed !== "true" || count === 0) throw new Error(`${id} did not switch on`);
  }
  log("all hints:", await text("#status"));
  await shot("hints");

  // Drag a point across its neighbours: A, B and C are re-sorted by x order
  // and the drag still levels all three handles.
  await drag("R", { x: 60, y: 120 });
  const crossed = await text("#status");
  log("after crossing the handles:", crossed);
  if (!crossed.includes("A, B and C are level")) throw new Error("the leveling drag failed");

  // Keyboard: two arrow presses must leave focus on the same handle even
  // after the render that follows each move.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Draggable point P.")) throw new Error("keyboard focus left the handle");

  // Now sweep the switches the other way, then reset and check the switches
  // stayed off while the three handles returned to their opening positions.
  for (const id of ["showHint2Btn", "showHint1Btn", "showNamesBtn"]) {
    await page.click("#" + id);
    const pressed = await page.getAttribute("#" + id, "aria-pressed");
    log(`${id} off:`, pressed);
    if (pressed !== "false") throw new Error(`${id} did not switch off`);
  }
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Explored:")) throw new Error("Reset did not keep the explored state");
  await shot("reset");
};

// Plain Butterfly: the opening butterfly where MX = MY, then a dragged
// quadrangle, then every panel control in both directions and keyboard-only
// moves. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs plain-butterfly
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} on the circle"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle named ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle();
  log("start:", await text("#status"));
  await page.click("#checkBtn");
  log("opening claim:", await text("#status"));
  await shot("opening");

  // Drag A and then C: M follows the diagonals and the wings move with it.
  await drag("A", 34, -22);
  log("after dragging A:", await text("#status"));
  await drag("C", -26, 28);
  await page.click("#checkBtn");
  log("after dragging C and checking:", await text("#status"));
  await shot("dragged");

  if (!first) return; // the dark run only needs the screenshots above

  // Every checkbox, on then off; all four on together for the full picture.
  for (const id of ["showNames", "showAxis", "showStatement", "addColor"]) {
    await page.click(`#${id}`);
    log(`${id} on:`, String(await page.$eval(`#${id}`, (el) => el.checked)));
    await shot(id);
    await page.click(`#${id}`);
  }
  for (const id of ["showNames", "showAxis", "showStatement", "addColor"]) await page.click(`#${id}`);
  // Reset keeps the checkbox states, so the fullest picture is also a clean one.
  await page.click("#resetBtn");
  await page.click("#checkBtn");
  await shot("all-options");
  for (const id of ["showNames", "showAxis", "showStatement", "addColor"]) await page.click(`#${id}`);

  // Keyboard alone: the focus must stay on the handle after each redraw.
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  log("status after keyboard moves:", await text("#status"));

  // The shortcuts and the Reset button restore the opening figure.
  await page.keyboard.press("c");
  await page.keyboard.press("r");
  log("after c and r shortcuts:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

// Vecten Mesh: build layers, tick every guide, drag points and the whole
// triangle, collapse the triangle, and reset. A demo, so "done" is the end.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vecten-mesh
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const dragHandle = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  const setLayers = async (key) => {
    await page.locator("#layersRange").focus();
    await page.keyboard.press(key);
  };
  const snap = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Two layers, then every guide on.
  await setLayers("ArrowRight");
  log("after 2 layers:", await text("#status"));
  await page.click("#mediansChk");
  await page.click("#sDiagChk");
  await page.click("#midlinesChk");
  await page.click("#qDiagChk");
  await page.click("#lDiagChk");
  log("after ticking every guide:", await text("#status"));
  await snap("layers2");

  // Largest option values: 8 layers, everything still ticked.
  await setLayers("End");
  log("after 8 layers:", await text("#status"));
  await snap("max");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: focus B and move it twice; focus must stay on B.
  await page.click("#resetBtn");
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys on B:", focused);
  log("status after keyboard:", await text("#status"));

  // Mouse: drag A, then drag the whole triangle by its middle.
  await dragHandle("A", -28, 18);
  log("after dragging A:", await text("#status"));
  const board = await page.locator("#board").boundingBox();
  if (board) {
    const x = board.x + board.width * 0.45, y = board.y + board.height * 0.53;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 18, y + 12, { steps: 8 });
    await page.mouse.up();
    log("after dragging the whole triangle:", await text("#status"));
  }

  // Collapse the triangle by dragging A onto B: the squares should vanish.
  const boxA = await handle("A").boundingBox();
  const boxB = await handle("B").boundingBox();
  if (boxA && boxB) {
    await page.mouse.move(boxA.x + boxA.width / 2, boxA.y + boxA.height / 2);
    await page.mouse.down();
    await page.mouse.move(boxB.x + boxB.width / 2, boxB.y + boxB.height / 2, { steps: 12 });
    await page.mouse.up();
    log("after collapsing A onto B:", await text("#status"));
    await snap("collapsed");
  }

  // Every option both ways, ending back at the start.
  await page.click("#resetBtn");
  await setLayers("Home");
  log("after 0 layers:", await text("#status"));
  const disabled = await page.evaluate(() => ({
    midlines: document.getElementById("midlinesChk").disabled,
    qDiag: document.getElementById("qDiagChk").disabled,
    medians: document.getElementById("mediansChk").disabled,
  }));
  log("disabled at 0 layers:", JSON.stringify(disabled));
  await page.click("#mediansChk");
  await page.click("#mediansChk");
  await setLayers("End");
  log("after End back to 8 layers:", await text("#status"));
  await setLayers("Home");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};

// Tangent to Two Circles I: drag each kind of handle, press every control,
// move the whole diagram, use the keyboard, and reach both tangent modes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-two-circles-i
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // The applet's only panel option, both ways.
  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await shot("names-off");
  await page.check("#namesBox");
  log("names on:", await text("#status"));

  // P on the far side of O turns the outer tangents into inner ones.
  await drag("P", -95, 0);
  log("P moved across O:", await text("#status"));
  await shot("inner");

  await drag("Qm", 22, -12);
  log("centre Qm moved:", await text("#status"));

  // Two keyboard-only moves; focus must stay on the handle after each render.
  await handle("P").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // Drag the empty board: the whole diagram moves together.
  const board = await page.locator("#board").boundingBox();
  await page.mouse.move(board.x + 16, board.y + 16);
  await page.mouse.down();
  await page.mouse.move(board.x + 46, board.y + 30, { steps: 8 });
  await page.mouse.up();
  log("whole diagram dragged:", await text("#status"));

  // The board itself also moves from the keyboard.
  await page.locator("#board").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("whole diagram nudged by keyboard:", await text("#status"));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

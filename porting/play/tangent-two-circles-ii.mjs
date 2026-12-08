// Tangent to Two Circles II: drag M around its circle, switch the tangents
// from outer to inner by moving P across O, press every control, move the
// whole diagram with pointer and keyboard, and reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs tangent-two-circles-ii
export default async ({ page, log, shot, idle, text }) => {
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
  const names = () => page.locator("#board .point-label").evaluateAll((els) =>
    els.filter((e) => e.style.display !== "none").map((e) => e.textContent).join(""));

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  log("labels shown:", await names());
  await shot("start");

  // The applet's only panel option, both ways.
  await page.uncheck("#namesBox");
  log("names off, labels:", await names());
  await shot("names-off");
  await page.check("#namesBox");
  log("names on, labels:", await names());

  // M slides around circle O; the tangent pair stays the same.
  await drag("M", 38, -26);
  log("M dragged round circle O:", await text("#status"));
  await shot("m-moved");

  // P on the far side of O swaps the outer tangents for the inner pair.
  await drag("P", -95, 0);
  log("P moved across O; the common tangents now cross between the centres:", await text("#status"));
  await shot("inner");

  // Moving a centre keeps all four base points on one horizontal line.
  await drag("Qm", 18, -12);
  log("centre Qm moved:", await text("#status"));
  await shot("centre-moved");

  // Two keyboard-only moves; focus must stay on the handle after each render.
  await handle("M").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // Drag the empty board: the whole diagram follows, with M still on O.
  const board = await page.locator("#board").boundingBox();
  await page.mouse.move(board.x + 14, board.y + 14);
  await page.mouse.down();
  await page.mouse.move(board.x + 44, board.y + 30, { steps: 8 });
  await page.mouse.up();
  log("whole diagram dragged:", await text("#status"));

  // The board itself also moves from the keyboard.
  await page.locator("#board").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("whole diagram nudged by keyboard:", await text("#status"));

  await page.click("#resetBtn");
  const after = await text("#status");
  log("after Reset, outer tangents again:", after);
  if (!/4 lines just touch both circles/.test(after) || !/same side/.test(after)) {
    throw new Error("Reset did not restore the opening figure");
  }
  await shot("reset");
};

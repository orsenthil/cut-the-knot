// Pascal In Quadrilateral: explore the picture, press every control and drag
// both a free handle and the circle handle. There is no win or loss, so the
// "done" state after the first change is the end of a play.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pascal-in-quadrilateral
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const pressed = (id) => page.locator(`#${id}`).getAttribute("aria-pressed");
  const handle = (name) => page.locator(`#board circle[aria-label^="Point ${name}"]`);

  log("on load:", await status());
  if (!first) {
    await page.locator("#namesBtn").click();
    await page.locator("#statementBtn").click();
    await page.locator("#hintBtn").click();
    await shot("explored");
    return;
  }

  // Keyboard: two moves on A, then a Shift step, keeping focus on the handle.
  const a = handle("A");
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard focus after three arrow moves:", focused.slice(0, 40));
  log("after keyboard moves:", await status());

  // Pointer: drag D from its circle position to another point on the circle.
  const box = await page.locator("#board").boundingBox();
  const d = page.locator("#board circle.circle-handle");
  const cx = Number(await d.getAttribute("cx"));
  const cy = Number(await d.getAttribute("cy"));
  const client = (x, y) => ({ x: box.x + (x / 600) * box.width, y: box.y + (y / 550) * box.height });
  const start = client(cx, cy);
  const target = client(330, 60);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  log("after dragging D:", await status());

  // Every checkbox both ways, with its wording and pressed state checked.
  for (const id of ["namesBtn", "statementBtn", "hintBtn"]) {
    for (let step = 0; step < 2; step++) {
      const before = await pressed(id);
      await page.locator(`#${id}`).click();
      const after = await pressed(id);
      if (after === before) throw new Error(`${id} did not toggle`);
      log(`${id} ${after}:`, await status());
    }
  }

  // Leave all three switches on, move a corner, then reset: the switches must
  // stay on while the four handles return to their starting spots.
  for (const id of ["namesBtn", "statementBtn", "hintBtn"]) {
    if ((await pressed(id)) !== "true") await page.locator(`#${id}`).click();
  }
  await handle("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.locator("#resetBtn").click();
  const after = await page.evaluate(() => {
    const cs = [...document.querySelectorAll("#board circle.geom-handle")];
    return {
      x: cs.map((c) => Math.round(Number(c.getAttribute("cx")))),
      pressed: ["namesBtn", "statementBtn", "hintBtn"].map((id) => document.getElementById(id).getAttribute("aria-pressed")),
    };
  });
  log("after Reset, handle x positions and switches:", JSON.stringify(after));
  if (after.pressed.join(",") !== "true,true,true") throw new Error("Reset changed the switches");
  if (after.x[0] !== 180 || after.x[2] !== 420) throw new Error("Reset did not restore A and C");
  log("after Reset:", await status());
  await shot("explored");

  // Sweep all three switches off again so the last screenshot is plain.
  for (const id of ["namesBtn", "statementBtn", "hintBtn"]) {
    if ((await pressed(id)) !== "false") await page.locator(`#${id}`).click();
  }
  log("switches swept off again:", JSON.stringify(await page.evaluate(() =>
    ["namesBtn", "statementBtn", "hintBtn"].map((id) => document.getElementById(id).getAttribute("aria-pressed")))));
  log("final status:", await status());
};

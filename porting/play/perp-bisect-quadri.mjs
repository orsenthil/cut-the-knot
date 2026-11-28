// Perp Bisect Quadri: explore the picture with the keyboard and the pointer,
// press every control in both directions, then reset. There is no win or loss;
// the "done" state after the first change is the end of a play.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs perp-bisect-quadri
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const pressed = (id) => page.locator(`#${id}`).getAttribute("aria-pressed");
  const handle = (name) => page.locator(`#board circle[aria-label^="Point ${name}"]`);
  const switches = ["namesBtn", "bisectorsBtn", "circlesBtn", "diagonalsBtn"];

  log("on load:", await status());
  if (!first) {
    for (const id of ["namesBtn", "circlesBtn", "diagonalsBtn"]) await page.locator(`#${id}`).click();
    await page.locator("#twoIterBtn").click();
    await shot("explored");
    return;
  }

  // Keyboard: move A twice, then a Shift step; focus must stay on the handle.
  const a = handle("A");
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard focus after three arrow moves:", focused.slice(0, 46));
  log("after keyboard moves:", await status());

  // Pointer: drag D to the other corner of the board, mapped through viewBox.
  const box = await page.locator("#board").boundingBox();
  const d = handle("D");
  const cx = Number(await d.getAttribute("cx"));
  const cy = Number(await d.getAttribute("cy"));
  const client = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const from = client(cx, cy);
  const to = client(330, 70);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  log("after dragging D:", await status());

  // Every switch both ways, with its spoken wording and pressed state checked.
  for (const id of switches) {
    for (let step = 0; step < 2; step++) {
      const before = await pressed(id);
      await page.locator(`#${id}`).click();
      const after = await pressed(id);
      if (after === before) throw new Error(`${id} did not toggle`);
      log(`${id} ${after}:`, await status());
    }
  }

  // The applet's radio group: one iterate and two iterates, both directions.
  for (const id of ["twoIterBtn", "oneIterBtn", "twoIterBtn"]) {
    await page.locator(`#${id}`).click();
    log(`${id} pressed:`, JSON.stringify({
      one: await pressed("oneIterBtn"), two: await pressed("twoIterBtn"),
    }));
    const one = await pressed("oneIterBtn"), two = await pressed("twoIterBtn");
    if (one === two) throw new Error("the iterate choice must have exactly one selected");
  }

  // Leave every switch on and two iterates selected, move C, then reset: the
  // corners return but the switches and iterate choice must stay as they are.
  for (const id of switches) {
    if ((await pressed(id)) !== "true") await page.locator(`#${id}`).click();
  }
  await handle("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.locator("#resetBtn").click();
  const after = await page.evaluate(() => ({
    x: [...document.querySelectorAll("#board circle.geom-handle")]
      .map((c) => Math.round(Number(c.getAttribute("cx")))),
    pressed: ["namesBtn", "bisectorsBtn", "circlesBtn", "diagonalsBtn", "oneIterBtn", "twoIterBtn"]
      .map((id) => document.getElementById(id).getAttribute("aria-pressed")),
  }));
  log("after Reset, handle x positions and controls:", JSON.stringify(after));
  if (after.pressed.join(",") !== "true,true,true,true,false,true") throw new Error("Reset changed the controls");
  if (after.x[0] !== 123 || after.x[2] !== 243) throw new Error("Reset did not restore A and C");
  log("after Reset:", await status());
  await shot("explored");

  // Sweep all switches off again so the last screenshot is plain.
  for (const id of switches) {
    if ((await pressed(id)) !== "false") await page.locator(`#${id}`).click();
  }
  log("switches swept off:", JSON.stringify(await page.evaluate((ids) =>
    ids.map((id) => document.getElementById(id).getAttribute("aria-pressed")), switches)));
  log("final status:", await status());
};

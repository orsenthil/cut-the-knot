// Square In Chair: slide the two drawings together (done), pull them apart,
// reshape, flatten the triangle, and move it with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs square-in-chair
export default async ({ page, first, log, shot, idle, text }) => {
  const mover = "#board .geom-handle.mover";
  const handle = (n) => `#board .geom-handle[aria-label^="Corner ${n}."]`;
  await idle(mover);
  log("start:", await text("#status"));
  await shot("start");

  await page.check("#namesBox");
  await shot("start-names");
  await page.click("#togetherBtn");
  log("together:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("together");

  if (!first) return;

  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await page.check("#namesBox");
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| together button disabled:", await page.isDisabled("#togetherBtn"));

  // Keyboard only: walk the whole triangle to the middle with Shift and plain arrows.
  await page.focus(mover);
  for (let i = 0; i < 9; i++) await page.keyboard.press("Shift+ArrowRight");
  log("after 9 big steps:", await text("#status"));
  for (let i = 0; i < 12; i++) {
    if ((await page.getAttribute("#status", "class") || "").includes("done")) break;
    await page.keyboard.press("ArrowRight");
  }
  log("after small steps:", await text("#status"));
  log("focus stays on:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await shot("keyboard");
  for (let i = 0; i < 20; i++) await page.keyboard.press("Shift+ArrowRight");
  log("past the middle:", await text("#status"));
  await shot("past");

  // Drag the inside of the triangle with the mouse.
  await page.click("#resetBtn");
  const at = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const board = await page.locator("#board").boundingBox();
  const k = board.width / 640;
  const m = await at(mover);
  await page.mouse.move(m.x - 14 * k - 8, m.y + 8 * k);
  await page.mouse.down();
  await page.mouse.move(m.x + 100 * k - 14 * k - 8, m.y + 8 * k, { steps: 5 });
  await page.mouse.up();
  log("after dragging the inside:", await text("#status"));

  // Reshape: drag A far out, then C round to the other side of AB.
  await page.click("#resetBtn");
  await page.click("#togetherBtn");
  const a = await at(handle("A"));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x - 40 * k, a.y + 30 * k, { steps: 5 });
  await page.mouse.up();
  log("after dragging A:", await text("#status"));
  await shot("reshaped");
  const c = await at(handle("C"));
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x, c.y + 200 * k, { steps: 8 });
  await page.mouse.up();
  log("after C crosses AB:", await text("#status"));
  await shot("flipped");

  // Flatten: drop C on A.
  const c2 = await at(handle("C"));
  const a2 = await at(handle("A"));
  await page.mouse.move(c2.x, c2.y);
  await page.mouse.down();
  await page.mouse.move(a2.x - 1, a2.y, { steps: 8 });
  await page.mouse.move(a2.x, a2.y);
  await page.mouse.up();
  await page.focus(handle("C"));
  log("near A:", await text("#status"));
  await shot("near-flat");
  await page.focus(handle("A"));
  const b2 = await at(handle("B"));
  const a3 = await at(handle("A"));
  await page.mouse.move(a3.x, a3.y);
  await page.mouse.down();
  await page.mouse.move(b2.x, b2.y, { steps: 5 });
  await page.mouse.up();
  log("A dragged onto B:", await text("#status"));
  await page.focus(handle("B"));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("B arrows:", await text("#status"));
  await page.focus(handle("C"));
  await page.keyboard.press("Shift+ArrowUp");
  log("C arrow:", await text("#status"));
  await page.click("#resetBtn");
  await page.focus(handle("C"));
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowRight");
  log("C by keyboard:", await text("#status"));
  await page.click("#togetherBtn");
  await shot("end");
};

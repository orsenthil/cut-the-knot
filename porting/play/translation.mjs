// Translation: a demo. Add shapes, set 20 vectors and every style, move by keyboard
// and by drag, remove shapes, and toggle the drag controls.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs translation
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Keyboard move of the first corner: focus must stay on it.
  const corner = page.locator("#board .corner-handle").first();
  await corner.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const kept = await corner.evaluate((el) => document.activeElement === el);
  if (!kept) throw new Error("keyboard move lost focus on the corner handle");

  // Three vectors, one more shape with 12 corners.
  await page.click("#nIncBtn");
  await page.click("#nIncBtn");
  await page.locator("#sidesInput").fill("12");
  await page.locator("#sidesInput").dispatchEvent("change");
  await page.click("#addBtn");
  log("3 vectors, 2 shapes:", await text("#status"));
  await shot("three-vectors");
  if (!first) return; // dark run only needs the screenshot above

  // Vector head by keyboard keeps focus too.
  const head = page.locator("#board .vec-handle:not(.is-tail)").first();
  await head.focus();
  await page.keyboard.press("Shift+ArrowDown");
  if (!(await head.evaluate((el) => document.activeElement === el))) throw new Error("vector head lost focus");

  // Every arrow style.
  for (let k = 0; k < 5; k++) await page.selectOption("#kindSel", String(k));
  // Drag the first shape by its body.
  const box = await page.locator("#board").boundingBox();
  const sx = box.x + box.width * (133 / 400), sy = box.y + box.height * (75 / 300);
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx - 60, sy - 40, { steps: 4 });
  await page.mouse.up();
  log("after dragging a shape:", await text("#status"));

  // Remove last until none, then add again.
  await page.click("#removeBtn");
  await page.click("#removeBtn");
  const off = await page.locator("#removeBtn").isDisabled();
  if (!off) throw new Error("Remove last should be off with no shape");
  log("no shapes:", await text("#status"));
  await page.locator("#sidesInput").fill("20");
  await page.locator("#sidesInput").dispatchEvent("change");
  await page.click("#addBtn");

  // The largest option: 20 vectors.
  await page.locator("#nInput").fill("20");
  await page.locator("#nInput").dispatchEvent("change");
  log("20 vectors:", await text("#status"));
  await shot("max-20");

  // Hide the drag controls and back; fewer vectors.
  await page.uncheck("#dragsBox");
  await page.check("#dragsBox");
  await page.locator("#nInput").fill("1");
  await page.locator("#nInput").dispatchEvent("change");
  await page.click("#nInput");
  await page.locator("#nInput").dispatchEvent("change");
  log("back to 1 vector:", await text("#status"));
};

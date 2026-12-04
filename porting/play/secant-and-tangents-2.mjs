// Secant, Tangents and Orthogonality: a demonstration, so the configurations
// stand in for a win and a loss. The opening picture; both tick boxes on; two
// keyboard moves on C (focus must stay); a mouse drag of each point onto one
// level line (no circle); Reset; and both boxes off again.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs secant-and-tangents-2

export default async ({ page, first, log, shot, text }) => {
  const handle = (n) => page.locator(`#board [aria-label^="Point ${n} "]`);
  const focus = () => page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || "").slice(0, 8));

  log("opening:", await text("#status"));
  await page.locator("#stage").scrollIntoViewIfNeeded();
  await shot("opening");

  await page.check("#namesChk");
  await page.check("#hintChk");
  await handle("C").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowRight");
  log("focus after two keys:", await focus(), "|", await text("#status"));
  await page.locator("#stage").scrollIntoViewIfNeeded();
  await shot("names-hint");
  if (!first) return;

  const box = await page.locator("#board").boundingBox();
  const y = box.y + box.height * 0.5;
  for (const [n, x] of [["A", 0.25], ["B", 0.5], ["C", 0.75]]) {
    const h = await handle(n).boundingBox();
    log(`handle ${n} is ${Math.round(h.width)}px wide`);
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * x, y, { steps: 4 });
    await page.mouse.up();
  }
  log("three in line:", await text("#status"));
  await shot("line");

  /* One step off the line: a huge flat circle comes back. */
  await handle("B").focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowDown");
  log("off the line:", await text("#status"));
  await shot("bent");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"), "| ticked:",
    await page.isChecked("#namesChk"), await page.isChecked("#hintChk"));
  await page.check("#namesChk");
  await page.uncheck("#namesChk");
  log("names off, labels shown:", await page.locator(".pt-label:visible").count());
  log("saved position bytes:", await page.evaluate(() => {
    const C = SecantAndTangents2Core;
    return JSON.stringify(C.start()).length;
  }));
};

// Morley Cardi: explore two configurations of five tangents and their cardioids.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs morley-cardi
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (n) => page.locator(`#board [aria-label^="Turn ${n} on"]`);
  const drag = async (n, dx, dy) => {
    const box = await handle(n).boundingBox();
    if (!box) throw new Error(`no handle for turn ${n}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // First configuration: omit one line, leaving a single cardioid tangent to
  // four lines, with its generating circle and centre visible.
  await drag(2, 30, -22);
  await drag(5, -24, 16);
  await page.selectOption("#omitSel", "1");
  await page.check("#circlesChk");
  await page.check("#centersChk");
  log("after omitting the first tangent and showing circles and centres:", await text("#status"));
  log("5-point checkbox disabled with four lines:", await page.locator("#morleyChk").isDisabled());
  await shot("four-lines-one-cardioid");

  // Second configuration: back to five lines, two more dots moved, and the
  // circle through the five cardioid centres switched on.
  await page.click("#resetBtn");
  await drag(1, -28, 26);
  await drag(3, 34, 12);
  await drag(4, 8, -30);
  await page.check("#morleyChk");
  log("after five tangents and the 5-point circle:", await text("#status"));
  await shot("five-centres-on-a-circle");

  if (!first) return; // the dark run only needs the screenshots

  // Keyboard check: two moves with focus on the same draggable dot.
  await handle(4).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard moves:", await text("#status"));

  // Press every button and walk every option in both directions.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  for (const value of ["2", "5", "3", "0"]) {
    await page.selectOption("#omitSel", value);
    log(`selector ${value}:`, await text("#status"));
  }
  for (const id of ["circlesChk", "centersChk", "morleyChk"]) {
    await page.check(`#${id}`);
    await page.uncheck(`#${id}`);
  }
  log("after toggling all three overlays off:", await text("#status"));
};

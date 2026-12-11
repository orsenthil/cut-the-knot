// Fill Cardioid: drag all the way round the black circle, show the outline,
// wipe by pressing far away, paint with the keyboard alone, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs fill-cardioid
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const at = async (x, y) => {
    const b = await board.boundingBox();
    return [b.x + (b.width * x) / 400, b.y + (b.height * y) / 370];
  };
  const onRing = (deg, r = 61) =>
    at(200 + r * Math.cos((deg * Math.PI) / 180), 185 - r * Math.sin((deg * Math.PI) / 180));
  const discs = () => page.locator("#board .disc").count();

  async function sweep(from, to, step) {
    await board.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.mouse.move(...(await onRing(from)));
    await page.mouse.down();
    for (let d = from; d <= to; d += step) await page.mouse.move(...(await onRing(d)));
    await page.mouse.up();
  }

  log("initial:", await text("#status"));
  await sweep(0, 130, 10);
  log("part way:", await discs(), await text("#status"));
  await shot("part");
  await sweep(135, 360, 5);
  log("all round:", await discs(), await text("#status"));
  await page.click("#guideBtn");
  log("outline pressed:", await page.getAttribute("#guideBtn", "aria-pressed"));
  await shot("heart");
  if (!first) return;

  // A press inside the black circle keeps the picture; far away wipes it.
  await board.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.mouse.click(...(await at(200, 185)));
  log("after a press at the centre:", await discs());
  await page.mouse.click(...(await at(20, 20)));
  log("after a press in the corner:", await discs(), await text("#status"));
  await page.click("#guideBtn");

  // Keyboard alone.
  const dot = page.locator("#board .dot");
  await dot.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  log("two small steps:", await discs(), await dot.getAttribute("aria-label"));
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("focus stays:", await page.evaluate(() => document.activeElement.getAttribute("class")));
  await shot("keyboard");
  for (let i = 0; i < 24; i++) await page.keyboard.press("Shift+ArrowUp");
  log("keyboard all round:", await discs(), await text("#status"));

  await page.click("#resetBtn");
  log("after reset:", await discs(), await text("#status"));
  await shot("reset");
};

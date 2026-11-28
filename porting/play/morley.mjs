// Morley: two configurations — the trisector miracle and a 30-part line family.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs morley
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Point ${name}"]`);
  const toClient = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const dragTo = async (name, x, y) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const start = await toClient(Number(await handle(name).getAttribute("cx")),
      Number(await handle(name).getAttribute("cy")));
    const end = await toClient(x, y);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  await idle("#board .geom-handle");

  // Configuration 1: an irregular triangle with n = 3 and its angles printed.
  await dragTo("A", 55, 185);
  await dragTo("B", 340, 165);
  await dragTo("C", 170, 28);
  await page.click("#anglesBox");
  log("trisectors:", await text("#status"));
  await shot("trisectors");

  // Configuration 2: n = 30 with the cevian family and the meeting point.
  await page.fill("#nInput", "30");
  await page.click("#nInput");
  await page.locator("#nInput").press("Tab");
  await page.click("#extrasBox");
  await page.click('input[name="mode"][value="cevians"]');
  await dragTo("C", 245, 45);
  log("30 parts, cevians:", await text("#status"));
  await shot("cevians-30");

  if (!first) return; // the dark run only takes the two screenshots above

  // Keyboard: two arrow keys without losing focus on the moved corner.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after two arrow keys:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after keyboard:", await text("#status"));

  // Every option in both directions and every button a player would press.
  await page.fill("#nInput", "1");
  await page.locator("#nInput").press("Tab");
  log("below the minimum:", await page.inputValue("#nInput"));
  await page.fill("#nInput", "100");
  await page.locator("#nInput").press("Tab");
  log("above the maximum:", await page.inputValue("#nInput"));
  await page.click("#nMinus");
  log("after minus:", await page.inputValue("#nInput"));
  await page.click("#nPlus");
  log("after plus:", await page.inputValue("#nInput"));
  for (const mode of ["plain", "diagonals", "funny", "cevians"]) {
    await page.click(`input[name="mode"][value="${mode}"]`);
    log(`${mode}:`, await text("#status"));
  }
  await page.click("#extrasBox");
  log("extra lines off:", await page.evaluate(() => document.getElementById("extrasRow").hidden));
  await page.click("#extrasBox");
  await page.click("#anglesBox");
  log("angles off:", await text("#status"));
  await page.click("#anglesBox");
  log("angles on:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("after-reset");
};

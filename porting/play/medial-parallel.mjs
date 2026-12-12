// Medial Parallel: a demonstration, so a "done" and a degenerate case.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs medial-parallel
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const drag = async (prefix, dx, dy) => {
    const box = await handle(prefix).boundingBox();
    if (!box) throw new Error(`no handle ${prefix}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Pull two corners, show both extras, then check the claim.
  await drag("Corner C", -60, 20);
  await drag("Corner A", 40, -30);
  await page.click("#medialBtn");
  await page.click("#mediansBtn");
  await page.click("#checkBtn");
  log("after check:", await text("#status"));
  await shot("done");
  if (!first) return; // the dark run only needs the screenshot above

  // P to the middle of AB with the keyboard-free route: drag, then check the status.
  await page.click("#newBtn");
  await page.click("#medialBtn");
  const a = await handle("Corner A").boundingBox(), b = await handle("Corner B").boundingBox();
  const p = await handle("Point P").boundingBox();
  const mx = (a.x + b.x) / 2 + a.width / 2, my = (a.y + b.y) / 2 + a.height / 2;
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
  await page.mouse.down();
  await page.mouse.move(mx, my, { steps: 12 });
  await page.mouse.up();
  log("P near the middle:", await text("#status"));
  await shot("midpoint");

  // Flatten the triangle: C onto the line AB.
  await page.click("#newBtn");
  const cb = await handle("Corner C").boundingBox();
  await drag("Corner C", 0, a.y - cb.y);
  log("flat triangle:", await text("#status"));
  await shot("flat");

  // Keyboard: two arrow presses on P keep the focus on P.
  await page.click("#newBtn");
  await handle("Point P").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("focus after keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.slice(0, 30)));
  await page.keyboard.press("c");
  log("after c:", await text("#status"));
};

// Occluder Importance: two configurations, then (on the light run) every
// button, both keyboard handles and every option in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs occluder-importance
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (sel, value) => page.evaluate(([s, v]) => {
    const el = document.querySelector(s);
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [sel, value]);
  const shape = (group, code) => page.click(`[data-shape-group="${group}"] button[data-code="${code}"]`);
  const shotAtTop = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .occluder");
  log("start:", await text("#status"));
  await shotAtTop("start");

  // Configuration 1: opaque pentagon occluders around a wobbling hexagon.
  await setRange("#shadeRange", 100);
  await shape("occluderShape", "pentagon");
  await shape("rotShape", "hexagon");
  await setRange("#sideRange", 80);
  await page.click("#stepBtn");
  log("visible occluders:", await text("#status"));
  await shotAtTop("visible");

  // Configuration 2: occluders the colour of the background, triangle/triangle.
  await setRange("#shadeRange", 0);
  await shape("occluderShape", "triangle");
  await shape("rotShape", "triangle");
  await setRange("#sideRange", 20);
  await page.click("#stepBtn");
  log("hidden occluders:", await text("#status"));
  await shotAtTop("hidden");

  if (!first) return; // the dark run only needs the two configurations

  await page.click("#startBtn");
  log("after Start:", await text("#status"));
  await page.waitForTimeout(240);
  log("while running:", await text("#status"));
  await page.click("#startBtn");
  log("after Stop:", await text("#status"));

  // Two keyboard-only steps on each handle; focus must stay on the board.
  const frameDot = page.locator('#board [aria-label^="Wobble point"]');
  await frameDot.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const frameFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after frame keys:", frameFocus);
  log("after frame keys:", await text("#status"));

  const sideDot = page.locator('#board [aria-label^="Occluder corner"]');
  await sideDot.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const sideFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after side keys:", sideFocus);
  log("after side keys:", await text("#status"));

  // Every button, in the order a player would meet them.
  for (const code of ["triangle", "square", "pentagon", "hexagon"]) await shape("occluderShape", code);
  for (const code of ["triangle", "square", "pentagon", "hexagon"]) await shape("rotShape", code);
  log("after every shape button:", await text("#status"));
  await page.click("#stepBtn");
  await page.click("#startBtn");
  await page.click("#startBtn");

  // Every option in both directions, including values outside its range.
  for (const [sel, lo, hi] of [["#sideRange", 0, 80], ["#delayRange", 0, 105], ["#shadeRange", 0, 105]]) {
    await setRange(sel, -20);
    await setRange(sel, lo);
    await setRange(sel, hi);
    await setRange(sel, 999);
    await setRange(sel, lo);
  }
  log("after every option both ways:", await text("#status"));
  await shotAtTop("largest-then-smallest");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shotAtTop("reset");
};

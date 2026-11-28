// Nagel Line is a demonstration, so this plays two configurations instead of
// a win and a loss. Both end with the claim checked.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nagel-line
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const switches = ["#incircleBtn", "#centroidBtn", "#nagelBtn", "#spiekerBtn",
    "#incircleMBtn", "#centroidMBtn", "#nagelMBtn", "#namesBtn"];
  const top = () => page.evaluate(() => window.scrollTo(0, 0));

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: the applet's starting triangle as it opens.
  await page.click("#checkBtn");
  log("starting triangle:", await text("#status"));
  await top();
  await shot("first");

  // Second configuration: reset, pull C into an obtuse triangle and show every
  // construction, including the two Nagel points.
  await page.click("#newBtn");
  await drag("C", -100, 90);
  for (const id of switches) await page.click(id);
  await page.click("#checkBtn");
  log("obtuse triangle, all switches on:", await text("#status"));
  await top();
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard moves keep focus on the handle; the drawing follows.
  await corner("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every switch in both directions, then check the claim again.
  for (const id of switches) {
    await page.click(id);
    log(`${id} toggled:`, await page.locator(id).getAttribute("aria-pressed"));
  }
  for (const id of [...switches].reverse()) await page.click(id);
  await page.click("#checkBtn");
  log("after all toggles and Check:", await text("#status"));

  // The Reset shortcut works from the board and returns focus to corner A.
  await corner("A").focus();
  await page.keyboard.press("r");
  log("after the r shortcut:", await text("#status"));
  log("focus after reset:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  await top();
  await shot("reset");
};

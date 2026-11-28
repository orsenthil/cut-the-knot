// Napoleon's Relatives: two configurations of the same illustration.
// It has no win or loss, so the scenario shows the ABmCm highlight with names
// on, then a dragged triangle with a different relative triangle highlighted.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon-relative
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);

  /** Drag a corner to a point given in SVG viewBox units. */
  async function drag(name, at) {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const to = await page.evaluate((p) => {
      const svg = document.getElementById("board");
      const q = svg.createSVGPoint();
      q.x = p.x; q.y = p.y;
      const s = q.matrixTransform(svg.getScreenCTM());
      return { x: s.x, y: s.y };
    }, at);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  }

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Configuration 1: the applet's initial ABmCm choice, names shown, corner A
  // moved to a new place. All three relative triangles and A*B*C* stay equal.
  await page.click("#names");
  await drag("A", { x: 330, y: 90 });
  log("first (ABmCm highlighted, names on):", await text("#status"));
  await shot("relative-abmcm");

  // Keyboard alone: two arrow moves; focus must stay on the moved corner.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  if (!/Corner B/.test(focused || "")) throw new Error("focus left corner B after arrow keys");

  // Configuration 2: Reset, choose the third relative triangle, drag C and
  // leave names off, as in the Java applet's starting view.
  await page.click("#resetBtn");
  await page.click("#which2");
  await drag("C", { x: 205, y: 330 });
  log("second (AmBmC highlighted):", await text("#status"));
  await shot("relative-ambmc");

  if (!first) return; // the dark run only needs the two screenshots above

  // Every control, in both directions, in the order a player would press them.
  for (const id of ["which0", "which1", "which2", "which0"]) await page.click(`#${id}`);
  const pressed = await page.evaluate(() =>
    [...document.querySelectorAll(".controls button")].map((b) => b.getAttribute("aria-pressed")).join(","));
  log("highlight buttons after pressing each:", pressed);
  await page.click("#names");
  await page.click("#names");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};

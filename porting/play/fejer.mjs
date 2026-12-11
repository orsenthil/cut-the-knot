// Fejér's Solution: put P at the foot of the altitude from A with the Hint on,
// drag Q and R onto the straight line, use the keyboard, push the picture to
// its edges, then reset. There is nothing to win or lose.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs fejer
export default async ({ page, first, log, shot, text }) => {
  const dot = (name) => page.locator(`circle.geom-handle[aria-label^="${name}"]`);
  const where = (name) => dot(name).evaluate((el) => ({ x: +el.getAttribute("cx"), y: +el.getAttribute("cy") }));
  async function drag(name, x, y) {
    const h = dot(name);
    await h.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const from = await h.boundingBox();
    const b = await page.locator("#board").boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + (b.width * (x + 10)) / 520, b.y + (b.height * (y + 10)) / 370, { steps: 6 });
    await page.mouse.up();
  }
  /* The core is a page global, so the best places can be asked of it. */
  const targets = () => page.evaluate(() => {
    const C = FejerCore;
    let s = C.start();
    s = C.slide(s, "P", C.feet(s)[0]);
    s = Object.assign(s, C.best(s));
    return { P: C.sidePoint(s, "P"), Q: C.sidePoint(s, "Q"), R: C.sidePoint(s, "R") };
  });

  log("initial:", await text("#status"));
  await shot("start");
  await page.check("#hintBox");
  const t = await targets();
  for (const n of ["P", "Q", "R"]) await drag("Point " + n, t[n].x, t[n].y);
  log("after dragging to the altitude feet:", await text("#status"));
  await shot("shortest");
  if (!first) return;

  await dot("Point Q").focus();
  const q0 = await where("Point Q");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  log("keyboard on Q:", JSON.stringify([q0, await where("Point Q")]));
  log("focus:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  log("status:", await text("#status"));
  await dot("Corner A").focus();
  await page.keyboard.press("ArrowRight");
  log("keyboard on A:", JSON.stringify(await where("Corner A")));

  // Past a corner, then an obtuse triangle, then corners at the board's edges.
  await drag("Point R", 70, 300);
  log("R past B:", await text("#status"));
  await drag("Corner A", 150, 215);
  log("obtuse:", await text("#status"));
  await shot("obtuse");
  await drag("Corner A", 600, -20);
  await drag("Corner B", -20, 400);
  await drag("Corner C", 600, 400);
  log("corners at the edges:", await text("#status"));
  await shot("edges");
  await page.uncheck("#hintBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

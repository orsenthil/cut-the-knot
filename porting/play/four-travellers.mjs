// Four Travellers: slide a line parallel to itself, press another line to take
// up the hollow dots, show and hide the names, swing a line near its end, drag
// a corner and the whole triangle, drive handles from the keyboard, reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs four-travellers
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const at = async (x, y) => {
    const b = await board.boundingBox();
    return [b.x + (b.width * x) / 400, b.y + (b.height * y) / 300];
  };
  const dots = () => page.locator("#board .traveller").count();
  const ghosts = () => page.locator("#board .imaginary").count();
  const link = (i) => page.evaluate((i) => {
    const el = document.querySelectorAll("#board .link")[i];
    return {
      x1: +el.getAttribute("x1"), y1: +el.getAttribute("y1"),
      x2: +el.getAttribute("x2"), y2: +el.getAttribute("y2"),
    };
  }, i);
  const handle = (i) => page.evaluate((i) => {
    const el = document.querySelectorAll("#board .geom-handle")[i];
    return { x: +el.getAttribute("cx"), y: +el.getAttribute("cy") };
  }, i);
  const triangle = () => page.evaluate(() => {
    const pts = document.querySelector("#board .road").getAttribute("points").trim().split(/\s+/)
      .map((s) => s.split(",").map(Number));
    const n = pts.length;
    return {
      x: pts.reduce((sum, p) => sum + p[0], 0) / n,
      y: pts.reduce((sum, p) => sum + p[1], 0) / n,
      corners: pts,
    };
  });

  async function drag(from, to, steps = 6) {
    const [sx, sy] = await at(from.x, from.y);
    const [tx, ty] = await at(to.x, to.y);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let k = 1; k <= steps; k++) {
      await page.mouse.move(sx + ((tx - sx) * k) / steps, sy + ((ty - sy) * k) / steps);
    }
    await page.mouse.up();
  }

  await board.evaluate((el) => el.scrollIntoView({ block: "center" }));
  log("opening:", await text("#status"), "travellers:", await dots());
  await shot("opening");

  // Slide line 0 by its middle: it stays parallel to itself.
  let l = await link(0);
  await drag({ x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 },
    { x: (l.x1 + l.x2) / 2 + 40, y: (l.y1 + l.y2) / 2 + 26 });
  log("after sliding line 0:", await text("#status"), "ghosts:", await ghosts());

  // Press another line: the hollow dots become travellers.
  l = await link(1);
  const [px, py] = await at((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2);
  await page.mouse.click(px, py);
  log("after pressing line 1:", await text("#status"), "ghosts:", await ghosts());
  await shot("slid");

  // Names on, then off again.
  await page.check("#namesBox");
  log("names on:", await page.locator("#board .corner-label:visible").count(),
    "corner labels,", await page.locator("#board .traveller-label:visible").count(), "traveller labels");
  await shot("names");
  await page.uncheck("#namesBox");
  log("names off:", await page.locator("#board .corner-label:visible").count(), "corner labels");

  // Swing line 2 from near one of its ends.
  l = await link(2);
  await drag({ x: l.x1 + (l.x2 - l.x1) * 0.05, y: l.y1 + (l.y2 - l.y1) * 0.05 },
    { x: l.x1 + (l.x2 - l.x1) * 0.05 + 30, y: l.y1 + (l.y2 - l.y1) * 0.05 - 40 });
  log("after swinging line 2 near its end:", await text("#status"));

  // Drag corner A (this re-deals the lines), then the whole triangle.
  const A = await handle(0);
  await drag(A, { x: A.x + 24, y: A.y - 18 });
  const tri = await triangle();
  await drag({ x: tri.x, y: tri.y }, { x: tri.x - 20, y: tri.y + 14 });
  log("after corner and triangle drags:", await text("#status"), "travellers:", await dots());
  await shot("moved");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard: the first handle is corner A, the line handles come after.
  await page.locator("#board .geom-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("two key steps on corner A:", await text("#status"));
  await page.locator("#board .line-handle").first().focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowDown");
  log("key steps on a line handle:", await text("#status"));
  log("focus stays:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await shot("keyboard");

  // Reset re-deals the travellers.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "ghosts:", await ghosts());
  await shot("reset");
};

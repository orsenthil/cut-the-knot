// Roussel's theorem: a demo with nothing to win. Names on, corners dragged and
// moved by keyboard, the triangle slid, a very wide shape, a flat one, Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs roussel
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (n) => page.locator(`#board [aria-label^="Corner ${n}"]`);
  const centre = async (loc) => {
    const box = await loc.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, w: box.width };
  };
  const drag = async (from, to) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };
  /* Screen place of a point given in board units. */
  const at = (x, y) => page.evaluate(([x, y]) => {
    const p = new DOMPoint(x, y).matrixTransform(document.getElementById("board").getScreenCTM());
    return { x: p.x, y: p.y };
  }, [x, y]);
  const corner = (n) => handle(n).evaluate((e) => [+e.getAttribute("cx"), +e.getAttribute("cy")]);
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");
  await page.check("#namesBox");
  await shot("names");

  await drag(await centre(handle("A")), await at(130, 90));
  await drag(await centre(handle("B")), await at(540, 330));
  log("A, B dragged:", await corner("A"), await corner("B"), await text("#status"));
  await shot("scalene");
  if (!first) return;

  /* Catching a corner off centre must not make it jump. */
  const before = await corner("C");
  const c = await centre(handle("C"));
  await page.mouse.move(c.x + 8, c.y + 6);
  await page.mouse.down();
  await page.mouse.move(c.x + 9, c.y + 6);
  await page.mouse.up();
  log("C caught off centre moved from", before, "to", await corner("C"), "| target width px", c.w);

  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("two keys on C:", await corner("C"), "| focus:", await focused());
  await page.locator("#board .tri-body").focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("two keys on the triangle:", await corner("A"), "| focus:", await focused());
  const inside = await page.evaluate(() => {
    const pts = document.querySelector("#board .tri-body").getAttribute("points")
      .split(" ").map((s) => s.split(",").map(Number));
    return [0, 1].map((i) => (pts[0][i] + pts[1][i] + pts[2][i]) / 3);
  });
  /* A spot inside the triangle, away from the corners. */
  await drag(await at(...inside), await at(inside[0] + 900, inside[1]));
  log("slid to the right edge:", await corner("A"), await corner("B"), await corner("C"));

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await drag(await centre(handle("A")), await at(330, 250));
  await drag(await centre(handle("B")), await at(560, 400));
  await drag(await centre(handle("C")), await at(40, 380));
  log("wide:", await text("#status"));
  await shot("wide");
  await drag(await centre(handle("A")), await at(300, 390));
  await drag(await centre(handle("B")), await at(560, 390));
  await drag(await centre(handle("C")), await at(40, 390));
  for (const n of ["A", "B", "C"]) log("corner", n, await corner(n));
  await handle("A").focus();
  log("flat or nearly:", await text("#status"));
  await shot("flat");
  await page.uncheck("#namesBox");
  await page.click("#newBtn");
  log("end:", await text("#status"));
};

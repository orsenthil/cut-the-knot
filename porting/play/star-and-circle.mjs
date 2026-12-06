// Star And Circle: a picture with nothing to win. Drag a tip, move another
// with the keyboard alone, switch the sixth circle off and on, break the star
// into a non-convex shape, put two tips on one spot, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs star-and-circle
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const at = (i) => page.evaluate((k) => {
    const h = document.querySelectorAll("#board .geom-handle")[k];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const drag = async (i, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const from = await at(i);
    const a = await client(from.x, from.y), b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
    await idle();
  };

  log("start:", await text("#status"));
  await shot("start");

  await drag(0, { x: 420, y: 250 });
  await page.locator("#board .geom-handle").nth(2).focus();
  for (let k = 0; k < 4; k++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after a drag and keys:", await text("#status"), "| focus:", focus, "|", JSON.stringify(await at(2)));
  log("status class:", await page.getAttribute("#status", "class"));
  await shot("moved");

  await page.uncheck("#sixBox");
  log("sixth circle hidden:", await text("#status"));
  await shot("hidden");
  await page.check("#sixBox");

  await drag(0, { x: 200, y: 230 });
  log("tip pulled inwards:", await text("#status"));
  await shot("inward");

  await drag(0, await at(1));
  log("two tips together:", await text("#status"));
  await shot("coincide");

  if (!first) return;
  await drag(0, { x: 470, y: 10 });
  log("tip in a corner:", await text("#status"));
  await shot("corner");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
};

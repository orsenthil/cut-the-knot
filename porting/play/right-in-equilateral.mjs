// Right Angle in an Equilateral Triangle: a picture, not a game, so there is no
// win or loss. Drag P along the side and past both ends, move it by keyboard,
// work both checkboxes each way and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-in-equilateral
export default async ({ page, first, log, shot, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const p = new DOMPoint(px, py).matrixTransform(document.getElementById("board").getScreenCTM());
    return { x: p.x, y: p.y };
  }, [x, y]);
  const handle = () => page.evaluate(() => {
    const h = document.querySelector("#board .geom-handle");
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });
  const dragTo = async (x) => {
    const from = await handle();
    const a = await client(from.x, from.y);
    const b = await client(x, from.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };

  await page.locator("#stage").scrollIntoViewIfNeeded();
  log("opening:", await text("#status"));
  await shot("opening");

  await dragTo(250);
  log("dragged:", await text("#status"));
  await page.check("#hintBox");
  log("hint on:", await text("#status"));
  await shot("hint");

  await dragTo(-60);
  log("far left:", await text("#status"), JSON.stringify(await handle()));
  await shot("past-b");
  await dragTo(600);
  log("far right:", await text("#status"), JSON.stringify(await handle()));
  await shot("past-a");
  await dragTo(153);
  await shot("at-b");
  await dragTo(347);
  await shot("at-a");

  await page.uncheck("#namesBox");
  await shot("no-names");
  await page.check("#namesBox");
  await page.uncheck("#hintBox");

  await page.click("#resetBtn");
  log("reset:", await text("#status"), JSON.stringify(await handle()));
  const before = await handle();
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  const after = await handle();
  log("keyboard moved P by", (after.x - before.x).toFixed(2), "focus kept:",
    await page.evaluate(() => document.activeElement.classList.contains("geom-handle")));
  await shot("keyboard");
  if (first) {
    log("handle width in px:", await page.evaluate(
      () => document.querySelector("#board .geom-handle").getBoundingClientRect().width));
  }
};

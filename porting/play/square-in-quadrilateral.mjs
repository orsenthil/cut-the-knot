// Square out of a Quadrilateral: a drawing, not a game. Both boxes ticked, a
// dented shape, a crossed one, the square shrunk to a point and nearly so,
// corners far apart, keyboard moves, then Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs square-in-quadrilateral
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (i) => page.locator("#board .geom-handle").nth(i);
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const drag = async (i, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await handle(i).boundingBox();
    const to = await client(x, y);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    await idle();
  };
  const focus = () => page.evaluate(() => document.activeElement.getAttribute("aria-label"));

  log("opening:", await text("#status"));
  await shot("opening");
  await page.check("#hintBox");
  await shot("hint");

  await drag(1, 200, 140);
  log("B dragged in:", await text("#status"));
  await shot("dented");

  await drag(1, 100, 230);
  log("B across:", await text("#status"));
  await shot("crossed");

  // A square walked clockwise: all four tips meet in the middle.
  await drag(0, 120, 45);
  await drag(1, 280, 45);
  await drag(2, 280, 205);
  await drag(3, 120, 205);
  log("square, clockwise:", await text("#status"));
  await shot("collapsed");
  await handle(3).focus();
  await page.keyboard.press("ArrowDown");
  log("one unit off:", await text("#status"));
  log("focus after a key:", await focus());
  await page.keyboard.press("Shift+ArrowDown");
  log("eleven off:", await text("#status"));
  await shot("small");

  await drag(0, -100, -200);
  await drag(1, 600, -200);
  await drag(2, 600, 600);
  await drag(3, -100, 600);
  log("corners at the limits:", await text("#status"));
  await shot("far");

  await drag(0, 200, 120);
  await drag(1, 200, 120);
  await drag(2, 200, 120);
  await drag(3, 200, 120);
  log("all corners together:", await text("#status"));
  await shot("point");

  await page.uncheck("#namesBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
  if (!first) return;
  await handle(0).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after two keys:", await focus());
  log("status:", await text("#status"));
};

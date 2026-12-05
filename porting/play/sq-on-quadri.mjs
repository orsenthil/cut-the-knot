// Squares on a Quadrilateral: a drawing, not a game. Drag corners far (squares
// off the board, a crossed shape), collapse the two segments with the keyboard
// recipe from the maths section, then Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sq-on-quadri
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
  const press = async (i, key, n) => {
    await handle(i).focus();
    for (let k = 0; k < n; k++) await page.keyboard.press(key);
  };

  log("opening:", await text("#status"));
  await shot("opening");

  // The recipe from the maths section.
  await press(1, "Shift+ArrowRight", 12);
  await press(3, "Shift+ArrowLeft", 22);
  await press(3, "ArrowUp", 9);
  log("one unit short:", await text("#status"));
  await press(3, "ArrowUp", 1);
  log("collapsed:", await text("#status"));
  log("focus after keyboard moves:", await focus());
  await shot("collapsed");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  await drag(0, 100, 100);
  await drag(1, 320, 100);
  await drag(2, 320, 280);
  await drag(3, 100, 280);
  log("squares inward:", await text("#status"));
  await shot("inward");

  await drag(1, 100, 100);
  log("A and B together:", await text("#status"));
  await shot("together");

  await drag(0, -100, -200);
  await drag(2, 600, 600);
  log("dragged far:", await text("#status"));
  await shot("far");

  if (!first) return;
  await page.click("#resetBtn");
  await press(0, "ArrowLeft", 2);
  log("focus after two arrow keys:", await focus());
  log("status:", await text("#status"));
};

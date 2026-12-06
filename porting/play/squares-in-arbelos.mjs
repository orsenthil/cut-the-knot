// Squares in Arbelos: a drawing, not a game. Tick every box, push C to both
// limits and the middle, drag it, move it with the keyboard, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs squares-in-arbelos
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const cx = () => page.evaluate(() => Number(document.querySelector("#board .geom-handle").getAttribute("cx")));
  const drag = async (toX, toY = 205) => {
    const a = await client(await cx(), 205);
    const b = await client(toX, toY);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const focus = () => page.evaluate(() =>
    document.activeElement.classList.contains("geom-handle") ? "on C" : "LOST");

  await shot("opening");
  await page.click("#namesBox");
  log("names only:", await text("#status"));
  await shot("names");
  await page.click("#linesBox");
  await page.click("#circlesBox");
  log("all three boxes:", await text("#status"));
  await shot("everything");

  await drag(200, 120); // the middle, with the pointer well off the line
  log("dragged to the middle:", await text("#status"));
  await shot("middle");
  await drag(-100);
  log("dragged past A:", await cx(), await text("#status"));
  await shot("left-limit");
  await drag(900);
  log("dragged past B:", await cx(), await text("#status"));
  await shot("right-limit");

  await page.evaluate(() => document.querySelector("#board .geom-handle").focus());
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  log("two keyboard moves:", await cx(), await focus(), await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  await page.click("#linesBox"); // circles and names without lines
  log("names and circles:", await text("#status"));
  await shot("circles");
  await page.click("#namesBox");
  await page.click("#circlesBox");
  log("all off:", await text("#status"));
  await shot("squares-off-centre");
  await page.click("#resetBtn");
  log("after Reset:", await cx(), await text("#status"));
};

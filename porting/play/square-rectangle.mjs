// Square Rectangle: a picture, not a game. Tick Colorful, push the settings to
// their largest and smallest, slide the dots with mouse and keyboard, Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs square-rectangle
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x) => page.evaluate((px) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.e, y: m.d * 220 + m.f };
  }, x);
  const at = (i) => page.evaluate((n) => Number(document.querySelectorAll("#board .geom-handle")[n].getAttribute("cx")), i);
  const drag = async (i, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const a = await client(await at(i));
    const b = await client(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const where = async () => `A=${await at(0)} B=${await at(1)} U=${await at(2)}`;

  log("opening:", await text("#status"));
  await shot("opening");
  await page.click("#colorBox");
  log("Colorful:", await text("#status"));
  await shot("colorful");

  // The largest rectangle: smallest square, far-left A, far-right U.
  await drag(0, -20);
  await drag(1, 0);
  await drag(2, 640);
  log("longest rectangle:", await where(), await text("#status"));
  await shot("longest");

  // The largest square.
  await drag(1, 640);
  log("largest square:", await where(), await text("#status"));
  await shot("big-square");

  // U back to B: only the square.
  await drag(2, await at(1));
  log("U on B:", await where(), await text("#status"));
  await shot("no-cut");
  await drag(2, 0);
  log("U left of A:", await where(), await text("#status"));

  if (!first) return;

  await page.click("#resetBtn");
  log("after Reset:", await where(), await text("#status"));
  // Keyboard alone: U to a sliver just past AU = 3 AB, then B.
  await page.focus("#board .geom-handle >> nth=2");
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowRight");
  log("keyboard on U:", await where(), await text("#status"));
  log("focus kept:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await page.keyboard.press("Tab");
  await page.focus("#board .geom-handle >> nth=1");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard on B:", await where(), await text("#status"));
  await page.click("#colorBox");
  await page.click("#colorBox");
  await shot("keyboard");
};

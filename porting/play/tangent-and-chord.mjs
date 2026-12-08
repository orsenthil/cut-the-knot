// Tangent and Chord: drag all four handles, use the keyboard on a centre until
// Q lands on (O), tick the hint on and off, and press Reset. This is a demo,
// so the "end" is the finished figure rather than a win or a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-and-chord
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name === "O" || name === "Q" ? "Centre" : "Point"} ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  log("hint disabled at start:", await page.evaluate(() => document.getElementById("hintBox").disabled));
  await shot("start");

  // Four arrow-key steps on O reach the applet's < 1 px "Q is on (O)" test.
  await handle("O").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  log("focus after keyboard:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("finished:", await text("#status"));
  log("hint enabled now:", await page.evaluate(() => !document.getElementById("hintBox").disabled));
  await page.check("#hintBox");
  log("hint on:", await text("#status"));
  await shot("finished-hint");
  if (!first) return; // the dark run only needs the representative state

  await page.uncheck("#hintBox");
  log("hint off:", await text("#status"));
  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await shot("names-off");
  await page.check("#namesBox");
  log("names on again:", await text("#status"));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await drag("A", 28, -18);
  await drag("B", -22, 16);
  log("after dragging A and B:", await text("#status"));
  await shot("dragged-chord");

  await drag("O", -16, -8);
  await drag("Q", 18, 10);
  log("after dragging the centres:", await text("#status"));
  await shot("dragged-centres");

  await handle("Q").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  log("focus after Q keyboard moves:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after Q keyboard moves:", await text("#status"));

  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
  await shot("reset");
};

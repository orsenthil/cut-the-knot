// Grunbaum: drag the dot to both ends of its side and to the middle (where the
// six corners meet in pairs), move it with the keyboard alone, then use both
// buttons. It is a demonstration, so there is no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs grunbaum
export default async ({ page, first, log, shot, text }) => {
  const boardBox = async () => page.locator("#board").boundingBox();
  const toClient = async (x, y) => {
    const b = await boardBox();
    return { x: b.x + (b.width * x) / 400, y: b.y + (b.height * y) / 420 };
  };
  const dot = page.locator("#board .geom-handle");

  async function dragDot(targets) {
    // Bring the dot to mid-viewport first: a previous grab's focus scroll can
    // otherwise leave it under the sticky header, out of pointer reach.
    await dot.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const hb = await dot.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    for (const t of targets) {
      const c = await toClient(t.x, t.y);
      await page.mouse.move(c.x, c.y, { steps: 4 });
    }
    await page.mouse.up();
  }

  log("initial:", await text("#status"));

  // Slide the dot almost to B, then almost to A: the two ends of its side.
  await dragDot([{ x: 360, y: 290 }, { x: 364.5, y: 295 }]);
  log("near B:", await text("#status"));
  await dragDot([{ x: 210, y: 28 }, { x: 208.7, y: 25 }]);
  log("near A:", await text("#status"));

  // To the middle: the six corners meet in pairs at the side midpoints.
  await dragDot([{ x: 286.6, y: 160 }]);
  log("at the middle:", await text("#status"));
  await shot("middle");

  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard alone: the dot moves along the side and keeps the focus.
  await dot.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("after two arrow keys:", await text("#status"));
  log("focus is still on:", await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute
      ? document.activeElement.getAttribute("aria-label") || document.activeElement.tagName
      : String(document.activeElement)));

  // Both buttons, in both directions: halfway, away, halfway, reset.
  await page.click("#halfBtn");
  log("halfway button:", await text("#status"));
  await dragDot([{ x: 230, y: 65 }]);
  log("dragged away:", await text("#status"));
  await page.click("#halfBtn");
  log("halfway again:", await text("#status"));
  await shot("halfway");
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");
};

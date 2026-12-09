// Tri Count: draw segments (drag and tap-tap), meet every refusal, use the
// keyboard, take segments back, finish a board, then try the largest sizes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-count
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const middle = (sel) => page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const point = (i) => page.locator(`circle.pick[data-i="${i}"]`);
  const setSizes = async (n, m) => {
    await page.locator("#nIn").fill(String(n));
    await page.locator("#nIn").dispatchEvent("change");
    await page.locator("#mIn").fill(String(m));
    await page.locator("#mIn").dispatchEvent("change");
  };
  const centre = async (i) => {
    const box = await point(i).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  log("opening:", await status(), "|", await text("#count"));

  // A 6-corner board with 2 inside dots: 9 segments will fit in all.
  await setSizes(6, 2);
  log("6 corners, 2 inside:", await text("#count"));

  // Draw the first segment 0 -> 2 by dragging from one point to the other.
  await middle("#board");
  const from = await centre(0);
  const to = await centre(2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  log("dragged 0->2:", await status());

  // The applet's refusals, by tapping point pairs.
  await point(0).click();
  await point(2).click();
  log("same segment again:", await status());

  await point(1).click();
  await point(4).click();
  log("crossing segment 1->4:", await status());
  await shot("refusal");

  await point(0).click();
  await point(1).click();
  log("a polygon side 0->1:", await status());

  // Keyboard alone: focus point 0, pick it with Enter, step to another point
  // with the arrow keys (whichever direction has one) and join to it.
  await point(0).focus();
  await page.keyboard.press("Enter");
  const atStart = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
    await page.keyboard.press(key);
    const now = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    if (now !== atStart) break;
  }
  const focusedAfterArrows = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  await page.keyboard.press("Enter");
  const focusedAfterJoin = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  log("keyboard join:", await status());
  log("focus after arrows:", focusedAfterArrows);
  log("focus after the join:", focusedAfterJoin);

  // Take back everything drawn; the button switches itself off at zero.
  while (!(await page.isDisabled("#takeBtn"))) {
    await page.click("#takeBtn");
  }
  log("after taking back:", await status(), "| Take back disabled:", String(await page.isDisabled("#takeBtn")));

  if (!first) {
    // The dark run only needs the finished board below.
    await setSizes(4, 0);
    await point(0).click();
    await point(2).click();
    log("finished:", await status());
    await shot("win");
    return;
  }

  // Finish the smallest board: a quadrilateral needs its one diagonal.
  await setSizes(4, 0);
  await point(0).click();
  await point(2).click();
  log("finished 4 corners, 0 inside:", await status());
  await point(1).click();
  await point(3).click();
  log("after finishing, another segment 1->3:", await status());
  await middle("#board");
  await shot("win");

  // Take back reopens a finished board.
  await page.click("#takeBtn");
  log("took back the diagonal:", await status());

  // Largest sizes, then out-of-range values clamp like the applet's spinners.
  await setSizes(40, 20);
  log("largest 40 corners, 20 inside:", await text("#count"));
  await middle("#board");
  await shot("largest");
  await page.locator("#nIn").fill("999");
  await page.locator("#nIn").dispatchEvent("change");
  log("corners after typing 999:", await page.locator("#nIn").inputValue());
  await page.locator("#mIn").fill("-3");
  await page.locator("#mIn").dispatchEvent("change");
  log("inside dots after typing -3:", await page.locator("#mIn").inputValue(), "|", await text("#count"));

  // Reset restores the same sizes with a fresh set of dots.
  await setSizes(5, 2);
  await point(0).click();
  await point(2).click();
  log("one segment on the default board:", await status());
  await page.click("#resetBtn");
  log("after Reset:", await status(), "|", await text("#count"));
};

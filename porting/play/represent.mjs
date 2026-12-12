// Represent: build a block of coins up to N-1, then get stuck with coins
// spread out. This is a demo, so there is no win or loss; the status line and
// its "done" class are the end of a play.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs represent
export default async ({ page, first, log, shot, idle, text }) => {
  const dot = (i) => page.locator("#board .dot").nth(i);
  const dotCentre = async (i) => {
    const box = await dot(i).boundingBox();
    if (!box) throw new Error("no dot " + i);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  /* Drag from one dot to another. The applet chooses the end once the cursor
     has left the start; moving in steps keeps that choice on the target. */
  const drag = async (from, to) => {
    const a = await dotCentre(from);
    const b = await dotCentre(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const active = () => page.evaluate(() => {
    const el = document.activeElement;
    return el ? (el.getAttribute("aria-label") || el.id || el.tagName) : "";
  });

  await idle("#board .dot");
  log("start:", await text("#status"));

  // The page's own picture: the star and (with Hint) the loop.
  await page.check("#hintBox");
  log("with the loop shown:", await text("#status"));
  await shot("loop-shown");

  // Fill a block: 1, then 2..7 by extending it from the far end.
  await drag(0, 1);
  for (let k = 2; k <= 7; k++) await drag((k + 1) % 8, k);
  log("after filling 1..7:", await text("#status"));
  const goalClass = await page.getAttribute("#status", "class");
  if (!/done/.test(goalClass)) throw new Error("the N-1 position should end the play: " + goalClass);
  await shot("goal");

  // A dead end: coins on every other dot of the 8-loop.
  await page.click("#resetBtn");
  await drag(1, 0);
  await drag(1, 2);
  await drag(3, 4);
  await drag(5, 6);
  log("stuck:", await text("#status"));
  const stuckText = await text("#status");
  if (!/No more moves/.test(stuckText)) throw new Error("expected a dead end: " + stuckText);
  await shot("stuck");

  // The largest options: nothing may overlap at phone width.
  for (let i = 0; i < 20; i++) await page.click("#nUp");
  for (let i = 0; i < 20; i++) await page.click("#qUp");
  log("largest N and Q:", await text("#nVal") + " " + await text("#qVal"));
  await shot("largest");
  if ((await text("#nVal")) !== "17" || (await text("#qVal")) !== "16") {
    throw new Error("the steppers should stop at N = 17, Q = 16");
  }

  if (!first) return; // the dark run only needs the screenshots

  // Every control in both directions, following the applet's coupling.
  await page.click("#resetBtn");
  for (let i = 0; i < 20; i++) await page.click("#nDown");
  const low = await text("#nVal") + "/" + await text("#qVal");
  log("N pulled all the way down:", low);
  if (low !== "3/2") throw new Error("N = 3 should pull Q down to 2: " + low);
  await page.click("#qUp");
  log("Q up pushes N up:", await text("#nVal") + "/" + await text("#qVal"));
  await page.click("#qDown");
  await page.click("#qDown");
  await page.click("#qDown");
  log("Q down:", await text("#nVal") + "/" + await text("#qVal"));
  await page.click("#nUp");
  log("N up:", await text("#nVal") + "/" + await text("#qVal"));
  await page.uncheck("#hintBox");
  await page.check("#hintBox");
  await page.uncheck("#hintBox");
  log("hint off and on and off:", await page.isChecked("#hintBox"));
  await page.click("#resetBtn");
  log("back at:", await text("#symbol"));

  // Two moves with the keyboard alone, then focus must still be on the board.
  const tabToDot = async () => {
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      const cls = await page.evaluate(() => (document.activeElement && document.activeElement.getAttribute("class")) || "");
      if (/\bdot\b/.test(cls)) return active();
    }
    throw new Error("Tab never reached a dot");
  };
  log("keyboard: first dot:", await tabToDot());
  await page.keyboard.press("Enter");
  log("keyboard: picked:", await text("#status"));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  log("keyboard: after the first coin:", await text("#status"));
  log("keyboard: focus is:", await active());
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  log("keyboard: after the second coin:", await text("#status"));
  log("keyboard: focus is:", await active());
  await shot("keyboard");
};

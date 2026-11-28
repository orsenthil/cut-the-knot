// Four Hinged Squares: an illustration, so "explore" is the win and returning
// the handles to the opening figure is the dead end.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs prettiest-four-squares
export default async ({ page, first, log, shot, text }) => {
  const handles = page.locator('#board circle[role="button"]');
  const toScreen = (x, y) => page.evaluate(([bx, by]) => {
    const svg = document.getElementById("board");
    const pt = svg.createSVGPoint();
    pt.x = bx;
    pt.y = by;
    const q = pt.matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y };
  }, [x, y]);
  const handlePoint = (i) => page.evaluate((n) => {
    const h = document.querySelectorAll('#board circle[role="button"]')[n];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const dragTo = async (i, x, y) => {
    const from = await handlePoint(i);
    const a = await toScreen(from.x, from.y);
    const b = await toScreen(x, y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 });
    await page.mouse.up();
  };

  log("opening:", await text("#status"));
  const names = page.locator("#namesBtn");
  await names.click();
  log("names on:", await text("#status"));
  await names.click();
  log("names off:", await text("#status"));

  // Make A, B and C exactly level by dragging B to A's height in board units.
  const A = await handlePoint(0);
  const B = await handlePoint(1);
  await dragTo(1, B.x, A.y);
  log("level hinges:", await text("#status"));
  await shot("hinged");

  // Keyboard alone: two arrows, with focus checked after each redraw.
  await handles.nth(1).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  const focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  log("focus after arrow keys:", focus);
  log("after keyboard:", await text("#status"));

  const hint = page.locator("#hintBtn");
  log("hint enabled:", await hint.isEnabled());
  await hint.click();
  log("hint on:", await text("#status"));
  await shot("hint");
  await hint.click();
  log("hint off:", await text("#status"));

  // Drag each outer handle: the other one follows its height.
  await dragTo(0, A.x + 20, A.y - 25);
  const movedA = await handlePoint(0), movedC = await handlePoint(2);
  log("after dragging A:", (await text("#status")), "A.y/C.y", movedA.y.toFixed(1), movedC.y.toFixed(1));
  await dragTo(2, movedC.x - 25, movedA.y);
  log("after dragging C:", await text("#status"));

  const reset = page.locator("#resetBtn");
  await reset.click();
  log("after reset:", await text("#status"));
  await reset.click();
  log("after a second reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run already pressed every control

  // The applet's quirk: B outside the span still lights the hint, but the
  // 2-to-1 relation fails. The status line has to say so.
  const A2 = await handlePoint(0);
  await dragTo(1, A2.x - 60, A2.y);
  log("B outside the span:", await text("#status"));
  log("hint still enabled:", await hint.isEnabled());
  await shot("outside");
};

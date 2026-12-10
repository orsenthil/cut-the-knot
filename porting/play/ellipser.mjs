// Ellipser: slide the rod to trace the curve, move P to change it, use the
// keyboard on P, then clear the trail, toggle the guide both ways and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ellipser
export default async ({ page, first, log, shot, text }) => {
  const boardBox = async () => page.locator("#board").boundingBox();
  const toClient = async (x, y) => {
    const b = await boardBox();
    return { x: b.x + (b.width * x) / 400, y: b.y + (b.height * y) / 350 };
  };
  const handlePoint = async (prefix) =>
    page.evaluate((pre) => {
      const el = document.querySelector(`circle[aria-label^="${pre}"]`);
      return { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) };
    }, prefix);

  async function dragHandle(prefix, targets) {
    const h = page.locator(`circle[aria-label^="${prefix}"]`);
    // Bring the dot to mid-viewport first: a previous grab's focus scroll
    // can otherwise leave it under the sticky header, out of pointer reach.
    await h.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const hb = await h.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    for (const t of targets) {
      const c = await toClient(t.x, t.y);
      await page.mouse.move(c.x, c.y, { steps: 4 });
    }
    await page.mouse.up();
  }

  log("initial:", await text("#status"));

  // Turn the guide on and slide end A left along its track, tracing the curve.
  await page.click("#guideBtn");
  log("guide on, pressed:", await page.getAttribute("#guideBtn", "aria-pressed"));
  const aTargets = [];
  for (let x = 250; x >= 130; x -= 10) aTargets.push({ x, y: 195 });
  await dragHandle("End A", aTargets);
  log("after sliding A:", await text("#status"));

  // Slide end B down its track as well.
  await dragHandle("End B", [{ x: 200, y: 120 }, { x: 200, y: 160 }, { x: 200, y: 210 }]);
  log("after sliding B:", await text("#status"));

  // Move the drawing point to about a quarter of the way along the rod.
  const before = {
    A: await handlePoint("End A"),
    B: await handlePoint("End B"),
    P: await handlePoint("Drawing point"),
  };
  const quarter = {
    x: Math.trunc(before.A.x + (before.B.x - before.A.x) / 4),
    y: Math.trunc(before.A.y + (before.B.y - before.A.y) / 4),
  };
  await dragHandle("Drawing point", [quarter]);
  const afterP = await handlePoint("Drawing point");
  log("P moved to quarter point:", JSON.stringify({ from: before.P, to: afterP, quarter }));
  log("after moving P:", await text("#status"));

  // Slide A back right so the new, wider ellipse is traced.
  const back = [];
  for (let x = 140; x <= 260; x += 10) back.push({ x, y: 195 });
  await dragHandle("End A", back);
  log("after sliding back (done expected):", await text("#status"));
  await shot("traced");
  if (!first) return;

  // Keyboard alone on A: ArrowUp leaves its track (no move), ArrowLeft slides it.
  const aHandle = page.locator('circle[aria-label^="End A"]');
  await aHandle.focus();
  const aBefore = await handlePoint("End A");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  const aAfter = await handlePoint("End A");
  log("keyboard on A:", JSON.stringify({ aBefore, aAfter }));

  // Keyboard alone: focus P and move it with the arrow keys, twice.
  const pHandle = page.locator('circle[aria-label^="Drawing point"]');
  await pHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el && el.getAttribute ? el.getAttribute("aria-label") : String(el);
  });
  log("keyboard on P, focus now:", focused);
  log("after keyboard moves:", await text("#status"));
  await shot("keyboard");

  // Guide off and on again, then clear the trail.
  await page.click("#guideBtn");
  log("guide off, pressed:", await page.getAttribute("#guideBtn", "aria-pressed"));
  await page.click("#guideBtn");
  log("guide on again, pressed:", await page.getAttribute("#guideBtn", "aria-pressed"));
  await page.click("#clearBtn");
  log("after clear:", await text("#status"));
  await shot("cleared");

  // Reset restores the opening picture (a circle yet to be traced).
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};

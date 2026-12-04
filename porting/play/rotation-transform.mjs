// Product of Rotations: a demonstration, so the scenario walks through every
// control: the hint, the path, the half-way shape, dragging and arrow keys,
// the angle buttons up to a slide and past it, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rotation-transform
export default async ({ page, first, log, shot, text }) => {
  const must = (cond, what) => { if (!cond) throw new Error(what); };
  const focusName = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
  const shape = () => page.getAttribute("#board .original", "points");

  await page.check("#hintBox");
  await page.check("#rotationsBox");
  await page.check("#middleBox");
  log("everything shown:", await text("#status"));
  await page.locator("#stage").scrollIntoViewIfNeeded();
  await shot("hint");

  // Keyboard alone: a corner, then the whole shape; focus must stay put.
  const corner = page.locator("#board circle.corner-handle").nth(0);
  await corner.focus();
  const before = await shape();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  must(/Corner 1/.test(await focusName()), "focus left the corner");
  must((await shape()) !== before, "the corner did not move");
  await page.locator("#board .original").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowLeft");
  must(/whole shape/.test(await focusName()), "focus left the shape");
  log("after keyboard moves:", await text("#status"));

  // Pointer: drag a corner, and slide the whole shape.
  const box = await corner.boundingBox();
  log("corner target:", `${box.width.toFixed(0)}px`);
  const was = await shape();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 25, box.y - 15, { steps: 5 });
  await page.mouse.up();
  log("after dragging a corner:", await text("#status"), (await shape()) !== was ? "(moved)" : "(covered by another corner)");

  // Change angles: reach a slide (45 + 100 + 215 = 360), then one degree less.
  await page.check('input[value="angles"]');
  const press = (which, delta, times = 1) =>
    page.locator(`button[data-which="${which}"][data-delta="${delta}"]`).click({ clickCount: 1 })
      .then(() => (times > 1 ? press(which, delta, times - 1) : null));
  await press("beta", 15, 14);
  await press("beta", 1, 5);
  must((await text("#betaOut")) === "315°", "beta should be 315: " + (await text("#betaOut")));
  must(/plain slide/.test(await text("#status")), "360 should be a slide");
  log("sum 360:", await text("#status"));
  await shot("slide");
  await press("beta", -1);
  must(/one turn of 359/.test(await text("#status")), "359 should be a rotation");
  log("sum 359:", await text("#status"));
  await shot("far");

  // The largest and a negative setting, by keyboard.
  const plus = page.locator('button[data-which="alpha"][data-delta="15"]');
  await plus.focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press("Enter");
  must((await text("#alphaOut")) === "495°", "alpha after 30 presses: " + (await text("#alphaOut")));
  must(/Raise the angle at P/.test(await focusName()), "focus left the button");
  const minus = page.locator('button[data-which="alpha"][data-delta="-15"]');
  await minus.focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press("Space");
  log("alpha negative:", await text("#alphaOut"), "|", await text("#status"));

  // Holding a button repeats it.
  const held = page.locator('button[data-which="alpha"][data-delta="1"]');
  await held.scrollIntoViewIfNeeded();
  const h = await held.boundingBox();
  const from = await text("#alphaOut");
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const to = await text("#alphaOut");
  await page.waitForTimeout(300);
  must(to === (await text("#alphaOut")), "the repeat did not stop on release");
  log("held +1:", from, "->", to);

  await page.uncheck("#hintBox");
  await page.uncheck("#rotationsBox");
  await page.uncheck("#middleBox");
  await page.check('input[value="drag"]');
  must(await page.locator('#angles button').first().isDisabled(), "angles should be off under Drag cursor");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  must(/45° about P, then 100°/.test(await text("#status")), "reset did not restore the angles");
  await page.locator("#stage").scrollIntoViewIfNeeded();
  await shot("reset");

  if (!first) {
    await page.check('input[value="angles"]');
    await page.check("#hintBox");
    await page.locator("#newBtn").scrollIntoViewIfNeeded();
    await shot("angles");
  }
};

// Riemann Sums: every height rule, both ends of the slider, a handle dragged
// and then moved with the keyboard, a point added on the curve, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs integration
export default async ({ page, first, log, shot, text }) => {
  const status = async () => (await text("#status")).replace(/\s+/g, " ");
  log("start:", await status());
  await shot("start");

  // Every height rule in turn (Random is the applet's default).
  for (const method of ["left", "right", "midpoint", "lower", "upper", "random"]) {
    await page.check(`input[name="method"][value="${method}"]`);
    log(method + ":", await status());
  }
  await shot("random");

  // The interval slider at both ends of its range.
  await page.fill("#intervals", "1");
  await page.dispatchEvent("#intervals", "input");
  log("one interval:", await status());
  await page.fill("#intervals", "110");
  await page.dispatchEvent("#intervals", "input");
  log("110 intervals:", await status());
  await shot("many");

  // Show integral both ways.
  await page.check("#showIntegral");
  log("with integral:", await status());
  await shot("integral");
  await page.uncheck("#showIntegral");

  // A new random sample: the first rectangle's height changes.
  await page.check('input[name="method"][value="random"]');
  const before = await page.getAttribute("#board .rect", "height");
  await page.click("#rerollBtn");
  const after = await page.getAttribute("#board .rect", "height");
  log("new sample changed the first rectangle:", before !== after);

  // Drag control point 1 down, then push it back up with the keyboard.
  const handle = page.locator('#board .geom-handle[data-i="0"]');
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60, { steps: 5 });
  await page.mouse.up();
  log("after dragging point 1 down:", await status());
  await shot("dragged");
  await handle.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowUp");
  log("after 12 x ArrowUp on point 1:", await status());
  await shot("keyed");

  // A press on the curve adds a control point there (the applet's CloseEnough).
  const before2 = await page.locator("#board .geom-handle:visible").count();
  const board = await page.locator("#board").boundingBox();
  await page.mouse.click(board.x + (300 / 600) * board.width, board.y + (142 / 380) * board.height);
  const after2 = await page.locator("#board .geom-handle:visible").count();
  log("pressing the curve added a point:", before2, "->", after2);

  // Reset puts the 11 points and the defaults back.
  await page.click("#newBtn");
  log("after Reset:", await status());
  log("handles after Reset:", await page.locator("#board .geom-handle:visible").count());
  await shot("reset");

  if (!first) return; // the dark run only needs the screenshots above
  await page.fill("#intervals", "20");
  await page.dispatchEvent("#intervals", "input");
  await page.check('input[name="method"][value="midpoint"]');
  await page.check("#showIntegral");
  await shot("midpoint");
};

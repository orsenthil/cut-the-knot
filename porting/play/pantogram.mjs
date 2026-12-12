// Pantogram: drag the pencils with the trace on, check the claims, then fold
// the linkage by pulling joint D past the pivot A.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pantogram
export default async ({ page, first, log, shot, idle, text }) => {
  const joint = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await joint(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Trace both pencils while B travels around a little loop: C's trail is
  // the same loop, scaled about A.
  await page.click("#traceBtn");
  const loop = [[26, 0], [18, 18], [0, 26], [-18, 18], [-26, 0], [-18, -18], [0, -26], [18, -18]];
  for (const [dx, dy] of loop) await drag("Pencil B", dx, dy);
  await drag("Pencil C", 18, 12);
  log("after dragging B and C:", await text("#status"));
  await shot("traced");

  if (!first) return; // the dark run only needs the screenshot above

  await page.click("#checkBtn");
  log("after Check the claims:", await text("#status"));
  await shot("checked");

  // Every button, in a player's order: names twice, trace twice, reset.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#traceBtn");
  await page.click("#traceBtn");

  // Two arrow keys keep the focus on the same joint.
  await joint("Pencil B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Fold the linkage: reset, then drag D past A, where the ratios can stop
  // agreeing (the applet allows the same fold).
  await page.click("#newBtn");
  await drag("Joint D", -42, 65);
  log("after dragging D past A:", await text("#status"));
  await shot("folded");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};

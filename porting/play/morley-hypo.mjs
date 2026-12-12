// Morley Hypo: a demo, so "done" is the end. Walk the options at their largest, drag and key the dots.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs morley-hypo
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (n) => page.locator(`#board [aria-label^="Turn ${n} on"]`);
  const drag = async (n, dx, dy) => {
    const box = await handle(n).boundingBox();
    if (!box) throw new Error(`no handle for turn ${n}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  const visibleCurves = () => page.locator("#board path.curve").evaluateAll((n) => n.filter((e) => e.style.display !== "none").length);

  await idle("#board .geom-handle");
  log("opening:", await text("#status"), "| curves:", await visibleCurves());

  // The largest options: 9 cusps and 5 turns, 32 curves.
  await page.check('input[name="cusps"][value="9"]');
  await page.check('input[name="turns"][value="5"]');
  await drag(2, 10, -14);
  await drag(5, -12, 8);
  log("9 cusps, 5 turns:", await text("#status"), "| curves:", await visibleCurves());
  await shot("nine-cusps-five-turns");

  if (!first) return; // the dark run only needs the screenshot above

  // Both directions: fewer cusps cut the turns back; the extra turns come back as new dots.
  await page.check('input[name="cusps"][value="4"]');
  log("back to 4 cusps:", await text("#status"), "| curves:", await visibleCurves(),
    "| 3rd turn disabled:", await page.locator('input[name="turns"][value="3"]').isDisabled());
  await page.check('input[name="cusps"][value="6"]');
  await page.check('input[name="turns"][value="3"]');
  log("6 cusps, 3 turns:", await text("#status"), "| curves:", await visibleCurves());
  await page.check('input[name="turns"][value="1"]');
  log("one turn:", await text("#status"), "| curves:", await visibleCurves());

  // Keyboard alone: two arrow presses, focus stays on the same dot.
  await handle(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"), "| 4 cusps checked:", await page.locator('input[name="cusps"][value="4"]').isChecked());
  await shot("reset");
};

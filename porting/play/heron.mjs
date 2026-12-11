// Heron's Problem: a demonstration with no win or loss. Slide every handle to
// an extreme, toggle the mirror lines both ways, walk C onto the shortest
// point with the keyboard, then press Shortest point and Reset in turn.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs heron
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (target, dx, dy) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const focused = () =>
    page.evaluate(() => (document.activeElement && document.activeElement.getAttribute("aria-label")) || "");

  await idle('#board [aria-label^="Point A"]');
  log("start:", await text("#status"));

  // Every handle to an extreme: A to the top left corner, B down onto the
  // line, C to the left end.
  await drag(handle("Point A"), -300, -200);
  await drag(handle("Point B"), 200, 200);
  await drag(handle("Point C"), -300, 0);
  log("extremes:", await text("#status"));

  // The mirror lines off and on again.
  await page.uncheck("#helperBox");
  log("mirror lines hidden:", await page.isChecked("#helperBox"));
  await page.check("#helperBox");
  log("mirror lines shown:", await page.isChecked("#helperBox"));

  // Keyboard alone: C walks right towards the crossing point.
  await handle("Point C").focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowLeft");
  log("focus after keyboard moves:", await focused());
  log("after walking C:", await text("#status"));
  await shot("walked");
  if (!first) return;

  // The hint button puts C exactly on the crossing point.
  await page.click("#shortestBtn");
  log("shortest point:", await text("#status"));
  await shot("shortest");

  // Reset, then a lopsided picture: A nearly on the line, B high up.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await drag(handle("Point A"), -80, 120);
  await drag(handle("Point B"), 120, -200);
  await drag(handle("Point C"), 40, 0);
  await handle("Point A").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  log("focus after keyboard on A:", await focused());
  log("lopsided:", await text("#status"));
  await shot("lopsided");

  // Shortest point again, then Reset again: both buttons in both states.
  await page.click("#shortestBtn");
  log("shortest again:", await text("#status"));
  await page.click("#resetBtn");
  log("reset again:", await text("#status"));
  await shot("reset");
};

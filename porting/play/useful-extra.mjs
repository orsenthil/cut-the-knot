// Useful Extra: a drawing, not a game. Drag M to a new place with the names
// shown, then reset, turn the extra construction on and drag N.  Finally the
// boxes are toggled both ways and P is moved with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs useful-extra
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const selectorFor = (which) => `circle[aria-label^="Point ${which},"]`;

  const handlePos = (which) => page.evaluate((sel) => {
    const h = document.querySelector(sel);
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, selectorFor(which));

  const drag = async (which, to) => {
    const from = await handlePos(which);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 16 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: names on, M dragged down its circle.
  await page.check("#names");
  await drag("M", { x: 55, y: 230 });
  log("configuration 1:", await text("#status"));
  await shot("dragged");

  // Configuration 2: reset, extra construction on, N dragged.
  await page.click("#resetBtn");
  await page.check("#extra");
  await drag("N", { x: 285, y: 345 });
  log("configuration 2:", await text("#status"));
  await shot("extra");

  // Toggle both boxes off and on again, and move P with the keyboard alone.
  await page.click("#extra");
  await page.click("#extra");
  await page.click("#names");
  await page.click("#names");
  const before = await handlePos("P");
  await page.focus(selectorFor("P"));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const after = await handlePos("P");
  await idle();
  log("keyboard moved P:", before.x !== after.x || before.y !== after.y);
  log("focus stays on P:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));
  log("after keyboard:", await text("#status"));

  if (!first) return;
  await page.click("#extra");
  await page.click("#names");
  await page.click("#resetBtn");
  log("reset status:", await text("#status"));
};

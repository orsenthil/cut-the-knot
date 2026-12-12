// Reversed Walk is an illustration: there is no win or loss, so this explores
// every control instead - drag each point, run a walk, toggle the names, use
// the keyboard, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs reversed-walk
export default async ({ page, first, log, shot, idle, text }) => {
  const centre = (prefix) =>
    page.evaluate((p) => {
      const h = [...document.querySelectorAll("#board .geom-handle")].find((n) =>
        (n.getAttribute("aria-label") || "").startsWith(p));
      const r = h.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, prefix);

  const drag = async (prefix, dx, dy) => {
    const c = await centre(prefix);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + dx, c.y + dy, { steps: 10 });
    await page.mouse.up();
    await idle();
  };

  const waitDone = () =>
    page.waitForFunction(() => document.querySelector("#status").classList.contains("done"), null, { timeout: 20000 });

  await shot("start");

  // B four or so squares left: the walk gets shorter.
  await drag("Point B", -52, 0);
  log("after dragging B:", await text("#status"));
  await shot("b-moved");

  // One walk: blue from A, red undoing it from B.
  await page.click("#oneBtn");
  await waitDone();
  log("after one walk:", await text("#status"));
  await shot("walk-done");

  if (!first) return; // the dark run only needs the screenshots above

  // Show names on, then off again.
  await page.check("#namesBox");
  await shot("names-on");
  await page.uncheck("#namesBox");

  // Keyboard: focus A and move it one square up and one right.
  await page.focus('[aria-label^="Point A"]');
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  log("A after arrow keys:", await page.evaluate(() => document.querySelector('[aria-label^="Point A"]').getAttribute("aria-label")));
  await shot("a-keyboard");

  // Every scale handle in both directions: X narrower then wider, Y shorter
  // then taller, and O moved.
  await drag("Point X", -40, 0);
  log("after narrowing X:", await text("#status"));
  await drag("Point X", 40, 0);
  await drag("Point Y", 0, 20);
  log("after shortening Y:", await text("#status"));
  await drag("Point Y", 0, -20);
  await drag("Point O", 18, 0);

  // A second walk, then back to the start.
  await page.click("#oneBtn");
  await waitDone();
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};

// Six Points, Three Lines: a drawing, not a game. Drag a point and a line,
// line the three points up, make two lines parallel, and use the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs six-points-three-lines
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const drag = async (from, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const a = await client(...from);
    const b = await client(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
    await idle();
  };
  const where = (selector, i) => page.evaluate(([s, n]) => {
    const h = document.querySelectorAll(s)[n];
    return [Number(h.getAttribute("cx")), Number(h.getAttribute("cy"))];
  }, [selector, i]);
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.closest && el.closest("#board")
      ? `on the board: ${el.getAttribute("aria-label")}` : `LOST (${el && el.tagName})`;
  });

  log("at the start:", await text("#status"));
  await shot("start");
  await page.click("#namesBox");
  await page.click("#lineUpBtn");
  log("names on, lined up:", await text("#status"));
  await shot("lined-up");
  if (!first) return; // the dark run only needs the screenshots above

  const a0 = await where("#board .geom-handle", 0);
  await drag(a0, [a0[0] + 30, a0[1] - 90]);
  log("A0 dragged:", await text("#status"), JSON.stringify(await where("#board .geom-handle", 0)));
  await page.click("#resetBtn");
  // Slide line a2 by its body, then turn a1 by its right-hand ring.
  await drag([420, 280.4], [420, 330]);
  log("a2 slid:", await text("#status"), await focus());
  await shot("slid");
  const end = await where("#board .line-end", 3);
  await drag(end, [end[0], end[1] + 130]);
  log("a1 turned:", await text("#status"), JSON.stringify(await where("#board .line-end", 3)));
  await shot("turned");

  // Turn a1 until it is nearly parallel to a2 (slope 204/500), below it.
  await page.click("#resetBtn");
  await drag(await where("#board .line-end", 3), [490, 403]);
  await drag(await where("#board .line-end", 2), [10, 209]);
  log("near parallel:", await text("#status"));
  await shot("near-parallel");
  // And right on top of a2.
  await page.click("#resetBtn");
  await drag(await where("#board .line-end", 3), [490, 309]);
  await drag(await where("#board .line-end", 2), [10, 113]);
  log("a1 almost on a2:", await text("#status"));

  await page.click("#resetBtn");
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  log("after two arrows on A0:", await text("#status"), await focus(), JSON.stringify(await where("#board .geom-handle", 0)));
  await page.focus("#board .line-end");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  log("after arrows on an end:", await text("#status"), await focus());
  await page.focus("#board .grab");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  log("after arrows on a line:", await text("#status"), await focus());
  await shot("keyboard");
  await page.click("#lineUpBtn");
  log("lined up from there:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};

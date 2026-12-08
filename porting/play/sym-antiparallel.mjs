// Symmedian and Antiparallel: a drawing, not a game. Slide T along the symmedian,
// drag every corner (to equal sides and to a flat triangle), use the keyboard,
// untick the names, and Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sym-antiparallel
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const drag = async (i, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const a = await client(...Object.values(await handlePos(i))), b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  // handles: 0 = A, 1 = B, 2 = C, 3 = T
  log("at the start:", await text("#status"));
  await shot("start");
  await drag(3, { x: 220, y: 100 });
  log("T slid along the symmedian:", await text("#status"));
  await drag(2, { x: 200, y: 40 });
  await drag(0, { x: 100, y: 230 });
  await drag(1, { x: 300, y: 230 });
  log("C above the middle of AB (CA = CB):", await text("#status"));
  await shot("isosceles");
  if (!first) return; // the dark run only needs the screenshots above

  await drag(2, { x: 380, y: 80 });
  log("C pulled far to the right:", await text("#status"));
  await shot("skew");
  await drag(2, { x: 200, y: 230 });
  log("flat:", await text("#status"));
  await shot("flat");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus after two arrow-key moves:", await focus());
  log("status after the keyboard moves:", await text("#status"));
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  await shot("plain");
};

// Straight Lines In Circle: a drawing, not a game. Slide A along its line with the
// trace on, then turn a line, show the hint, and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs straight-lines-in-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const pos = (i) => page.evaluate((idx) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  // Handles in creation order: O, X, Y, A, B, P.
  const drag = async (i, to) => {
    const from = await pos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };

  log("at the start:", await text("#status"));
  await page.click("#trace");
  await drag(3, { x: 230, y: 190 });           // slide A to the right
  log("after sliding A:", await text("#status"));
  await shot("trace");

  // Keyboard: focus B and nudge it; the focus must stay on B.
  await page.focus("#board .geom-handle:nth-of-type(5)").catch(() => {});
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");

  await page.click("#hint");
  await drag(2, { x: 60, y: 60 });             // turn the second line (Y)
  await drag(5, { x: 250, y: 120 });           // move P round the circle
  log("hint, turned line, moved P:", await text("#status"));
  await shot("hint");

  if (!first) return;
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

// Vecten Points: a drawing, not a game. Drag the triangle to a new shape,
// flip a corner across the opposite side so the squares point inward, move
// a corner with the keyboard alone, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vecten-points
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, to) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };

  log("at start:", await text("#status"));
  await shot("start");

  // Configuration 1: a scalene triangle, squares still outward.
  await drag(1, { x: 370, y: 300 });
  await drag(2, { x: 300, y: 110 });
  log("scalene outward:", await text("#status"));
  await shot("outward");

  // Configuration 2: drag C across AB; the squares flip inward.
  await drag(2, { x: 260, y: 340 });
  log("flipped inward:", await text("#status"));
  await shot("inward");

  // Keyboard alone: focus corner A and move it twice with arrow keys.
  await page.evaluate(() => {
    document.querySelectorAll("#board .geom-handle")[0].focus();
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await idle();
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.classList.contains("geom-handle"));
  log("keyboard move, focus still on a handle:", focused, "-", await text("#status"));
  await shot("keyboard");

  if (!first) return;
  await page.click("#resetBtn");
  await idle();
  log("after reset:", await text("#status"));
  await shot("reset");
};

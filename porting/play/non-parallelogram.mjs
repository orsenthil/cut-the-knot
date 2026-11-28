// Non Parallelogram: a drawing with two configurations, not a win or a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs non-parallelogram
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

  // Configuration 1: the special position D at the midpoint of BC. The
  // statement marks show the equal sides and angles; the shape is now a
  // parallelogram.
  await page.click("#statement");
  await drag(3, { x: 240, y: 250 }); // D
  log("configuration 1 (D at midpoint):", await text("#status"));
  await shot("parallelogram");

  if (!first) return;

  // Configuration 2: reset, then a tall triangle with B and C closer together
  // and D off centre. Exercise every checkbox in both directions and the
  // keyboard on a handle before the screenshot.
  await page.click("#resetBtn");
  await page.click("#names"); // off, then back on
  await page.click("#names");
  await page.click("#hint"); // off, then back on
  await page.click("#hint");
  await page.click("#statement"); // off for a clean non-parallelogram picture
  await drag(0, { x: 240, y: 65 }); // A
  await drag(1, { x: 160, y: 250 }); // B; C mirrors to x = 320
  await drag(3, { x: 300, y: 250 }); // D

  const dHandle = await page.evaluateHandle(() =>
    [...document.querySelectorAll("#board .geom-handle")][3]);
  await dHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await idle();
  const focused = await page.evaluate(() =>
    document.activeElement.classList.contains("geom-handle"));
  log("keyboard focus kept on the board:", focused);
  log("configuration 2 (non-parallelogram):", await text("#status"));
  await shot("non-parallelogram");

  await page.click("#statement"); // on again: the equality marks are back
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

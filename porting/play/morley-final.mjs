// Morley Final: two configurations of the same illustration, no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs morley-final
export default async ({ page, log, shot, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const at = (i) => page.evaluate((k) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][k];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, to) => {
    const from = await at(i);
    const a = await client(from.x, from.y), b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
  };

  // Configuration 1: the axes and both kinds of trisector on the starting triangle.
  await page.click("#axesBox");
  await page.click("#trisectorsBox");
  log("axes and trisectors:", await text("#status"));
  await shot("axes-trisectors");

  // Configuration 2: a skewed triangle, every option on, and the cusp moved.
  await drag(0, { x: 95, y: 65 });
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[1].focus());
  for (let k = 0; k < 6; k++) await page.keyboard.press("ArrowRight");
  const focusHeld = await page.evaluate(() =>
    document.activeElement === document.querySelectorAll("#board .geom-handle")[1]);
  await page.click("#cardioidBox");
  await page.click("#extendedBox");
  await page.click("#spuriousBox");
  const cusp = await at(4);
  await drag(4, { x: cusp.x + 18, y: cusp.y - 12 });
  log("all options, skewed triangle:", await text("#status"));
  log("keyboard focus kept on vertex B:", focusHeld);
  await shot("cardioid-spurious");
};

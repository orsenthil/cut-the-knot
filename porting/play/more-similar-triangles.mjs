// More Similar Triangles: an illustration, so two configurations rather than
// a win and a loss. The green corner Z' is checked on the base line each time.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs more-similar-triangles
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

  // Configuration 1: the old applet's two switches, then X' and Y' slid to
  // new places on the lines BX and BY. The green corner still lands on ABC.
  await page.click("#namesBox");
  await page.click("#hintBox");
  await drag(4, { x: 140, y: 170 });
  await drag(5, { x: 300, y: 170 });
  log("configuration 1:", await text("#status"));
  await shot("three-triangles");

  if (!first) return; // the dark run only needs the two screenshots

  // Configuration 2: reset, then move X and the shared corner B (which pulls
  // the whole base line), followed by both primed points.
  await page.click("#newBtn");
  await drag(3, { x: 120, y: 110 });
  await drag(1, { x: 200, y: 390 });
  await drag(4, { x: 140, y: 180 });
  await drag(5, { x: 260, y: 210 });
  log("configuration 2:", await text("#status"));
  await shot("moved-line");

  // Two keyboard-only moves, then check that focus follows the moved handle.
  await page.focus("#board .geom-handle");
  const before = await handlePos(0);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focusStayed = await page.evaluate(() =>
    document.activeElement === document.querySelector("#board .geom-handle"));
  const after = await handlePos(0);
  log("keyboard: A moved from", JSON.stringify(before), "to", JSON.stringify(after),
    "| focus stayed:", focusStayed);

  // Every control, in a player's order and in both directions.
  await page.click("#hintBox"); // hints off
  await page.click("#hintBox"); // hints on
  await page.click("#namesBox"); // names off
  await page.click("#newBtn");   // back to the starting picture
  log("after reset:", await text("#status"));
};

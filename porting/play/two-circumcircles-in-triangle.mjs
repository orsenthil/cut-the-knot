// Two Circumcircles in a Triangle: a drawing, not a game. Slide P away
// from the foot of the altitude (general position), then back to the foot
// (the special position, with the hint on), nudge it with the keyboard,
// and finally park it near A where nothing is drawn.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-circumcircles-in-triangle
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

  // Configuration 1: a general position — both centres off their sides.
  await drag(3, { x: 232, y: 240 }); // P along AB, past the foot at x=180
  await drag(0, { x: 70, y: 212 });  // A; P keeps its fraction of AB
  log("general position:", await text("#status"));
  await shot("general");

  // Configuration 2: reset, then P exactly at the foot of the altitude.
  await page.click("#resetBtn");
  await page.click("#names"); // off
  await page.click("#names"); // and back on
  await drag(3, { x: 180, y: 240 });
  log("special position:", await text("#status"));
  await page.click("#hint"); // switches on now that the position is special
  await shot("special-hint");

  // Keyboard: focus P and slide it one unit each way along AB.
  await page.evaluate(() => {
    [...document.querySelectorAll("#board .geom-handle")][3].focus();
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await idle();
  log("after keyboard nudges, focus is on:",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  log("status after keyboard nudges:", await text("#status"));

  if (!first) return;
  // P parked near A: the circles are not drawn there.
  await drag(3, { x: 61, y: 240 });
  log("near the end A:", await text("#status"));
  await shot("near-end");
  await page.click("#resetBtn");
  log("reset status:", await text("#status"));
};

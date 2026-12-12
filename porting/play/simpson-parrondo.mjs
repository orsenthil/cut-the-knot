// Simpson Parrondo, a demo: drag both dots, click for the perpendicular, run
// the counter past both ends, tick both lines, use the keyboard, then Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs simpson-parrondo
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (i) => page.evaluate((idx) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (index, to) => {
    const from = await handleAt(index);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  log("at the start:", await text("#status"));
  await shot("start");

  if (!first) {
    // The dark run only needs one interesting picture.
    await page.check("#tangentBox");
    const p = await client(120, 90);
    await page.mouse.click(p.x, p.y);
    await idle();
    await shot("dark-measured");
    return;
  }

  // The counter: three up clicks, then down past the minimum, which wraps.
  for (let i = 0; i < 3; i++) await page.click("#modUp");
  log("after three + clicks: counter", await text("#modValue"), "| P", await text("#powValue"));
  for (let i = 0; i < 4; i++) await page.click("#modDown");
  log("after four - clicks: counter", await text("#modValue"), "| P", await text("#powValue"),
    "|", await text("#status"));
  await shot("counter-wrap");

  // Both display lines on.
  await page.check("#diagonalBox");
  await page.check("#tangentBox");
  log("both lines on:", await text("#status"));
  await shot("lines");

  // Drag A and B to new places on the curve.
  await drag(0, { x: 130, y: 90 });
  await drag(1, { x: 300, y: 130 });
  log("after dragging A and B:", await text("#status"));

  // Click on the picture to drop the perpendicular.
  const click = await client(90, 110);
  await page.mouse.click(click.x, click.y);
  await idle();
  log("after a click:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("measured");

  // Two moves with the keyboard alone; focus must stay on the probe handle.
  const probe = page.locator("#board .geom-handle").nth(2);
  await probe.focus();
  await page.keyboard.press("ArrowLeft");
  let focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  log("after ArrowLeft, focus:", focus, "|", await text("#status"));
  await page.keyboard.press("ArrowUp");
  focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  log("after ArrowUp, focus:", focus, "|", await text("#status"));
  await shot("keyboard");

  // Reset puts everything back.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"), "| counter", await text("#modValue"),
    "| P", await text("#powValue"));
  await shot("reset");
};

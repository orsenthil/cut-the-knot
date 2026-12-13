// A Line Parallel to the Base: a drawing, not a game.  Drag a corner and
// slide both points with the pointer, then reset and move a point with the
// keyboard alone.  The green segment stays parallel to the base throughout.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-prelim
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

  // Configuration 1: a lopsided triangle with both points slid along.
  await drag(0, { x: 400, y: 250 }); // A
  await drag(1, { x: 90, y: 260 });  // B
  await drag(3, { x: 340, y: 140 }); // P on AC
  await drag(4, { x: 140, y: 170 }); // Q on BC
  log("after dragging:", await text("#status"));
  await shot("dragged");

  // Configuration 2: reset, then slide P with the arrow keys only.
  await page.click("#resetBtn");
  await page.evaluate(() => {
    [...document.querySelectorAll("#board .geom-handle")][3].focus();
  });
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowLeft");
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el && el.getAttribute ? el.getAttribute("aria-label") : null;
  });
  log("focus after keyboard moves:", focused);
  log("after keyboard:", await text("#status"));
  await shot("keyboard");

  if (!first) return; // the dark run only needs the screenshots above

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

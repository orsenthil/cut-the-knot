// Sixty Ninety: a drawing, not a game. Tick every box, move A and F with the
// mouse until the premise fails and holds again, flatten the triangle, and
// move with the keyboard alone.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sixty-ninety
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
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  log("opening:", await text("#status"));
  await shot("opening");
  await page.click("#namesBox");
  await page.click("#premiseBox");
  await page.click("#statementBox");
  log("all boxes ticked:", await text("#status"));
  await shot("all-on");

  await drag(1, { x: 345, y: 250 });
  log("F far right:", await text("#status"));
  await shot("outside");

  await drag(1, { x: 250, y: 250 });
  await drag(0, { x: 235, y: 70 });
  log("A moved up, F back under it:", await text("#status"));
  await shot("moved");
  if (!first) return; // the dark run only needs the screenshots above

  await drag(0, { x: 200, y: 250 });
  log("A on the base:", await text("#status"));
  await shot("flat");
  await drag(0, { x: 540, y: 290 });
  log("A in a corner below the base:", await text("#status"));
  await shot("corner");

  await page.click("#resetBtn");
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus after two arrow moves of A:", await focus());
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[1].focus());
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("focus after two arrow moves of F:", await focus());
  log("status after the keyboard:", await text("#status"));

  for (const id of ["#namesBox", "#premiseBox", "#statementBox"]) {
    await page.click(id);
    await page.click(id);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

// The Cleavance Center: a drawing, not a game. Tick every box, drag corners
// (including to the special isosceles, flat and cornered shapes), move with
// the keyboard, drag the inside, and Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs spieker
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const dragFrom = async (from, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const a = await client(from.x, from.y), b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const drag = async (i, to) => dragFrom(await handlePos(i), to);
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  log("at the start:", await text("#status"));
  await shot("start");
  for (const id of ["#namesBox", "#premiseBox", "#statementBox", "#circleBox"]) await page.click(id);
  log("all four boxes ticked:", await text("#status"));
  await shot("all-boxes");
  await drag(2, { x: 300, y: 30 });
  log("AC = BC:", await text("#status"));
  await shot("isosceles");
  if (!first) return; // the dark run only needs the screenshots above

  await drag(2, { x: 300, y: 366 });
  log("flat:", await text("#status"));
  await shot("flat");
  await drag(2, { x: 300, y: 340 });
  log("sliver:", await text("#status"));
  await shot("sliver");
  await drag(2, { x: 80, y: 360 });
  log("C almost on A:", await text("#status"));
  await shot("near-corner");
  await drag(2, { x: 590, y: 20 });
  log("obtuse:", await text("#status"));
  await shot("obtuse");

  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus after two arrow-key moves:", await focus());
  log("status after the keyboard moves:", await text("#status"));

  await dragFrom({ x: 360, y: 280 }, { x: 330, y: 240 });
  log("after dragging the inside:", await text("#status"), JSON.stringify(await handlePos(0)));

  for (const id of ["#namesBox", "#premiseBox", "#statementBox", "#circleBox"]) await page.click(id);
  log("every box clear:", await text("#status"));
  await shot("plain");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

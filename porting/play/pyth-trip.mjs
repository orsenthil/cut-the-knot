// Pyth Trip: every option both ways and every handle dragged, then the
// keyboard alone. An illustration has nothing to win or lose, so the last
// scene is Reset, not a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-trip
export default async ({ page, first, log, shot, text }) => {
  // Board units to client pixels, through the SVG's own transform.
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (id) => page.evaluate((sel) => {
    const h = document.querySelector(sel);
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, id);
  const DOT = "#handle-dot", ORIGIN = "#handle-origin", UNIT = "#handle-unit";

  const drag = async (from, to) => {
    // Keep the board clear of the sticky header before aiming at it.
    await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
  };
  const slate = () => text("#slate");

  log("opening:", await slate());
  await shot("opening");

  // Snap off, and drag the dot off the grid: the numbers stop being whole.
  await page.uncheck("#snapBox");
  const dot0 = await handleAt(DOT);
  await drag(dot0, { x: dot0.x - 40, y: dot0.y + 30 });
  log("snap off, dot dragged:", await slate());
  await shot("free");

  // The centre to a corner of the board, while the handles are far apart.
  const origin2 = await handleAt(ORIGIN);
  await drag(origin2, { x: 70, y: 70 });
  log("centre moved:", await text("#status"));
  await shot("centre");

  // The scale at its largest, then at its smallest.
  const unit0 = await handleAt(UNIT);
  await drag(unit0, { x: 455, y: unit0.y });
  log("largest scale:", await text("#status"));
  await shot("scale-max");
  const origin1 = await handleAt(ORIGIN);
  const unit1 = await handleAt(UNIT);
  await drag(unit1, { x: origin1.x + 8, y: unit1.y });
  log("smallest scale:", await text("#status"));
  await shot("scale-min");

  // Snapping on again: the dot jumps to the grid, then to the 3-4-5 slope.
  await page.check("#snapBox");
  log("snap on:", await slate());
  const o = await handleAt(ORIGIN);
  const u2 = await handleAt(UNIT);
  const sc = u2.x - o.x;
  await drag(await handleAt(DOT), { x: o.x + sc, y: o.y - sc });
  log("snap on, dot at (1,1):", await slate());
  await shot("snapped");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: focus the dot and walk it both ways.
  await page.focus(DOT);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard on the dot:", await slate(), "| focus:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  await shot("keyboard");

  // Keyboard on the centre and the unit point too.
  const handleX = (sel) => page.evaluate((q) => document.querySelector(q).getAttribute("cx"), sel);
  await page.focus(ORIGIN);
  await page.keyboard.press("ArrowLeft");
  log("keyboard on the centre: origin x =", await handleX(ORIGIN));
  await page.focus(UNIT);
  await page.keyboard.press("ArrowRight");
  log("keyboard on (1,0): unit x =", await handleX(UNIT));

  await page.click("#resetBtn");
  log("after Reset:", await slate());
  await shot("reset");
};

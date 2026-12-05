// Similar Rectangles: a drawing, not a game. Turn on both options, set the size
// to its largest, turn and slide the copy with mouse and keyboard, reshape the
// big rectangle, and reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sim-rect
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handlePos = (sel) => page.evaluate((s) => {
    const h = document.querySelectorAll(s[0])[s[1]];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, sel);
  const dragFrom = async (from, to) => {
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };
  const drag = async (sel, to) => dragFrom(await handlePos(sel), to);
  const slide = (v) => page.$eval("#kRange", (el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.closest && el.closest("#board") ? `on the board (${el.getAttribute("aria-label")})`
      : `LOST (${el ? el.tagName : "nothing"})`;
  });
  const status = async (what) => log(`${what}: ${await text("#status")} | ${await text("#readout")}`);

  await status("opening");
  await shot("opening");
  await page.click("#circlesBox");
  await page.click("#linesBox");
  await status("both ticked, still parallel");

  // The copy's fourth corner in the DOM is D'; drag it to turn the copy.
  await drag(["#board .geom-handle.small", 3], { x: 420, y: 250 });
  await status("copy turned with a corner");
  await shot("turned");

  await slide(100);
  await status("size at its largest");
  await shot("equal");
  await slide(35);
  await status("size 0.35");

  // Slide the blue rectangle by its middle.
  await dragFrom({ x: 320, y: 215 }, { x: 250, y: 170 });
  await status("copy slid");

  // Reshape the big rectangle: corner A.
  await drag(["#board .geom-handle.big", 0], { x: 40, y: 30 });
  await status("big corner A dragged out");
  await shot("reshaped");

  if (!first) return;

  await drag(["#board .geom-handle.big", 2], { x: 150, y: 120 });
  await status("big corner C dragged across the middle");
  await shot("mirrored");

  await page.click("#resetBtn");
  await status("after Reset");
  await page.focus("#board .geom-handle.small");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await status("corner turned by keyboard");
  log("focus:", await focus());
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await status("turned back exactly");
  await page.focus("#board .sheet");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
  log("focus:", await focus());
  await slide(100);
  await status("equal size, centred by keyboard");
  await shot("coincide");
  await page.keyboard.press("Tab");
  await page.focus("#board .sheet");
  await page.keyboard.press("ArrowRight");
  await status("equal size, shifted");
  await page.focus("#board .geom-handle.small");
  await page.keyboard.press("ArrowRight");
  await status("equal size, turned 1 degree");
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await status("equal size, half turn");
  await page.focus("#board .geom-handle.big");
  await page.keyboard.press("Shift+ArrowLeft");
  log("focus:", await focus());
  await status("big corner by keyboard");
  await page.click("#circlesBox");
  await page.click("#linesBox");
  await page.click("#resetBtn");
  await status("after Reset");
};

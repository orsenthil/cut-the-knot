// Triangles: a demo. Keyboard-move a corner (focus must stay), make it right, then
// isosceles, then equilateral with the guide lines' help, and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs triangles
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  const handle = page.locator("#board .geom-handle").first(); // corner A
  await handle.focus();
  for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const kept = await handle.evaluate((el) => document.activeElement === el);
  if (!kept) throw new Error("Keyboard move lost focus on corner A");
  log("after keyboard moves:", await text("#status"));

  // Put A at the corner above B: B=(66,208), C=(333,208); A=(66,100) is a right angle at B.
  const set = async (i, x, y) => {
    await page.evaluate(([i, x, y]) => {
      const h = document.querySelectorAll("#board .geom-handle")[i];
      const svg = document.getElementById("board");
      const m = svg.getScreenCTM();
      const r = h.getBoundingClientRect();
      const px = m.a * x + m.e, py = m.d * y + m.f;
      const fire = (t, cx, cy) => h.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, pointerId: 1 }));
      fire("pointerdown", r.left + r.width / 2, r.top + r.height / 2);
      svg.dispatchEvent(new PointerEvent("pointermove", { clientX: px, clientY: py, bubbles: true, pointerId: 1 }));
      svg.dispatchEvent(new PointerEvent("pointerup", { clientX: px, clientY: py, bubbles: true, pointerId: 1 }));
    }, [i, x, y]);
  };
  await set(0, 66, 100);
  log("right angle at B:", await text("#status"));
  await shot("right");
  if (!first) return; // the dark run only needs the screenshot above

  await set(1, 100, 200);
  await set(2, 300, 200);
  await set(0, 200, 200 - 100 * Math.sqrt(3)); // apex above the middle of BC: equilateral
  log("equilateral try:", await text("#status"));
  await shot("equilateral");
  await set(0, 200, 30);
  log("isosceles:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};

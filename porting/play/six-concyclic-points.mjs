// Six Concyclic Points: a drawing, not a game. Tick Names, slide a cevian point
// and drag P and a corner, reach the cases where a small circle misses its side
// or the big circle cannot be drawn, then use the keyboard and every control.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs six-concyclic-points
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  // Handles in drawing order: A, B, C, P, A′, B′, C′.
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
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  log("at the start:", await text("#status"));
  await page.click("#namesBox");
  log("names ticked:", await text("#status"));
  await shot("names");

  await drag(3, { x: 250, y: 215 });
  log("P dragged up:", await text("#status"));
  await shot("p-moved");
  if (!first) return; // the dark run only needs the screenshots above

  await drag(3, { x: 250, y: 100 });
  log("P near B, a circle misses its side:", await text("#status"));
  await shot("miss");

  await page.click("#resetBtn");
  await drag(4, { x: 480, y: 366 });
  log("A′ slid past A:", await text("#status"));
  await shot("a-prime-past-a");
  // Moving corner A brings A′ back to its segment: now exactly on A.
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  await page.keyboard.press("ArrowRight");
  log("then A moved, A′ jumps onto A:", await text("#status"));
  await shot("a-prime-on-a");

  await page.click("#resetBtn");
  await drag(3, { x: 150, y: 207 });
  log("P put on side line BC:", await text("#status"));

  await page.click("#resetBtn");
  await drag(0, { x: 480, y: 400 });
  await drag(1, { x: 120, y: 20 });
  await drag(2, { x: 20, y: 300 });
  log("all three corners moved:", await text("#status"));
  await shot("corners");

  await page.click("#resetBtn");
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[3].focus());
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  log("focus after two arrow moves on P:", await focus());
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[5].focus());
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("ArrowDown");
  log("focus after sliding B′:", await focus());
  log("status after the keyboard moves:", await text("#status"));

  await page.click("#namesBox"); // off
  await page.click("#namesBox"); // on
  await page.click("#namesBox"); // off
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

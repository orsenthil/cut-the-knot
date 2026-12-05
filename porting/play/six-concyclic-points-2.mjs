// Six Concyclic Points II: a drawing, not a game. Tick every box, drag a
// corner and the whole triangle, make it equilateral and flat, and use the
// keyboard.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs six-concyclic-points-2
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const pull = async (from, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };
  const drag = async (i, to) => pull(await handlePos(i), to);
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.closest && el.closest("#board")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  log("at the start:", await text("#status"));
  await shot("start");
  for (const id of ["#namesBox", "#premisesBox", "#statement1Box", "#statement2Box", "#hintBox"]) await page.click(id);
  log("all five boxes ticked:", await text("#status"));
  await shot("all");
  await drag(0, { x: 220, y: 70 });
  await drag(1, { x: 40, y: 370 });
  await drag(2, { x: 470, y: 340 });
  log("a larger triangle:", await text("#status"));
  await shot("large");
  // Equilateral: E meets E' and F meets F'.
  await drag(1, { x: 100, y: 390 });
  await drag(2, { x: 400, y: 390 });
  await drag(0, { x: 250, y: 390 - 150 * Math.sqrt(3) });
  log("equilateral:", await text("#status"));
  await shot("equilateral");

  if (!first) return;

  await drag(0, { x: 250, y: 390 });
  log("flat:", await text("#status"));
  await shot("flat");
  await drag(0, { x: 250, y: 384 });
  log("very thin:", await text("#status"));
  await shot("thin");
  await drag(0, { x: 480, y: 20 });
  log("A in the corner:", await text("#status"));
  await shot("corner");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  const before = await handlePos(0);
  await pull({ x: 250, y: 290 }, { x: 200, y: 250 });
  log("slid by the inside:", JSON.stringify(before), "->", JSON.stringify(await handlePos(0)));

  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("corner by keyboard:", JSON.stringify(await handlePos(0)), await focus());
  await page.evaluate(() => document.querySelector("#board .body").focus());
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("triangle by keyboard:", JSON.stringify(await handlePos(0)), await focus());
  for (const id of ["#namesBox", "#premisesBox", "#statement1Box", "#statement2Box", "#hintBox"]) {
    await page.click(id);
    await page.click(id);
  }
  await page.click("#namesBox");
  await page.click("#statement1Box");
  log("names and statement 1:", await text("#status"));
  await shot("statement1");
};

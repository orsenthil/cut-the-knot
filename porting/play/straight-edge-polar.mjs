// Straight Edge Polar: a drawing, not a game. Slide A and B round the circle and
// check that MN stays put, move P inside the circle, try the degenerate centre,
// resize the circle, move a handle by keyboard alone, switch the names off and
// reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs straight-edge-polar
export default async ({ page, first, log, shot, idle, text }) => {
  const say = (...a) => { if (first) log(...a); };

  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handlePos = (cls) => page.evaluate((c) => {
    const h = document.querySelector("#board .h-" + c);
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, cls);
  const polar = () => page.evaluate(() => {
    const l = document.querySelector("#board .polar");
    return ["x1", "y1", "x2", "y2"].map((k) => Math.round(Number(l.getAttribute(k)) * 10) / 10).join(",");
  });
  const drag = async (name, to) => {
    const a = await client(...Object.values(await handlePos(name)));
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  say("start:", await text("#status"));
  const before = await polar();
  await shot("start");

  // Sliding A and B must not move the red line.
  await drag("A", { x: 120, y: 200 });
  await drag("B", { x: 130, y: 120 });
  const after = await polar();
  say("polar before and after sliding A and B:", before, "|", after, before === after);
  await shot("slid");

  // Keyboard only: the focus stays on P after the arrow keys.
  await page.locator("#board .h-P").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  say("keyboard kept focus on P:", await page.evaluate(() => document.activeElement.classList.contains("h-P")));

  // P inside the circle: the polar is outside it.
  await drag("P", { x: 160, y: 160 });
  say("P inside:", await text("#status"));
  await shot("inside");

  // The centre has no polar.
  const o = await handlePos("O");
  await drag("P", o);
  say("P at the centre:", await text("#status"));
  await shot("centre");

  // Biggest circle, names off, then reset.
  await drag("R", { x: -500, y: 125 });
  say("largest circle:", await text("#status"));
  await drag("P", { x: 380, y: 30 });
  await shot("big");
  await page.click("#names");
  say("names off:", await page.evaluate(() => [...document.querySelectorAll("#board .point-label")].filter((e) => e.style.display !== "none").length), "labels shown");
  await page.click("#names");
  await page.click("#resetBtn");
  say("after reset:", await text("#status"));
  await shot("reset");
  if (!first) return;
};

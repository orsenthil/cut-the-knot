// Poles and Polars: a drawing, not a game. Explore the three cases (an inside
// pole, a line with its pole, an outside pole with two tangents), move a handle
// by keyboard alone, press every button twice and reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs pole-polar
export default async ({ page, first, log, shot, idle, text }) => {
  const say = (...a) => { if (first) log(...a); };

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
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  // Inside pole: its polar must stay outside the circle.
  await page.click("#addPole");
  await drag(2, { x: 88, y: 112 });
  say("inside pole:", await text("#status"));
  await shot("inside");

  // Keyboard-only moves; the focus must stay on the same SVG handle.
  await page.locator("#board .geom-handle").nth(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const keptFocus = await page.evaluate(() => {
    const h = [...document.querySelectorAll("#board .geom-handle")][2];
    return document.activeElement === h;
  });
  say("keyboard moves kept focus:", keptFocus, "|", await text("#status"));
  await idle();

  // A line and its filled pole; drag both ends so it is not through O.
  await page.click("#addPolar");
  await drag(3, { x: 70, y: 34 });
  await drag(4, { x: 300, y: 260 });
  say("line and pole:", await text("#status"));
  await shot("line");

  // Remove in stack order, then press Remove last once more on an empty stack.
  await page.click("#removeBtn");
  say("after removing the line:", await text("#status"));
  await page.click("#removeBtn");
  say("after removing the pole:", await text("#status"));
  await page.click("#removeBtn");
  say("remove on empty:", await text("#status"));

  // Outside pole: two tangent points appear on the circle.
  await page.click("#addPole");
  await drag(2, { x: 250, y: 78 });
  say("outside pole:", await text("#status"));
  await shot("outside");

  // Press each control again, in both directions, and resize the circle.
  await page.click("#resetBtn");
  say("after reset:", await text("#status"));
  await page.click("#addPolar");
  await page.click("#addPole");
  await drag(0, { x: 176, y: 120 }); // O
  await drag(1, { x: 244, y: 120 }); // A: bigger radius
  say("resized circle:", await text("#status"));
  await shot("resized");
  await page.click("#removeBtn");
  await page.click("#resetBtn");
  say("final:", await text("#status"));
};

// Venn: show three circles all On under AND, move a centre with the
// keyboard, resize a rim with the mouse, then switch to OR.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs venn
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (cls) => page.evaluate((c) => {
    const h = document.querySelector("#board ." + c);
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, cls);

  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const disabled = (sel) => page.evaluate((s) => document.querySelector(s).matches(":disabled"), sel);

  log("initial:", await text("#status"));
  log("green disabled at 1 circle:", await disabled('input[name="mode-green"]'));

  // Maximum setup: three circles, all On, combined with AND.
  await page.check('input[name="count"][value="3"]');
  await page.check('input[name="mode-red"][value="on"]');
  await page.check('input[name="mode-green"][value="on"]');
  await page.check('input[name="mode-blue"][value="on"]');
  await page.check('input[name="operation"][value="and"]');
  await idle();
  log("three On under AND:", await text("#status"));
  await top();
  await shot("and");

  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard: focus the red centre and move the whole circle right.
  await page.evaluate(() => document.querySelector("#board .centre-red").focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await idle();
  log("after keyboard centre move, focus:", await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("class")));
  log("red centre now:", await page.evaluate(() =>
    document.querySelector("#board .centre-red").getAttribute("aria-label")));

  // Mouse: drag the blue rim point down-left to resize the blue circle.
  await top();
  const rim = await handleAt("rim-blue");
  const a = await client(rim.x, rim.y);
  const b = await client(210, 262);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
  await idle();
  log("after rim drag, blue centre label:", await page.evaluate(() =>
    document.querySelector("#board .rim-blue").getAttribute("aria-label")));

  // OR with blue Off, to see the other combination.
  await page.check('input[name="operation"][value="or"]');
  await page.check('input[name="mode-blue"][value="off"]');
  await idle();
  log("OR with blue Off:", await text("#status"));
  await top();
  await shot("or");

  // Every count switch, both ways, then Reset.
  await page.check('input[name="count"][value="1"]');
  log("back to 1:", await text("#status"), "| blue disabled:",
    await disabled('input[name="mode-blue"]'),
    "| operation disabled:",
    await disabled('input[name="operation"]'));
  await page.check('input[name="count"][value="2"]');
  await page.check('input[name="count"][value="3"]');
  await page.click("#resetBtn");
  await idle();
  log("after Reset at 3 circles:", await text("#status"));
  await top();
  await shot("reset");
};

// Steiner's Porism: a drawing, not a game. Set the number of circles to its
// largest value with Animate on, press every button, move O onto a rim with the
// keyboard so that it turns into a line, and drag O into the ring.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs steiner-porism
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handleX = (i) => page.evaluate((idx) =>
    Number(document.querySelectorAll("#board .geom-handle")[idx].getAttribute("cx")), i);
  const drag = async (i, toX) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
    const a = await client(await handleX(i), 225);
    const b = await client(toX, 150); // off the line: the point must stay on it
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
  const setCount = async (n) => {
    await page.locator("#count").fill(String(n));
    await idle();
  };

  await shot("start");
  log("opening:", await text("#status"));
  await drag(0, 262); // O into the ring, on a gap or a link
  log("O dragged into the ring:", await text("#status"));
  await shot("in-ring");

  await setCount(40);
  await page.click("#animateBox");
  await page.waitForTimeout(700);
  log("40 circles, animating:", await text("#countOut"), "|", await text("#status"));
  await shot("forty");
  await page.click("#animateBox");
  if (!first) return;

  await page.click("#resetBtn");
  log("after Reset:", await text("#countOut"), "|", await text("#status"));
  await page.click("#fewerBtn");
  await page.click("#fewerBtn");
  log("fewest:", await text("#countOut"), "minus disabled:", await page.isDisabled("#fewerBtn"),
    "focus:", await page.evaluate(() => document.activeElement.id));
  await shot("three");
  await page.click("#moreBtn");
  await setCount(39);
  await page.click("#moreBtn");
  log("most:", await text("#countOut"), "plus disabled:", await page.isDisabled("#moreBtn"));
  await page.click("#resetBtn");

  // Keyboard alone: O walks right until it sits on the outer rim, x = 237.5.
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  for (let i = 0; i < 14; i++) await page.keyboard.press("Shift+ArrowRight"); // 235
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after arrow keys:", await focus());
  log("O on the rim:", await text("#status"));
  await shot("line");

  await page.click("#resetBtn");
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[3].focus());
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowLeft"); // A onto C
  log("A on C:", await text("#status"));
  await shot("flat");
  await page.click("#resetBtn");
  await drag(1, await handleX(0)); // R onto O
  log("R on O:", await text("#status"));
  await page.click("#resetBtn");
  await drag(2, 120); // C moved left: a big picture
  log("C moved:", await text("#status"));
  await shot("moved");
};

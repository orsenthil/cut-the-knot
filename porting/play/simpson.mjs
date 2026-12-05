// Simpson: a drawing, not a game. Turn on every option, drag P onto the
// circumcircle so the three feet flatten into the Simson line, then exercise
// the controls with the mouse and the keyboard.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs simpson
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, to) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };

  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label") || "handle"})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  // Every option to its largest value (all three boxes ticked): the fullest
  // picture, with names, perpendiculars and the pedal figure showing.
  await page.click("#perpsBox");
  await page.click("#pedalBox");
  await page.click("#namesBox");
  log("all three boxes ticked:", await text("#status"));

  // P is the fourth handle. Its starting triangle has circumcentre (200,125)
  // and radius 83; put P exactly on that circle so the feet go collinear.
  const onCircle = {
    x: 200 + 83 * Math.cos(1.0),
    y: 125 + 83 * Math.sin(1.0),
  };
  await drag(3, onCircle);
  log("P placed on the circle, feet flattened:", await text("#status"));
  await shot("simson-line");

  if (!first) return; // the dark run only needs the screenshot above

  // Two moves with the keyboard alone; focus must stay on the board handle.
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  log("focus before the arrow keys:", await focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after two arrow-key moves:", await focus());
  log("status after the keyboard moves:", await text("#status"));

  // Every option in both directions, then every button, in a player's order.
  for (const id of ["#perpsBox", "#pedalBox", "#namesBox"]) {
    await page.click(id); // off
    await page.click(id); // back on
  }
  log("after every option off and on:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};

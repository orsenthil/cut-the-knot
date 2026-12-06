// Steiner's Chain: a drawing, not a game. Look at the opening picture, build
// concentric circles with an exact six-circle chain by dragging, try the
// narrow-ring and broken cases, then the keyboard and Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs steiner-chain
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  // Handles in DOM order: p, b2, b1, c2, c1.
  const I = { p: 0, b2: 1, b1: 2, c2: 3, c1: 4 };
  const handlePos = (k) => page.evaluate((i) => {
    const h = document.querySelectorAll("#board .geom-handle")[i];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, I[k]);
  const dragFrom = async (from, to) => {
    const a = await client(from.x, from.y), b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const drag = async (k, to) => dragFrom(await handlePos(k), to);
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.closest && el.closest("#board")
      ? `still on the board (${(el.getAttribute("aria-label") || "").slice(0, 40)})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });
  const status = async (what) => log(what + ":", await text("#status"));

  await status("opening picture");
  await shot("start");

  // Exact off-centre chain of six: A at (250,235) radius 50, B radius 180.
  await drag("c1", { x: 250, y: 235 });
  await drag("b1", { x: 300, y: 235 });
  await drag("b2", { x: 500, y: 235 });
  await status("off-centre six");
  await shot("six");

  // A very thin ring: the longest chains.
  await drag("b1", { x: 355, y: 235 });
  await drag("p", { x: 143, y: 235 });
  await status("thin ring");
  await shot("thin");
  if (!first) return;

  await drag("p", { x: 110, y: 30 });
  await status("P outside");
  await shot("outside");

  // Drag all of A (a press inside it, away from the handles) out across B.
  await page.click("#resetBtn");
  await dragFrom({ x: 270, y: 180 }, { x: 150, y: 180 });
  await status("whole of A dragged across B");
  log("A's centre now:", JSON.stringify(await handlePos("c1")));
  await shot("broken");

  // Keyboard alone: a point, then a whole circle.
  await page.click("#resetBtn");
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  log("focus after moving P:", await focus());
  await status("P moved by keyboard");
  await page.evaluate(() => document.querySelector("#board .ring-a").focus());
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after moving circle A:", await focus());
  log("A's centre now:", JSON.stringify(await handlePos("c1")));
  await status("A moved by keyboard");
  await page.keyboard.press("Tab");
  log("after Tab:", await focus());
  await shot("keyboard");

  // Concentric circles of radii 60 and 180, set with the keyboard.
  await page.click("#resetBtn");
  const nudge = async (k, dx, dy) => {
    await page.evaluate((i) => document.querySelectorAll("#board .geom-handle")[i].focus(), I[k]);
    const press = async (n, neg, pos) => {
      const key = n < 0 ? neg : pos;
      for (let i = 0; i < Math.floor(Math.abs(n) / 10); i++) await page.keyboard.press("Shift+" + key);
      for (let i = 0; i < Math.abs(n) % 10; i++) await page.keyboard.press(key);
    };
    await press(dx, "ArrowLeft", "ArrowRight");
    await press(dy, "ArrowUp", "ArrowDown");
  };
  await nudge("c1", 20, 10);
  await nudge("b1", -40, 10);
  await nudge("b2", -13, 0);
  await status("concentric 60 and 180");
  await shot("concentric");

  await page.click("#resetBtn");
  await status("after Reset");
};

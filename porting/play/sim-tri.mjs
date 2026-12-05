// Two Triples of Similar Triangles: a drawing, not a game. Drag in both
// highlight modes, move by keyboard, push a point to the edge, sit two
// corners together, flatten a shape, and Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sim-tri
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  // On a phone the board slides in its frame: bring a spot into view first.
  const reveal = (x) => page.evaluate((px) => {
    const s = document.getElementById("scroller");
    const w = document.getElementById("board").getBoundingClientRect().width;
    s.scrollLeft = (px / 600) * w - s.clientWidth / 2;
  }, x);
  const handle = (n) => page.evaluate((i) => {
    const h = document.querySelectorAll("#board .geom-handle")[i];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, n);
  const document_top = () => page.locator("#board").scrollIntoViewIfNeeded();
  const centred = () => reveal(300);
  const drag = async (n, to) => {
    await document_top();
    const from = await handle(n);
    await reveal(from.x);
    const a = await client(from.x, from.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await reveal(to.x);
    const b = await client(to.x, to.y);
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await centred();
    await idle();
  };
  const report = async (label) => {
    log(label + ":", await text("#status"));
    log("  blue:", await text("#blueAngles"), "| red:", await text("#redAngles"));
  };

  await report("opening");
  await shot("start");

  await drag(2, { x: 520, y: 330 }); // C1, ABC highlighted
  await report("C1 dragged with ABC highlighted");
  await page.click('input[value="123"]');
  await drag(6, { x: 230, y: 70 }); // A3, 123 highlighted
  await report("A3 dragged with 123 highlighted");
  await shot("123");

  if (!first) return; // the dark run only needs the screenshots above

  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[4].focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  log("focus after two arrow moves:", await page.evaluate(() =>
    document.activeElement.getAttribute("aria-label") || document.activeElement.tagName));
  await report("after the keyboard moves");

  // Far corners of the board: copies may leave it.
  await page.click('input[value="abc"]');
  await drag(0, { x: 20, y: 400 });
  await report("A1 to the bottom left corner");
  await shot("extreme");
  await page.click("#resetBtn");

  // Drop A1 on B1, then pull C1 away. (A pointer rarely lands exactly; the
  // refusal at exact coincidence is covered by porting/check-sim-tri.mjs.)
  await drag(0, await handle(1));
  await report("A1 dropped on B1");
  await drag(2, { x: 150, y: 100 });
  await report("then C1 dragged while A1 and B1 sit together");

  await page.click("#resetBtn");
  // Flatten the red shape: A1 onto the middle of A2 A3.
  await page.click('input[value="123"]');
  const p = await handle(3), q = await handle(6);
  await drag(0, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  await report("A1 halfway between A2 and A3");
  await shot("flat-red");

  await page.click('input[value="abc"]');
  await page.click('input[value="123"]');
  await page.click("#resetBtn");
  await report("after Reset");
};

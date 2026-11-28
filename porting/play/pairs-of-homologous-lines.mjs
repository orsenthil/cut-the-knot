// Pairs Of Homologous Lines: set up a turned pair of dials, then a second
// figure with a moved centre and the auxiliary circles shown. There is no
// win or loss in this illustration: both configurations are screenshots.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pairs-of-homologous-lines
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (index) => page.evaluate((i) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][i];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, index);

  const drag = async (index, to) => {
    const from = await handleAt(index);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  const frame = async () => {
    await page.evaluate(() => window.scrollTo(0, 260));
    await idle();
  };

  const slider = async (id, value) => {
    await page.evaluate(([el, v]) => {
      const input = document.getElementById(el);
      input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, [id, value]);
    await idle();
  };

  // Configuration 1: reshape A and turn the second dial. The status reports
  // the new dial numbers and where the special points sit.
  await drag(2, { x: 220, y: 290 });
  await slider("angle1", 75);
  await slider("scale1", 1.3);
  log("first configuration:", await text("#status"));
  await frame();
  await shot("turned-dials");

  if (first) {
    // Move a vertex with the keyboard alone; the same focusable node stays
    // on the board after the redraw.
    await page.focus("#board .geom-handle");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const focus = await page.evaluate(() => document.activeElement.getAttribute("class"));
    log("after two arrow keys, focus:", focus);
  }

  // Configuration 2: a fresh figure, a moved centre, the first dial reversed
  // and the three Miquel-style circles switched on.
  await page.click("#newBtn");
  await drag(5, { x: 340, y: 180 });
  await slider("angle0", -40);
  await slider("scale0", 0.7);
  await page.click("#showConstruction");
  log("second configuration:", await text("#status"));
  await frame();
  await shot("moved-centre");
};

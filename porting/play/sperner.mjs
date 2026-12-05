// Sperner's Lemma: add dots by pointer and keyboard, break and mend the side
// rule, change every control. Nothing is won or lost.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sperner
export default async ({ page, first, log, shot, text }) => {
  const at = async (x, y) => {
    const p = await page.evaluate(([x, y]) => {
      const svg = document.getElementById("board");
      svg.scrollIntoView({ block: "center" });
      const q = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
      return { x: q.x, y: q.y };
    }, [x, y]);
    await page.mouse.click(p.x, p.y);
  };
  const letter = (v) => page.check(`input[name="letter"][value="${v}"]`);

  log("opening:", await text("#status"));
  await shot("start");
  for (const [x, y, l] of [[140, 210, 0], [220, 200, 1], [90, 130, 2], [80, 285, 1], [190, 255, 2]]) {
    await letter(l);
    await at(x, y);
  }
  // Dots on the three sides (snapped there), then a Sperner-breaking one.
  await letter(0);
  await at(200, 131);
  await letter(2);
  await at(27, 150);
  await letter(0);
  await at(205, 292);
  log("sperner:", await text("#status"));
  await shot("sperner");
  await letter(2); // C on side AB is not allowed
  await at(110, 91);
  log("broken:", await text("#status"));
  await shot("broken");
  if (!first) return;

  await at(110, 91); // C cycles to A
  log("mended:", await text("#status"));
  await at(300, 50);
  log("outside:", await text("#status"));
  await shot("outside");
  await page.uncheck("#snapCheck");
  await at(22, 280);
  log("no snap, just outside:", await text("#status"));
  await page.check("#snapCheck");
  await at(22, 280);
  log("snap:", await text("#status"));
  await at(375, 215); // relabel a big corner
  log("corner relabelled:", await text("#status"));
  await at(375, 215);
  await at(375, 215);

  await page.click("#newBtn");
  log("reset:", await text("#status"), "| letter kept:", await page.evaluate(() => document.querySelector('input[name="letter"]:checked').value));
  await page.focus("#board");
  await page.keyboard.press("b");
  await page.keyboard.press("Enter");
  log("keyboard dot:", await text("#status"));
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("c");
  await page.keyboard.press("Space");
  log("keyboard second:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id), "|", await text("#where"));
  await shot("keyboard");

  // Many dots: a crowded picture.
  await page.evaluate(() => {
    const svg = document.getElementById("board");
    let s = 7;
    const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      if (i % 11 === 0) document.querySelectorAll('input[name="letter"]')[Math.floor(r() * 3)].click();
      const q = new DOMPoint(25 + r() * 350, 52 + r() * 314).matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(new MouseEvent("click", { clientX: q.x, clientY: q.y, bubbles: true }));
    }
  });
  await letter(2);
  log("crowded:", await text("#status"));
  await shot("crowded");
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
};

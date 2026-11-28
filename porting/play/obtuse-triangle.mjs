// Obtuse Triangle: a drawing, not a game. Show the equilateral start, then
// drag B close to A so ABC turns obtuse, and finally show the semicircle hint
// that explains the verdict. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs obtuse-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (n) => page.evaluate((i) => {
    const h = document.querySelectorAll("#board .geom-handle")[i];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, n);

  const centre = { x: 200, y: 150 }; // the SVG's 400x300 viewBox

  // Rotate a rim point by t radians in the board's y-down coordinates.
  const rotate = (p, t) => {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return {
      x: centre.x + dx * Math.cos(t) + dy * Math.sin(t),
      y: centre.y - dx * Math.sin(t) + dy * Math.cos(t),
    };
  };

  const drag = async (n, to) => {
    const from = await handlePos(n);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 18 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: the applet's equilateral opening, with ABC selected.
  await page.selectOption("#triple", "1");
  log("equilateral ABC:", await text("#status"));
  await shot("abc-acute");

  if (first) {
    // The Checkbox behaves like the applet: disabled on "All eight".
    await page.selectOption("#triple", "0");
    log("hint disabled with no triple:", await page.isDisabled("#hint"));
    await page.selectOption("#triple", "1");
  }

  // Configuration 2: put B next to A on the circle, making ABC obtuse.
  const A = await handlePos(0);
  await drag(1, rotate(A, 0.16));
  log("B beside A, ABC:", await text("#status"));
  await shot("abc-obtuse");

  if (first) {
    // Arrows move a handle without taking focus away from it.
    await page.focus("#board .geom-handle");
    const before = await handlePos(0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    const after = await handlePos(0);
    await idle();
    log("keyboard moved A:", before.x !== after.x || before.y !== after.y);
    log("focus kept on A:", await page.evaluate(() =>
      !!document.activeElement && document.activeElement.classList.contains("geom-handle")));
  }

  // The hint: the three associated semicircles and their diameters.
  await page.selectOption("#triple", "1");
  await page.check("#hint");
  await idle();
  log("ABC with hint:", await text("#status"));
  await shot("hint");

  if (first) {
    log("C is still draggable:", await (async () => {
      const before = await handlePos(2);
      await drag(2, rotate(before, -0.2));
      const after = await handlePos(2);
      return before.x !== after.x || before.y !== after.y;
    })());
    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
    log("hint disabled after reset:", await page.isDisabled("#hint"));
  }
};

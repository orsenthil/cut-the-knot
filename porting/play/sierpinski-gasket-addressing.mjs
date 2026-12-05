// Sierpinski Gasket Addressing: explore every control to the "done" state.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sierpinski-gasket-addressing
export default async ({ page, first, log, shot, idle, text }) => {
  const handlePoint = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  // A fresh start (the "New game" button). Press it first, before any
  // exploration flags are set, so the run ends in the "done" state.
  await page.click("#newBtn");
  log("fresh start:", await text("#status"));

  // Largest exploration: build the deepest address grid, six letters long, so
  // every level of the faint frame grid is drawn.
  for (const id of ["#btnA", "#btnB", "#btnC", "#btnA", "#btnC", "#btnB"]) {
    await page.click(id);
    await idle();
  }
  log("six letters deep:", await text("#status"));
  if (first) {
    log("in words: each press added one letter and shrank the run of triangles one step toward the named corner; the faint grid now shows the address subdivision.");
    await shot("deep-address");
  }

  // Change every option in both directions: the view and the labels.
  await page.click("#modeTransform");
  await idle();
  log("transform view (in words: the chain now starts from the LAST letter, so its first small triangle jumps to a different corner while the final one stays put):", await text("#status"));
  await page.click("#modeAddress");
  await page.click("#labelDigits");
  await idle();
  log("digit labels (the three letter buttons now read 1, 2, 3):", await text("#status"));
  await page.click("#labelLetters");

  // Back and Reset, in the order a player would use them.
  await page.click("#backBtn");
  await idle();
  log("after Back (one letter removed):", await text("#status"));
  await page.click("#resetBtn");
  await idle();
  log("after Reset (all letters cleared):", await text("#status"));
  log("Back is now switched off, as in the applet:", await page.isDisabled("#backBtn"));

  // Two moves with the keyboard alone; focus must stay on the handle.
  const before = await handlePoint(2);
  await page.locator("#board .geom-handle").nth(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await idle();
  const after = await handlePoint(2);
  const moved = after.x > before.x && after.y > before.y;
  const kept = await page.evaluate(() => {
    const h = document.querySelectorAll("#board .geom-handle")[2];
    return document.activeElement === h;
  });
  log("two arrow-key moves on corner C; the dot moved right and down:", moved);
  log("focus still on the handle after the picture was redrawn:", kept);
  log("in words: moving the corner reshaped the triangle and the whole picture was redrawn around it.");

  // A short address so the final picture shows a chain, and every control has
  // been tried, which ends the exploration ("done").
  await page.click("#btnA");
  await page.click("#btnB");
  await page.click("#btnC");
  await page.click("#modeTransform");
  await page.click("#labelDigits");
  await idle();
  log("explored every control:", await text("#status"));
  await shot("explored");
};

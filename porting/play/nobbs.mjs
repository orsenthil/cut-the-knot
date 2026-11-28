// Nobbs: first the ordinary Gergonne line, then the equilateral exception.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs nobbs
export default async ({ page, first, log, shot, text }) => {
  const dragContact = async (name, target) => {
    const box = await page.locator("#board").boundingBox();
    const handle = page.locator(`[aria-label^="Contact point ${name} prime."]`);
    const dot = await handle.boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 520) * box.width,
      box.y + (target.y / 450) * box.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  // Configuration 1: the page's theorem, with names and the magenta axis on.
  await page.click("#opt-showNames");
  await page.click("#opt-magicAxis");
  const lineStatus = await text("#status");
  log("with the Gergonne line:", lineStatus);
  if (!lineStatus.includes("magenta line")) throw new Error("no Gergonne line reported");
  await shot("line");
  if (!first) return; // the dark run has taken its screenshot of the same view

  // Configuration 2: move B' from 90° to 120°, making the contact triangle
  // equilateral (A' stays at 0°, C' is already at 240°). The crossings vanish.
  await dragContact("B", { x: 147.5, y: 210 + 45 * Math.sin(2 * Math.PI / 3) });
  const equilateralStatus = await text("#status");
  log("equilateral configuration:", equilateralStatus);
  if (!equilateralStatus.includes("Equilateral")) throw new Error("equilateral case not detected");
  await shot("equilateral");

  // Keyboard movement must leave focus on the moved contact point.
  const a = page.locator('[aria-label^="Contact point A prime."]');
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after arrow keys, focus is on:", focused);
  if (!focused.startsWith("Contact point A prime.")) throw new Error("keyboard focus left the point");

  // The other checkbox and the extra Reset button must both work.
  await page.click("#opt-gergonnePoint");
  log("with G:", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};

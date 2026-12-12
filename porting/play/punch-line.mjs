// Punch Line: a droodle caption, so there is no win or loss. Hover, focus and
// the Reveal button swap in the punch line; then edit it and change the font
// size both ways to watch the number of copies change.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs punch-line
export default async ({ page, first, log, shot, text }) => {
  const bannerText = async () => JSON.stringify(await text("#bannerText"));
  const copies = async (word) => ((await text("#bannerText")).match(new RegExp(word, "g")) || []).length;
  const swapped = () => page.evaluate(() => document.getElementById("board").classList.contains("swapped"));

  log("start:", await bannerText(), "| swapped:", await swapped(), "|", await text("#status"));
  await shot("start");

  // The applet's own gesture: hovering shows the punch line and swaps colours.
  await page.hover("#banner");
  log("hover:", await bannerText(), "| swapped:", await swapped(), "|", await text("#status"));
  await shot("hover");

  // Away again: the question comes back.
  await page.mouse.move(2, 2);
  log("unhover:", await bannerText(), "| swapped:", await swapped());

  if (!first) return;

  // Keyboard: focusing the banner reveals exactly as hovering does.
  await page.focus("#banner");
  log("focus:", await bannerText(), "| focus =", await page.evaluate(() => document.activeElement?.id));

  // The Reveal button, both ways, from the keyboard alone.
  await page.focus("#revealBtn");
  await page.keyboard.press("Enter");
  log("reveal on:", await page.getAttribute("#revealBtn", "aria-pressed"), await bannerText());
  await page.keyboard.press("Enter");
  log("reveal off:", await page.getAttribute("#revealBtn", "aria-pressed"), await bannerText());

  // A punch line of our own, changed twice.
  await page.fill("#punchInput", "Steiner's Chain");
  await page.hover("#banner");
  log("Steiner at 30:", await copies("Steiner"), "copies");
  await page.fill("#punchInput", "Poncelet's Theorem");
  log("Poncelet at 30:", await copies("Poncelet"), "copies");
  await shot("punches");

  // Font size both ways: bigger text, fewer copies.
  await page.focus("#sizeInput");
  await page.keyboard.press("End");
  log("font 48:", await copies("Poncelet"), "copies");
  await page.keyboard.press("Home");
  log("font 10:", await copies("Poncelet"), "copies");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("font 12:", await copies("Poncelet"), "copies");

  // The link the applet would follow, without leaving the port.
  log("link:", await page.getAttribute("#banner", "href"));

  // Back to where it started.
  await page.fill("#punchInput", "Here we go!");
  await page.mouse.move(2, 2);
  log("end:", await bannerText(), "|", await text("#status"));
  await shot("end");
};

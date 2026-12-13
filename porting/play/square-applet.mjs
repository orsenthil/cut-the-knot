// Triangular Numbers in a Square: press through the whole 3..9 cycle, use the
// keyboard on the picture, and Start over.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs square-applet
export default async ({ page, first, log, shot, text }) => {
  const active = () =>
    page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));

  await shot("opening");
  log("opening:", await text("#status"));

  await page.click("#boardBtn");
  log("after pressing the picture:", await text("#status"));
  await shot("next");

  if (!first) return; // the dark run only needs the two screenshots

  // Six more presses: N goes 8, 9, 3, 4, 5, 6 and the colours alternate.
  for (let i = 0; i < 6; i++) await page.click("#nextBtn");
  log("after six more presses:", await text("#status"));
  await shot("n6-again");

  // On to the largest picture, N = 9.
  for (let i = 0; i < 3; i++) await page.click("#nextBtn");
  log("N = 9:", await text("#status"));
  await shot("n9");

  // Keyboard only, on the picture button itself.
  await page.focus("#boardBtn");
  await page.keyboard.press("Enter");
  log("Enter on the picture:", await text("#status"), "focus:", await active());
  await page.keyboard.press("Space");
  log("Space on the picture:", await text("#status"), "focus:", await active());

  await page.click("#resetBtn");
  log("after Start over:", await text("#status"));
  await shot("reset");
};

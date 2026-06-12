// Dev helper: loads a city page in real headless Chrome and screenshots it
// after the rise animation finishes. Usage: node scripts/screenshot.mjs <owner/repo> <outfile> [waitMs]
import puppeteer from "puppeteer-core";

const [slug = "sindresorhus/p-limit", out = "/tmp/gitcity.png", waitMs = "12000"] =
  process.argv.slice(2);

const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  args: ["--window-size=1440,900", "--hide-scrollbars"],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on("console", (msg) => {
  if (msg.type() === "error") console.log("[console.error]", msg.text());
});
page.on("pageerror", (err) => console.log("[pageerror]", err.message));

await page.goto(`http://localhost:3000/${slug}`, {
  waitUntil: "networkidle2",
  timeout: 120_000,
});
// Wait for data load + rise animation.
await new Promise((r) => setTimeout(r, Number(waitMs)));
await page.screenshot({ path: out });
console.log("saved", out);
await browser.close();

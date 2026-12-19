// Takes a picture of the 3D hive scene for the Apiary iPhone widget.
// Run by .github/workflows/snapshot.yml a few times a day. Writes hive.jpg into the folder given as the first argument.
import puppeteer from "puppeteer";

const out = (process.argv[2] || ".") + "/hive.jpg";
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 600, deviceScaleFactor: 1 });
await page.goto("https://mrandersenkm-crypto.github.io/beehive-simulation/#display", { waitUntil: "networkidle0", timeout: 90000 });
// Only the scene: hide the text panel, camera buttons, hive tags and arrows
await page.addStyleTag({ content: ".plate,.cam,#tags,.hnav{display:none!important}" });
// Give the shared hive log, the weather and the scene time to load and settle
await new Promise(r => setTimeout(r, 20000));
const stage = await page.$(".stage canvas");
if (!stage) throw new Error("The scene did not draw");
await stage.screenshot({ path: out, type: "jpeg", quality: 82 });
await browser.close();
console.log("Wrote " + out);

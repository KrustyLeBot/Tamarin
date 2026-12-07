// Renders the launcher icons from branding/*.svg. Run: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const res = join(root, 'app/src/main/res');

// Legacy icon: 48dp; adaptive foreground: 108dp grid.
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(svgPath, px, outFile) {
  const svg = readFileSync(join(root, svgPath), 'utf8');
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`,
  );
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, await page.screenshot({ omitBackground: true, type: 'png' }));
}

for (const [name, scale] of Object.entries(densities)) {
  const dir = join(res, `mipmap-${name}`);
  await render('branding/logo.svg', Math.round(48 * scale), join(dir, 'ic_launcher.png'));
  await render('branding/logo-foreground.svg', Math.round(108 * scale), join(dir, 'ic_launcher_foreground.png'));
}
await browser.close();

mkdirSync(join(res, 'mipmap-anydpi-v26'), { recursive: true });
writeFileSync(join(res, 'values/ic_launcher_background.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0d1f17</color>\n</resources>\n');
writeFileSync(join(res, 'mipmap-anydpi-v26/ic_launcher.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`);

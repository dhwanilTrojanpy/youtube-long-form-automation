// Many stills from ONE bundle (a `remotion still` call bundles every time, about 20 s each).
//   node stills.mjs jobs.json [--entry src/index.ts]
// jobs.json: [{"comp": "CollageTest", "props": {...}, "frame": 8, "out": "/abs/path.jpg", "scale": 0.5}, ...]
// Used by tools/anim_compare.py for the before/after sheets and the tests of single scene kinds.
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const entry = args.includes('--entry') ? args[args.indexOf('--entry') + 1] : 'src/index.ts';
const serveUrl = await bundle({entryPoint: path.resolve(entry), publicDir: path.resolve('public')});
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}});
let bad = 0;
for (const j of jobs) {
  try {
    const composition = await selectComposition({serveUrl, id: j.comp, inputProps: j.props, puppeteerInstance: browser});
    fs.mkdirSync(path.dirname(j.out), {recursive: true});
    await renderStill({serveUrl, composition, inputProps: j.props, frame: Math.min(j.frame || 0, composition.durationInFrames - 1), output: j.out,
      imageFormat: j.out.endsWith('.png') ? 'png' : 'jpeg', jpegQuality: 88, scale: j.scale || 1, puppeteerInstance: browser, timeoutInMilliseconds: 120000});
    console.log('ok', path.basename(j.out));
  } catch (e) { bad++; console.log('FAILED', j.out, String(e).slice(0, 400)); }
}
await browser.close({silent: true});
process.exit(bad ? 1 : 0);

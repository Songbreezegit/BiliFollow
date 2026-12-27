// Rebuild only the toolbar icons with Node.js and sharp.
const path = require('node:path');
const sharp = require('sharp');

const assets = path.join(__dirname, '..', 'extension', 'assets');
async function renderIcons() {
  for (const size of [16, 32, 48, 128]) {
    await sharp(path.join(assets, 'logo.svg'), { density: 288 })
      .resize(size, size)
      .png()
      .toFile(path.join(assets, `icon${size}.png`));
  }
}
renderIcons().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

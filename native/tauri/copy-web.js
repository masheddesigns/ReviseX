const fs = require('fs');
const path = require('path');
const { stageReleaseFiles } = require('../../scripts/generate-release-notes');

const rootDir = path.resolve(__dirname, '..', '..');
const outDir = path.resolve(__dirname, 'www');
const items = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'css',
  'js',
  'icons'
];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const item of items) {
  const src = path.join(rootDir, item);
  const dest = path.join(outDir, item);
  if (fs.existsSync(src)) {
    fs.cpSync(src, dest, { recursive: true });
  }
}
stageReleaseFiles(outDir, { archiveAllowed: true });
console.log('Staged Tauri web assets to', outDir);

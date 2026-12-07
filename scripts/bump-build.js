const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const versionPath = path.join(root, 'js', 'version.js');
const swPath = path.join(root, 'sw.js');

const versionSrc = fs.readFileSync(versionPath, 'utf8');
const buildMatch = versionSrc.match(/build:\s*(\d+)/);
const versionMatch = versionSrc.match(/version:\s*'([^']+)'/);
const currentBuild = buildMatch ? parseInt(buildMatch[1], 10) : 0;
const nextBuild = currentBuild + 1;
const versionStr = versionMatch ? versionMatch[1] : '1.2.0';
const nowISO = new Date().toISOString();

const nextVersionSrc = `(function (global) {
  'use strict';

  global.SSC_APP_INFO = {
    version: '${versionStr}',
    build: ${nextBuild},
    updatedAt: '${nowISO}'
  };
})(window);
`;

fs.writeFileSync(versionPath, nextVersionSrc, 'utf8');

if (fs.existsSync(swPath)) {
  let swSrc = fs.readFileSync(swPath, 'utf8');
  swSrc = swSrc.replace(
    /var CACHE_NAME = CACHE_PREFIX \+ '[^']+';/,
    `var CACHE_NAME = CACHE_PREFIX + 'b${nextBuild}';`
  );
  fs.writeFileSync(swPath, swSrc, 'utf8');
}

console.log(`Bumped SSC Smart Revision Tracker to v${versionStr} (build ${nextBuild}) at ${nowISO}`);

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { nextBuildNumber } = require('./generate-release-notes');

const root = path.resolve(__dirname, '..');
const versionPath = path.join(root, 'js', 'version.js');
const swPath = path.join(root, 'sw.js');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(versionPath, 'utf8'), context);

const current = context.window.SSC_APP_INFO;
const info = {
  version: current.version,
  build: nextBuildNumber(),
  updatedAt: new Date().toISOString()
};

fs.writeFileSync(versionPath, 'window.SSC_APP_INFO = ' + JSON.stringify(info, null, 2) + ';\n');
const serviceWorker = fs.readFileSync(swPath, 'utf8');
fs.writeFileSync(swPath, serviceWorker.replace(
  /var CACHE_NAME = CACHE_PREFIX \+ '[^']+';/,
  `var CACHE_NAME = CACHE_PREFIX + 'b${info.build}';`
));

console.log(`Prepared SSC Smart Revision Tracker v${info.version} (build ${info.build})`);

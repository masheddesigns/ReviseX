const fs = require('node:fs');
const path = require('node:path');

const resources = path.join(__dirname, 'android', 'app', 'src', 'main', 'res');
const svg = fs.readFileSync(path.resolve(__dirname, '../../icons/icon.svg'), 'utf8');
// The Revise X app icon has one solid tile followed by the two paths of the mark.
const paths = Array.from(svg.matchAll(/<path d="([A-Za-z0-9.,\s-]+)" fill="(#[0-9a-f]{6})"\s*\/>/gi));
if (!svg.includes('viewBox="0 0 512 512"') || paths.length !== 3) {
  throw new Error('Update the Android icon generator for the new Revise X SVG structure.');
}

const [tile, ...mark] = paths;
const androidPath = ([, data, color]) =>
  `    <path android:pathData="${data}" android:fillColor="${color}" />`;
const vector = (size, contents) =>
  `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${size}dp" android:height="${size}dp"
    android:viewportWidth="${size}" android:viewportHeight="${size}">
${contents}
</vector>\n`;

// Android masks the central 66dp of a 108dp layer. The scaling keeps the mark inside that area.
const foreground = vector(108, `  <group android:scaleX="0.125" android:scaleY="0.125"
      android:translateX="22" android:translateY="22">
${mark.map(androidPath).join('\n')}
  </group>`);
const adaptive = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/revise_x_launcher_background" />
  <foreground android:drawable="@drawable/revise_x_launcher_foreground" />
</adaptive-icon>\n`;
const legacy = vector(512, paths.map(androidPath).join('\n'));
const roundTile = ['', 'M256 0A256 256 0 1 0 256 512A256 256 0 1 0 256 0Z', tile[2]];
const legacyRound = vector(512, [roundTile, ...mark].map(androidPath).join('\n'));

function writeResource(directory, name, contents) {
  const target = path.join(resources, directory);
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, name + '.xml'), contents);
}

writeResource('drawable', 'revise_x_launcher_foreground', foreground);
writeResource('values', 'revise_x_launcher', `<resources>
  <color name="revise_x_launcher_background">${tile[2]}</color>
</resources>\n`);
writeResource('mipmap-anydpi', 'ic_launcher', legacy);
writeResource('mipmap-anydpi', 'ic_launcher_round', legacyRound);
writeResource('mipmap-anydpi-v26', 'ic_launcher', adaptive);
writeResource('mipmap-anydpi-v26', 'ic_launcher_round', adaptive);

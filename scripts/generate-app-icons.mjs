import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { iconGroup, LOGO_MUSLIM_COLOR } from "./logo-art.mjs";

const root = process.cwd();
const iconsDir = path.join(root, "public", "icons");
const faviconPath = path.join(root, "app", "favicon.ico");

const CREAM_CENTER = "#fdfaf2";
const CREAM_EDGE = "#f2e7d2";

function iconSvg(size, iconRatio, { rounded = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <radialGradient id="bg" cx="50%" cy="42%" r="72%">
        <stop offset="0%" stop-color="${CREAM_CENTER}" />
        <stop offset="100%" stop-color="${CREAM_EDGE}" />
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="url(#bg)" />
    ${iconGroup({ size, ratio: iconRatio, color: LOGO_MUSLIM_COLOR })}
  </svg>`;
}

async function writePng(size, iconRatio, file) {
  const svg = iconSvg(size, iconRatio);
  await sharp(Buffer.from(svg)).png().toFile(file);
}

function writeIco(images) {
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * images.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = images.map(({ size, buffer }) => {
    const entry = Buffer.alloc(entrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buffer.length;
    return entry;
  });

  return Buffer.concat([
    header,
    ...entries,
    ...images.map(({ buffer }) => buffer),
  ]);
}

await fs.mkdir(iconsDir, { recursive: true });

await writePng(192, 0.62, path.join(iconsDir, "icon-192.png"));
await writePng(512, 0.62, path.join(iconsDir, "icon-512.png"));
await writePng(512, 0.55, path.join(iconsDir, "icon-maskable-512.png"));
await writePng(180, 0.62, path.join(iconsDir, "apple-touch-icon.png"));

const faviconSizes = [16, 32, 48];
const faviconImages = [];

for (const size of faviconSizes) {
  const buffer = await sharp(Buffer.from(iconSvg(size, 0.72, { rounded: true })))
    .png()
    .toBuffer();
  faviconImages.push({ size, buffer });
}

await fs.writeFile(faviconPath, writeIco(faviconImages));

console.log("Generated compact-logo PWA icons and favicon.");

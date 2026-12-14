import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const iconsDir = path.join(root, "public", "icons");
const faviconPath = path.join(root, "app", "favicon.ico");

const GOLD_START = "#c99a35";
const GOLD_END = "#9d6816";
const CREAM_CENTER = "#fdfaf2";
const CREAM_EDGE = "#f2e7d2";

const MOSQUE_PATH =
  "M400 0c5 0 9.8 2.4 12.8 6.4c34.7 46.3 78.1 74.9 133.5 111.5c0 0 0 0 0 0s0 0 0 0c5.2 3.4 10.5 7 16 10.6c28.9 19.2 45.7 51.7 45.7 86.1c0 28.6-11.3 54.5-29.8 73.4l-356.4 0c-18.4-19-29.8-44.9-29.8-73.4c0-34.4 16.7-66.9 45.7-86.1c5.4-3.6 10.8-7.1 16-10.6c0 0 0 0 0 0s0 0 0 0C309.1 81.3 352.5 52.7 387.2 6.4c3-4 7.8-6.4 12.8-6.4zM288 512l0-72c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 72-48 0c-17.7 0-32-14.3-32-32l0-128c0-17.7 14.3-32 32-32l416 0c17.7 0 32 14.3 32 32l0 128c0 17.7-14.3 32-32 32l-48 0 0-72c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 72-64 0 0-58c0-19-8.4-37-23-49.2L400 384l-25 20.8C360.4 417 352 435 352 454l0 58-64 0zM70.4 5.2c5.7-4.3 13.5-4.3 19.2 0l16 12C139.8 42.9 160 83.2 160 126l0 2L0 128l0-2C0 83.2 20.2 42.9 54.4 17.2l16-12zM0 160l160 0 0 136.6c-19.1 11.1-32 31.7-32 55.4l0 128c0 9.6 2.1 18.6 5.8 26.8c-6.6 3.4-14 5.2-21.8 5.2l-64 0c-26.5 0-48-21.5-48-48L0 176l0-16z";

function iconSvg(size, logoRatio, transparent = false) {
  const logoWidth = size * logoRatio;
  const scale = logoWidth / 640;
  const logoHeight = 512 * scale;
  const tx = (size - logoWidth) / 2;
  const ty = (size - logoHeight) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      ${
        transparent
          ? ""
          : `<radialGradient id="bg" cx="50%" cy="42%" r="72%">
        <stop offset="0%" stop-color="${CREAM_CENTER}" />
        <stop offset="100%" stop-color="${CREAM_EDGE}" />
      </radialGradient>`
      }
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${GOLD_START}" />
        <stop offset="100%" stop-color="${GOLD_END}" />
      </linearGradient>
    </defs>
    ${transparent ? "" : `<rect width="${size}" height="${size}" fill="url(#bg)" />`}
    <g transform="translate(${tx} ${ty}) scale(${scale})" fill="url(#gold)">
      <path d="${MOSQUE_PATH}" />
    </g>
  </svg>`;
}

async function writePng(size, logoRatio, file) {
  const svg = iconSvg(size, logoRatio);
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
  const buffer = await sharp(Buffer.from(iconSvg(size, 0.95, true)))
    .png()
    .toBuffer();
  faviconImages.push({ size, buffer });
}

await fs.writeFile(faviconPath, writeIco(faviconImages));

console.log("Generated light-gold PWA icons and favicon.");

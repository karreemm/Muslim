import path from "node:path";
import sharp from "sharp";

import { logoGroup, logoHtml } from "./logo-art.mjs";

const root = process.cwd();
const width = 1200;
const height = 630;
const logoHeight = 92;
const logoX = 92;
const logoY = 205;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="bg" cx="30%" cy="35%" r="85%">
      <stop offset="0%" stop-color="#fdfaf2" />
      <stop offset="100%" stop-color="#f1e4cb" />
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)" />
  ${logoGroup({ height: logoHeight, x: logoX, y: logoY })}
  <text x="${logoX + 2}" y="360" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#6c5635">Quran · Hadith · Azkar · Prayer Times</text>
  <text x="${logoX + 2}" y="404" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#6c5635">All a Muslim needs in one place.</text>
  <circle cx="1010" cy="145" r="150" fill="#c99a35" opacity="0.08" />
  <circle cx="1120" cy="520" r="220" fill="#0e5a47" opacity="0.06" />
</svg>`;

await sharp(Buffer.from(svg))
  .png()
  .toFile(path.join(root, "public", "images", "og-image.png"));

const readmeLogoHeight = 112;
await sharp(Buffer.from(logoHtml({ height: readmeLogoHeight })))
  .png()
  .toFile(path.join(root, "public", "readme-images", "logo.png"));

console.log("Generated public/images/og-image.png");
console.log("Generated public/readme-images/logo.png");

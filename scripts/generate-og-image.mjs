import path from "node:path";
import sharp from "sharp";

const MOSQUE_PATH =
  "M400 0c5 0 9.8 2.4 12.8 6.4c34.7 46.3 78.1 74.9 133.5 111.5c0 0 0 0 0 0s0 0 0 0c5.2 3.4 10.5 7 16 10.6c28.9 19.2 45.7 51.7 45.7 86.1c0 28.6-11.3 54.5-29.8 73.4l-356.4 0c-18.4-19-29.8-44.9-29.8-73.4c0-34.4 16.7-66.9 45.7-86.1c5.4-3.6 10.8-7.1 16-10.6c0 0 0 0 0 0s0 0 0 0C309.1 81.3 352.5 52.7 387.2 6.4c3-4 7.8-6.4 12.8-6.4zM288 512l0-72c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 72-48 0c-17.7 0-32-14.3-32-32l0-128c0-17.7 14.3-32 32-32l416 0c17.7 0 32 14.3 32 32l0 128c0 17.7-14.3 32-32 32l-48 0 0-72c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 72-64 0 0-58c0-19-8.4-37-23-49.2L400 384l-25 20.8C360.4 417 352 435 352 454l0 58-64 0zM70.4 5.2c5.7-4.3 13.5-4.3 19.2 0l16 12C139.8 42.9 160 83.2 160 126l0 2L0 128l0-2C0 83.2 20.2 42.9 54.4 17.2l16-12zM0 160l160 0 0 136.6c-19.1 11.1-32 31.7-32 55.4l0 128c0 9.6 2.1 18.6 5.8 26.8c-6.6 3.4-14 5.2-21.8 5.2l-64 0c-26.5 0-48-21.5-48-48L0 176l0-16z";

const width = 1200;
const height = 630;
const logoScale = 84 / 640;
const logoX = 92;
const logoY = (height - 512 * logoScale) / 2;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="bg" cx="30%" cy="35%" r="85%">
      <stop offset="0%" stop-color="#fdfaf2" />
      <stop offset="100%" stop-color="#f1e4cb" />
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c99a35" />
      <stop offset="100%" stop-color="#9d6816" />
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)" />
  <g transform="translate(${logoX} ${logoY}) scale(${logoScale})" fill="url(#gold)">
    <path d="${MOSQUE_PATH}" />
  </g>
  <text x="92" y="470" font-family="Georgia, 'Times New Roman', serif" font-size="58" font-weight="700" fill="#3a2912">Muslim</text>
  <text x="94" y="520" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#6c5635">Quran · Hadith · Azkar · Prayer Times</text>
  <circle cx="1010" cy="145" r="150" fill="#c99a35" opacity="0.08" />
  <circle cx="1120" cy="520" r="220" fill="#174f48" opacity="0.06" />
</svg>`;

await sharp(Buffer.from(svg))
  .png()
  .toFile(path.join(process.cwd(), "public", "images", "og-image.png"));

console.log("Generated public/images/og-image.png");

// Génère les icônes PNG de l'app à partir du logo SVG (à relancer seulement si le logo change).
// Usage : node scripts/generate-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const logo = (fond, marge = 0) => {
  const s = 512;
  const k = (s - 2 * marge) / 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" ${fond ? "" : `rx="${112}"`} fill="#090B10"/>
  <g transform="translate(${marge} ${marge}) scale(${k})">
    <rect x="4" y="4" width="56" height="56" rx="14" fill="#171D28"/>
    <path d="M18 40 L32 26 L46 40" fill="none" stroke="#3478F6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24 48 L40 48" stroke="#62A5FF" stroke-width="5" stroke-linecap="round"/>
  </g>
</svg>`;
};

await mkdir("public/icons", { recursive: true });
await writeFile("public/icons/icon.svg", logo(false));
const plein = Buffer.from(logo(true));
const masquable = Buffer.from(logo(true, 72));
await sharp(plein).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(plein).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(masquable).resize(512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(plein).resize(180).png().toFile("public/icons/apple-touch-icon.png");
console.log("Icônes générées dans public/icons/");

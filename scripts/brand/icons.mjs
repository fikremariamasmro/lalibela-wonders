// The apps' icons from the brand mark (docs/standards/pwa.md): a gold cross on the brand brown.
// Writes, into each app's public/icons/:
//   icon.svg, icon-192.png, icon-512.png      rounded square, for browsers and Android ("any")
//   maskable-512.png                          full-bleed square, the cross inside the 80% safe zone (Android adaptive icons)
//   apple-touch-icon.png (180)                full-bleed square: iOS rounds it itself and shows black behind transparency
//   badge-96.png                              white cross on transparent: Android's status-bar badge for notifications
//   favicon-32.png
// Run after changing the mark: node scripts/brand/icons.mjs (after pnpm install).
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
// sharp comes with the import-resources script's dependencies.
const require = createRequire(join(root, "scripts", "import-resources", "package.json"));
const sharp = require("sharp");

const BROWN = "#6B4F3A";
const GOLD = "#E0A106";
// The cross on a 512 grid, centred: bars 48 wide, the arms at 208–256.
const CROSS = "M232 104h48v104h104v48H280v152h-48V256H128v-48h104z";

const svg = ({ rounded = true, scale = 1, background = BROWN, fill = GOLD } = {}) => {
  const t = (1 - scale) * 256;
  const bg = background ? `<rect width="512" height="512"${rounded ? ' rx="112"' : ""} fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Lalibela Wonders">
  ${bg}
  <path d="${CROSS}" fill="${fill}" transform="translate(${t} ${t}) scale(${scale})"/>
</svg>
`;
};

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

const files = {
  "icon.svg": svg(),
  "icon-192.png": [svg(), 192],
  "icon-512.png": [svg(), 512],
  "maskable-512.png": [svg({ rounded: false, scale: 0.8 }), 512],
  "apple-touch-icon.png": [svg({ rounded: false, scale: 0.85 }), 180],
  "badge-96.png": [svg({ background: null, fill: "#FFFFFF", scale: 1.25 }), 96],
  "favicon-32.png": [svg(), 32],
};

for (const app of ["web", "shop", "media", "admin"]) {
  const dir = join(root, "apps", app, "public", "icons");
  mkdirSync(dir, { recursive: true });
  for (const [name, spec] of Object.entries(files)) {
    writeFileSync(join(dir, name), typeof spec === "string" ? spec : await png(...spec));
  }
  console.log(`apps/${app}/public/icons: ${Object.keys(files).join(", ")}`);
}

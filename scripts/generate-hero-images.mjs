// Pre-renders the homepage hero into fixed responsive WebP files at build
// time, served as static files from /public/hero. The hero used to go
// through astro:assets' <Image>, which on this SSR site (output: 'server')
// optimizes on every request via the /_image endpoint instead of at build
// time — each first hit paid the full sharp resize cost (~800ms) with no
// disk cache surviving between serverless invocations on Vercel.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

// The first photo is the page's LCP and keeps its original file names. The rest
// of the carousel is cropped to 16:9 and stops at its sources' own width.
const PHOTOS = [
  { source: 'app/assets/hero-poster.webp', name: 'hero', widths: [480, 768, 1080, 1440, 1920] },
  { source: 'app/assets/vista-al-volcan.webp', name: 'terraza', widths: [480, 768, 1080, 1400] },
  { source: 'app/assets/casa-completa.webp', name: 'casa', widths: [480, 768, 1080, 1400] },
  { source: 'app/assets/casa-perro.webp', name: 'jardin', widths: [480, 768, 1080, 1400] },
];
const OUT_DIR = 'public/hero';
const QUALITY = 65;

if (!existsSync(OUT_DIR)) await mkdir(OUT_DIR, { recursive: true });

const jobs = PHOTOS.flatMap(({ source, name, widths }) => widths.map(width =>
  sharp(source)
    .resize({ width, height: Math.round((width * 9) / 16), fit: 'cover' })
    .webp({ quality: QUALITY })
    .toFile(`${OUT_DIR}/${name}-${width}.webp`)
));
await Promise.all(jobs);

console.log(`generated ${jobs.length} hero images in ${OUT_DIR}`);

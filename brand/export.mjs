#!/usr/bin/env node
// Reproducible brand asset exports built with Node.js built-ins only.
// Reads the genuine repository masters and writes deterministic exports +
// a manifest. It never edits masters, package dist output or product repos.
//
// Usage:
//   node brand/export.mjs
//   node brand/export.mjs --out /tmp/brand-export-check
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const brandDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(brandDir, "..");
const outArg = process.argv.indexOf("--out");
const outDir =
  outArg >= 0 && process.argv[outArg + 1]
    ? resolve(process.argv[outArg + 1])
    : join(brandDir, "exports");

if (outDir === brandDir || outDir === root || outDir === resolve(outDir, "/")) {
  throw new Error(`Refusing to replace unsafe export directory: ${outDir}`);
}

const SOURCE = {
  parent: "apps/site/src/kasitek.png",
  products: "packages/design/src/brand.tsx",
  packageVersion: "packages/design/package.json",
};

function read(rel) {
  return readFileSync(join(root, rel));
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function xml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* -------------------------------------------------------------------------
 * Masters
 * ---------------------------------------------------------------------- */

const parentPng = read(SOURCE.parent);
const brandSource = read(SOURCE.products).toString("utf8");
const packageJson = JSON.parse(read(SOURCE.packageVersion).toString("utf8"));

const brandPattern =
  /id: "(nexus|spectra|ripple|vessel)",\s*name: "([^"]+)",\s*tagline: "([^"]+)",\s*lightHex: "([^"]+)",\s*darkHex: "([^"]+)",\s*viewBox: "([^"]+)"/g;
const products = [...brandSource.matchAll(brandPattern)].map((match) => ({
  id: match[1],
  name: match[2],
  tagline: match[3],
  lightHex: match[4],
  darkHex: match[5],
  viewBox: match[6],
}));
const geometryPattern =
  /^\s{2}(nexus|spectra|ripple|vessel): \{\s*transform: "([^"]+)",\s*d: "([^"]+)",\s*\},?$/gm;
const geometry = {};
for (const match of brandSource.matchAll(geometryPattern)) {
  geometry[match[1]] = { transform: match[2], d: match[3] };
}
if (
  products.length !== 4 ||
  products.some((product) => !geometry[product.id])
) {
  throw new Error(
    `Could not read all four product marks from ${SOURCE.products}. Update brand/export.mjs if the master format changed.`,
  );
}

/* -------------------------------------------------------------------------
 * Minimal PNG decode / resample / encode (8-bit RGBA, non-interlaced)
 * ---------------------------------------------------------------------- */

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Parent master is not a PNG file.");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      const colorType = data[9];
      const compression = data[10];
      const filter = data[11];
      const interlace = data[12];
      if (
        bitDepth !== 8 ||
        colorType !== 6 ||
        compression !== 0 ||
        filter !== 0 ||
        interlace !== 0
      ) {
        throw new Error(
          "PNG decoder supports 8-bit RGBA non-interlaced masters only.",
        );
      }
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  const stride = width * 4;
  const raw = inflateSync(Buffer.concat(idat));
  if (raw.length !== height * (stride + 1)) {
    throw new Error("Unexpected PNG scanline size.");
  }
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const scan = raw.subarray(rowStart + 1, rowStart + 1 + stride);
    const row = y * stride;
    const prev = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i += 1) {
      const a = i >= 4 ? pixels[row + i - 4] : 0;
      const b = prev ? prev[i] : 0;
      const c = prev && i >= 4 ? prev[i - 4] : 0;
      let value;
      if (filter === 0) value = scan[i];
      else if (filter === 1) value = scan[i] + a;
      else if (filter === 2) value = scan[i] + b;
      else if (filter === 3) value = scan[i] + ((a + b) >> 1);
      else if (filter === 4) value = scan[i] + paeth(a, b, c);
      else throw new Error(`Unsupported PNG filter ${filter}.`);
      pixels[row + i] = value & 0xff;
    }
  }
  return { width, height, pixels };
}

function resample(image, targetWidth, targetHeight) {
  const source = image;
  const output = Buffer.alloc(targetWidth * targetHeight * 4);
  const scaleX = source.width / targetWidth;
  const scaleY = source.height / targetHeight;
  for (let ty = 0; ty < targetHeight; ty += 1) {
    const y0 = ty * scaleY;
    const y1 = (ty + 1) * scaleY;
    const syStart = Math.max(0, Math.floor(y0));
    const syEnd = Math.min(source.height, Math.ceil(y1));
    for (let tx = 0; tx < targetWidth; tx += 1) {
      const x0 = tx * scaleX;
      const x1 = (tx + 1) * scaleX;
      const sxStart = Math.max(0, Math.floor(x0));
      const sxEnd = Math.min(source.width, Math.ceil(x1));
      let total = 0;
      let alpha = 0;
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let sy = syStart; sy < syEnd; sy += 1) {
        const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
        if (wy <= 0) continue;
        for (let sx = sxStart; sx < sxEnd; sx += 1) {
          const wx = Math.min(x1, sx + 1) - Math.max(x0, sx);
          if (wx <= 0) continue;
          const weight = wx * wy;
          const index = (sy * source.width + sx) * 4;
          const a = source.pixels[index + 3] / 255;
          total += weight;
          alpha += a * weight;
          red += source.pixels[index] * a * weight;
          green += source.pixels[index + 1] * a * weight;
          blue += source.pixels[index + 2] * a * weight;
        }
      }
      const targetIndex = (ty * targetWidth + tx) * 4;
      if (total > 0 && alpha > 0) {
        output[targetIndex] = Math.round(red / alpha);
        output[targetIndex + 1] = Math.round(green / alpha);
        output[targetIndex + 2] = Math.round(blue / alpha);
        output[targetIndex + 3] = Math.round((alpha / total) * 255);
      }
    }
  }
  return { width: targetWidth, height: targetHeight, pixels: output };
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

function encodePng(image) {
  const { width, height, pixels } = image;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const table = Buffer.alloc(16 * entries.length);
  let offset = 6 + table.length;
  entries.forEach(({ size, png }, index) => {
    const at = index * 16;
    table[at] = size >= 256 ? 0 : size;
    table[at + 1] = size >= 256 ? 0 : size;
    table[at + 2] = 0;
    table[at + 3] = 0;
    table.writeUInt16LE(1, at + 4);
    table.writeUInt16LE(32, at + 6);
    table.writeUInt32LE(png.length, at + 8);
    table.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, table, ...entries.map((entry) => entry.png)]);
}

/* -------------------------------------------------------------------------
 * SVG exports
 * ---------------------------------------------------------------------- */

function productMarkSvg(product, surface) {
  const fill =
    surface === "dark"
      ? product.darkHex
      : surface === "light"
        ? product.lightHex
        : surface === "mono-dark"
          ? "#f2f2f4"
          : "#202228";
  const geo = geometry[product.id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${product.viewBox}" role="img" aria-label="${xml(product.name)}"><title>${xml(product.name)}</title><path fill="${fill}" fill-rule="evenodd" transform="${geo.transform}" d="${geo.d}"/></svg>\n`;
}

const repoPreviews = [
  {
    id: "evals",
    label: "Evals",
    pkg: "Kasitek-Labs/evals",
    title: "Regression evaluation for agents",
    accent: "#E9FA37",
    lightAccent: "#5A6400",
    product: "spectra",
    cmd: "npm run eval -- --suite core",
  },
  {
    id: "agents",
    label: "Agents",
    pkg: "Kasitek-Labs/agents",
    title: "Production agent orchestration",
    accent: "#AE68FA",
    lightAccent: "#7032BC",
    product: "nexus",
    cmd: "npx @kasitek-labs/agents start",
  },
  {
    id: "runtime",
    label: "Runtime",
    pkg: "Kasitek-Labs/runtime",
    title: "Deterministic agent execution engine",
    accent: "#47D5B2",
    lightAccent: "#006F5B",
    product: null,
    cmd: "cargo run --release",
  },
  {
    id: "memory",
    label: "Memory",
    pkg: "Kasitek-Labs/memory",
    title: "Structured memory & retrieval",
    accent: "#79B3FC",
    lightAccent: "#275CA8",
    product: null,
    cmd: "npm test --workspace memory",
  },
  {
    id: "execution",
    label: "Execution",
    pkg: "Kasitek-Labs/execution",
    title: "Isolated tool execution sandbox",
    accent: "#EDB865",
    lightAccent: "#875000",
    product: null,
    cmd: "npm run sandbox -- --check",
  },
];

function socialSvg(repo, theme, parentSmallDataUri) {
  const dark = theme === "dark";
  const bg = dark ? "#141416" : "#ffffff";
  const ink = dark ? "#f2f2f4" : "#202228";
  const muted = dark ? "#aaaab4" : "#616773";
  const border = dark ? "#35353a" : "#d3d6db";
  const accent = dark ? repo.accent : repo.lightAccent;
  const mark = repo.product
    ? (() => {
        const product = products.find((item) => item.id === repo.product);
        const geo = geometry[product.id];
        return `<svg x="80" y="72" width="48" height="48" viewBox="${product.viewBox}"><path fill="${dark ? product.darkHex : product.lightHex}" fill-rule="evenodd" transform="${geo.transform}" d="${geo.d}"/></svg>`;
      })()
    : `<image x="80" y="72" width="48" height="48" href="data:image/png;base64,${parentSmallDataUri}"/>`;
  const command = `$ ${repo.cmd}`;
  const pillWidth = Math.ceil(48 + command.length * 14.4);
  const label = xml(`${repo.pkg} social preview (${theme})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640" role="img" aria-label="${label}"><title>${xml(repo.pkg)}</title><rect x="1" y="1" width="1278" height="638" rx="24" fill="${bg}" stroke="${border}" stroke-width="2"/>${mark}<text x="146" y="104" fill="${muted}" font-family="Geist Mono, ui-monospace, monospace" font-size="28">${xml(repo.pkg)}</text><rect x="${1200 - pillWidth}" y="72" width="${pillWidth}" height="44" rx="22" fill="none" stroke="${accent}" stroke-width="1.5"/><text x="${1200 - pillWidth / 2}" y="101" text-anchor="middle" fill="${accent}" font-family="Geist Mono, ui-monospace, monospace" font-size="20">1280 × 640</text><text x="80" y="320" fill="${ink}" font-family="Geist, system-ui, sans-serif" font-size="52" font-weight="600" letter-spacing="-1.8">${xml(repo.title)}</text><rect x="80" y="408" width="${pillWidth}" height="72" rx="12" fill="${accent}" fill-opacity="0.12"/><text x="112" y="454" fill="${ink}" font-family="Geist Mono, ui-monospace, monospace" font-size="24">${xml(command)}</text><text x="1200" y="582" text-anchor="end" fill="${muted}" font-family="Geist, system-ui, sans-serif" font-size="22" font-weight="500">KasiTek Labs</text></svg>\n`;
}

/* -------------------------------------------------------------------------
 * Build exports
 * ---------------------------------------------------------------------- */

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const files = [];
function write(rel, content, meta) {
  const target = join(outDir, rel);
  mkdirSync(dirname(target), { recursive: true });
  const buffer = Buffer.isBuffer(content)
    ? content
    : Buffer.from(content, "utf8");
  writeFileSync(target, buffer);
  files.push({ path: rel, ...meta, sha256: sha256(buffer) });
}

const parent = decodePng(parentPng);
const sizes = [16, 32, 48, 180, 192, 512];
const pngBySize = new Map();
for (const size of sizes) {
  const resized = resample(parent, size, size);
  const png = encodePng(resized);
  pngBySize.set(size, png);
  const name =
    size === 180
      ? "apple-touch-icon.png"
      : size === 192 || size === 512
        ? `icon-${size}.png`
        : `favicon-${size}.png`;
  write(`parent/${name}`, png, {
    kind: "favicon",
    format: "PNG",
    width: size,
    height: size,
  });
}

const parent64 = encodePng(resample(parent, 64, 64));
const parentDataUri = parentPng.toString("base64");
write(`parent/kasitek-mark-500.png`, parentPng, {
  kind: "parent-mark",
  format: "PNG",
  width: parent.width,
  height: parent.height,
});
write(
  "parent/favicon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" role="img" aria-label="KasiTek Labs"><title>KasiTek Labs</title><image width="500" height="500" href="data:image/png;base64,${parentDataUri}"/></svg>\n`,
  { kind: "favicon", format: "SVG", width: 500, height: 500 },
);
write(
  "parent/favicon.ico",
  encodeIco([16, 32, 48].map((size) => ({ size, png: pngBySize.get(size) }))),
  { kind: "favicon", format: "ICO", sizes: [16, 32, 48] },
);

const surfaceFiles = [
  { surface: "dark", suffix: "on-dark", meta: "dark" },
  { surface: "light", suffix: "on-light", meta: "light" },
  { surface: "mono-dark", suffix: "mono-light", meta: "mono-dark" },
  { surface: "mono-light", suffix: "mono-dark", meta: "mono-light" },
];
for (const product of products) {
  for (const item of surfaceFiles) {
    write(
      `products/${product.id}-mark-${item.suffix}.svg`,
      productMarkSvg(product, item.surface),
      {
        kind: "product-mark",
        format: "SVG",
        product: product.id,
        surface: item.meta,
      },
    );
  }
}

const parentSmallDataUri = parent64.toString("base64");
for (const repo of repoPreviews) {
  for (const theme of ["dark", "light"]) {
    write(
      `social/${repo.id}-social-${theme}.svg`,
      socialSvg(repo, theme, parentSmallDataUri),
      {
        kind: "social-preview",
        format: "SVG",
        width: 1280,
        height: 640,
        surface: theme,
        repo: repo.id,
      },
    );
  }
}

const manifest = {
  schema: 1,
  generator: "brand/export.mjs",
  packageVersion: packageJson.version,
  approval: "not-recorded",
  notice:
    "Generated from existing repository masters. No owner approval, trademark licence or release approval is recorded by this manifest.",
  sources: {
    [SOURCE.parent]: sha256(parentPng),
    [SOURCE.products]: sha256(Buffer.from(brandSource, "utf8")),
  },
  files: files.sort((a, b) => a.path.localeCompare(b.path)),
};
writeFileSync(
  join(outDir, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

console.log(
  `Wrote ${files.length} brand exports to ${relative(root, outDir) || "."}/ (manifest schema ${manifest.schema})`,
);

#!/usr/bin/env node
// Deterministic Chromium visual regression checks for the built design hub.
// Baselines are reviewed PNGs under scripts/quality/visual-baselines/.
// CI compare-only; update baselines locally with --update-baselines after review.
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { formatBytes } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");

const CASES = [
  {
    name: "overview-light-1320",
    route: "overview",
    width: 1320,
    height: 900,
    prefs: {
      mode: "light",
      accent: "teal",
      density: "comfortable",
      uiSize: 14,
      contentSize: 15,
      codeSize: 13,
    },
  },
  {
    name: "forms-dark-1320",
    route: "components/forms",
    width: 1320,
    height: 900,
    prefs: {
      mode: "dark",
      accent: "nexus",
      density: "compact",
      uiSize: 14,
      contentSize: 15,
      codeSize: 13,
    },
  },
  {
    name: "playground-dark-390",
    route: "patterns/playground",
    width: 390,
    height: 844,
    prefs: {
      mode: "dark",
      accent: "spectra",
      density: "compact",
      uiSize: 14,
      contentSize: 15,
      codeSize: 13,
    },
  },
  {
    name: "governance-light-390",
    route: "standards/governance",
    width: 390,
    height: 844,
    prefs: {
      mode: "light",
      accent: "teal",
      density: "comfortable",
      uiSize: 14,
      contentSize: 15,
      codeSize: 13,
    },
  },
];

const STORAGE_KEY = "kasitek-design:site:v1";

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg === "--update-baselines") options.update = true;
    else if (arg === "--force-update") options.forceUpdate = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--site") options.site = resolve(process.cwd(), value);
      else if (arg === "--baselines")
        options.baselines = resolve(process.cwd(), value);
      else if (arg === "--diff-dir")
        options.diffDir = resolve(process.cwd(), value);
      else if (arg === "--only") options.only = value;
      else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

function hash(buffer) {
  return createHash("sha256").update(buffer).digest("hex").slice(0, 16);
}

async function capture(browser, fileUrl, testCase) {
  const context = await browser.newContext({
    viewport: { width: testCase.width, height: testCase.height },
    deviceScaleFactor: 1,
    colorScheme: testCase.prefs.mode === "dark" ? "dark" : "light",
    reducedMotion: "reduce",
    locale: "en-US",
    timezoneId: "UTC",
  });
  const page = await context.newPage();
  await page.addInitScript(
    ([key, prefs]) => {
      try {
        localStorage.setItem(key, JSON.stringify(prefs));
      } catch {
        /* file URLs can restrict storage; defaults still render */
      }
    },
    [STORAGE_KEY, testCase.prefs],
  );
  await page.goto(`${fileUrl}#/${testCase.route}`, { waitUntil: "load" });
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolveFrame) =>
      requestAnimationFrame(() => requestAnimationFrame(resolveFrame)),
    );
    window.scrollTo(0, 0);
  });
  const buffer = await page.screenshot({
    type: "png",
    animations: "disabled",
    caret: "hide",
    scale: "css",
    fullPage: false,
  });
  await context.close();
  return buffer;
}

async function pixelDiff(browser, expected, actual) {
  const page = await browser.newPage();
  try {
    const result = await page.evaluate(
      async ([expectedBase64, actualBase64]) => {
        const load = async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          return {
            width: canvas.width,
            height: canvas.height,
            data: context.getImageData(0, 0, canvas.width, canvas.height).data,
          };
        };
        const before = await load(expectedBase64);
        const after = await load(actualBase64);
        if (before.width !== after.width || before.height !== after.height) {
          return {
            dimensionMismatch: true,
            before: [before.width, before.height],
            after: [after.width, after.height],
          };
        }
        const diff = new Uint8ClampedArray(after.data.length);
        let changed = 0;
        let minX = before.width;
        let minY = before.height;
        let maxX = -1;
        let maxY = -1;
        for (let index = 0; index < before.data.length; index += 4) {
          const delta =
            Math.abs(before.data[index] - after.data[index]) +
            Math.abs(before.data[index + 1] - after.data[index + 1]) +
            Math.abs(before.data[index + 2] - after.data[index + 2]) +
            Math.abs(before.data[index + 3] - after.data[index + 3]);
          if (delta > 0) {
            changed++;
            const pixel = index / 4;
            const x = pixel % before.width;
            const y = Math.floor(pixel / before.width);
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
            // Highlight changed pixels in red, keep unchanged pixels faded.
            diff[index] = 255;
            diff[index + 1] = 64;
            diff[index + 2] = 64;
            diff[index + 3] = 255;
          } else {
            diff[index] = after.data[index];
            diff[index + 1] = after.data[index + 1];
            diff[index + 2] = after.data[index + 2];
            diff[index + 3] = 70;
          }
        }
        const diffCanvas = document.createElement("canvas");
        diffCanvas.width = before.width;
        diffCanvas.height = before.height;
        diffCanvas
          .getContext("2d")
          .putImageData(new ImageData(diff, before.width, before.height), 0, 0);
        return {
          dimensionMismatch: false,
          width: before.width,
          height: before.height,
          changedPixels: changed,
          totalPixels: before.width * before.height,
          percent: (changed / (before.width * before.height)) * 100,
          boundingBox: changed ? { minX, minY, maxX, maxY } : null,
          diffPngBase64: changed
            ? diffCanvas.toDataURL("image/png").split(",")[1]
            : null,
        };
      },
      [expected.toString("base64"), actual.toString("base64")],
    );
    if (result.diffPngBase64) {
      return {
        ...result,
        diffPng: Buffer.from(result.diffPngBase64, "base64"),
        diffPngBase64: undefined,
      };
    }
    return result;
  } finally {
    await page.close();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/check-visual.mjs [options]

Compares deterministic screenshots of the built hub against committed baselines.
Run \`npm run build\` first. Use --update-baselines locally only after visual review.

Options:
  --site <file>            Built hub HTML (default: apps/site/dist/index.html)
  --baselines <dir>        Baseline directory (default: scripts/quality/visual-baselines)
  --diff-dir <dir>         Failure artifacts directory (default: artifacts/visual)
  --only <name>            Run a single named view (local debugging/fixtures)
  --update-baselines       Write/replace baselines (blocked in CI unless --force-update)
  --force-update           Allow baseline updates in CI (not recommended)
  --json                   Machine-readable output
`);
    return;
  }
  const site =
    options.site ?? join(repositoryRoot, "apps/site/dist/index.html");
  const baselinesDir = options.baselines ?? join(here, "visual-baselines");
  const diffDir = options.diffDir ?? join(repositoryRoot, "artifacts/visual");
  if (!existsSync(site) || !statSync(site).isFile()) {
    console.error(
      `Visual regression target not found: ${site}. Run \`npm run build\` first (baselines are never captured from source).`,
    );
    process.exitCode = 1;
    return;
  }
  if (options.update && process.env.CI && !options.forceUpdate) {
    console.error(
      "Refusing to update visual baselines in CI. Update locally after visual review and submit the reviewed PNGs in a PR (use --force-update only for an explicit release owner override).",
    );
    process.exitCode = 1;
    return;
  }
  if (options.update) mkdirSync(baselinesDir, { recursive: true });
  const fileUrl = pathToFileURL(site).href;
  const selectedCases = options.only
    ? CASES.filter((item) => item.name === options.only)
    : CASES;
  if (!selectedCases.length) {
    console.error(
      `No visual view named "${options.only}". Known views: ${CASES.map((item) => item.name).join(", ")}`,
    );
    process.exitCode = 1;
    return;
  }
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const testCase of selectedCases) {
      const baselinePath = join(baselinesDir, `${testCase.name}.png`);
      const actual = await capture(browser, fileUrl, testCase);
      if (options.update) {
        writeFileSync(baselinePath, actual);
        results.push({
          name: testCase.name,
          status: "UPDATED",
          baselinePath,
          bytes: actual.length,
          sha256: hash(actual),
          errors: [],
        });
        continue;
      }
      if (!existsSync(baselinePath)) {
        results.push({
          name: testCase.name,
          status: "MISSING",
          baselinePath,
          errors: [
            `Missing baseline ${baselinePath}. Capture locally with --update-baselines after visual review.`,
          ],
        });
        continue;
      }
      const expected = readFileSync(baselinePath);
      if (expected.equals(actual)) {
        results.push({
          name: testCase.name,
          status: "PASS",
          baselinePath,
          bytes: actual.length,
          sha256: hash(actual),
          errors: [],
        });
        continue;
      }
      mkdirSync(diffDir, { recursive: true });
      const actualPath = join(diffDir, `${testCase.name}.actual.png`);
      const expectedCopyPath = join(diffDir, `${testCase.name}.expected.png`);
      writeFileSync(actualPath, actual);
      writeFileSync(expectedCopyPath, expected);
      const diff = await pixelDiff(browser, expected, actual);
      let diffPath = null;
      if (diff.diffPng) {
        diffPath = join(diffDir, `${testCase.name}.diff.png`);
        writeFileSync(diffPath, diff.diffPng);
      }
      const errors = [];
      if (diff.dimensionMismatch) {
        errors.push(
          `Screenshot dimensions changed: expected ${diff.before.join("x")}, got ${diff.after.join("x")}.`,
        );
      } else if (diff.changedPixels) {
        errors.push(
          `Visual change: ${diff.changedPixels}/${diff.totalPixels} pixels (${diff.percent.toFixed(3)}%) differ; bounding box x=${diff.boundingBox.minX}..${diff.boundingBox.maxX}, y=${diff.boundingBox.minY}..${diff.boundingBox.maxY}.`,
        );
      } else {
        errors.push(
          "PNG bytes differ although decoded pixels match (metadata/encoding change).",
        );
      }
      errors.push(
        `Inspect ${baselinePath} vs ${actualPath}${diffPath ? ` (diff: ${diffPath})` : ""}; update baselines only after visual review.`,
      );
      results.push({
        name: testCase.name,
        status: "FAIL",
        baselinePath,
        actualPath,
        diffPath,
        expectedSha256: hash(expected),
        actualSha256: hash(actual),
        diff: {
          dimensionMismatch: diff.dimensionMismatch ?? false,
          changedPixels: diff.changedPixels ?? null,
          totalPixels: diff.totalPixels ?? null,
          percent: diff.percent ?? null,
          boundingBox: diff.boundingBox ?? null,
        },
        errors,
      });
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((item) => item.errors.length > 0);
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ok: failed.length === 0,
          mode: options.update ? "update" : "compare",
          baselines: baselinesDir,
          results: results.map(
            ({
              name,
              status,
              baselinePath,
              actualPath,
              diffPath,
              bytes,
              sha256,
              errors,
            }) => ({
              name,
              status,
              baselinePath,
              actualPath,
              diffPath,
              bytes,
              sha256,
              errors,
            }),
          ),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(
      `KasiTek visual regression (${options.update ? "update baselines" : "compare"}) — ${selectedCases.length} view(s)`,
    );
    for (const result of results) {
      console.log(
        `  ${result.status.padEnd(7)} ${result.name}${result.bytes ? `  ${formatBytes(result.bytes)} sha256:${result.sha256}` : ""}`,
      );
      for (const error of result.errors) console.log(`          - ${error}`);
    }
    if (options.update) {
      console.log(
        `\nUPDATED ${results.length} baseline(s) in ${baselinesDir}. Review the PNG changes before committing; CI never updates baselines.`,
      );
    } else {
      console.log(
        failed.length
          ? `\nFAIL  ${failed.length} view(s) changed or missing. Artifacts are in ${diffDir}. See docs/quality/visual-regression.md for review and baseline update policy.`
          : `\nPASS  ${results.length} visual baselines match.`,
      );
    }
  }
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});

// Verifies the brand kit deliverables without touching shared dist output:
// docs, provenance/approval guardrails, templates, deterministic exports,
// manifest checksums, genuine master reuse and favicon formats.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = resolve(root, "brand");
const exportDir = resolve(brandDir, "exports");

function read(path) {
  return readFileSync(path, "utf8");
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(path));
    else out.push(path);
  }
  return out.sort();
}

function assertIncludes(text, needles, label) {
  for (const needle of needles) {
    assert(
      text.toLowerCase().includes(needle.toLowerCase()),
      `${label} should mention "${needle}"`,
    );
  }
}

const checks = [];
function check(name, fn) {
  fn();
  checks.push(name);
  console.log("  ok", name);
}

const MANIFEST = JSON.parse(read(join(exportDir, "manifest.json")));
const sourceParent = resolve(root, "apps/site/src/kasitek.png");
const sourceProducts = resolve(root, "packages/design/src/brand.tsx");

check(
  "brand documentation covers inventory, provenance, guidance, approval and versioning",
  () => {
    const docs = {
      "README.md": ["0.1.0-alpha.0", "node brand/export.mjs", "limitations"],
      "INVENTORY.md": [
        "parent-mark",
        "product-nexus",
        "favicons",
        "templates",
        "manifest.json",
      ],
      "PROVENANCE.md": [
        "apps/site/src/kasitek.png",
        "packages/design/src/brand.tsx",
        "NOTICE.txt",
        "non-claims",
      ],
      "GUIDELINES.md": [
        "Typography",
        "Graphic language",
        "Geist",
        "Geist Mono",
        "clear space",
        "KasiTek Labs",
      ],
      "USAGE.md": [
        "approval workflow",
        "review checklist",
        "No approvals are recorded",
      ],
      "VERSIONING.md": [
        "manifest schema",
        "Reproducible exports",
        "Release checklist",
        "Deprecation",
      ],
      "APPROVALS.md": ["no approvals", "Pending", "Decision owner"],
    };
    for (const [name, needles] of Object.entries(docs)) {
      const text = read(join(brandDir, name));
      assert(
        text.trim().length > 200,
        `${name} should contain substantive guidance`,
      );
      assertIncludes(text, needles, name);
    }
    const approvals = read(join(brandDir, "APPROVALS.md"));
    assert(
      !/\|\s*[^|]*\|\s*Approved\s*\|/i.test(approvals),
      "approval register must not contain a fake approval row",
    );
    assert.equal(MANIFEST.approval, "not-recorded");
    assert.match(MANIFEST.notice, /no owner approval/i);
  },
);

check(
  "templates exist for README, social, demo, marketing, email, presentation, onboarding, release and docs",
  () => {
    const expected = {
      "README-template.md": [
        "{{product_name}}",
        "{{social_preview_path}}",
        "Quick start",
        "License",
      ],
      "social-copy.md": ["1280 × 640", "Alt text", "Review before posting"],
      "demo-script.md": ["10–20 second", "Synthetic fixtures", "Storyboard"],
      "marketing-one-pager.md": [
        "Hero",
        "Who it is for",
        "Approval and accessibility",
      ],
      "email-announcement.html": [
        "{{MARK_DATA_URI}}",
        "{{preheader_text}}",
        "{{cta_url}}",
        'role="presentation"',
      ],
      "presentation.html": [
        "{{MARK_DATA_URI}}",
        'class="slide',
        "keydown",
        "aria-live",
      ],
      "onboarding-checklist.md": [
        "New team member",
        "Customer or workspace onboarding",
        "Accessibility",
      ],
      "release-notes.md": ["Breaking changes", "Upgrade", "Verification"],
      "docs-page.md": [
        "Before you start",
        "Steps",
        "Accessibility and responsive notes",
      ],
    };
    for (const [file, needles] of Object.entries(expected)) {
      const path = join(brandDir, "templates", file);
      assert(existsSync(path), `missing template ${file}`);
      const text = read(path);
      assertIncludes(text, needles, file);
      assert(
        !/lorem ipsum/i.test(text),
        `${file} should not contain lorem ipsum`,
      );
    }
  },
);

check("manifest hashes and genuine masters are intact", () => {
  assert.equal(MANIFEST.schema, 1);
  assert.equal(MANIFEST.generator, "brand/export.mjs");
  assert.equal(
    MANIFEST.sources["apps/site/src/kasitek.png"],
    sha256(readFileSync(sourceParent)),
  );
  assert.equal(
    MANIFEST.sources["packages/design/src/brand.tsx"],
    sha256(readFileSync(sourceProducts)),
  );
  assert.equal(
    sha256(readFileSync(join(exportDir, "parent/kasitek-mark-500.png"))),
    sha256(readFileSync(sourceParent)),
    "packaged parent mark must be the genuine master bytes",
  );
  assert.equal(MANIFEST.files.length, 35);

  const seen = new Set();
  for (const entry of MANIFEST.files) {
    assert(!entry.path.startsWith("/") && !entry.path.includes(".."));
    seen.add(entry.path);
    const file = join(exportDir, entry.path);
    assert(existsSync(file), `manifest file missing: ${entry.path}`);
    assert.equal(
      sha256(readFileSync(file)),
      entry.sha256,
      `hash mismatch: ${entry.path}`,
    );
  }
  const actual = listFiles(exportDir)
    .map((file) => relative(exportDir, file).replaceAll("\\", "/"))
    .filter((file) => file !== "manifest.json");
  assert.deepEqual(
    actual,
    [...seen].sort(),
    "exports directory must match manifest exactly",
  );
});

check("favicons are valid and sized from the parent master", () => {
  const sizes = {
    "parent/favicon-16.png": 16,
    "parent/favicon-32.png": 32,
    "parent/favicon-48.png": 48,
    "parent/apple-touch-icon.png": 180,
    "parent/icon-192.png": 192,
    "parent/icon-512.png": 512,
  };
  for (const [rel, size] of Object.entries(sizes)) {
    const png = readFileSync(join(exportDir, rel));
    assert(
      png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      `${rel} is PNG`,
    );
    assert.equal(png.readUInt32BE(16), size, `${rel} width`);
    assert.equal(png.readUInt32BE(20), size, `${rel} height`);
  }
  const ico = readFileSync(join(exportDir, "parent/favicon.ico"));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  assert.deepEqual(
    Array.from({ length: 3 }, (_, index) => ico[6 + index * 16]),
    [16, 32, 48],
  );
  for (let index = 0; index < 3; index += 1) {
    const at = 6 + index * 16;
    const length = ico.readUInt32LE(at + 8);
    const offset = ico.readUInt32LE(at + 12);
    assert(
      ico
        .subarray(offset, offset + 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      "ICO embeds PNG",
    );
    assert.equal(offset + length <= ico.length, true);
  }
  assert.match(
    read(join(exportDir, "parent/favicon.svg")),
    /<image width="500" height="500" href="data:image\/png;base64,/,
  );
});

check("product SVGs reuse the exact master geometry and surfaces", () => {
  const master = read(sourceProducts);
  const products = ["nexus", "spectra", "ripple", "vessel"];
  for (const product of products) {
    for (const suffix of ["on-dark", "on-light", "mono-light", "mono-dark"]) {
      const svg = read(
        join(exportDir, "products", `${product}-mark-${suffix}.svg`),
      );
      assert(
        svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'),
        "svg root",
      );
      assert.match(svg, /role="img"/);
      assert.match(svg, /<title>/);
    }
    const geometry = master.match(
      new RegExp(
        `^\\s{2}${product}: \\{\\s*transform: "([^"]+)",\\s*d: "([^"]+)",\\s*\\},?$`,
        "m",
      ),
    );
    assert(geometry, `geometry for ${product}`);
    for (const suffix of ["on-dark", "on-light", "mono-light", "mono-dark"]) {
      const svg = read(
        join(exportDir, "products", `${product}-mark-${suffix}.svg`),
      );
      assert(
        svg.includes(`d="${geometry[2]}"`),
        `${product} ${suffix} keeps master path`,
      );
      assert(
        svg.includes(`transform="${geometry[1]}"`),
        `${product} ${suffix} keeps master transform`,
      );
    }
  }
});

check(
  "social previews are 1280x640 dark and light for all five repositories",
  () => {
    for (const repo of ["evals", "agents", "runtime", "memory", "execution"]) {
      for (const theme of ["dark", "light"]) {
        const svg = read(
          join(exportDir, "social", `${repo}-social-${theme}.svg`),
        );
        assert.match(svg, /width="1280" height="640"/);
        assert.match(svg, /KasiTek Labs/);
        assert.match(
          svg,
          /(href="data:image\/(svg\+xml|png)|<svg x="80" y="72" width="48" height="48")/,
        );
      }
    }
  },
);

check(
  "exports are deterministic and isolated from shared dist, and the hub wires all downloadable kit content",
  () => {
    const distTargets = [
      resolve(root, "apps/site/dist/index.html"),
      resolve(root, "packages/design/dist/styles.css"),
    ].filter(existsSync);
    const beforeDist = new Map(
      distTargets.map((file) => [file, sha256(readFileSync(file))]),
    );
    const beforeExports = new Map(
      listFiles(exportDir).map((file) => [
        relative(exportDir, file),
        sha256(readFileSync(file)),
      ]),
    );

    const temp = mkdtempSync(join(tmpdir(), "kasitek-brand-export-"));
    try {
      execFileSync(
        process.execPath,
        [join(brandDir, "export.mjs"), "--out", temp],
        {
          cwd: root,
          stdio: "pipe",
        },
      );
      const regenerated = listFiles(temp);
      const committed = listFiles(exportDir);
      assert.deepEqual(
        regenerated.map((file) => relative(temp, file)).sort(),
        committed.map((file) => relative(exportDir, file)).sort(),
      );
      for (const file of committed) {
        const rel = relative(exportDir, file);
        assert.equal(
          sha256(readFileSync(join(temp, rel))),
          sha256(readFileSync(file)),
          `regenerated export differs: ${rel}`,
        );
      }
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }

    for (const file of distTargets) {
      assert.equal(
        sha256(readFileSync(file)),
        beforeDist.get(file),
        `shared dist changed: ${file}`,
      );
    }
    for (const [rel, hash] of beforeExports) {
      assert.equal(
        sha256(readFileSync(join(exportDir, rel))),
        hash,
        `committed export changed: ${rel}`,
      );
    }

    const hub = read(resolve(root, "apps/site/src/pages/BrandPages.tsx"));
    assertIncludes(
      hub,
      [
        "brand/README.md?raw",
        "brand/INVENTORY.md?raw",
        "brand/PROVENANCE.md?raw",
        "brand/GUIDELINES.md?raw",
        "brand/USAGE.md?raw",
        "brand/VERSIONING.md?raw",
        "brand/APPROVALS.md?raw",
        "README-template.md?raw",
        "social-copy.md?raw",
        "demo-script.md?raw",
        "marketing-one-pager.md?raw",
        "email-announcement.html?raw",
        "presentation.html?raw",
        "onboarding-checklist.md?raw",
        "release-notes.md?raw",
        "docs-page.md?raw",
        "favicon.ico?url",
        "favicon.svg?url",
        "apple-touch-icon.png?url",
        "icon-512.png?url",
        "Download social SVG",
        "Download repo README",
        "No brand-owner approval",
      ],
      "BrandPages.tsx",
    );
    assert(existsSync(resolve(root, "apps/site/src/brand-kit.css")));
  },
);

console.log(`brandKit: ${checks.length} checks passed`);

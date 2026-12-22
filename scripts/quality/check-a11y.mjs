#!/usr/bin/env node
// Automated accessibility smoke checks in Chromium. This complements the
// manual WCAG 2.2 AA review in docs/quality/accessibility-review.md; it checks
// accessible names, labels, alt text, ids and page language across hub routes.
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--file") options.file = resolve(process.cwd(), value);
      else if (arg === "--route") {
        options.routes ??= [];
        options.routes.push(value);
      } else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

async function auditPage(page, label) {
  return page.evaluate((pageLabel) => {
    const issues = [];
    const describe = (el) => {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? `#${el.id}` : "";
      const cls =
        typeof el.className === "string" && el.className.trim()
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
      const text = (el.outerHTML || "").replace(/\s+/g, " ").slice(0, 130);
      return `${tag}${id}${cls} — ${text}`;
    };
    const add = (kind, el, message, fix) =>
      issues.push({
        page: pageLabel,
        kind,
        element: el ? describe(el) : null,
        message,
        fix,
      });

    const htmlLang = document.documentElement.getAttribute("lang");
    if (!htmlLang || !htmlLang.trim()) {
      add(
        "html-lang",
        document.documentElement,
        "The document element has no lang attribute.",
        'Set <html lang="en"> (or the page language).',
      );
    }

    const isHidden = (el) => {
      if (el.closest("[hidden], [inert], template")) return true;
      let current = el;
      while (current && current !== document.documentElement) {
        const style = getComputedStyle(current);
        if (style.display === "none" || style.visibility === "hidden")
          return true;
        current = current.parentElement;
      }
      return false;
    };

    const ids = new Map();
    for (const el of document.querySelectorAll("[id]")) {
      const id = el.id;
      if (!id) continue;
      if (ids.has(id)) {
        add(
          "duplicate-id",
          el,
          `Duplicate id "${id}" — ARIA references and labels become ambiguous.`,
          "Keep ids unique in the rendered page or use generated ids from React useId().",
        );
      } else {
        ids.set(id, el);
      }
    }

    for (const el of document.querySelectorAll("img")) {
      if (!el.hasAttribute("alt")) {
        add(
          "image-alt",
          el,
          "Image has no alt attribute.",
          'Add meaningful alt text, or alt="" when the image is decorative.',
        );
      }
    }

    for (const el of document.querySelectorAll("[aria-labelledby]")) {
      if (isHidden(el)) continue;
      const idsRef = (el.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .filter(Boolean);
      const missing = idsRef.filter((id) => !document.getElementById(id));
      if (missing.length) {
        add(
          "aria-reference",
          el,
          `aria-labelledby points to missing id(s): ${missing.join(", ")}.`,
          "Reference ids that exist in the rendered DOM.",
        );
      }
    }

    const textOf = (node) =>
      (node?.innerText ?? node?.textContent ?? "").replace(/\s+/g, " ").trim();

    function accessibleName(el) {
      const ariaLabel = el.getAttribute("aria-label");
      if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
      const labelledby = el.getAttribute("aria-labelledby");
      if (labelledby) {
        const joined = labelledby
          .split(/\s+/)
          .map((id) => textOf(document.getElementById(id)))
          .filter(Boolean)
          .join(" ")
          .trim();
        if (joined) return joined;
      }
      const tag = el.tagName.toLowerCase();
      if (tag === "input") {
        const type = (el.getAttribute("type") ?? "text").toLowerCase();
        if (["submit", "reset", "button"].includes(type)) {
          const value = el.getAttribute("value");
          if (value?.trim()) return value.trim();
        }
        if (type === "image") {
          const alt = el.getAttribute("alt");
          if (alt?.trim()) return alt.trim();
        }
      }
      if ("labels" in el && el.labels && el.labels.length) {
        const names = [...el.labels]
          .map((label) => textOf(label))
          .filter(Boolean);
        if (names.length) return names.join(" ").trim();
      }
      const closestLabel = el.closest("label");
      if (closestLabel) {
        const name = textOf(closestLabel);
        if (name) return name;
      }
      if (tag === "img" || tag === "area" || tag === "input") {
        const alt = el.getAttribute("alt");
        if (alt?.trim()) return alt.trim();
      }
      const title = el.getAttribute("title");
      if (title && title.trim()) return title.trim();
      const content = textOf(el);
      if (content) return content;
      const svgTitle = el.querySelector("svg title")?.textContent?.trim();
      if (svgTitle) return svgTitle;
      return "";
    }

    const interactiveSelector = [
      "button",
      "a[href]",
      "input:not([type='hidden'])",
      "select",
      "textarea",
      "[role='button']",
      "[role='link']",
      "[role='checkbox']",
      "[role='switch']",
      "[role='combobox']",
      "[role='tab']",
      "[role='menuitem']",
      "[role='slider']",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    for (const el of document.querySelectorAll(interactiveSelector)) {
      if (el.closest("[aria-hidden='true']")) continue;
      if (isHidden(el)) continue;
      if (el.matches(":disabled, [aria-disabled='true']")) {
        // Disabled controls still need names, only skip non-focusable layout attrs.
      }
      const name = accessibleName(el);
      if (!name) {
        add(
          "missing-accessible-name",
          el,
          "Interactive control has no accessible name.",
          "Add visible label text or aria-label/aria-labelledby; use IconButton's label prop for icon-only actions.",
        );
      }
    }
    return issues;
  }, label);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/check-a11y.mjs [--file <html>] [--route <hash>] [--json]

Scans accessible names, labels, alt text, duplicate ids, aria-labelledby references
and document lang in Chromium. Defaults to the built hub (apps/site/dist/index.html).
Run npm run build before checking the hub. Use --file for a standalone fixture.`);
    return;
  }
  const file =
    options.file ?? join(repositoryRoot, "apps/site/dist/index.html");
  if (!existsSync(file) || !statSync(file).isFile()) {
    console.error(
      `Accessibility audit target not found: ${file}. Run \`npm run build\` first or pass --file.`,
    );
    process.exitCode = 1;
    return;
  }
  const url = pathToFileURL(file).href;
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1320, height: 900 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const runtimeProblems = [];
  page.on("pageerror", (error) =>
    runtimeProblems.push(`page error: ${error.message}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      runtimeProblems.push(`console error: ${message.text()}`);
  });
  const results = [];
  try {
    if (options.file) {
      await page.goto(url, { waitUntil: "load" });
      await page.evaluate(() => document.fonts?.ready);
      const label = file;
      results.push({ label, issues: await auditPage(page, label) });
    } else {
      await page.goto(`${url}#/overview`, { waitUntil: "load" });
      await page.waitForSelector(".kt-design h1");
      let routes = options.routes;
      if (!routes?.length) {
        routes = await page.$$eval("aside nav a[href^='#/']", (links) => [
          ...new Set(links.map((link) => link.getAttribute("href").slice(2))),
        ]);
      }
      if (!routes.length) routes = ["overview"];
      for (const route of routes) {
        await page.goto(`${url}#/${route}`, { waitUntil: "load" });
        if (!options.file) await page.waitForSelector(".kt-design h1");
        await page.evaluate(() => document.fonts?.ready);
        results.push({
          label: `#/${route}`,
          issues: await auditPage(page, `#/${route}`),
        });
      }
    }
  } finally {
    await browser.close();
  }
  const allIssues = results.flatMap((result) => result.issues);
  const seen = new Set();
  const uniqueIssues = allIssues.filter((issue) => {
    const key = `${issue.page}\0${issue.kind}\0${issue.element}\0${issue.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ok: uniqueIssues.length === 0 && runtimeProblems.length === 0,
          target: file,
          pagesChecked: results.length,
          issueCount: uniqueIssues.length,
          issues: uniqueIssues,
          runtimeProblems,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(
      `KasiTek accessibility smoke check — ${options.file ? file : "hub"} (${results.length} page(s))`,
    );
    if (runtimeProblems.length) {
      for (const problem of runtimeProblems)
        console.error(`  runtime  ${problem}`);
    }
    for (const issue of uniqueIssues) {
      console.log(`  FAIL  ${issue.page}  ${issue.kind}: ${issue.message}`);
      if (issue.element) console.log(`        element: ${issue.element}`);
      console.log(`        fix: ${issue.fix}`);
    }
    console.log(
      uniqueIssues.length === 0 && runtimeProblems.length === 0
        ? `\nPASS  ${results.length} page(s) checked; no missing accessible names, labels, alt text or duplicate ids. Manual WCAG review still required.`
        : `\nFAIL  ${uniqueIssues.length} accessibility issue(s), ${runtimeProblems.length} runtime problem(s).`,
    );
  }
  if (uniqueIssues.length || runtimeProblems.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
